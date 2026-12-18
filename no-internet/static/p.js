(function () {
  'use strict';
  var isMobile = navigator.userAgentData
    ? navigator.userAgentData.mobile
    : /Android|iPhone|iPad|iPod|Mobile|IEMobile|Windows Phone/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isMobile || !window.matchMedia('(pointer: coarse)').matches) return;
  var b = document.createElement('button');
  b.id = 'gdTabBtn';
  b.type = 'button';
  b.textContent = 'Tab';
  b.setAttribute('aria-label', 'Press Tab');
  b.title = 'Tab';
  document.body.appendChild(b);
  b.classList.add('on');
  b.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Tab', code: 'Tab', keyCode: 9, which: 9, bubbles: true, cancelable: true
    }));
    window.dispatchEvent(new KeyboardEvent('keyup', {
      key: 'Tab', code: 'Tab', keyCode: 9, which: 9, bubbles: true, cancelable: true
    }));
    b.blur();
  });
})();