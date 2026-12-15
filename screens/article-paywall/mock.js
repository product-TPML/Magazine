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

function setPub(pub) { mark('pub', pub); document.documentElement.dataset.pub = pub; }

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
const GALLERY = {
  title: 'ನಲವತ್ತರ ಮನ್ವಂತರ',
  photos: [
    { src: 'img/hero.jpg', alt: 'ಮಹಿಳೆಯರ ನಲವತ್ತನೇ ವಯಸ್ಸಿನ ಆರೋಗ್ಯ ಮತ್ತು ಯೋಗಕ್ಷೇಮ', cap: 'ನಲವತ್ತರ ನಂತರ ಆರೋಗ್ಯದತ್ತ ಹೆಚ್ಚಿನ ಗಮನ ಅಗತ್ಯ.' },
    { src: '../section/img/s_1_1.jpg', alt: 'ಆರೋಗ್ಯ ಚಿತ್ರ ಎರಡು', cap: 'ನಿಯಮಿತ ವ್ಯಾಯಾಮ ದೇಹ ಮತ್ತು ಮನಸ್ಸಿಗೆ ಚೈತನ್ಯ ನೀಡುತ್ತದೆ.' },
    { src: '../section/img/s_5_4.jpg', alt: 'ಆರೋಗ್ಯ ಚಿತ್ರ ಮೂರು', cap: 'ಕುಟುಂಬದ ಬೆಂಬಲ ಈ ಹಂತದಲ್ಲಿ ಬಹಳ ಮುಖ್ಯ.' },
  ],
};

(function () {
  const trigger = document.getElementById('aphoto-open');
  if (!trigger) return;
  const n = GALLERY.photos.length;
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
  $('.alb-title').textContent = GALLERY.title;
  let idx = 0;

  function show(i) {
    idx = Math.max(0, Math.min(n - 1, i));
    const p = GALLERY.photos[idx];
    img.classList.remove('is-zoomed');
    img.src = p.src; img.alt = p.alt;
    $('.alb-cap').textContent = p.cap;
    $('.alb-count').textContent = (idx + 1) + ' / ' + n;
    prev.disabled = idx === 0; next.disabled = idx === n - 1;
  }
  function open() {
    show(0);
    root.classList.add('is-open'); document.body.classList.add('lb-open');
    dialog.focus();
  }
  function close() {
    root.classList.remove('is-open'); document.body.classList.remove('lb-open');
    trigger.focus();
  }
  trigger.addEventListener('click', open);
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
