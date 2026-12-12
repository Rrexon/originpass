import {
  $, $$, esc, api, toast, friendly, icon, idLine, renderHeader, fmtDate, short, statusBadge, statusLabel,
  eventLabel, eventIcon, eventDetail, pollHealth, countryName,
} from './common.js';

let config = null;
let passports = [];
let stats = null;
let currentId = null;

const EVENT_TYPES = [
  ['certificate_added', 'New certificate', 'award'], ['shipped', 'Shipped', 'truck'], ['repaired', 'Repaired', 'wrench'],
  ['status_change', 'Status change', 'flag'], ['recycled', 'Recycled', 'recycle'], ['note', 'Note', 'note'],
];

// ---------- form helpers ----------
function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  keys.slice(0, -1).forEach((k) => { o = o[k] = o[k] || {}; });
  o[keys[keys.length - 1]] = value;
}
const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
function collect(container) {
  const out = {};
  $$('input[name], select[name], textarea[name]', container).forEach((el) => {
    if (el.closest('.subcard')) return;
    if (el.closest('.ev-fields.hidden')) return; // event form: only the visible block
    setPath(out, el.name, el.type === 'checkbox' ? el.checked : el.value);
  });
  return out;
}
const fieldOf = (input) => input.closest('.field');
function setInvalid(input, bad, msg) {
  const f = fieldOf(input);
  if (!f) return;
  f.classList.toggle('invalid', !!bad);
  if (msg) { const e = f.querySelector('.err'); if (e) e.textContent = msg; }
  input.setAttribute('aria-invalid', bad ? 'true' : 'false');
}

// ---------- repeatable rows ----------
function materialRow(m = {}) {
  const docs = m.legalityDocuments || [];
  const el = document.createElement('div');
  el.className = 'subcard material';
  const doc = (i) => `
    <div class="row">
      <label class="field"><span>Document ${i + 1}</span><input data-k="doc${i}type" value="${esc((docs[i] || {}).type)}" placeholder="e.g. Tree-felling permit"></label>
      <label class="field"><span>Reference</span><input data-k="doc${i}ref" value="${esc((docs[i] || {}).reference)}" placeholder="Document number"></label>
      <label class="field"><span>Issuer</span><input data-k="doc${i}issuer" value="${esc((docs[i] || {}).issuer)}" placeholder="e.g. Kosovo Forest Agency"></label>
    </div>`;
  el.innerHTML = `
    <button type="button" class="btn ghost icon remove" aria-label="Remove material">${icon('x', 'sm')}</button>
    <div class="row">
      <label class="field" style="flex:2 1 220px"><span>Material</span><input data-k="name" value="${esc(m.name)}" placeholder="e.g. Solid oak"></label>
      <label class="field"><span>Wood species</span><input data-k="species" value="${esc(m.species)}" placeholder="Wood only, e.g. Quercus robur"></label>
      <label class="field" style="flex:0 1 110px"><span>Share %</span><input data-k="sharePercent" type="number" step="0.1" min="0" max="100" value="${esc(m.sharePercent)}" placeholder="0–100"></label>
    </div>
    <div class="row">
      <label class="field" style="flex:2 1 220px"><span>Origin</span><input data-k="origin" value="${esc(m.origin)}" placeholder="Forest region or supplier"></label>
      <label class="field"><span>Harvest geolocation</span><input data-k="harvestGeolocation" value="${esc(m.harvestGeolocation)}" placeholder="lat, lon (wood only)"></label>
      <label class="check-field" style="flex:0 1 130px;margin-top:20px"><input type="checkbox" data-k="recyclable" ${m.recyclable ? 'checked' : ''}>Recyclable</label>
    </div>
    <div class="legality ${m.species || docs.length ? '' : 'hidden'}">
      <div class="sub-title">Timber legality documents</div>
      ${doc(0)}${doc(1)}
    </div>`;
  el.querySelector('.remove').onclick = () => { el.remove(); updateMeter(); };
  el.querySelector('[data-k=species]').addEventListener('input', (e) => {
    if (e.target.value.trim()) el.querySelector('.legality').classList.remove('hidden');
  });
  el.querySelector('[data-k=sharePercent]').addEventListener('input', updateMeter);
  return el;
}
function certRow(c = {}) {
  const el = document.createElement('div');
  el.className = 'subcard cert';
  el.innerHTML = `
    <button type="button" class="btn ghost icon remove" aria-label="Remove certificate">${icon('x', 'sm')}</button>
    <div class="row">
      <label class="field"><span>Certificate type</span><input data-k="type" value="${esc(c.type)}" placeholder="e.g. FSC Chain of Custody"></label>
      <label class="field"><span>Issuer</span><input data-k="issuer" value="${esc(c.issuer)}" placeholder="Certification body"></label>
      <label class="field"><span>Number</span><input data-k="number" value="${esc(c.number)}" placeholder="Certificate number"></label>
    </div>
    <div class="row">
      <label class="field"><span>Issued on</span><input data-k="issuedOn" type="date" value="${esc(c.issuedOn)}"></label>
      <label class="field"><span>Valid until</span><input data-k="validUntil" type="date" value="${esc(c.validUntil)}"><span class="err">Must be after the issue date.</span></label>
      <label class="field"><span>Scope</span><input data-k="scope" value="${esc(c.scope)}" placeholder="Product or process covered"></label>
    </div>`;
  el.querySelector('.remove').onclick = () => el.remove();
  return el;
}
const rowVal = (row) => {
  const o = {};
  $$('[data-k]', row).forEach((i) => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value; });
  return o;
};

