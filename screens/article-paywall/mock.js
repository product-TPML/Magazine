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
