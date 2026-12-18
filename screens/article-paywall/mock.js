/* mock.js — MOCK-ONLY state switching for the article screen (R3). Not production.
   Production derives the reader state from the session and the meter from
   AccessType; the text size is the reader's saved preference. */

function mark(attr, value) {
  document.querySelectorAll('.mockbar [data-' + attr + ']').forEach((b) =>
    b.classList.toggle('on', b.dataset[attr] === value));
}

// guest · reg (meter: left | spent) · sub · lapsed (expired = non-subscriber rules).
// The pick is remembered for the visit (sessionStorage) so it survives a reload or the next story; ?r=reg-left etc. sets it.
// Picking "free left" shows the notice again even if it was closed.
function setReader(which, meter, fromLoad) {
  const key = meter ? which + '-' + meter : which;
  mark('r', key);
  document.body.dataset.reader = which;
  document.body.dataset.meter = meter || 'left';
  try { sessionStorage.setItem('vs-mock-reader', key); } catch (e) {}
  if (which === 'reg' && (meter || 'left') === 'left' && window.runMeter) window.runMeter(!fromLoad);
  if (window.syncSub) window.syncSub();
}

// Photo layout (body[data-layout]): story = photos inside the text, no gallery; structured (recipes and similar) =
// gallery at the top. The edition data can't tell them apart yet (TECH_HANDOFF), so the Mockbar picks.
let lastRender = null;
function setLayout(layout) {
  mark('layout', layout); document.body.dataset.layout = layout;
  if (lastRender) { renderArticle.apply(null, lastRender); if (window.syncProgress) window.syncProgress(); }
}

// Story type options (html[data-type]): a = Anek Kannada / Tiro Kannada headlines, b = Baloo Tamma 2 / Noto Serif, house = Prajavani.
function setType(t) { mark('type', t); document.documentElement.dataset.type = t; }

function setPub(pub) { mark('pub', pub); document.documentElement.dataset.pub = pub; startArticle(null); }

