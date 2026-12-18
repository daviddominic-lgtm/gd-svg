(function () {
  'use strict';
  var isMobile = navigator.userAgentData
    ? navigator.userAgentData.mobile
    : /Android|iPhone|iPad|iPod|Mobile|IEMobile|Windows Phone/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isMobile || !window.matchMedia('(pointer: coarse)').matches) return;
  var b = document.createElement('button');
  b.id = 'gdPauseBtn';
  b.type = 'button';
  b.textContent = '\u23F8';
  b.setAttribute('aria-label', 'Pause');
  document.body.appendChild(b);
  function sendEscape() {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true }));
  }
  b.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    sendEscape();
    b.blur();
  });
  if (typeof window.__gdWatchInLevel === 'function') {
    window.__gdWatchInLevel(b, true);
  } else {
    syncPause();
    setInterval(syncPause, 800);
    function syncPause() { b.classList.toggle('on', window.gdInLevel === true); }
  }
})();