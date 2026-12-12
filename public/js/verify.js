import { locale } from './i18n.js';
import { $, $$, esc, api, icon, friendly, renderHeader, idLine, fmtDate, fmtDay, short, statusBadge, eventLabel, eventIcon, eventDetail, countryName } from './common.js';
import { jcs, sha256Hex, parseTarId, onchainChecksum, onchainTotalVersions, chainIdOf } from './verifier.js';
import { certState, isWood, regulatorChecks, checklistScore, diffJson } from './rules.js';
import { verifySignature } from './signature.js';

const params = new URLSearchParams(location.search);
const state = {
  id: params.get('id'),
  focusVersion: Number(params.get('v')) || null,
  rpcUrl: params.get('rpc') || localStorage.getItem('originpass.rpc') || '/api/chain',
  versions: [],
  sigs: {}, // version -> { signed, valid, issuer, reason }
  results: {}, // version -> { computed, onchain, registry, ok, error, calldata, index, jcsLength }
  address: null,
  chainId: null,
  explorerUrl: null,
  warnings: [],
  checkedAt: null,
};
const SWATCH = ['#9a5f28', '#d29a5c', '#5e3a1c', '#e8c9a2', '#5b6975', '#1f4795', '#93a1ac', '#188049'];
const latestDoc = () => (state.versions[state.versions.length - 1] || {}).data || {};
const chainSummary = () => {
  const res = Object.values(state.results);
  return { done: state.versions.length > 0 && res.length === state.versions.length, total: state.versions.length, verified: res.filter((r) => r.ok).length };
};

// ---------------- role panes ----------------
function buyerPane(d) {
  const mats = d.materials || [];
  const certs = d.certificates || [];
  const m = d.manufacturer || {};
  const p = d.product || {};
  return `
    <div class="cols-2">
      <div>
        <h3 style="margin-bottom:12px">${icon('flag', 'sm')} Where it comes from</h3>
        <dl class="kv">
          <dt>Country of origin</dt><dd>${countryName(d.countryOfOrigin)}</dd>
          <dt>Manufacturer</dt><dd>${esc(m.name)}</dd>
          <dt>Address</dt><dd>${esc(m.address || '—')}</dd>
          <dt>Manufactured</dt><dd>${fmtDay(p.manufacturedOn)}</dd>
          <dt>Model / batch</dt><dd>${esc(p.model || '—')} · ${esc(p.batch || '—')}</dd>
          <dt>Serial number</dt><dd class="mono">${esc(p.serial || '—')}</dd>
          <dt>Size / weight</dt><dd>${esc(p.dimensions || '—')}${p.weightKg ? ` · ${esc(p.weightKg)} kg` : ''}</dd>
        </dl>
        ${p.description ? `<p class="muted" style="margin-top:14px">${esc(p.description)}</p>` : ''}
      </div>
      <div>
        <h3 style="margin-bottom:12px">${icon('leaf', 'sm')} Carbon footprint</h3>
        <div class="stat" style="margin-bottom:20px"><b>${d.carbonFootprint && d.carbonFootprint.kgCO2e != null ? `${esc(d.carbonFootprint.kgCO2e)} kg CO₂e` : 'Not declared'}</b>
          <span>${esc((d.carbonFootprint && [d.carbonFootprint.boundary, d.carbonFootprint.method].filter(Boolean).join(' · ')) || '')}</span></div>
        <h3 style="margin-bottom:12px">${icon('clock', 'sm')} Product life so far</h3>
        <ol class="tl">${(d.lifecycle || []).slice().reverse().map((e) => `
          <li><span class="node">${eventIcon(e.type)}</span>
            <div class="head"><b>${esc(eventLabel(e.type))}</b>${e.status ? statusBadge(e.status) : ''}</div>
            <div class="when">${fmtDate(e.at)} · ${esc(e.actor || '')}</div>
            ${eventDetail(e) ? `<div class="body">${esc(eventDetail(e))}</div>` : ''}
            ${e.note ? `<div class="body muted">${esc(e.note)}</div>` : ''}</li>`).join('')}
        </ol>
      </div>
    </div>
    <h3 style="margin:24px 0 10px">${icon('box', 'sm')} Materials</h3>
    <div class="table-wrap"><table><thead><tr><th>Material</th><th>Species</th><th>Share</th><th>Origin</th></tr></thead><tbody>
      ${mats.map((x) => `<tr><td>${esc(x.name)}</td><td><i>${esc(x.species || '—')}</i></td><td>${x.sharePercent != null ? esc(x.sharePercent) + ' %' : '—'}</td><td>${esc(x.origin || '—')}</td></tr>`).join('')}
    </tbody></table></div>
    <h3 style="margin:24px 0 10px">${icon('award', 'sm')} Certificates</h3>
    <div class="table-wrap"><table><thead><tr><th>Certificate</th><th>Issuer</th><th>Number</th><th>Validity</th></tr></thead><tbody>
      ${certs.map((c) => { const s = certState(c); return `<tr><td>${esc(c.type)}${c.scope ? `<div class="muted xs">${esc(c.scope)}</div>` : ''}</td><td>${esc(c.issuer)}</td><td class="mono">${esc(c.number)}</td><td><span class="badge ${s.cls}">${s.cls === 'ok' ? icon('check', 'sm') : s.cls === 'bad' ? icon('x', 'sm') : icon('alert', 'sm')}${esc(s.label)}</span></td></tr>`; }).join('') || '<tr><td colspan="4" class="muted">No certificates</td></tr>'}
    </tbody></table></div>`;
}

