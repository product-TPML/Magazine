/* ============================================================================
   reader-chrome.js — the Product Team reader's header + menu, injected on every
   screen (replaces the util strip, masthead, section nav and mobile-chrome.js).
   Mock-only plumbing, like mock.js: production renders this header itself.

   Configure per screen with attributes on <body>:
     data-header="page"   (default) logo · edition picker · Subscribe · account · menu
     data-header="story"  back · logo · save · Subscribe · account · menu. Back works like the
                          browser's back button (to wherever the reader came from); opened
                          directly, it goes home. The printed page has its own button in the story.
     data-views           page header: icon group to switch the page layout (single / double /
                          scroll), shown from 1024px. The screen's own script handles clicks
                          on [data-view-mode] and sets aria-pressed.
     data-edition="…"     edition picker label. Leave it off on pages with no edition
                          (home, account, search …) and the picker is not shown.
   Brand comes from data-pub on <html> (su | my | sumy). Subscribe hides for an
   active subscriber via reader-chrome.css (body[data-reader="sub"] or
   body[data-auth="sub"]).
   ============================================================================ */
(function () {
  'use strict';

  // Dark mode is remembered on the device (reader: state.theme). Applied here, as early as
  // this script runs, so every screen paints in the saved theme. Mockbar "System" clears it.
  var THEME_KEY = 'vs-theme';
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') document.documentElement.setAttribute('data-theme', savedTheme);
  } catch (e) {}

  // Font style, a reader setting in the menu (as dark mode): html[data-font] = new (default) or classic. It changes
  // the story only (new: Anek Kannada headline, Noto Sans Kannada text); everything else, cards included, stays Prajavani. Remembered on the device; ?font=new|classic
  // previews one. The fonts themselves are in tokens.css (end of file).
  var FONT_KEY = 'vs-font';
  function setFont(f, remember) {
    var font = f === 'classic' ? 'classic' : 'new';
    document.documentElement.setAttribute('data-font', font);
    if (font === 'new' && !document.getElementById('font-new')) {
      var l = document.createElement('link');
      l.id = 'font-new'; l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Anek+Kannada:wdth,wght@75..125,400..800&family=Noto+Sans+Kannada:wght@400..800&display=swap';
      document.head.appendChild(l);
    }
    if (remember) try { if (font === 'classic') localStorage.setItem(FONT_KEY, 'classic'); else localStorage.removeItem(FONT_KEY); } catch (e) {}
  }
  (function () {
    var q = new URLSearchParams(location.search).get('font'), saved = null;
    try { saved = localStorage.getItem(FONT_KEY); } catch (e) {}
    setFont(q === 'classic' || q === 'new' ? q : saved);
  })();

  var BRAND = { su: 'ಸುಧಾ', my: 'ಮಯೂರ', sumy: 'ವಾರ್ತಾಸೇತು' };
  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.getAttribute('src');
    return s ? s.replace(/reader-chrome\.js.*$/, '') : '../../';
  })();

  var I = {
    down:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 9 5 5 5-5"/></svg>',
    back:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7M8 12h12"/></svg>',
    save:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10a1 1 0 0 1 1 1V21l-6-4-6 4V4.5a1 1 0 0 1 1-1Z"/></svg>',
    user:  '<span class="ri-account" aria-hidden="true"></span>', /* the reader's account icon (mask in reader-chrome.css) */
    menu:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>',
    close: '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    home:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/></svg>',
    find:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    faq:   '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 16.8h.01"/></svg>',
    sun:   '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/></svg>',
    moon:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.6 6.6 0 0 0 10 10Z"/></svg>'
  };

  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }

  function isDark() {
    var forced = document.documentElement.getAttribute('data-theme');
    return forced ? forced === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  // Open panels (menu, editions, the magazine view's stories / pages): focus stays inside
  // (Tab wraps), the rest of the page is inert while one is open, and focus returns to the trigger on close
  // (reader: app.js panel keydown, panels.js renderPanel). Screens call rPanel.show(host, trigger) / rPanel.hide().
  var openPanel = null;
  var rPanel = window.rPanel = {
    show: function (host, trigger, focusEl) {
      if (openPanel) rPanel.hide();
      var inerted = [];
      Array.prototype.forEach.call(document.body.children, function (n) {
        if (n === host || n.tagName === 'SCRIPT' || n.classList.contains('mockbar') || n.classList.contains('rtoast') || n.classList.contains('roffline') || n.inert) return;
        n.inert = true; inerted.push(n);
      });
      host.hidden = false;
      if (trigger) trigger.setAttribute('aria-expanded', 'true');
      openPanel = { host: host, trigger: trigger, inerted: inerted };
      var first = focusEl || host.querySelector('.rmenu a[href], .rmenu button');
      if (first) { first.focus(); if (first.scrollIntoView) first.scrollIntoView({ block: 'nearest' }); }
    },
    hide: function () {
      if (!openPanel) return;
      var p = openPanel; openPanel = null;
      p.host.hidden = true;
      p.inerted.forEach(function (n) { n.inert = false; });
      if (p.trigger) { p.trigger.setAttribute('aria-expanded', 'false'); p.trigger.focus(); }
    },
    isOpen: function () { return !!openPanel; }
  };
  document.addEventListener('keydown', function (e) {
    if (!openPanel) return;
    if (e.key === 'Escape') { rPanel.hide(); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(openPanel.host.querySelectorAll('.rmenu a[href], .rmenu button, .rmenu input, .rmenu select, .rmenu [tabindex]:not([tabindex="-1"])'),
      function (n) { return !n.disabled && !n.hidden && n.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (!openPanel.host.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  function build() {
    if (document.querySelector('.rhead')) return;
    var pub = document.documentElement.getAttribute('data-pub') || 'su';
    var brand = BRAND[pub] || BRAND.su;
    var body = document.body;
    var story = body.getAttribute('data-header') === 'story';
    var edition = body.getAttribute('data-edition');

    var logo =
      '<a class="rhead-logo" href="' + ROOT + 'screens/home/" aria-label="' + brand + ' ಮುಖಪುಟ">' +
        '<img class="pub-su" src="' + ROOT + 'shared/img/sudha-mast-gold.svg" alt="ಸುಧಾ" />' +
        '<img class="pub-my" src="' + ROOT + 'shared/img/mayura-mast-white.svg" alt="ಮಯೂರ" />' +
        '<span class="pub-sumy">ವಾರ್ತಾಸೇತು</span>' +
      '</a>';
    var subscribe = '<a class="rhead-sub" href="' + ROOT + 'screens/subscribe-sumy/"><span><i class="nandi" aria-hidden="true"></i><b class="rhead-sub-txt">ಚಂದಾದಾರರಾಗಿ</b></span></a>';
    var account = '<a class="ricon rhead-account" href="' + ROOT + 'screens/account/" aria-label="ಸೈನ್ ಇನ್ / ನನ್ನ ಪ್ರೊಫೈಲ್">' + I.user + '</a>';
    var menuBtn = '<button class="ricon rhead-menu" type="button" aria-label="ಮೆನು ತೆರೆಯಿರಿ" aria-expanded="false" aria-controls="rmenu">' + I.menu + '</button>';

    var VIEWS = [
      ['single', 'ಒಂದು ಪುಟದ ನೋಟ', 'ಒಂದು ಪುಟ', '<rect x="6" y="3" width="12" height="18" rx="1.5"/><path d="M9 7h6M9 10h6"/>'],
      ['double', 'ಎರಡು ಪುಟಗಳ ಹರವಿನ ನೋಟ', 'ಎರಡು ಪುಟಗಳು', '<rect x="2.5" y="4" width="9" height="16" rx="1"/><rect x="12.5" y="4" width="9" height="16" rx="1"/><path d="M5 8h4M15 8h4"/>'],
      ['scroll', 'ನಿರಂತರ ಸ್ಕ್ರಾಲ್ ನೋಟ', 'ನಿರಂತರ ಸ್ಕ್ರಾಲ್', '<rect x="5" y="2.5" width="14" height="8" rx="1"/><rect x="5" y="13.5" width="14" height="8" rx="1"/><path d="M8 6h8M8 17h8"/>']
    ];
    var views = body.hasAttribute('data-views')
      ? '<div class="rhead-views" role="group" aria-label="ಪುಟದ ವಿನ್ಯಾಸ">' + VIEWS.map(function (v) {
          return '<button class="ricon rhead-view" type="button" data-view-mode="' + v[0] + '" aria-pressed="false" aria-label="' + v[1] + '" title="' + v[2] + '">' +
            '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true">' + v[3] + '</svg></button>';
        }).join('') + '</div>'
      : '';

    var row = story
      ? '<a class="ricon rhead-back" href="' + ROOT + 'screens/home/" aria-label="ಹಿಂದೆ" title="ಹಿಂದೆ">' + I.back + '</a>' +
        logo + '<span class="rhead-gap"></span>' +
        '<button class="ricon rhead-save" type="button" aria-pressed="false" aria-label="ಲೇಖನ ಉಳಿಸಿ">' + I.save + '</button>' +
        subscribe + account + menuBtn
      : logo +
        (edition ? '<button class="rhead-edition" type="button" data-open-editions aria-haspopup="dialog" aria-expanded="false" aria-label="ಸಂಚಿಕೆ ಆಯ್ಕೆಮಾಡಿ: ' + edition + '"><span>' + edition + '</span>' + I.down + '</button>' : '') +
        '<span class="rhead-gap"></span>' + views + subscribe + account + menuBtn;

    var head = el('<header class="rhead' + (story ? ' rhead--story' : '') + '"><div class="rhead-row">' + row + '</div></header>');

    var row2 = function (href, icon, strong, small) {
      return '<a class="rmenu-row" href="' + href + '"><span class="rmenu-ico">' + icon + '</span><span><strong>' + strong + '</strong><small>' + small + '</small></span></a>';
    };
    var tile = function (href, icon, label) {
      return '<a class="rmenu-tile" href="' + href + '"><span class="rmenu-tile-ico">' + icon + '</span><strong>' + label + '</strong></a>';
    };
    var menu = el(
      '<div class="rmenu-host" id="rmenu" hidden>' +
        '<div class="rmenu-scrim" data-close></div>' +
        '<div class="rmenu" role="dialog" aria-modal="true" aria-labelledby="rmenu-title">' +
          '<div class="rmenu-head"><h2 id="rmenu-title">ಮೆನು</h2>' +
            '<button class="ricon" type="button" data-close aria-label="ಮೆನು ಮುಚ್ಚಿ">' + I.close + '</button></div>' +
          '<div class="rmenu-body">' +
            '<div class="rmenu-top">' +
              tile('https://www.prajavani.net/', I.home, 'ಪ್ರಜಾವಾಣಿ ಮುಖ್ಯಪುಟಕ್ಕೆ') +
              tile(ROOT + 'screens/search/', I.find, 'ಹುಡುಕಿ') +
            '</div>' +
            '<div class="rmenu-sep"></div>' +
            row2(ROOT + 'screens/signin/', I.user, 'ಸೈನ್ ಇನ್', 'ನನ್ನ ಪ್ರೊಫೈಲ್') +
            row2(ROOT + 'screens/saved/', I.save, 'ಉಳಿಸಿದ ಲೇಖನಗಳು', 'ನೀವು ಬುಕ್‌ಮಾರ್ಕ್ ಮಾಡಿದ ಲೇಖನಗಳು') +
            row2(ROOT + 'screens/about/', I.faq, 'ಪ್ರಶ್ನೋತ್ತರಗಳು', 'ಬೆಂಬಲ ಮತ್ತು ಸಂಪರ್ಕ ಮಾಹಿತಿ') +
            '<button class="rmenu-row rmenu-theme" type="button" role="switch" aria-checked="false">' +
              '<span class="rmenu-ico rmenu-theme-ico">' + I.moon + '</span><span><strong>ಡಾರ್ಕ್ ಮೋಡ್</strong><small>ಗಾಢ ಬಣ್ಣಗಳನ್ನು ಬಳಸಿ</small></span>' +
              '<span class="rmenu-switch" aria-hidden="true"></span></button>' +
            // Font style: Classic (Prajavani house fonts) or New (Anek Kannada + Noto Sans Kannada).
            '<div class="rmenu-row rmenu-font" role="group" aria-labelledby="rmenu-font-h">' +
              '<span class="rmenu-ico rmenu-font-ico" aria-hidden="true">ಅ</span><span><strong id="rmenu-font-h">ಅಕ್ಷರ ಶೈಲಿ</strong><small>ಓದುವ ಅಕ್ಷರಗಳ ವಿನ್ಯಾಸ</small></span>' +
              '<span class="rmenu-seg">' +
                '<button type="button" data-font="classic" aria-pressed="false">ಕ್ಲಾಸಿಕ್</button>' +
                '<button type="button" data-font="new" aria-pressed="false">ಹೊಸ</button>' +
              '</span></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );

    body.insertBefore(menu, body.firstChild);
    body.insertBefore(head, body.firstChild);

    var openBtn = head.querySelector('.rhead-menu');
    var theme = menu.querySelector('.rmenu-theme');
    // Icon shows the current mode, as in the reader: moon while dark mode is on, sun while off.
    function syncTheme() {
      var dark = isDark();
      theme.setAttribute('aria-checked', String(dark));
      theme.querySelector('.rmenu-theme-ico').innerHTML = dark ? I.moon : I.sun;
      var forced = document.documentElement.getAttribute('data-theme');
      document.querySelectorAll('.mockbar [data-theme]').forEach(function (b) { b.classList.toggle('on', b.dataset.theme === (forced || 'system')); });
    }
    openBtn.addEventListener('click', function () { syncTheme(); rPanel.show(menu, openBtn, menu.querySelector('.rmenu-tile')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) rPanel.hide(); });
    var fontSeg = menu.querySelector('.rmenu-seg');
    function syncFont() {
      var cur = document.documentElement.getAttribute('data-font');
      fontSeg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.font === cur)); });
    }
    syncFont();
    fontSeg.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; setFont(b.dataset.font, true); syncFont(); });
    theme.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
      syncTheme();
    });
    // Mockbar theme buttons: remember light / dark; System forgets it. (The screens' own setTheme sets the attribute.)
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.mockbar [data-theme]');
      if (!b) return;
      try { if (b.dataset.theme === 'system') localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, b.dataset.theme); } catch (er) {}
      setTimeout(syncTheme);
    });
    syncTheme();

    // Home links (logo, back fallback) keep the brand: a Mayura page leads to Mayura home. Follows the Mockbar brand switch.
    function syncHome() {
      var p = document.documentElement.getAttribute('data-pub') || 'su';
      var href = ROOT + 'screens/home/' + (p === 'my' ? '?pub=my' : '');
      document.querySelectorAll('.rhead-logo, .rhead-back').forEach(function (a) { a.href = href; });
      var logoLink = document.querySelector('.rhead-logo');
      if (logoLink) logoLink.setAttribute('aria-label', (BRAND[p] || BRAND.su) + ' ಮುಖಪುಟ');
    }
    new MutationObserver(syncHome).observe(document.documentElement, { attributes: true, attributeFilter: ['data-pub'] });
    syncHome();

    // Story header back: the browser's back when the reader came from a page of this site; opened
    // directly (shared link, new tab), the link's own target, home.
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.rhead-back');
      if (!b || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var ref = document.referrer, fromSite = false;
      try { fromSite = !!ref && new URL(ref).origin === location.origin; } catch (er) {}
      if (fromSite && history.length > 1) { e.preventDefault(); history.back(); }
    });

    // Editions panel (as in the reader): every edition of the current brand from
    // VSEdition.catalog(), 2 columns (4 from 768px). Opens from the header picker and from
    // any [data-open-editions] button (home "ಎಲ್ಲಾ"). Rebuilt on each open, so it follows the Mockbar brand switch.
    var V = window.VSEdition;
    var edBtn = head.querySelector('.rhead-edition');
    if (V) {
      var eds = document.createElement('div');
      eds.className = 'rmenu-host'; eds.id = 'reditions'; eds.hidden = true;
      eds.innerHTML =
        '<div class="rmenu-scrim" data-close></div>' +
        '<div class="rmenu rmenu--wide" role="dialog" aria-modal="true" aria-labelledby="reditions-title">' +
          '<div class="rmenu-head"><h2 id="reditions-title">ಸಂಚಿಕೆಗಳು</h2>' +
            '<button class="ricon" type="button" data-close aria-label="ಮುಚ್ಚಿ">' + I.close + '</button></div>' +
          '<div class="rmenu-body"><p class="red-note">ಸಂಚಿಕೆ ಆಯ್ಕೆಮಾಡಿ.</p><div class="red-grid"></div></div>' +
        '</div>';
      body.insertBefore(eds, menu.nextSibling);
      var curPub = function () { return document.documentElement.getAttribute('data-pub') || 'su'; };
      // Short date label under 480px (reader: js/chrome.js).
      var syncEd = function () {
        if (!edBtn) return;
        var key = V.editionFor(curPub()), lbl = V.dateLabel(key);
        edBtn.querySelector('span').textContent = innerWidth < 480 ? V.shortLabel(key) : lbl;
        edBtn.setAttribute('aria-label', 'ಸಂಚಿಕೆ ಆಯ್ಕೆಮಾಡಿ: ' + lbl);
      };
      var fillEds = function () {
        var cur = V.editionFor(curPub()), onEdition = body.hasAttribute('data-edition');
        eds.querySelector('.red-grid').innerHTML = V.catalog(curPub()).map(function (c) {
          var isCur = c.key === cur;
          // Past editions open at the start: "continue from page N" is only for the current edition (home hero).
          var info = isCur && onEdition ? 'ಪ್ರಸ್ತುತ ಸಂಚಿಕೆ' : 'ತೆರೆಯಿರಿ';
          var href = ROOT + 'screens/flipbook-reader/?ed=' + c.open;
          return '<a class="red-card' + (isCur ? ' is-current' : '') + '" href="' + href + '"' + (isCur ? ' aria-current="true"' : '') + '>' +
            '<span class="red-cover"><img loading="lazy" src="' + c.cover + '" alt=""></span>' +
            '<strong>' + c.label + '</strong><small>' + info + '</small></a>';
        }).join('');
      };
      var edOpen = function (trigger) { fillEds(); rPanel.show(eds, trigger || edBtn, eds.querySelector('.red-card')); };
      document.addEventListener('click', function (e) {
        var t = e.target.closest('[data-open-editions]');
        if (t) { e.preventDefault(); edOpen(t); }
      });
      eds.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) rPanel.hide(); });
      new MutationObserver(syncEd).observe(document.documentElement, { attributes: true, attributeFilter: ['data-pub'] });
      addEventListener('resize', syncEd);
      syncEd();
    }

    var save = head.querySelector('.rhead-save');
    if (save) save.addEventListener('click', function () {
      var on = save.getAttribute('aria-pressed') !== 'true';
      save.setAttribute('aria-pressed', String(on));
      save.setAttribute('aria-label', on ? 'ಉಳಿಸಿದ ಲೇಖನ ತೆಗೆದುಹಾಕಿ' : 'ಲೇಖನ ಉಳಿಸಿ');
    });
  }

  // MOCK-ONLY: ?plans=2 opens a screen with two plan cards (same as the Mockbar's
  // Plans switch), so a review link can point straight at that state.
  function applyQuery() {
    var plans = new URLSearchParams(location.search).get('plans');
    if (!plans) return;
    document.body.setAttribute('data-plans', plans);
    document.querySelectorAll('.mockbar [data-plans]').forEach(function (b) { b.classList.toggle('on', b.dataset.plans === plans); });
  }
  // MOCK-ONLY: the Mockbar can be dragged by its title and remembers where it was
  // left (all screens share the spot). Double-click the title to send it back.
  function dragMockbar() {
    var bar = document.querySelector('.mockbar'), handle = bar && bar.querySelector('strong');
    if (!handle) return;
    var KEY = 'mockbar-pos';
    handle.style.cursor = 'move'; handle.style.touchAction = 'none'; handle.title = 'Drag to move · double-click to reset';
    function place(x, y) {
      var r = bar.getBoundingClientRect();
      x = Math.max(4, Math.min(x, innerWidth - r.width - 4));
      y = Math.max(4, Math.min(y, innerHeight - r.height - 4));
      bar.style.left = x + 'px'; bar.style.top = y + 'px'; bar.style.right = 'auto'; bar.style.bottom = 'auto';
      return { x: x, y: y };
    }
    try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved) place(saved.x, saved.y); } catch (e) {}
    var start = null;
    handle.addEventListener('pointerdown', function (e) {
      var r = bar.getBoundingClientRect();
      start = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, moved: false };
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', function (e) {
      if (!start) return;
      var dx = e.clientX - start.px, dy = e.clientY - start.py;
      if (!start.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      start.moved = true;
      start.pos = place(start.x + dx, start.y + dy);
    });
    handle.addEventListener('pointerup', function () {
      if (start && start.moved && start.pos) localStorage.setItem(KEY, JSON.stringify(start.pos));
      start = null;
    });
    handle.addEventListener('dblclick', function () {
      localStorage.removeItem(KEY);
      bar.style.left = bar.style.top = bar.style.right = bar.style.bottom = '';
    });
    addEventListener('resize', function () {
      if (bar.style.left) place(parseFloat(bar.style.left), parseFloat(bar.style.top));
    });
  }

  // MOCK-ONLY: the Mockbar's sign-in state carries across screens for the visit (sessionStorage
  // vs-mock-reader, the key the story page and its ?r= already use; ?r= works on any screen). Screens
  // name their options differently and offer different subsets, so each shows its nearest one.
  // Stored values are the story page's: guest (signed out) · reg-left · reg-spent · sub · lapsed.
  var READER_KEY = 'vs-mock-reader';
  var READER_VALS = ['guest', 'reg-left', 'reg-spent', 'sub', 'lapsed'];
  function readerOptions(saved, attr) {
    var out = saved === 'guest', sub = saved === 'sub', lapsed = saved === 'lapsed';
    if (attr === 'reader') return out ? ['guest'] : sub ? ['sub'] : lapsed ? ['lapsed', 'guest'] : ['reg', 'guest'];
    if (attr === 'auth') return out ? ['anon'] : sub ? ['sub'] : ['guest', 'sub'];
    return out ? ['guest'] : ['signed'];  // account (checkout)
  }
  function readerFromScreen(attr, v) {
    if (attr === 'reader') return v === 'reg' ? 'reg-left' : v;
    if (attr === 'auth') return v === 'anon' ? 'guest' : v === 'guest' ? 'reg-left' : 'sub';
    return v === 'guest' ? 'guest' : 'reg-left';
  }
  function readerState() {
    var q = new URLSearchParams(location.search).get('r');
    try {
      if (READER_VALS.indexOf(q) > -1) sessionStorage.setItem(READER_KEY, q);
      return sessionStorage.getItem(READER_KEY);
    } catch (e) { return null; }
  }
  function syncReader() {
    var attr = ['reader', 'auth', 'account'].filter(function (a) { return document.querySelector('.mockbar [data-' + a + ']'); })[0];
    if (!attr) return;  // the story page (data-r) handles its own
    var saved = readerState();
    if (saved) {
      var btn = readerOptions(saved, attr).map(function (v) { return document.querySelector('.mockbar [data-' + attr + '="' + v + '"]'); }).filter(Boolean)[0];
      if (btn && !btn.classList.contains('on')) btn.click();
    }
    // A pick here is remembered, unless it is just this screen's nearest form of what is already saved
    // (a Registered reader shown as Guest on a two-option screen stays Registered).
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.mockbar [data-' + attr + ']');
      if (!b) return;
      var cur = readerState(), v = b.dataset[attr];
      if (cur && readerOptions(cur, attr).filter(function (o) { return document.querySelector('.mockbar [data-' + attr + '="' + o + '"]'); })[0] === v) return;
      try { sessionStorage.setItem(READER_KEY, readerFromScreen(attr, v)); sessionStorage.removeItem('vs-meter-closed'); } catch (er) {}
    });
  }

  // Offline banner (as in the reader): shown while the browser reports no
  // connection. MOCK-ONLY: the Mockbar "Offline" switch or ?offline=1 previews it.
  function offlineBanner() {
    var el = document.createElement('div');
    el.className = 'roffline'; el.setAttribute('role', 'status'); el.hidden = true;
    el.textContent = 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ';
    document.body.appendChild(el);
    // The Mockbar switch is remembered for the visit (sessionStorage vs-mock-offline), so it carries across screens.
    var forced = new URLSearchParams(location.search).get('offline') === '1';
    try { forced = forced || sessionStorage.getItem('vs-mock-offline') === '1'; } catch (e) {}
    function sync() { el.hidden = !(forced || !navigator.onLine); }
    addEventListener('online', sync); addEventListener('offline', sync); sync();
    var bar = document.querySelector('.mockbar');
    if (!bar || !document.querySelector('.rhead')) return;
    var g = document.createElement('span'); g.className = 'mockbar-group';
    g.innerHTML = '<span class="lbl">Offline</span><button type="button" data-off="0">Off</button><button type="button" data-off="1">On</button>';
    var before = bar.querySelector(':scope > a'); bar.insertBefore(g, before || null);
    function mark() { g.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', (b.dataset.off === '1') === forced); }); }
    g.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; forced = b.dataset.off === '1'; try { if (forced) sessionStorage.setItem('vs-mock-offline', '1'); else sessionStorage.removeItem('vs-mock-offline'); } catch (er) {} sync(); mark(); });
    mark();
  }

  // Favicon follows the brand (as in the reader): Mayura icon on Mayura pages,
  // Sudha otherwise (including the house brand). Follows the Mockbar brand switch.
  function favicon() {
    var link = document.getElementById('favicon');
    if (!link) return;
    function sync() {
      var my = document.documentElement.getAttribute('data-pub') === 'my';
      link.href = ROOT + 'shared/img/favicon-' + (my ? 'mayura' : 'sudha') + '.svg';
    }
    new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-pub'] });
    sync();
  }

  // Short status message (.rtoast), announced to screen readers. Screens call window.rToast(text).
  var toastTimer = 0;
  window.rToast = function (text) {
    var t = document.querySelector('.rtoast');
    if (!t) { t = el('<p class="rtoast" role="status" aria-live="polite"></p>'); document.body.appendChild(t); }
    t.textContent = text;
    requestAnimationFrame(function () { t.classList.add('is-on'); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2600);
  };

  function init() { build(); applyQuery(); dragMockbar(); offlineBanner(); favicon(); syncReader(); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
