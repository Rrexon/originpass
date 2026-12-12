import { $, $$, esc, api, toast, fmtDate, short, statusBadge, eventLabel, pollHealth, countryName } from './common.js';

let config = null;
let passports = [];
let currentId = null;

// ---------- form helpers ----------
function setPath(obj, path, value) {
  const keys = path.split('.');
  let o = obj;
  keys.slice(0, -1).forEach((k) => { o = o[k] = o[k] || {}; });
  o[keys[keys.length - 1]] = value;
}
function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
function collect(container) {
  const out = {};
  $$('input[name], select[name], textarea[name]', container).forEach((el) => {
    if (el.closest('.repeat-row')) return;
    if (el.closest('.ev-fields.hidden')) return; // event form: only the visible block
    setPath(out, el.name, el.type === 'checkbox' ? el.checked : el.value);
  });
  return out;
}

// ---------- repeatable rows ----------
function materialRow(m = {}) {
  const d = (m.legalityDocuments && m.legalityDocuments[0]) || {};
  const d2 = (m.legalityDocuments && m.legalityDocuments[1]) || {};
  const el = document.createElement('div');
  el.className = 'repeat-row material';
  el.innerHTML = `
    <button type="button" class="btn ghost small remove" title="Remove">✕</button>
    <div class="row">
      <label>Material<input data-k="name" value="${esc(m.name)}" placeholder="Solid walnut"></label>
      <label>Wood species<input data-k="species" value="${esc(m.species)}" placeholder="Juglans regia"></label>
      <label style="flex:0 1 110px">Share %<input data-k="sharePercent" type="number" step="0.1" value="${esc(m.sharePercent)}"></label>
    </div>
    <div class="row">
      <label>Origin (forest / supplier)<input data-k="origin" value="${esc(m.origin)}"></label>
      <label>Harvest geolocation<input data-k="harvestGeolocation" value="${esc(m.harvestGeolocation)}" placeholder="lat, lon"></label>
      <label style="flex:0 1 120px;padding-top:24px"><input type="checkbox" data-k="recyclable" ${m.recyclable ? 'checked' : ''}>Recyclable</label>
    </div>
    <div class="row">
      <label>Legality document<input data-k="doc1type" value="${esc(d.type)}" placeholder="Tree-felling permit"></label>
      <label>Reference<input data-k="doc1ref" value="${esc(d.reference)}"></label>
      <label>Issuer<input data-k="doc1issuer" value="${esc(d.issuer)}" placeholder="Kosovo Forest Agency"></label>
    </div>
    <div class="row">
      <label>2nd document<input data-k="doc2type" value="${esc(d2.type)}" placeholder="Transport document"></label>
      <label>Reference<input data-k="doc2ref" value="${esc(d2.reference)}"></label>
      <label>Issuer<input data-k="doc2issuer" value="${esc(d2.issuer)}"></label>
    </div>`;
  el.querySelector('.remove').onclick = () => el.remove();
  return el;
}
function certRow(c = {}) {
  const el = document.createElement('div');
  el.className = 'repeat-row cert';
  el.innerHTML = `
    <button type="button" class="btn ghost small remove" title="Remove">✕</button>
    <div class="row">
      <label>Certificate type<input data-k="type" value="${esc(c.type)}" placeholder="FSC Chain of Custody"></label>
      <label>Issuer<input data-k="issuer" value="${esc(c.issuer)}"></label>
      <label>Number<input data-k="number" value="${esc(c.number)}"></label>
    </div>
    <div class="row">
      <label>Issued on<input data-k="issuedOn" type="date" value="${esc(c.issuedOn)}"></label>
      <label>Valid until<input data-k="validUntil" type="date" value="${esc(c.validUntil)}"></label>
      <label>Scope<input data-k="scope" value="${esc(c.scope)}"></label>
    </div>`;
  el.querySelector('.remove').onclick = () => el.remove();
  return el;
}
const rowVal = (row) => {
  const o = {};
  $$('[data-k]', row).forEach((i) => { o[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value; });
  return o;
};

function readNewForm() {
  const data = collect($('#form-new'));
  data.materials = $$('#materials .material').map((r) => {
    const v = rowVal(r);
    const docs = [];
    if (v.doc1type || v.doc1ref) docs.push({ type: v.doc1type, reference: v.doc1ref, issuer: v.doc1issuer });
    if (v.doc2type || v.doc2ref) docs.push({ type: v.doc2type, reference: v.doc2ref, issuer: v.doc2issuer });
    return { name: v.name, species: v.species, sharePercent: v.sharePercent, origin: v.origin, harvestGeolocation: v.harvestGeolocation, recyclable: v.recyclable, legalityDocuments: docs };
  });
  data.certificates = $$('#certificates .cert').map(rowVal);
  return data;
}

function fillNewForm(input) {
  const form = $('#form-new');
  $$('input[name], textarea[name]', form).forEach((el) => {
    let v = getPath(input, el.name);
    if (Array.isArray(v)) v = v.join('\n');
    el.value = v ?? '';
  });
  $('#materials').innerHTML = '';
  (input.materials || []).forEach((m) => $('#materials').appendChild(materialRow(m)));
  $('#certificates').innerHTML = '';
  (input.certificates || []).forEach((c) => $('#certificates').appendChild(certRow(c)));
}

// ---------- views ----------
function show(view) {
  $('#view-new').classList.toggle('hidden', view !== 'new');
  $('#view-detail').classList.toggle('hidden', view !== 'detail');
}

function renderList() {
  const ul = $('#plist');
  $('#plist-empty').classList.toggle('hidden', passports.length > 0);
  ul.innerHTML = passports.map((p) => `
    <li data-id="${esc(p.id)}" class="${p.id === currentId ? 'active' : ''}">
      <div class="t">${esc(p.name)}</div>
      <div class="s">${statusBadge(p.status)} <span>v${esc(p.version)}</span> <span>${esc(p.batch || '')}</span></div>
    </li>`).join('');
  $$('li', ul).forEach((li) => (li.onclick = () => openPassport(li.dataset.id)));
}

async function loadList() {
  passports = await api('/api/passports');
  renderList();
}

function newPassport() {
  currentId = null;
  renderList();
  fillNewForm({ countryOfOrigin: 'XK', materials: [{}], certificates: [{}] });
  $('#submit-status').textContent = '';
  show('new');
  history.replaceState(null, '', '/');
}

async function openPassport(id, notice) {
  currentId = id;
  renderList();
  show('detail');
  history.replaceState(null, '', '/?id=' + encodeURIComponent(id));
  const n = $('#detail-notice');
  n.classList.toggle('hidden', !notice);
  n.className = 'notice' + (notice ? '' : ' hidden');
  n.innerHTML = notice || '';
  if (notice) window.scrollTo({ top: 0, behavior: 'smooth' });
  $('#d-name').textContent = 'Loading…';
  $('#d-versions').innerHTML = `<tr><td colspan="6" class="muted"><span class="spinner"></span> Reading versions from the Registry…</td></tr>`;
  try {
    const versions = await api(`/api/passports/${encodeURIComponent(id)}/versions`);
    renderDetail(id, versions);
  } catch (e) {
    $('#d-name').textContent = 'Could not load passport';
    $('#d-versions').innerHTML = `<tr><td colspan="6" class="notice err">${esc(e.message)}</td></tr>`;
  }
}

function renderDetail(id, versions) {
  const latest = versions[versions.length - 1];
  const d = latest.data || {};
  const verifyUrl = `${config.publicBaseUrl}/verify?id=${encodeURIComponent(id)}`;
  $('#d-pid').textContent = d.passportId || '';
  $('#d-name').textContent = (d.product && d.product.name) || '(untitled)';
  $('#d-meta').innerHTML = [
    statusBadge(d.status),
    d.product && d.product.batch ? `<span class="badge">Batch ${esc(d.product.batch)}</span>` : '',
    d.product && d.product.serial ? `<span class="badge">S/N ${esc(d.product.serial)}</span>` : '',
    `<span class="badge blue">Origin: ${countryName(d.countryOfOrigin)}</span>`,
  ].join(' ');
  $('#d-id').textContent = id;
  $('#d-version').textContent = `v${latest.version} of ${versions.length}`;
  $('#d-checksum').textContent = String(latest.checksum).toLowerCase();
  $('#d-context').textContent = d['@context'] || '—';
  $('#d-qr').src = `/api/qr/${encodeURIComponent(id)}`;
  $('#d-verify-url').href = verifyUrl;
  $('#d-verify-url').textContent = verifyUrl;
  $('#d-open-verify').href = `/verify?id=${encodeURIComponent(id)}`;

  $('#d-versions').innerHTML = versions.slice().reverse().map((v) => {
    const vd = v.data || {};
    const last = (vd.lifecycle || [])[vd.lifecycle ? vd.lifecycle.length - 1 : 0] || {};
    const detail = last.certificate ? `: ${esc(last.certificate.type)}` : last.destination ? ` → ${esc(last.destination)}` : last.facility ? ` @ ${esc(last.facility)}` : '';
    return `<tr>
      <td><b>v${v.version}</b></td>
      <td>${fmtDate(vd.updatedAt || last.at)}</td>
      <td>${esc(eventLabel(last.type))}${detail}${last.note ? `<div class="muted small">${esc(last.note)}</div>` : ''}</td>
      <td>${statusBadge(vd.status)}</td>
      <td class="mono" title="${esc(String(v.checksum).toLowerCase())}">${esc(short(String(v.checksum).toLowerCase(), 8))}</td>
      <td><a href="/verify?id=${encodeURIComponent(id)}&v=${v.version}" target="_blank">verify ↗</a></td>
    </tr>`;
  }).join('');
}

// ---------- events ----------
function syncEventFields() {
  const t = $('#ev-type').value;
  $$('.ev-fields').forEach((el) => el.classList.toggle('hidden', el.dataset.for !== t));
}

async function submitNew(e) {
  e.preventDefault();
  const btn = $('#btn-submit');
  btn.disabled = true;
  $('#submit-status').innerHTML = '<span class="spinner"></span> Registering TAR: deploying the passport\'s smart contract on the chain…';
  try {
    const { tar } = await api('/api/passports', { method: 'POST', body: readNewForm() });
    await loadList();
    await openPassport(tar.id, `<b>Passport registered.</b> TAR <span class="mono">${esc(tar.id)}</span>, version ${tar.version}. Checksum <span class="mono">${esc(short(String(tar.checksum).toLowerCase(), 8))}</span> is now held by the passport's smart contract.`);
    toast('Passport registered on the Registry');
  } catch (err) {
    $('#submit-status').textContent = '';
    toast(err.message, true, 8000);
  } finally {
    btn.disabled = false;
    pollHealth();
  }
}

async function submitEvent(e) {
  e.preventDefault();
  if (!currentId) return;
  const btn = $('#btn-event');
  btn.disabled = true;
  $('#event-status').innerHTML = '<span class="spinner"></span> PUT new version to the Registry and push checksum on-chain…';
  try {
    const body = collect($('#form-event'));
    const { tar } = await api(`/api/passports/${encodeURIComponent(currentId)}/events`, { method: 'POST', body });
    $('#form-event').reset();
    syncEventFields();
    await loadList();
    await openPassport(currentId, `<b>Version ${tar.version} recorded.</b> New checksum <span class="mono">${esc(short(String(tar.checksum).toLowerCase(), 8))}</span> pushed to the passport's smart contract. Earlier versions remain readable.`);
    toast(`Version ${tar.version} recorded`);
  } catch (err) {
    toast(err.message, true, 8000);
  } finally {
    btn.disabled = false;
    $('#event-status').textContent = '';
  }
}

// ---------- init ----------
async function init() {
  config = await api('/api/config');
  $('#ev-status').innerHTML = config.statuses.map((s) => `<option value="${s}">${s.replace(/_/g, ' ')}</option>`).join('');
  $('#btn-new').onclick = newPassport;
  $('#btn-fill').onclick = async () => fillNewForm(await api('/api/demo-input'));
  $('#add-material').onclick = () => $('#materials').appendChild(materialRow());
  $('#add-cert').onclick = () => $('#certificates').appendChild(certRow());
  $('#form-new').onsubmit = submitNew;
  $('#form-event').onsubmit = submitEvent;
  $('#ev-type').onchange = syncEventFields;
  syncEventFields();
  pollHealth();
  setInterval(pollHealth, 5000);
  await loadList();
  const id = new URLSearchParams(location.search).get('id');
  if (id) openPassport(id);
  else if (passports.length) openPassport(passports[0].id);
  else newPassport();
}
init().catch((e) => toast(e.message, true, 10000));
