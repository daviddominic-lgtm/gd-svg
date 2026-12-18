(function () {
  'use strict';
  var menuOpen = false;
  var activeKeys = Object.create(null);
  var blockedUntilUp = Object.create(null);
  var menu = null;
  var statusTimer = null;
  var menuVisibilityTimer = null;
  var menuTransitionId = 0;
  var busy = false;
  var savedFocus = null;

  function stopKeyEvent(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  function focusMenuButton(index) {
    if (!menu) return;
    var buttons = menu.querySelectorAll('button:not(:disabled)');
    if (!buttons.length) return;
    var current = Array.prototype.indexOf.call(buttons, document.activeElement);
    if (index !== undefined)
      current = index < 0 ? 0 : (index % buttons.length + buttons.length) % buttons.length;
    else current = 0;
    buttons[current].focus();
  }
  function setMenuOpen(open) {
    if (menuOpen === open) return;
    if (open) {
      Object.keys(activeKeys).forEach(function (code) {
        var key = activeKeys[code];
        window.dispatchEvent(new KeyboardEvent('keyup', {
          key: key.key, code: key.code, bubbles: true, cancelable: true
        }));
      });
      activeKeys = Object.create(null);
      savedFocus = document.activeElement;
    }
    menuOpen = open;
    window.__gdMenuOpen = open;
    if (!menu) return;
    if (menuVisibilityTimer) {
      clearTimeout(menuVisibilityTimer);
      menuVisibilityTimer = null;
    }
    var transitionId = ++menuTransitionId;
    if (open) {
      menu.hidden = false;
      menu.offsetWidth;
      menu.classList.add('is-open');
      focusMenuButton(0);
    } else {
      menu.classList.remove('is-open');
      menuVisibilityTimer = setTimeout(function () {
        if (!menuOpen && transitionId === menuTransitionId)
          menu.hidden = true;
        menuVisibilityTimer = null;
      }, 180);
      if (savedFocus && typeof savedFocus.focus === 'function') {
        try { savedFocus.focus({ preventScroll: true }); }
        catch (error) { savedFocus.focus(); }
      }
    }
  }
  function keydown(event) {
    if (blockedUntilUp[event.code]) {
      stopKeyEvent(event);
      return;
    }
    if (menuOpen) {
      stopKeyEvent(event);
      if (event.repeat) return;
      if (event.code === 'Tab' || event.code === 'Escape') {
        blockedUntilUp[event.code] = true;
        setMenuOpen(false);
      } else if (event.code === 'ArrowDown' || event.code === 'ArrowRight') {
        var buttons = menu.querySelectorAll('button:not(:disabled)');
        var current = Array.prototype.indexOf.call(buttons, document.activeElement);
        focusMenuButton(current + 1);
      } else if (event.code === 'ArrowUp' || event.code === 'ArrowLeft') {
        var previousButtons = menu.querySelectorAll('button:not(:disabled)');
        var previous = Array.prototype.indexOf.call(previousButtons, document.activeElement);
        focusMenuButton(previous < 0 ? previousButtons.length - 1 : previous - 1);
      } else if ((event.code === 'Enter' || event.code === 'Space') &&
                 menu.contains(document.activeElement)) {
        document.activeElement.click();
      }
      return;
    }
    if (event.code === 'Tab') {
      stopKeyEvent(event);
      blockedUntilUp.Tab = true;
      setMenuOpen(true);
      return;
    }
    if (event.code) activeKeys[event.code] = { key: event.key, code: event.code };
  }
  function keyup(event) {
    if (menuOpen || blockedUntilUp[event.code]) {
      stopKeyEvent(event);
      delete blockedUntilUp[event.code];
      return;
    }
    delete activeKeys[event.code];
  }
  function keypress(event) {
    if (menuOpen) stopKeyEvent(event);
  }
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('keyup', keyup, true);
  window.addEventListener('keypress', keypress, true);

  function setStatus(message, isError) {
    var status = document.getElementById('gdMenuStatus');
    if (!status) return;
    if (statusTimer) clearTimeout(statusTimer);
    status.textContent = message;
    status.classList.toggle('error', !!isError);
    if (message && !isError) {
      statusTimer = setTimeout(function () {
        status.textContent = '';
        statusTimer = null;
      }, 3000);
    }
  }
  function setBusy(value) {
    busy = value;
    if (!menu) return;
    menu.setAttribute('aria-busy', value ? 'true' : 'false');
    menu.querySelectorAll('button').forEach(function (button) {
      button.disabled = value || button.getAttribute('data-current') === 'true';
    });
  }
  function songRecordName(key, database) {
    var value = String(key).replace(/\\/g, '/');
    var match;
    if (database === 'gdwasm_saves') {
      match = /^\/?AppData\/([^/]+\.mp3)$/i.exec(value);
    } else {
      match = /^(?:\/?AppData\/|(?:cur|prev):)([^/:]+\.mp3)$/i.exec(value);
    }
    return match ? match[1].toLowerCase() : null;
  }
  function deleteDownloadedSongRecords(database) {
    return openDatabase(database).then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx;
        var names = Object.create(null);
        try {
          tx = db.transaction('files', 'readwrite');
          var store = tx.objectStore('files');
          var request = store.getAllKeys();
          request.onsuccess = function () {
            var keys = request.result || [];
            for (var i = 0; i < keys.length; ++i) {
              var name = songRecordName(keys[i], database);
              if (!name) continue;
              names[name] = true;
              store.delete(keys[i]);
            }
          };
          request.onerror = function () {
            reject(request.error || new Error('Could not list downloaded songs.'));
          };
          tx.oncomplete = function () { resolve(Object.keys(names)); };
          tx.onerror = tx.onabort = function () {
            reject(tx.error || new Error('Could not delete downloaded songs.'));
          };
        } catch (error) {
          if (tx) try { tx.abort(); } catch (ignored) {}
          reject(error);
        }
      }).then(function (names) {
        db.close();
        return names;
      }, function (error) {
        db.close();
        throw error;
      });
    });
  }
  async function clearDownloadedSongs() {
    setBusy(true);
    try {
      var names = Object.create(null);
      var fs = window.Module && Module.FS;
      if (fs && fs.analyzePath && fs.analyzePath('/AppData').exists) {
        if (window.__gdInstallSongDeleteHook) window.__gdInstallSongDeleteHook();
        var entries = fs.readdir('/AppData');
        for (var i = 0; i < entries.length; ++i) {
          var filename = entries[i];
          if (filename === '.' || filename === '..' || !/\.mp3$/i.test(filename))
            continue;
          var path = '/AppData/' + filename;
          var stat = fs.lstat ? fs.lstat(path) : fs.stat(path);
          if (!fs.isFile(stat.mode)) continue;
          names[filename.toLowerCase()] = true;
          fs.unlink(path);
        }
      }
      var databases = ['gdwasm_saves', 'gdwasm_backup'];
      for (var dbIndex = 0; dbIndex < databases.length; ++dbIndex) {
        var removedNames = await deleteDownloadedSongRecords(databases[dbIndex]);
        for (var nameIndex = 0; nameIndex < removedNames.length; ++nameIndex)
          names[removedNames[nameIndex]] = true;
      }
      var count = Object.keys(names).length;
      alert('Deleted ' + count + ' downloaded song' +
        (count === 1 ? '.' : 's.'));
    } catch (error) {
      console.error('Could not clear downloaded songs:', error);
      alert('Could not clear downloaded songs.');
    } finally { setBusy(false); }
  }
  function currentResolution() {
    var params = new URLSearchParams(location.search);
    var resolution = params.get('res');
    if (resolution === null) resolution = params.get('quality');
    if (resolution === 'medium') resolution = 'med';
    if (resolution === 'low' || resolution === 'med' || resolution === 'high') return resolution;
    return navigator.deviceMemory > 0 && navigator.deviceMemory <= 4 ? 'low' : 'high';
  }
  function currentAntialiasing() {
    return new URLSearchParams(location.search).get('aa') === '1';
  }
  async function reloadWithParameter(name, value, setting) {
    setBusy(true);
    try {
      if (!window.__gdRuntimeReady || !window.__gdSavesRestored)
        throw new Error('The game is not ready to save.');
      if (typeof gdSaveTimer !== 'undefined' && gdSaveTimer) {
        clearTimeout(gdSaveTimer);
        gdSaveTimer = null;
      }
      await Promise.all([
        Promise.resolve(gdPersist()),
        Promise.resolve(performSave())
      ]);
      var target = new URL(location.href);
      if (name === 'res') target.searchParams.delete('quality');
      target.searchParams.set(name, value);
      window.__gdSkipBeforeUnloadSave = true;
      location.assign(target.href);
    } catch (error) {
      console.error('Could not save before changing ' + setting + ':', error);
      window.__gdSkipBeforeUnloadSave = false;
      setBusy(false);
      alert('Could not save progress before reloading.');
    }
  }
  function changeResolution(resolution) {
    return reloadWithParameter('res', resolution, 'resolution');
  }
  function changeAntialiasing(enabled) {
    return reloadWithParameter('aa', enabled ? '1' : '0', 'antialiasing');
  }
  function reportBug() {
    var baseUrl = 'https://github.com/Ale7208/Geometry-Dash-Webport/issues/new?template=bug-report.yml';
    var pageUrl = encodeURIComponent(window.location.href);
    var urlParams = encodeURIComponent(window.location.search);
    var url = baseUrl + '&page-url=' + pageUrl + '&url-parameters=' + urlParams;
    window.open(url, '_blank', 'noopener,noreferrer');
  }
  function openDatabase(name) {
    return new Promise(function (resolve, reject) {
      var request, settled = false;
      try { request = indexedDB.open(name, 1); }
      catch (error) { reject(error); return; }
      request.onupgradeneeded = function () {
        if (!request.result.objectStoreNames.contains('files'))
          request.result.createObjectStore('files');
      };
      request.onerror = function () {
        if (settled) return;
        settled = true;
        reject(request.error || new Error('Could not open the database.'));
      };
      request.onblocked = function () {
        if (settled) return;
        settled = true;
        reject(new Error('The database is busy.'));
      };
      request.onsuccess = function () {
        if (settled) { request.result.close(); return; }
        settled = true;
        resolve(request.result);
      };
    });
  }
  function readRecords(database, keys) {
    return openDatabase(database).then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx, values = Object.create(null), pending = keys.length, failed = false;
        try {
          tx = db.transaction('files', 'readonly');
          var store = tx.objectStore('files');
          keys.forEach(function (key) {
            var request = store.get(key);
            request.onsuccess = function () {
              values[key] = request.result;
              pending--;
            };
            request.onerror = function () {
              failed = true;
              reject(request.error || new Error('Could not read the data.'));
            };
          });
          tx.oncomplete = function () {
            if (!failed && pending === 0) resolve(values);
          };
          tx.onerror = tx.onabort = function () {
            if (failed) return;
            failed = true;
            reject(tx.error || new Error('Could not read the data.'));
          };
        } catch (error) {
          failed = true;
          reject(error);
        }
      }).then(function (values) {
        db.close();
        return values;
      }, function (error) {
        db.close();
        throw error;
      });
    });
  }
  function writeRecords(database, records) {
    return openDatabase(database).then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx;
        try {
          tx = db.transaction('files', 'readwrite');
          var store = tx.objectStore('files');
          Object.keys(records).forEach(function (key) {
            if (records[key] === undefined) store.delete(key);
            else store.put(records[key], key);
          });
          tx.oncomplete = resolve;
          tx.onerror = tx.onabort = function () {
            reject(tx.error || new Error('Could not write the data.'));
          };
        } catch (error) {
          if (tx) try { tx.abort(); } catch (ignored) {}
          reject(error);
        }
      }).then(function (value) {
        db.close();
        return value;
      }, function (error) {
        db.close();
        throw error;
      });
    });
  }
  function asBytes(value) {
    if (value instanceof ArrayBuffer) return new Uint8Array(value);
    if (ArrayBuffer.isView(value))
      return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    throw new Error('The save file is invalid.');
  }
  function encodeBase64(bytes) {
    var binary = '';
    for (var offset = 0; offset < bytes.length; offset += 0x8000)
      binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + 0x8000));
    return btoa(binary);
  }
  function decodeBase64(value) {
    if (typeof value !== 'string' ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value))
      throw new Error('Invalid Base64.');
    var binary;
    try { binary = atob(value); }
    catch (error) { throw new Error('Invalid Base64.'); }
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; ++i) bytes[i] = binary.charCodeAt(i);
    if (encodeBase64(bytes) !== value) throw new Error('Invalid Base64.');
    return bytes;
  }
  var saveKeys = {
    'CCGameManager.dat': 'AppData/CCGameManager.dat',
    'CCLocalLevels.dat': 'AppData/CCLocalLevels.dat'
  };
  var backupKeys = [
    'cur:CCGameManager.dat', 'prev:CCGameManager.dat',
    'cur:CCLocalLevels.dat', 'prev:CCLocalLevels.dat'
  ];
  function fileBytesFrom(value) {
    if (value === undefined || value === null)
      throw new Error('A save file is missing.');
    return asBytes(value);
  }
  async function exportProgress() {
    var names = Object.keys(saveKeys);
    var records = await readRecords('gdwasm_saves', names.map(function (name) {
      return saveKeys[name];
    }));
    var files = {};
    names.forEach(function (name) {
      files[name] = encodeBase64(fileBytesFrom(records[saveKeys[name]]));
    });
    var payload = {
      app: 'GeometryDashWebport',
      version: 1,
      exportedAt: new Date().toISOString(),
      files: files
    };
    var date = new Date();
    var datePart = date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
    var url = URL.createObjectURL(new Blob([JSON.stringify(payload)], {
      type: 'application/json'
    }));
    var link = document.createElement('a');
    link.href = url;
    link.download = 'geometry_dash_save_' + datePart + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function parseImport(text) {
    var data;
    try { data = JSON.parse(text); }
    catch (error) { throw new Error('Invalid JSON file.'); }
    var names = Object.keys(saveKeys);
    if (!data || data.app !== 'GeometryDashWebport' || data.version !== 1 ||
        !data.files || typeof data.files !== 'object' || Array.isArray(data.files))
      throw new Error('Unsupported save format.');
    var fileNames = Object.keys(data.files);
    if (fileNames.length !== names.length ||
        names.some(function (name) { return fileNames.indexOf(name) < 0; }))
      throw new Error('Invalid save files.');
    var decoded = {};
    names.forEach(function (name) {
      decoded[name] = decodeBase64(data.files[name]);
    });
    return decoded;
  }
  async function pauseSaves() {
    window.__gdProgressMutation = true;
    window.__gdSkipBeforeUnloadSave = true;
    if (typeof gdSaveTimer !== 'undefined' && gdSaveTimer) {
      clearTimeout(gdSaveTimer);
      gdSaveTimer = null;
    }
    try {
      if (window.Module && Module._gd_autosave_set) {
        if (GD_DEBUG)
          console.info('[save] _gd_autosave_set disabled; reason: progress operation');
        Module._gd_autosave_set(0);
      }
    } catch (error) {
      window.__gdProgressMutation = false;
      window.__gdSkipBeforeUnloadSave = false;
      throw error;
    }
    if (typeof gdSavePromise !== 'undefined' && gdSavePromise)
      await gdSavePromise;
  }
  function resumeSaves() {
    window.__gdProgressMutation = false;
    window.__gdSkipBeforeUnloadSave = false;
    updateGameAutosave('progress operation');
  }
  function reloadWithoutSaving() {
    window.__gdProgressMutation = true;
    window.__gdSkipBeforeUnloadSave = true;
    if (typeof gdSaveTimer !== 'undefined' && gdSaveTimer) {
      clearTimeout(gdSaveTimer);
      gdSaveTimer = null;
    }
    location.reload();
  }
  async function importProgress(file) {
    var decoded;
    try { decoded = parseImport(await file.text()); }
    catch (error) {
      var validationErrors = [
        'Unsupported save format.', 'Invalid save files.',
        'Invalid JSON file.', 'Invalid Base64.'
      ];
      setStatus(validationErrors.indexOf(error.message) >= 0 ? error.message :
        'Invalid or incompatible file.', true);
      return;
    }
    if (!confirm('Import this progress? Current data will be replaced.')) return;
    setBusy(true);
    try {
      await pauseSaves();
      var saveKeysList = Object.keys(saveKeys).map(function (name) {
        return saveKeys[name];
      });
      var oldSaves = await readRecords('gdwasm_saves', saveKeysList);
      var oldBackups = await readRecords('gdwasm_backup', backupKeys);
      var newSaves = {};
      var newBackups = {};
      Object.keys(saveKeys).forEach(function (name) {
        var bytes = decoded[name];
        newSaves[saveKeys[name]] = bytes.slice().buffer;
        newBackups['cur:' + name] = {
          bytes: bytes.slice().buffer,
          ts: Date.now()
        };
        newBackups['prev:' + name] = undefined;
      });
      try {
        await writeRecords('gdwasm_saves', newSaves);
        await writeRecords('gdwasm_backup', newBackups);
      } catch (error) {
        try {
          await writeRecords('gdwasm_saves', oldSaves);
          await writeRecords('gdwasm_backup', oldBackups);
        } catch (rollbackError) {
          throw new Error('Could not complete the import.');
        }
        throw error;
      }
      reloadWithoutSaving();
    } catch (error) {
      try { resumeSaves(); }
      catch (resumeError) { setStatus('Autosave could not be resumed.', true); }
      setBusy(false);
      setStatus('Could not import progress.', true);
    }
  }
  async function resetProgress() {
    if (!confirm('Delete game progress?')) return;
    if (!confirm('Confirm permanent deletion of game progress.')) return;
    setBusy(true);
    try {
      await pauseSaves();
      var saveKeysList = Object.keys(saveKeys).map(function (name) {
        return saveKeys[name];
      });
      var oldSaves = await readRecords('gdwasm_saves', saveKeysList);
      var oldBackups = await readRecords('gdwasm_backup', backupKeys);
      try {
        await writeRecords('gdwasm_saves', {
          'AppData/CCGameManager.dat': undefined,
          'AppData/CCLocalLevels.dat': undefined
        });
        await writeRecords('gdwasm_backup', {
          'cur:CCGameManager.dat': undefined,
          'prev:CCGameManager.dat': undefined,
          'cur:CCLocalLevels.dat': undefined,
          'prev:CCLocalLevels.dat': undefined
        });
      } catch (error) {
        try {
          await writeRecords('gdwasm_saves', oldSaves);
          await writeRecords('gdwasm_backup', oldBackups);
        } catch (rollbackError) {
          throw new Error('Could not complete the deletion.');
        }
        throw error;
      }
      reloadWithoutSaving();
    } catch (error) {
      try { resumeSaves(); }
      catch (resumeError) { setStatus('Autosave could not be resumed.', true); }
      setBusy(false);
      setStatus('Could not delete progress.', true);
    }
  }
  async function clearAssetCache() {
    if (!confirm('Clear the asset cache? Game progress will not be affected.')) return;
    setBusy(true);
    try {
      if (!window.caches) throw new Error('Cache API is unavailable.');
      await caches.delete('gdwasm-assets');
      setStatus('Cache cleared.');
    } catch (error) {
      setStatus('Could not clear the cache.', true);
    } finally { setBusy(false); }
  }
  function buildMenu() {
    var style = document.createElement('style');
    style.textContent = '#gdUtilityMenu{position:fixed;top:clamp(6px,1.4vmin,14px);right:clamp(6px,1.4vmin,14px);z-index:70;width:min(22.5em,calc(100vw - 2em));max-height:calc(100vh - 2em);max-height:calc(100dvh - 2em);overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box;padding:1.15em;background:rgba(15,15,18,.97);border:1px solid #34343a;border-radius:.67em;box-shadow:0 .67em 2.33em #0009;color:#ddd;font:clamp(7px,2.8vmin,12px)/1.45 monospace;opacity:0;pointer-events:none;transition:opacity .18s ease}#gdUtilityMenu.is-open{opacity:1;pointer-events:auto;transition-duration:.23s}#gdUtilityMenu[hidden]{display:none}#gdUtilityMenu,#gdUtilityMenu *{font-family:monospace!important}#gdUtilityMenu h2{margin:0 0 .83em;color:#eee;font:1em monospace}#gdUtilityMenu .gdMenuButtons{display:grid;gap:.5em}#gdUtilityMenu button{width:100%;padding:.58em .75em;border:1px solid #38383e;border-radius:.42em;background:#1b1b20;color:#ddd;text-align:left;font:inherit;cursor:pointer}#gdUtilityMenu button:hover:not(:disabled),#gdUtilityMenu button:focus-visible{background:#292930;border-color:#666;outline:none}#gdUtilityMenu button:disabled{opacity:.55;cursor:wait}#gdMenuHint{margin-top:.75em;color:#85858c;font-size:.83em}#gdMenuStatus{min-height:0;margin-top:0;color:#b9d8b9;font-size:.92em}#gdMenuStatus:not(:empty){margin-top:.67em}#gdMenuStatus.error{color:#ffaaaa}#gdMenuFile{display:none}';
    style.textContent += '#gdUtilityMenu button[aria-pressed="true"]{background:#292930;border-color:#777;color:#fff}';
    document.head.appendChild(style);
    menu = document.createElement('section');
    menu.id = 'gdUtilityMenu';
    menu.hidden = true;
    menu.setAttribute('data-noscramble', '');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-labelledby', 'gdMenuTitle');
    menu.setAttribute('aria-busy', 'false');
    var activeResolution = currentResolution();
    var antialiasingEnabled = currentAntialiasing();
    menu.innerHTML = '<div class="gdMenuButtons">' +
      '<button type="button" data-action="export">Export progress</button>' +
      '<button type="button" data-action="import">Import progress</button>' +
      '<button type="button" data-action="reset">Reset progress</button>' +
      '<button type="button" data-action="cache">Clear cache</button>' +
      '<button type="button" data-action="clear-songs">Clear songs</button>' +
      '<button type="button" data-action="report-bug">Report bug</button>' +
      '<button type="button" data-action="antialiasing" aria-pressed="' +
        (antialiasingEnabled ? 'true' : 'false') + '">Antialiasing: ' +
        (antialiasingEnabled ? 'On' : 'Off') + '</button>' +
      '<button type="button" data-action="resolution" data-resolution="low">Resolution: Low</button>' +
      '<button type="button" data-action="resolution" data-resolution="med">Resolution: Medium</button>' +
      '<button type="button" data-action="resolution" data-resolution="high">Resolution: High</button>' +
      '</div><div id="gdMenuHint">Tab or Esc to close</div>' +
      '<div id="gdMenuStatus" role="status" aria-live="polite"></div>' +
      '<input id="gdMenuFile" type="file" accept="application/json,.json"/>';
    menu.querySelectorAll('button[data-resolution]').forEach(function (button) {
      var selected = button.getAttribute('data-resolution') === activeResolution;
      button.setAttribute('data-current', selected ? 'true' : 'false');
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
      button.disabled = selected;
    });
    var title = document.createElement('h2');
    title.id = 'gdMenuTitle';
    title.textContent = 'Tools Menu';
    menu.insertBefore(title, menu.firstChild);
    document.body.insertBefore(menu, document.body.firstChild);
    menu.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-action]');
      if (!button || busy) return;
      var action = button.getAttribute('data-action');
      if (action === 'export') {
        setBusy(true);
        exportProgress().then(function () { setStatus('Exported.'); })
          .catch(function () { setStatus('Could not export progress.', true); })
          .then(function () { setBusy(false); });
      } else if (action === 'import') {
        document.getElementById('gdMenuFile').click();
      } else if (action === 'reset') {
        resetProgress();
      } else if (action === 'cache') {
        clearAssetCache();
      } else if (action === 'clear-songs') {
        if (confirm('Delete all downloaded songs? Your progress will not be affected.'))
          clearDownloadedSongs();
      } else if (action === 'report-bug') {
        reportBug();
      } else if (action === 'antialiasing') {
        var enabled = !currentAntialiasing();
        if (confirm('This will reload the page to apply the antialiasing change. ' +
            'Your progress will be saved first. Continue?'))
          changeAntialiasing(enabled);
      } else if (action === 'resolution') {
        var resolution = button.getAttribute('data-resolution');
        if (confirm('This will reload the page to apply the resolution change. ' +
            'Your progress will be saved first. Continue?'))
          changeResolution(resolution);
      }
    });
    document.getElementById('gdMenuFile').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (file) importProgress(file);
    });
    if (menuOpen) {
      menu.hidden = false;
      ++menuTransitionId;
      menu.offsetWidth;
      menu.classList.add('is-open');
      focusMenuButton(0);
    }
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', buildMenu, { once: true });
  else buildMenu();
})();
(function () {
  'use strict';
  var manifestPromise;
  var pending = Object.create(null);
  var maxJobs = 2;
  try {
    var q = new URLSearchParams(location.search).get('jobs');
    if (q) { var n = parseInt(q, 10); if (n >= 1 && n <= 8) maxJobs = n; }
  } catch (e) {  }
  var activeJobs = 0, jobWaiters = [];
  function acquire() {
    if (activeJobs < maxJobs) { activeJobs++; return Promise.resolve(); }
    return new Promise(function (resolve) { jobWaiters.push(resolve); });
  }
  function release() {
    activeJobs--;
    var next = jobWaiters.shift();
    if (next) { activeJobs++; next(); }
  }
  var assetCachePromise;
  function assetCache() {
    if (!assetCachePromise) {
      assetCachePromise = ('caches' in window ? caches.open('gdwasm-assets') : Promise.reject(0))
        .catch(function () { return null; });
    }
    return assetCachePromise;
  }
  var stallMs = 30000;
  var verifiedSha256 = Object.create(null);
  function readChunk(reader, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        reject(new Error('Asset transfer stalled for ' + Math.round(timeoutMs / 1000) + 's'));
      }, timeoutMs);
      reader.read().then(function (r) { clearTimeout(timer); resolve(r); },
                        function (e) { clearTimeout(timer); reject(e); });
    });
  }
  async function readAllBytes(body, timeoutMs, expectedSize, target, onBytes) {
    var reader = body.getReader();
    var out = target || (expectedSize ? new Uint8Array(expectedSize) : null);
    var parts = out ? null : [], total = 0;
    for (;;) {
      var next;
      try { next = await readChunk(reader, timeoutMs); }
      catch (e) { try { await reader.cancel(e); } catch (_) {} throw e; }
      if (next.done) break;
      if (out) {
        if (total + next.value.length > out.length) {
          try { await reader.cancel(); } catch (_) {}
          throw new Error('Asset is larger than expected');
        }
        out.subarray(total, total + next.value.length).set(next.value);
      } else parts.push(next.value);
      total += next.value.length;
      if (onBytes) onBytes(next.value.length);
    }
    if (out) {
      if (total !== out.length) throw new Error('Asset download was interrupted');
      return out;
    }
    var joined = new Uint8Array(total);
    for (var i = 0, off = 0; i < parts.length; i++) { joined.set(parts[i], off); off += parts[i].length; }
    return joined;
  }
  function watchdogStream(body, timeoutMs, onProgress) {
    var reader = body.getReader();
    return new ReadableStream({
      async pull(ctrl) {
        var next;
        try { next = await readChunk(reader, timeoutMs); }
        catch (e) { try { await reader.cancel(e); } catch (_) {} ctrl.error(e); return; }
        if (next.done) { ctrl.close(); return; }
        if (onProgress) onProgress(next.value.length);
        ctrl.enqueue(next.value);
      },
      cancel: function (reason) { try { return reader.cancel(reason); } catch (_) {} }
    });
  }
  function version() { return typeof GD_BUILD_ID === 'string' ? GD_BUILD_ID : 'dev'; }
  function manifest() {
    if (!manifestPromise) manifestPromise = fetch('gd_assets.json?v=' + version(), {cache: 'no-cache'})
      .then(function (r) { if (!r.ok) throw new Error('Asset manifest HTTP ' + r.status); return r.json(); })
      .then(function (m) { window.gdLoadManifestReady(m); return m; });
    return manifestPromise;
  }
  function report(kind, loaded, total) {
    if (typeof setAssetBar === 'function') setAssetBar(kind, loaded, total);
    if (window.Module) {
      Module.dataFileDownloads = Module.dataFileDownloads || {};
      Module.dataFileDownloads['gd_web.' + (kind === 'data' ? 'data' : 'wasm')] = {loaded: loaded, total: total};
    }
  }
  async function compressedResponse(entry, signal, attempt) {
    var cache = await assetCache();
    var r = null;
    var fromCache = false;
    var name = entry.url;
    try { name = entry.url.split('/').pop(); } catch (e) {}
    if (cache && !attempt) {
      try { r = await cache.match(REMOTE_URL+entry.url); fromCache = !!r; }
      catch (e) { r = null; gdLogSafe('error: ' + name + ' - ' + (e && e.message ? e.message : String(e))); }
      window.gdLoadCacheEvent(entry.url, !!r);
    }
    if (!r) {
      r = await __gdFetchWithRawFallback(entry.url, {cache: attempt ? 'reload' : 'force-cache', signal: signal}, false);
      if (!r.ok) throw new Error(entry.url + ': HTTP ' + r.status);
      if (!r.body) throw new Error('This browser cannot stream game assets.');
      if (cache) {
        var put = cache.put(REMOTE_URL+entry.url, r.clone());
        if (put && put.catch) put.catch(function (e) {
          gdLogSafe('error: ' + name + ' - ' + (e && e.message ? e.message : String(e)));
        });
      }
    }
    var body = r.headers.get('Content-Encoding') === 'gzip' ? r.body
      : r.body.pipeThrough(new DecompressionStream('gzip'));
    var resp = new Response(body, {headers: {'Content-Type': 'application/wasm'}});
    resp.gdFromCache = fromCache;
    return resp;
  }
  async function retry(operation, signal, retryable) {
    for (var attempt = 0; ; attempt++) {
      try { return await operation(attempt); }
      catch (e) {
        if (signal && signal.aborted) throw e;
        if (attempt >= 4) throw e;
        if (retryable && !retryable(e)) throw e;
        await new Promise(function (resolve) { setTimeout(resolve, 400 * (attempt + 1)); });
      }
    }
  }
  function isNetworkError(e) {
    var msg = String(e && e.message || e);
    return /Network error|Failed to read|ERR_|fetch|aborted|stream|stalled|interrupted/i.test(msg);
  }
  async function data(url, expectedSize) {
    if (typeof DecompressionStream === 'undefined') return rawData(url, expectedSize);
    var m = await manifest();
    if (m.data.size !== expectedSize) throw new Error('Game files belong to different builds. Reload to update.');
    var out = new Uint8Array(expectedSize);
    var controller = new AbortController();
    var index = 0, loaded = 0;
    async function worker() {
      while (index < m.data.chunks.length) {
        var chunk = m.data.chunks[index++];
        var chunkName = chunk.url;
        try { chunkName = chunk.url.split('/').pop(); } catch (e) {}
        var bytes;
        try {
          bytes = await retry(async function (attempt) {
            await acquire();
            try {
              var response = await compressedResponse(chunk, controller.signal, attempt);
              var fromCache = response.gdFromCache;
              var chunkOut = out.subarray(chunk.offset, chunk.offset + chunk.size);
              await readAllBytes(response.body, stallMs, chunk.size, chunkOut);
              if (window.crypto && crypto.subtle && !verifiedSha256[chunk.sha256]) {
                var digest = new Uint8Array(await crypto.subtle.digest('SHA-256', chunkOut));
                var hex = Array.from(digest, function (v) { return v.toString(16).padStart(2, '0'); }).join('');
                if (hex !== chunk.sha256) throw new Error('Corrupt asset: ' + chunk.url);
                verifiedSha256[chunk.sha256] = true;
              }
              if (!fromCache) gdLogSafe('downloaded: ' + chunkName + ' (' + formatBytes(chunk.size) + ')');
              return chunkOut;
            } finally { release(); }
          }, controller.signal);
        } catch (e) {
          gdLogSafe('error: ' + chunkName + ' - ' + (e && e.message ? e.message : String(e)));
          throw e;
        }
        if (bytes.buffer !== out.buffer || bytes.byteOffset !== chunk.offset)
          out.set(bytes, chunk.offset);
        loaded += bytes.length;
        report('data', loaded, expectedSize);
        window.gdLoadDownloadProgress('data', bytes.length, expectedSize);
      }
    }
    try { await Promise.all([worker(), worker()]); }
    catch (e) { controller.abort(); throw e; }
    return out.buffer;
  }
  async function rawData(url, expectedSize) {
    await acquire();
    try {
      var r = await __gdFetchWithRawFallback(url, {cache: 'force-cache'}, false);
      if (!r.ok) throw new Error('Game data HTTP ' + r.status);
      var out = new Uint8Array(expectedSize), offset = 0;
      var reader = r.body.getReader();
      for (;;) {
        var next = await reader.read();
        if (next.done) break;
        if (offset + next.value.length > out.length) throw new Error('Game data has the wrong size.');
        out.set(next.value, offset); offset += next.value.length;
        report('data', offset, expectedSize);
      }
      if (offset !== expectedSize) throw new Error('Game data download was interrupted.');
      return out.buffer;
    } finally { release(); }
  }
  var wasmModulePromise;
  function wasmFilenameFromManifest(m) {
    try { return new URL(m.wasm.url, document.baseURI).pathname.split('/').pop(); } catch (e) { return m.wasm.url.split('/').pop(); }
  }
  async function cleanupOldWasmCache(currentFilename) {
    var cache = await assetCache();
    if (!cache) return;
    try {
      var keys = await cache.keys();
      var hasCurrent = false;
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var url = typeof key === 'string' ? key : key.url;
        var filename = url.split('/').pop();
        if (filename === currentFilename) { hasCurrent = true; break; }
      }
      if (!hasCurrent) return;
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var url = typeof key === 'string' ? key : key.url;
        var filename = url.split('/').pop();
        if (/^wasm-[a-f0-9]{20,}\.gz$/.test(filename) && filename !== currentFilename) {
          await cache.delete(key);
        }
      }
    } catch (e) { /* ignore cleanup errors */ }
  }
  function loadWasmModule(m) {
    if (!wasmModulePromise) wasmModulePromise = retry(async function (attempt) {
      await acquire();
      var released = false;
      var currentWasmFilename = wasmFilenameFromManifest(m);
      function finish() { if (!released) { released = true; release(); } }
      try {
        var r;
        if (typeof DecompressionStream === 'undefined') {
          r = await __gdFetchWithRawFallback('gd_web.wasm?v=' + version(), {cache: attempt ? 'reload' : 'force-cache'}, false);
          if (!r.ok) throw new Error('Game WASM HTTP ' + r.status);
        } else r = await compressedResponse(m.wasm, undefined, attempt);
        var loaded = 0;
        var stream = watchdogStream(r.body, stallMs, function (n) {
          loaded += n; report('wasm', loaded, m.wasm.size);
          window.gdLoadDownloadProgress('wasm', n, m.wasm.size);
          if (loaded >= m.wasm.size) { finish(); }
        });
        window.gdLoadCompileStart();
        var module = await WebAssembly.compileStreaming(new Response(stream, {
          headers: {'Content-Type': 'application/wasm'}
        }));
        window.gdLoadCompileDone();
        finish();
        await cleanupOldWasmCache(currentWasmFilename);
        return module;
      } catch (e) {
        try { if (window.gdLoadWasmRetry) window.gdLoadWasmRetry(); } catch (_) {}
        finish(); throw e;
      }
    }, undefined, isNetworkError).catch(function (e) {
      wasmModulePromise = null;
      throw e;
    });
    return wasmModulePromise;
  }
  async function wasm(imports, success) {
    var m = await manifest();
    var module = await loadWasmModule(m);
    var instance = await WebAssembly.instantiate(module, imports);
    report('wasm', m.wasm.size, m.wasm.size);
    success(instance, module);
  }
  var preloadedDataPromise = null;
  function preloadAssets(m) {
    if (!preloadedDataPromise) {
      preloadedDataPromise = data('gd_web.data?v=' + version(), m.data.size).catch(function (e) {
        fail(e);
        throw e;
      });
      preloadedDataPromise.catch(function () {});
    }
    loadWasmModule(m).catch(fail);
  }
  function fail(e) {
    console.error(e);
    var el = document.getElementById('errOverlay');
    if (el) { el.textContent = 'Could not load the game: ' + e.message + '. Reload to retry; completed chunks stay cached.'; el.classList.add('on'); }
  }
  window.GDAssets = {
    loadScript: async function () {
      var m = await manifest();
      if (m.game && m.game.gameVersion && m.game.steamBuild) {
        var badge = document.getElementById('version');
        if (badge) {
          badge.textContent = 'GD ' + m.game.gameVersion + ' · Steam ' + m.game.steamBuild + ' · Port ' + String(m.build || 'dev').slice(0, 8);
          badge.title = 'Port package ' + (m.build || 'dev');
        }
      }
      await acquire();
      try {
        var responsePromise = typeof DecompressionStream === 'undefined'
          ? __gdFetchWithRawFallback('gd_web.js?v=' + version(), {cache: 'force-cache'}, false)
          : compressedResponse(m.loader);
        preloadAssets(m);
        var response = await responsePromise;
        if (!response.ok) throw new Error('Game script HTTP ' + response.status);
        var bytes = await readAllBytes(response.body, stallMs);
        return new TextDecoder('utf-8').decode(bytes);
      } finally { release(); }
    },
    loadData: function (url, size) {
      var consumedPreload = null;
      if (!pending[url]) {
        consumedPreload = preloadedDataPromise;
        var source = consumedPreload || data(url, size);
        pending[url] = source.catch(function (e) {
          delete pending[url];
          if (consumedPreload) {
            if (preloadedDataPromise === consumedPreload)
              preloadedDataPromise = null;
          } else fail(e);
          throw e;
        });
      }
      return pending[url].then(function (result) {
        delete pending[url];
        if (consumedPreload && preloadedDataPromise === consumedPreload)
          preloadedDataPromise = null;
        return result;
      });
    },
    instantiateWasm: function (imports, success) { wasm(imports, success).catch(fail); return {}; },
    fail: fail
  };
})();