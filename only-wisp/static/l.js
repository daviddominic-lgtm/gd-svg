(function () {
  'use strict';
  /* A lost WebGL context cannot be restored by the game. Report it like other
     crashes and leave recovery to the user instead of reloading automatically. */
  var canvas = document.getElementById('canvas');
  var reported = false;
  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    if (reported) return;
    reported = true;
    var overlay = document.getElementById('errOverlay');
    if (overlay) {
      overlay.textContent = 'The game lost its WebGL context, so the browser can no longer render it. ' +
        'This can happen when graphics memory runs low or the tab is suspended. Reload the page to recover; ' +
        'saved progress may be restored, but the current run may be lost. Open with ?debug to see logs.';
      overlay.classList.add('on');
    }
    if (!window.__gdRuntimeReady || typeof performSave !== 'function') return;
    try {
      Promise.resolve(performSave()).catch(function (err) {
        console.error('Failed to save after WebGL context loss:', err);
      });
    } catch (err) {
      console.error('Failed to save after WebGL context loss:', err);
    }
  });
})();