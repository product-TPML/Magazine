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
// Page layout, one setting as in the reader: single | double | scroll (saved on the device).
const LAYOUT_KEY = 'mv-page-layout', LAYOUTS = ['single', 'double', 'scroll'];
const isScroll = () => body.dataset.layout === 'scroll';
// Two pages side by side: double layout, a canvas at least 900px wide, and more than one page (reader: useSpread).
const useSpread = () => !!ed && body.dataset.layout === 'double' && canvas.clientWidth >= 900 && ed.pages.length > 1;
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

// Low-resolution prompt: open card or collapsed strip.
function setLowres(state) {
  body.dataset.lowres = state;
  const target = $(state === 'open' ? '.mv-low-x' : '.mv-low-strip');
  if (target) target.focus();
}

// Page layout: header buttons and the bottom-bar toggle both set it.
function setLayout(next, save = true) {
  if (!LAYOUTS.includes(next)) return;
  body.dataset.layout = next;
  if (save) { try { localStorage.setItem(LAYOUT_KEY, next); } catch (_) {} }
  syncLayoutControls();
  if (ed) goTo(page);
}
// Bottom bar: swipe ↔ scroll. Header buttons: pressed follows the setting (the header is injected after this script runs, so wait for it).
function toggleLayout() { setLayout(isScroll() ? 'single' : 'scroll'); }
function syncLayoutControls(tries = 0) {
  $('.mv-layout').setAttribute('aria-label', isScroll()
    ? 'ಪುಟ ವಿನ್ಯಾಸ: ಲಂಬ. ಸ್ವೈಪ್‌ಗೆ ಬದಲಿಸಿ' : 'ಪುಟ ವಿನ್ಯಾಸ: ಸ್ವೈಪ್. ಲಂಬಕ್ಕೆ ಬದಲಿಸಿ');
  const btns = document.querySelectorAll('[data-view-mode]');
  if (!btns.length) { if (tries < 120) requestAnimationFrame(() => syncLayoutControls(tries + 1)); return; }
  btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.viewMode === body.dataset.layout)));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-view-mode]');
  if (b) setLayout(b.dataset.viewMode);
});
// ?layout= wins for review links, then the saved choice, then the default (double).
(function () {
  let l = new URLSearchParams(location.search).get('layout');
  if (!LAYOUTS.includes(l)) { try { l = localStorage.getItem(LAYOUT_KEY); } catch (_) { l = null; } }
  body.dataset.layout = LAYOUTS.includes(l) ? l : 'double';
})();

// Mockbar "Pages": jump to the cover, the index page, or the first page after it.
function jumpTo(which) {
  if (!ed) return;
  goTo(which === 'cover' ? 1 : which === 'index' ? ed.indexPage : Math.min(ed.pages.length, ed.indexPage + 1));
}

// ── Pages: which are visible, and how ─────────────────────────────────────────
// Cover alone, then pairs 2–3, 4–5… (reference app: chrome.js spreadStart).
function spreadStart(p) { return p <= 1 ? 1 : 2 + Math.floor((p - 2) / 2) * 2; }
function visiblePages() {
  if (!useSpread()) return [page];
  const s = spreadStart(page);
  return s > 1 && s + 1 <= ed.pages.length ? [s, s + 1] : [s];
}
function clampPage(p) { return Math.max(1, Math.min(ed.pages.length, p || 1)); }

// The spread depends on the canvas width, which CSS cannot test; CSS reads body[data-spread].
function syncSpread() { body.dataset.spread = useSpread() ? 'on' : 'off'; }

function goTo(p) {
  syncSpread();
  page = clampPage(p);
  if (useSpread()) page = spreadStart(page);
  resetZoom(); renderLeaves(); update();
}
function step(dir) {
  if (isScroll()) return;
  if (!useSpread()) return goTo(page + dir);
  const s = spreadStart(page);
  goTo(dir > 0 ? (s === 1 ? 2 : s + 2) : (s <= 2 ? 1 : s - 2));
}

// A page the reader may read in full: up to the index page, or any page for subscribers.
const readable = (n) => n <= ed.indexPage || body.dataset.reader === 'sub';

// One page. Readable pages carry article hotspots (coords.json); the drag preview leaves them out.
function leafHtml(pg, lazy, preview) {
  const full = readable(pg.n); // low-res = the thumbnail, scaled up
  const hots = full && !preview ? pg.hot.filter((h) => ed.articles[h.id]).map((h) =>
    '<a class="mv-hot" href="' + artUrl(h.id) + '" style="top:' + h.top + ';left:' + h.left + ';width:' + h.width + ';height:' + h.height
    + '" aria-label="ಓದಿ: ' + esc(ed.articles[h.id].title || 'ಲೇಖನ') + '"></a>').join('') : '';
  return '<div class="mv-leaf" data-n="' + pg.n + '" data-acc="' + (pg.n <= ed.indexPage ? 'free' : 'after') + '"><div class="mv-art">'
    + '<img class="mv-img" ' + (lazy ? 'loading="lazy" ' : '') + 'decoding="async" draggable="false" src="' + (full ? pg.src : pg.thumb) + '" alt="ಪುಟ ' + pg.n + '">'
    + hots + '</div></div>';
}

