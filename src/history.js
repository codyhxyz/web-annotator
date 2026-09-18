/* WA.history — snapshot undo/redo, per page.
 *
 * Boring and correct: push a deep clone before every mutation, pop to undo.
 * 50 steps is plenty; snapshots are small (annotations are plain JSON).
 */
(function () {
  'use strict';

  var LIMIT = 50;
  var stacks = {}; // canonicalUrl -> { undo: [], redo: [] }

  function stackFor(url) {
    if (!stacks[url]) stacks[url] = { undo: [], redo: [] };
    return stacks[url];
  }

  function clone(a) { return JSON.parse(JSON.stringify(a)); }

  // Call BEFORE mutating `annotations`.
  function push(url, annotations) {
    var s = stackFor(url);
    s.undo.push(clone(annotations));
    if (s.undo.length > LIMIT) s.undo.shift();
    s.redo.length = 0;
  }

  function undo(url, current) {
    var s = stackFor(url);
    if (!s.undo.length) return null;
    s.redo.push(clone(current));
    return s.undo.pop();
  }

  function redo(url, current) {
    var s = stackFor(url);
    if (!s.redo.length) return null;
    s.undo.push(clone(current));
    return s.redo.pop();
  }

  window.WA = window.WA || {};
  WA.history = { push: push, undo: undo, redo: redo };
})();
