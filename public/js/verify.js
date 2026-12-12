import { $, $$, esc, api, fmtDate, fmtDay, short, statusBadge, eventLabel, countryName } from './common.js';
import { jcs, sha256Hex, parseTarId, onchainChecksum, onchainTotalVersions, chainIdOf } from './verifier.js';

const params = new URLSearchParams(location.search);
const state = {
  id: params.get('id'),
  focusVersion: Number(params.get('v')) || null,
  rpcUrl: params.get('rpc') || localStorage.getItem('originpass.rpc') || '/api/chain',
  versions: [],
  results: {}, // version -> { computed, onchain, registry, ok, error, calldata, index }
  address: null,
  explorerUrl: null,
  chainId: null,
};

const WOOD_COLORS = ['#b5763b', '#d9a066', '#7a4f2a', '#e7c49b', '#5d6b76', '#2450a6', '#9aa7b1', '#1a7f4b'];

// ---------------- data slices ----------------
const today = () => new Date(new Date().toISOString().slice(0, 10));
function certState(c) {
  if (!c.validUntil) return { cls: 'warn', label: 'no expiry date' };
  const d = new Date(c.validUntil);
  if (isNaN(d)) return { cls: 'warn', label: 'invalid date' };
  const days = Math.round((d - today()) / 86400000);
  if (days < 0) return { cls: 'bad', label: `expired ${fmtDay(c.validUntil)}`, expired: true };
  if (days <= 90) return { cls: 'warn', label: `expires in ${days} d`, valid: true };
  return { cls: 'ok', label: `valid to ${fmtDay(c.validUntil)}`, valid: true };
}
const isWood = (m) => !!(m.species && m.species.trim());

function buyerPane(d) {
  const mats = d.materials || [];
  const certs = d.certificates || [];
  const m = d.manufacturer || {};
  return `
    <div class="cols-2">
      <div>
        <h3>Where it comes from</h3>
        <dl class="kv">
          <dt>Country of origin</dt><dd>${countryName(d.countryOfOrigin)}</dd>
          <dt>Manufacturer</dt><dd>${esc(m.name)}</dd>
          <dt>Address</dt><dd>${esc(m.address || '—')}</dd>
          <dt>Manufactured</dt><dd>${fmtDay(d.product && d.product.manufacturedOn)}</dd>
          <dt>Model / batch</dt><dd>${esc((d.product && d.product.model) || '—')} · ${esc((d.product && d.product.batch) || '—')}</dd>
          <dt>Serial</dt><dd>${esc((d.product && d.product.serial) || '—')}</dd>
          <dt>Dimensions</dt><dd>${esc((d.product && d.product.dimensions) || '—')}${d.product && d.product.weightKg ? ` · ${esc(d.product.weightKg)} kg` : ''}</dd>
        </dl>
        ${d.product && d.product.description ? `<p class="muted" style="margin-top:12px">${esc(d.product.description)}</p>` : ''}
      </div>
      <div>
        <h3>Carbon footprint</h3>
        <div class="stat" style="margin-bottom:12px"><b>${d.carbonFootprint && d.carbonFootprint.kgCO2e != null ? esc(d.carbonFootprint.kgCO2e) + ' kg CO₂e' : 'not declared'}</b>
          <span>${esc((d.carbonFootprint && [d.carbonFootprint.boundary, d.carbonFootprint.method].filter(Boolean).join(' · ')) || '')}</span></div>
        <h3>Lifecycle</h3>
        <ul class="timeline">${(d.lifecycle || []).slice().reverse().map((e) => `
          <li><b>${esc(eventLabel(e.type))}</b> ${e.status ? statusBadge(e.status) : ''}
            <div class="when">${fmtDate(e.at)} · ${esc(e.actor || '')}</div>
            ${e.destination ? `<div class="small">→ ${esc(e.destination)}</div>` : ''}
            ${e.certificate ? `<div class="small">${esc(e.certificate.type)} (${esc(e.certificate.number)})</div>` : ''}
            ${e.facility ? `<div class="small">at ${esc(e.facility)}</div>` : ''}
            ${e.note ? `<div class="small muted">${esc(e.note)}</div>` : ''}</li>`).join('')}
        </ul>
      </div>
    </div>
    <h3 style="margin-top:18px">Materials</h3>
    <table><thead><tr><th>Material</th><th>Species</th><th>Share</th><th>Origin</th></tr></thead><tbody>
      ${mats.map((x) => `<tr><td>${esc(x.name)}</td><td><i>${esc(x.species || '—')}</i></td><td>${x.sharePercent != null ? esc(x.sharePercent) + ' %' : '—'}</td><td>${esc(x.origin || '—')}</td></tr>`).join('')}
    </tbody></table>
    <h3 style="margin-top:18px">Certificates</h3>
    <table><thead><tr><th>Certificate</th><th>Issuer</th><th>Number</th><th>Validity</th></tr></thead><tbody>
      ${certs.map((c) => { const s = certState(c); return `<tr><td>${esc(c.type)}${c.scope ? `<div class="muted small">${esc(c.scope)}</div>` : ''}</td><td>${esc(c.issuer)}</td><td class="mono">${esc(c.number)}</td><td><span class="badge ${s.cls}">${esc(s.label)}</span></td></tr>`; }).join('') || '<tr><td colspan="4" class="muted">No certificates</td></tr>'}
    </tbody></table>`;
}

