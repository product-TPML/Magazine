/* ============================================================================
   edition-data.js — loads the REAL magazine data in shared/editions/<KEY>/ and
   normalizes it for the mocks (window.VSEdition). Mock-only plumbing, like
   reader-chrome.js; production reads the same shapes from the Sudha/Mayura
   reader's data layer (see Sudha_Mayura/js/loader.js, issue.js, article.js).

     VSEdition.editionFor(pub)   'my' → Mayura edition, else Sudha. ?ed=KEY wins
                                 when it belongs to that brand.
     VSEdition.pubOf(key)        'su' | 'my'
     VSEdition.dateLabel(key)    sync, e.g. 'ಅಕ್ಟೋಬರ್ 1, 2026' (Mayura: 'ಅಕ್ಟೋಬರ್ 2026')
     VSEdition.coverUrl(key)     sync
     VSEdition.shortLabel(key)   sync, what identifies the issue (phone header, shelf): Sudha (weekly) month and
                                 day ('ಅಕ್ಟೋಬರ್ 1'), Mayura (monthly) the month ('ಅಕ್ಟೋಬರ್'); the year only when it isn't this year
     VSEdition.catalog(pub)      sync, every edition of that brand, newest first:
                                 [{ key, pub, real, label, short, cover, open }].
                                 The real edition comes first; the rest are placeholder back issues (only
                                 the real edition has data) that keep their own date but open the real one
                                 (open = key to pass as ?ed=).
     VSEdition.load(key)         Promise → { key, pub, dateLabel, cover, ratio,
                                   pages:[{n, src, thumb, articles:[id], hot:[{id,top,left,width,height} as % strings]}],
                                   articles:{id:{id,title,byline,section,page}},
                                   order:[id…], indexPage, indexMethod,
                                   sectionOrder:[name…] | null }
                                 article.section comes from the edition's sections.json when it has one (a mock
                                 correction of the bylines.json tags); sectionOrder is its print order (null otherwise).
     VSEdition.article(key, id)  Promise → { id, title, byline, section, page,
                                   paragraphs:[html], photos:[{src, caption, credit}], words }
                                   (caption and credit are separate; a value that is an image file name is dropped)
     VSEdition.defaultArticle(key) Promise → id (first after the index page with a
                                   photo and ≥150 words)
   ============================================================================ */
