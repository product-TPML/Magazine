/* mock.js — MOCK-ONLY for the all-pages grid (F3). Not production.
   The real Grid.tsx maps magazine.pages → <img src={p.thumb}>. The page scans
   are the paywalled asset (edge authorizer 403s a guest), so this builds 64
   REPRESENTATIVE page tiles — light "paper" pages with the masthead band, REAL
   article photos on photo/feature pages, and faux text lines. Page 1 is the
   real cover. Reads like a real spread; exposes no gated scan. */

const TOTAL = 64;
const CURRENT = 11; // 0-based → page 12 highlighted (a plausible resume point)

// Real, already-public article photos cycled across the photo/feature pages.
const PHOTOS = ['img/ph1.jpg','img/ph2.jpg','img/ph3.jpg','img/ph4.jpg',
                'img/ph5.jpg','img/ph6.jpg','img/ph7.jpg','img/ph8.jpg'];
const photoFor = (n) => PHOTOS[(n * 3) % PHOTOS.length];

// A composed representative page tile. kind: 'text' | 'photo' | 'feature'.
function pageTile(n, kind) {
  const t = document.createElement('div');
  t.className = 'gthumb';
  const cols = '<div class="gt-cols"><div class="gt-col"></div><div class="gt-col"></div></div>';
  let body;
  if (kind === 'feature') {
    body = `<div class="gt-title"></div><img class="gt-photo" loading="lazy" alt="" src="${photoFor(n)}">${cols}`;
  } else if (kind === 'photo') {
    body = `<img class="gt-photo" loading="lazy" alt="" src="${photoFor(n + 1)}">${cols}`;
  } else {
    body = cols;
  }
  t.innerHTML = `<div class="gt-band" aria-hidden="true"></div><div class="gt-body">${body}</div>`;
  return t;
}

function coverTile() {
  const t = document.createElement('div');
  t.className = 'gthumb gthumb--cover';
  t.innerHTML = '<img class="gt-cover" loading="lazy" alt="" src="img/cover.jpg">';
  return t;
}

function buildGrid() {
  const body = document.getElementById('gridBody');
  const frag = document.createDocumentFragment();
  for (let i = 0; i < TOTAL; i++) {
    const n = i + 1;
    const cell = document.createElement('button');
    cell.className = 'grid-cell' + (i === CURRENT ? ' is-current' : '');
    cell.setAttribute('aria-label', 'ಪುಟ ' + n + (i === CURRENT ? ' — ನೀವು ಇಲ್ಲಿದ್ದೀರಿ' : ''));
    if (i === CURRENT) cell.setAttribute('aria-current', 'page');
    // Vary the layout so the grid reads like a real magazine, not identical tiles.
    const kind = n % 5 === 0 ? 'feature' : (i % 2 ? 'photo' : 'text');
    const thumb = i === 0 ? coverTile() : pageTile(n, kind);
    const num = document.createElement('span');
    num.textContent = n;
    cell.append(thumb, num);
    cell.onclick = () => { location.href = '../flipbook-reader/'; };
    frag.appendChild(cell);
  }
  body.appendChild(frag);
}

function setPub(pub) {
  document.querySelectorAll('.mockbar [data-pub]').forEach((b) => b.classList.toggle('on', b.dataset.pub === pub));
  document.documentElement.setAttribute('data-pub', pub);
  VSMy.sync(pub);
}

function setTheme(mode) {
  document.querySelectorAll('.mockbar [data-theme]').forEach((b) =>
    b.classList.toggle('on', b.dataset.theme === mode));
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

buildGrid();
