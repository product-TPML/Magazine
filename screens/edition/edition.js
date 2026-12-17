/* edition.js — the contents page (ವಿಷಯಸೂಚಿ): THE table of contents of an issue, for Sudha and Mayura, built from the
   REAL edition data (shared/edition-data.js). Mock-only plumbing: production renders it from the reader's data layer.
   The issue comes from ?ed=<SU|MY-yyyy-mm-dd>; without it, the brand's default issue (?pub=my → Mayura).
   Two views of the same list, chosen with tabs and remembered on the device (localStorage mv-contents-tab):
   page order (reading order, one flat list) and by section (print order, ಇತರೆ last). */
(function () {
  'use strict';

  var V = window.VSEdition, html = document.documentElement, body = document.body;
  var TAB_KEY = 'mv-contents-tab', TABS = ['order', 'section'], OTHER = 'ಇತರೆ';
  var ARROW = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
  var ed = null, token = 0, photoOf = {};

  function $(s) { return document.querySelector(s); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function param(n) { try { return new URLSearchParams(location.search).get(n); } catch (e) { return null; } }
  function savedTab() { try { return localStorage.getItem(TAB_KEY); } catch (e) { return null; } }

  // Brand: ?ed=KEY wins, then ?pub=su|my.
  function pubFromUrl() {
    var e = param('ed'), p = param('pub');
    if (e && /^(SU|MY)-/.test(e)) return V.pubOf(e);
    return p === 'my' ? 'my' : 'su';
  }
  function slug(key) { return '/' + (V.pubOf(key) === 'my' ? 'mayura' : 'sudha') + '/' + key.slice(3) + '/'; }
  function artUrl(id) { return '../article-paywall/?ed=' + ed.key + '&id=' + id; }
  function readUrl() { return '../flipbook-reader/?ed=' + ed.key; }

  // Sections in print order (ed.sectionOrder, else first appearance), ಇತರೆ (no section) last.
  function groups() {
    var names = [], by = {};
    ed.order.forEach(function (id) {
      var a = ed.articles[id], n = a.section || OTHER;
      if (!by[n]) { by[n] = []; names.push(n); }
      by[n].push(a);
    });
    var rank = function (g) { return g === OTHER ? 1e6 : ed.sectionOrder && ed.sectionOrder.indexOf(g) >= 0 ? ed.sectionOrder.indexOf(g) : 1e3 + names.indexOf(g); };
    return names.sort(function (x, y) { return rank(x) - rank(y); }).map(function (n) { return [n, by[n]]; });
  }

  // A row: the brand tile first, swapped for the story's first photo once it loads (fillThumbs).
  function row(a) {
    return '<a class="rrow" data-id="' + a.id + '" href="' + artUrl(a.id) + '"><span class="rrow-ph rrow-fb"><span class="nandi" aria-hidden="true"></span></span>' +
      '<span class="rrow-copy"><strong>' + esc(a.title || 'ಲೇಖನ') + '</strong>' + (a.byline ? '<small>' + esc(a.byline) + '</small>' : '') + '</span>' +
      '<span class="rrow-meta">ಪುಟ ' + a.page + '</span></a>';
  }
  function fillThumbs(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.rrow[data-id]'), function (r) {
      var key = ed.key, id = r.dataset.id;
      (photoOf[key + ':' + id] = photoOf[key + ':' + id] || V.article(key, id).then(function (a) { return (a.photos[0] || {}).src || null; }, function () { return null; })).then(function (src) {
        var slot = r.querySelector('.rrow-fb');
        if (!src || !slot || !ed || ed.key !== key) return;
        slot.className = 'rrow-ph';
        slot.style.backgroundImage = "url('" + src + "')";
        slot.innerHTML = '<img class="rrow-thumb" src="' + src + '" alt="" loading="lazy">';
      });
    });
  }

  function listHtml(tab) {
    if (tab === 'order') return '<div class="rlist rcards">' + ed.order.map(function (id) { return row(ed.articles[id]); }).join('') + '</div>';
    return groups().map(function (g) { return '<h2 class="rlist-h">' + esc(g[0]) + '</h2><div class="rlist rcards">' + g[1].map(row).join('') + '</div>'; }).join('');
  }
  function setTab(tab, focus) {
    if (TABS.indexOf(tab) < 0) tab = 'order';
    Array.prototype.forEach.call(document.querySelectorAll('.ed-tab'), function (b) {
      var on = b.dataset.tab === tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      if (on) { $('#ed-list').setAttribute('aria-labelledby', b.id); if (focus) b.focus(); }
    });
    if (ed) { $('#ed-list').innerHTML = listHtml(tab); fillThumbs($('#ed-list')); }
    try { localStorage.setItem(TAB_KEY, tab); } catch (e) {}
  }
  $('.ed-tabs').addEventListener('click', function (e) { var b = e.target.closest('.ed-tab'); if (b) setTab(b.dataset.tab); });
  $('.ed-tabs').addEventListener('keydown', function (e) {
    var i = TABS.indexOf(document.activeElement.dataset.tab);
    if (i < 0) return;
    var n = TABS.length, next = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault(); setTab(TABS[next], true);
  });

  function render(data) {
    ed = data;
    var label = ed.dateLabel, nsec = groups().filter(function (g) { return g[0] !== OTHER; }).length;
    var first = ed.order.filter(function (id) { return ed.articles[id].page > ed.indexPage && ed.articles[id].title; })[0] || ed.order[0];
    var cont = ed.articles[first];
    $('#ed-head').innerHTML = '<header class="ed-hd"><a class="ed-cover" href="' + readUrl() + '" aria-label="' + label + ' ಸಂಚಿಕೆ — ಇ-ಮ್ಯಾಗಜಿನ್ ಓದಿ"><img src="' + esc(ed.cover) + '" alt="' + label + ' ಸಂಚಿಕೆಯ ಮುಖಪುಟ"></a>' +
      '<div class="ed-copy"><h1 class="ed-date">' + label + '</h1><p class="ed-sub">' + ed.order.length + ' ಲೇಖನಗಳು · ' + nsec + ' ವಿಭಾಗಗಳು · ' + ed.pages.length + ' ಪುಟ</p>' +
      '<p class="ed-sub">1 ಓದಿದ್ದೀರಿ</p>' +
      '<a class="ed-read-btn" href="' + readUrl() + '">ಇ-ಮ್ಯಾಗಜಿನ್ ಓದಿ ' + ARROW + '</a>' +
      '<span class="ed-have r-sub">ನೀವು ಚಂದಾದಾರರು</span></div></header>';
    $('#ed-cont').innerHTML = cont ? '<a class="rrow ed-cont" href="' + artUrl(cont.id) + '"><span class="rrow-copy"><small>ಓದುವುದನ್ನು ಮುಂದುವರಿಸಿ</small><strong>' + esc(cont.title || 'ಲೇಖನ') + '</strong></span><span class="rrow-meta">42%</span></a>' : '';
    setTab(TABS.indexOf(savedTab()) >= 0 ? savedTab() : 'order');
  }

  // Show the issue of a brand: the header label, the titles and the Mockbar follow, then the data renders.
  function show(pub) {
    var key = V.editionFor(pub), t = ++token;
    ed = null;
    body.dataset.edition = V.dateLabel(key);
    html.dataset.pub = pub;
    document.title = (pub === 'my' ? 'Mayura' : 'Sudha') + ' issue contents — ' + slug(key);
    $('.mockbar strong').textContent = 'Contents · ' + slug(key);
    $('#ed-head').innerHTML = $('#ed-cont').innerHTML = $('#ed-list').innerHTML = '';
    V.load(key).then(function (data) { if (t === token) render(data); }).catch(function (e) {
      if (t !== token) return;
      if (window.console) console.error('Contents ' + key + ':', e);
      $('#ed-head').innerHTML = '<p class="ed-sub">ಸಂಚಿಕೆ ಲೋಡ್ ಆಗಲಿಲ್ಲ.</p>';
    });
  }

  // Mockbar Brand switch: the other brand's issue; the address follows.
  window.setPub = function (pub) {
    Array.prototype.forEach.call(document.querySelectorAll('.mockbar [data-pub]'), function (b) { b.classList.toggle('on', b.dataset.pub === pub); });
    show(pub);
    if (window.VSMy) VSMy.sync(pub);
    try { history.replaceState(null, '', location.pathname + '?ed=' + V.editionFor(pub)); } catch (e) {}
  };

  var pub0 = pubFromUrl();
  Array.prototype.forEach.call(document.querySelectorAll('.mockbar [data-pub]'), function (b) { b.classList.toggle('on', b.dataset.pub === pub0); });
  show(pub0);
  if (window.VSMy) VSMy.sync(pub0);
})();
