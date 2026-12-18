(function () {
  'use strict';
  var mobile = navigator.userAgentData
    ? navigator.userAgentData.mobile
    : /Android|iPhone|iPad|iPod|Mobile|IEMobile|Windows Phone/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!mobile || !window.matchMedia('(pointer: coarse)').matches) return;

  var pending = false;
  var wasLandscape = isLandscape();

  function isLandscape() {
    if (screen.orientation && typeof screen.orientation.type === 'string') {
      return screen.orientation.type.indexOf('landscape') === 0;
    }
    return window.matchMedia('(orientation: landscape)').matches;
  }

  function syncOrientation() {
    var landscape = isLandscape();
    if (landscape && !wasLandscape && !isFullscreen()) pending = true;
    wasLandscape = landscape;
  }

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement ||
      document.mozFullScreenElement || document.msFullscreenElement);
  }

  if (wasLandscape && !isFullscreen()) pending = true;
  window.addEventListener('orientationchange', syncOrientation, { passive: true });
  window.addEventListener('resize', syncOrientation, { passive: true });

  document.addEventListener('pointerdown', function () {
    if (!pending || !isLandscape() || isFullscreen()) return;
    var root = document.documentElement;
    var request = root.requestFullscreen || root.webkitRequestFullscreen ||
      root.mozRequestFullScreen || root.msRequestFullscreen;
    if (!request) return;
    try {
      var result = request.call(root);
      if (result && typeof result.then === 'function') {
        result.then(function () { pending = false; }).catch(function () {});
      } else {
        pending = false;
      }
    } catch (e) {}
  }, true);
})();