function updateMeter() {
  const rows = $$('#materials .material');
  const sum = rows.reduce((a, r) => a + (Number(r.querySelector('[data-k=sharePercent]').value) || 0), 0);
  const m = $('#meter');
  m.classList.toggle('hidden', rows.length === 0);
  const ok = Math.abs(sum - 100) < 0.05;
  m.className = 'meter ' + (rows.length ? (ok ? 'ok' : 'warn') : 'hidden');
  $('#meter-text').innerHTML = ok ? `${icon('check', 'sm')} Composition adds up to 100 %` : `Composition: ${Math.round(sum * 10) / 10} % of 100 %`;
  $('#meter-bar').style.width = Math.min(100, sum) + '%';
  return { sum, ok, count: rows.length };
}

function readNewForm() {
  const data = collect($('#view-new'));
  data.materials = $$('#materials .material').map((r) => {
    const v = rowVal(r);
    const docs = [0, 1].filter((i) => v[`doc${i}type`] || v[`doc${i}ref`]).map((i) => ({ type: v[`doc${i}type`], reference: v[`doc${i}ref`], issuer: v[`doc${i}issuer`] }));
    return { name: v.name, species: v.species, sharePercent: v.sharePercent, origin: v.origin, harvestGeolocation: v.harvestGeolocation, recyclable: v.recyclable, legalityDocuments: docs };
  });
  data.certificates = $$('#certificates .cert').map(rowVal);
  return data;
}

function validateNewForm() {
  let firstBad = null;
  const mark = (input, bad, msg) => { setInvalid(input, bad, msg); if (bad && !firstBad) firstBad = input; };
  $$('#view-new [required]').forEach((i) => mark(i, !i.value.trim()));
  $$('#certificates .cert').forEach((r) => {
    const from = r.querySelector('[data-k=issuedOn]').value;
    const to = r.querySelector('[data-k=validUntil]');
    mark(to, from && to.value && to.value < from);
  });
  const meter = updateMeter();
  let msg = '';
  if (meter.count && !meter.ok) {
    msg = `Material shares add up to ${Math.round(meter.sum * 10) / 10} %; they must add up to 100 %.`;
    if (!firstBad) firstBad = $('#materials [data-k=sharePercent]');
  }
  $('#form-error').textContent = firstBad ? msg || 'Please fix the highlighted fields.' : '';
  if (firstBad) firstBad.focus();
  return !firstBad;
}

function fillNewForm(input) {
  const form = $('#view-new');
  $$('input[name], textarea[name]', form).forEach((el) => {
    let v = getPath(input, el.name);
    if (Array.isArray(v)) v = v.join('\n');
    el.value = v ?? '';
    setInvalid(el, false);
  });
  $('#materials').innerHTML = '';
  (input.materials || []).forEach((m) => $('#materials').appendChild(materialRow(m)));
  $('#certificates').innerHTML = '';
  (input.certificates || []).forEach((c) => $('#certificates').appendChild(certRow(c)));
  $('#form-error').textContent = '';
  updateMeter();
}

