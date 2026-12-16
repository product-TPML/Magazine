/* ============================================================================
   mobile-chrome.js — builds the shared phone top-bar + drawer (see
   mobile-chrome.css) and wires the hamburger, scrim, and light/dark toggle.
   MOCK-ONLY chrome, like mock.js. The production Shell renders this itself; the
   static mocks have no shared header, so one script injects it on every screen.

   Reads data-pub (brand + which sibling mock each nav item points at) and
   body[data-nav] (which item is active). Faithful to the live staging drawer.
   ============================================================================ */
(function () {
  'use strict';

  var BRAND = { su: 'ಸುಧಾ', my: 'ಮಯೂರ', sumy: 'ವಾರ್ತಾಸೇತು' };

  // Mock nav → sibling screen folders. ಪರಿವಿಡಿ (contents) maps to the edition TOC.
  var NAV = [
    { k: 'home',    t: 'ಮುಖಪುಟ',       h: '../home/' },
    { k: 'edition', t: 'ಈ ಸಂಚಿಕೆ',      h: '../edition/' },
    { k: 'authors', t: 'ಲೇಖಕರು',        h: '../authors/' },
    { k: 'toc',     t: 'ಪರಿವಿಡಿ',       h: '../edition/#contents' },
    { k: 'emag',    t: 'ಇ-ಮ್ಯಾಗಜಿನ್',   h: '../flipbook-reader/' },
    { k: 'search',  t: 'ಹುಡುಕಿ',        h: '../search/' },
    { k: 'tags',    t: 'ವಿಷಯಗಳು',       h: '../tags/' }
  ];

  var ICON = {
    menu:    '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg>',
    close:   '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    account: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6"/></svg>',
    sun:     '<span class="ico ico-sun"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8l1.8-1.8M18 6l1.8-1.8"/></svg></span>',
    moon:    '<span class="ico ico-moon"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8z"/></svg>'
  };

  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }

  function build() {
    if (document.querySelector('.mnav-top')) return; // guard against double-inject
    var pub = (document.documentElement.getAttribute('data-pub') || 'su');
    var brand = BRAND[pub] || BRAND.su;
    var active = document.body.getAttribute('data-nav') || '';

    var links = NAV.map(function (n) {
      return '<a class="mnav-link' + (n.k === active ? ' active' : '') + '" href="' + n.h + '"' +
             (n.k === active ? ' aria-current="page"' : '') + '>' + n.t + '</a>';
    }).join('');

    // Top bar: ☰ · brand · account
    var top = el(
      '<header class="mnav-top">' +
        '<button class="mnav-icon mnav-open-btn" type="button" aria-label="ಮೆನು" aria-expanded="false">' + ICON.menu + '</button>' +
        '<a class="mnav-brand" href="../home/" aria-label="' + brand + '">' + brand + '</a>' +
        '<a class="mnav-icon" href="../account/" aria-label="ನನ್ನ ಖಾತೆ">' + ICON.account + '</a>' +
      '</header>'
    );

    var scrim = el('<div class="mnav-scrim" tabindex="-1"></div>');

    var drawer = el(
      '<nav class="mnav" aria-label="ಮುಖ್ಯ ಮೆನು" aria-hidden="true">' +
        '<div class="mnav-head">' +
          '<span class="mnav-brand">' + brand + '</span>' +
          '<button class="mnav-icon mnav-close-btn" type="button" aria-label="ಮುಚ್ಚಿ">' + ICON.close + '</button>' +
        '</div>' +
        '<div class="mnav-list">' + links + '</div>' +
        '<div class="mnav-sep"></div>' +
        '<div class="mnav-foot">' +
          '<a class="mnav-link m-only-guest" href="../signin/">ಪ್ರವೇಶ</a>' +
          '<a class="mnav-link m-only-sub" href="../account/">ನನ್ನ ಖಾತೆ</a>' +
          '<button class="mnav-theme" type="button">' +
            '<span><span class="lbl-dark">ಕಪ್ಪು ಹಿನ್ನೆಲ</span><span class="lbl-light">ಬೆಳಕಿನ ಹಿನ್ನೆಲ</span></span>' +
            ICON.sun + ICON.moon +
          '</button>' +
        '</div>' +
      '</nav>'
    );

    document.body.insertBefore(scrim, document.body.firstChild);
    document.body.insertBefore(drawer, document.body.firstChild);
    document.body.insertBefore(top, document.body.firstChild);

    function open()  { document.body.classList.add('mnav-open'); drawer.setAttribute('aria-hidden', 'false'); top.querySelector('.mnav-open-btn').setAttribute('aria-expanded', 'true'); }
    function close() { document.body.classList.remove('mnav-open'); drawer.setAttribute('aria-hidden', 'true'); top.querySelector('.mnav-open-btn').setAttribute('aria-expanded', 'false'); }

    top.querySelector('.mnav-open-btn').addEventListener('click', open);
    drawer.querySelector('.mnav-close-btn').addEventListener('click', close);
    scrim.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

    // light/dark flip — mirrors mock.js setTheme and keeps the mockbar in sync.
    drawer.querySelector('.mnav-theme').addEventListener('click', function () {
      var root = document.documentElement;
      var forced = root.getAttribute('data-theme');
      var effectiveDark = forced ? forced === 'dark'
        : window.matchMedia('(prefers-color-scheme: dark)').matches;
      var next = effectiveDark ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      document.querySelectorAll('.mockbar [data-theme]').forEach(function (b) {
        b.classList.toggle('on', b.dataset.theme === next);
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