function regulatorChecks(d) {
  const p = d.product || {}, m = d.manufacturer || {}, c = d.compliance || {}, eol = d.endOfLife || {};
  const certs = d.certificates || [];
  const states = certs.map((x) => ({ c: x, s: certState(x) }));
  const expired = states.filter((x) => x.s.expired);
  const soon = states.filter((x) => x.s.cls === 'warn' && x.s.valid);
  const woods = (d.materials || []).filter(isWood);
  const undocumented = woods.filter((w) => !w.origin || !(w.legalityDocuments || []).length);
  const shares = (d.materials || []).reduce((a, x) => a + (Number(x.sharePercent) || 0), 0);
  const chainRes = Object.values(state.results);
  const allDone = state.versions.length && chainRes.length === state.versions.length;
  const allOk = allDone && chainRes.every((r) => r.ok);

  return [
    { t: 'Manufacturer and product identified', ok: !!(m.name && m.address && p.name && (p.batch || p.serial)), d: `${esc(m.name || '?')} · batch ${esc(p.batch || '?')} · S/N ${esc(p.serial || '?')}` },
    { t: 'Country of origin declared', ok: !!d.countryOfOrigin, d: countryName(d.countryOfOrigin) },
    { t: 'Has at least one certificate', ok: certs.length > 0, d: `${certs.length} certificate(s) on record` },
    {
      t: 'All certificates valid today (not expired)', ok: certs.length > 0 && expired.length === 0, warn: expired.length === 0 && soon.length > 0,
      d: expired.length ? `Expired: ${expired.map((x) => `${esc(x.c.type)} (${esc(x.c.number)}, ${fmtDay(x.c.validUntil)})`).join('; ')}` : soon.length ? `Expiring within 90 days: ${soon.map((x) => esc(x.c.type)).join(', ')}` : 'All valid',
    },
    { t: 'Timber origin and legality documents present', ok: woods.length > 0 && undocumented.length === 0, d: woods.length ? (undocumented.length ? `Missing for: ${undocumented.map((w) => esc(w.name)).join(', ')}` : woods.map((w) => `${esc(w.species)}: ${(w.legalityDocuments || []).map((x) => esc(x.type + ' ' + x.reference)).join(', ')}`).join('<br>')) : 'No wood material declared' },
    { t: 'EUDR due-diligence statement referenced', ok: !!c.eudrDueDiligenceStatement, d: esc(c.eudrDueDiligenceStatement || 'missing') },
    { t: 'Customs classification (HS code)', ok: !!c.hsCode, warn: !c.hsCode, d: esc(c.hsCode || 'missing') },
    { t: 'Material composition adds up to 100 %', ok: Math.abs(shares - 100) < 0.5, warn: Math.abs(shares - 100) >= 0.5, d: `${shares} % declared` },
    { t: 'Carbon footprint declared', ok: d.carbonFootprint && d.carbonFootprint.kgCO2e != null, d: d.carbonFootprint && d.carbonFootprint.kgCO2e != null ? `${esc(d.carbonFootprint.kgCO2e)} kg CO₂e (${esc(d.carbonFootprint.method || 'method not stated')})` : 'missing' },
    { t: 'Repair and recycling information available', ok: !!(eol.repairInstructions && eol.recyclingInstructions), d: [eol.repairInstructions ? 'repair ✓' : 'repair ✗', eol.recyclingInstructions ? 'recycling ✓' : 'recycling ✗', (eol.disassemblySteps || []).length ? `${eol.disassemblySteps.length} disassembly steps` : 'no disassembly steps'].join(' · ') },
    { t: 'Every version matches its on-chain checksum', ok: allOk, pending: !allDone, d: allDone ? (allOk ? `${chainRes.length}/${chainRes.length} versions verified on-chain` : `${chainRes.filter((r) => !r.ok).length} version(s) do NOT match`) : 'verifying…' },
  ];
}