// ---------- registration progress overlay ----------
function progress(title, steps) {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="pg-title">
      <h2 id="pg-title">${esc(title)}</h2>
      <ol class="progress">${steps.map(([t, s]) => `<li><span class="st"></span><div>${esc(t)}<small>${esc(s)}</small></div></li>`).join('')}</ol>
      <div class="pg-foot"></div></div>`;
  document.body.appendChild(ov);
  const lis = $$('.progress li', ov);
  const set = (i) => lis.forEach((li, k) => {
    li.className = k < i ? 'done' : k === i ? 'active' : '';
    li.querySelector('.st').innerHTML = k < i ? icon('check') : k === i ? '<span class="spinner" style="width:12px;height:12px"></span>' : '';
  });
  set(0);
  return {
    step: set,
    done(html) { set(lis.length); $('#pg-title', ov).textContent = 'Done'; $('.pg-foot', ov).innerHTML = html || ''; const b = $('.pg-foot button', ov); if (b) b.focus(); },
    close: () => ov.remove(),
    el: ov,
  };
}

// ---------- views ----------
function show(view) {
  ['new', 'detail', 'empty'].forEach((v) => $('#view-' + v).classList.toggle('hidden', v !== view));
}

/** Passports matching the search box and status filter (all words must match, case-insensitive). */
function filtered() {
  const words = $('#plist-q').value.toLowerCase().split(/\s+/).filter(Boolean);
  const status = $('#plist-status').value;
  return passports.filter((p) => {
    if (status && p.status !== status) return false;
    const hay = [p.name, p.batch, p.serial, p.passportId, p.manufacturer, p.status, p.id].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

function renderList() {
  const ul = $('#plist');
  const shown = filtered();
  $('#count-badge').textContent = shown.length === passports.length ? passports.length : `${shown.length} / ${passports.length}`;
  $('#plist-empty').classList.toggle('hidden', shown.length > 0);
  $('#plist-empty').textContent = passports.length ? 'No passport matches this search.' : 'No passports yet.';
  ul.innerHTML = shown.map((p) => {
    const st = stats && stats.perPassport[p.id];
    const chainBadge = !st ? '' : st.ok ? `<span class="badge ok" title="All versions match the on-chain checksums">${icon('check', 'sm')}on-chain</span>` : st.error ? `<span class="badge warn" title="${esc(st.error)}">unreachable</span>` : '<span class="badge bad">mismatch</span>';
    return `<li><button type="button" data-id="${esc(p.id)}" ${p.id === currentId ? 'aria-current="true"' : ''}>
      <span class="t">${esc(p.name)}</span>
      <span class="s">${statusBadge(p.status)}<span>v${esc(p.version)}</span>${chainBadge}</span>
      <span class="s mono xs">${esc(p.batch || '')}</span>
    </button></li>`;
  }).join('');
  $$('button', ul).forEach((b) => (b.onclick = () => openPassport(b.dataset.id)));
}

function renderKpis() {
  $('#k-passports').textContent = passports.length;
  if (!stats) return;
  if (stats.unreachable && stats.unreachable === stats.passports) {
    $('#k-versions').textContent = '—';
    $('#k-verified').textContent = '—';
    $('#k-verified-lbl').textContent = 'Registry unreachable';
    return;
  }
  $('#k-versions').textContent = stats.versions;
  $('#k-verified').textContent = `${stats.verifiedVersions} / ${stats.versions}`;
  $('#k-verified-lbl').textContent = stats.mismatches ? `${stats.mismatches} version(s) do NOT match` : 'Versions verified on-chain';
  const ico = $('#k-verified-ico');
  ico.className = 'ico ' + (stats.mismatches ? 'bad' : 'ok');
  ico.innerHTML = icon(stats.mismatches ? 'shieldx' : 'shield');
}

async function loadList() {
  passports = await api('/api/passports');
  renderList();
  renderKpis();
  api('/api/stats').then((s) => { stats = s; renderList(); renderKpis(); }).catch(() => {});
}

function newPassport() {
  currentId = null;
  renderList();
  fillNewForm({ countryOfOrigin: 'XK', materials: [{}], certificates: [{}] });
  show('new');
  history.replaceState(null, '', '/');
  $('#view-new input[name="product.name"]').focus();
}

function setNotice(html, kind = 'ok') {
  if (html) html = html.replace(/docker compose up -d/g, '<code style="white-space:nowrap">docker compose up -d</code>');
  $('#detail-notice').innerHTML = html ? `<div class="notice ${kind}">${icon(kind === 'ok' ? 'check' : 'info')}<div>${html}</div></div>` : '';
}

async function openPassport(id, notice) {
  currentId = id;
  renderList();
  show('detail');
  history.replaceState(null, '', '/?id=' + encodeURIComponent(id));
  setNotice(notice);
  if (notice) window.scrollTo({ top: 0, behavior: 'smooth' });
  $$('#view-detail > .card').forEach((c) => c.classList.remove('hidden'));
  $('#d-name').innerHTML = '<span class="skeleton" style="display:block;width:60%;height:28px"></span>';
  $('#d-timeline').innerHTML = '<li><span class="skeleton" style="display:block;height:60px"></span></li>';
  try {
    const versions = await api(`/api/passports/${encodeURIComponent(id)}/versions`);
    renderDetail(id, versions);
  } catch (e) {
    if (currentId !== id) return;
    $$('#view-detail > .card').forEach((c) => c.classList.add('hidden'));
    setNotice(`<b>Could not load this passport.</b> ${esc(friendly(e))}`, 'err');
  }
}

function renderDetail(id, versions) {
  const latest = versions[versions.length - 1];
  const d = latest.data || {};
  const verifyPath = `/verify?id=${encodeURIComponent(id)}`;
  const verifyUrl = `${config.publicBaseUrl}${verifyPath}`;
  const address = id.split(':').pop();
  $('#d-pid').textContent = d.passportId || 'Passport';
  $('#d-name').textContent = (d.product && d.product.name) || '(untitled)';
  $('#d-meta').innerHTML = [
    statusBadge(d.status),
    d.product && d.product.batch ? `<span class="badge outline">Batch ${esc(d.product.batch)}</span>` : '',
    d.product && d.product.serial ? `<span class="badge outline">S/N ${esc(d.product.serial)}</span>` : '',
    `<span class="badge blue">${icon('flag', 'sm')}Made in ${countryName(d.countryOfOrigin)}</span>`,
  ].join(' ');
  $('#d-kv').innerHTML = `
    <dt>TAR id</dt><dd>${idLine(id, 'Copy TAR id')}</dd>
    <dt>Latest version</dt><dd>v${latest.version} of ${versions.length}</dd>
    <dt>Latest checksum</dt><dd>${idLine(String(latest.checksum).toLowerCase(), 'Copy checksum')}</dd>
    <dt>Smart contract</dt><dd><span class="inline"><code class="mono">${esc(short(address, 6))}</code>${config.explorerUrl ? `<a class="small" href="${esc(config.explorerUrl)}/address/${esc(address)}" target="_blank" rel="noopener">explorer ${icon('ext', 'sm')}</a>` : ''}</span></dd>
    <dt>Signed by</dt><dd>${d.proof ? idLine(d.proof.issuer, 'Copy issuer address') : '<span class="muted">not signed</span>'}</dd>
    <dt>Profile (@context)</dt><dd>${d['@context'] ? idLine(d['@context'], 'Copy profile id') : '—'}</dd>`;
  $('#d-qr').src = `/api/qr/${encodeURIComponent(id)}`;
  $('#d-verify-url').innerHTML = idLine(verifyUrl, 'Copy public link');
  $('#d-open-verify').href = verifyPath;
  $('#d-print').href = `/print?id=${encodeURIComponent(id)}`;
  $('#d-vcount').textContent = `${versions.length} version${versions.length === 1 ? '' : 's'}`;

  $('#d-timeline').innerHTML = versions.slice().reverse().map((v) => {
    const vd = v.data || {};
    const last = (vd.lifecycle || [])[(vd.lifecycle || []).length - 1] || {};
    const detail = eventDetail(last);
    return `<li>
      <span class="node">${eventIcon(last.type)}</span>
      <div class="head"><b>${esc(eventLabel(last.type))}</b><span class="badge outline">v${v.version}</span>${statusBadge(vd.status)}<span class="when">${fmtDate(vd.updatedAt || last.at)}</span></div>
      ${detail || last.note ? `<div class="body">${esc(detail)}${detail && last.note ? ' · ' : ''}${last.note ? `<span class="muted">${esc(last.note)}</span>` : ''}</div>` : ''}
      <div class="body xs muted inline" style="margin-top:4px">${icon('hash', 'sm')}<span class="mono">${esc(short(String(v.checksum).toLowerCase(), 8))}</span> · <a href="${verifyPath}&v=${v.version}" target="_blank" rel="noopener">verify v${v.version}</a></div>
    </li>`;
  }).join('');
}

// ---------- events ----------
function selectEvent(type) {
  $('#ev-type').value = type;
  $$('#ev-seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === type)));
  $$('.ev-fields').forEach((el) => el.classList.toggle('hidden', el.dataset.for !== type));
  $$('#form-event .field').forEach((f) => f.classList.remove('invalid'));
}

async function submitNew(e) {
  e.preventDefault();
  if (!validateNewForm()) return;
  const btn = $('#btn-submit');
  btn.disabled = true;
  const pg = progress('Registering passport', [
    ['Canonicalise the passport (JCS, RFC 8785)', 'Fixed key order and formatting, so the hash is reproducible'],
    ['Compellio Registry deploys the passport\'s smart contract', 'POST /api/v1/TAR · usually 4–5 seconds on the local chain'],
    ['SHA-256 checksum anchored on-chain', 'Readable by anyone with getChecksum(version)'],
  ]);
  setTimeout(() => pg.step(1), 350);
  try {
    const { tar } = await api('/api/passports', { method: 'POST', body: readNewForm() });
    pg.step(2);
    await new Promise((r) => setTimeout(r, 450));
    pg.done(`<div class="notice ok" style="margin:16px 0 12px">${icon('check')}<div>Registered as <span class="mono">${esc(short(tar.id, 8))}</span>, version ${tar.version}.</div></div>
      <div class="row tight"><button class="btn primary" type="button" id="pg-view">View passport</button><a class="btn" href="/verify?id=${encodeURIComponent(tar.id)}" target="_blank" rel="noopener">${icon('shield', 'sm')}Open public page</a></div>`);
    $('#pg-view').onclick = pg.close;
    await loadList();
    await openPassport(tar.id, `<b>Passport registered.</b> Checksum <span class="mono">${esc(short(String(tar.checksum).toLowerCase(), 8))}</span> is now held by the passport's own smart contract.`);
    toast('Passport registered on the Registry');
  } catch (err) {
    pg.close();
    $('#form-error').textContent = friendly(err);
    toast(friendly(err), 'err', 9000);
  } finally {
    btn.disabled = false;
    refreshHealth();
  }
}

