/* Pen tool — freehand drawing on a full-page canvas.
 *
 * Strokes are stored as document-coordinate point arrays, so they stay
 * put when you scroll. Canvas is sized (and re-sized) to the full page.
 */
(function () {
  'use strict';

  var drawing = null;
  var active = false;

  function cv() { return WA.ui.canvas; }

  // The canvas covers the whole page, so it only exists in the layout when
  // there is something on it or the pen is in hand. It is taken out while
  // measuring, or its own size would keep a page from ever getting shorter.
  function sizeCanvas() {
    var c = cv();
    var de = document.documentElement;
    c.style.display = 'none';
    var dpr = window.devicePixelRatio || 1;
    var w = Math.max(de.scrollWidth, de.clientWidth);
    var h = Math.max(de.scrollHeight, de.clientHeight);
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    c.style.width = w + 'px';
    c.style.height = h + 'px';
    c.style.display = 'block';
    c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function strokeStyle(c, s) {
    c.strokeStyle = s.color;
    c.lineWidth = s.width;
    c.lineCap = 'round';
    c.lineJoin = 'round';
  }

  function drawStroke(s) {
    if (!s.points.length) return;
    var c = cv().getContext('2d');
    strokeStyle(c, s);
    c.beginPath();
    s.points.forEach(function (p, i) {
      if (i === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]);
    });
    c.stroke();
  }

  // Full redraw (used on load, resize, undo, erase).
  function redraw(strokes) {
    if (!strokes.length && !active) {
      cv().style.display = 'none';
      return;
    }
    sizeCanvas();
    var c = cv().getContext('2d');
    c.clearRect(0, 0, cv().width, cv().height);
    strokes.forEach(drawStroke);
  }

  function render(ann) { drawStroke(ann); }

  function addPoint(e) {
    var x = e.clientX + window.scrollX;
    var y = e.clientY + window.scrollY;
    var pts = drawing.points;
    var last = pts[pts.length - 1];
    if (last && Math.hypot(x - last[0], y - last[1]) < 2) return false;
    pts.push([Math.round(x), Math.round(y)]);
    return true;
  }

  function onPointerDown(e, ctx) {
    if (e.button !== 0) return;
    // The page may have grown since the last stroke. Resizing a canvas
    // clears it, so the earlier strokes have to be drawn again.
    redraw(ctx.annotations.filter(function (a) { return a.type === 'stroke'; }));
    drawing = {
      id: WA.store.uid(),
      type: 'stroke',
      createdAt: Date.now(),
      color: ctx.color,
      width: 3,
      points: []
    };
    addPoint(e);
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!drawing) return;
    var c = cv().getContext('2d');
    var p = drawing.points;
    var ax = p.length ? p[p.length - 1][0] : null;
    var ay = p.length ? p[p.length - 1][1] : null;
    if (!addPoint(e)) return;
    var b = drawing.points[drawing.points.length - 1];
    strokeStyle(c, drawing);
    c.beginPath();
    c.moveTo(ax === null ? b[0] : ax, ay === null ? b[1] : ay);
    c.lineTo(b[0], b[1]);
    c.stroke();
  }

  async function onPointerUp(e, ctx) {
    if (!drawing) return;
    var d = drawing;
    drawing = null;
    if (d.points.length < 2) {
      redraw(ctx.annotations.filter(function (a) { return a.type === 'stroke'; }));
      return;
    }
    await ctx.mutate(function (list) { list.push(d); });
  }

  function onResize(ctx) {
    redraw(ctx.annotations.filter(function (a) { return a.type === 'stroke'; }));
  }

  function activate(ctx) {
    var c = cv();
    active = true;
    onResize(ctx);
    c.style.pointerEvents = 'auto';
    c.style.cursor = 'crosshair';
  }

  function deactivate(ctx) {
    var c = cv();
    c.style.pointerEvents = 'none';
    c.style.cursor = '';
    drawing = null;
    active = false;
    onResize(ctx);
  }

  // distance from point to segment, for eraser + pointer hit-testing
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var len2 = dx * dx + dy * dy;
    var t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function hitTest(strokes, x, y, tol) {
    tol = tol || 10;
    for (var i = strokes.length - 1; i >= 0; i--) {
      var p = strokes[i].points;
      for (var j = 1; j < p.length; j++) {
        if (segDist(x, y, p[j - 1][0], p[j - 1][1], p[j][0], p[j][1]) < tol) {
          return strokes[i];
        }
      }
    }
    return null;
  }

  window.WA = window.WA || {};
  WA.tools = WA.tools || {};
  WA.tools.pen = {
    id: 'pen',
    label: 'Pen',
    hotkey: 'd',
    cursor: 'crosshair',
    render: render,
    redraw: redraw,
    onPointerDown: onPointerDown,
    onPointerMove: onPointerMove,
    onPointerUp: onPointerUp,
    onResize: onResize,
    hitTest: hitTest,
    activate: activate,
    deactivate: deactivate
  };
})();