function regulatorPane(d) {
  const checks = regulatorChecks(d);
  const passed = checks.filter((c) => c.ok).length;
  $('#reg-score').textContent = `${passed}/${checks.length}`;
  $('#reg-score').className = 'badge ' + (passed === checks.length ? 'ok' : checks.some((c) => !c.ok && !c.warn && !c.pending) ? 'bad' : 'warn');
  return `
    <div class="card-head"><h3 style="margin:0">Compliance checklist</h3><span class="muted small">Evaluated in your browser on ${fmtDay(new Date().toISOString())}</span></div>
    ${checks.map((c) => {
      const cls = c.ok ? 'ok' : c.pending ? '' : c.warn ? 'warn' : 'bad';
      const mark = c.ok ? '✓' : c.pending ? '…' : c.warn ? '!' : '✕';
      return `<div class="check ${cls}"><span class="mark" ${c.pending ? 'style="background:#9aa7b1"' : ''}>${mark}</span><div><div class="t">${esc(c.t)}</div><div class="small muted">${c.d}</div></div></div>`;
    }).join('')}
    <h3 style="margin-top:18px">Documents on record</h3>
    <table><thead><tr><th>Document</th><th>Reference</th><th>Issuer</th></tr></thead><tbody>
      ${(d.materials || []).flatMap((m) => (m.legalityDocuments || []).map((x) => `<tr><td>${esc(x.type)} <span class="muted small">(${esc(m.name)})</span></td><td class="mono">${esc(x.reference)}</td><td>${esc(x.issuer || '—')}</td></tr>`)).join('')}
      ${(d.certificates || []).map((c) => `<tr><td>${esc(c.type)}</td><td class="mono">${esc(c.number)}</td><td>${esc(c.issuer)}</td></tr>`).join('')}
      ${d.compliance && d.compliance.eudrDueDiligenceStatement ? `<tr><td>EUDR due-diligence statement</td><td class="mono">${esc(d.compliance.eudrDueDiligenceStatement)}</td><td>EU Information System (TRACES)</td></tr>` : ''}
    </tbody></table>`;
}