function regulatorPane(d) {
  const checks = regulatorChecks(d, { chain: chainSummary() });
  const score = checklistScore(checks);
  const tabBadge = $('#reg-score');
  if (tabBadge) { tabBadge.textContent = `${score.passed}/${score.total}`; tabBadge.className = 'badge ' + score.level; }
  const mark = { ok: icon('check'), bad: icon('x'), warn: icon('alert'), pending: '<span class="spinner" style="width:12px;height:12px"></span>' };
  return `
    <div class="score ${score.level}"><b>${score.passed} of ${score.total}</b><span>${score.level === 'ok' ? 'compliance checks passed' : score.level === 'bad' ? 'checks passed · action needed' : 'checks passed · warnings'}</span><span class="spacer" style="flex:1"></span><span class="xs muted">Evaluated in your browser on ${fmtDay(new Date().toISOString())}</span></div>
    ${checks.map((c) => `<div class="check ${c.status}"><span class="mark">${mark[c.status]}</span><div><div class="t">${esc(c.title)}</div><div class="small muted">${esc(c.detail)}</div></div></div>`).join('')}
    <h3 style="margin:24px 0 10px">${icon('note', 'sm')} Documents on record</h3>
    <div class="table-wrap"><table><thead><tr><th>Document</th><th>Reference</th><th>Issuer</th></tr></thead><tbody>
      ${(d.materials || []).flatMap((m) => (m.legalityDocuments || []).map((x) => `<tr><td>${esc(x.type)} <span class="muted xs">(${esc(m.name)})</span></td><td class="mono">${esc(x.reference)}</td><td>${esc(x.issuer || '—')}</td></tr>`)).join('')}
      ${(d.certificates || []).map((c) => `<tr><td>${esc(c.type)}</td><td class="mono">${esc(c.number)}</td><td>${esc(c.issuer)}</td></tr>`).join('')}
      ${d.compliance && d.compliance.eudrDueDiligenceStatement ? `<tr><td>EUDR due-diligence statement</td><td class="mono">${esc(d.compliance.eudrDueDiligenceStatement)}</td><td>EU information system (TRACES)</td></tr>` : ''}
    </tbody></table></div>
    <p class="xs muted" style="margin-top:12px">Demonstration rule set based on the data in the passport; it is not a legal assessment and does not contact issuing bodies.</p>`;
}

