/* Highlighter tool — select text, get a highlight + context menu.
 * Click an existing highlight to get its menu back.
 *
 * Menu offers: recolor, add/edit note, copy text, delete.
 */
(function () {
  'use strict';

  function makeSpan(ann) {
    var sp = document.createElement('span');
    sp.className = 'wa-hl';
    sp.setAttribute('data-wa-id', ann.id);
    sp.style.backgroundColor = ann.color;
    return sp;
  }

  // Render a stored highlight on page load. Marks it unattached (but keeps
  // it) when the text can't be found anymore.
  function render(ann) {
    var range = WA.anchor.reanchor({ text: ann.text, prefix: ann.prefix, suffix: ann.suffix });
    if (!range) { ann.unattached = true; return; }
    ann.unattached = false;
    WA.anchor.wrapRange(range, function () { return makeSpan(ann); });
  }

  function onMouseUp(e, ctx) {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    if (!sel.toString().trim()) return;
    // ignore selections that start inside our own UI (shadow root)
    var an = sel.anchorNode;
    if (an && an.getRootNode && an.getRootNode() !== document) return;

    var range = sel.getRangeAt(0).cloneRange();
    var desc = WA.anchor.describeRange(range);
    if (!desc) return;

    var ann = {
      id: WA.store.uid(),
      type: 'highlight',
      createdAt: Date.now(),
      text: desc.text,
      prefix: desc.prefix,
      suffix: desc.suffix,
      color: ctx.color,
      note: ''
    };
    ctx.mutate(function (list) { list.push(ann); });
    WA.anchor.wrapRange(range, function () { return makeSpan(ann); });
    sel.removeAllRanges();
    WA.ui.showHighlightMenu(e.clientX, e.clientY, ann, ctx);
  }

  function onClick(e, ctx) {
    var span = e.target && e.target.closest ? e.target.closest('span.wa-hl') : null;
    if (!span) return;
    var id = span.getAttribute('data-wa-id');
    var ann = ctx.annotations.filter(function (a) { return a.id === id; })[0];
    if (!ann) return;
    e.preventDefault(); // a highlighted link opens the menu, not the link
    WA.ui.showHighlightMenu(e.clientX, e.clientY, ann, ctx);
  }

  window.WA = window.WA || {};
  WA.tools = WA.tools || {};
  WA.tools.highlighter = {
    id: 'highlighter',
    label: 'Highlight',
    hotkey: 'h',
    cursor: 'text',
    render: render,
    onMouseUp: onMouseUp,
    onClick: onClick,
    activate: function () {},
    deactivate: function () {}
  };
})();
