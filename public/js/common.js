import { initI18n, langSwitchHtml, bindLangSwitch, locale } from './i18n.js';
// Shared helpers for every OriginPass page: DOM helpers, icons, header, toasts, formatting.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- icons (simple stroke icons, 24x24 grid) ----------
const P = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  shieldx: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9.5 9.5 5 5m0-5-5 5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7l10-5z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  bank: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-7 10 7z"/>',
  recycle: '<path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7L5 13"/><path d="M11 19h8.2a1.8 1.8 0 0 0 1.6-2.7L19 13"/><path d="m14 16-3 3 3 3"/><path d="M8.3 6.6 10.4 3a1.8 1.8 0 0 1 3.1 0l2.2 3.8"/><path d="m4.6 10.6 3.7-1.9-.7-4"/><path d="m19.4 10.6-3.7-1.9.7-4"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M8.2 13.4 7 22l5-3 5 3-1.2-8.6"/>',
  truck: '<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 9h6v6H9zM9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  play: '<path d="m5 3 14 9-14 9z"/>',
  refresh: '<path d="M21 2v6h-6M3 22v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L21 8M3 16l2.6 2.4A9 9 0 0 0 20.5 15"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.7-4 3-9 3s-9-1.3-9-3M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  qr: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4z"/>',
};
export const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;

// ---------- header shared by every page ----------
export function renderHeader(active, { health = false } = {}) {
  const el = document.getElementById('topbar');
  if (!el) return;
  const link = (href, key, label, ic) => `<a href="${href}" ${active === key ? 'aria-current="page"' : ''}>${icon(ic, 'sm')}${label}</a>`;
  el.innerHTML = `
    <div class="inner">
      <a class="brand" href="/"><img src="/img/logo.svg" alt=""> OriginPass <span class="tag">Digital Product Passports · Made in Kosovo</span></a>
      <nav class="topnav" aria-label="Main">
        ${link('/', 'console', 'Console', 'layers')}
        ${link('/verify', 'verify', 'Verify', 'shield')}
        ${link('/demo', 'demo', 'Demo passport', 'play')}
      </nav>
      <span class="spacer"></span>
      ${langSwitchHtml()}
      <div class="who" id="who"></div>
      ${health ? `<div class="health" aria-live="polite">
        <span class="pill" id="health-registry" title="Compellio Registry API"><span class="dot"></span><span class="lbl">Registry</span></span>
        <span class="pill" id="health-chain" title="Blockchain RPC"><span class="dot"></span><span class="lbl">Chain</span></span>
      </div>` : ''}
    </div>`;
  bindLangSwitch(el);
  renderWho(active);
}

/** Signed-in role (or "Public view") in the header, with Log out. */
async function renderWho(active) {
  const el = document.getElementById('who');
  if (!el) return;
  try {
    const me = await api('/api/me');
    if (!me.signedIn) throw new Error('signed out');
    el.innerHTML = `<span class="pill role" title="Signed in to the manufacturer console">${icon('user', 'sm')}<span class="lbl">${esc(me.user)} · Manufacturer</span></span>
      <button type="button" class="btn ghost sm logout" id="btn-logout" title="Log out">${icon('logout', 'sm')}<span class="lbl">Log out</span></button>`;
    document.getElementById('btn-logout').onclick = async () => { await api('/api/logout', { method: 'POST', body: {} }); location.href = '/verify'; };
  } catch {
    el.innerHTML = active === 'console' ? '' : `<span class="pill role public" title="No login needed to verify a passport">${icon('globe', 'sm')}<span class="lbl">Public view</span></span>`;
  }
}