function setTheme(mode) {
  mark('theme', mode);
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

// Text size: the reader's ಅ− / ಅ+ buttons step the article size through four sizes (reader: 18 / 20 / 22.4 / 24.8px),
// remembered on the device (as-text-size = the step).
const SIZES = [18, 20, 22.4, 24.8], SIZE_KEY = 'as-text-size';
let sizeIndex = 0;
try { const v = Number(localStorage.getItem(SIZE_KEY)); if (Number.isInteger(v) && v >= 0 && v < SIZES.length) sizeIndex = v; } catch (_) {}
function applyTextSize() {
  document.documentElement.style.setProperty('--article-size', SIZES[sizeIndex] + 'px');
  document.getElementById('a-smaller').disabled = sizeIndex === 0;
  document.getElementById('a-larger').disabled = sizeIndex === SIZES.length - 1;
}
function stepText(delta) {
  sizeIndex = Math.max(0, Math.min(SIZES.length - 1, sizeIndex + delta));
  try { localStorage.setItem(SIZE_KEY, String(sizeIndex)); } catch (_) {}
  applyTextSize();
}
applyTextSize();

// ── Photo viewer (the reader's image lightbox: js/lightbox.js + app.js) ───────
// All of the article's photos (hero first) with captions; set by renderArticle.
const GALLERY = { photos: [] };

(function () {
  let trigger = null;
  const root = document.createElement('div');
  root.className = 'alb';
  root.innerHTML =
    '<div class="alb-scrim"></div>' +
    '<div class="alb-dialog" role="dialog" aria-modal="true" aria-label="ಲೇಖನದ ಚಿತ್ರ" tabindex="-1">' +
      '<div class="alb-bar"><h2 class="alb-title">ಲೇಖನದ ಚಿತ್ರ</h2><span class="alb-count" aria-live="polite"></span>' +
      '<button class="alb-btn alb-close" type="button" aria-label="ಮುಚ್ಚಿ">×</button></div>' +
      '<button class="alb-btn alb-nav alb-prev" type="button" aria-label="ಹಿಂದಿನ ಫೋಟೋ">‹</button>' +
      '<figure class="alb-fig"><div class="alb-stage"><img class="alb-img" alt="" draggable="false"></div><figcaption class="alb-cap"></figcaption></figure>' +
      '<button class="alb-btn alb-nav alb-next" type="button" aria-label="ಮುಂದಿನ ಫೋಟೋ">›</button>' +
    '</div>';
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const dialog = $('.alb-dialog'), img = $('.alb-img'), fig = $('.alb-fig'), scrim = $('.alb-scrim');
  let idx = 0;
  const z = { scale: 1, x: 0, y: 0 };   // pinch / pan / double-tap zoom of the photo

  function renderZoom() {
    img.style.transform = 'translate3d(' + z.x + 'px,' + z.y + 'px,0) scale(' + z.scale + ')';
    img.classList.toggle('is-zoomed', z.scale > 1);
  }
  function resetZoom() { z.scale = 1; z.x = 0; z.y = 0; renderZoom(); }

  // Loops last → first and first → last; with one photo the arrows are hidden (CSS, .alb[data-one]).
  function show(i) {
    const n = GALLERY.photos.length;
    idx = (i + n) % n;
    const p = GALLERY.photos[idx];
    img.src = p.src; img.alt = p.caption || '';
    $('.alb-cap').textContent = p.caption || '';
    $('.alb-count').textContent = (idx + 1) + ' / ' + n;
    root.dataset.one = n < 2 ? '1' : '0';
    resetZoom();
  }
  function open(i, btn) {
    trigger = btn;
    show(i);
    root.classList.add('is-open'); document.body.classList.add('lb-open');
    dialog.focus();
  }
  function close() {
    root.classList.remove('is-open'); document.body.classList.remove('lb-open');
    resetDrag();
    if (trigger) trigger.focus();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.aphoto-open');
    if (b && !(window.galleryWasDragged && window.galleryWasDragged())) open(Number(b.dataset.i), b);
  });
  $('.alb-close').addEventListener('click', close);
  scrim.addEventListener('click', close);
  $('.alb-prev').addEventListener('click', () => show(idx - 1));
  $('.alb-next').addEventListener('click', () => show(idx + 1));

  document.addEventListener('keydown', (e) => {
    if (!root.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'ArrowRight') show(idx + 1);
    else if (e.key === 'Tab') { // keep focus inside the dialog
      const f = [...dialog.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // Gestures. One finger: swipe sideways = next / previous; swipe down = close (the photo follows the finger, the backdrop fades);
  // zoomed, one finger pans. Two fingers: pinch 1–4×. Double-tap: 2× at the tap point, again to go back to 1×.
  const pointers = new Map();
  let pinch = null, swipe = null, tap = null, lastTap = null;
  function resetDrag() { fig.style.transition = ''; fig.style.transform = ''; scrim.style.opacity = ''; }

  dialog.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, scale: z.scale };
      swipe = null; tap = null; resetDrag();
      return;
    }
    if (pointers.size > 1) return;
    swipe = z.scale > 1 ? null : { x: e.clientX, y: e.clientY, vertical: false };
    tap = { x: e.clientX, y: e.clientY, t: performance.now(), onImg: e.target === img };
    if (z.scale > 1) { try { dialog.setPointerCapture(e.pointerId); } catch (_) {} }
  });
  dialog.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      z.scale = Math.max(1, Math.min(4, pinch.scale * Math.hypot(a.x - b.x, a.y - b.y) / pinch.dist));
      if (z.scale === 1) { z.x = 0; z.y = 0; }
      renderZoom();
    } else if (z.scale > 1) {
      z.x += cur.x - prev.x; z.y += cur.y - prev.y;
      renderZoom();
    } else if (swipe) {
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      if (!swipe.vertical && (Math.abs(dy) < 12 || Math.abs(dy) < Math.abs(dx))) return;
      swipe.vertical = true;
      fig.style.transition = 'none';
      fig.style.transform = 'translateY(' + dy + 'px)';
      scrim.style.opacity = String(Math.max(.35, 1 - Math.abs(dy) / 400));
    }
  });
  function end(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; tap = null; swipe = null; return; }
    const s = swipe; swipe = null;
    if (s) {
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      resetDrag();
      if (Math.abs(dy) > 80 && Math.abs(dy) > Math.abs(dx) * 1.5) { close(); return; }
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { show(idx + (dx < 0 ? 1 : -1)); return; }
    }
    const d = tap; tap = null;
    if (!d || !d.onImg || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || performance.now() - d.t > 300) return;
    const prevTap = lastTap;
    lastTap = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (!prevTap || lastTap.t - prevTap.t > 350 || Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) > 40) return;
    lastTap = null;
    if (z.scale > 1) resetZoom();
    else {
      const r = img.getBoundingClientRect();
      z.scale = 2;
      z.x = (1 - 2) * (e.clientX - (r.left + r.width / 2));
      z.y = (1 - 2) * (e.clientY - (r.top + r.height / 2));
      renderZoom();
    }
  }
  dialog.addEventListener('pointerup', end);
  dialog.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; swipe = null; tap = null; resetDrag(); });
})();

