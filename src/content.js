/* content.js — overlay bootstrap.
 *
 * Boots once per page: builds the shadow-DOM UI, loads this page's
 * annotations, renders them (highlights/notes/drawings are visible even
 * when the overlay is closed), wires tools and keyboard shortcuts.
 */
(function () {
  'use strict';

  if (window.__wa_booted) return;
  window.__wa_booted = true;
  if (!/^https?:/.test(location.href)) return; // only real web pages

  var url = WA.store.canonicalUrl(location.href);
  var annotations = [];
  var activeTool = null;
  var overlayOpen = false;

  var ctx = {
    url: url,
    get annotations() { return annotations; },
    get color() { return WA.ui.color; },
    // mutate: push undo snapshot, apply, save immediately. Data is never
    // held only in memory.
    mutate: async function (fn) {
      WA.history.push(url, annotations);
      fn(annotations);
      await WA.store.savePage(url, annotations);
    },
    // snapshot: push an undo snapshot WITHOUT applying a change, for
    // drags (which mutate live objects continuously, then save once).
    snapshot: function () {
      WA.history.push(url, annotations);
    },
    save: async function () {
      await WA.store.savePage(url, annotations);
    },
    rerender: function () { renderAll(); }
  };

  function renderAll() {
    WA.anchor.unwrapAll();
    WA.tools.pen.redraw(annotations.filter(function (a) { return a.type === 'stroke'; }));
    WA.tools.notes.clear();
    annotations.forEach(function (a) {
      if (a.type === 'highlight') WA.tools.highlighter.render(a);
      else if (a.type === 'note') WA.tools.notes.render(a, ctx);
    });
    WA.tools.notes.setInteractive(overlayOpen);
  }

  function toolById(id) {
    var tools = WA.tools;
    for (var k in tools) {
      if (tools[k] && tools[k].id === id) return tools[k];
    }
    return null;
  }

  function setTool(id) {
    if (activeTool) {
      var old = toolById(activeTool);
      if (old && old.deactivate) old.deactivate(ctx);
    }
    activeTool = id;
    WA.ui.setActiveTool(id);
    WA.ui.closeMenu();
    if (id) {
      var t = toolById(id);
      if (t && t.activate) t.activate(ctx);
      document.body.style.cursor = t && t.cursor ? t.cursor : '';
    } else {
      document.body.style.cursor = '';
    }
  }

  function setOverlay(open) {
    overlayOpen = open;
    WA.ui.setOpen(open);
    WA.tools.notes.setInteractive(open);
    if (!open) setTool(null);
  }

  function toggleOverlay() { setOverlay(!overlayOpen); }

  async function doUndoRedo(redo) {
    var next = redo ? WA.history.redo(url, annotations) : WA.history.undo(url, annotations);
    if (!next) {
      WA.ui.toast(redo ? 'Nothing to redo' : 'Nothing to undo');
      return;
    }
    annotations = next;
    await WA.store.savePage(url, annotations);
    renderAll();
  }

  function scrollToAnnotation(id) {
    var ann = null;
    for (var i = 0; i < annotations.length; i++) {
      if (annotations[i].id === id) ann = annotations[i];
    }
    if (!ann) return;
    if (ann.type === 'highlight') {
      var spans = document.querySelectorAll('span.wa-hl[data-wa-id="' + CSS.escape(id) + '"]');
      if (spans.length) {
        spans[0].scrollIntoView({ block: 'center' });
        spans.forEach(function (sp) { sp.classList.add('wa-selected'); });
        setTimeout(function () {
          spans.forEach(function (sp) { sp.classList.remove('wa-selected'); });
        }, 1600);
      } else {
        WA.ui.toast('Highlight text not found on this page (kept in feed)');
      }
    } else if (ann.type === 'note') {
      var el = WA.ui.noteLayer.querySelector('.wa-note[data-wa-id="' + CSS.escape(id) + '"]');
      if (el) {
        window.scrollTo({ top: ann.y - 120, behavior: 'smooth' });
        el.classList.add('wa-selected');
        setTimeout(function () { el.classList.remove('wa-selected'); }, 1600);
      }
    } else if (ann.type === 'stroke') {
      var xs = ann.points.map(function (p) { return p[0]; });
      var ys = ann.points.map(function (p) { return p[1]; });
      window.scrollTo({
        top: Math.min.apply(null, ys) - 120,
        left: Math.min.apply(null, xs) - 120,
        behavior: 'smooth'
      });
    }
  }

  function isTypingTarget(t) {
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  }

  function onKeyDown(e) {
    // look inside our shadow root too: a focused toolbar button shouldn't
    // swallow shortcuts, but a note being typed in should
    var target = e.composedPath ? e.composedPath()[0] : e.target;
    if (isTypingTarget(target)) return;

    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'z') {
      if (!overlayOpen) return;
      e.preventDefault();
      doUndoRedo(e.shiftKey);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '`') { toggleOverlay(); return; }
    if (!overlayOpen) return;

    if (e.key === 'Escape') { setTool(null); return; }

    if ((e.key === 'Delete' || e.key === 'Backspace') && activeTool === 'pointer') {
      if (WA.tools.pointer.getSelectedId()) {
        e.preventDefault();
        WA.tools.pointer.deleteSelected(ctx);
      }
      return;
    }

    var tools = WA.tools;
    for (var k in tools) {
      if (tools[k] && tools[k].hotkey === e.key.toLowerCase()) {
        setTool(tools[k].id === activeTool ? null : tools[k].id);
        return;
      }
    }
  }

  function onMouseUp(e) {
    if (!overlayOpen || activeTool !== 'highlighter') return;
    WA.tools.highlighter.onMouseUp(e, ctx);
  }

  function onClick(e) {
    if (!overlayOpen || !activeTool) return;
    if (activeTool === 'highlighter') WA.tools.highlighter.onClick(e, ctx);
    else if (activeTool === 'eraser') WA.tools.eraser.onClick(e, ctx);
    else if (activeTool === 'pointer') WA.tools.pointer.onClick(e, ctx);
    else if (activeTool === 'notes') WA.tools.notes.onClick(e, ctx);
  }

  function onPointerDown(e) {
    if (!overlayOpen || !activeTool) return;
    if (activeTool === 'pen') WA.tools.pen.onPointerDown(e, ctx);
    else if (activeTool === 'pointer') WA.tools.pointer.onPointerDown(e, ctx);
  }

  function onPointerMove(e) {
    if (!overlayOpen || !activeTool) return;
    if (activeTool === 'pen') WA.tools.pen.onPointerMove(e, ctx);
    else if (activeTool === 'pointer') WA.tools.pointer.onPointerMove(e, ctx);
  }

  function onPointerUp(e) {
    if (!overlayOpen || !activeTool) return;
    if (activeTool === 'pen') WA.tools.pen.onPointerUp(e, ctx);
    else if (activeTool === 'pointer') WA.tools.pointer.onPointerUp(e, ctx);
  }

  function openFeed() {
    chrome.runtime.sendMessage({ type: 'wa:open-feed' });
  }

  var resizeTimer = null;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      WA.tools.pen.onResize(ctx);
    }, 200);
  }

  async function boot() {
    WA.ui.build({
      onToolPicked: function (id) { setTool(id === activeTool ? null : id); },
      onFeed: openFeed,
      onToggle: toggleOverlay
    });

    // pen canvas needs its pointer handlers regardless of tool state
    WA.ui.canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('click', onClick);
    document.addEventListener('pointerdown', function (e) {
      if (activeTool === 'pointer') onPointerDown(e);
    }, true);
    window.addEventListener('resize', onResize);

    annotations = await WA.store.loadPage(url);
    renderAll();

    // deep link from the feed: <url>#wa-<annotationId>
    if (location.hash.indexOf('#wa-') === 0) {
      setTimeout(function () { scrollToAnnotation(location.hash.slice(4)); }, 300);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