async function submitEvent(e) {
  e.preventDefault();
  if (!currentId) return;
  const type = $('#ev-type').value;
  // inline validation
  if (type === 'certificate_added') {
    const t = $('#form-event [name="certificate.type"]');
    const num = $('#form-event [name="certificate.number"]');
    setInvalid(t, !t.value.trim() && !num.value.trim());
    const from = $('#form-event [name="certificate.issuedOn"]').value;
    const to = $('#form-event [name="certificate.validUntil"]');
    setInvalid(to, from && to.value && to.value < from);
    if ($('#form-event .field.invalid')) return;
  }
  if (type === 'note') {
    const n = $('#ev-note');
    setInvalid(n, !n.value.trim());
    if (!n.value.trim()) { n.focus(); return; }
  }
  const btn = $('#btn-event');
  btn.disabled = true;
  const pg = progress('Recording event', [
    ['Build the next version from the latest one', 'The full passport plus the new lifecycle entry'],
    ['PUT the new version to the Registry', 'PUT /api/v1/TAR/{id}'],
    ['New checksum pushed to the passport\'s contract', 'Earlier versions remain readable and verifiable'],
  ]);
  setTimeout(() => pg.step(1), 250);
  try {
    const body = collect($('#form-event'));
    const { tar } = await api(`/api/passports/${encodeURIComponent(currentId)}/events`, { method: 'POST', body });
    pg.step(2);
    await new Promise((r) => setTimeout(r, 350));
    pg.close();
    $('#form-event').reset();
    selectEvent('certificate_added');
    await loadList();
    await openPassport(currentId, `<b>Version ${tar.version} recorded.</b> New checksum <span class="mono">${esc(short(String(tar.checksum).toLowerCase(), 8))}</span> pushed on-chain. Earlier versions remain readable.`);
    toast(`Version ${tar.version} recorded`);
  } catch (err) {
    pg.close();
    toast(friendly(err), 'err', 9000);
  } finally {
    btn.disabled = false;
  }
}