// ── Gallery (reader: js/gallery.js) ───────────────────────────────────────────
// Mouse drag scrolls the strip; a drag must not also open a photo. The heading shows "n / total" (photos after the hero).
(function () {
  const track = document.getElementById('a-track');
  let drag = null, until = 0;
  window.galleryWasDragged = () => performance.now() < until;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: track.scrollLeft, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 5) return;
    if (!drag.moved) { drag.moved = true; track.classList.add('is-dragging'); }
    track.scrollLeft = drag.left - dx;
  });
  function stop() {
    if (!drag) return;
    const moved = drag.moved; drag = null;
    if (!moved) return;
    until = performance.now() + 250;
    const left = track.scrollLeft;
    track.classList.remove('is-dragging');
    track.scrollTo({ left, behavior: 'auto' });
  }
  addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  track.addEventListener('dragstart', (e) => e.preventDefault());
  let raf = 0;
  track.addEventListener('scroll', () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const items = [...track.children], mid = track.scrollLeft + track.clientWidth / 2;
      let i = items.findIndex((it) => it.offsetLeft + it.offsetWidth > mid);
      if (i < 0) i = items.length - 1;
      document.getElementById('a-gcount').textContent = (i + 1) + ' / ' + items.length;
    });
  }, { passive: true });
})();

// ── Bars: hide on scroll down, back on scroll up (reader: app.js #article-scroll) ──
// They stay while the story (.acurtain) is still sliding up over the story header: hiding starts only once the
// story's top edge reaches the bottom of the header bar, as if the story pushes it out.
// Back within 160px of the bottom, or when a bar's control gets keyboard focus; not on a tap (product decision 2026-12-18).
// Moves under 8px are ignored (toggling the bars nudges the scroll position). Also drives the progress bar.
(function () {
  const bar = document.querySelector('.aprog span'), body = document.getElementById('a-body');
  const curtain = document.querySelector('.acurtain');
  let last = 0;
  const setChrome = (visible) => document.body.classList.toggle('chrome-hidden', !visible);
  function onScroll() {
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    // Progress is full when the end of the article text reaches the bottom of the screen; tags, prev/next,
    // more from the section and the footer below it do not count.
    const end = body.getBoundingClientRect().bottom + y - innerHeight;
    bar.style.width = (end > 0 ? Math.min(100, Math.max(0, y / end * 100)) : 0) + '%';
    if (Math.abs(y - last) < 8) return;
    const up = y < last;
    last = y;
    const head = document.querySelector('.rhead'); // added by reader-chrome.js after this script runs
    const pushed = curtain.getBoundingClientRect().top <= (head ? head.offsetHeight : 0);
    setChrome(!pushed || max - y < 160 || up);
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  document.addEventListener('focusin', (e) => { if (e.target.closest('.rhead, .rbar')) setChrome(true); });
  window.syncProgress = onScroll;
})();

// ── Free articles left (registered reader with articles left) ──────────────────
// MOCK: 3 of 5 left; production reads both from the meter. The bar runs down from the share left before this story
// (left + 1) to the share left now. Singular copy at 1. Closing hides it for this visit.
(function () {
  const box = document.getElementById('ameter');
  if (!box) return;
  const total = 5, left = 3;
  document.getElementById('ameter-n').textContent = 'ಇನ್ನು ' + left + (left === 1 ? ' ಉಚಿತ ಲೇಖನ' : ' ಉಚಿತ ಲೇಖನಗಳು');
  document.getElementById('ameter-of').textContent = 'ಈ ತಿಂಗಳ ' + total + 'ರಲ್ಲಿ';
  const track = box.querySelector('.ameter-track');
  track.setAttribute('aria-valuemax', total); track.setAttribute('aria-valuenow', left);
  track.style.setProperty('--from', Math.min(100, (left + 1) / total * 100) + '%');
  track.style.setProperty('--to', left / total * 100 + '%');
  try { if (sessionStorage.getItem('vs-meter-closed')) box.hidden = true; } catch (e) {}
  const run = (reopen) => {
    if (reopen) { box.hidden = false; try { sessionStorage.removeItem('vs-meter-closed'); } catch (e) {} }
    box.classList.remove('is-run'); void box.offsetWidth; requestAnimationFrame(() => box.classList.add('is-run'));
  };
  run();
  window.runMeter = run; // mock: replay when the reader state switches to "free left"
  box.querySelector('.ameter-x').addEventListener('click', () => {
    box.hidden = true;
    try { sessionStorage.setItem('vs-meter-closed', '1'); } catch (e) {}
  });
})();

// ── Subscribe pill (reader: observePaywall) ───────────────────────────────────
// Only when the story has a wall on the page; hidden while that wall, or the footer, is on screen
// (10% visible) so the pill never covers the footer's links.
(function () {
  const bar = document.getElementById('asub');
  if (!bar) return;
  const walls = [...document.querySelectorAll('.awall')];
  const seen = new Set();
  function update() {
    const has = walls.some((w) => getComputedStyle(w).display !== 'none');
    bar.classList.toggle('is-on', has && seen.size === 0);
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target); });
    update();
  }, { threshold: 0.1 });
  walls.forEach((w) => io.observe(w));
  const foot = document.querySelector('.foot');
  if (foot) io.observe(foot);
  window.syncSub = update;
})();

