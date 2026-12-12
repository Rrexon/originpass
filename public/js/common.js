// Small shared helpers for the browser pages.
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export async function api(path, opts = {}) {
  const init = { headers: {}, ...opts };
  if (opts.body !== undefined && typeof opts.body !== 'string') {
    init.body = JSON.stringify(opts.body);
    init.headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, init);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
  if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
  return data;
}

export function toast(msg, isErr = false, ms = 4500) {
  const el = document.createElement('div');
  el.className = 'toast' + (isErr ? ' err' : '');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

export const fmtDate = (s) => {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d)) return esc(s);
  return d.toLocaleString(undefined, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
};
export const fmtDay = (s) => {
  if (!s) return '—';
  const d = new Date(s);
  if (isNaN(d)) return esc(s);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: '2-digit' });
};
export const short = (h, n = 10) => (h && h.length > 2 * n + 2 ? `${h.slice(0, n + 2)}…${h.slice(-n)}` : h || '');

const STATUS_CLASS = { manufactured: 'blue', in_stock: 'blue', shipped: 'wood', sold: 'wood', in_use: 'ok', repaired: 'warn', end_of_life: 'bad', recycled: 'ok' };
export const statusBadge = (s) => `<span class="badge status ${STATUS_CLASS[s] || ''}">${esc(String(s || 'unknown').replace(/_/g, ' '))}</span>`;

const EVENT_LABEL = { created: 'Passport issued', certificate_added: 'Certificate added', shipped: 'Shipped', repaired: 'Repaired', status_change: 'Status change', recycled: 'Recycled', note: 'Note' };
export const eventLabel = (t) => EVENT_LABEL[t] || t;

export const COUNTRY = { XK: 'Kosovo', DE: 'Germany', AT: 'Austria', IT: 'Italy', NL: 'Netherlands', AL: 'Albania', MK: 'North Macedonia' };
export const countryName = (c) => (COUNTRY[c] ? `${COUNTRY[c]} (${c})` : esc(c || '—'));

/** Health pills in the top bar. */
export async function pollHealth() {
  const set = (id, ok, label) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelector('.dot').className = 'dot ' + (ok ? 'ok' : 'bad');
    if (label) el.lastChild.textContent = label;
  };
  try {
    const h = await api('/api/health');
    set('health-registry', h.registry, 'Registry API');
    set('health-chain', h.chain, h.chain ? `Chain ${h.chainId}` : 'Chain offline');
    const q = document.getElementById('health-queue');
    if (q) {
      q.classList.toggle('hidden', !h.queue);
      q.lastChild.textContent = `${h.queue} registering`;
    }
  } catch {
    set('health-registry', false);
    set('health-chain', false);
  }
}
