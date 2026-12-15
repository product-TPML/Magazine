/* mock.js — MOCK-ONLY state switching for the magazine view (F1). Not production.
   Pages, contents and stories come from the REAL edition data in shared/editions
   (loaded by shared/edition-data.js). Production derives the reader state from the
   session, page access from the server (pages after the index page are served
   low- or high-resolution by entitlement) and the layout from the reader's saved
   preference. */

const V = window.VSEdition;
const html = document.documentElement, body = document.body;
const ED_URL = '../article-paywall/';
let ed = null;            // the loaded edition
let page = 1;             // current page (1-based); the first page of a spread
let loadToken = 0;

function mark(attr, value) {
  document.querySelectorAll('.mockbar [data-' + attr + ']').forEach((b) =>
    b.classList.toggle('on', b.dataset[attr] === value));
}

// Brand + edition are known before the data arrives (?ed=KEY wins), so the header
// label can be set before reader-chrome.js builds the header.
(function () {
  const q = new URLSearchParams(location.search);
  const ed0 = q.get('ed');
  if (ed0 && /^(SU|MY)-/.test(ed0)) html.dataset.pub = V.pubOf(ed0);
  body.dataset.edition = V.dateLabel(V.editionFor(html.dataset.pub));
  const p = parseInt(q.get('p'), 10);
  page = p > 0 ? p : 1;
  mark('pub', html.dataset.pub);
})();

const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s) => document.querySelector(s);
const isWide = () => window.matchMedia('(min-width: 1024px)').matches;
const isVertical = () => body.dataset.layout === 'vertical';
const useSpread = () => isWide() && body.dataset.spread !== 'one' && !isVertical();
const artUrl = (id) => ED_URL + '?ed=' + ed.key + '&id=' + id;

// Guest · Registered · Subscriber · Expired (expired = non-subscriber rules).
function setReader(which) { mark('reader', which); body.dataset.reader = which; if (ed) { renderLeaves(); update(); } }

// Low-resolution prompt with one plan card or two.
function setPlans(count) { mark('plans', count); body.dataset.plans = count; }

// Sudha / Mayura: load the other brand's edition, keeping the page in range.
function setPub(pub) { mark('pub', pub); html.dataset.pub = pub; start(); }

// Three-state theme: system (no attribute) / forced light / forced dark.
function setTheme(mode) {
  mark('theme', mode);
  if (mode === 'system') html.removeAttribute('data-theme');
  else html.setAttribute('data-theme', mode);
}

