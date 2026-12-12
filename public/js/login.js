import { $, esc, api, icon, renderHeader } from './common.js';

renderHeader('console');
const next = (() => {
  const n = new URLSearchParams(location.search).get('next') || '/';
  return n.startsWith('/') && !n.startsWith('//') ? n : '/'; // only same-site paths
})();
const form = $('#login-form');
form.password.focus();
form.onsubmit = async (e) => {
  e.preventDefault();
  const btn = $('#login-btn');
  btn.disabled = true;
  $('#login-error').innerHTML = '';
  try {
    await api('/api/login', { method: 'POST', body: { user: form.user.value.trim(), password: form.password.value } });
    location.href = next;
  } catch (err) {
    $('#login-error').innerHTML = `<div class="notice err" style="margin:4px 0 8px">${icon('alert')}<div>${esc(err.message)}</div></div>`;
    form.password.select();
    btn.disabled = false;
  }
};
