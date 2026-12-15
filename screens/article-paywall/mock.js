/* mock.js — MOCK-ONLY state switching for the article screen (R3). Not production.
   Production derives the reader state from the session and the meter from
   AccessType; the text size is the reader's saved preference. */

function mark(attr, value) {
  document.querySelectorAll('.mockbar [data-' + attr + ']').forEach((b) =>
    b.classList.toggle('on', b.dataset[attr] === value));
}

// guest · reg (meter: left | spent) · sub · lapsed (expired = non-subscriber rules).
function setReader(which, meter) {
  mark('r', meter ? which + '-' + meter : which);
  document.body.dataset.reader = which;
  document.body.dataset.meter = meter || 'left';
}

function setPlans(count) { mark('plans', count); document.body.dataset.plans = count; }

function setPub(pub) { mark('pub', pub); document.documentElement.dataset.pub = pub; startArticle(null); }

function setTheme(mode) {
  mark('theme', mode);
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

// Text size: the reader's ಅ− / ಅ+ buttons step the article size.
const SIZES = [16, 18, 20, 22];
let sizeIndex = 1;
function stepText(delta) {
  sizeIndex = Math.max(0, Math.min(SIZES.length - 1, sizeIndex + delta));
  document.documentElement.style.setProperty('--article-size', SIZES[sizeIndex] + 'px');
}

// ── Photo gallery lightbox (the reader's image-lightbox, simplified) ──────────
// The article's real photos + captions (set by renderArticle).
const GALLERY = { title: '', photos: [] };

(function () {
  let trigger = null;
  const root = document.createElement('div');
  root.className = 'alb';
  root.innerHTML =
    '<div class="alb-scrim"></div>' +
    '<div class="alb-dialog" role="dialog" aria-modal="true" aria-label="' + GALLERY.title + '" tabindex="-1">' +
      '<div class="alb-bar"><h2 class="alb-title"></h2><span class="alb-count" aria-live="polite"></span>' +
      '<button class="alb-btn alb-close" type="button" aria-label="ಮುಚ್ಚಿ">×</button></div>' +
      '<button class="alb-btn alb-nav alb-prev" type="button" aria-label="ಹಿಂದಿನ ಫೋಟೋ">‹</button>' +
      '<figure class="alb-fig"><div class="alb-stage"><img class="alb-img" alt="" draggable="false"></div><figcaption class="alb-cap"></figcaption></figure>' +
      '<button class="alb-btn alb-nav alb-next" type="button" aria-label="ಮುಂದಿನ ಫೋಟೋ">›</button>' +
    '</div>';
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const dialog = $('.alb-dialog'), img = $('.alb-img'), prev = $('.alb-prev'), next = $('.alb-next');
  let idx = 0;
  window.refreshGallery = () => { $('.alb-title').textContent = GALLERY.title; dialog.setAttribute('aria-label', GALLERY.title); };

  function show(i) {
    const n = GALLERY.photos.length;
    idx = Math.max(0, Math.min(n - 1, i));
    const p = GALLERY.photos[idx];
    img.classList.remove('is-zoomed');
    img.src = p.src; img.alt = p.caption || GALLERY.title;
    $('.alb-cap').textContent = p.caption;
    $('.alb-count').textContent = (idx + 1) + ' / ' + n;
    prev.disabled = idx === 0; next.disabled = idx === n - 1;
  }
  function open(i, btn) {
    trigger = btn;
    show(i);
    root.classList.add('is-open'); document.body.classList.add('lb-open');
    dialog.focus();
  }
  function close() {
    root.classList.remove('is-open'); document.body.classList.remove('lb-open');
    if (trigger) trigger.focus();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.aphoto-open');
    if (b) open(Number(b.dataset.i), b);
  });
  $('.alb-close').addEventListener('click', close);
  $('.alb-scrim').addEventListener('click', close);
  prev.addEventListener('click', () => show(idx - 1));
  next.addEventListener('click', () => show(idx + 1));
  img.addEventListener('dblclick', () => img.classList.toggle('is-zoomed'));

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

  // Swipe (pointer events) + double-tap zoom.
  let x0 = null, lastTap = 0;
  dialog.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    x0 = e.clientX;
    if (e.pointerType === 'touch') {
      const now = Date.now();
      if (now - lastTap < 300 && e.target === img) img.classList.toggle('is-zoomed');
      lastTap = now;
    }
  });
  dialog.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (img.classList.contains('is-zoomed') || Math.abs(dx) < 50) return;
    show(idx + (dx < 0 ? 1 : -1));
  });
  dialog.addEventListener('pointercancel', () => { x0 = null; });
})();

// ── Subscribe bar visibility ──────────────────────────────────────────────────
(function () {
  const bar = document.getElementById('asub');
  if (!bar) return;
  const walls = [...document.querySelectorAll('.awall')];
  const seen = new Set();
  let scrolled = false;
  function update() { bar.classList.toggle('is-on', scrolled && seen.size === 0); }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) seen.add(en.target); else seen.delete(en.target); });
    update();
  });
  walls.forEach((w) => io.observe(w)); // display:none walls never intersect
  addEventListener('scroll', () => { scrolled = scrollY > 200; update(); }, { passive: true });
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