async function refreshHealth() {
  const h = await pollHealth();
  const dot = (id, ok) => { $(id).className = 'dot ' + (ok ? 'ok' : 'bad'); };
  dot('#k-reg', h.registry);
  dot('#k-chain', h.chain);
  $('#k-chain-lbl').textContent = h.chain ? `Blockchain (chain ${h.chainId})` : 'Blockchain offline';
  $('#k-queue').innerHTML = h.queue ? `<span class="spinner" style="width:11px;height:11px"></span> ${h.queue} registering` : 'Queue idle';
  const off = $('#offline');
  if (h.server === false) {
    off.innerHTML = `${icon('alert')}<div><b>The OriginPass server is not responding.</b> Restart it with <code>npm start</code>.</div>`;
  } else if (!h.registry || !h.chain) {
    off.innerHTML = `${icon('alert')}<div><b>${!h.registry ? 'The Compellio Registry API' : 'The blockchain'} is not reachable.</b> Start Docker Desktop, then run <code>docker compose up -d</code> in the project folder. Passports can't be created or verified until it's back.</div>`;
  }
  off.classList.toggle('hidden', h.server !== false && h.registry && h.chain);
}

// ---------- init ----------
async function init() {
  renderHeader('console', { health: true });
  $$('[data-ic]').forEach((el) => { el.innerHTML = icon(el.dataset.ic); });
  $('#btn-new').innerHTML = `${icon('plus', 'sm')}New passport`;
  $('[data-action=new]').innerHTML = `${icon('plus', 'sm')}Create a passport`;
  $('#btn-fill').innerHTML = `${icon('zap', 'sm')}Fill example`;
  $('#add-material').innerHTML = `${icon('plus', 'sm')}Add material`;
  $('#add-cert').innerHTML = `${icon('plus', 'sm')}Add certificate`;
  $('#btn-submit').innerHTML = `${icon('shield', 'sm')}Register passport on the Registry`;
  $('#btn-event').innerHTML = `${icon('plus', 'sm')}Add event as new version`;
  $('#d-open-verify').innerHTML = `${icon('shield', 'sm')}Public page`;
  $('#d-print').innerHTML = `${icon('print', 'sm')}Print passport`;
  $('#ev-seg').innerHTML = EVENT_TYPES.map(([t, l, ic]) => `<button type="button" data-type="${t}" aria-pressed="false">${icon(ic, 'sm')}${l}</button>`).join('');
  $$('#ev-seg button').forEach((b) => (b.onclick = () => selectEvent(b.dataset.type)));

  config = await api('/api/config');
  $('#plist-status').innerHTML += config.statuses.map((s) => `<option value="${s}">${esc(statusLabel(s))}</option>`).join('');
  $('#plist-q').addEventListener('input', renderList);
  $('#plist-status').addEventListener('change', renderList);
  $('#ev-status').innerHTML = config.statuses.map((s) => `<option value="${s}">${esc(statusLabel(s))}</option>`).join('');
  $('#btn-new').onclick = newPassport;
  $('[data-action=new]').onclick = newPassport;
  $('#btn-cancel').onclick = () => (passports.length ? openPassport(passports[0].id) : show('empty'));
  $('#btn-fill').onclick = async () => { fillNewForm(await api('/api/demo-input')); toast('Example data filled in (fictional demo data)'); };
  $('#add-material').onclick = () => { $('#materials').appendChild(materialRow()); updateMeter(); };
  $('#add-cert').onclick = () => $('#certificates').appendChild(certRow());
  $('#view-new').onsubmit = submitNew;
  $('#view-new').addEventListener('input', (e) => { if (e.target.closest('.field.invalid') && e.target.value.trim()) setInvalid(e.target, false); });
  $('#form-event').onsubmit = submitEvent;
  selectEvent('certificate_added');

  refreshHealth();
  setInterval(refreshHealth, 6000);
  await loadList();
  const id = new URLSearchParams(location.search).get('id');
  if (id) openPassport(id);
  else if (passports.length) openPassport(passports[0].id);
  else show('empty');
}
init().catch((e) => toast(friendly(e), 'err', 10000));
