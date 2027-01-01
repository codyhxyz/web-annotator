/* Eraser tool — click an annotation to delete it. Deletions are
 * undoable (Cmd+Z), so there's no confirmation dialog.
 */
(function () {
  'use strict';

  function onClick(e, ctx) {
    // highlight span (light DOM)
    var span = e.target && e.target.closest ? e.target.closest('span.wa-hl') : null;
    if (span) {
      var id = span.getAttribute('data-wa-id');
      ctx.mutate(function (list) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === id) { list.splice(i, 1); break; }
        }
      });
      WA.anchor.unwrap(id);
      return;
    }
    // note (shadow DOM — use composed path)
    var path = e.composedPath ? e.composedPath() : [];
    for (var k = 0; k < path.length; k++) {
      var n = path[k];
      if (n.classList && n.classList.contains('wa-note')) {
        var nid = n.getAttribute('data-wa-id');
        ctx.mutate(function (list) {
          for (var i = 0; i < list.length; i++) {
            if (list[i].id === nid) { list.splice(i, 1); break; }
          }
        });
        n.remove();
        return;
      }
    }
    // the toolbar and menus sit on top of the page; don't erase through them
    if (WA.ui.inside(e)) return;

    // pen stroke — hit test in document coordinates
    var x = e.clientX + window.scrollX;
    var y = e.clientY + window.scrollY;
    var strokes = ctx.annotations.filter(function (a) { return a.type === 'stroke'; });
    var hit = WA.tools.pen.hitTest(strokes, x, y, 12);
    if (hit) {
      ctx.mutate(function (list) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === hit.id) { list.splice(i, 1); break; }
        }
      });
      WA.tools.pen.redraw(ctx.annotations.filter(function (a) { return a.type === 'stroke'; }));
    }
  }

  window.WA = window.WA || {};
  WA.tools = WA.tools || {};
  WA.tools.eraser = {
    id: 'eraser',
    label: 'Eraser',
    hotkey: 'e',
    cursor: 'pointer',
    onClick: onClick,
    activate: function () {},
    deactivate: function () {}
  };
})();
