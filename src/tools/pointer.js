/* Pointer tool — select annotations, drag notes and strokes,
 * Delete/Backspace removes the selection (undoable).
 */
(function () {
  'use strict';

  var selectedId = null;
  var drag = null;

  function clearSelection() {
    selectedId = null;
    document.querySelectorAll('span.wa-hl.wa-selected').forEach(function (s) {
      s.classList.remove('wa-selected');
    });
    var layer = WA.ui.noteLayer;
    if (layer) layer.querySelectorAll('.wa-note.wa-selected').forEach(function (n) {
      n.classList.remove('wa-selected');
    });
  }

  function markSelected(id) {
    clearSelection();
    selectedId = id;
    // a highlight across bold text or links is several spans
    document.querySelectorAll('span.wa-hl[data-wa-id="' + CSS.escape(id) + '"]').forEach(function (s) {
      s.classList.add('wa-selected');
    });
    var note = WA.ui.noteLayer.querySelector('.wa-note[data-wa-id="' + CSS.escape(id) + '"]');
    if (note) note.classList.add('wa-selected');
  }

  function findAnn(ctx, id) {
    for (var i = 0; i < ctx.annotations.length; i++) {
      if (ctx.annotations[i].id === id) return ctx.annotations[i];
    }
    return null;
  }

  function onClick(e, ctx) {
    var span = e.target && e.target.closest ? e.target.closest('span.wa-hl') : null;
    if (span) { markSelected(span.getAttribute('data-wa-id')); return; }

    // notes live in our own UI, so look for one before ignoring it
    var path = e.composedPath ? e.composedPath() : [];
    for (var k = 0; k < path.length; k++) {
      var n = path[k];
      if (n.classList && n.classList.contains('wa-note')) {
        markSelected(n.getAttribute('data-wa-id'));
        return;
      }
    }
    if (WA.ui.inside(e)) return;

    var x = e.clientX + window.scrollX;
    var y = e.clientY + window.scrollY;
    var strokes = ctx.annotations.filter(function (a) { return a.type === 'stroke'; });
    var hit = WA.tools.pen.hitTest(strokes, x, y, 12);
    if (hit) { markSelected(hit.id); return; }

    clearSelection();
  }

  function onPointerDown(e, ctx) {
    if (!selectedId) return;
    if (WA.ui.inside(e)) return; // a note drags by its header (see notes.js)
    var ann = findAnn(ctx, selectedId);
    if (!ann || (ann.type !== 'note' && ann.type !== 'stroke')) return;
    if (e.button !== 0) return;
    ctx.snapshot(); // undo must restore the pre-drag state
    drag = {
      id: selectedId,
      startX: e.clientX, startY: e.clientY,
      orig: JSON.parse(JSON.stringify(ann.type === 'stroke' ? ann.points : { x: ann.x, y: ann.y }))
    };
    e.preventDefault();
  }

  function onPointerMove(e, ctx) {
    if (!drag) return;
    var ann = findAnn(ctx, drag.id);
    if (!ann) { drag = null; return; }
    var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
    if (ann.type === 'note') {
      ann.x = Math.max(0, Math.round(drag.orig.x + dx));
      ann.y = Math.max(0, Math.round(drag.orig.y + dy));
      var el = WA.ui.noteLayer.querySelector('.wa-note[data-wa-id="' + CSS.escape(ann.id) + '"]');
      if (el) { el.style.left = ann.x + 'px'; el.style.top = ann.y + 'px'; }
    } else if (ann.type === 'stroke') {
      ann.points = drag.orig.map(function (p) {
        return [Math.round(p[0] + dx), Math.round(p[1] + dy)];
      });
      WA.tools.pen.redraw(ctx.annotations.filter(function (a) { return a.type === 'stroke'; }));
    }
  }

  async function onPointerUp(e, ctx) {
    if (!drag) return;
    drag = null;
    await ctx.save(); // snapshot was taken at drag start
  }

  async function deleteSelected(ctx) {
    if (!selectedId) return;
    var id = selectedId;
    clearSelection();
    await ctx.mutate(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === id) { list.splice(i, 1); break; }
      }
    });
    WA.anchor.unwrap(id);
    var note = WA.ui.noteLayer.querySelector('.wa-note[data-wa-id="' + CSS.escape(id) + '"]');
    if (note) note.remove();
    WA.tools.pen.redraw(ctx.annotations.filter(function (a) { return a.type === 'stroke'; }));
  }

  function getSelectedId() { return selectedId; }

  function activate() {}
  function deactivate() { clearSelection(); drag = null; }

  window.WA = window.WA || {};
  WA.tools = WA.tools || {};
  WA.tools.pointer = {
    id: 'pointer',
    label: 'Select',
    hotkey: 'v',
    cursor: 'default',
    onClick: onClick,
    onPointerDown: onPointerDown,
    onPointerMove: onPointerMove,
    onPointerUp: onPointerUp,
    deleteSelected: deleteSelected,
    getSelectedId: getSelectedId,
    activate: activate,
    deactivate: deactivate
  };
})();
