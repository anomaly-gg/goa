// The Home tab (the front page): free PCs as numbered screens, overnight, prices, games, news. hub.js loads the data and
// calls paintHome() with it. Look: css/home.css.
import { API, $, esc } from './api.js';

// How the shop's 10 PCs stand: two separate tables, PC 6 across from PC 5 (owner, 2026-12-23). Another number of PCs
// has no known arrangement, so it is shown in plain order.
const TABLES = [[1, 2, 3, 4, 5], [10, 9, 8, 7, 6]];
const tablesFor = total => total === 10 ? TABLES
  : Array.from({ length: Math.ceil(total / 5) }, (_, t) => Array.from({ length: Math.min(5, total - t * 5) }, (_, i) => t * 5 + i + 1));

// Games with a picture in img/games/, in the order shown. A game the shop removes disappears; one without a picture is
// listed by name under "more games".
const COVERS = { valorant: 'valorant', roblox: 'roblox', 'gta v': 'gta-v', dota2: 'dota2', 'geometry dash lite': 'geometry-dash-lite',
  'stumble guys': 'stumble-guys', 'red alert 3': 'red-alert-3', 'combat master': 'combat-master' };

// Rebuild a part only when its markup changed: the page refreshes every minute, and that must not close an opened post.
const last = new Map();
function put(sel, html) {
  if (last.get(sel) === html) return false;
  last.set(sel, html); $(sel).innerHTML = html;
  return true;
}
const showIf = (sel, on) => $(sel).classList.toggle('hidden', !on);

function agoMs(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  return m < 1 ? 'just now' : m === 1 ? '1 minute ago' : m + ' minutes ago';
}
export const mapUrl = i => i.map || (i.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('NETPIX ' + i.address) : '');

export function paintHome(home, night, problem) {
  paintSeats(home, problem);
  paintNight(home, night);
  if (home) { paintInfo(home.info); paintGames(home.games || []); paintNews(home.news || []); }
}

// ---------------- the top: how many PCs are free, and which ----------------
function paintSeats(home, problem) {
  if (!home) { if (problem) { $('#h-head').textContent = 'Can’t load the PCs'; $('#h-sub').textContent = problem; } return; }
  // A phone that lost its internet keeps the last count: too old = not shown (the app server has the same 10-minute rule).
  const s = home.seats && Date.now() - home.seats.at < 10 * 60e3 ? home.seats : null, curfew = !!home.curfew?.on;
  document.documentElement.classList.toggle('curfew', curfew);
  const byNumber = !!(s && s.taken);          // false = an older cafe server that only sends the counts
  let head, sub;
  if (curfew) {
    head = `Curfew until ${home.curfew.until}`;
    sub = 'Only players on tonight’s overnight list can stay. Everyone else, see you in the morning.';
  } else if (!s) {
    head = 'No live count right now';
    sub = 'The shop’s computer hasn’t checked in for a while. Try again in a few minutes.';
  } else if (s.free === 0) {
    head = 'Every PC is taken';
    sub = `Check back before you leave home. Updated ${agoMs(s.at)}.`;
  } else {
    head = `${s.free} ${s.free === 1 ? 'PC' : 'PCs'} free`;
    sub = `${byNumber ? 'White screens are free.' : `${s.inUse} of ${s.total} are taken.`} Updated ${agoMs(s.at)}.`;
  }
  $('#h-head').textContent = head;
  $('#h-sub').textContent = sub;
  showIf('#h-seats', byNumber);
  if (byNumber) put('#h-seats', seatsHtml(s));
}
function seatsHtml(s) {
  const state = n => s.taken.includes(n) ? 'taken' : s.repair.includes(n) ? 'repair' : 'free';
  const spot = {};
  tablesFor(s.total).forEach((t, row) => t.forEach((n, i) => {
    spot[n] = `style="grid-area:${row + 1}/${i + 1}" class="pc ${state(n)}${i === 0 ? ' l' : ''}${i === t.length - 1 ? ' r' : ''}"`; }));
  return Array.from({ length: s.total }, (_, i) => i + 1).map(n => {      // read out in number order, placed by table
    const st = state(n);
    return `<li ${spot[n]}><div class="scr" role="img" aria-label="PC ${n}, ${st === 'repair' ? 'under repair' : st}"><b>${n}</b>${st === 'free' ? '' : `<span>${st}</span>`}</div></li>`;
  }).join('');
}