(function () {
  'use strict';

  var ROOT = (function () {
    var s = document.currentScript && document.currentScript.getAttribute('src');
    return s ? s.replace(/shared\/edition-data\.js.*$/, '') : '../../';
  })();
  var BASE = ROOT + 'shared/editions/';
  var DEFAULTS = { su: 'SU-2026-10-01', my: 'MY-2026-10-01' };
  // Cover story per edition (the story the printed cover leads with). The edition data has no such
  // field, and no rule finds it reliably, so the desk should mark it when publishing (TECH_HANDOFF).
  // Until then, the placeholder editions are marked here by hand, checked against their covers.
  var COVER_STORY = { 'SU-2026-10-01': '1203979289', 'MY-2026-10-01': '25692903' };
  // Editions that ship a sections.json (optional). Listed so the other editions don't request a file that isn't there (a 404 shows as a console error).
  var HAS_SECTIONS = { 'MY-2026-10-01': true };
  var MONTHS = ['ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'];
  var cache = {}, articleCache = {}, rawCache = {};

  function pubOf(key) { return /^MY/i.test(key || '') ? 'my' : 'su'; }
  function param(name) { try { return new URLSearchParams(location.search).get(name); } catch (e) { return null; } }

  function editionFor(pub) {
    var ed = param('ed');
    if (ed && /^(SU|MY)-\d{4}-\d{2}-\d{2}$/.test(ed) && pubOf(ed) === pub) return ed;
    return DEFAULTS[pub === 'my' ? 'my' : 'su'];
  }

  function dateLabel(key) {
    var m = String(key).match(/^[A-Z]{2}-(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return key;
    var month = MONTHS[Number(m[2]) - 1] || '';
    return pubOf(key) === 'my' ? month + ' ' + m[1] : month + ' ' + Number(m[3]) + ', ' + m[1];
  }

  function coverUrl(key) { return BASE + key + '/cover.jpg'; }

  function shortLabel(key) {
    var m = String(key).match(/^[A-Z]{2}-(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return key;
    var month = MONTHS[Number(m[2]) - 1] || '';
    var label = pubOf(key) === 'my' ? month : month + ' ' + Number(m[3]);
    return Number(m[1]) === new Date().getFullYear() ? label : label + (pubOf(key) === 'my' ? ' ' : ', ') + m[1];
  }

  // Back issues are placeholders with sample covers from screens/home/img (each brand its own), so the
  // shelf and the editions panel have something to show. They open the current edition's pages.
  var BACK = {
    su: [['SU-2026-09-24', 'back1.jpg'], ['SU-2026-09-17', 'back2.jpg'], ['SU-2026-09-10', 'back3.jpg'],
         ['SU-2026-09-03', 'back4.jpg'], ['SU-2026-08-27', 'back5.jpg'], ['SU-2026-08-20', 'back6.jpg']],
    my: [['MY-2026-09-01', 'my-back1.jpg'], ['MY-2026-07-01', 'my-back2.jpg']]
  };
  function catalog(pub) {
    pub = pub === 'my' ? 'my' : 'su';
    var real = DEFAULTS[pub];
    var list = [{ key: real, pub: pub, real: true, label: dateLabel(real), short: shortLabel(real), cover: coverUrl(real), open: real }];
    BACK[pub].forEach(function (b) {
      list.push({ key: b[0], pub: pub, real: false, label: dateLabel(b[0]), short: shortLabel(b[0]), cover: ROOT + 'screens/home/img/' + b[1], open: real });
    });
    return list;
  }

  function getJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.text();
    }).then(function (t) { return JSON.parse(t.replace(/^﻿/, '')); });
  }
  function getText(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.text(); });
  }

  function pct(v) { return parseFloat(String(v || 0)) / 100; }
  function base(path) { return String(path || '').split('/').pop(); }

  // The publishing system leaves control tags and an xml prolog in the HTML; the
  // HTML parser would nest everything after an unknown <ctrlChar/>, so drop them.
  function cleanHtml(html) {
    return String(html)
      .replace(/<\?xml[\s\S]*?\?>/gi, '')
      .replace(/<ctrlChar[^>]*\/?>(\s*<\/ctrlChar>)?/gi, ' ')
      .replace(/<\/ctrlChar>/gi, '');
  }
  function isFileName(text) { return /\.(jpe?g|png|gif|webp|tiff?|bmp)$/i.test((text || '').trim()); }
  function words(text) { return String(text || '').split(/\s+/).filter(Boolean).length; }
  function textOf(node) { return node ? node.textContent.replace(/\s+/g, ' ').trim() : ''; }

  // Same cleaning as the reference reader's article.js: drop scripts/styles/inline
  // handlers, unsafe links and italic-only lines, map photos to media/<basename>.
  function parseArticle(key, id, html) {
    var doc = new DOMParser().parseFromString(cleanHtml(html), 'text/html');
    doc.querySelectorAll('script, style, iframe, form, [style*="display:none"], .adPlaceholder').forEach(function (n) { n.remove(); });
    var root = doc.querySelector('.articleDetail') || doc.body;
    var title = textOf(doc.querySelector('h1 p, h1'));

    var photos = [];
    function isGlyph(t) { return /^[A-Za-z]$/.test(t); }
    function addPhoto(img, picture) {
      var file = base(img.getAttribute('src'));
      if (!file) return;
      var cap = picture && picture.querySelector('.caption'), cred = picture && picture.querySelector('.credit');
      // A lone Latin letter is a print symbol-font glyph (end mark, bullet) that lost its font in the export: drop it.
      var capText = cap && !isFileName(textOf(cap)) && !isGlyph(textOf(cap)) ? textOf(cap) : '';
      var credText = cred && !isFileName(textOf(cred)) ? textOf(cred) : '';
      photos.push({ src: BASE + key + '/media/' + file, caption: capText, credit: credText });
    }
    root.querySelectorAll('.pictures > .picture').forEach(function (pic) {
      var img = pic.querySelector('img'); if (img) addPhoto(img, pic);
    });
    root.querySelectorAll('img').forEach(function (img) { if (!img.closest('.pictures')) addPhoto(img, null); });

    var body = root.querySelector('.bodytext');
    var scope = body || root;
    var paragraphs = [];
    scope.querySelectorAll(body ? 'p' : 'p:not([class])').forEach(function (p) {
      if (p.closest('.pictures') || p.classList.contains('byline') || p.classList.contains('caption') || p.querySelector('i')) return;
      if (!textOf(p) || isGlyph(textOf(p))) return;
      p.querySelectorAll('img').forEach(function (n) { n.remove(); });
      p.querySelectorAll('*').forEach(function (n) {
        n.removeAttribute('style');
        Array.prototype.slice.call(n.attributes).forEach(function (a) { if (/^on/i.test(a.name)) n.removeAttribute(a.name); });
        if (n.tagName === 'A' && !/^(https?:|mailto:|#)/i.test(n.getAttribute('href') || '')) n.removeAttribute('href');
      });
      var sub = p.classList.contains('Subhead');
      paragraphs.push(sub ? '<h3 class="asubhead">' + p.innerHTML + '</h3>' : '<p>' + p.innerHTML + '</p>');
    });
    var wc = 0;
    paragraphs.forEach(function (h) { wc += words(h.replace(/<[^>]+>/g, ' ')); });
    return { title: title, paragraphs: paragraphs, photos: photos, words: wc };
  }

  // The contents (ಪರಿವಿಡಿ) page. The data has no explicit marker (index.json has
  // one "Main" section; bylines/sections only cover articles), so: contents pages
  // are the pages right after the cover and any full-page ad that carry no
  // article hotspot and no ad. The index page is the last page of that run.
  // Sudha: 1 cover, 2 ad, 3 contents, 4 first story → 3. Mayura: 2 ad, 3 editorial
  // (an article), 4–5 contents spread, 6 first story → 5. Fallback: page 3.
  function detectIndexPage(pages) {
    var limit = Math.min(pages.length, 8), start = 0, end = 0;
    for (var n = 2; n <= limit; n++) {
      var p = pages[n - 1], blank = !p.articles.length && !p.hasAds;
      if (blank && !start) start = end = n;
      else if (blank && start && n === end + 1) end = n;
      else if (start) break;
    }
    return start ? { page: end, method: 'first run of article-less, ad-less pages after the cover (pages ' + start + '–' + end + ')' }
                 : { page: 3, method: 'fallback: page 3' };
  }

  function load(key) {
    if (cache[key]) return cache[key];
    var dir = BASE + key + '/';
    cache[key] = raw(key).then(function (res) {
      var coords = res[0], bylines = res[1], secs = res[2];
      var rp = coords.pages || [];
      var meta = {}; // id → first hotspot (top/left) and first page
      var pages = rp.map(function (p, i) {
        (p.articles || []).forEach(function (h) {
          var id = String(h.id);
          if (!meta[id]) meta[id] = { page: i + 1, top: pct(h.top), left: pct(h.left) };
        });
        return {
          n: i + 1,
          src: dir + 'pages/' + base(p.imgFile),
          thumb: dir + 'thumbs/' + base(p.imgThumbFile || p.imgFile),
          articles: [],
          hasAds: !!(p.ads && p.ads.length),
          _hot: p.articles || []
        };
      });
      pages.forEach(function (pg) {
        pg.articles = pg._hot.slice().sort(function (a, b) { return (pct(a.top) - pct(b.top)) || (pct(a.left) - pct(b.left)); })
          .map(function (h) { return String(h.id); });
        pg.hot = pg._hot.map(function (h) { return { id: String(h.id), top: h.top, left: h.left, width: h.width, height: h.height }; });
        delete pg._hot;
      });
      var articles = {};
      Object.keys(meta).forEach(function (id) {
        var b = bylines[id] || {};
        articles[id] = { id: id, title: '', byline: b.byline || '', section: sectionOf(secs, id, b.section), page: meta[id].page, _t: meta[id].top, _l: meta[id].left };
      });
      var order = Object.keys(articles).sort(function (a, b) {
        var x = articles[a], y = articles[b];
        return (x.page - y.page) || (x._t - y._t) || (x._l - y._l);
      });
      var idx = detectIndexPage(pages);
      var ed = {
        key: key, pub: pubOf(key), dateLabel: dateLabel(key), cover: coverUrl(key),
        ratio: rp[0] && rp[0].width ? rp[0].height / rp[0].width : 983 / 699,
        pages: pages, articles: articles, order: order, indexPage: idx.page, indexMethod: idx.method,
        sectionOrder: secs && secs.order ? secs.order.slice() : null
      };
      // Titles come from each article's h1, like the reference loadArticleMeta.
      return Promise.all(order.map(function (id) {
        return article(key, id).then(function (a) { articles[id].title = a.title || ''; }, function () {});
      })).then(function () {
        order.forEach(function (id) { delete articles[id]._t; delete articles[id]._l; });
        return ed;
      });
    });
    cache[key].catch(function () { delete cache[key]; });
    return cache[key];
  }

  // sections.json (optional correction of the section tags) → the section name for an article.
  function sectionOf(secs, id, fallback) {
    if (secs && secs.sections && Object.prototype.hasOwnProperty.call(secs.sections, id)) return secs.sections[id] || '';
    return fallback || '';
  }

  // coords.json + bylines.json + sections.json (optional), fetched once per edition.
  function raw(key) {
    if (!rawCache[key]) {
      var dir = BASE + key + '/';
      rawCache[key] = Promise.all([getJson(dir + 'coords.json'), getJson(dir + 'bylines.json').catch(function () { return {}; }), HAS_SECTIONS[key] ? getJson(dir + 'sections.json').catch(function () { return null; }) : Promise.resolve(null)]);
      rawCache[key].catch(function () { delete rawCache[key]; });
    }
    return rawCache[key];
  }

  // load() calls article() for every title, so article() reads the page number
  // straight from coords.json rather than waiting on load().
  function article(key, id) {
    var ck = key + '/' + id;
    if (articleCache[ck]) return articleCache[ck];
    articleCache[ck] = Promise.all([getText(BASE + key + '/articles/' + id + '.html'), raw(key)]).then(function (res) {
      var a = parseArticle(key, id, res[0]), m = res[1][1][id] || {}, page = 0;
      (res[1][0].pages || []).some(function (p, i) {
        return (p.articles || []).some(function (h) { if (String(h.id) === String(id)) { page = i + 1; return true; } return false; });
      });
      return { id: id, title: a.title, byline: m.byline || '', section: sectionOf(res[1][2], id, m.section), page: page, paragraphs: a.paragraphs, photos: a.photos, words: a.words };
    });
    articleCache[ck].catch(function () { delete articleCache[ck]; });
    return articleCache[ck];
  }

  window.VSEdition = {
    editionFor: editionFor, pubOf: pubOf, dateLabel: dateLabel, shortLabel: shortLabel, coverUrl: coverUrl, catalog: catalog,
    load: load, article: article,
    coverStory: function (key) { var id = COVER_STORY[key]; return id ? article(key, id) : Promise.resolve(null); },
    defaultArticle: function (key) {
      return load(key).then(function (ed) {
        var cands = ed.order.filter(function (id) { return ed.articles[id].page > ed.indexPage; });
        var i = 0;
        function next() {
          if (i >= cands.length) return cands[0] || ed.order[0];
          var id = cands[i++];
          return article(key, id).then(function (a) { return a.photos.length >= 1 && a.words >= 150 ? id : next(); });
        }
        return next();
      });
    }
  };
})();
