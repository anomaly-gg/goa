// NETPIX Goa shell (GOA_PLAN.md G1): bottom tabs + the Home and Cafe tabs. The Overnight tab is app.js, unchanged.
// This file loads the data and draws the Cafe tab; home.js draws Home.
// Home/Cafe need no registration; only Overnight asks for a name + username.
import { call, $, esc, ic } from './api.js';
import { paintHome, mapUrl } from './home.js';

const TABS = ['home', 'overnight', 'account', 'cafe'];
let home = null;          // last /api/home
let problem = '';         // why there is no `home` yet (no internet, ...)
let night = null;         // last overnight state from app.js (null = not registered yet)

// ---------------- tabs ----------------
function tabFromHash() { const t = location.hash.slice(1); return TABS.includes(t) ? t : 'home'; }
function showTab() {
  const t = tabFromHash();
  for (const k of TABS) $('#t-' + k).classList.toggle('hidden', k !== t);
  for (const a of document.querySelectorAll('#tabbar a')) a.classList.toggle('on', a.dataset.tab === t);
  $('#h-top').classList.toggle('hidden', t !== 'home');      // the PC count belongs to Home; the bar above it stays
  $('#hero').classList.toggle('on', t === 'home');
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', showTab);
showTab();

// ---------------- data ----------------
async function load() {
  try { home = await call('/api/home'); $('#c-err').textContent = ''; }
  catch (e) { problem = e.message; if (!home) $('#c-err').textContent = e.message; }
  paintHome(home, night, problem); paintInfo(); paintGames();
}
document.addEventListener('overnight', e => { night = e.detail; paintHome(home, night, problem); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
// The free-PC count is live: refresh once a minute while the app is open on screen (the server sends about as often).
setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60e3);

// ---------------- Cafe: info ----------------
function ratesHtml(text) {
  return text.split('\n').filter(Boolean).map(line => {
    const m = line.match(/^(.+?)\s*[=:]\s*(.+)$/);
    return m ? `<div class="rate"><span class="amt">${esc(m[1])}</span><span class="dur">${esc(m[2])}</span></div>`
             : `<div class="rate"><span class="dur">${esc(line)}</span></div>`;
  }).join('');
}
// One button of the contact row. External links open outside the app.
function linkBtn(icon, label, href) {
  const ext = /^https:/.test(href) ? ' target="_blank" rel="noopener"' : '';
  return `<a class="qbtn" href="${esc(href)}"${ext}>${ic(icon)}${esc(label)}</a>`;
}

function paintInfo() {
  if (!home) return;
  const i = home.info;
  $('#c-rates').classList.toggle('hidden', !i.rates);
  $('#c-rates-list').innerHTML = ratesHtml(i.rates);
  $('#c-hours').classList.toggle('hidden', !i.hours);
  $('#c-hours-text').textContent = i.hours;
  $('#c-where').classList.toggle('hidden', !i.address && !i.map);
  $('#c-address').textContent = i.address;
  $('#c-address').classList.toggle('hidden', !i.address);
  $('#c-map').href = mapUrl(i) || '#';
  const contact = [];
  if (i.facebook) contact.push(linkBtn('chat', 'Facebook page', i.facebook));
  $('#c-contact-list').innerHTML = contact.join('');
  $('#c-contact').classList.toggle('hidden', !contact.length);
  $('#c-empty').classList.toggle('hidden', !!(i.rates || i.hours || i.address || i.map || contact.length || (home.games || []).length));
}

// ---------------- Cafe: games ----------------
// Category names as the seats show them (the cafe server sends them lowercase): LAN, Online, Apps.
const CAT = { lan: 'LAN', online: 'Online', app: 'Apps', apps: 'Apps', offline: 'Offline' };
const catLabel = c => CAT[String(c).toLowerCase()] || String(c).charAt(0).toUpperCase() + String(c).slice(1);
function paintGames() {
  const all = home?.games || [];
  $('#c-games').classList.toggle('hidden', !all.length);
  $('#c-games-n').textContent = all.length ? `(${all.length})` : '';
  const q = $('#c-games-q').value.trim().toLowerCase();
  const list = q ? all.filter(g => g.name.toLowerCase().includes(q)) : all;
  const by = {};
  for (const g of list) (by[g.category] = by[g.category] || []).push(g.name);
  $('#c-games-list').innerHTML = list.length
    ? Object.keys(by).sort((a, b) => (/^apps?$/i.test(a) - /^apps?$/i.test(b)) || a.localeCompare(b)).map(c => `<div class="gcat">${esc(catLabel(c))}</div><div class="gl">${by[c].map(n => `<span class="chip">${esc(n)}</span>`).join('')}</div>`).join('')
    : `<div class="empty" style="padding:14px">No game called "${esc(q)}". Ask at the counter.</div>`;
}
$('#c-games-q').addEventListener('input', paintGames);

load();
