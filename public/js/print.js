// Printable passport: one A4 sheet with QR code and a live on-chain verification status.
import { $, esc, api, friendly, fmtDay, fmtDate, statusLabel, eventLabel, eventDetail, countryName } from './common.js';
import { jcs, sha256Hex, parseTarId, onchainChecksum } from './verifier.js';
import { certState } from './rules.js';
import { verifySignature } from './signature.js';
import { langSwitchHtml, bindLangSwitch } from './i18n.js';

const id = new URLSearchParams(location.search).get('id');
$('#btn-print').onclick = () => window.print();
$('#btn-print').insertAdjacentHTML('beforebegin', langSwitchHtml());
bindLangSwitch();

async function main() {
  if (!id) { $('#sheet').innerHTML = '<p>No passport id given. Open this page from the console or the public page.</p>'; return; }
  $('#back').href = `/verify?id=${encodeURIComponent(id)}`;
  $('#back').textContent = '← Public page';
  let versions;
  try {
    versions = await api(`/api/passports/${encodeURIComponent(id)}/versions`);
  } catch (e) {
    $('#sheet').innerHTML = `<p class="notice err">${esc(friendly(e))}</p>`;
    return;
  }
  const latest = versions[versions.length - 1];
  const d = latest.data || {};
  const p = d.product || {}, m = d.manufacturer || {}, eol = d.endOfLife || {}, cf = d.carbonFootprint || {};
  const cfg = await api('/api/config').catch(() => ({ publicBaseUrl: location.origin }));
  const verifyUrl = `${cfg.publicBaseUrl}/verify?id=${encodeURIComponent(id)}`;
  document.title = `OriginPass passport · ${p.name || id}`;

  $('#sheet').innerHTML = `
    <div class="brandline"><img src="/img/logo.svg" alt="">OriginPass · Digital Product Passport<span>Printed ${fmtDate(new Date().toISOString())}</span></div>
    <div class="p-head">
      <div>
        <div class="eyebrow">${esc(d.passportId || '')}</div>
        <h1>${esc(p.name || 'Passport')}</h1>
        <div class="muted">${esc(m.name || '')} · Made in ${countryName(d.countryOfOrigin)}</div>
        <div id="status" class="status-strip pending">Checking the blockchain…</div>
      </div>
      <div style="text-align:center"><img class="qr" src="/api/qr/${encodeURIComponent(id)}" alt="QR code to the public verify page"><div class="xs muted">Scan to verify</div></div>
    </div>

    <h2>Product</h2>
    <div class="grid2">
      <dl class="kv">
        <dt>Model</dt><dd>${esc(p.model || '—')}</dd>
        <dt>Batch</dt><dd>${esc(p.batch || '—')}</dd>
        <dt>Serial</dt><dd>${esc(p.serial || '—')}</dd>
        <dt>Manufactured</dt><dd>${fmtDay(p.manufacturedOn)}</dd>
      </dl>
      <dl class="kv">
        <dt>Status</dt><dd>${esc(statusLabel(d.status))}</dd>
        <dt>Size / weight</dt><dd>${esc(p.dimensions || '—')}${p.weightKg ? ` · ${esc(p.weightKg)} kg` : ''}</dd>
        <dt>Carbon footprint</dt><dd>${cf.kgCO2e != null ? `${esc(cf.kgCO2e)} kg CO₂e` : '—'} <span class="muted xs">${esc(cf.boundary || '')}</span></dd>
        <dt>HS code</dt><dd>${esc((d.compliance || {}).hsCode || '—')}</dd>
      </dl>
    </div>

    <h2>Materials</h2>
    <table><thead><tr><th>Material</th><th>Species</th><th>Share</th><th>Origin</th><th>Legality documents</th></tr></thead><tbody>
      ${(d.materials || []).map((x) => `<tr><td>${esc(x.name)}</td><td><i>${esc(x.species || '—')}</i></td><td>${x.sharePercent != null ? esc(x.sharePercent) + ' %' : '—'}</td><td>${esc(x.origin || '—')}</td><td>${(x.legalityDocuments || []).map((l) => `${esc(l.type)} ${esc(l.reference)}`).join('<br>') || '—'}</td></tr>`).join('')}
    </tbody></table>

    <h2>Certificates</h2>
    <table><thead><tr><th>Certificate</th><th>Issuer</th><th>Number</th><th>Validity</th></tr></thead><tbody>
      ${(d.certificates || []).map((c) => `<tr><td>${esc(c.type)}</td><td>${esc(c.issuer)}</td><td>${esc(c.number)}</td><td>${esc(certState(c).label)}</td></tr>`).join('') || '<tr><td colspan="4">None</td></tr>'}
    </tbody></table>

    <div class="grid2">
      <div>
        <h2>Repair &amp; disassembly</h2>
        <p style="font-size:10pt">${esc(eol.repairInstructions || '—')}</p>
        ${(eol.disassemblySteps || []).length ? `<ol>${eol.disassemblySteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      </div>
      <div>
        <h2>Recycling</h2>
        <p style="font-size:10pt">${esc(eol.recyclingInstructions || '—')}</p>
        <h2>History</h2>
        <ol>${(d.lifecycle || []).map((e) => `<li>${fmtDay(e.at)} · ${esc(eventLabel(e.type))}${eventDetail(e) ? ` · ${esc(eventDetail(e))}` : ''}</li>`).join('')}</ol>
      </div>
    </div>

    <div class="foot">
      <div><b>Passport id (TAR):</b> <span class="mono">${esc(id)}</span></div>
      <div><b>Version ${latest.version} checksum:</b> <span class="mono">${esc(String(latest.checksum).toLowerCase())}</span></div>
      <div><b>Verify online:</b> <span class="mono">${esc(verifyUrl)}</span></div>
      <div style="margin-top:4px">A paper copy can't prove itself: scan the QR code to check the current passport against the blockchain. Demo data is fictional.</div>
    </div>`;

  // Live verification of the latest version (same method as the public page).
  const el = $('#status');
  try {
    const { address } = parseTarId(id);
    const computed = await sha256Hex(jcs(d));
    const oc = await onchainChecksum('/api/chain', address, latest.version);
    const ok = oc.checksum === computed;
    el.className = 'status-strip ' + (ok ? 'ok' : 'bad');
    const g = await verifySignature(d);
    const sig = !g.signed ? 'Not signed by the manufacturer.' : g.valid ? `Issued by ${esc(g.issuer)}, signature valid.` : `Manufacturer signature NOT valid (${esc(g.reason)}).`;
    el.innerHTML = `<span>${ok ? '✓' : '✗'}</span><div>${ok ? `Verified on-chain (version ${latest.version} of ${versions.length})` : 'Does NOT match the on-chain checksum'}<small>${sig} Checked ${fmtDate(new Date().toISOString())} · SHA-256(JCS) compared with getChecksum(${oc.index}) on contract ${esc(address)}</small></div>`;
  } catch (e) {
    el.className = 'status-strip bad';
    el.textContent = `Could not verify: ${friendly(e)}`;
  }
}
main();