export async function api(path, opts = {}) {
  const init = { headers: {}, ...opts };
  if (opts.body !== undefined && typeof opts.body !== 'string') {
    init.body = JSON.stringify(opts.body);
    init.headers['Content-Type'] = 'application/json';
  }
  let res;
  try {
    res = await fetch(path, init);
  } catch {
    throw new Error('The OriginPass server is not reachable. Is "npm start" still running?');
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
  if (!res.ok) throw Object.assign(new Error((data && data.error) || `HTTP ${res.status}`), { status: res.status });
  return data;
}

/** Turn technical errors into messages a manufacturer understands, keeping the hint how to fix it. */
export function friendly(err) {
  const m = String((err && err.message) || err || '');
  if (/unreachable|ECONNREFUSED|fetch failed/i.test(m)) return 'The Compellio Registry is not reachable. Start Docker Desktop, then run: docker compose up -d';
  if (/Contract deployment failed/i.test(m)) return 'The Registry could not write to the blockchain (chain unreachable or wallet without funds). Check: docker compose ps';
  if (/No record with this id/i.test(m)) return 'This passport was not found in the Registry. The id may be wrong, or the demo data was reset.';
  if (/Not a TAR id/i.test(m)) return 'That does not look like a passport id. It should start with urn:tar:eip155.';
  return m;
}

export function toast(msg, kind = 'ok', ms = 4500) {
  let box = document.querySelector('.toasts');
  if (!box) {
    box = document.createElement('div');
    box.className = 'toasts';
    box.setAttribute('role', 'status');
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = 'toast ' + (kind === 'err' ? 'err' : 'ok');
  el.innerHTML = `${icon(kind === 'err' ? 'alert' : 'check')}<div>${esc(msg)}</div>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

export async function copyText(text, label = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(label); }
  catch { // non-secure origins (LAN IP) have no clipboard API
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(label); } catch { toast('Copy not available here', 'err'); }
    ta.remove();
  }
}
/** An id shown truncated, with a copy button. */
export const idLine = (value, label = 'Copy') => `<span class="idline"><code title="${esc(value)}">${esc(value)}</code><button type="button" class="btn ghost icon" data-copy="${esc(value)}" aria-label="${esc(label)}" title="${esc(label)}">${icon('copy', 'sm')}</button></span>`;
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-copy]');
  if (b) copyText(b.dataset.copy);
});

export const fmtDate = (s) => {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d)) return esc(s);
  return d.toLocaleString(locale(), { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
};
export const fmtDay = (s) => {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d)) return esc(s);
  return d.toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: '2-digit' });
};
export const short = (h, n = 10) => (h && h.length > 2 * n + 2 ? `${h.slice(0, n + 2)}…${h.slice(-n)}` : h || '');

const STATUS_CLASS = { manufactured: 'blue', in_stock: 'blue', shipped: 'wood', sold: 'wood', in_use: 'ok', repaired: 'warn', end_of_life: 'bad', recycled: 'ok' };
export const statusLabel = (s) => String(s || 'unknown').replace(/_/g, ' ');
export const statusBadge = (s) => `<span class="badge status ${STATUS_CLASS[s] || ''}">${esc(statusLabel(s))}</span>`;

const EVENT = {
  created: ['Passport issued', 'star'], certificate_added: ['Certificate added', 'award'], shipped: ['Shipped', 'truck'],
  repaired: ['Repaired', 'wrench'], status_change: ['Status change', 'flag'], recycled: ['Recycled', 'recycle'], note: ['Note', 'note'],
};
export const eventLabel = (t) => (EVENT[t] || [t])[0];
export const eventIcon = (t) => icon((EVENT[t] || [0, 'note'])[1]);
/** One-line summary of a lifecycle entry's details. */
export function eventDetail(e) {
  if (!e) return '';
  if (e.certificate) return `${e.certificate.type}${e.certificate.number ? ` (${e.certificate.number})` : ''}`;
  if (e.destination) return `→ ${e.destination}`;
  if (e.facility) return `at ${e.facility}`;
  if (e.type === 'status_change' && e.status) return `Status: ${statusLabel(e.status)}`;
  return '';
}

export const COUNTRY = { XK: 'Kosovo', DE: 'Germany', AT: 'Austria', IT: 'Italy', NL: 'Netherlands', AL: 'Albania', MK: 'North Macedonia' };
export const countryName = (c) => (COUNTRY[c] ? `${COUNTRY[c]} (${c})` : esc(c || '—'));

/** Health pills in the header. Returns the health object. */
export async function pollHealth() {
  const set = (id, ok) => {
    const el = document.getElementById(id);
    if (el) el.querySelector('.dot').className = 'dot ' + (ok ? 'ok' : 'bad');
  };
  try {
    const h = await api('/api/health');
    set('health-registry', h.registry);
    set('health-chain', h.chain);
    const c = document.getElementById('health-chain');
    if (c) c.querySelector('.lbl').textContent = h.chain ? `Chain ${h.chainId}` : 'Chain offline';
    return h;
  } catch {
    set('health-registry', false);
    set('health-chain', false);
    return { registry: false, chain: false, server: false };
  }
}

// Albanian interface translation (no-op in English)
initI18n();
