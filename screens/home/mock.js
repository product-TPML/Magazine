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
