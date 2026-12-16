/* mock.js — MOCK-ONLY search over the REAL edition data (shared/editions), for the
   "Results" state. Not production: production searches the server's index.

   Each article result shows its section, title, byline and date, and a snippet: the
   text around the search word, with the word marked (the reader's searchExcerpt).
   Paid text never appears: a reader who is not a subscriber gets snippets only from
   the free preview (first 100 words, as on the article page). When the word occurs
   only further in, the row shows a note instead of text. */

const V = window.VSEdition;
const FREE_WORDS = 100;
let searchToken = 0;

const escHtml = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (paras) => paras.map((h) => h.replace(/<[^>]+>/g, ' ')).join(' ').replace(/\s+/g, ' ').trim();

// Wrap every occurrence of the query in <mark> (text is escaped first).
function marked(text, q) {
  const parts = String(text).split(q);
  return parts.map(escHtml).join('<mark>' + escHtml(q) + '</mark>');
}

// About 45 characters before the word and 75 after, as in the reader, widened to
// whole words so a Kannada letter is never cut in half.
function excerpt(text, q) {
  const i = text.indexOf(q);
  if (i < 0) return null;
  let start = Math.max(0, i - 45), end = Math.min(text.length, i + q.length + 75);
  if (start > 0) { const sp = text.lastIndexOf(' ', start); start = sp < 0 ? 0 : sp + 1; }
  if (end < text.length) { const sp = text.indexOf(' ', end); end = sp < 0 ? text.length : sp; }
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

function rowHtml(key, a, q, subscriber) {
  const all = plain(a.paragraphs);
  const free = all.split(' ').slice(0, FREE_WORDS).join(' ');
  const snip = excerpt(subscriber ? all : free, q);
  const lockedHit = !snip && !subscriber && all.includes(q);
  const meta = [V.dateLabel(key), a.byline, a.page ? 'ಪುಟ ' + a.page : ''].filter(Boolean).map(escHtml).join(' · ');
  return '<a class="rrow" href="../article-paywall/?ed=' + key + '&id=' + a.id + '"><span class="rrow-copy">'
    + (a.section ? '<small class="sb-sec-k">' + escHtml(a.section) + '</small>' : '')
    + '<strong>' + marked(a.title || 'ಲೇಖನ', q) + '</strong>'
    + '<small>' + meta + '</small>'
    + (snip ? '<span class="sb-snip">' + marked(snip, q) + '</span>' : '')
    + (lockedHit ? '<span class="sb-snip sb-snip--locked">ಈ ಪದ ಲೇಖನದ ಮುಂದಿನ ಭಾಗದಲ್ಲಿದೆ.</span>' : '')
    + '</span><span class="rrow-meta" aria-hidden="true">›</span></a>';
}

function runSearch() {
  const q = document.getElementById('sb-q').value.trim();
  const list = document.getElementById('sb-arts'), count = document.getElementById('sb-count');
  const key = V.editionFor(document.documentElement.dataset.pub), token = ++searchToken;
  const subscriber = document.body.dataset.auth === 'sub';
  if (!q) { list.innerHTML = ''; count.textContent = '0 ಫಲಿತಾಂಶ'; return; }
  count.textContent = 'ಹುಡುಕಲಾಗುತ್ತಿದೆ…';
  V.load(key).then((ed) => Promise.all(ed.order.map((id) => V.article(key, id).catch(() => null)))).then((arts) => {
    if (token !== searchToken) return;
    const hits = arts.filter((a) => a && ((a.title || '').includes(q) || (a.section || '').includes(q) || (a.byline || '').includes(q) || plain(a.paragraphs).includes(q)));
    count.textContent = hits.length + ' ಫಲಿತಾಂಶ';
    list.innerHTML = hits.length ? hits.map((a) => rowHtml(key, a, q, subscriber)).join('') : '<p class="sb-empty">ಯಾವುದೇ ಹೊಂದಾಣಿಕೆ ಇಲ್ಲ.</p>';
  }).catch((e) => {
    if (token !== searchToken) return;
    console.warn('Search data failed to load (open the mocks through a local server):', e);
    count.textContent = 'ಫಲಿತಾಂಶಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.';
    list.innerHTML = '';
  });
}
window.runSearch = runSearch;

// Sudha / Mayura: search that brand's edition.
function setPub(pub) {
  document.querySelectorAll('.mockbar [data-pub]').forEach((b) => b.classList.toggle('on', b.dataset.pub === pub));
  document.documentElement.dataset.pub = pub;
  runSearch();
// The search box has focus when the page opens (reader: autofocus on the search panel).
document.getElementById('sb-q').focus();
}

document.getElementById('sb-form').addEventListener('submit', runSearch);
runSearch();
// The search box has focus when the page opens (reader: autofocus on the search panel).
document.getElementById('sb-q').focus();
