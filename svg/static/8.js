(function () {
  'use strict';
  /* The engine asks for a canvas context with browser defaults, which means
     4x MSAA on the 1920x1080 backbuffer. That is the most expensive thing on
     mobile GPUs and is barely visible at this pixel density. Disable it and ask
     for the high-performance GPU; ?aa=1 enables it and ?aa=0 disables it. */
  var q = new URLSearchParams(location.search);
  if (q.get('aa') === '1') return;
  try {
    var get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attrs) {
      var t = String(type);
      if (this.id === 'canvas' && (t === 'webgl2' || t === 'webgl' || t === 'experimental-webgl')) {
        attrs = Object.assign({}, attrs || {});
        attrs.antialias = false;
        attrs.powerPreference = 'high-performance';
      }
      return get.call(this, type, attrs);
    };
  } catch (e) {}
})();