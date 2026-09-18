/* WA.export — one-click dumps of everything. JSON for machines,
 * Markdown for humans. This is the "keep the data accessible" principle
 * made concrete: no account or service ever stands between the user
 * and their annotations.
 */
(function () {
  'use strict';

  function download(filename, text, mime) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 4000);
  }

  function toJSON(pages) {
    return JSON.stringify({
      app: 'web-annotator',
      version: 1,
      exportedAt: new Date().toISOString(),
      pages: pages
    }, null, 2);
  }

  function fmtDate(ts) {
    try { return new Date(ts).toLocaleString(); } catch (e) { return ''; }
  }

  function label(a) {
    if (a.type === 'highlight') return 'Highlight';
    if (a.type === 'note') return 'Note';
    if (a.type === 'stroke') return 'Drawing';
    return a.type;
  }

  function toMarkdown(pages) {
    var out = ['# Web Annotator export', '', 'Exported ' + new Date().toLocaleString(), ''];
    pages.forEach(function (p) {
      out.push('## ' + p.url, '');
      var sorted = p.annotations.slice().sort(function (a, b) { return a.createdAt - b.createdAt; });
      sorted.forEach(function (a) {
        out.push('### ' + label(a) + ' — ' + fmtDate(a.createdAt));
        if (a.type === 'highlight') {
          out.push('', '> ' + a.text.split('\n').join('\n> '));
          if (a.note) { out.push('', 'Note: ' + a.note); }
          if (a.unattached) out.push('', '_(could not be re-attached to the current page)_');
        } else if (a.type === 'note') {
          out.push('', a.text || '_(empty note)_');
        } else if (a.type === 'stroke') {
          out.push('', '_(pen drawing, ' + a.points.length + ' points)_');
        }
        out.push('');
      });
    });
    return out.join('\n');
  }

  function stamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  }

  function exportJSON(pages) {
    download('web-annotator-' + stamp() + '.json', toJSON(pages), 'application/json');
  }

  function exportMarkdown(pages) {
    download('web-annotator-' + stamp() + '.md', toMarkdown(pages), 'text/markdown');
  }

  window.WA = window.WA || {};
  WA.export = {
    toJSON: toJSON,
    toMarkdown: toMarkdown,
    exportJSON: exportJSON,
    exportMarkdown: exportMarkdown
  };
})();