function recyclerPane(d) {
  const mats = d.materials || [];
  const eol = d.endOfLife || {};
  const recyclableShare = Math.round(mats.filter((m) => m.recyclable).reduce((a, m) => a + (Number(m.sharePercent) || 0), 0) * 10) / 10;
  const kg = d.product && d.product.weightKg;
  return `
    <div class="cols-3" style="margin-bottom:20px">
      <div class="stat"><b>${recyclableShare} %</b><span>recyclable (share of product)</span></div>
      <div class="stat"><b>${mats.length}</b><span>material fractions</span></div>
      <div class="stat"><b style="font-size:16px;padding:5px 0">${statusBadge(d.status)}</b><span>current lifecycle status</span></div>
    </div>
    <h3>${icon('layers', 'sm')} Material breakdown</h3>
    <div class="mbar" role="img" aria-label="Material shares">${mats.map((m, i) => `<span title="${esc(m.name)} ${esc(m.sharePercent)}%" style="width:${Number(m.sharePercent) || 0}%;background:${SWATCH[i % SWATCH.length]}"></span>`).join('')}</div>
    <div class="table-wrap"><table><thead><tr><th>Fraction</th><th>Share</th>${kg ? '<th>≈ kg</th>' : ''}<th>Recyclable</th></tr></thead><tbody>
      ${mats.map((m, i) => `<tr><td><span class="swatch" style="background:${SWATCH[i % SWATCH.length]}"></span>${esc(m.name)}${m.species ? `<div class="muted xs" style="margin-left:18px"><i>${esc(m.species)}</i></div>` : ''}</td>
        <td>${m.sharePercent != null ? esc(m.sharePercent) + ' %' : '—'}</td>${kg ? `<td>${m.sharePercent != null ? ((kg * m.sharePercent) / 100).toFixed(1) : '—'}</td>` : ''}
        <td>${m.recyclable ? `<span class="badge ok">${icon('check', 'sm')}yes</span>` : `<span class="badge bad">${icon('x', 'sm')}no</span>`}</td></tr>`).join('')}
    </tbody></table></div>
    <div class="cols-2" style="margin-top:24px">
      <div>
        <h3 style="margin-bottom:10px">${icon('wrench', 'sm')} Disassembly</h3>
        ${(eol.disassemblySteps || []).length ? `<ol class="steps">${eol.disassemblySteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="muted">No disassembly steps provided.</p>'}
        <h3 style="margin:16px 0 8px">${icon('alert', 'sm')} Substances of concern</h3>
        <p>${(d.compliance && (d.compliance.substancesOfConcern || []).length) ? d.compliance.substancesOfConcern.map(esc).join('<br>') : '<span class="muted">None declared</span>'}</p>
      </div>
      <div>
        <h3 style="margin-bottom:8px">${icon('recycle', 'sm')} Recycling instructions</h3>
        <p>${esc(eol.recyclingInstructions || '—')}</p>
        <h3 style="margin:16px 0 8px">${icon('wrench', 'sm')} Repair &amp; spare parts</h3>
        <p>${esc(eol.repairInstructions || '—')}</p>
        <p class="muted small">${esc(eol.spareParts || '')}</p>
      </div>
    </div>`;
}

// ---------------- hero verdict ----------------
function renderVerdict() {
  const el = $('#verdict');
  const n = state.versions.length;
  const s = chainSummary();
  const printBtn = `<a class="btn" href="/print?id=${encodeURIComponent(state.id)}" target="_blank" rel="noopener">${icon('print', 'sm')}Print passport</a>`;
  const howBtn = `<a class="btn" href="#how">${icon('info', 'sm')}How was this verified?</a>`;
  if (!s.done) {
    el.className = 'verdict pending';
    el.innerHTML = `<div class="seal"><span class="spinner lg" style="color:#fff"></span></div>
      <div><h1>Checking the blockchain…</h1><div class="count">${s.verified ? `${Object.keys(state.results).length} of ${n} versions checked` : 'Canonicalising, hashing and reading the smart contract'}</div></div>`;
    return;
  }
  const bad = state.versions.filter((v) => !state.results[v.version].ok);
  const unreachable = bad.length && bad.every((v) => state.results[v.version].error);
  const contract = `<span class="mono">${esc(short(state.address, 4))}</span>`;
  if (!bad.length && !state.warnings.length) {
    el.className = 'verdict ok';
    el.innerHTML = `<div class="seal">${icon('shield')}</div>
      <div><h1>Verified on-chain</h1><div class="count">${n} of ${n} version${n === 1 ? '' : 's'} match the blockchain record</div>
      <div class="sub">Checked in your browser at ${new Date(state.checkedAt).toLocaleTimeString(locale())} · smart contract ${contract} · chain ${esc(state.chainId)}</div></div>
      <div class="actions">${howBtn}${printBtn}</div>`;
  } else if (unreachable) {
    el.className = 'verdict warn';
    el.innerHTML = `<div class="seal">${icon('alert')}</div>
      <div><h1>Could not reach the blockchain</h1><div class="count">This passport could not be verified right now</div>
      <div class="sub">${esc(state.results[bad[0].version].error)}</div></div><div class="actions">${howBtn}</div>`;
  } else {
    el.className = 'verdict bad';
    el.innerHTML = `<div class="seal">${icon('shieldx')}</div>
      <div><h1>Does NOT match the blockchain</h1><div class="count">${bad.length ? `${bad.length} of ${n} version${n === 1 ? '' : 's'} differ from the on-chain checksum` : 'The Registry and the blockchain disagree'}</div>
      <div class="sub">${esc(state.warnings[0] || 'The data shown may have been altered. Do not rely on it.')}</div></div><div class="actions">${howBtn}</div>`;
  }
}

function renderPassport() {
  const latest = state.versions[state.versions.length - 1];
  const d = latest.data || {};
  const isPassport = d['@type'] === 'ProductPassport';
  document.title = `OriginPass · ${(d.product && d.product.name) || 'Verify'}`;
  $('#h-pid').textContent = d.passportId || 'Token Asset Record';
  $('#h-name').textContent = (d.product && d.product.name) || d['schema:title'] || 'Token Asset Record';
  $('#h-maker').textContent = d.manufacturer ? `by ${d.manufacturer.name}` : '';
  $('#h-meta').innerHTML = isPassport
    ? [statusBadge(d.status), `<span class="badge blue">${icon('flag', 'sm')}Made in ${countryName(d.countryOfOrigin)}</span>`,
       `<span class="badge outline">v${latest.version} · updated ${fmtDay(d.updatedAt)}</span>`,
       d['@context'] ? `<a class="badge outline" href="/verify?id=${encodeURIComponent(d['@context'])}" title="The ProductPassport profile this record follows">${icon('link', 'sm')}profile</a>` : ''].join(' ')
    : `<span class="badge outline">v${latest.version}</span>`;
  const certs = d.certificates || [];
  $('#h-stats').innerHTML = isPassport ? `
    <div class="fact"><b>${d.carbonFootprint && d.carbonFootprint.kgCO2e != null ? esc(d.carbonFootprint.kgCO2e) : '—'}</b><span>kg CO₂e</span></div>
    <div class="fact"><b>${certs.filter((c) => certState(c).valid).length}/${certs.length}</b><span>certificates valid</span></div>
    <div class="fact"><b>${state.versions.length}</b><span>versions</span></div>` : '';
  $('#roles').classList.toggle('hidden', !isPassport);
  $('#generic').classList.toggle('hidden', isPassport);
  if (isPassport) {
    $('#pane-buyer').innerHTML = buyerPane(d);
    $('#pane-regulator').innerHTML = regulatorPane(d);
    $('#pane-recycler').innerHTML = recyclerPane(d);
  } else {
    $('#generic-json').textContent = JSON.stringify(d, null, 2);
  }
  renderHow();
  $('#passport').classList.remove('hidden');
}

function renderHistory() {
  const s = chainSummary();
  $('#v-summary').className = 'badge ' + (!s.done ? '' : s.verified === s.total ? 'ok' : 'bad');
  $('#v-summary').innerHTML = !s.done ? '<span class="spinner" style="width:11px;height:11px"></span> verifying' : `${s.verified} / ${s.total} verified`;
  $('#chain-warning').innerHTML = state.warnings.length ? `<div class="notice err">${icon('alert')}<div>${state.warnings.map(esc).join('<br>')}</div></div>` : '';
  $('#vlist').innerHTML = state.versions.slice().reverse().map((v) => {
    const r = state.results[v.version];
    const d = v.data || {};
    const last = (d.lifecycle || [])[(d.lifecycle || []).length - 1] || {};
    const badge = !r ? '<span class="badge"><span class="spinner" style="width:11px;height:11px"></span> checking</span>'
      : r.ok ? `<span class="badge ok">${icon('check', 'sm')}Verified on-chain</span>` : `<span class="badge bad">${icon('x', 'sm')}Does NOT match</span>`;
    return `<li id="v${v.version}" ${state.focusVersion === v.version ? 'style="background:#f2f6fd;border-radius:12px;padding-top:6px;padding-right:8px"' : ''}>
      <span class="node ${r ? (r.ok ? 'ok' : 'bad') : ''}">${r ? (r.ok ? icon('check') : icon('x')) : eventIcon(last.type)}</span>
      <div class="head"><b>Version ${v.version}</b><span>${esc(last.type ? eventLabel(last.type) : '')}</span>${d.status ? statusBadge(d.status) : ''}<span class="when">${fmtDate(d.updatedAt || last.at)}</span><span style="flex:1"></span>${sigBadge(state.sigs[v.version])}${badge}</div>
      ${eventDetail(last) ? `<div class="body">${esc(eventDetail(last))}</div>` : ''}
      ${r ? `<details><summary>Technical proof</summary>
        <dl class="proof">
          <dt>Hash computed here</dt><dd>${esc(r.computed)}</dd>
          <dt>Checksum on-chain</dt><dd>${r.onchain ? esc(r.onchain) : `<span style="color:var(--bad-700)">${esc(r.error || 'unavailable')}</span>`}</dd>
          <dt>Registry reported</dt><dd>${esc(r.registry)}${r.onchain && r.registry !== r.onchain ? ' (differs from chain)' : ''}</dd>
          <dt>Registry request</dt><dd>GET /api/v1/TAR/version/${esc(state.id)}:${v.version}</dd>
          <dt>Contract call</dt><dd>eth_call getChecksum(${r.index}) on ${esc(state.address)}${state.explorerUrl ? ` · <a href="${esc(state.explorerUrl)}/address/${esc(state.address)}" target="_blank" rel="noopener">explorer</a>` : ''}</dd>
          <dt>Calldata</dt><dd>${esc(r.calldata || '')}</dd>
          <dt>RPC endpoint</dt><dd>${esc(state.rpcUrl)}</dd>
          <dt>Bytes hashed (JCS)</dt><dd>${r.jcsLength} bytes UTF-8</dd>
          ${(() => { const g = state.sigs[v.version]; const p = (v.data || {}).proof; return p ? `<dt>Signed by</dt><dd>${esc(p.issuer)}${g ? (g.valid ? ' · signature valid' : ` · <span style="color:var(--bad-700)">${esc(g.reason)}</span>`) : ''}</dd>
          <dt>Signed hash</dt><dd>${esc(p.signedHash)} (SHA-256 of JCS without "proof")</dd>
          <dt>Signature</dt><dd>${esc(p.signature)}</dd>` : '<dt>Signature</dt><dd>none (registered without a manufacturer signature)</dd>'; })()}
        </dl>
        <p style="margin-top:8px"><button class="btn sm" type="button" data-load="${v.version}">${icon('zap', 'sm')}Use this version in the tamper test</button></p>
      </details>` : ''}
    </li>`;
  }).join('');
  $$('[data-load]').forEach((b) => (b.onclick = () => { $('#t-version').value = b.dataset.load; resetTamper(); $('#tamper').scrollIntoView({ behavior: 'smooth' }); }));
  if (state.focusVersion && $('#v' + state.focusVersion) && !state._scrolled && s.done) {
    state._scrolled = true;
    $('#v' + state.focusVersion).scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function renderHow() {
  const latest = state.versions[state.versions.length - 1];
  const r = latest && state.results[latest.version];
  const steps = [
    ['database', 'Fetched every version', `Read ${state.versions.length} version(s) of this passport from the Compellio Registry.`, `GET /api/v1/TAR/version/{id}:{n}`],
    ['refresh', 'Put it in standard form', 'Canonicalised each version with JCS (RFC 8785), so spacing and key order can\'t change the result.', 'JCS · RFC 8785'],
    ['hash', 'Computed its fingerprint', 'Hashed the canonical text with SHA-256 in this browser. One changed character gives a different hash.', r ? short(r.computed, 8) : 'SHA-256'],
    ['link', 'Compared with the blockchain', 'Read the fingerprint stored in this passport\'s own smart contract and compared the two.', `getChecksum(n) on ${short(state.address || '', 4)}`],
  ];
  $('#how-steps').innerHTML = steps.map(([ic, t, p, tech]) => `<div class="h"><div class="n">${icon(ic)}</div><b>${esc(t)}</b><p>${esc(p)}</p><div class="tech">${esc(tech)}</div></div>`).join('');
}

// ---------------- verification (unchanged logic) ----------------
async function verifyAll() {
  state.results = {};
  state.warnings = [];
  renderVerdict(); renderHistory();
  const { chainId, address } = parseTarId(state.id);
  state.address = address;
  state.chainId = chainId;
  try {
    const rpcChain = await chainIdOf(state.rpcUrl);
    if (rpcChain !== chainId) state.warnings.push(`The RPC endpoint is on chain ${rpcChain}, but this passport lives on chain ${chainId}.`);
    const total = await onchainTotalVersions(state.rpcUrl, address);
    if (total > state.versions.length) state.warnings.push(`The smart contract holds ${total} versions but the Registry returned only ${state.versions.length}: newer versions may be withheld.`);
    if (total < state.versions.length) state.warnings.push(`The Registry returned ${state.versions.length} versions but the smart contract holds only ${total}.`);
  } catch (e) {
    // reported per version below
  }
  for (const v of state.versions) {
    const canonical = jcs(v.data);
    const computed = await sha256Hex(canonical);
    const r = { computed, registry: String(v.checksum || '').toLowerCase(), jcsLength: new TextEncoder().encode(canonical).length };
    try {
      const oc = await onchainChecksum(state.rpcUrl, address, v.version);
      Object.assign(r, { onchain: oc.checksum, calldata: oc.calldata, index: oc.index, ok: oc.checksum === computed });
    } catch (e) {
      Object.assign(r, { onchain: null, index: v.version - 1, error: `Could not query the chain at ${state.rpcUrl}: ${e.message}`, ok: false });
    }
    state.results[v.version] = r;
    renderVerdict(); renderHistory();
  }
  state.checkedAt = Date.now();
  await verifySignatures();
  renderVerdict(); renderHistory(); renderHow();
  if (latestDoc()['@type'] === 'ProductPassport') $('#pane-regulator').innerHTML = regulatorPane(latestDoc());
  checkTamper();
}

// ---------------- manufacturer signatures ----------------
function sigBadge(g) {
  if (!g) return '';
  if (!g.signed) return `<span class="badge outline" title="Registered without a manufacturer signature">unsigned</span>`;
  return g.valid ? `<span class="badge blue" title="Signed by ${esc(g.issuer)}">${icon('award', 'sm')}signed</span>`
    : `<span class="badge bad" title="${esc(g.reason)}">${icon('x', 'sm')}bad signature</span>`;
}
async function verifySignatures() {
  for (const v of state.versions) state.sigs[v.version] = await verifySignature(v.data);
  renderIssuer();
}
function renderIssuer() {
  const el = $('#issuer');
  if (!el) return;
  const all = state.versions.map((v) => state.sigs[v.version]).filter(Boolean);
  const latest = state.sigs[state.versions[state.versions.length - 1].version];
  if (!latest || !latest.signed) {
    el.innerHTML = all.some((g) => g.signed) ? '' : `<p class="xs muted" style="margin-top:12px">${icon('info', 'sm')} This passport was registered without a manufacturer signature. Its content is still verified against the blockchain.</p>`;
    return;
  }
  const issuers = new Set(all.filter((g) => g.signed).map((g) => String(g.issuer).toLowerCase()));
  const signedCount = all.filter((g) => g.valid).length;
  const okAll = latest.valid && signedCount === all.length && issuers.size === 1;
  el.innerHTML = `<div class="issuer-line ${latest.valid ? (okAll ? 'ok' : 'warn') : 'bad'}">
      ${icon(latest.valid ? 'award' : 'alert')}
      <div><b>${latest.valid ? 'Issued by' : 'Signature NOT valid:'} <span class="mono">${esc(short(latest.issuer, 6))}</span>${latest.valid ? ', signature valid' : ` (${esc(latest.reason)})`}</b>
      <span class="xs">${okAll ? `All ${all.length} versions are signed with the same manufacturer key.` : issuers.size > 1 ? 'Versions are signed with different keys.' : `${signedCount} of ${all.length} versions carry a valid signature.`}
      The manufacturer signs each version with its own private key, so only the holder of that key could have issued this content.</span></div>
    </div>`;
}
async function tamperSignatureLine(doc) {
  if (!doc || !doc.proof) return '';
  const g = await verifySignature(doc);
  return `<p class="small" style="margin:10px 0 0">${g.valid ? icon('check', 'sm') : icon('x', 'sm')} Manufacturer signature: <b>${g.valid ? 'valid for this content' : esc(g.reason)}</b></p>`;
}

// ---------------- tamper test ----------------
const selectedVersion = () => state.versions.find((v) => String(v.version) === $('#t-version').value) || state.versions[state.versions.length - 1];
function resetTamper() {
  $('#t-json').value = JSON.stringify(selectedVersion().data, null, 2);
  checkTamper();
}
function simulateTamper() {
  let doc;
  try { doc = JSON.parse($('#t-json').value); } catch { doc = JSON.parse(JSON.stringify(selectedVersion().data)); }
  if (doc.carbonFootprint && typeof doc.carbonFootprint.kgCO2e === 'number') doc.carbonFootprint.kgCO2e = Math.round((doc.carbonFootprint.kgCO2e - 10) * 10) / 10;
  else if (doc.product && doc.product.name) doc.product.name += ' (edited)';
  else doc._edited = true;
  $('#t-json').value = JSON.stringify(doc, null, 2);
  checkTamper();
}
function reformatOnly() {
  // Same content, different formatting and key order: must stay green (JCS).
  const reverse = (v) => (Array.isArray(v) ? v.map(reverse) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).reverse().map((k) => [k, reverse(v[k])])) : v);
  try { $('#t-json').value = JSON.stringify(reverse(JSON.parse($('#t-json').value)), null, 1).replace(/\n\s*/g, ' '); } catch { /* invalid JSON stays */ }
  checkTamper();
}
const show = (v) => (v === undefined ? '(absent)' : JSON.stringify(v));
let tamperTimer = null;
let tamperSeq = 0;
async function checkTamper() {
  const my = ++tamperSeq; // only the newest edit may write the result
  const out = $('#t-result');
  const v = selectedVersion();
  const r = state.results[v.version];
  let parsed;
  try {
    parsed = JSON.parse($('#t-json').value);
  } catch (e) {
    out.innerHTML = `<div class="result-box bad"><div class="result-title"><span class="seal">${icon('x')}</span>Not valid JSON</div><p class="small" style="margin:10px 0 0">${esc(e.message)}</p></div>`;
    return;
  }
  const computed = await sha256Hex(jcs(parsed));
  if (!r || !r.onchain) {
    out.innerHTML = `<div class="result-box pending"><div class="result-title"><span class="seal"><span class="spinner" style="color:#fff"></span></span>Waiting for the on-chain checksum of version ${v.version}…</div></div>`;
    return;
  }
  const ok = computed === r.onchain;
  const sigLine = await tamperSignatureLine(parsed);
  if (my !== tamperSeq) return;
  const changes = diffJson(v.data, parsed);
  out.innerHTML = `<div class="result-box ${ok ? 'ok' : 'bad'}">
    <div class="result-title"><span class="seal">${ok ? icon('check') : icon('x')}</span>${ok ? `Authentic: identical to version ${v.version} on-chain` : `Altered: does NOT match version ${v.version} on-chain`}</div>
    <p class="small" style="margin:10px 0 0">${ok ? 'This copy has exactly the content the manufacturer anchored on the blockchain. Formatting differences are ignored.' : 'The fingerprint of this copy differs from the one stored in the smart contract, so its content was changed after it was recorded.'}</p>
    ${!ok && changes.length ? `<div class="diff"><div class="eyebrow" style="margin-bottom:6px">What changed (compared with the Registry copy)</div>
      <table><tbody>${changes.slice(0, 8).map((c) => `<tr><td class="path">${esc(c.path)}</td><td><span class="was">${esc(show(c.was))}</span> → <span class="now">${esc(show(c.now))}</span></td></tr>`).join('')}
      ${changes.length > 8 ? `<tr><td colspan="2" class="muted xs">… and ${changes.length - 8} more</td></tr>` : ''}</tbody></table></div>` : ''}
    ${sigLine}
    <div class="hashcmp">
      <div><span>Fingerprint on-chain · getChecksum(${r.index})</span><code>${esc(r.onchain)}</code></div>
      <div><span>Fingerprint of this copy · SHA-256(JCS)</span><code>${esc(computed)}</code></div>
    </div></div>`;
}

// ---------------- tabs (keyboard accessible) ----------------
function setupTabs() {
  const tabs = $$('[role=tab]');
  const labels = { buyer: [icon('user'), 'Buyer'], regulator: [icon('bank'), 'Regulator <span class="badge" id="reg-score">…</span>'], recycler: [icon('recycle'), 'Recycler'] };
  tabs.forEach((t) => { const [ic, l] = labels[t.dataset.tab]; t.innerHTML = `${ic}${l}`; });
  const select = (t, focus) => {
    tabs.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
    $$('[role=tabpanel]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== t.dataset.tab));
    if (focus) t.focus();
  };
  tabs.forEach((t, i) => {
    t.onclick = () => select(t);
    t.onkeydown = (e) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
      if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); }
      if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
    };
  });
}

// ---------------- boot ----------------
async function showLookup() {
  $('#lookup').classList.remove('hidden');
  $('#lookup-btn').innerHTML = `${icon('shield', 'sm')}Verify`;
  $('#lookup-form').onsubmit = (e) => { e.preventDefault(); location.href = '/verify?id=' + encodeURIComponent(new FormData(e.target).get('id').trim()); };
  $('#search-btn').innerHTML = `${icon('search', 'sm')}Search`;
  $('#search-form').onsubmit = async (e) => {
    e.preventDefault();
    const q = $('#search-q').value.trim();
    const out = $('#search-results');
    if (q.length < 2) { out.innerHTML = '<p class="small muted">Type at least 2 characters.</p>'; return; }
    out.innerHTML = '<p class="small muted"><span class="spinner" style="width:12px;height:12px"></span> Searching the Registry…</p>';
    try {
      const r = await api('/api/search?q=' + encodeURIComponent(q));
      if (!r.results.length) { out.innerHTML = `<p class="small muted">No record in the Registry contains "${esc(q)}".</p>`; return; }
      out.innerHTML = `<div class="eyebrow" style="margin:8px 0">${r.results.length} record${r.results.length === 1 ? '' : 's'} (${r.matchedVersions} matching version${r.matchedVersions === 1 ? '' : 's'})${r.truncated ? ', first 50 shown' : ''}</div>
        <ul class="plist">${r.results.map((x) => `<li><a class="btn" style="width:100%;justify-content:space-between;padding:12px 14px;flex-wrap:wrap" href="/verify?id=${encodeURIComponent(x.id)}">
          <span class="inline">${icon(x.type === 'ProductPassport' ? 'box' : 'note', 'sm')}${esc(x.name || x.type || 'Token Asset Record')}${x.issuedHere ? '' : ' <span class="badge outline">other issuer</span>'}</span>
          <span class="inline">${x.status ? statusBadge(x.status) : ''}<span class="muted small">matched in v${x.matchedVersions.join(', v')} · latest v${x.version}</span>${icon('arrow', 'sm')}</span></a></li>`).join('')}</ul>`;
    } catch (err) {
      out.innerHTML = `<div class="notice err">${icon('alert')}<div>${esc(friendly(err))}</div></div>`;
    }
  };
  try {
    const list = await api('/api/passports');
    if (list.length) {
      $('#lookup-list').innerHTML = `<div class="eyebrow" style="margin-bottom:8px">Passports issued on this server</div><ul class="plist">${list.map((p) => `<li><a class="btn" style="width:100%;justify-content:space-between;padding:12px 14px" href="/verify?id=${encodeURIComponent(p.id)}"><span class="inline">${icon('box', 'sm')}${esc(p.name)}</span><span class="inline">${statusBadge(p.status)}<span class="muted small">v${esc(p.version)}</span>${icon('arrow', 'sm')}</span></a></li>`).join('')}</ul>`;
    }
  } catch { /* the list is optional */ }
}

async function main() {
  renderHeader('verify');
  if (!state.id) return showLookup();
  try { state.explorerUrl = (await api('/api/config')).explorerUrl; } catch { /* optional */ }
  setupTabs();
  $('#t-simulate').innerHTML = `${icon('zap', 'sm')}Simulate tampering`;
  $('#t-format').innerHTML = `${icon('refresh', 'sm')}Change formatting only`;
  $('#t-reset').innerHTML = 'Reset';
  $('#rpc-btn').textContent = 'Re-verify';
  $('#rpc-input').value = state.rpcUrl;
  $('#rpc-form').onsubmit = (e) => {
    e.preventDefault();
    state.rpcUrl = $('#rpc-input').value.trim() || '/api/chain';
    if (state.rpcUrl === '/api/chain') localStorage.removeItem('originpass.rpc'); else localStorage.setItem('originpass.rpc', state.rpcUrl);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    verifyAll();
  };
  try {
    parseTarId(state.id);
    state.versions = await api(`/api/passports/${encodeURIComponent(state.id)}/versions`);
  } catch (e) {
    $('#load-error').innerHTML = `<div class="notice err">${icon('alert')}<div><b>Could not load this passport.</b> ${esc(friendly(e))}</div></div>`;
    return showLookup();
  }
  renderPassport();
  $('#t-version').innerHTML = state.versions.slice().reverse().map((v) => `<option value="${v.version}">Version ${v.version}${v === state.versions[state.versions.length - 1] ? ' (latest)' : ''}</option>`).join('');
  if (state.focusVersion) $('#t-version').value = String(state.focusVersion);
  $('#t-version').onchange = resetTamper;
  $('#t-reset').onclick = resetTamper;
  $('#t-simulate').onclick = simulateTamper;
  $('#t-format').onclick = reformatOnly;
  $('#t-json').oninput = () => { clearTimeout(tamperTimer); tamperTimer = setTimeout(checkTamper, 120); };
  resetTamper();
  verifyAll();
}
main();
