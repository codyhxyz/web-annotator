/* Notes tool — click anywhere to drop a sticky note.
 *
 * Notes live in an overlay layer (shadow DOM) positioned at document
 * coordinates. Drag by the header, edit in place, delete with x.
 * Text saves on input (debounced); position saves on drag end.
 */
(function () {
  'use strict';

  function layer() { return WA.ui.noteLayer; }

  function buildEl(ann, ctx) {
    var d = document.createElement('div');
    d.className = 'wa-note';
    d.setAttribute('data-wa-id', ann.id);
    d.style.left = ann.x + 'px';
    d.style.top = ann.y + 'px';

    var bar = document.createElement('div');
    bar.className = 'wa-note-bar';
    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'wa-note-del';
    del.textContent = '×';
    del.title = 'Delete note';
    del.setAttribute('aria-label', 'Delete note');
    bar.appendChild(del);

    var ta = document.createElement('textarea');
    ta.className = 'wa-note-text';
    ta.placeholder = 'Write a note…';
    ta.setAttribute('aria-label', 'Note');
    ta.value = ann.text || '';

    d.appendChild(bar);
    d.appendChild(ta);

    var saveTimer = null;
    ta.addEventListener('input', function () {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () {
        ctx.mutate(function (list) {
          var a = find(list, ann.id);
          if (a) a.text = ta.value;
        });
      }, 600);
    });
    // don't let note typing trigger overlay hotkeys
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); });

    del.addEventListener('click', function (e) {
      e.stopPropagation();
      ctx.mutate(function (list) { remove(list, ann.id); });
      d.remove();
    });

    // drag by header
    bar.addEventListener('pointerdown', function (e) {
      if (e.target === del) return;
      e.preventDefault();
      ctx.snapshot(); // undo must restore the pre-drag position
      var startX = e.clientX, startY = e.clientY;
      var origX = ann.x, origY = ann.y;
      function move(ev) {
        ann.x = Math.max(0, origX + ev.clientX - startX);
        ann.y = Math.max(0, origY + ev.clientY - startY);
        d.style.left = ann.x + 'px';
        d.style.top = ann.y + 'px';
      }
      function up() {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        ctx.save();
      }
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });

    return d;
  }

  function find(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function remove(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { list.splice(i, 1); return; }
    }
  }

  function render(ann, ctx) {
    layer().appendChild(buildEl(ann, ctx));
  }

  function clear() { layer().innerHTML = ''; }

  function setInteractive(on) {
    layer().querySelectorAll('.wa-note').forEach(function (n) {
      n.style.pointerEvents = on ? 'auto' : 'none';
    });
  }

  function onClick(e, ctx) {
    if (WA.ui.inside(e)) return; // clicked our own UI
    if (e.target.closest && e.target.closest('span.wa-hl')) return; // let highlighter own it
    var ann = {
      id: WA.store.uid(),
      type: 'note',
      createdAt: Date.now(),
      x: Math.round(e.clientX + window.scrollX),
      y: Math.round(e.clientY + window.scrollY),
      text: ''
    };
    ctx.mutate(function (list) { list.push(ann); });
    var el = buildEl(ann, ctx);
    el.style.pointerEvents = 'auto';
    layer().appendChild(el);
    el.querySelector('textarea').focus();
  }

  function activate() {}
  function deactivate() {}

  window.WA = window.WA || {};
  WA.tools = WA.tools || {};
  WA.tools.notes = {
    id: 'notes',
    label: 'Note',
    hotkey: 'n',
    cursor: 'copy',
    render: render,
    clear: clear,
    setInteractive: setInteractive,
    onClick: onClick,
    activate: activate,
    deactivate: deactivate
  };
})();
