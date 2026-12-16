/* ============================================================================
   reader-chrome.js — the Product Team reader's header + menu, injected on every
   screen (replaces the util strip, masthead, section nav and mobile-chrome.js).
   Mock-only plumbing, like mock.js: production renders this header itself.

   Configure per screen with attributes on <body>:
     data-header="page"   (default) logo · edition picker · Subscribe · account · menu
     data-header="story"  back to page · logo · save · Subscribe · account · menu
     data-views           page header: icon group to switch the page layout (single / double /
                          scroll), shown from 1024px. The screen's own script handles clicks
                          on [data-view-mode] and sets aria-pressed.
     data-edition="…"     edition picker label. Leave it off on pages with no edition
                          (home, account, search …) and the picker is not shown.
     data-back-page="N"   story header: "back to page N" (default 18)
   Brand comes from data-pub on <html> (su | my | sumy). Subscribe hides for an
   active subscriber via reader-chrome.css (body[data-reader="sub"] or
   body[data-auth="sub"]).
   ============================================================================ */
(function () {
  'use strict';

  var BRAND = { su: 'ಸುಧಾ', my: 'ಮಯೂರ', sumy: 'ವಾರ್ತಾಸೇತು' };
  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.getAttribute('src');
    return s ? s.replace(/reader-chrome\.js.*$/, '') : '../../';
  })();

  var I = {
    down:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 9 5 5 5-5"/></svg>',
    back:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7M8 12h12"/></svg>',
    save:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10a1 1 0 0 1 1 1V21l-6-4-6 4V4.5a1 1 0 0 1 1-1Z"/></svg>',
    user:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-3.3 3.6-6 8-6s8 2.7 8 6"/></svg>',
    menu:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>',
    close: '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    home:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5"/></svg>',
    find:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    faq:   '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 16.8h.01"/></svg>',
    moon:  '<svg class="ri" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.6 6.6 0 0 0 10 10Z"/></svg>'
  };

  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }

  function isDark() {
    var forced = document.documentElement.getAttribute('data-theme');
    return forced ? forced === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function build() {
    if (document.querySelector('.rhead')) return;
    var pub = document.documentElement.getAttribute('data-pub') || 'su';
    var brand = BRAND[pub] || BRAND.su;
    var body = document.body;
    var story = body.getAttribute('data-header') === 'story';
    var edition = body.getAttribute('data-edition');
    var backPage = body.getAttribute('data-back-page') || '18';

    var logo =
      '<a class="rhead-logo" href="' + ROOT + 'screens/home/" aria-label="' + brand + ' ಮುಖಪುಟ">' +
        '<img class="pub-su" src="' + ROOT + 'shared/img/sudha-mast-gold.svg" alt="ಸುಧಾ" />' +
        '<img class="pub-my" src="' + ROOT + 'shared/img/mayura-mast-white.svg" alt="ಮಯೂರ" />' +
        '<span class="pub-sumy">ವಾರ್ತಾಸೇತು</span>' +
      '</a>';
    var subscribe = '<a class="rhead-sub" href="' + ROOT + 'screens/subscribe-sumy/"><span><i class="nandi" aria-hidden="true"></i><b class="rhead-sub-txt">ಚಂದಾದಾರರಾಗಿ</b></span></a>';
    var account = '<a class="ricon" href="' + ROOT + 'screens/account/" aria-label="ಸೈನ್ ಇನ್ / ನನ್ನ ಪ್ರೊಫೈಲ್">' + I.user + '</a>';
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
      ? '<a class="ricon" href="' + ROOT + 'screens/flipbook-reader/" aria-label="ಪುಟ ' + backPage + 'ಕ್ಕೆ ಹಿಂತಿರುಗಿ" title="ಪುಟ ' + backPage + 'ಕ್ಕೆ ಹಿಂತಿರುಗಿ">' + I.back + '</a>' +
        logo + '<span class="rhead-gap"></span>' +
        '<button class="ricon rhead-save" type="button" aria-pressed="false" aria-label="ಲೇಖನ ಉಳಿಸಿ">' + I.save + '</button>' +
        subscribe + account + menuBtn
      : logo +
        (edition ? '<a class="rhead-edition" href="' + ROOT + 'screens/library/" aria-label="ಸಂಚಿಕೆ ಆಯ್ಕೆಮಾಡಿ: ' + edition + '"><span>' + edition + '</span>' + I.down + '</a>' : '') +
        '<span class="rhead-gap"></span>' + views + subscribe + account + menuBtn;

    var head = el('<header class="rhead' + (story ? ' rhead--story' : '') + '"><div class="rhead-row">' + row + '</div></header>');

    var row2 = function (href, icon, strong, small) {
      return '<a class="rmenu-row" href="' + href + '"><span class="rmenu-ico">' + icon + '</span><span><strong>' + strong + '</strong><small>' + small + '</small></span></a>';
    };
    var menu = el(
      '<div class="rmenu-host" id="rmenu" hidden>' +
        '<div class="rmenu-scrim" data-close></div>' +
        '<div class="rmenu" role="dialog" aria-modal="true" aria-labelledby="rmenu-title">' +
          '<div class="rmenu-head"><h2 id="rmenu-title">ಮೆನು</h2>' +
            '<button class="ricon" type="button" data-close aria-label="ಮೆನು ಮುಚ್ಚಿ">' + I.close + '</button></div>' +
          '<div class="rmenu-body">' +
            row2('https://www.prajavani.net/', I.home, 'ಪ್ರಜಾವಾಣಿ ಮುಖ್ಯಪುಟಕ್ಕೆ', 'ಪ್ರಜಾವಾಣಿ ಮುಖ್ಯಪುಟ') +
            row2(ROOT + 'screens/search/', I.find, 'ಹುಡುಕಿ', 'ಈ ಸಂಚಿಕೆಯಲ್ಲಿ ಹುಡುಕಿ') +
            '<div class="rmenu-sep"></div>' +
            row2(ROOT + 'screens/signin/', I.user, 'ಸೈನ್ ಇನ್', 'ನನ್ನ ಪ್ರೊಫೈಲ್') +
            row2(ROOT + 'screens/account/', I.save, 'ಉಳಿಸಿದ ಲೇಖನಗಳು', 'ನೀವು ಬುಕ್‌ಮಾರ್ಕ್ ಮಾಡಿದ ಲೇಖನಗಳು') +
            row2(ROOT + 'screens/about/', I.faq, 'ಪ್ರಶ್ನೋತ್ತರಗಳು', 'ಬೆಂಬಲ ಮತ್ತು ಸಂಪರ್ಕ ಮಾಹಿತಿ') +
            '<button class="rmenu-row rmenu-theme" type="button" role="switch" aria-checked="false">' +
              '<span class="rmenu-ico">' + I.moon + '</span><span><strong>ಡಾರ್ಕ್ ಮೋಡ್</strong><small>ಗಾಢ ಬಣ್ಣಗಳನ್ನು ಬಳಸಿ</small></span>' +
              '<span class="rmenu-switch" aria-hidden="true"></span></button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );

    body.insertBefore(menu, body.firstChild);
    body.insertBefore(head, body.firstChild);

    var openBtn = head.querySelector('.rhead-menu');
    var theme = menu.querySelector('.rmenu-theme');
    function syncTheme() { theme.setAttribute('aria-checked', String(isDark())); }
    function open() { syncTheme(); menu.hidden = false; openBtn.setAttribute('aria-expanded', 'true'); menu.querySelector('.rmenu-row').focus(); }
    function close() { if (menu.hidden) return; menu.hidden = true; openBtn.setAttribute('aria-expanded', 'false'); openBtn.focus(); }
    openBtn.addEventListener('click', open);
    menu.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    theme.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      document.querySelectorAll('.mockbar [data-theme]').forEach(function (b) { b.classList.toggle('on', b.dataset.theme === next); });
      syncTheme();
    });

    // Edition picker → panel of edition covers (as in the reader). Editions
    // already opened say where the reader left off. Mock data below.
    var edBtn = head.querySelector('.rhead-edition');
    if (edBtn) {
      var IMG = ROOT + 'screens/home/img/';
      // With edition data on the page (VSEdition), the current card is the brand's real
      // edition: its cover and date. The other cards stay placeholders.
      var V = window.VSEdition;
      var EDS = [
        ['cover.jpg', 'ಡಿಸೆಂಬರ್ 17', 'ಈಗ ಓದುತ್ತಿರುವ ಸಂಚಿಕೆ', true],
        ['back1.jpg', 'ಡಿಸೆಂಬರ್ 10', 'ಪುಟ 12ರಿಂದ ಮುಂದುವರಿಸಿ'],
        ['back2.jpg', 'ಡಿಸೆಂಬರ್ 3', 'ತೆರೆಯಿರಿ'],
        ['back3.jpg', 'ನವೆಂಬರ್ 26', 'ಪುಟ 40ರಿಂದ ಮುಂದುವರಿಸಿ'],
        ['back4.jpg', 'ನವೆಂಬರ್ 19', 'ತೆರೆಯಿರಿ'],
        ['back5.jpg', 'ನವೆಂಬರ್ 12', 'ತೆರೆಯಿರಿ']
      ];
      var eds = document.createElement('div');
      eds.className = 'rmenu-host'; eds.id = 'reditions'; eds.hidden = true;
      eds.innerHTML =
        '<div class="rmenu-scrim" data-close></div>' +
        '<div class="rmenu" role="dialog" aria-modal="true" aria-labelledby="reditions-title">' +
          '<div class="rmenu-head"><h2 id="reditions-title">ಸಂಚಿಕೆಗಳು</h2>' +
            '<button class="ricon" type="button" data-close aria-label="ಮುಚ್ಚಿ">' + I.close + '</button></div>' +
          '<div class="rmenu-body"><p class="red-note">ಓದಲು ಸಂಚಿಕೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ</p><div class="red-grid">' +
            EDS.map(function (e) {
              return '<a class="red-card' + (e[3] ? ' is-current' : '') + '" href="' + ROOT + 'screens/flipbook-reader/"' + (e[3] ? ' aria-current="true"' : '') + '>' +
                '<span class="red-cover"><img loading="lazy" src="' + (e[3] && V ? V.coverUrl(V.editionFor(pub)) : IMG + e[0]) + '" alt=""></span>' +
                '<strong>' + (e[3] && V ? V.dateLabel(V.editionFor(pub)) : e[1]) + '</strong><small>' + e[2] + '</small></a>';
            }).join('') +
          '</div><a class="red-all" href="' + ROOT + 'screens/library/">ಎಲ್ಲಾ ಸಂಚಿಕೆಗಳು →</a></div>' +
        '</div>';
      body.insertBefore(eds, menu.nextSibling);
      // Real edition: follow the Mockbar brand switch (cover, date, header label, link).
      if (V) {
        var syncEd = function () {
          var p = document.documentElement.getAttribute('data-pub') || 'su', key = V.editionFor(p), lbl = V.dateLabel(key);
          var card = eds.querySelector('.red-card.is-current');
          card.querySelector('img').src = V.coverUrl(key);
          card.querySelector('strong').textContent = lbl;
          card.href = ROOT + 'screens/flipbook-reader/?ed=' + key;
          edBtn.querySelector('span').textContent = lbl;
          edBtn.setAttribute('aria-label', 'ಸಂಚಿಕೆ ಆಯ್ಕೆಮಾಡಿ: ' + lbl);
        };
        new MutationObserver(syncEd).observe(document.documentElement, { attributes: true, attributeFilter: ['data-pub'] });
        syncEd();
      }
      edBtn.setAttribute('aria-haspopup', 'dialog');
      var edOpen = function (e) { e.preventDefault(); eds.hidden = false; edBtn.setAttribute('aria-expanded', 'true'); eds.querySelector('.red-card').focus(); };
      var edClose = function () { if (eds.hidden) return; eds.hidden = true; edBtn.setAttribute('aria-expanded', 'false'); edBtn.focus(); };
      edBtn.addEventListener('click', edOpen);
      eds.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) edClose(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') edClose(); });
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

  // Offline banner (as in the reader): shown while the browser reports no
  // connection. MOCK-ONLY: the Mockbar "Offline" switch or ?offline=1 previews it.
  function offlineBanner() {
    var el = document.createElement('div');
    el.className = 'roffline'; el.setAttribute('role', 'status'); el.hidden = true;
    el.textContent = 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ';
    document.body.appendChild(el);
    var forced = new URLSearchParams(location.search).get('offline') === '1';
    function sync() { el.hidden = !(forced || !navigator.onLine); }
    addEventListener('online', sync); addEventListener('offline', sync); sync();
    var bar = document.querySelector('.mockbar');
    if (!bar || !document.querySelector('.rhead')) return;
    var g = document.createElement('span'); g.className = 'mockbar-group';
    g.innerHTML = '<span class="lbl">Offline</span><button type="button" data-off="0">Off</button><button type="button" data-off="1">On</button>';
    var before = bar.querySelector(':scope > a'); bar.insertBefore(g, before || null);
    function mark() { g.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', (b.dataset.off === '1') === forced); }); }
    g.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; forced = b.dataset.off === '1'; sync(); mark(); });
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

  function init() { build(); applyQuery(); dragMockbar(); offlineBanner(); favicon(); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