// Desktop view: one page or the two-page spread.
function setSpread(which) {
  body.dataset.spread = which;
  document.querySelectorAll('.mv-view-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.spread === which)));
  if (ed) { goTo(page); }
}

// Low-resolution prompt: open card or collapsed strip.
function setLowres(state) {
  body.dataset.lowres = state;
  const target = $(state === 'open' ? '.mv-low-x' : '.mv-low-strip');
  if (target) target.focus();
}

// Bottom-bar layout toggle: swipe (page by page) ↔ vertical (pages stacked).
function toggleLayout() {
  const next = isVertical() ? 'swipe' : 'vertical';
  body.dataset.layout = next;
  $('.mv-layout').setAttribute('aria-label', next === 'swipe'
    ? 'ಪುಟ ವಿನ್ಯಾಸ: ಸ್ವೈಪ್. ಲಂಬಕ್ಕೆ ಬದಲಿಸಿ' : 'ಪುಟ ವಿನ್ಯಾಸ: ಲಂಬ. ಸ್ವೈಪ್‌ಗೆ ಬದಲಿಸಿ');
  if (ed) goTo(page);
}

// Mockbar "Pages": jump to the cover, the index page, or the first page after it.
function jumpTo(which) {
  if (!ed) return;
  goTo(which === 'cover' ? 1 : which === 'index' ? ed.indexPage : Math.min(ed.pages.length, ed.indexPage + 1));
}

// ── Pages: which are visible, and how ─────────────────────────────────────────
// Cover alone, then pairs 2–3, 4–5… (reference app: chrome.js spreadStart).
function spreadStart(p) { return p <= 1 ? 1 : 2 + Math.floor((p - 2) / 2) * 2; }
function visiblePages() {
  if (isVertical() || !useSpread()) return [page];
  const s = spreadStart(page);
  return s > 1 && s + 1 <= ed.pages.length ? [s, s + 1] : [s];
}
function clampPage(p) { return Math.max(1, Math.min(ed.pages.length, p || 1)); }

function goTo(p) {
  page = clampPage(p);
  if (!isVertical() && useSpread()) page = spreadStart(page);
  renderLeaves(); update();
}
function step(dir) {
  if (isVertical()) return;
  if (!useSpread()) return goTo(page + dir);
  const s = spreadStart(page);
  goTo(dir > 0 ? (s === 1 ? 2 : s + 2) : (s <= 2 ? 1 : s - 2));
}

function leafHtml(pg, lazy) {
  const free = pg.n <= ed.indexPage;
  const full = free || body.dataset.reader === 'sub'; // low-res = the thumbnail, scaled up
  return '<div class="mv-leaf" data-n="' + pg.n + '" data-acc="' + (free ? 'free' : 'after') + '">'
    + '<img class="mv-img" ' + (lazy ? 'loading="lazy" ' : '') + 'decoding="async" src="' + (full ? pg.src : pg.thumb) + '" alt="ಪುಟ ' + pg.n + '"></div>';
}

function renderLeaves() {
  const spread = $('#mv-spread'), gate = spread.querySelector('.mv-gate');
  spread.querySelectorAll('.mv-leaf, .mv-error').forEach((n) => n.remove());
  const vertical = isVertical();
  const pages = vertical ? ed.pages : visiblePages().map((n) => ed.pages[n - 1]);
  const tmp = document.createElement('div');
  tmp.innerHTML = pages.map((pg) => leafHtml(pg, vertical)).join('');
  const leaves = [...tmp.children];
  leaves.forEach((l) => spread.insertBefore(l, gate));
  // Vertical: the pinned wall sits before the first page after the index.
  const firstAfter = vertical ? leaves.find((l) => l.dataset.acc === 'after') : null;
  if (firstAfter) spread.insertBefore(gate, firstAfter);
  $('.mv-canvas').scrollTop = 0;
  if (vertical) scrollToPage(page);
}

function scrollToPage(p) {
  const leaf = $('.mv-leaf[data-n="' + p + '"]'), canvas = $('.mv-canvas');
  if (leaf) canvas.scrollTop = leaf.getBoundingClientRect().top - canvas.getBoundingClientRect().top + canvas.scrollTop - 12;
}

// Labels, access state, stories, links, URL — everything that follows the visible pages.
function update() {
  const vis = visiblePages();
  $('.mv-pno').textContent = vis.length > 1 ? 'ಪುಟಗಳು ' + vis[0] + '–' + vis[1] : 'ಪುಟ ' + vis[0];
  body.dataset.page = vis.every((n) => n <= ed.indexPage) ? 'free' : 'after';

  const ids = [];
  vis.forEach((n) => ed.pages[n - 1].articles.forEach((id) => { if (!ids.includes(id)) ids.push(id); }));
  body.dataset.reads = ids.length === 0 ? '0' : ids.length === 1 ? '1' : 'n';
  if (ids.length === 1) $('.mv-read-one').href = artUrl(ids[0]);
  $('#stories-body').innerHTML = ids.map((id) => rowHtml(ed.articles[id])).join('');

  const chips = $('.mv-low-arts');
  chips.hidden = ids.length === 0;
  chips.innerHTML = ids.length
    ? '<span class="mv-low-arts-h">ಈ ಪುಟಗಳಲ್ಲಿ ಓದಿ:</span>' + ids.slice(0, 3).map((id) =>
        '<a class="mv-low-art" href="' + artUrl(id) + '">' + esc(ed.articles[id].title || ed.articles[id].section || 'ಲೇಖನ') + '</a>').join('')
    : '';

  const q = new URLSearchParams(location.search);
  q.set('p', vis[0]); q.set('ed', ed.key);
  history.replaceState(null, '', location.pathname + '?' + q.toString());
  const zoom = $('a.mv-zoom-btn');
  if (zoom) zoom.href = '../flipbook-zoom/?ed=' + ed.key + '&p=' + vis[0];

  document.querySelectorAll('.mv-th').forEach((t) => {
    const on = vis.includes(Number(t.dataset.go));
    t.classList.toggle('is-current', on);
    if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  });
  $('#mv-scrub-range').value = vis[0];
  $('#mv-scrub-out').textContent = vis[0];
}

function rowHtml(a) {
  return '<a class="rrow" href="' + artUrl(a.id) + '"><span class="rrow-copy"><strong>' + esc(a.title || 'ಲೇಖನ') + '</strong>'
    + (a.byline ? '<small>' + esc(a.byline) + '</small>' : '') + '</span><span class="rrow-meta">ಪುಟ ' + a.page + '</span></a>';
}

function buildPanels() {
  // Contents: real articles grouped by section, in reading order.
  const groups = [], byName = {};
  ed.order.forEach((id) => {
    const a = ed.articles[id], name = a.section || 'ಇತರೆ';
    if (!byName[name]) { byName[name] = []; groups.push(name); }
    byName[name].push(a);
  });
  $('#contents-body').innerHTML = groups.map((g) =>
    '<h3 class="rlist-h">' + esc(g) + '</h3>' + byName[g].map(rowHtml).join('')).join('');

  // Pages: every page's thumbnail; the slider only over 80 pages.
  const total = ed.pages.length;
  $('.mv-thumbs').innerHTML = ed.pages.map((pg) =>
    '<button class="mv-th" type="button" data-go="' + pg.n + '"><span class="mv-th-img"><img class="mv-th-pic" loading="lazy" src="' + pg.thumb + '" alt=""></span><span>ಪುಟ ' + pg.n + '</span></button>').join('');
  body.dataset.long = total > 80 ? '1' : '0';
  const range = $('#mv-scrub-range');
  range.min = 1; range.max = total;
  $('.mv-total').textContent = total;
}

function showError() {
  const spread = $('#mv-spread');
  spread.querySelectorAll('.mv-leaf, .mv-error').forEach((n) => n.remove());
  const err = document.createElement('p');
  err.className = 'mv-error';
  err.textContent = 'ಪುಟಗಳನ್ನು ಲೋಡ್ ಮಾಡಲಾಗಲಿಲ್ಲ. ಈ ಪುಟವನ್ನು ಸ್ಥಳೀಯ ಸರ್ವರ್ (http://localhost) ಮೂಲಕ ತೆರೆಯಿರಿ.';
  spread.insertBefore(err, spread.firstChild);
  body.dataset.page = 'free'; body.dataset.reads = '0';
}

function start() {
  const key = V.editionFor(html.dataset.pub), token = ++loadToken;
  body.dataset.edition = V.dateLabel(key);
  V.load(key).then((data) => {
    if (token !== loadToken) return;
    ed = data;
    body.style.setProperty('--pr', ed.ratio.toFixed(4));
    buildPanels();
    goTo(page);
  }).catch((e) => { if (token === loadToken) { console.warn(e); showError(); } });
}

// ── Navigation: buttons, keys, swipe ──────────────────────────────────────────
$('.mv-prev').addEventListener('click', () => ed && step(-1));
$('.mv-next').addEventListener('click', () => ed && step(1));
document.addEventListener('keydown', (e) => {
  if (!ed || (e.target.closest && e.target.closest('input, textarea, select')) || document.querySelector('.rmenu-host:not([hidden])')) return;
  if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'ArrowRight') step(1);
});
(function () {
  const canvas = $('.mv-canvas');
  let x0 = null, y0 = 0;
  // Like the reader: page turns are tracked on the whole page area. A clearly
  // sideways drag turns the page even when it starts on the wall or the low-res
  // prompt (on phones they cover most of the page); taps still reach buttons and
  // links, and vertical drags still scroll the card.
  // The page, the wall and the low-res prompt follow the finger (as in the
  // reader); past the threshold they slide off and the next page slides in,
  // otherwise they spring back.
  let swiped = false, dragging = false;
  const stage = $('.mv'); // page area + the docked low-res prompt
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let slideTimer = 0;
  const setDx = (px, animate) => {
    clearTimeout(slideTimer);
    stage.classList.toggle('is-sliding', !!animate);
    stage.style.setProperty('--dx', px + 'px');
    if (animate) slideTimer = setTimeout(() => stage.classList.remove('is-sliding'), 260);
  };
  stage.addEventListener('pointerdown', (e) => {
    if (isVertical() || stage.classList.contains('is-sliding') || e.target.closest('input, .mv-zoom, .mv-view, .mv-nav, .mv-low-x')) { x0 = null; return; }
    x0 = e.clientX; y0 = e.clientY; swiped = false; dragging = false;
  });
  stage.addEventListener('pointermove', (e) => {
    if (x0 === null || !ed) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15) dragging = true;
    if (dragging) setDx(dx, false);
  });
  const finish = (e) => {
    if (x0 === null || !ed) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    const wasDragging = dragging; dragging = false;
    const turn = Math.abs(dx) >= 50 && Math.abs(dx) >= Math.abs(dy) * 1.5;
    if (!turn) { if (wasDragging) setDx(0, true); return; }
    swiped = true;
    const before = page, dir = dx < 0 ? 1 : -1;
    if (reduce.matches) { setDx(0, false); step(dir); return; }
    const width = stage.clientWidth;
    step(dir);
    if (page === before) { setDx(0, true); return; } // first / last page: spring back
    // New page comes in from the side the finger came from.
    setDx(dir * width, false); // next page enters from the right, previous from the left
    requestAnimationFrame(() => requestAnimationFrame(() => setDx(0, true)));
  };
  stage.addEventListener('pointerup', finish);
  // A swipe that started on a link or button must not also "click" it.
  stage.addEventListener('click', (e) => { if (swiped) { swiped = false; e.preventDefault(); e.stopPropagation(); } }, true);
  stage.addEventListener('pointercancel', () => { x0 = null; if (dragging) { dragging = false; setDx(0, true); } });
  // Vertical layout: the page nearest the top of the canvas is the current page.
  let raf = 0;
  canvas.addEventListener('scroll', () => {
    if (!isVertical() || !ed || raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const top = canvas.getBoundingClientRect().top + canvas.clientHeight * 0.3;
      const leaf = [...canvas.querySelectorAll('.mv-leaf')].find((l) => l.getBoundingClientRect().bottom > top);
      if (leaf && Number(leaf.dataset.n) !== page) { page = Number(leaf.dataset.n); update(); }
    });
  }, { passive: true });
})();

// Panels (contents, stories, pages) — same shell as the menu.
(function () {
  let panel = null, opener = null;
  const close = () => { if (!panel) return; panel.hidden = true; if (opener) opener.focus(); panel = null; };
  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-open-panel]');
    if (open) {
      opener = open; panel = document.getElementById(open.dataset.openPanel); panel.hidden = false;
      const first = panel.querySelector('.is-current, .rrow, input'); if (first) { first.focus(); first.scrollIntoView({ block: 'nearest' }); }
      return;
    }
    const go = e.target.closest('[data-go]');
    if (go) { goTo(Number(go.dataset.go)); close(); return; }
    if (e.target.closest('.mv-scrub-go')) { goTo(Number($('#mv-scrub-range').value)); close(); return; }
    if (e.target.closest('[data-close-panel]')) close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  $('#mv-scrub-range').addEventListener('input', (e) => { $('#mv-scrub-out').textContent = e.target.value; });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', () => { if (ed) goTo(page); });
})();

start();
