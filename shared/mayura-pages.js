/* ============================================================================
   mayura-pages.js — the Mayura version of the hub pages (sections, section, tags, tag,
   authors, author, edition, flipbook-grid, flipbook-landing), built from the REAL edition
   data of VSEdition (needs shared/edition-data.js first). Mock-only plumbing, like
   edition-data.js: production renders these from the Mayura data layer.

   How a screen uses it:
     • the Sudha markup sits in a wrapper with class "vw-su"; an empty
       <div class="vw-my" data-my="<page>" [data-part="<part>"]> holds the Mayura version.
       reader-chrome.css shows one of the two by html[data-pub].
     • the screen's setPub(pub) calls VSMy.sync(pub); the screen calls VSMy.init(setPub) once
       at the end, which reads ?pub=su|my and ?ed=SU-…|MY-… and calls setPub.
     • every link the Mayura version renders carries the brand (?pub=my, or ?ed=MY-… for
       the article and the magazine); VSMy.sync also brands the static links of the page
       (footer, promo) while Mayura is on, and restores them on Sudha.

   Data the page types read:
     sections  VSEdition.load(key).sectionOrder (sections.json) + each article's section
     tags      shared/editions/<key>/tags.json (placeholder topic tags)
     authors   each article's byline: the writer only (see writer())
   ============================================================================ */
