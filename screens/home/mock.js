/* mock.js — MOCK-ONLY state switching for the Sudha home screen.
   Not production. The real page derives isSub from the session (cookies / the
   ?state= review override) and the theme from the header toggle. Here a reader
   button flips body[data-reader] (CSS shows/hides the guest- vs subscriber-only
   chrome) and the theme buttons drive the three-state data-theme on <html>. */

// Reader state. Guest = paywall with the log-in line. Registered and Expired =
// continue reading, started-edition tags and the paywall. Subscriber = continue
// reading and tags, no paywall or subscribe chrome.
function setReader(which) {
  document.querySelectorAll('.mockbar [data-reader]').forEach((b) =>
    b.classList.toggle('on', b.dataset.reader === which));
  document.body.setAttribute('data-reader', which);
}

// Load state: body[data-load] = ok (content) · loading (placeholder). The Mockbar "Load" switch shows each.
function setLoad(state) {
  document.body.dataset.load = state;
  document.querySelectorAll('.mockbar [data-load]').forEach((b) => b.classList.toggle('on', b.dataset.load === state));
}
// Three-state theme toggle: system (no attribute) / forced light / forced dark.
function setTheme(mode) {
  document.querySelectorAll('.mockbar [data-theme]').forEach((b) =>
    b.classList.toggle('on', b.dataset.theme === mode));
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

// New-edition notice on the cover. Turning it on again replays the fade.
function setNewEdition(state) {
  document.querySelectorAll('.mockbar [data-newed]').forEach((b) =>
    b.classList.toggle('on', b.dataset.newed === state));
  document.body.setAttribute('data-newed', 'off');
  if (state === 'on') requestAnimationFrame(() => requestAnimationFrame(() =>
    document.body.setAttribute('data-newed', 'on')));
}

// Paywall with one plan card or two.
function setPlans(count) {
  document.querySelectorAll('.mockbar [data-plans]').forEach((b) =>
    b.classList.toggle('on', b.dataset.plans === count));
  document.body.setAttribute('data-plans', count);
}

// Brand (Sudha / Mayura): the hero shows the real cover of that brand's edition.
function setPub(pub) {
  document.querySelectorAll('.mockbar [data-pub]').forEach((b) => b.classList.toggle('on', b.dataset.pub === pub));
  document.documentElement.setAttribute('data-pub', pub);
  syncHero();
}
function syncHero() {
  const V = window.VSEdition;
  if (!V) return;
  const key = V.editionFor(document.documentElement.getAttribute('data-pub') || 'su'), label = V.dateLabel(key);
  const my = V.pubOf(key) === 'my';
  document.getElementById('hhero-img').src = V.coverUrl(key);
  document.getElementById('hhero-img').alt = label + ' ಸಂಚಿಕೆಯ ಮುಖಪುಟ';
  document.getElementById('hhero-date').textContent = label;
  const link = document.getElementById('hhero-cover');
  link.href = '../flipbook-reader/?ed=' + key;
  link.setAttribute('aria-label', label + ' ಸಂಚಿಕೆ ಓದಿ');
  document.querySelector('.hhero-read').href = '../flipbook-reader/?ed=' + key;
  // Continue from the page the reader stopped at in this edition (demo page; the reader keeps it per device).
  const resume = 19, cont = document.getElementById('hhero-continue');
  cont.hidden = !resume;
  cont.href = '../flipbook-reader/?ed=' + key + '&p=' + resume;
  cont.textContent = 'ಪುಟ ' + resume + ' ರಿಂದ ಮುಂದುವರಿಸಿ';
  // Cover story: the edition's marked lead story; hidden when the edition has none.
  const story = document.getElementById('hhero-story');
  story.hidden = true;
  V.coverStory(key).then((a) => {
    if (!a || V.editionFor(document.documentElement.getAttribute('data-pub') || 'su') !== key) return;
    story.href = '../article-paywall/?ed=' + key + '&id=' + a.id;
    story.querySelector('.hhero-hl').textContent = a.title;
    story.hidden = false;
  }).catch(() => {});
  // Reader wording per brand (js/home.js, js/article.js paywallCopy).
  document.getElementById('hhero-eyebrow').textContent = my ? 'ಈ ತಿಂಗಳ ಸಂಚಿಕೆ' : 'ಈ ವಾರದ ಸಂಚಿಕೆ';
  document.getElementById('hpay-h').textContent = my
    ? 'ಮಯೂರ ಚಂದಾದಾರರಿಗೆ ಪ್ರತಿ ತಿಂಗಳು ಕಥೆ, ಕವನ, ಪ್ರಬಂಧಗಳ ಪೂರ್ಣ ಸಂಚಿಕೆ ಈಗ ಪ್ರೀಮಿಯಂನಲ್ಲಿ!'
    : 'ಸುಧಾ ಚಂದಾದಾರರಿಗೆ ಪ್ರತಿ ವಾರ ಕಥೆ, ಧಾರಾವಾಹಿ, ಲೇಖನಗಳ ಪೂರ್ಣ ಓದು ಈಗ ಪ್ರೀಮಿಯಂನಲ್ಲಿ!';
  document.getElementById('hpay-lede').textContent = my
    ? 'ಒಂದು ಚಂದಾದಾರಿಕೆ → ಮಯೂರ ಮಾಸಪತ್ರಿಕೆಯ ಪ್ರತಿ ಸಂಚಿಕೆಗೆ ಅನಿಯಮಿತ ಪ್ರವೇಶ.'
    : 'ಒಂದು ಚಂದಾದಾರಿಕೆ → ಸುಧಾ ವಾರಪತ್ರಿಕೆಯ ಪ್ರತಿ ಸಂಚಿಕೆಗೆ ಅನಿಯಮಿತ ಪ್ರವೇಶ.';
  syncShelf(key);
}
// "ಹಿಂದಿನ ಸಂಚಿಕೆಗಳು": this brand's other editions from the shared catalogue, in catalogue order.
// No other editions → the whole shelf is hidden. "ಪು. N" for any edition with progress (reader js/home.js).
function syncShelf(current) {
  const V = window.VSEdition;
  const older = V.catalog(document.documentElement.getAttribute('data-pub') || 'su').filter((c) => c.key !== current);
  document.getElementById('hshelf').hidden = !older.length;
  document.getElementById('hshelf-list').innerHTML = older.map((c) =>
    '<a class="hed" href="../flipbook-reader/?ed=' + c.open + (c.progress ? '&p=' + c.progress : '') + '" aria-label="' + c.label + '">' +
      '<span class="hed-cover"><img loading="lazy" src="' + c.cover + '" alt="">' + (c.progress ? '<span class="hed-tag">ಪು. ' + c.progress + '</span>' : '') + '</span>' +
      '<span class="hed-date">' + c.short + '</span></a>').join('');
}
(function () {
  const ed0 = new URLSearchParams(location.search).get('ed');
  if (ed0 && /^(SU|MY)-/.test(ed0)) setPub(window.VSEdition.pubOf(ed0)); else syncHero();
})();