// ---------------- overnight ----------------
// -> [title, text, link text, is it the main button?]. Only something the customer can DO now gets the big button.
function nightText(home, night) {
  const r = night?.request, o = home?.overnight;
  const open = night ? night.open : o?.open, closes = night?.closesAt || o?.closesAt || '10 PM', opens = night?.opensAt || o?.opensAt || '6 AM';
  if (night?.blocked) return ['Overnight requests are off for you', 'Message the owner if you think this is a mistake.', 'Read the overnight rules'];
  if (r?.status === 'pending') return ['Waiting for the owner', 'The owner has your request. You’ll see the answer here.', 'See your request'];
  if (r?.status === 'approved') return ['You’re on tonight’s list', 'Log in at the cafe as usual and play through the night.', 'See your request'];
  if (r?.status === 'declined') return ['Not approved tonight', 'You can request again tomorrow.', 'See your request'];
  if (night?.cleared) return [night.cleared.always ? 'You’re Overnight VIP' : 'You’re cleared for tonight', 'No need to request. Log in at the cafe as usual.', 'Request for a friend'];
  if (open === false) return ['Want to play overnight?', `Requests open again at ${opens}. The owner approves each one.`, 'Read the overnight rules'];
  if (night && !night.canRequest) return ['You’ve used tonight’s requests', 'Try again tomorrow, or message the owner.', 'Read the overnight rules'];
  return ['Play overnight tonight', `Ask before ${closes}. The owner approves each one, and the answer shows up here.`, 'Request overnight', true];
}
function paintNight(home, night) {
  showIf('#h-night', home || night);           // nothing known yet: don't offer a request that may be closed
  const [title, text, link, main] = nightText(home, night);
  $('#h-night-title').textContent = title;
  $('#h-night-sub').textContent = text;
  $('#h-night-btn').textContent = link;
  $('#h-night-btn').classList.toggle('go', !!main);
}

// ---------------- prices, hours, links ----------------
// "₱50 = 4 hours" per line, as the owner types it. The first "= N hour(s)" line is the normal price a longer one is compared with.
function ratesHtml(text) {
  let base = 0;
  return text.split('\n').filter(Boolean).map(line => {
    const m = line.match(/^(.+?)\s*[=:]\s*(.+)$/);
    if (!m) return `<div><dt>${esc(line)}</dt></div>`;
    const peso = Number((m[1].match(/^₱\s*(\d+(?:\.\d+)?)$/) || [])[1]), hours = Number((m[2].match(/^(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)$/i) || [])[1]);
    let save = 0;
    if (peso && hours) { if (!base) base = peso / hours; else save = Math.round(base * hours - peso); }
    return `<div><dt>${esc(m[2])}</dt><dd>${esc(m[1])}</dd>${save > 0 ? `<span>saves ₱${save}</span>` : ''}</div>`;
  }).join('');
}
function paintInfo(i) {
  put('#h-rates-list', ratesHtml(i.rates));
  showIf('#h-hours', i.hours); $('#h-hours').textContent = i.hours;
  showIf('#h-msg', i.facebook); if (i.facebook) $('#h-msg').href = i.facebook;
  showIf('#h-rates', i.rates || i.hours || i.facebook);
  const map = mapUrl(i);
  showIf('#h-map', map); if (map) $('#h-map').href = map;
}

// ---------------- games ----------------
function paintGames(all) {
  const games = all.filter(g => !/^apps?$/i.test(g.category));
  const find = key => games.find(g => g.name.trim().toLowerCase() === key);
  const shown = Object.keys(COVERS).filter(find), rest = games.filter(g => !shown.includes(g.name.trim().toLowerCase()));
  showIf('#h-games', games.length);
  put('#h-covers', shown.map(k => `<li><img src="img/games/${COVERS[k]}.webp" alt="${esc(find(k).name)}" width="460" height="215" loading="lazy"></li>`).join(''));
  showIf('#h-more', rest.length);
  $('#h-more-n').textContent = `${rest.length}${shown.length ? ' more' : ''} ${rest.length === 1 ? 'game' : 'games'}`;
  $('#h-more-list').textContent = rest.map(g => g.name).join(', ');
}

// ---------------- news ----------------
function shortDate(s) {
  const d = new Date(String(s).replace(' ', 'T'));
  return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function paintNews(news) {
  showIf('#h-news', news.length);
  const pic = n => `${API}/api/img/${esc(n.image)}`;
  const changed = put('#h-news-list', news.map(n => {
    const top = `${n.image ? `<img src="${pic(n)}" alt="" loading="lazy">` : ''}<span>${esc(n.title)}<time>${esc(shortDate(n.createdAt))}</time></span>`;
    if (!n.image && !n.body) return `<div class="plain">${top}</div>`;       // nothing to open
    return `<details><summary>${top}</summary>${n.image ? `<img src="${pic(n)}" alt="Picture for: ${esc(n.title)}" loading="lazy">` : ''}${n.body ? `<p>${esc(n.body)}</p>` : ''}</details>`;
  }).join(''));
  if (changed) for (const img of document.querySelectorAll('#h-news-list img')) img.addEventListener('error', () => img.remove());   // no inline handlers (CSP)
}
