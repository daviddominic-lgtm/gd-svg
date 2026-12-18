(function () {
  window.gdInLevel = false;
  window.gdLevelComplete = false; // true only on LEVEL COMPLETE screen for Main/Online levels
  var soundNames = new WeakMap();
  function setInLevel(value) {
    if (window.gdInLevel === value) return;
    window.gdInLevel = value;
    window.dispatchEvent(new Event('gd-inlevel'));
  }
  function setLevelComplete(value) {
    if (window.gdLevelComplete === value) return;
    window.gdLevelComplete = value;
    if (value) window.dispatchEvent(new Event('gd-levelcomplete'));
    else window.dispatchEvent(new Event('gd-levelcomplete-exit'));
  }
  var prototype = window.AudioBufferSourceNode && window.AudioBufferSourceNode.prototype;
  if (!prototype || typeof prototype.start !== 'function') return;
  var original = prototype.start;
  if (original.__gdInLevelInstrumented) return;
  var wrapped = function () {
    try {
      var buffer = this.buffer;
      if (buffer) {
        var name;
        if (soundNames.has(buffer)) {
          name = soundNames.get(buffer);
        } else {
          var audio = window.Module && window.Module.__gdAudio;
          var sounds = audio && audio.sounds;
          var soundIds = sounds ? Object.keys(sounds) : [];
          name = '';
          for (var i = 0; i < soundIds.length; i++) {
            var sound = sounds[soundIds[i]];
            if (sound && sound.buf === buffer && typeof sound.name === 'string') {
              name = sound.name.replace(/^.*[\\/]/, '').toLowerCase();
              break;
            }
          }
          if (name) soundNames.set(buffer, name);
        }
        if (name === 'playsound_01.ogg') {
          setInLevel(true);
          setLevelComplete(false); // starting a level clears level complete
        } else if (name === 'quitsound_01.ogg' || name === 'menuloop.mp3') {
          setInLevel(false);
          setLevelComplete(false); // leaving to menu clears level complete
        } else if (name === 'endstart_02.ogg') {
          // Level complete sound plays ONLY on Main/Online level completion (not editor)
          setLevelComplete(true);
        }
      }
    } catch (e) {}
    return original.apply(this, arguments);
  };
  wrapped.__gdInLevelInstrumented = true;
  prototype.start = wrapped;
})();