// ── Real article (shared/edition-data.js) ─────────────────────────────────────
// ?ed=KEY&id=ID; with no id, the first article after the index page that has a
// photo and at least 150 words. Brand switch → that brand's default article.
const V = window.VSEdition;
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wordCount = (h) => String(h).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
let startToken = 0;

(function () {
  const ed0 = new URLSearchParams(location.search).get('ed');
  if (ed0 && /^(SU|MY)-/.test(ed0)) document.documentElement.dataset.pub = V.pubOf(ed0);
  mark('pub', document.documentElement.dataset.pub);
})();

// Preview: the text up to the end of the line holding the 100th word; the next line onwards goes behind the wall.
// The paragraph holding the 100th word goes into the preview whole, marked with that word's number in it (cut);
// behind a wall fitPreview cuts it after that word's line. Unlocked, it reads as one paragraph.
function splitPreview(paras) {
  const prev = [];
  let n = 0, i = 0, cut = 0;
  for (; i < paras.length && n < 100; i++) {
    prev.push(paras[i]);
    if (paras[i].startsWith('<figure')) continue; // an inline photo adds no words
    const w = wordCount(paras[i]);
    if (n + w > 100) { cut = 100 - n; i++; break; }
    n += w;
  }
  return { prev, rest: paras.slice(i), cut };
}

// Behind a wall: the last preview paragraph ends with the line holding the 100th word (--cut-h, its height from the
// top of the paragraph to the bottom of that line). Measured in place (the cut does not move the text) and again
// whenever the width, text size, font or reader state changes.
function fitPreview() {
  const p = document.querySelector('#a-preview [data-cut]');
  if (!p) return;
  let left = Number(p.dataset.cut), word = null;
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  for (let t; !word && (t = walk.nextNode());) {
    for (const m of t.data.matchAll(/\S+/g)) {
      if (--left > 0) continue;
      word = document.createRange(); word.setStart(t, m.index); word.setEnd(t, m.index + m[0].length);
      break;
    }
  }
  const rects = word ? word.getClientRects() : [];
  if (!rects.length) return; // not laid out (loading, error)
  const r = rects[rects.length - 1], lh = parseFloat(getComputedStyle(p).lineHeight);
  p.style.setProperty('--cut-h', Math.ceil(r.bottom - p.getBoundingClientRect().top + Math.max(0, (lh - r.height) / 2)) + 'px');
}

// Load state: body[data-load] = loading (placeholder) · ok (story) · error (message + retry).
// The Mockbar "Load" switch shows each state; the article load sets it for real.
function setLoad(state) {
  document.body.dataset.load = state;
  document.querySelectorAll('.mockbar [data-load]').forEach((b) => b.classList.toggle('on', b.dataset.load === state));
  if (window.syncSub) window.syncSub();
  if (window.syncProgress) window.syncProgress();
}
let lastId = null;
function retryArticle() { startArticle(lastId); }