function renderLeaves() {
  const spread = $('#mv-spread'), gate = spread.querySelector('.mv-gate');
  spread.querySelectorAll('.mv-leaf, .mv-error').forEach((n) => n.remove());
  const vertical = isScroll();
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
  $('.mv-prev').disabled = vis[0] <= 1;
  $('.mv-next').disabled = vis[vis.length - 1] >= ed.pages.length;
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

// ── Navigation and gestures (modelled on the product reader's js/gestures.js) ─
// Phones and one-page view: the page follows the finger and the next page slides
// in beside it (blurred if locked); release past max(50px, 20% of the width), or
// flick, to turn; otherwise it settles back. Nothing moves at the first or last page.
// Two-page spread: a drag of 50px turns, with no preview.
// Swipes that start on the wall or the low-res card are left to the card (as in
// the reader). Two fingers pinch-zoom readable pages; one finger pans while
// zoomed. A tap on an article opens it; a tap elsewhere hides / shows the bars.
const stage = $('.mv'), canvas = $('.mv-canvas'), spreadEl = $('#mv-spread');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const zoom = { scale: 1, x: 0, y: 0 };

// Turn with the reader's short fade-and-slide (buttons, keys, swipes).
function turn(dir) {
  const before = visiblePages()[0];
  step(dir);
  if (visiblePages()[0] === before) return;
  stage.classList.remove('mv-turn-next', 'mv-turn-prev');
  void stage.offsetWidth; // restart the animation
  stage.classList.add(dir > 0 ? 'mv-turn-next' : 'mv-turn-prev');
}
stage.addEventListener('animationend', () => stage.classList.remove('mv-turn-next', 'mv-turn-prev'));

// Zoom: only pages shown in full resolution, up to their real pixels (max 4×).
function maxZoom() {
  const imgs = [...spreadEl.querySelectorAll('.mv-leaf .mv-img')].filter((i) => i.offsetParent && readable(Number(i.closest('.mv-leaf').dataset.n)));
  if (!imgs.length) return 1;
  return Math.min(4, ...imgs.map((i) => (i.naturalWidth && i.clientWidth ? Math.max(1, i.naturalWidth / i.clientWidth) : 1)));
}
function renderZoom() {
  if (zoom.scale <= 1.01) { zoom.scale = 1; zoom.x = 0; zoom.y = 0; }
  const mx = Math.max(0, (spreadEl.offsetWidth * zoom.scale - canvas.clientWidth) / 2);
  const my = Math.max(0, (spreadEl.offsetHeight * zoom.scale - canvas.clientHeight) / 2);
  zoom.x = Math.max(-mx, Math.min(mx, zoom.x));
  zoom.y = Math.max(-my, Math.min(my, zoom.y));
  spreadEl.style.transform = zoom.scale === 1 ? '' : 'translate3d(' + zoom.x + 'px,' + zoom.y + 'px,0) scale(' + zoom.scale + ')';
  canvas.classList.toggle('is-zoomed', zoom.scale > 1);
}
// Anchor: the point (relative to the canvas centre) that stays under the fingers.
function setZoom(scale, ax, ay) {
  const prev = zoom.scale;
  zoom.scale = Math.max(1, Math.min(maxZoom(), scale));
  const r = zoom.scale / prev;
  zoom.x = (zoom.x - ax) * r + ax;
  zoom.y = (zoom.y - ay) * r + ay;
  renderZoom();
}
function resetZoom() { zoom.scale = 1; renderZoom(); }

function setChrome(visible) { body.classList.toggle('mv-chrome-hidden', !visible); }

$('.mv-prev').addEventListener('click', () => ed && turn(-1));
$('.mv-next').addEventListener('click', () => ed && turn(1));
document.addEventListener('keydown', (e) => {
  if (!ed || (e.target.closest && e.target.closest('input, textarea, select')) || document.querySelector('.rmenu-host:not([hidden])')) return;
  if (e.key === 'ArrowLeft') turn(-1);
  else if (e.key === 'ArrowRight') turn(1);
});

(function () {
  const pointers = new Map();
  let g = null;      // the one-finger gesture: start point, intent, preview
  let pinch = null;  // the two-finger gesture
  let suppressClick = false;
  const IGNORE = '.mv-gate .rpay, .mv-low, .mv-nav, .mv-zoom, .mv-hint';
  const moving = () => [...spreadEl.querySelectorAll('.mv-leaf'), spreadEl.querySelector('.mv-gate')].filter(Boolean);
  const centre = () => { const r = canvas.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  function place(travel, preview) {
    moving().forEach((el) => { el.style.transform = travel ? 'translateX(' + travel + 'px)' : ''; });
    if (preview) preview.el.style.transform = 'translateX(' + (travel + preview.dir * canvas.clientWidth) + 'px)';
  }
  // The neighbouring page, placed off-screen on the side it will come from.
  function beginPreview(dir) {
    if (useSpread() || zoom.scale > 1) return null;
    const n = page + dir;
    if (n < 1 || n > ed.pages.length) return null;
    const el = document.createElement('div');
    el.className = 'mv-preview';
    el.innerHTML = leafHtml(ed.pages[n - 1], false, true);
    canvas.appendChild(el);
    return { el, dir };
  }
  function clearPreview() { if (g && g.preview) { g.preview.el.remove(); g.preview = null; } }
  function settle() {
    const preview = g && g.preview;
    stage.classList.add('is-settling');
    place(0, preview);
    setTimeout(() => { stage.classList.remove('is-settling'); if (preview) preview.el.remove(); }, reduceMotion.matches ? 0 : 230);
    if (g) g.preview = null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!ed || e.button > 0 || stage.classList.contains('is-settling')) return;
    if (e.target.closest(IGNORE)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && !isScroll()) {
      // Second finger: pinch. Drop any page drag in progress.
      if (g && g.dir) settle();
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale: zoom.scale };
      g = null;
      [...pointers.keys()].forEach((id) => { try { canvas.setPointerCapture(id); } catch (_) {} });
      return;
    }
    if (pointers.size > 1) return;
    g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t: e.timeStamp, vx: 0, panX: zoom.x, panY: zoom.y,
      moved: false, swipe: false, dir: 0, preview: null, target: e.target };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()], [cx, cy] = centre();
      setZoom(pinch.scale * Math.hypot(a.x - b.x, a.y - b.y) / pinch.dist, (a.x + b.x) / 2 - cx, (a.y + b.y) / 2 - cy);
      return;
    }
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    const dt = e.timeStamp - g.t;
    if (dt > 0) g.vx = (e.clientX - g.x) / dt;
    g.x = e.clientX; g.t = e.timeStamp;
    if (!g.moved && Math.hypot(dx, dy) > 8) {
      g.moved = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    }
    if (isScroll()) return; // the canvas scrolls natively
    if (zoom.scale > 1) { zoom.x = g.panX + dx; zoom.y = g.panY + dy; renderZoom(); return; }
    if (!g.swipe && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15) g.swipe = true;
    if (!g.swipe || useSpread()) return;
    const dir = dx < 0 ? 1 : -1;
    if (dir !== g.dir) { clearPreview(); g.dir = dir; g.preview = beginPreview(dir); }
    if (!g.preview) return; // first / last page: nothing moves
    const w = canvas.clientWidth;
    place(Math.max(-w, Math.min(w, dx)), g.preview);
  });

  function end(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size === 0) pinch = null; return; }
    if (!g || e.pointerId !== g.id) return;
    const cur = g; 
    const dx = e.clientX - cur.x0;
    if (cur.moved) suppressClick = true;
    if (!cur.moved) {
      g = null;
      // Tap: links (articles, buttons) work as normal; elsewhere the bars toggle.
      if (!cur.target.closest('a, button, input, .rpay, .rlow')) setChrome(body.classList.contains('mv-chrome-hidden'));
      return;
    }
    if (isScroll() || zoom.scale > 1 || !cur.swipe) { g = null; return; }
    const w = canvas.clientWidth;
    const dir = dx < 0 ? 1 : -1;
    const flick = Math.abs(cur.vx) > 0.7 && Math.sign(cur.vx) === -dir;
    if (useSpread()) { g = null; if (Math.abs(dx) > 50) turn(dir); return; }
    if (cur.preview && (Math.abs(dx) > Math.max(50, w * 0.2) || flick)) {
      clearPreview(); place(0); g = null; turn(dir);
    } else { settle(); g = null; }
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size === 0) pinch = null; return; }
    if (g && e.pointerId === g.id) { if (g.preview) settle(); g = null; }
  });
  // A drag that started on an article must not also open it.
  canvas.addEventListener('click', (e) => { if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
  canvas.addEventListener('pointerdown', () => { suppressClick = false; }, true);

  // Desktop: Ctrl / Cmd + wheel zooms around the pointer (as in the reader).
  canvas.addEventListener('wheel', (e) => {
    if (!(e.ctrlKey || e.metaKey) || isScroll() || !ed) return;
    e.preventDefault();
    const [cx, cy] = centre();
    setZoom(zoom.scale * Math.exp(-e.deltaY * 0.01), e.clientX - cx, e.clientY - cy);
  }, { passive: false });

  // Vertical layout: the page nearest the top of the canvas is the current page.
  let raf = 0;
  canvas.addEventListener('scroll', () => {
    if (!isScroll() || !ed || raf) return;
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
})();

// Window or canvas resized: show or drop the second page, keeping the current one.
new ResizeObserver(() => { if (ed && useSpread() !== (body.dataset.spread === 'on')) goTo(page); }).observe(canvas);
syncLayoutControls();

start();
