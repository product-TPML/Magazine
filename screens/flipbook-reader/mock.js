/* mock.js — MOCK-ONLY state switching for the magazine view (F1). Not production.
   Production derives the reader state from the session, page access from the
   server (pages after the index page are served low- or high-resolution by
   entitlement) and the layout from the reader's saved preference. */

function mark(attr, value) {
  document.querySelectorAll('.mockbar [data-' + attr + ']').forEach((b) =>
    b.classList.toggle('on', b.dataset[attr] === value));
}

// Guest · Registered · Subscriber · Expired (expired = non-subscriber rules).
function setReader(which) { mark('reader', which); document.body.dataset.reader = which; updatePageLabel(); }

// Pages 2–3 (up to the index page, free for all) or 18–19 (after the index page).
function setPage(which) { mark('page', which); document.body.dataset.page = which; updatePageLabel(); }

// Low-resolution prompt with one plan card or two.
function setPlans(count) { mark('plans', count); document.body.dataset.plans = count; }

// Sudha / Mayura.
function setPub(pub) { mark('pub', pub); document.documentElement.dataset.pub = pub; }

// Three-state theme: system (no attribute) / forced light / forced dark.
function setTheme(mode) {
  mark('theme', mode);
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

// Desktop view: one page or the two-page spread.
function setSpread(which) {
  document.body.dataset.spread = which;
  document.querySelectorAll('.mv-view-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.spread === which)));
  updatePageLabel();
}

// Edition length: 64 pages, or 96 (over 80 shows the page slider, as in the reader).
function setLong(v) { mark('long', v); document.body.dataset.long = v; buildThumbs(); }

// Low-resolution prompt: open card or collapsed strip.
function setLowres(state) {
  document.body.dataset.lowres = state;
  const target = document.querySelector(state === 'open' ? '.mv-low-x' : '.mv-low-strip');
  if (target) target.focus();
}

// Bottom-bar layout toggle: swipe (page by page) ↔ vertical (pages stacked).
function toggleLayout() {
  const next = document.body.dataset.layout === 'swipe' ? 'vertical' : 'swipe';
  document.body.dataset.layout = next;
  document.querySelector('.mv-layout').setAttribute('aria-label', next === 'swipe'
    ? 'ಪುಟ ವಿನ್ಯಾಸ: ಸ್ವೈಪ್. ಲಂಬಕ್ಕೆ ಬದಲಿಸಿ' : 'ಪುಟ ವಿನ್ಯಾಸ: ಲಂಬ. ಸ್ವೈಪ್‌ಗೆ ಬದಲಿಸಿ');
}

function updatePageLabel() {
  const free = document.body.dataset.page === 'free';
  const wide = window.matchMedia('(min-width: 1024px)').matches && document.body.dataset.spread !== 'one';
  // Same as the reader: "ಪುಟ N" for one page, "ಪುಟಗಳು A–B" for a spread; no total.
  const label = free ? (wide ? 'ಪುಟಗಳು 2–3' : 'ಪುಟ 2') : (wide ? 'ಪುಟಗಳು 18–19' : 'ಪುಟ 18');
  document.querySelector('.mv-pno').textContent = label;
}

// Pages panel thumbnails: representative tiles (page 1 = cover, a photo on
// every third page). No lock marks: access is shown on the page itself.
function buildThumbs() {
  const total = document.body.dataset.long === '1' ? 96 : 64;
  const cur = document.body.dataset.page === 'free' ? [2, 3] : [18, 19];
  let html = '';
  for (let i = 1; i <= total; i++) {
    const inner = i === 1
      ? '<img class="mv-th-cover" src="../flipbook-grid/img/cover.jpg" alt="">'
      : '<span class="mv-th-band"></span><span class="mv-th-body"><span class="mv-th-title"></span>'
        + (i % 3 === 0 ? '<img class="mv-th-photo" loading="lazy" src="../flipbook-grid/img/ph' + ((i / 3) % 8 + 1) + '.jpg" alt="">' : '')
        + '<span class="mv-th-cols"><span></span><span></span></span></span>';
    const on = cur.includes(i);
    html += '<button class="mv-th' + (on ? ' is-current' : '') + '" type="button" data-go="' + i + '"' + (on ? ' aria-current="page"' : '') + '>'
      + '<span class="mv-th-img' + (i === 1 ? ' mv-th-img--cover' : '') + '">' + inner + '</span><span>ಪುಟ ' + i + '</span></button>';
  }
  document.querySelector('.mv-thumbs').innerHTML = html;
  const range = document.getElementById('mv-scrub-range');
  range.max = total; range.value = cur[0];
  document.getElementById('mv-scrub-out').textContent = cur[0];
  document.querySelector('.mv-total').textContent = total;
}

// Mock "go to page": pages up to the index page show spread 2–3, later ones 18–19.
function goToPage(n) { setPage(n <= 3 ? 'free' : 'after'); buildThumbs(); }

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
    if (go) { goToPage(Number(go.dataset.go)); close(); return; }
    if (e.target.closest('.mv-scrub-go')) { goToPage(Number(document.getElementById('mv-scrub-range').value)); close(); return; }
    if (e.target.closest('[data-close-panel]')) close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.getElementById('mv-scrub-range').addEventListener('input', (e) => {
    document.getElementById('mv-scrub-out').textContent = e.target.value;
  });
  buildThumbs();
  window.matchMedia('(min-width: 1024px)').addEventListener('change', updatePageLabel);
  updatePageLabel();
})();
