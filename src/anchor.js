/* WA.anchor — highlight anchoring.
 *
 * A highlight is stored as { text, prefix, suffix } (whitespace-normalized).
 * On page load we scan the page's text for `text` occurring with matching
 * surrounding context, then wrap the match in a highlight span.
 *
 * If nothing matches (page changed too much), the annotation is KEPT and
 * flagged unattached — it still shows in the feed and exports. We never
 * delete data we can't place.
 */
(function () {
  'use strict';

  var CTX = 48;   // context characters stored on each side of the highlight
  var SLACK = 24; // extra characters tolerated when verifying context

  function norm(s) { return (s || '').replace(/\s+/g, ' ').trim(); }

  function textNodes(root) {
    var out = [];
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        var tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') {
          return NodeFilter.FILTER_REJECT;
        }
        if (!n.nodeValue || !norm(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
  }

  // Describe the user's current selection so it can be stored and re-found.
  function describeRange(range) {
    var text = norm(range.toString());
    if (!text) return null;
    var body = document.body;
    var before = document.createRange();
    before.setStart(body, 0);
    before.setEnd(range.startContainer, range.startOffset);
    var after = document.createRange();
    after.setStart(range.endContainer, range.endOffset);
    after.setEnd(body, body.childNodes.length);
    return {
      text: text,
      prefix: norm(before.toString()).slice(-CTX),
      suffix: norm(after.toString()).slice(0, CTX)
    };
  }

  function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function nodeAt(nodes, starts, pos) {
    var lo = 0, hi = nodes.length - 1;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= pos) lo = mid; else hi = mid - 1;
    }
    return { node: nodes[lo], offset: pos - starts[lo] };
  }

  // Find the stored highlight in the current page. Returns a Range or null.
  function reanchor(desc) {
    if (!desc || !desc.text) return null;
    var nodes = textNodes(document.body);
    if (!nodes.length) return null;

    var starts = new Array(nodes.length);
    var full = '';
    for (var i = 0; i < nodes.length; i++) {
      starts[i] = full.length;
      full += nodes[i].nodeValue;
    }

    // whitespace-tolerant search for the highlighted text
    var pattern = new RegExp(escapeRegExp(desc.text).replace(/\s+/g, '\\s+'), 'g');
    var m, best = null, fallback = null;
    while ((m = pattern.exec(full))) {
      var pos = m.index, end = pos + m[0].length;
      var pre = norm(full.slice(Math.max(0, pos - CTX - SLACK), pos));
      var post = norm(full.slice(end, end + CTX + SLACK));
      var preOk = !desc.prefix || pre.slice(-CTX).endsWith(desc.prefix) || pre.endsWith(desc.prefix);
      var postOk = !desc.suffix || post.slice(0, CTX).startsWith(desc.suffix) || post.startsWith(desc.suffix);
      if (!fallback) fallback = { pos: pos, end: end };
      if (preOk && postOk) { best = { pos: pos, end: end }; break; }
    }
    var hit = best || fallback;
    if (!hit) return null;

    var s = nodeAt(nodes, starts, hit.pos);
    var e = nodeAt(nodes, starts, hit.end);
    var r = document.createRange();
    try {
      r.setStart(s.node, Math.min(s.offset, s.node.nodeValue.length));
      r.setEnd(e.node, Math.min(e.offset, e.node.nodeValue.length));
    } catch (err) {
      return null;
    }
    return r;
  }

  // Wrap every text-node slice of `range` in an element built by makeEl().
  // Handles ranges that span multiple nodes by wrapping each slice.
  function wrapRange(range, makeEl) {
    var els = [];
    function wrapNode(tn, start, end) {
      if (start >= end) return;
      var target = tn;
      if (start > 0) target = tn.splitText(start);
      if (end - start < target.nodeValue.length) target.splitText(end - start);
      var el = makeEl();
      target.parentNode.replaceChild(el, target);
      el.appendChild(target);
      els.push(el);
    }
    if (range.startContainer === range.endContainer && range.startContainer.nodeType === 3) {
      wrapNode(range.startContainer, range.startOffset, range.endOffset);
      return els;
    }
    var hits = [];
    var walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = walker.nextNode())) {
      try { if (range.intersectsNode(n)) hits.push(n); } catch (e) { /* skip */ }
    }
    hits.forEach(function (tn) {
      var start = 0, end = tn.nodeValue.length;
      if (tn === range.startContainer) start = range.startOffset;
      if (tn === range.endContainer) end = range.endOffset;
      wrapNode(tn, start, end);
    });
    return els;
  }

  // Remove highlight spans for an id, restoring the original text untouched.
  function unwrap(id) {
    var spans = document.querySelectorAll('span.wa-hl[data-wa-id="' + CSS.escape(id) + '"]');
    spans.forEach(function (sp) {
      var parent = sp.parentNode;
      while (sp.firstChild) parent.insertBefore(sp.firstChild, sp);
      parent.removeChild(sp);
      parent.normalize();
    });
  }

  function unwrapAll() {
    var spans = document.querySelectorAll('span.wa-hl');
    var ids = {};
    spans.forEach(function (sp) {
      ids[sp.getAttribute('data-wa-id')] = true;
      var parent = sp.parentNode;
      while (sp.firstChild) parent.insertBefore(sp.firstChild, sp);
      parent.removeChild(sp);
      parent.normalize();
    });
    return Object.keys(ids);
  }

  window.WA = window.WA || {};
  WA.anchor = {
    describeRange: describeRange,
    reanchor: reanchor,
    wrapRange: wrapRange,
    unwrap: unwrap,
    unwrapAll: unwrapAll,
    norm: norm
  };
})();