function recyclerPane(d) {
  const mats = d.materials || [];
  const eol = d.endOfLife || {};
  const recyclableShare = mats.filter((m) => m.recyclable).reduce((a, m) => a + (Number(m.sharePercent) || 0), 0);
  const kg = d.product && d.product.weightKg;
  return `
    <div class="cols-3" style="margin-bottom:16px">
      <div class="stat"><b>${recyclableShare} %</b><span>recyclable by weight share</span></div>
      <div class="stat"><b>${mats.length}</b><span>material fractions</span></div>
      <div class="stat"><b>${statusBadge(d.status)}</b><span>current lifecycle status</span></div>
    </div>
    <h3>Material breakdown</h3>
    <div class="mbar">${mats.map((m, i) => `<span title="${esc(m.name)} ${esc(m.sharePercent)}%" style="width:${Number(m.sharePercent) || 0}%;background:${WOOD_COLORS[i % WOOD_COLORS.length]}"></span>`).join('')}</div>
    <table><thead><tr><th>Fraction</th><th>Share</th>${kg ? '<th>≈ kg</th>' : ''}<th>Recyclable</th></tr></thead><tbody>
      ${mats.map((m, i) => `<tr><td><span class="legend"><span><i style="background:${WOOD_COLORS[i % WOOD_COLORS.length]}"></i>${esc(m.name)}</span></span>${m.species ? `<div class="muted small"><i>${esc(m.species)}</i></div>` : ''}</td>
        <td>${m.sharePercent != null ? esc(m.sharePercent) + ' %' : '—'}</td>${kg ? `<td>${m.sharePercent != null ? ((kg * m.sharePercent) / 100).toFixed(1) : '—'}</td>` : ''}
        <td>${m.recyclable ? '<span class="badge ok">yes</span>' : '<span class="badge bad">no</span>'}</td></tr>`).join('')}
    </tbody></table>
    <div class="cols-2" style="margin-top:18px">
      <div>
        <h3>Disassembly</h3>
        ${(eol.disassemblySteps || []).length ? `<ol>${eol.disassemblySteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : '<p class="muted">No disassembly steps provided.</p>'}
        <h3>Substances of concern</h3>
        <p>${(d.compliance && (d.compliance.substancesOfConcern || []).length) ? d.compliance.substancesOfConcern.map(esc).join('<br>') : '<span class="muted">None declared</span>'}</p>
      </div>
      <div>
        <h3>Recycling instructions</h3>
        <p>${esc(eol.recyclingInstructions || '—')}</p>
        <h3>Repair &amp; spare parts</h3>
        <p>${esc(eol.repairInstructions || '—')}</p>
        <p class="muted small">${esc(eol.spareParts || '')}</p>
      </div>
    </div>`;
}

// ---------------- render ----------------
function renderPassport() {
  const latest = state.versions[state.versions.length - 1];
  const d = latest.data || {};
  const isPassport = d['@type'] === 'ProductPassport';
  document.title = `OriginPass · ${(d.product && d.product.name) || 'TAR'}`;
  $('#h-pid').innerHTML = `${esc(d.passportId || '')} · <span class="mono">${esc(state.id)}</span>`;
  $('#h-name').textContent = (d.product && d.product.name) || d['schema:title'] || 'Token Asset Record';
  $('#h-maker').textContent = d.manufacturer ? `by ${d.manufacturer.name}` : '';
  $('#h-meta').innerHTML = isPassport
    ? [statusBadge(d.status), `<span class="badge blue">Made in ${countryName(d.countryOfOrigin)}</span>`, `<span class="badge">v${latest.version} · updated ${fmtDay(d.updatedAt)}</span>`,
       d['@context'] ? `<a class="badge" href="/verify?id=${encodeURIComponent(d['@context'])}" title="Profile TAR this passport follows">profile: ProductPassport ↗</a>` : ''].join(' ')
    : `<span class="badge">v${latest.version}</span>`;
  const certs = d.certificates || [];
  const validCerts = certs.filter((c) => certState(c).valid).length;
  $('#h-stats').innerHTML = isPassport ? `
    <div class="stat"><b>${d.carbonFootprint && d.carbonFootprint.kgCO2e != null ? esc(d.carbonFootprint.kgCO2e) : '—'}</b><span>kg CO₂e</span></div>
    <div class="stat"><b>${validCerts}/${certs.length}</b><span>certificates valid</span></div>
    <div class="stat"><b>${state.versions.length}</b><span>recorded versions</span></div>` : '';

  $('#roles').classList.toggle('hidden', !isPassport);
  $('#generic').classList.toggle('hidden', isPassport);
  if (isPassport) {
    $('#pane-buyer').innerHTML = buyerPane(d);
    $('#pane-regulator').innerHTML = regulatorPane(d);
    $('#pane-recycler').innerHTML = recyclerPane(d);
  } else {
    $('#generic-json').textContent = JSON.stringify(d, null, 2);
  }
  $('#passport').classList.remove('hidden');
}

function renderTrust() {
  const n = state.versions.length;
  const res = state.versions.map((v) => state.results[v.version]).filter(Boolean);
  const el = $('#trust');
  if (res.length < n) return;
  const latest = state.results[state.versions[n - 1].version];
  const bad = res.filter((r) => !r.ok);
  if (!bad.length) {
    el.className = 'trust ok';
    el.innerHTML = `<span class="ico">✓</span><span>Verified on-chain<span class="sub">All ${n} version(s) match the SHA-256 checksums held by smart contract <span class="mono">${esc(short(state.address, 6))}</span> on chain ${esc(state.chainId)}. Latest: <span class="mono">${esc(short(latest.computed, 8))}</span></span></span>`;
  } else {
    el.className = 'trust bad';
    el.innerHTML = `<span class="ico">✕</span><span>Does NOT match the on-chain record<span class="sub">${bad.length} of ${n} version(s) differ from the checksum in the smart contract${bad[0].error ? `: ${esc(bad[0].error)}` : ''}. Do not trust this data.</span></span>`;
  }
}

function renderProofs() {
  $('#vlist').innerHTML = state.versions.slice().reverse().map((v) => {
    const r = state.results[v.version];
    const d = v.data || {};
    const last = (d.lifecycle || [])[(d.lifecycle || []).length - 1] || {};
    const badge = !r ? '<span class="badge"><span class="spinner"></span> verifying</span>' : r.ok ? '<span class="badge ok">✓ Verified on-chain</span>' : '<span class="badge bad">✕ Does NOT match</span>';
    return `<div class="vrow ${r ? (r.ok ? 'ok' : 'bad') : ''} ${state.focusVersion === v.version ? 'focus' : ''}" id="v${v.version}">
      <div class="head">
        <b>Version ${v.version}</b>
        <span class="muted small">${fmtDate(d.updatedAt || last.at)}</span>
        <span class="small">${last.type ? esc(eventLabel(last.type)) : ''}</span>
        ${d.status ? statusBadge(d.status) : ''}
        <span class="grow"></span>${badge}
      </div>
      ${r ? `<dl class="hashes">
        <dt>Computed in browser</dt><dd>${esc(r.computed)}</dd>
        <dt>On-chain checksum</dt><dd>${r.onchain ? esc(r.onchain) : `<span style="color:var(--bad)">${esc(r.error || 'unavailable')}</span>`}</dd>
        <dt>Registry reported</dt><dd>${esc(r.registry)}${r.registry !== r.onchain ? ' <span class="badge bad">differs from chain</span>' : ''}</dd>
      </dl>
      <details><summary>How this was checked</summary>
        <dl class="hashes">
          <dt>Registry request</dt><dd>GET /api/v1/TAR/version/${esc(state.id)}:${v.version}</dd>
          <dt>Contract</dt><dd>${esc(state.address)} (chain ${esc(state.chainId)})${state.explorerUrl ? ` · <a href="${esc(state.explorerUrl)}/address/${esc(state.address)}" target="_blank">open in block explorer ↗</a>` : ''}</dd>
          <dt>eth_call</dt><dd>getChecksum(${r.index}) · data ${esc(r.calldata || '')}</dd>
          <dt>RPC endpoint</dt><dd>${esc(state.rpcUrl)}</dd>
          <dt>JCS bytes hashed</dt><dd>${r.jcsLength} bytes UTF-8</dd>
        </dl>
        <p class="small"><button class="btn small" data-load="${v.version}">Load this version into the tamper test</button></p>
      </details>` : ''}
    </div>`;
  }).join('');
  $$('[data-load]').forEach((b) => (b.onclick = () => { $('#t-version').value = b.dataset.load; resetTamper(); $('#tamper').scrollIntoView({ behavior: 'smooth' }); }));
  if (state.focusVersion && $('#v' + state.focusVersion) && !state._scrolled) {
    state._scrolled = true;
    $('#v' + state.focusVersion).scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// ---------------- verification ----------------
async function verifyAll() {
  state.results = {};
  renderProofs();
  const warn = $('#chain-warning');
  warn.classList.add('hidden');
  const { chainId, address } = parseTarId(state.id);
  state.address = address;
  state.chainId = chainId;
  const msgs = [];
  try {
    const rpcChain = await chainIdOf(state.rpcUrl);
    if (rpcChain !== chainId) msgs.push(`The RPC endpoint is on chain ${rpcChain}, but this TAR lives on chain ${chainId}.`);
    const total = await onchainTotalVersions(state.rpcUrl, address);
    if (total > state.versions.length) msgs.push(`The smart contract holds ${total} versions but the Registry returned only ${state.versions.length}: newer versions may be withheld.`);
    if (total < state.versions.length) msgs.push(`The Registry returned ${state.versions.length} versions but the smart contract holds only ${total}.`);
  } catch (e) {
    msgs.push(`Could not query the chain at ${esc(state.rpcUrl)}: ${esc(e.message)}`);
  }
  if (msgs.length) { warn.innerHTML = msgs.join('<br>'); warn.className = 'notice err'; }

  for (const v of state.versions) {
    const canonical = jcs(v.data);
    const computed = await sha256Hex(canonical);
    const r = { computed, registry: String(v.checksum || '').toLowerCase(), jcsLength: new TextEncoder().encode(canonical).length };
    try {
      const oc = await onchainChecksum(state.rpcUrl, address, v.version);
      Object.assign(r, { onchain: oc.checksum, calldata: oc.calldata, index: oc.index, ok: oc.checksum === computed });
    } catch (e) {
      Object.assign(r, { onchain: null, index: v.version - 1, error: e.message, ok: false });
    }
    state.results[v.version] = r;
    renderProofs();
  }
  renderTrust();
  const latest = state.versions[state.versions.length - 1];
  if (latest.data && latest.data['@type'] === 'ProductPassport') $('#pane-regulator').innerHTML = regulatorPane(latest.data);
  checkTamper();
}

// ---------------- tamper test ----------------
function selectedVersion() {
  return state.versions.find((v) => String(v.version) === $('#t-version').value) || state.versions[state.versions.length - 1];
}
function resetTamper() {
  $('#t-json').value = JSON.stringify(selectedVersion().data, null, 2);
  checkTamper();
}
let tamperTimer = null;
async function checkTamper() {
  const out = $('#t-result');
  const v = selectedVersion();
  const r = state.results[v.version];
  let parsed;
  try {
    parsed = JSON.parse($('#t-json').value);
  } catch (e) {
    out.innerHTML = `<div class="trust bad"><span class="ico">✕</span><span>Not valid JSON<span class="sub">${esc(e.message)}</span></span></div>`;
    return;
  }
  const computed = await sha256Hex(jcs(parsed));
  if (!r || !r.onchain) {
    out.innerHTML = `<div class="trust pending"><span class="ico"><span class="spinner"></span></span><span>Waiting for the on-chain checksum of version ${v.version}…<span class="sub mono">${esc(computed)}</span></span></div>`;
    return;
  }
  const ok = computed === r.onchain;
  out.innerHTML = `<div class="trust ${ok ? 'ok' : 'bad'}"><span class="ico">${ok ? '✓' : '✕'}</span><span>${ok ? `Verified on-chain: identical to version ${v.version}` : `Does NOT match version ${v.version} on-chain: this copy has been altered`}
    <span class="sub">Computed SHA-256(JCS): <span class="mono">${esc(computed)}</span><br>On-chain getChecksum(${r.index}): <span class="mono">${esc(r.onchain)}</span></span></span></div>`;
}

// ---------------- boot ----------------
async function showLookup() {
  $('#lookup').classList.remove('hidden');
  $('#lookup-form').onsubmit = (e) => { e.preventDefault(); location.href = '/verify?id=' + encodeURIComponent(new FormData(e.target).get('id').trim()); };
  try {
    const list = await api('/api/passports');
    if (list.length) {
      $('#lookup-list').innerHTML = `<h4>Passports issued on this server</h4><ul class="plist">${list.map((p) => `<li><a href="/verify?id=${encodeURIComponent(p.id)}"><span class="t">${esc(p.name)}</span></a><div class="s">${statusBadge(p.status)} v${esc(p.version)} <span class="mono">${esc(short(p.id, 8))}</span></div></li>`).join('')}</ul>`;
    }
  } catch { /* list is optional */ }
}

async function main() {
  if (!state.id) return showLookup();
  try { state.explorerUrl = (await api('/api/config')).explorerUrl; } catch { /* optional */ }
  $('#rpc-input').value = state.rpcUrl;
  $('#rpc-form').onsubmit = (e) => {
    e.preventDefault();
    state.rpcUrl = $('#rpc-input').value.trim() || '/api/chain';
    if (state.rpcUrl === '/api/chain') localStorage.removeItem('originpass.rpc'); else localStorage.setItem('originpass.rpc', state.rpcUrl);
    $('#trust').className = 'trust pending';
    $('#trust').innerHTML = '<span class="ico"><span class="spinner"></span></span><span>Re-checking on-chain…</span>';
    verifyAll();
  };
  $$('.tabs button').forEach((b) => (b.onclick = () => {
    $$('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
    $$('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== b.dataset.tab));
  }));
  try {
    parseTarId(state.id);
    state.versions = await api(`/api/passports/${encodeURIComponent(state.id)}/versions`);
  } catch (e) {
    $('#load-error').innerHTML = `<b>Could not load this passport.</b> ${esc(e.message)}`;
    $('#load-error').classList.remove('hidden');
    return showLookup();
  }
  renderPassport();
  $('#t-version').innerHTML = state.versions.slice().reverse().map((v) => `<option value="${v.version}">version ${v.version}</option>`).join('');
  if (state.focusVersion) $('#t-version').value = String(state.focusVersion);
  $('#t-version').onchange = resetTamper;
  $('#t-reset').onclick = resetTamper;
  $('#t-json').oninput = () => { clearTimeout(tamperTimer); tamperTimer = setTimeout(checkTamper, 120); };
  resetTamper();
  verifyAll();
}
main();