(function () {
  'use strict';

  var V = window.VSEdition;
  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.getAttribute('src');
    return s ? s.replace(/shared\/mayura-pages\.js.*$/, '') : '../../';
  })();
  var SECTION_DEFAULT = 'ಕಥೆಗಳು', TAG_DEFAULT = 'ಗಾಂಧಿ', OTHER = 'ಇತರೆ';

  function param(n) { try { return new URLSearchParams(location.search).get(n); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function enc(s) { return encodeURIComponent(s); }
  function key() { return V.editionFor('my'); }
  function brand(page) { return '../' + page + '/?pub=my'; }
  function artUrl(id) { return '../article-paywall/?ed=' + key() + '&id=' + id; }
  function readUrl(p) { return '../flipbook-reader/?ed=' + key() + (p ? '&p=' + p : ''); }

  // The writer of a byline: no leading dash, nothing after the first comma, no artist / photo credit.
  function writer(byline) {
    var b = String(byline || '').replace(/^[\s\-–—]+/, '').split(',')[0];
    b = b.replace(/\s+(ಕಲೆ|ಚಿತ್ರಗಳು|ಚಿತ್ರ)\s*[:;].*$/, '').replace(/^[\s‌‍]+|[\s‌‍]+$/g, '');
    return b;
  }

  // ── Data: the edition, its photos, sections, tags and authors ─────────────────────────────────
  var ctxP = null;
  function context() {
    if (ctxP) return ctxP;
    var k = key();
    ctxP = V.load(k).then(function (ed) {
      var tagsP = fetch(ROOT + 'shared/editions/' + k + '/tags.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      var photosP = Promise.all(ed.order.map(function (id) {
        return V.article(k, id).then(function (a) { return (a.photos[0] || {}).src || ''; }, function () { return ''; });
      }));
      return Promise.all([tagsP, photosP]).then(function (res) {
        var photos = {};
        ed.order.forEach(function (id, i) { photos[id] = res[1][i]; });
        var tagsRaw = (res[0] && res[0].tags) || {}, names = ed.sectionOrder ? ed.sectionOrder.slice() : [], by = {};
        ed.order.forEach(function (id) {
          var n = ed.articles[id].section;
          if (n && names.indexOf(n) < 0) names.push(n);
          if (n) (by[n] = by[n] || []).push(id);
        });
        var sections = names.filter(function (n) { return by[n]; }).map(function (n) { return { name: n, ids: by[n] }; });
        var none = ed.order.filter(function (id) { return !ed.articles[id].section; });
        var tags = Object.keys(tagsRaw).map(function (n) {
          return { name: n, ids: ed.order.filter(function (id) { return tagsRaw[n].indexOf(id) >= 0; }) };
        }).filter(function (t) { return t.ids.length; });
        var authors = [], seen = {};
        ed.order.forEach(function (id) {
          var w = writer(ed.articles[id].byline);
          if (!w) return;
          if (!seen[w]) { seen[w] = { name: w, ids: [] }; authors.push(seen[w]); }
          seen[w].ids.push(id);
        });
        authors = authors.map(function (a, i) { a.i = i; return a; }).sort(function (a, b) { return (b.ids.length - a.ids.length) || (a.i - b.i); });
        return { key: k, ed: ed, photos: photos, sections: sections, none: none, tags: tags, authors: authors, label: ed.dateLabel };
      });
    });
    return ctxP;
  }

  // ── Markup pieces (same classes as the Sudha versions) ────────────────────────────────────────
  function card(c, id, o) {
    o = o || {};
    var a = c.ed.articles[id], src = c.photos[id], sub = [];
    var w = writer(a.byline);
    if (w) sub.push(w);
    if (a.section && !o.noSection) sub.push(a.section);
    var ph = src
      ? '<span class="rrow-ph" style="background-image:url(\'' + esc(src) + '\')"><img class="rrow-thumb" src="' + esc(src) + '" alt="" loading="lazy"></span>'
      : '<span class="rrow-ph rrow-fb"><span class="nandi" aria-hidden="true"></span></span>';
    return '<a class="rrow" href="' + artUrl(id) + '">' + ph +
      '<span class="rrow-copy"><strong>' + esc(a.title || 'ಲೇಖನ') + '</strong>' + (sub.length ? '<small>' + esc(sub.join(' · ')) + '</small>' : '') + '</span>' +
      '<span class="rrow-meta">ಪುಟ ' + a.page + '</span></a>';
  }
  function cards(c, ids, o) { return ids.map(function (id) { return card(c, id, o); }).join(''); }
  function crumbs(items, current) {
    return '<nav class="crumbs" aria-label="ಮಾರ್ಗ">' + items.map(function (i) { return '<a href="' + i[1] + '">' + esc(i[0]) + '</a>'; }).join('') +
      '<span aria-current="page">' + esc(current) + '</span></nav>';
  }
  function sectionUrl(n) { return '../section/?pub=my&s=' + enc(n); }
  function tagUrl(n) { return '../tag/?pub=my&t=' + enc(n); }
  function authorUrl(n) { return '../author/?pub=my&a=' + enc(n); }
  function pick(list, name, dflt) {
    var f = list.filter(function (x) { return x.name === name; })[0];
    return f || list.filter(function (x) { return x.name === dflt; })[0] || list[0];
  }

  // ── Page renderers: each returns html, or { part: html } for pages with several containers ────
  var pages = {
    sections: function (c) {
      return crumbs([['ಮುಖಪುಟ', brand('home')]], 'ವಿಭಾಗಗಳು') +
        '<header class="auth-hd"><span class="auth-eyebrow">ಹಬ್</span><h1 class="auth-title">ವಿಭಾಗಗಳು</h1>' +
        '<p class="auth-sub">' + c.sections.length + ' ವಿಭಾಗಗಳು · ' + c.label + ' ಸಂಚಿಕೆಯಿಂದ</p>' +
        '<a class="hub-switch" href="' + brand('authors') + '">ಲೇಖಕರ ಪ್ರಕಾರ ಹುಡುಕಿ →</a></header>' +
        '<div class="rlist">' + c.sections.map(function (s) {
          return '<a class="rrow" href="' + sectionUrl(s.name) + '"><span class="rrow-copy"><strong>' + esc(s.name) + '</strong></span><span class="rrow-meta">' + s.ids.length + '</span></a>';
        }).join('') + '</div>';
    },

    section: function (c) {
      var s = pick(c.sections, param('s'), SECTION_DEFAULT);
      return {
        main: crumbs([['ಮುಖಪುಟ', brand('home')], ['ವಿಭಾಗಗಳು', brand('sections')]], s.name) +
          '<header class="sec-hd rload-content"><h1 class="sec-title">' + esc(s.name) + '</h1><p class="sec-sub">' + s.ids.length + ' ಲೇಖನಗಳು · ' + c.label + ' ಸಂಚಿಕೆ</p></header>' +
          '<section class="sec-block rload-content"><h2 class="rlist-h">ಸಂಚಿಕೆವಾರು</h2><div class="sissues">' +
          '<section class="sissue rcards"><header class="sihead"><img class="sihead-cover" src="' + esc(c.ed.cover) + '" alt="" loading="lazy">' +
          '<span class="sihead-main"><span class="sihead-label">' + c.label + ' ಸಂಚಿಕೆ</span><span class="sihead-count">' + s.ids.length + ' ಲೇಖನ</span></span>' +
          '<a class="sihead-see" href="' + brand('edition') + '">ಸಂಚಿಕೆ ನೋಡಿ →</a></header>' + cards(c, s.ids, { noSection: true }) + '</section></div></section>',
        others: '<nav class="sec-others" aria-label="ಬೇರೆ ವಿಭಾಗಗಳು"><h2 class="rlist-h">ಬೇರೆ ವಿಭಾಗಗಳು</h2><div class="sec-chips">' +
          c.sections.filter(function (o) { return o.name !== s.name; }).map(function (o) { return '<a class="sec-chip" href="' + sectionUrl(o.name) + '">' + esc(o.name) + '</a>'; }).join('') +
          '</div></nav>',
        foot: '<h2 class="foot-h">ವಿಭಾಗಗಳು</h2>' + c.sections.slice(0, 2).map(function (o) { return '<a class="foot-link" href="' + sectionUrl(o.name) + '">' + esc(o.name) + '</a>'; }).join('') +
          '<a class="foot-link" href="' + brand('home') + '">ಮುಖಪುಟ</a>'
      };
    },

    tags: function (c) {
      return crumbs([['ಮುಖಪುಟ', brand('home')]], 'ವಿಷಯಗಳು') +
        '<header class="auth-hd"><span class="auth-eyebrow">ಹಬ್</span><h1 class="auth-title">ವಿಷಯಗಳು</h1>' +
        '<p class="auth-sub">' + c.tags.length + ' ವಿಷಯಗಳು · ' + c.label + ' ಸಂಚಿಕೆಯಿಂದ</p>' +
        '<a class="hub-switch" href="' + brand('sections') + '">ವಿಭಾಗದ ಪ್ರಕಾರ ಹುಡುಕಿ →</a></header>' +
        '<div class="tchips">' + c.tags.map(function (t) {
          return '<a class="tchip" href="' + tagUrl(t.name) + '"><span>' + esc(t.name) + '</span><small>' + t.ids.length + '</small></a>';
        }).join('') + '</div>';
    },

    tag: function (c) {
      var t = pick(c.tags, param('t'), TAG_DEFAULT);
      return crumbs([['ಮುಖಪುಟ', brand('home')], ['ವಿಷಯಗಳು', brand('tags')]], t.name) +
        '<header class="auth-hd rload-content"><span class="auth-eyebrow">ವಿಷಯ</span><h1 class="auth-title">' + esc(t.name) + '</h1>' +
        '<p class="auth-sub">' + c.label + ' ಸಂಚಿಕೆಯಿಂದ ' + t.ids.length + ' ಲೇಖನಗಳು</p></header>' +
        '<section class="sec-block rload-content"><div class="srows rcards"><h2 class="rlist-h">' + c.label + '</h2>' + cards(c, t.ids) + '</div></section>';
    },

    authors: function (c) {
      return '<header class="pg-hd"><h1 class="pg-title">ಲೇಖಕರು</h1><p class="pg-sub">' + c.authors.length + ' ಲೇಖಕರು · ' + c.label + ' ಸಂಚಿಕೆಯಿಂದ</p>' +
        '<a class="pg-link" href="' + brand('sections') + '">ವಿಭಾಗಗಳ ಪ್ರಕಾರ ಹುಡುಕಿ →</a></header>' +
        '<nav class="rlist" aria-label="ಲೇಖಕರು">' + c.authors.map(function (a) {
          var secs = [];
          a.ids.forEach(function (id) { var n = c.ed.articles[id].section; if (n && secs.indexOf(n) < 0) secs.push(n); });
          return '<a class="rrow" href="' + authorUrl(a.name) + '"><span class="rrow-copy"><strong>' + esc(a.name) + '</strong>' + (secs.length ? '<small>' + esc(secs.join(' · ')) + '</small>' : '') +
            '</span><span class="rrow-meta">' + a.ids.length + ' ಲೇಖನ</span></a>';
        }).join('') + '</nav>';
    },

    author: function (c) {
      var a = pick(c.authors, param('a'), c.authors[0] && c.authors[0].name);
      return '<header class="pg-hd rload-content"><h1 class="pg-title">' + esc(a.name) + '</h1><p class="pg-sub">' + c.label + ' ಸಂಚಿಕೆಯಿಂದ ' + a.ids.length + ' ಲೇಖನ</p></header>' +
        '<div class="rload-content"><h2 class="rlist-h">' + c.label + '</h2><div class="rlist rcards">' + cards(c, a.ids) + '</div></div>';
    },

    edition: function (c) {
      var groups = c.sections.map(function (s) { return [s.name, s.ids]; });
      if (c.none.length) groups.push([OTHER, c.none]);
      var firstId = c.ed.order.filter(function (id) { return c.ed.articles[id].page > c.ed.indexPage && c.ed.articles[id].title; })[0] || c.ed.order[0];
      var cont = c.ed.articles[firstId];
      return {
        head: '<header class="ed-hd rload-content"><a class="ed-cover" href="' + readUrl() + '" aria-label="' + c.label + ' ಸಂಚಿಕೆ — ಇ-ಮ್ಯಾಗಜಿನ್ ಓದಿ"><img src="' + esc(c.ed.cover) + '" alt="' + c.label + ' ಸಂಚಿಕೆಯ ಮುಖಪುಟ"></a>' +
          '<div class="ed-copy"><h1 class="ed-date">' + c.label + '</h1><p class="ed-sub">' + c.ed.order.length + ' ಲೇಖನಗಳು · ' + c.sections.length + ' ವಿಭಾಗಗಳು · ' + c.ed.pages.length + ' ಪುಟ</p>' +
          '<p class="ed-sub">1 ಓದಿದ್ದೀರಿ</p>' +
          '<a class="ed-read-btn" href="' + readUrl() + '">ಇ-ಮ್ಯಾಗಜಿನ್ ಓದಿ <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg></a>' +
          '<span class="ed-have r-sub">ನೀವು ಚಂದಾದಾರರು</span></div></header>',
        cont: '<a class="rrow ed-cont" href="' + artUrl(cont.id) + '"><span class="rrow-copy"><small>ಓದುವುದನ್ನು ಮುಂದುವರಿಸಿ</small><strong>' + esc(cont.title || 'ಲೇಖನ') + '</strong></span><span class="rrow-meta">42%</span></a>',
        list: '<div class="rload-content">' + groups.map(function (g) {
          return '<h2 class="rlist-h">' + esc(g[0]) + '</h2><div class="rlist rcards">' + cards(c, g[1], { noSection: true }) + '</div>';
        }).join('') + '</div>'
      };
    },

    grid: function (c) {
      return { sub: c.label + ' · ' + c.ed.pages.length + ' ಪುಟಗಳು', main: c.ed.pages.map(function (pg) {
        return '<a class="grid-cell" href="' + readUrl(pg.n) + '" aria-label="ಪುಟ ' + pg.n + '"><span class="gthumb gthumb--cover"><img class="gt-cover" loading="lazy" alt="" src="' + esc(pg.thumb) + '"></span><span>' + pg.n + '</span></a>';
      }).join('') };
    },

    landing: function (c) {
      var ed = c.ed, cover = V.coverStory(c.key);
      return cover.then(function (cs) {
        var items = [];
        function item(tk, id) { var a = ed.articles[id]; if (a && a.title) items.push('<li><span class="fhero-tk">' + esc(tk) + '</span><span class="fhero-hl">' + esc(a.title) + '</span>' + (writer(a.byline) ? '<span class="fhero-by">' + esc(writer(a.byline)) + '</span>' : '') + '</li>'); }
        if (cs) item('ಮುಖಪುಟ', cs.id);
        c.sections.forEach(function (s) { if (items.length < 5) item(s.name, s.ids.filter(function (id) { return !cs || id !== cs.id; })[0]); });
        var past = V.catalog('my').filter(function (e) { return !e.real; });
        var arrow = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';
        return {
          hero: '<section class="fhero" aria-label="ಈಗಿನ ಸಂಚಿಕೆ"><a class="fhero-cover" href="' + readUrl() + '" aria-label="' + c.label + ' ಸಂಚಿಕೆ — ಓದಿ"><img src="' + esc(ed.cover) + '" alt="' + c.label + ' ಸಂಚಿಕೆಯ ಮುಖಪುಟ" loading="eager"></a>' +
            '<div class="fhero-copy"><p class="fhero-eyebrow">ಈಗಿನ ಸಂಚಿಕೆ · ಮಾಸಿಕ</p><h1 class="fhero-title">ಮಯೂರ ಇ-ಮ್ಯಾಗಜಿನ್<span>' + c.label + '</span></h1>' +
            '<a class="fhero-read" href="' + readUrl() + '">ಈಗ ಓದಿ ' + arrow + '</a>' +
            '<div class="fhero-toc"><span class="fhero-k">ಈ ಸಂಚಿಕೆಯಲ್ಲಿ</span><ul>' + items.join('') + '</ul></div></div></section>',
          arch: '<section class="farch" aria-labelledby="farch-h-my"><h2 class="rlist-h" id="farch-h-my">ಹಿಂದಿನ ಸಂಚಿಕೆಗಳು</h2><div class="fgrid">' + past.map(function (e) {
            return '<a class="rcard" href="../flipbook-reader/?ed=' + e.open + '"><img src="' + esc(e.cover) + '" alt="' + esc(e.label) + '" loading="lazy"><strong>' + esc(e.label) + '</strong></a>';
          }).join('') + '</div></section>'
        };
      });
    }
  };

  // ── Rendering and brand sync ──────────────────────────────────────────────────────────────────
  var rendered = {};
  function render() {
    var names = {};
    Array.prototype.forEach.call(document.querySelectorAll('.vw-my[data-my]'), function (el) { names[el.getAttribute('data-my')] = true; });
    Object.keys(names).forEach(function (name) {
      if (rendered[name] || !pages[name]) return;
      rendered[name] = true;
      context().then(function (c) { return pages[name](c); }).then(function (out) {
        Array.prototype.forEach.call(document.querySelectorAll('.vw-my[data-my="' + name + '"]'), function (el) {
          var part = el.getAttribute('data-part') || 'main';
          el.innerHTML = typeof out === 'string' ? out : (out[part] || '');
        });
        brandLinks('my');
      }).catch(function (e) { rendered[name] = false; if (window.console) console.error('Mayura ' + name + ':', e); });
    });
  }

  // Static links of the page (footer, promo) keep the brand while Mayura is on; Sudha restores them.
  function brandLinks(pub) {
    var skip = '.vw-su, .mockbar, .foot-sisters, .foot-back, .mockfoot-back, .foot-col[aria-label="ಸಹೋದರ ಪ್ರಕಟಣೆಗಳು"]';
    Array.prototype.forEach.call(document.querySelectorAll('main a[href], footer a[href]'), function (a) {
      if (a.closest(skip)) return;
      var h = a.getAttribute('data-h0'), cur = a.getAttribute('href');
      if (pub !== 'my') { if (h != null) { a.setAttribute('href', h); a.removeAttribute('data-h0'); } return; }
      if (h != null || !/^\.\.\/[a-z-]+\/$/.test(cur)) return;
      a.setAttribute('data-h0', cur);
      a.setAttribute('href', /flipbook-reader/.test(cur) ? cur + '?ed=' + key() : cur + '?pub=my');
    });
  }

  // Names of the placeholder tags (tags.json) an article is in.
  function tagsOf(k, id) {
    return fetch(ROOT + 'shared/editions/' + k + '/tags.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
      var t = (j && j.tags) || {};
      return Object.keys(t).filter(function (n) { return t[n].indexOf(String(id)) >= 0; });
    });
  }

  window.VSMy = {
    writer: writer, tagsOf: tagsOf,
    sync: function (pub) { brandLinks(pub); if (pub === 'my') render(); },
    // Brand from ?ed=<edition key> or ?pub=su|my; the screen's setPub does the rest.
    init: function (setPub) {
      var ed = param('ed'), pub = param('pub');
      if (ed && /^(SU|MY)-/.test(ed)) setPub(V.pubOf(ed));
      else if (pub === 'my' || pub === 'su') setPub(pub);
    }
  };
})();
