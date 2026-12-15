/* mock.js — MOCK-ONLY for the HD deep-zoom view (F4). Not production.
   The real ZoomViewer drives OpenSeadragon (tile streaming, pan, pinch); here
   the +/−/fit buttons just scale the page image so the chrome is operable. */

let z = 1.6;
const page = () => document.getElementById('zoomPage');
function apply() { z = Math.min(3.2, Math.max(1, z)); page().style.setProperty('--z', z.toFixed(3)); }
function zoomBy(f) { z *= f; apply(); }
function fitPage() { z = 1; apply(); }

function setTheme(mode) {
  document.querySelectorAll('.mockbar [data-theme]').forEach((b) =>
    b.classList.toggle('on', b.dataset.theme === mode));
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

// Real page (shared/editions): ?ed=KEY&p=N, default the first page after the index
// page. Article hotspots come from coords.json.
(function () {
  const V = window.VSEdition, q = new URLSearchParams(location.search);
  const ed0 = q.get('ed');
  if (ed0 && /^(SU|MY)-/.test(ed0)) document.documentElement.dataset.pub = V.pubOf(ed0);
  const key = V.editionFor(document.documentElement.dataset.pub);
  V.load(key).then((ed) => {
    const asked = parseInt(q.get('p'), 10);
    const n = Math.max(1, Math.min(ed.pages.length, asked > 0 ? asked : ed.indexPage + 1));
    const pg = ed.pages[n - 1];
    const img = document.getElementById('zoomImg');
    img.src = pg.src; img.alt = 'ಪುಟ ' + n;
    document.getElementById('zoomPno').textContent = 'ಪುಟ ' + n;
    const back = '../flipbook-reader/?ed=' + key + '&p=' + n;
    document.getElementById('zoomBack').href = back;
    document.getElementById('zoomClose').dataset.href = back;
    const host = document.getElementById('zoomPage');
    pg.hot.forEach((h) => {
      const a = document.createElement('a');
      a.className = 'zoom-hotspot';
      a.href = '../article-paywall/?ed=' + key + '&id=' + h.id;
      a.style.cssText = 'top:' + h.top + ';left:' + h.left + ';width:' + h.width + ';height:' + h.height;
      const t = ed.articles[h.id] && ed.articles[h.id].title;
      a.setAttribute('aria-label', 'ಲೇಖನ ಓದಿ' + (t ? ': ' + t : '')); a.title = 'ಓದಲು ಟ್ಯಾಪ್ ಮಾಡಿ';
      host.appendChild(a);
    });
    document.getElementById('zoomHint').hidden = pg.hot.length === 0;
  }).catch((e) => {
    console.warn(e);
    document.getElementById('zoomPno').textContent = 'ಪುಟ ಲೋಡ್ ಆಗಲಿಲ್ಲ — ಸ್ಥಳೀಯ ಸರ್ವರ್ ಮೂಲಕ ತೆರೆಯಿರಿ';
  });
})();