function showArticleError(page) {
  const back = $('#a-err-back');
  back.href = '../flipbook-reader/' + (page ? '?ed=' + V.editionFor(document.documentElement.dataset.pub) + '&p=' + page : '');
  back.textContent = page ? 'ಪುಟ ' + page + 'ಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'ಪುಟಗಳಿಗೆ ಹಿಂತಿರುಗಿ';
  setLoad('error');
}

// Share (as in the reader): the system share sheet where there is one, otherwise copy the link.
function shareArticle() {
  const url = location.href, title = $('#a-hl').textContent;
  if (navigator.share) {
    navigator.share({ title, url }).catch((e) => { if (e.name !== 'AbortError') window.rToast('ಹಂಚಿಕೊಳ್ಳಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'); });
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => window.rToast('ಲೇಖನದ ಲಿಂಕ್ ನಕಲಿಸಲಾಗಿದೆ.'), () => window.rToast('ಹಂಚಿಕೊಳ್ಳಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'));
  } else window.rToast('ಹಂಚಿಕೊಳ್ಳಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.');
}

// Story layout: the photos after the hero go inside the text, spread evenly between paragraphs, as the
// reader first placed them (commit e343971); any left over follow the last paragraph.
function placeInline(paras, figs) {
  const out = paras.slice(), n = paras.length, interval = Math.max(2, Math.floor(n / (figs.length + 1)));
  const tail = [];
  for (let k = figs.length - 1; k >= 0; k--) {
    const pos = 1 + (k + 1) * interval;
    if (pos < n) out.splice(pos, 0, figs[k]); else tail.unshift(figs[k]);
  }
  return out.concat(tail);
}

