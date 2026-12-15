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
  const wide = window.matchMedia('(min-width: 1024px)').matches;
  // Same as the reader: "ಪುಟ N" for one page, "ಪುಟಗಳು A–B" for a spread; no total.
  const label = free ? (wide ? 'ಪುಟಗಳು 2–3' : 'ಪುಟ 3') : (wide ? 'ಪುಟಗಳು 18–19' : 'ಪುಟ 18');
  document.querySelector('.mv-pno').textContent = label;
}

// Contents panel (same shell as the menu).
(function () {
  const panel = document.getElementById('contents');
  let opener = null;
  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-open-panel]');
    if (open) { opener = open; panel.hidden = false; panel.querySelector('.rrow').focus(); return; }
    if (e.target.closest('[data-close-panel]')) { panel.hidden = true; if (opener) opener.focus(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; if (opener) opener.focus(); }
  });
  window.matchMedia('(min-width: 1024px)').addEventListener('change', updatePageLabel);
  updatePageLabel();
})();
