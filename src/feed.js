/* feed.js — find & review. Lists every annotation across all pages,
 * with full-text search, jump-to-annotation, delete, and export.
 */
(function () {
  'use strict';

  var feedEl = document.getElementById('feed');
  var emptyEl = document.getElementById('empty');
  var emptyHtml = emptyEl.innerHTML;
  var searchEl = document.getElementById('search');
  var pages = [];
  var query = '';

  function esc(s) {
    return (s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtDate(ts) {
    try { return new Date(ts).toLocaleString(); } catch (e) { return ''; }
  }

  function matches(a, q) {
    q = q.toLowerCase();
    return (a.text || '').toLowerCase().indexOf(q) !== -1 ||
           (a.note || '').toLowerCase().indexOf(q) !== -1;
  }

  function preview(a) {
    if (a.type === 'highlight') {
      var t = a.text || '';
      if (t.length > 300) t = t.slice(0, 300) + '…'; // cut before escaping, not mid-entity
      var h = '<blockquote>' + esc(t) + '</blockquote>';
      if (a.note) h += '<p class="text">' + esc(a.note) + '</p>';
      if (a.unattached) h += '<p class="warn">Could not be re-attached to the current page — kept here so it is not lost.</p>';
      return h;
    }
    if (a.type === 'note') {
      return '<p class="text">' + (esc(a.text) || '<i style="color:#999">empty note</i>') + '</p>';
    }
    return '<p class="text" style="color:#666">Pen drawing (' + a.points.length + ' points)</p>';
  }

  function badge(a) {
    var label = a.type === 'highlight' ? 'Highlight' : a.type === 'note' ? 'Note' : 'Drawing';
    return '<span class="badge ' + a.type + '">' + label + '</span>';
  }

  function pageLabel(url) {
    try {
      var u = new URL(url);
      return u.hostname + (u.pathname === '/' ? '' : u.pathname);
    } catch (e) { return url; }
  }

  function render() {
    feedEl.innerHTML = '';
    var shown = 0;
    pages.forEach(function (p) {
      var anns = p.annotations.filter(function (a) { return !query || matches(a, query); });
      if (!anns.length) return;
      shown += anns.length;

      var section = document.createElement('section');
      section.className = 'page';

      var head = document.createElement('div');
      head.className = 'page-head';
      var link = document.createElement('a');
      link.href = p.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = pageLabel(p.url);
      var count = document.createElement('span');
      count.className = 'count';
      count.textContent = anns.length + (anns.length === 1 ? ' annotation' : ' annotations');
      head.appendChild(link);
      head.appendChild(count);
      section.appendChild(head);

      anns.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).forEach(function (a) {
        var div = document.createElement('div');
        div.className = 'ann';
        div.innerHTML = badge(a) +
          '<div class="body">' + preview(a) +
          '<div class="meta">' + fmtDate(a.createdAt) + '</div></div>';

        var ops = document.createElement('div');
        ops.className = 'ops';
        var open = document.createElement('button');
        open.textContent = 'Open';
        open.title = 'Open the page at this annotation';
        open.addEventListener('click', function () {
          chrome.tabs.create({ url: p.url + '#wa-' + a.id });
        });
        var del = document.createElement('button');
        del.textContent = 'Delete';
        del.addEventListener('click', async function () {
          await WA.store.deleteAnnotation(p.url, a.id);
          await refresh();
        });
        ops.appendChild(open);
        ops.appendChild(del);
        div.appendChild(ops);
        section.appendChild(div);
      });

      feedEl.appendChild(section);
    });
    if (pages.some(function (p) { return p.annotations.length; })) {
      emptyEl.textContent = 'No annotations match “' + query + '”.';
    } else {
      emptyEl.innerHTML = emptyHtml;
    }
    emptyEl.hidden = shown > 0;
  }

  async function refresh() {
    pages = await WA.store.loadAll();
    render();
  }

  searchEl.addEventListener('input', function () {
    query = searchEl.value.trim();
    render();
  });

  document.getElementById('exp-json').addEventListener('click', function () {
    WA.export.exportJSON(pages);
  });
  document.getElementById('exp-md').addEventListener('click', function () {
    WA.export.exportMarkdown(pages);
  });

  refresh();
})();