// First ~100 words stay in the visible preview, the rest goes behind the wall.
// A long first paragraph is split at the word limit (plain text only) so the
// preview never shows more than ~100 words; unlocked, the two halves read as one.
function splitPreview(paras) {
  const prev = [], rest = [];
  let n = 0, i = 0;
  for (; i < paras.length && n < 100; i++) {
    const p = paras[i], w = wordCount(p);
    if (n + w <= 100) { prev.push(p); n += w; continue; }
    const m = p.match(/^<p>([^<]*)<\/p>$/);
    if (m) {
      const ws = m[1].split(/(\s+)/), take = 100 - n;
      let seen = 0, cut = 0;
      for (; cut < ws.length; cut++) { if (ws[cut].trim()) seen++; if (seen === take) { cut++; break; } }
      prev.push('<p class="ahalf">' + ws.slice(0, cut).join('') + '</p>');
      const tail = ws.slice(cut).join('').trim();
      if (tail) rest.push('<p class="acont">' + tail + '</p>');
    } else if (!prev.length) prev.push(p);
    else rest.push(p);
    i++; break;
  }
  return { prev, rest: rest.concat(paras.slice(i)) };
}

// The story header's back link goes to the printed page; the header is injected by
// reader-chrome.js, so wait for it.
function setBack(key, page) {
  document.body.dataset.backPage = page;
  (function try1(n) {
    const a = document.querySelector('.rhead--story .rhead-row > a.ricon');
    if (!a) { if (n < 60) requestAnimationFrame(() => try1(n + 1)); return; }
    a.href = '../flipbook-reader/?ed=' + key + '&p=' + page;
    a.setAttribute('aria-label', 'ಪುಟ ' + page + 'ಕ್ಕೆ ಹಿಂತಿರುಗಿ');
    a.title = 'ಪುಟ ' + page + 'ಕ್ಕೆ ಹಿಂತಿರುಗಿ';
  })(0);
}

// Load state: body[data-load] = loading (placeholder) · ok (story) · error (message + retry).
// The Mockbar "Load" switch shows each state; the article load sets it for real.
function setLoad(state) {
  document.body.dataset.load = state;
  document.querySelectorAll('.mockbar [data-load]').forEach((b) => b.classList.toggle('on', b.dataset.load === state));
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

function renderArticle(key, ed, a) {
  const date = V.dateLabel(key);
  $('#a-kicker').textContent = a.section || 'ಲೇಖನಗಳು';
  $('#a-hl').textContent = a.title || 'ಲೇಖನ';
  $('#a-by').textContent = a.byline; $('#a-by').hidden = !a.byline; $('#a-sep').hidden = !a.byline;
  $('#a-date').textContent = date;
  $('#a-read').textContent = Math.max(1, Math.round(a.words / 200)) + ' ನಿಮಿಷ';
  $('#a-page-t').textContent = 'ಮುದ್ರಿತ ಪುಟ ' + a.page + ' ನೋಡಿ';
  $('#a-page').href = '../flipbook-reader/?ed=' + key + '&p=' + a.page;
  setBack(key, a.page);
  document.title = (a.title || 'Article') + ' — mock';

  // Gallery: real photos and captions; none → no photo block.
  GALLERY.title = a.title; GALLERY.photos = a.photos;
  const n = a.photos.length;
  $('#a-gallery').hidden = n === 0;
  $('#a-track').innerHTML = a.photos.map((p, i) =>
    '<figure class="aphoto" style="--photo:url(\'' + p.src + '\')"><button class="aphoto-open" type="button" data-i="' + i + '" aria-haspopup="dialog" aria-label="ಫೋಟೋ ದೊಡ್ಡದಾಗಿ ನೋಡಿ">'
    + '<img src="' + p.src + '" alt="' + esc(p.caption || a.title) + '"' + (i ? ' loading="lazy"' : '') + '>'
    + (n > 1 ? '<span class="aphoto-count" aria-hidden="true">' + (i + 1) + ' / ' + n + '</span>' : '')
    + '</button>' + (p.caption ? '<figcaption>' + esc(p.caption) + '</figcaption>' : '') + '</figure>').join('');
  if (window.refreshGallery) window.refreshGallery();

  const sp = splitPreview(a.paragraphs);
  $('#a-preview').innerHTML = sp.prev.join('');
  const last = $('#a-preview').lastElementChild;
  if (last) last.classList.add('apreview-last');
  $('#a-rest').innerHTML = sp.rest.join('');

  const tags = $('#a-tags');
  tags.innerHTML = a.section ? '<a class="atag" href="../tag/">' + esc(a.section) + '</a>' : '';
  tags.hidden = !a.section;

  // Infinite feed: the next article in reading order.
  const i = ed.order.indexOf(a.id), nid = ed.order[i + 1];
  const nextEl = $('#a-next'), sep = $('#a-anext');
  nextEl.hidden = sep.hidden = !nid;
  if (!nid) return;
  V.article(key, nid).then((nx) => {
    $('#n-kicker').textContent = nx.section || 'ಲೇಖನಗಳು';
    $('#n-hl').textContent = nx.title || 'ಲೇಖನ';
    $('#n-by').textContent = nx.byline; $('#n-sep').hidden = !nx.byline;
    $('#n-date').textContent = date;
    $('#n-page-t').textContent = 'ಮುದ್ರಿತ ಪುಟ ' + nx.page + ' ನೋಡಿ';
    $('#n-page').href = '../flipbook-reader/?ed=' + key + '&p=' + nx.page;
    const text = nx.paragraphs.map((h) => h.replace(/<[^>]+>/g, ' ')).join(' ').split(/\s+/).filter(Boolean).slice(0, 30).join(' ');
    $('#n-body').innerHTML = '<p>' + esc(text) + '…</p>';
  }, () => { nextEl.hidden = sep.hidden = true; });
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

startArticle(new URLSearchParams(location.search).get('id'));