// Gallery captions show 2 lines; "read more" appears only on a card whose caption or credit is cut.
function fitCaptions() {
  document.querySelectorAll('#a-track .aphoto').forEach((f) => {
    f.querySelector('.acap-more')?.remove();
    if (f.classList.contains('is-open')) return addMore(f, true);
    const cut = [...f.querySelectorAll('figcaption, .acredit')].some((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    if (cut) addMore(f, false);
  });
  function addMore(f, open) {
    f.insertAdjacentHTML('beforeend', '<button class="acap-more" type="button" aria-expanded="' + open + '">' + (open ? 'ಕಡಿಮೆ ತೋರಿಸಿ' : 'ಇನ್ನಷ್ಟು ಓದಿ') + '</button>');
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.acap-more');
  if (!b) return;
  b.closest('.aphoto').classList.toggle('is-open');
  fitCaptions();
});
addEventListener('resize', fitCaptions);

function renderArticle(key, ed, a) {
  lastRender = [key, ed, a];
  const date = V.dateLabel(key);
  const structured = document.body.dataset.layout === 'structured';
  // Mayura keeps the brand on its links: section, writer and tag pages open in Mayura, on the named one.
  const my = V.pubOf(key) === 'my', hub = (page, k, v) => '../' + page + '/' + (my ? '?pub=my' + (v ? '&' + k + '=' + encodeURIComponent(v) : '') : '');
  $('#a-kicker').textContent = a.section || 'ಲೇಖನಗಳು';
  $('#a-kicker').href = hub('section', 's', a.section);
  $('#a-more-all').href = hub('section', 's', a.section);
  $('#a-by').href = hub('author', 'a', window.VSMy && VSMy.writer(a.byline));
  $('#a-hl').textContent = a.title || 'ಲೇಖನ';
  $('#a-by').textContent = a.byline; $('#a-credit').hidden = !a.byline;
  $('#a-read').textContent = Math.max(1, Math.round(a.words / 200)) + ' ನಿಮಿಷ ಓದು';
  // Issue line and closing line: the page part links to the magazine view of that printed page.
  const brand = my ? 'ಮಯೂರ' : 'ಸುಧಾ', pageHref = '../flipbook-reader/?ed=' + key + '&p=' + a.page, pageLabel = 'ಪುಟ ' + a.page;
  $('#a-brand').textContent = brand;
  // The issue opens its contents page, for this edition.
  $('#a-issue').textContent = date + ' ಸಂಚಿಕೆ';
  $('#a-issue').href = '../edition/?ed=' + key;
  $('#a-page').textContent = pageLabel;
  $('#a-page').href = pageHref;
  document.title = (a.title || 'Article') + ' — mock';

  // Photos: the first is the hero in the header, the rest fill the gallery (heading + "n / total"); the viewer opens on all of them.
  GALLERY.photos = a.photos;
  const hero = a.photos[0], rest = a.photos.slice(1);
  const inner = (p, i) => '<button class="aphoto-open" type="button" data-i="' + i + '" aria-haspopup="dialog" aria-label="ಫೋಟೋ ದೊಡ್ಡದಾಗಿ ನೋಡಿ">'
    + '<img src="' + p.src + '" alt="' + esc(p.caption || a.title) + '"' + (i > 1 ? ' loading="lazy"' : '') + '></button>'
    + (p.caption ? '<figcaption>' + esc(p.caption) + '</figcaption>' : '') + (p.credit ? '<small class="acredit">' + esc(p.credit) + '</small>' : '');
  $('#a-hero').hidden = !hero;
  $('#a-hero').innerHTML = hero ? inner(hero, 0) : '';
  // As in the reader: the blurred photo behind the caption, and a portrait hero flagged so it stays in the column from 768px.
  if (hero) {
    $('#a-hero').style.setProperty('--photo', "url('" + hero.src + "')");
    const img = $('#a-hero img');
    const portrait = () => $('#a-hero').classList.toggle('is-portrait', img.naturalHeight > img.naturalWidth);
    if (img.complete) portrait(); else img.addEventListener('load', portrait, { once: true });
  }
  $('.ahead').classList.toggle('ahead--hero', !!hero);
  // The header's height, so a header taller than the screen stays put only once its bottom is in view (.ahead in CSS).
  if (!window.__aheadRO) {
    // Also the opener's and the caption's heights, so the desktop photo can shrink to fit the screen (--band-h, --cap-h).
    window.__aheadRO = new ResizeObserver(([e]) => {
      const st = document.documentElement.style, cap = [...e.target.querySelectorAll('.ahero figcaption, .ahero .acredit')].reduce((h, n) => h + n.offsetHeight, 0);
      st.setProperty('--ahead-h', e.target.offsetHeight + 'px');
      st.setProperty('--band-h', e.target.querySelector('.ahead-band').offsetHeight + 'px');
      st.setProperty('--cap-h', cap + 'px');
    });
    window.__aheadRO.observe($('.ahead'));
  }
  const fig = (p, i, extra) => '<figure class="aphoto' + extra + '" style="--photo:url(\'' + p.src + '\')">' + inner(p, i) + '</figure>';
  $('#a-gallery').hidden = !structured || rest.length === 0;
  $('#a-track').innerHTML = structured ? rest.map((p, i) => fig(p, i + 1, '')).join('') : '';
  $('#a-track').scrollLeft = 0;
  $('#a-gcount').textContent = '1 / ' + rest.length;
  if (structured) { fitCaptions(); if (document.fonts) document.fonts.ready.then(fitCaptions); }

  // Poems keep their line breaks; scene breaks (a paragraph of only * or • marks) become a short rule. A poem is a story
  // in the printed section ಕವಿತೆಗಳು, or one whose text is mostly verse (2+ paragraphs, over half of them, with 3+ line
  // breaks): poems print in other sections too (ಪದ್ಯಪಲ್ಲವ, ನಕ್ಷತ್ರಪಟ). The edition data has no poem flag yet (TECH_HANDOFF).
  const textParas = a.paragraphs.filter((h) => h.startsWith('<p>') && h.replace(/<[^>]+>|&nbsp;|\s/g, ''));
  const verse = textParas.filter((h) => (h.match(/<br\s*\/?>/gi) || []).length >= 3).length;
  const poem = a.section === 'ಕವಿತೆಗಳು' || (verse >= 2 && verse * 2 > textParas.length);
  document.querySelector('.astory--main').dataset.form = poem ? 'poem' : 'prose';
  const isBreak = (h) => { const t = h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim(); return /^[\s*•·∗✱⁂.\u2022\u2217-]+$/.test(t) && (t.length > 1 || /[*•⁂]/.test(t)); };
  // Prose: a line break after the end of a sentence starts a new block of the same paragraph, set a little apart (.aseg).
  // Breaks mid-sentence (left from the printed lines) and paragraphs with 3+ breaks (quoted verse, book details) keep
  // plain line breaks.
  const sentEnd = /[.!?’”…:'")]\s*$/;
  const spaced = (h) => {
    const m = h.match(/^<p>([\s\S]*)<\/p>$/);
    const parts = m ? m[1].split(/<br\s*\/?>/i) : [];
    if (parts.length < 2 || parts.length > 3) return h;
    const segs = [parts[0]];
    for (let k = 1; k < parts.length; k++) {
      if (sentEnd.test(parts[k - 1].replace(/<[^>]+>/g, ''))) segs.push(parts[k]);
      else segs[segs.length - 1] += '<br>' + parts[k];
    }
    return segs.length < 2 ? h : '<p>' + segs.map((s) => '<span class="aseg">' + s.trim() + '</span>').join('') + '</p>';
  };
  const body = a.paragraphs.map((h) => (h.startsWith('<p>') && isBreak(h) ? '<hr class="abreak">' : poem ? h : spaced(h)));
  const paras = structured || !rest.length ? body
    : placeInline(body, rest.map((p, i) => fig(p, i + 1, ' ainline" data-side="' + (i % 2 ? 'left' : 'right'))));
  const sp = splitPreview(paras);
  $('#a-preview').innerHTML = sp.prev.join('');
  const last = $('#a-preview').lastElementChild;
  if (last) last.classList.add('apreview-last');
  if (last && sp.cut) last.dataset.cut = sp.cut;
  $('#a-rest').innerHTML = sp.rest.join('');
  // Poem stanzas: each printed line is its own block so a wrapped line hangs.
  if (poem) document.querySelectorAll('#a-body p').forEach((p) => {
    p.innerHTML = p.innerHTML.split(/<br\s*\/?>/i).filter((l) => l.replace(/<[^>]+>/g, '').trim()).map((l) => '<span class="aline">' + l.trim() + '</span>').join('');
  });
  // Opening of the story, poems included: the first word set large.
  const first = $('#a-preview p');
  if (first) {
    // In place of the first mock's drop cap; a whole word never splits a Kannada letter.
    const host = (first.querySelector(':scope > .aseg, :scope > .aline') || first).firstChild;
    const cap = host && host.nodeType === 3 && host.nodeValue.match(/^\s*(\S+)/);
    if (cap) {
      const span = document.createElement('span');
      span.className = 'afirstword'; span.textContent = cap[1];
      host.nodeValue = host.nodeValue.slice(cap[0].length);
      host.parentNode.insertBefore(span, host);
    }
  }
  if (!window.__cutObs) {
    window.__cutObs = true;
    const again = () => requestAnimationFrame(fitPreview);
    new ResizeObserver(again).observe($('#a-body'));
    new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-font', 'data-type', 'data-pub'] });
    new MutationObserver(again).observe(document.body, { attributes: true, attributeFilter: ['data-reader', 'data-meter', 'data-load', 'data-layout'] });
    if (document.fonts) document.fonts.addEventListener('loadingdone', again);
  }
  fitPreview();
  // End of the full story (inside the part a wall hides): a Nandi mark on the last paragraph, then where it was printed.
  const endMark = '<i class="nandi aendmark" aria-hidden="true"></i>';
  $('#a-rest').insertAdjacentHTML('beforeend', '<p class="aend">' + (sp.rest.length ? '' : endMark) + brand + ' ' + date + ' ಸಂಚಿಕೆಯ <a href="' + pageHref + '">' + pageLabel + '</a>ರಲ್ಲಿ ಪ್ರಕಟ</p>');
  const lastP = [...$('#a-rest').querySelectorAll('p:not(.aend)')].pop();
  if (lastP) (lastP.querySelector('.aline:last-child') || lastP).insertAdjacentHTML('beforeend', endMark);
  // Inline photos: portrait and square ones sit beside the text from 768px, landscape ones run full width.
  document.querySelectorAll('.ainline img').forEach((img) => {
    const shape = () => {
      if (!img.naturalWidth) return;
      const r = img.naturalWidth / img.naturalHeight, f = img.closest('.ainline');
      f.classList.add(r >= 1.15 ? 'is-landscape' : r <= 0.9 ? 'is-portrait' : 'is-square');
    };
    if (img.complete) shape(); else img.addEventListener('load', shape, { once: true });
  });

  const tags = $('#a-tags');
  if (my) {
    // Mayura has placeholder topic tags (tags.json); the chips are the ones this story is in.
    tags.hidden = true;
    VSMy.tagsOf(key, a.id).then((names) => {
      tags.innerHTML = names.map((n) => '<a class="atag" href="' + hub('tag', 't', n) + '">' + esc(n) + '</a>').join('');
      tags.hidden = !names.length;
    });
  } else {
    tags.innerHTML = a.section ? '<a class="atag" href="../tag/">' + esc(a.section) + '</a>' : '';
    tags.hidden = !a.section;
  }

  // End of story: previous / next article in the edition's reading order, then more from this section.
  const i = ed.order.indexOf(a.id), pid = ed.order[i - 1], nid = ed.order[i + 1];
  const href = (id) => '?ed=' + key + '&id=' + id;
  const card = (id, cls, label, arrow) => {
    const t = ed.articles[id];
    return '<a class="anav-card anav-card--' + cls + '" href="' + href(id) + '"><span class="anav-dir">' + (cls === 'prev' ? arrow + label : label + arrow) + '</span>'
      + '<strong>' + esc(t.title || 'ಲೇಖನ') + '</strong>' + (t.byline ? '<small>' + esc(t.byline) + '</small>' : '') + '</a>';
  };
  const nav = $('#a-nav');
  // Next first (phones stack them, and the next story is the one most readers want); wide screens put previous left.
  nav.innerHTML = (nid ? card(nid, 'next', 'ಮುಂದಿನ ಲೇಖನ', '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>') : '')
    + (pid ? card(pid, 'prev', 'ಹಿಂದಿನ ಲೇಖನ', '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>') : '');
  nav.hidden = !pid && !nid;
  const more = a.section ? ed.order.filter((id) => id !== a.id && ed.articles[id].section === a.section).slice(0, 4) : [];
  $('#a-more').hidden = more.length === 0;
  $('#a-more-h').textContent = (a.section || 'ಈ') + ' ವಿಭಾಗದಿಂದ ಇನ್ನಷ್ಟು';
  $('#a-more-list').innerHTML = more.map((id) => {
    const t = ed.articles[id];
    return '<a class="rrow" href="' + href(id) + '" data-id="' + id + '"><span class="rrow-ph rrow-fb"><span class="nandi" aria-hidden="true"></span></span><span class="rrow-copy"><strong>' + esc(t.title || 'ಲೇಖನ') + '</strong>'
      + (t.byline ? '<small>' + esc(t.byline) + '</small>' : '') + '</span><span class="rrow-meta">ಪುಟ ' + t.page + '</span></a>';
  }).join('');
  // Every row starts with the no-photo placeholder (as in the other lists); a story's hero (its first photo) replaces it
  // where the story has one.
  more.forEach((id) => V.article(key, id).then((m) => {
    const ph = document.querySelector('#a-more-list .rrow[data-id="' + id + '"] .rrow-fb');
    if (ph && m.photos[0]) {
      ph.outerHTML = '<span class="rrow-ph" style="background-image:url(\'' + m.photos[0].src + '\')"><img class="rrow-thumb" src="' + m.photos[0].src + '" alt="" loading="lazy"></span>';
    }
  }).catch(() => {}));
}

function startArticle(idFromUrl) {
  const key = V.editionFor(document.documentElement.dataset.pub), token = ++startToken;
  let page = 0;
  lastId = idFromUrl;
  setLoad('loading');
  V.load(key).then((ed) => {
    const id = idFromUrl && ed.articles[idFromUrl] ? Promise.resolve(idFromUrl) : V.defaultArticle(key);
    return id.then((id) => {
      lastId = id; page = ed.articles[id] ? ed.articles[id].page : 0;
      return V.article(key, id).then((a) => {
        if (token !== startToken) return;
        renderArticle(key, ed, a);
        setLoad('ok');
        history.replaceState(null, '', location.pathname + '?ed=' + key + '&id=' + a.id);
      });
    });
  }).catch((e) => { if (token === startToken) { console.warn('Article failed to load (open the mocks through a local server):', e); showArticleError(page); } });
}

// Mock reader state: ?r= first, else the pick remembered for this visit, else guest.
(function () {
  let r = new URLSearchParams(location.search).get('r');
  if (!r) try { r = sessionStorage.getItem('vs-mock-reader'); } catch (e) {}
  const m = /^(guest|reg|sub|lapsed)(?:-(left|spent))?$/.exec(r || '');
  if (m) setReader(m[1], m[2], true);
})();
startArticle(new URLSearchParams(location.search).get('id'));
