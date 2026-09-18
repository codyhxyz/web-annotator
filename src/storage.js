/* WA.store — persistence.
 *
 * chrome.storage.local, one key per page. No IndexedDB, no service worker
 * proxying, no backend. Content scripts, the feed page and the popup all
 * read and write the same store directly.
 *
 * Principle "users NEVER lose their data":
 *  - every mutation writes through immediately (no batching, no debounce on save)
 *  - annotations that can't be re-attached to a changed page are KEPT and
 *    surfaced as unattached, never deleted
 */
(function () {
  'use strict';

  var PREFIX = 'wa:page:';
  // tracking / analytics params that should not fragment a page's annotations
  var TRACKING = /^(utm_|fbclid$|gclid$|gclsrc$|msclkid$|mc_|igshid$|dclid$|_hsenc|_hsmi|vero_|srsltid$)/i;

  // Canonical URL: annotations for /article?utm=x and /article/ are the same.
  function canonicalUrl(raw) {
    var u;
    try { u = new URL(raw); } catch (e) { return raw; }
    u.hash = '';
    u.hostname = u.hostname.toLowerCase();
    var kept = [];
    u.searchParams.forEach(function (v, k) {
      if (!TRACKING.test(k)) kept.push([k, v]);
    });
    kept.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
    u.search = '';
    kept.forEach(function (kv) { u.searchParams.append(kv[0], kv[1]); });
    var s = u.toString();
    if (u.pathname.length > 1) s = s.replace(/\/(\?|$)/, '$1').replace(/\/$/, '');
    return s;
  }

  function keyFor(canonical) { return PREFIX + canonical; }

  async function loadPage(url) {
    var key = keyFor(canonicalUrl(url));
    var got = await chrome.storage.local.get(key);
    var list = got[key];
    return Array.isArray(list) ? list : [];
  }

  async function savePage(url, annotations) {
    var key = keyFor(canonicalUrl(url));
    var obj = {};
    obj[key] = annotations;
    await chrome.storage.local.set(obj);
  }

  async function loadAll() {
    var all = await chrome.storage.local.get(null);
    var pages = [];
    Object.keys(all).forEach(function (k) {
      if (k.indexOf(PREFIX) === 0 && Array.isArray(all[k])) {
        pages.push({ url: k.slice(PREFIX.length), annotations: all[k] });
      }
    });
    pages.sort(function (a, b) { return b.annotations.length - a.annotations.length; });
    return pages;
  }

  async function deleteAnnotation(url, id) {
    var list = await loadPage(url);
    await savePage(url, list.filter(function (a) { return a.id !== id; }));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  window.WA = window.WA || {};
  WA.store = {
    canonicalUrl: canonicalUrl,
    loadPage: loadPage,
    savePage: savePage,
    loadAll: loadAll,
    deleteAnnotation: deleteAnnotation,
    uid: uid,
    PREFIX: PREFIX
  };
})();
