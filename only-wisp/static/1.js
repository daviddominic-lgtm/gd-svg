(function () {
  'use strict';
  var pollTimer = null;
  function getCanvas() { return document.getElementById('canvas'); }
  function updateCursor() {
    var canvas = getCanvas();
    if (!canvas) return;
    try {
      var audio = window.Module && window.Module.__gdAudio;
      var group1 = audio && audio.groups && audio.groups[1];
      var paused = group1 && group1.paused === true;
      var shouldHide = window.gdInLevel === true && !paused && !window.gdLevelComplete;
      canvas.classList.toggle('gd-hide-cursor', shouldHide);
    } catch (e) {
      canvas.classList.remove('gd-hide-cursor');
    }
  }
  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(updateCursor, 150);
    updateCursor();
  }
  function stopPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    var canvas = getCanvas();
    if (canvas) canvas.classList.remove('gd-hide-cursor');
  }
  window.addEventListener('gd-inlevel', function () {
    if (window.gdInLevel === true) startPolling();
    else stopPolling();
  });
  if (window.gdInLevel === true) startPolling();
})();