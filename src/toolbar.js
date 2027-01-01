/* WA.ui — the overlay interface, built inside a Shadow DOM so page
 * styles can never leak in or out.
 *
 * Layers (all inside the shadow root):
 *  - toolbar    (fixed pill, top center)
 *  - canvas     (full-page pen surface)
 *  - noteLayer  (full-page, holds sticky notes)
 *  - menuLayer  (context menus)
 *  - toast      (tiny status messages)
 */
(function () {
  'use strict';

  var COLORS = ['#e03131', '#1971c2', '#2f9e44', '#f08c00', '#7048e8'];
  var COLOR_NAMES = ['Red', 'Blue', 'Green', 'Orange', 'Purple'];

  var host = null, root = null;
  var toolbarEl, canvasEl, noteLayerEl, menuLayerEl, toastEl;
  var color = COLORS[0];
  var onToolPicked = null, onFeed = null, onToggle = null;

  var CSS_TEXT = [
    '#wa-toolbar{position:fixed;top:12px;left:50%;transform:translateX(-50%);',
    'display:flex;align-items:center;gap:4px;padding:6px 10px;border-radius:999px;',
    'background:#1c1c1e;color:#f5f5f7;font:13px/1.4 -apple-system,system-ui,sans-serif;',
    'box-shadow:0 4px 24px rgba(0,0,0,.35);z-index:1;user-select:none;pointer-events:auto}',
    '#wa-toolbar button{border:0;background:transparent;color:inherit;font:inherit;',
    'padding:5px 9px;border-radius:8px;cursor:pointer;display:flex;align-items:center;gap:6px}',
    '#wa-toolbar button:hover{background:rgba(255,255,255,.12)}',
    '#wa-toolbar button.wa-active{background:#0a84ff;color:#fff}',
    '#wa-toolbar .wa-key{font-size:10px;opacity:.55;border:1px solid rgba(255,255,255,.25);',
    'border-radius:4px;padding:0 4px}',
    '#wa-toolbar .wa-sep{width:1px;height:20px;background:rgba(255,255,255,.18);margin:0 4px}',
    '.wa-swatches{display:flex;gap:4px;align-items:center}',
    '#wa-toolbar .wa-sw,.wa-menu .wa-sw{box-sizing:border-box;padding:0;border-radius:50%;cursor:pointer;',
    'border:2px solid transparent}',
    '#wa-toolbar .wa-sw{width:22px;height:22px}',
    '#wa-toolbar .wa-sw.wa-on{border-color:#fff}',
    '.wa-menu .wa-sw.wa-on{border-color:#1c1c1e}',
    'button:focus-visible{outline:2px solid #0a84ff;outline-offset:2px}',
    '#wa-canvas{position:absolute;top:0;left:0;pointer-events:none}',
    '#wa-notelayer{position:absolute;top:0;left:0;right:0;bottom:0;pointer-events:none;overflow:visible}',
    '.wa-note{position:absolute;width:220px;background:#fff9c4;border-radius:6px;',
    'box-shadow:0 2px 12px rgba(0,0,0,.25);pointer-events:none;font:13px/1.45 -apple-system,system-ui,sans-serif}',
    '.wa-note.wa-selected{outline:2px solid #0a84ff}',
    '.wa-note-bar{height:22px;background:rgba(0,0,0,.06);border-radius:6px 6px 0 0;cursor:move;',
    'display:flex;justify-content:flex-end;align-items:center;padding:0 6px}',
    '.wa-note-del{cursor:pointer;color:#6b5500;font-size:16px;line-height:1;padding:0 4px;border:0;background:none}',
    '.wa-note-del:hover{color:#c00}',
    '.wa-note-text{width:100%;min-height:90px;border:0;background:transparent;resize:vertical;',
    'padding:8px 10px;font:inherit;color:#222;outline:none;box-sizing:border-box}',
    '#wa-menulayer{position:fixed;inset:0;pointer-events:none;z-index:2}',
    '.wa-menu{position:fixed;pointer-events:auto;background:#fff;border-radius:10px;',
    'box-shadow:0 6px 30px rgba(0,0,0,.3);padding:10px;width:240px;',
    'font:13px/1.45 -apple-system,system-ui,sans-serif;color:#1c1c1e}',
    '.wa-menu .wa-swatches{margin-bottom:8px}',
    '.wa-menu .wa-sw{width:26px;height:26px}',
    '.wa-menu textarea{width:100%;min-height:56px;border:1px solid #ddd;border-radius:6px;',
    'padding:6px;font:inherit;box-sizing:border-box;resize:vertical;margin-bottom:8px}',
    '.wa-menu .wa-row{display:flex;gap:6px}',
    '.wa-menu .wa-row button{flex:1;border:1px solid #ddd;background:#f5f5f7;border-radius:6px;',
    'padding:6px 0;font:inherit;cursor:pointer}',
    '.wa-menu .wa-row button:hover{background:#e8e8ec}',
    '.wa-menu .wa-row button.wa-danger{color:#c00}',
    '#wa-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);',
    'background:#1c1c1e;color:#f5f5f7;padding:8px 16px;border-radius:8px;',
    'font:13px -apple-system,system-ui,sans-serif;opacity:0;transition:opacity .2s;pointer-events:none}',
    '#wa-toast.wa-show{opacity:1}'
  ].join('\n');

  function build(opts) {
    onToolPicked = opts.onToolPicked;
    onFeed = opts.onFeed;
    onToggle = opts.onToggle;

    host = document.createElement('div');
    host.id = 'wa-root';
    host.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;';
    root = host.attachShadow({ mode: 'open' });

    var style = document.createElement('style');
    style.textContent = CSS_TEXT;
    root.appendChild(style);

    canvasEl = document.createElement('canvas');
    canvasEl.id = 'wa-canvas';
    root.appendChild(canvasEl);

    noteLayerEl = document.createElement('div');
    noteLayerEl.id = 'wa-notelayer';
    root.appendChild(noteLayerEl);

    toolbarEl = document.createElement('div');
    toolbarEl.id = 'wa-toolbar';
    root.appendChild(toolbarEl);

    menuLayerEl = document.createElement('div');
    menuLayerEl.id = 'wa-menulayer';
    root.appendChild(menuLayerEl);

    toastEl = document.createElement('div');
    toastEl.id = 'wa-toast';
    toastEl.setAttribute('role', 'status');
    root.appendChild(toastEl);

    buildToolbar();
    setOpen(false);
    document.documentElement.appendChild(host);
  }

  // A row of color buttons. onPick(color) runs when one is chosen.
  function swatches(current, onPick) {
    var row = document.createElement('div');
    row.className = 'wa-swatches';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Color');
    COLORS.forEach(function (c, i) {
      var s = document.createElement('button');
      s.type = 'button';
      s.className = 'wa-sw';
      s.style.backgroundColor = c;
      s.title = COLOR_NAMES[i];
      s.setAttribute('aria-label', COLOR_NAMES[i]);
      s.addEventListener('click', function () {
        mark(c);
        onPick(c);
      });
      row.appendChild(s);
    });
    function mark(c) {
      row.querySelectorAll('.wa-sw').forEach(function (b, i) {
        b.classList.toggle('wa-on', COLORS[i] === c);
        b.setAttribute('aria-pressed', String(COLORS[i] === c));
      });
    }
    mark(current);
    return row;
  }

  function buildToolbar() {
    toolbarEl.setAttribute('role', 'toolbar');
    toolbarEl.setAttribute('aria-label', 'Web Annotator');
    var tools = [WA.tools.highlighter, WA.tools.pen, WA.tools.notes, WA.tools.eraser, WA.tools.pointer];
    tools.forEach(function (t) {
      var b = document.createElement('button');
      b.setAttribute('data-tool', t.id);
      b.setAttribute('aria-pressed', 'false');
      b.title = t.label + ' (' + t.hotkey + ')';
      var name = document.createElement('span');
      name.textContent = t.label;
      var key = document.createElement('span');
      key.className = 'wa-key';
      key.textContent = t.hotkey;
      b.appendChild(name);
      b.appendChild(key);
      b.addEventListener('click', function () { onToolPicked(t.id); });
      toolbarEl.appendChild(b);
    });

    var sep = document.createElement('div');
    sep.className = 'wa-sep';
    toolbarEl.appendChild(sep);

    toolbarEl.appendChild(swatches(color, function (c) { color = c; }));

    var sep2 = document.createElement('div');
    sep2.className = 'wa-sep';
    toolbarEl.appendChild(sep2);

    var feed = document.createElement('button');
    feed.textContent = 'Feed';
    feed.title = 'Open annotation feed';
    feed.addEventListener('click', onFeed);
    toolbarEl.appendChild(feed);

    var close = document.createElement('button');
    close.textContent = '×';
    close.title = 'Hide overlay (`)';
    close.setAttribute('aria-label', 'Hide overlay');
    close.addEventListener('click', onToggle);
    toolbarEl.appendChild(close);
  }

  function setActiveTool(id) {
    toolbarEl.querySelectorAll('button[data-tool]').forEach(function (b) {
      b.classList.toggle('wa-active', b.getAttribute('data-tool') === id);
      b.setAttribute('aria-pressed', String(b.getAttribute('data-tool') === id));
    });
  }

  // Only the controls come and go. Notes and drawings are the user's data
  // and stay on the page.
  function setOpen(open) {
    toolbarEl.style.display = open ? 'flex' : 'none';
    if (!open) closeMenu();
  }

  function inside(e) {
    var p = e.composedPath ? e.composedPath() : [];
    return p.indexOf(host) !== -1;
  }

  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('wa-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('wa-show'); }, 1800);
  }

  var menuFor = null;  // id of the highlight whose menu is open
  var menuAway = null; // closes the menu on a press anywhere else

  function closeMenu() {
    menuLayerEl.innerHTML = '';
    menuFor = null;
    if (menuAway) document.removeEventListener('pointerdown', menuAway, true);
    menuAway = null;
  }

  // Context menu for a highlight: recolor, note, copy, delete.
  function showHighlightMenu(x, y, ann, ctx) {
    if (menuFor === ann.id) return; // already open
    closeMenu();
    menuFor = ann.id;
    var menu = document.createElement('div');
    menu.className = 'wa-menu';
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-label', 'Highlight options');
    menu.style.left = Math.min(x, window.innerWidth - 260) + 'px';
    menu.style.top = Math.min(y, window.innerHeight - 260) + 'px';

    menu.appendChild(swatches(ann.color, function (c) {
      ctx.mutate(function (list) {
        var a = find(list, ann.id);
        if (a) a.color = c;
      });
      ann.color = c;
      document.querySelectorAll('span.wa-hl[data-wa-id="' + CSS.escape(ann.id) + '"]').forEach(function (sp) {
        sp.style.backgroundColor = c;
      });
    }));

    var ta = document.createElement('textarea');
    ta.placeholder = 'Add a note…';
    ta.setAttribute('aria-label', 'Note on this highlight');
    ta.value = ann.note || '';
    menu.appendChild(ta);
    var noteTimer = null;
    ta.addEventListener('input', function () {
      clearTimeout(noteTimer);
      noteTimer = setTimeout(function () {
        ctx.mutate(function (list) {
          var a = find(list, ann.id);
          if (a) a.note = ta.value;
        });
        ann.note = ta.value;
      }, 600);
    });
    ta.addEventListener('keydown', function (e) { e.stopPropagation(); });
    ta.addEventListener('pointerdown', function (e) { e.stopPropagation(); });

    var row = document.createElement('div');
    row.className = 'wa-row';
    var copyB = document.createElement('button');
    copyB.textContent = 'Copy';
    copyB.addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(ann.text).catch(function () {});
      toast('Copied');
    });
    var delB = document.createElement('button');
    delB.textContent = 'Delete';
    delB.className = 'wa-danger';
    delB.addEventListener('click', function () {
      ctx.mutate(function (list) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === ann.id) { list.splice(i, 1); break; }
        }
      });
      WA.anchor.unwrap(ann.id);
      closeMenu();
    });
    var doneB = document.createElement('button');
    doneB.textContent = 'Done';
    doneB.addEventListener('click', closeMenu);
    row.appendChild(copyB);
    row.appendChild(delB);
    row.appendChild(doneB);
    menu.appendChild(row);

    menuLayerEl.appendChild(menu);
    // pressing elsewhere closes (capture, but ignore presses inside the menu)
    var away = function (e) {
      if (e.composedPath && e.composedPath().indexOf(menu) !== -1) return;
      closeMenu();
    };
    menuAway = away;
    setTimeout(function () {
      if (menuAway === away) document.addEventListener('pointerdown', away, true);
    }, 0);
  }

  function find(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  window.WA = window.WA || {};
  WA.ui = {
    build: build,
    setActiveTool: setActiveTool,
    setOpen: setOpen,
    inside: inside,
    toast: toast,
    closeMenu: closeMenu,
    showHighlightMenu: showHighlightMenu,
    COLORS: COLORS
  };
  Object.defineProperty(WA.ui, 'canvas', { get: function () { return canvasEl; } });
  Object.defineProperty(WA.ui, 'noteLayer', { get: function () { return noteLayerEl; } });
  Object.defineProperty(WA.ui, 'host', { get: function () { return host; } });
  Object.defineProperty(WA.ui, 'color', { get: function () { return color; } });
})();
