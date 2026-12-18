var consoleEl = document.getElementById('console');
var gdParams = new URLSearchParams(location.search);
var gdResParam = gdParams.get('res');
if (gdResParam === null) gdResParam = gdParams.get('quality');
var gdResKey = gdResParam === null ? '' : String(gdResParam).toLowerCase();
var gdLowMemory = gdResKey === 'low' || (gdResKey !== 'high' && navigator.deviceMemory > 0 && navigator.deviceMemory <= 4);
var gdCanvas = document.getElementById('canvas');
/* ?res= render-buffer scale. The engine reads the canvas size once at boot, so
   this has to be applied here; changing it later re-zooms and cuts off the
   level. Resolution keywords map to these sizes: low=1280x720,
   med=1440x810, high=1920x1080. */
if (gdResParam) {
var gdResScale = gdResKey === 'low' ? 2 / 3
: gdResKey === 'med' || gdResKey === 'medium' ? 0.75
: gdResKey === 'high' ? 1
: gdResKey === 'auto' || gdResKey === 'default' ? 0
: parseFloat(gdResParam);
if (isFinite(gdResScale) && gdResScale > 0) {
var gdScale = Math.min(1, Math.max(0.25, gdResScale));
gdCanvas.width = Math.max(2, 2 * Math.round(1920 * gdScale / 2));
gdCanvas.height = Math.max(2, 2 * Math.round(1080 * gdScale / 2));
gdLowMemory = false;
}
}
if (gdLowMemory) {
gdCanvas.width = 1280; gdCanvas.height = 720;
}

var GD_DEBUG = /[?&]debug(=|&|$)/.test(location.search);
var GD_PERF = /[?&]perf(=|&|$)/.test(location.search);
if (GD_DEBUG) {
try { Error.stackTraceLimit = 400; } catch (e) {}
}
if (!GD_DEBUG) {
try { console.log = console.info = console.debug = function () {}; }
catch (e) {}
consoleEl.style.display = 'none';
}
var logQueue = [], logScheduled = false;
window.gdLogRaw = [];
var GD_LOG_DOM_MAX = 500;
window.gdLogDump = function () { return window.gdLogRaw.join('\n'); };
function flushLog() {
logScheduled = false;
if (!logQueue.length) return;
var frag = document.createDocumentFragment();
for (var i = 0; i < logQueue.length; i++) {
var line = document.createElement('div');
line.textContent = logQueue[i];
frag.appendChild(line);
}
logQueue = [];
var nearBottom =
consoleEl.scrollHeight - consoleEl.scrollTop - consoleEl.clientHeight < 40;
consoleEl.appendChild(frag);
while (consoleEl.childNodes.length > GD_LOG_DOM_MAX)
consoleEl.removeChild(consoleEl.firstChild);
if (nearBottom) consoleEl.scrollTop = consoleEl.scrollHeight;
}
var seenDep = Object.create(null);
var QUIET = ['[frame]', '[webgl]', '[io]', '[tex]', '[pngc]',
'[pngd]', '[fmtf]', '[sink]', '[htb]', '[disp]', '[rawin]',
'[touch]', '[cte]', '[list]', '[drs]', '[tex2]'];
function isQuiet(str) {
for (var i = 0; i < QUIET.length; ++i) {
if (str.lastIndexOf(QUIET[i], 0) === 0) return true;
}
return false;
}
function say(s) {
if (!GD_DEBUG) return;
var str = String(s);
if (/[?&]hostlog(=|&|$)/.test(location.search) &&
    /^\[(autosave|zlib|persist|thread|gd)\]/.test(str))
fetch('__debug_log', {method: 'POST', body: str, keepalive: true}).catch(function () {});
if (!isQuiet(str)) console.log(s);
if (str.indexOf('dependency: ') === 0 ||
str.indexOf('still waiting on run dependencies') === 0 ||
str === '(end of list)') {
if (seenDep[str]) return;
seenDep[str] = 1;
}
window.gdLogRaw.push(str);
if (window.gdLogRaw.length > 10000)
window.gdLogRaw.splice(0, 2000);
logQueue.push(str);
if (!logScheduled) {
logScheduled = true;
requestAnimationFrame(flushLog);
}
}
var gdProg = 0, gdProgDone = false;
var gdProgressTimer = null;
function gdStopBackgroundWork() {
if (GD_PERF || GD_DEBUG) return;
if (gdProgressTimer !== null) {
clearInterval(gdProgressTimer);
gdProgressTimer = null;
}
if (window.__gdStopSc400Observer) window.__gdStopSc400Observer();
}
var gdAssetDone = { wasm: false, data: false };
var gdAssetsFell = false;
var wasmFill = document.getElementById('wasmFill');
var dataFill = document.getElementById('dataFill');
var wasmPct = document.getElementById('wasmPct');
var dataPct = document.getElementById('dataPct');
var wasmLabel = document.getElementById('wasmLabel');
var dataLabel = document.getElementById('dataLabel');
var bootFill = document.getElementById('bootFill');
var bootPct = document.getElementById('bootPct');
function gdFmtSize(n) {
if (!n) return '0 MB';
if (n < 1048576) return Math.round(n / 1024) + ' KB';
return (n / 1048576).toFixed(1) + ' MB';
}
var GD_SIZE_HINT = { wasm: 123481510, data: 322237583 };
var GD_BUILD_ID = '9274beaaad27e3fbd46ebce7';
var GD_ASSET_CACHE = 'gdwasm-assets';
function gdClearCache() {
if (!confirm('Clear saved progress and login on this site?\n' +
'The game reloads afterwards.'))
return;
try {
if (Module && Module._gd_autosave_set) {
if (GD_DEBUG)
console.info('[save] _gd_autosave_set disabled; reason: progress operation');
Module._gd_autosave_set(0);
}
}
catch (e) {}
var jobs = [];
if (window.caches) jobs.push(caches.delete(GD_ASSET_CACHE));
jobs.push(new Promise(function (res) {
try {
var r = indexedDB.deleteDatabase('gdwasm_saves');
r.onsuccess = r.onerror = r.onblocked = function () { res(); };
} catch (e) { res(); }
}));
jobs.push(new Promise(function (res) {
try {
var r = indexedDB.deleteDatabase('gdwasm_backup');
r.onsuccess = r.onerror = r.onblocked = function () { res(); };
} catch (e) { res(); }
}));
try {
localStorage.removeItem('gdWasmSize');
localStorage.removeItem('gdDataSize');
} catch (e) {}
clearLegacyBackupKeys();
Promise.all(jobs).then(function () { location.reload(); },
function () { location.reload(); });
}
async function gdPersist() {
try {
if (!navigator.storage ||
typeof navigator.storage.persisted !== 'function' ||
typeof navigator.storage.persist !== 'function') return;
if (await navigator.storage.persisted()) return;
await navigator.storage.persist();
} catch (e) {
console.warn('Failed to request persistent storage:', e);
}
}
function gdBackupSpecs() {
return [
{ name: 'CCGameManager.dat', key: 'AppData/CCGameManager.dat' },
{ name: 'CCLocalLevels.dat', key: 'AppData/CCLocalLevels.dat' }
];
}
function clearLegacyBackupKeys() {
try {
var keys = [];
for (var i = 0; i < localStorage.length; ++i) {
var key = localStorage.key(i);
if (key && (key.indexOf('gd_bak_') === 0 ||
key.indexOf('gd_bak_ts_') === 0 ||
key.indexOf('gd_bak_prev_') === 0))
keys.push(key);
}
for (var j = 0; j < keys.length; ++j) localStorage.removeItem(keys[j]);
} catch (e) {
console.warn('Failed to clear legacy local backups:', e);
}
}
clearLegacyBackupKeys();
function gdProfileName(key) {
var normalized = normalizeSaveKey(key);
for (var i = 0, specs = gdBackupSpecs(); i < specs.length; ++i)
if (normalized === specs[i].key) return specs[i].name;
return null;
}
function openBackupDatabase() {
return new Promise(function (resolve, reject) {
var request, settled = false;
try {
request = indexedDB.open('gdwasm_backup', 1);
} catch (e) {
reject(e);
return;
}
request.onupgradeneeded = function () {
if (!request.result.objectStoreNames.contains('files'))
request.result.createObjectStore('files');
};
request.onerror = function () {
if (settled) return;
settled = true;
reject(request.error || new Error('Backup database open failed'));
};
request.onblocked = function () {
if (settled) return;
settled = true;
reject(new Error('Backup database open blocked'));
};
request.onsuccess = function () {
if (settled) {
request.result.close();
return;
}
settled = true;
resolve(request.result);
};
});
}
function backupRecord(value) {
if (!value || !value.bytes) return null;
var bytes = value.bytes instanceof ArrayBuffer
? new Uint8Array(value.bytes)
: (ArrayBuffer.isView(value.bytes)
? new Uint8Array(value.bytes.buffer, value.bytes.byteOffset,
value.bytes.byteLength) : null);
var timestamp = Number(value.ts);
if (!bytes || !bytes.length || !isFinite(timestamp) || timestamp <= 0)
return null;
return { bytes: bytes, timestamp: timestamp };
}
async function readBackupRecord(db, key) {
try {
var tx = db.transaction('files', 'readonly');
return backupRecord(await idbRequestResult(tx,
tx.objectStore('files').get(key)));
} catch (e) {
console.warn('Failed to read backup record ' + key + ':', e);
return null;
}
}
function backupBytesEqual(left, right) {
if (left.length !== right.length) return false;
for (var i = 0; i < left.length; ++i)
if (left[i] !== right[i]) return false;
return true;
}
async function storeIndexedBackup(name, bytes) {
var db;
try {
db = await openBackupDatabase();
await new Promise(function (resolve, reject) {
var tx, settled = false;
function fail(error) {
if (settled) return;
settled = true;
reject(error);
}
try {
tx = db.transaction('files', 'readwrite');
var store = tx.objectStore('files');
var request = store.get('cur:' + name);
request.onerror = function () {
fail(request.error || new Error('Backup record read failed'));
};
request.onsuccess = function () {
try {
var current = backupRecord(request.result);
if (current && backupBytesEqual(bytes, current.bytes)) return;
var timestamp = Date.now();
if (current) {
store.put({ bytes: current.bytes.slice().buffer, ts: current.timestamp },
'prev:' + name);
}
store.put({ bytes: bytes.slice().buffer, ts: timestamp },
'cur:' + name);
} catch (e) {
try { tx.abort(); } catch (e2) {}
fail(e);
}
};
tx.oncomplete = function () {
if (settled) return;
settled = true;
resolve();
};
tx.onerror = function () {
fail(tx.error || new Error('Backup transaction failed'));
};
tx.onabort = function () {
fail(tx.error || new Error('Backup transaction aborted'));
};
} catch (e) {
fail(e);
}
});
} catch (e) {
console.warn('Failed to save backup for ' + name + ':', e);
} finally {
if (db) db.close();
}
}
function gdBackupIsBlockedByFs(name, bytes, timestamp) {
var path = '/AppData/' + name, stat;
try {
stat = Module.FS.stat(path);
} catch (e) {
return false;
}
if (stat.size > bytes.length) return true;
var modified = Number(stat.mtime) || 0;
if (stat.size > 0) {
if (!modified || !timestamp) return true;
if (modified < 1000000000000) modified *= 1000;
return modified > timestamp;
}
return false;
}
async function restoreBackupFiles(db, keys) {
var backupDb;
try {
backupDb = await openBackupDatabase();
} catch (e) {
console.warn('Failed to open backup database:', e);
return;
}
try {
var specs = gdBackupSpecs();
for (var i = 0; i < specs.length; ++i) {
var spec = specs[i], dbKey = null;
for (var ki = 0; ki < keys.length; ++ki) {
if (normalizeSaveKey(keys[ki]) === spec.key) {
dbKey = keys[ki];
break;
}
}
var saved;
if (dbKey !== null) {
try {
var readTx = db.transaction('files', 'readonly');
saved = await idbRequestResult(readTx,
readTx.objectStore('files').get(dbKey));
} catch (e) {
console.warn('Failed to check saved profile ' + spec.name + ':', e);
continue;
}
var savedLength = saved && (saved.byteLength ||
(ArrayBuffer.isView(saved) && saved.byteLength)) || 0;
if (savedLength > 0) continue;
}
var backup = await readBackupRecord(backupDb, 'cur:' + spec.name);
if (!backup) backup = await readBackupRecord(backupDb, 'prev:' + spec.name);
if (!backup) continue;
var timestamp = backup.timestamp;
if (gdBackupIsBlockedByFs(spec.name, backup, timestamp)) {
persistDebug('kept newer or larger virtual FS file ' + spec.name);
continue;
}
try {
var writeTx = db.transaction('files', 'readwrite');
await idbRequestResult(writeTx,
writeTx.objectStore('files').put(backup.bytes.slice().buffer,
dbKey || spec.key));
if (dbKey === null) keys.push(spec.key);
say('[persist] restored local backup ' + spec.name +
' (' + backup.bytes.length + ' bytes)');
} catch (e) {
console.error('Failed to restore local backup ' + spec.name + ':', e);
}
}
} catch (e) {
console.warn('Failed to restore backup database records:', e);
} finally {
backupDb.close();
}
}
function gdSizeHint(which) {
return which === 'wasm' ? GD_SIZE_HINT.wasm : GD_SIZE_HINT.data;
}
function gdLearnedSize(which) {
if (!gdLearnedSizes) gdLearnedSizes = { wasm: null, data: null };
if (gdLearnedSizes[which] !== null) return gdLearnedSizes[which];
try {
gdLearnedSizes[which] = Number(localStorage.getItem(
which === 'wasm' ? 'gdWasmSize' : 'gdDataSize')) || 0;
} catch (e) { gdLearnedSizes[which] = 0; }
return gdLearnedSizes[which];
}
var gdLearnedSizes = null;
var gdAssetLastUpdate = { wasm: 0, data: 0 };
var gdAssetPending = Object.create(null);
var gdAssetTimers = Object.create(null);
function renderAssetBar(which, loaded, total) {
var fill = which === 'wasm' ? wasmFill : dataFill;
var pctEl = which === 'wasm' ? wasmPct : dataPct;
var label = which === 'wasm' ? wasmLabel : dataLabel;
if (!fill) return;
var name = which === 'wasm' ? 'WASM' : 'DATA';
var learned = gdLearnedSize(which);
var hint = gdSizeHint(which);
var known = hint > 0 ? hint
: (learned > 0 ? learned : (total > 0 ? total : 0));
var exact = known > 0;
if (label) {
var fallback = which === 'wasm' ? 110 * 1024 * 1024 : 320 * 1024 * 1024;
label.textContent = name + ' (' + (exact ? '' : '~') +
gdFmtSize(known > 0 ? known : fallback) + ')';
}
var p;
if (known > 0) {
p = Math.min(100, loaded / known * 100);
} else {
var est = which === 'wasm' ? 110 * 1024 * 1024 : 320 * 1024 * 1024;
p = Math.min(95, loaded / est * 95);
}
fill.style.width = p.toFixed(1) + '%';
if (loaded <= 0) pctEl.textContent = '0%';
else if (known > 0) {
pctEl.textContent = p.toFixed(0) + '% (' + gdFmtSize(loaded) + ')';
} else {
pctEl.textContent = gdFmtSize(loaded);
}
if (known > 0 && loaded >= known) {
gdAssetDone[which] = true;
gdLearnedSizes[which] = Math.max(loaded, known);
try {
localStorage.setItem(which === 'wasm' ? 'gdWasmSize' : 'gdDataSize',
String(Math.max(loaded, known)));
} catch (e) {}
}
if (gdAssetDone.wasm && gdAssetDone.data) assetsDone();
}
function setAssetBar(which, loaded, total) {
if (which !== 'wasm' && which !== 'data') return;
var now = performance.now();
var last = gdAssetLastUpdate[which];
var known = gdSizeHint(which) || gdLearnedSize(which) || total;
var finalUpdate = total > 0 && loaded >= total ||
known > 0 && loaded >= known;
if (finalUpdate || now - last >= 100) {
if (gdAssetTimers[which]) {
clearTimeout(gdAssetTimers[which]);
gdAssetTimers[which] = null;
}
gdAssetPending[which] = null;
gdAssetLastUpdate[which] = now;
renderAssetBar(which, loaded, total);
return;
}
gdAssetPending[which] = { loaded: loaded, total: total };
if (gdAssetTimers[which]) return;
gdAssetTimers[which] = setTimeout(function () {
gdAssetTimers[which] = null;
var pending = gdAssetPending[which];
gdAssetPending[which] = null;
if (!pending) return;
gdAssetLastUpdate[which] = performance.now();
renderAssetBar(which, pending.loaded, pending.total);
}, Math.max(0, 100 - (now - last)));
}
function forceAssetsDone() {
gdAssetDone.wasm = true;
gdAssetDone.data = true;
setAssetBar('wasm', 1, 1);
setAssetBar('data', 1, 1);
assetsDone();
}
function assetsDone() {
if (gdAssetsFell) return;
gdAssetsFell = true;
var bars = document.getElementById('bars');
var boot = document.getElementById('bootbars');
if (bars) bars.classList.add('fall');
setTimeout(function () {
if (bars) bars.style.display = 'none';
if (boot) boot.classList.add('on');
}, 520);
}
function bootDone() {
var boot = document.getElementById('bootbars');
if (!boot || boot.classList.contains('done')) return;
boot.classList.add('done');
setTimeout(function () { boot.style.display = 'none'; }, 520);
}
function setProgress(p, exact) {
if (gdProgDone && p < 100) return;
p = Math.max(0, Math.min(100, p));
if (p < gdProg && !exact) return;
gdProg = p;
if (bootFill) bootFill.style.width = p.toFixed(1) + '%';
if (bootPct) bootPct.textContent = p.toFixed(0) + '%';
if (p >= 100) { gdProgDone = true; bootDone(); }
}
function resetProgress() {
gdProgDone = false;
gdProg = 0;
gdAssetsFell = false;
gdAssetDone = { wasm: false, data: false };
var bars = document.getElementById('bars');
var boot = document.getElementById('bootbars');
if (bars) { bars.style.display = ''; bars.classList.remove('fall'); }
if (boot) { boot.classList.remove('on'); boot.classList.remove('done'); }
setAssetBar('wasm', 0, gdLearnedSize('wasm'));
setAssetBar('data', 0, gdLearnedSize('data'));
if (bootFill) bootFill.style.width = '0%';
if (bootPct) bootPct.textContent = '0%';
}
window.gdFirstFrame = function () {
forceAssetsDone();
setProgress(100);
};
var gdSaveTimer = null;
var gdLastSave = 0;
var gdSavePromise = null;
var gdSavePending = false;
var gdDeferredLevelSave = false;
function updateGameAutosave(reason) {
if (window.Module && Module._gd_autosave_set) {
var enabled = !/[?&]noauto(?:=|&|$)/.test(location.search) &&
!window.__gdProgressMutation && window.gdInLevel !== true;
if (GD_DEBUG)
console.info('[save] _gd_autosave_set ' + (enabled ? 'enabled' : 'disabled') +
'; reason: ' + reason);
Module._gd_autosave_set(enabled ? 1 : 0);
}
}
function performSave() {
try {
if (Module._gd_request_save) Module._gd_request_save();
} catch (e) { console.error('Failed to save progress:', e); }
if (gdSavePromise) {
gdSavePending = true;
return gdSavePromise;
}
function runSave() {
gdSavePending = false;
gdSavePromise = saveAppData().then(function () {
gdLastSave = Date.now();
}, function (e) {
console.error('Failed to save AppData:', e);
}).then(function () {
gdSavePromise = null;
if (gdSavePending) return runSave();
});
return gdSavePromise;
}
return runSave();
}
function scheduleSave(now, allowInLevel) {
if (window.__gdProgressMutation || !window.__gdRuntimeReady ||
    !window.__gdSavesRestored) return;
if (!allowInLevel && window.gdInLevel === true) {
if (!gdDeferredLevelSave) {
gdDeferredLevelSave = true;
if (GD_DEBUG) console.info('[save] Deferred automatic save while in a level');
}
if (gdSaveTimer) {
clearTimeout(gdSaveTimer);
gdSaveTimer = null;
}
return;
}
if (gdSaveTimer) clearTimeout(gdSaveTimer);
gdSaveTimer = setTimeout(function () {
gdSaveTimer = null;
if (!allowInLevel && window.gdInLevel === true) {
scheduleSave(false);
return;
}
if (!now && Date.now() - gdLastSave < 180000) return;
if (now && gdDeferredLevelSave) {
gdDeferredLevelSave = false;
if (GD_DEBUG) console.info('[save] Executing deferred save after leaving the level');
}
performSave();
}, now ? 0 : 4000);
}
window.addEventListener('gd-inlevel', function () {
updateGameAutosave(window.gdInLevel === true ? 'level entry' : 'level exit');
if (window.gdInLevel !== true && gdDeferredLevelSave)
scheduleSave(true, false);
});
document.addEventListener('visibilitychange', function () {
if (document.hidden) scheduleSave(true, true);
});
function gdProgressTick() {
if (!window.__gdLoadStarted || gdProgDone) return;
if (!gdAssetsFell) {
var df = Module.dataFileDownloads;
if (df) {
for (var k in df) {
var e = df[k];
var which = /wasm/i.test(k) ? 'wasm'
: (/\.data/i.test(k) ? 'data' : null);
if (which) setAssetBar(which, e.loaded || 0, e.total || 0);
}
}
} else if (gdProg < 78) {
setProgress(gdProg + 0.35);
}
}
gdProgressTimer = setInterval(gdProgressTick, 200);
document.addEventListener('visibilitychange', function () {
if (!document.hidden) gdProgressTick();
});
(function () {
var fpsEl = document.getElementById('fpsval');
var perfOverlay;
var benchmarkButton, benchmarkResult;
if (GD_PERF) {
perfOverlay = document.createElement('div');
perfOverlay.id = 'gdPerfOverlay';
perfOverlay.style.cssText = 'position:fixed;top:env(safe-area-inset-top,0px);left:0;right:0;z-index:35;box-sizing:border-box;padding:3px 6px;background:rgba(0,0,0,.65);color:#ddd;font:10px/1.35 monospace;text-align:center;pointer-events:none';
perfOverlay.textContent = '-- fps';
document.body.appendChild(perfOverlay);
benchmarkButton = document.createElement('button');
benchmarkButton.textContent = '20s test';
benchmarkButton.disabled = true;
benchmarkButton.title = 'Measure gameplay FPS, frame pacing and queued input for 20 seconds. Keep the game focused.';
benchmarkButton.style.cssText = 'font:12px monospace;color:#ccc;background:#0a0a0a;border:1px solid #2a2a2a;border-radius:4px;padding:4px 8px;cursor:pointer';
benchmarkResult = document.createElement('span');
benchmarkResult.id = 'benchmarkResult';
benchmarkResult.style.fontSize = '11px';
document.getElementById('midbar').appendChild(benchmarkButton);
document.getElementById('midbar').appendChild(benchmarkResult);
benchmarkButton.addEventListener('click', function () {
if (!Module.gdBeginBenchmark) return;
benchmarkResult.textContent = '';
Module.gdBeginBenchmark(20000);
Module.canvas.focus({preventScroll:true});
});
}
var lastT = performance.now(), lastN = 0, primed = false;
function tick(now) {
if (now - lastT >= 500) {
if (!window.__gdRuntimeReady) {
lastT = now;
requestAnimationFrame(tick);
return;
}
var n = 0;
if (benchmarkButton) {
var result = Module.gdBenchmark;
benchmarkButton.disabled = !Module.gdBeginBenchmark || !!(result && result.running);
benchmarkButton.textContent = result && result.running ? 'Testing '+Math.max(0,20-Math.floor(result.elapsedMs/1000))+'s' : '20s test';
if (result && !result.running) {
benchmarkResult.textContent = result.error || (result.meanFps.toFixed(1)+' fps · p95 '+result.frameP95Ms.toFixed(1)+' ms · max '+result.frameMaxMs.toFixed(1)+' ms · heap '+Math.round(result.heapMiB)+' MiB'+(result.inputP95Ms === null ? '' : ' · input '+result.inputP95Ms.toFixed(1)+' ms'));
}
}
try {
if (Module._gd_frames_get) n = Module._gd_frames_get() | 0;
} catch (e) {}
if (n > 0) {
if (primed)
fpsEl.textContent =
Math.round((n - lastN) * 1000 / (now - lastT)) + ' fps';
var perf = document.getElementById('perfval');
if(perf && GD_PERF && Module.gdInputStats){
var stats=Module.gdInputStats;
var details='Frame p95 '+stats.frameP95Ms.toFixed(1)+' ms';
if(stats.samples) details+=' | input queue p95 '+stats.queueP95Ms.toFixed(1)+' ms';
if(Module.HEAPU8) details+=' | WASM '+Math.round(Module.HEAPU8.byteLength/1048576)+' MiB';
var audio=Module.__gdAudio;
var render=Module.gdRenderStats;
if(render) details+=' | GL matrices '+render.matrixUploads+' ('+render.matrixSkipped+' cached), empty draws '+render.emptyDrawsSkipped;
if(audio && audio.ctx){
details+=' | audio '+audio.ctx.state;
if(audio.metrics) details+=' (starts '+audio.metrics.starts+', seeks '+audio.metrics.seeks+')';
}
perf.textContent=details;
if(perfOverlay) perfOverlay.textContent=fpsEl.textContent+' | '+details;
if(stats.pointerClient) perf.title='Pointer client '+stats.pointerClient.join(',')+'; game '+stats.pointerGame.join(',');
}
lastN = n;
primed = true;
if (!window.__gdGotFrame) {
window.__gdGotFrame = true;
window.__gdInputReady = true;
if (window.__gdAckFocus) window.__gdAckFocus();
document.body.classList.add('playing');
setProgress(100);
gdStopBackgroundWork();
}
} else if (!primed) {
fpsEl.textContent = '-- fps';
}
lastT = now;
}
if (GD_PERF || GD_DEBUG || !window.__gdGotFrame) gdFpsRaf = requestAnimationFrame(tick);
else gdFpsRaf = null;
}
var gdFpsRaf = requestAnimationFrame(tick);
})();
function dumpTrace() {
if (!window.__gdRuntimeReady) { say('runtime not initialized; no trace'); return; }
try {
if (!Module._gd_trace_count) { say('no trace exports'); return; }
var n = Module._gd_trace_count();
var m = Math.min(48, n);
var out = [];
for (var i = 0; i < m; ++i) {
var va = Module._gd_trace_at(i);
if (typeof va === 'bigint') va = Number(va & 0xffffffffn);
else va = va >>> 0;
out.push('0x' + va.toString(16));
}
say('TRACE total=' + n + ' newest-first: ' + out.join(' '));
} catch (e) { say('trace dump failed: ' + e); }
}
function dumpRegs() {
if (!window.__gdRuntimeReady) return;
try {
if (!Module._gd_reg) { say('no register export'); return; }
var names = ['RAX', 'RCX', 'RDX', 'RBX', 'RSP', 'RBP', 'RSI', 'RDI',
'R8', 'R9', 'R10', 'R11', 'R12', 'R13', 'R14', 'R15'];
var out = [];
for (var i = 0; i < names.length; ++i) {
var v = Module._gd_reg(i);
var hex = (typeof v === 'bigint')
? (v & 0xffffffffffffffffn).toString(16).padStart(16, '0')
: (v >>> 0).toString(16).padStart(8, '0');
out.push(names[i] + '=0x' + hex);
}
say('REGS ' + out.join(' '));
if (Module._gd_where) {
var w = Module._gd_where();
say('WHERE va=0x' + (typeof w === 'bigint'
? (w & 0xffffffffn).toString(16) : (w >>> 0).toString(16)));
}
} catch (e) { say('register dump failed: ' + e); }
}
function gdErrStack(what, e, reason) {
  var msg = what + (reason || '');
  if (e && e.stack) msg += '\n' + e.stack;
  else if (reason && reason.stack) msg += '\n' + reason.stack;
  say(msg);
  dumpRegs();
  dumpTrace();
}
window.addEventListener('error', function (e) {
  gdErrStack('ERROR: ', e.error, e.message);
});
window.addEventListener('unhandledrejection', function (e) {
  gdErrStack('REJECT: ', e.reason, e.reason);
});
function restoreSaves(then) {
var called = false;
var db = null;
var restoreCount = 0, restoreBytes = 0, restoreFailed = false;
function finish() {
if (called) return;
called = true;
window.gdLoadRestoreDone(restoreCount, restoreBytes, restoreFailed);
if (db) db.close();
then();
}
window.gdLoadRestoreStart();
try {
var req = indexedDB.open('gdwasm_saves', 1);
req.onupgradeneeded = function () {
if (!req.result.objectStoreNames.contains('files'))
req.result.createObjectStore('files');
};
req.onerror = function () { restoreFailed = true; say('[persist] idb open failed: ' + req.error); finish(); };
req.onblocked = function () {
restoreFailed = true;
say('[persist] idb open blocked; starting without restored data');
finish();
};
req.onsuccess = function () {
if (called) { req.result.close(); return; }
var store, keysReq;
try {
db = req.result;
store = db.transaction('files', 'readonly').objectStore('files');
keysReq = store.getAllKeys();
} catch (e) { restoreFailed = true; say('[persist] restore transaction failed: ' + e); finish(); return; }
keysReq.onerror = function () {
restoreFailed = true;
say('[persist] restore keys failed: ' + keysReq.error);
finish();
};
keysReq.onsuccess = function () {
var keys = keysReq.result || [];
restoreBackupFiles(db, keys).then(function () {
restoreSavedFiles(keys);
}, function (e) {
say('[persist] local backup restore failed: ' + e);
restoreSavedFiles(keys);
});
function restoreSavedFiles(keys) {
say('[persist] restore: ' + keys.length + ' file(s) in DB' +
(keys.length ? ': ' + keys.join(', ') : ''));
if (!keys.length) { finish(); return; }
var pending = keys.length;
function one() { if (--pending === 0) finish(); }
keys.forEach(function (k) {
var g;
try {
g = db.transaction('files', 'readonly').objectStore('files').get(k);
} catch (e) {
say('[persist] restore transaction failed for ' + k + ': ' + e);
one();
return;
}
g.onerror = function () {
say('[persist] restore read ' + k + ': ' + g.error);
one();
};
g.onsuccess = function () {
try {
if (g.result !== undefined && g.result !== null) {
var s = String(k);
var profileName = gdProfileName(s);
var restoredLength = g.result.byteLength ||
(ArrayBuffer.isView(g.result) && g.result.byteLength) || 0;
if (profileName && !restoredLength) {
one();
return;
}
var base = s.indexOf('AppData/') === 0 ? '/' : '/Resources/';
var parts = s.split('/'), cur = base.replace(/\/$/, '');
for (var pi = 0; pi < parts.length - 1; ++pi) {
cur += '/' + parts[pi];
try { Module.FS.stat(cur); } catch (e2) { Module.FS.mkdir(cur); }
}
Module.FS.writeFile(base + s, new Uint8Array(g.result));
restoreCount++;
restoreBytes += g.result.byteLength || 0;
say('[persist] restored ' + s + ' (' + g.result.byteLength + ' bytes)');
}
} catch (e) { say('[persist] restore ' + k + ': ' + e); }
one();
};
});
}
};
};
} catch (e) { restoreFailed = true; finish(); }
}
function saveAppData() {
return saveAppDataAsync();
}
function saveYield() {
return new Promise(function (resolve) { setTimeout(resolve, 0); });
}
function idbRequestResult(tx, request) {
return new Promise(function (resolve, reject) {
var result, settled = false;
function fail(error) {
if (settled) return;
settled = true;
reject(error);
}
request.onsuccess = function () { result = request.result; };
request.onerror = function () { fail(request.error || new Error('IndexedDB request failed')); };
tx.oncomplete = function () {
if (settled) return;
settled = true;
resolve(result);
};
tx.onerror = function () { fail(tx.error || new Error('IndexedDB transaction failed')); };
tx.onabort = function () { fail(tx.error || new Error('IndexedDB transaction aborted')); };
});
}
function normalizeSaveKey(key) {
return String(key).replace(/\\/g, '/').replace(/^\/+/, '');
}
function persistDebug(message) {
if (/[?&]debug(?:=|&|$)/.test(location.search))
console.log('[persist] ' + message);
}
async function storeLocalBackup(file) {
var name;
try {
name = gdProfileName(file.key);
if (!name) return;
var bytes = new Uint8Array(file.bytes);
if (!bytes.length) return;
await storeIndexedBackup(name, bytes);
} catch (e) {
console.warn('Failed to create backup for ' + name + ':', e);
}
}
var gdSaveSignatures = Object.create(null);
async function saveAppDataAsync() {
var fs = Module.FS, files = [], paths = Object.create(null);
if (!fs || !fs.analyzePath) return;
var db;
try {
db = await new Promise(function (resolve, reject) {
var request = indexedDB.open('gdwasm_saves', 1);
request.onupgradeneeded = function () {
if (!request.result.objectStoreNames.contains('files'))
request.result.createObjectStore('files');
};
request.onerror = function () {
reject(request.error || new Error('IndexedDB open failed'));
};
request.onsuccess = function () { resolve(request.result); };
});
} catch (e) {
console.error('Failed to open save database:', e);
return;
}
var savedKeys;
try {
var keysTx = db.transaction('files', 'readonly');
savedKeys = await idbRequestResult(keysTx, keysTx.objectStore('files').getAllKeys());
} catch (e) {
console.error('Failed to read saved file list:', e);
db.close();
return;
}
var savedKeySet = Object.create(null);
for (var si = 0; si < savedKeys.length; ++si)
savedKeySet[normalizeSaveKey(savedKeys[si])] = true;
function fileSignature(stat) {
return { size: stat.size, mtime: Number(stat.mtime) || 0 };
}
function sameSignature(left, right) {
return left && left.size === right.size && left.mtime === right.mtime;
}
async function scan(directory, keyPrefix) {
var entries = fs.readdir(directory);
for (var i = 0; i < entries.length; ++i) {
var name = entries[i];
if (name === '.' || name === '..') continue;
var path = directory === '/' ? '/' + name : directory + '/' + name;
var key = keyPrefix + '/' + name;
var stat = fs.lstat ? fs.lstat(path) : fs.stat(path);
if (fs.isLink && fs.isLink(stat.mode)) continue;
if (fs.isDir(stat.mode)) {
await scan(path, key);
} else if (fs.isFile(stat.mode)) {
var normalizedKey = normalizeSaveKey(key);
paths[normalizedKey] = true;
var signature = fileSignature(stat);
if (normalizedKey.indexOf('AppData/') === 0 &&
    /\.mp3$/i.test(name) && savedKeySet[normalizedKey]) {
await saveYield();
continue;
}
if (sameSignature(gdSaveSignatures[normalizedKey], signature)) {
await saveYield();
continue;
}
var bytes = fs.readFile(path);
var buffer;
if (bytes instanceof ArrayBuffer) {
buffer = bytes;
} else if (ArrayBuffer.isView(bytes) &&
    bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
buffer = bytes.buffer;
} else if (ArrayBuffer.isView(bytes)) {
var view = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
var copy = new Uint8Array(view.byteLength);
copy.set(view);
buffer = copy.buffer;
} else {
throw new TypeError('FS.readFile did not return byte data for ' + path);
}
files.push({ key: key, bytes: buffer, signature: signature });
await saveYield();
}
}
}
try {
if (fs.analyzePath('/AppData').exists)
await scan('/AppData', 'AppData');
} catch (e) {
console.error('Failed to read AppData for saving:', e);
db.close();
return;
}
var written = [];
for (var fi = 0; fi < files.length; ++fi) {
var file = files[fi], saved;
try {
var readTx = db.transaction('files', 'readonly');
saved = await idbRequestResult(readTx, readTx.objectStore('files').get(file.key));
} catch (e) {
console.error('Failed to read saved file ' + file.key + ':', e);
continue;
}
var savedBytes = saved instanceof ArrayBuffer
? new Uint8Array(saved)
: (ArrayBuffer.isView(saved)
? new Uint8Array(saved.buffer, saved.byteOffset, saved.byteLength) : null);
var unchanged = savedBytes && savedBytes.length === file.bytes.byteLength;
if (unchanged) {
var currentBytes = new Uint8Array(file.bytes);
for (var compareOffset = 0; compareOffset < currentBytes.length; compareOffset += 65536) {
var compareEnd = Math.min(compareOffset + 65536, currentBytes.length);
for (var bi = compareOffset; bi < compareEnd; ++bi) {
if (currentBytes[bi] !== savedBytes[bi]) {
unchanged = false;
break;
}
}
if (!unchanged) break;
await saveYield();
}
}
var stored = !!unchanged;
if (!unchanged) {
try {
var writeTx = db.transaction('files', 'readwrite');
await idbRequestResult(writeTx, writeTx.objectStore('files').put(file.bytes, file.key));
written.push(file.key);
stored = true;
} catch (e) {
console.error('Failed to save AppData file ' + file.key + ':', e);
}
}
if (stored) storeLocalBackup(file);
if (stored) {
var currentStat;
try {
currentStat = fileSignature(fs.stat('/' + file.key));
} catch (e) {
currentStat = file.signature;
}
if (sameSignature(file.signature, currentStat))
gdSaveSignatures[normalizeSaveKey(file.key)] = currentStat;
else
delete gdSaveSignatures[normalizeSaveKey(file.key)];
}
await saveYield();
}
for (var ki = 0; ki < savedKeys.length; ++ki) {
var oldKey = savedKeys[ki];
var normalizedOldKey = normalizeSaveKey(oldKey);
if (normalizedOldKey.indexOf('AppData/') !== 0 || paths[normalizedOldKey]) continue;
try {
var deleteTx = db.transaction('files', 'readwrite');
await idbRequestResult(deleteTx, deleteTx.objectStore('files').delete(oldKey));
persistDebug('deleted stale IndexedDB file ' + oldKey + ' (not present in /AppData)');
} catch (e) {
console.error('Failed to delete saved AppData file ' + oldKey + ':', e);
}
await saveYield();
}
say('[persist] saved ' + written.length + ' changed AppData file(s): ' +
written.join(', '));
db.close();
}
var Module = {
canvas: document.getElementById('canvas'),
gdInputQueue: [],
gdCursorPos: [0, 0],
locateFile: function (p) { return p + '?v=' + GD_BUILD_ID; },
get dataFileDownloads() { return this.__dfd; },
set dataFileDownloads(v) {
if (this.__dfd === v) return;
this.__dfd = new Proxy(v || {}, {
set: function (t, k, val) {
t[k] = val;
try {
var which = /wasm/i.test(k) ? 'wasm'
: (/\.data/i.test(k) ? 'data' : null);
if (which) setAssetBar(which, (val && val.loaded) || 0,
(val && val.total) || 0);
} catch (e) {}
return true;
}
});
},
instantiateWasm: function (imports, success) {
return GDAssets.instantiateWasm(imports, success);
},
print: function (s) { say(s); },
printErr: function (s) { say(s); },
onAbort: function () {
try { gdPersist(); } catch (e) {}
},
setStatus: function (t) {
if (!t) return;
var m = /\((\d+)\/(\d+)\)/.exec(t);
if (m) {
var total = +m[2] || 1;
setProgress(+m[1] / total * 78);
} else if (t.indexOf('Downloading') === 0) {
setProgress(4);
} else if (t.indexOf('Running') === 0) {
forceAssetsDone();
setProgress(80);
} else if (t.indexOf('Compiling') === 0) {
setProgress(76);
}
},
onRuntimeInitialized: function () {
window.gdLoadEngineStart();
window.__gdRuntimeReady = true;
if (!/[?&]noauto/.test(location.search))
setInterval(function () { scheduleSave(false); }, 30000);
if (Module._gd_log_set) Module._gd_log_set(GD_DEBUG ? 1 : 0);
if (/[?&]noauto/.test(location.search) && Module._gd_autosave_set) {
if (GD_DEBUG)
console.info('[save] _gd_autosave_set disabled; reason: noauto');
Module._gd_autosave_set(0);
}
setProgress(82);
try {
Module.FS.chdir('/Resources');
} catch (e) {
say('FS.chdir failed: ' + e);
}
if (window.__gdInstallSongDeleteHook) window.__gdInstallSongDeleteHook();
window.gdLoadEngineDone();
setTimeout(function () {
restoreSaves(function () {
window.__gdSavesRestored = true;
setProgress(88);
try {
window.gdLoadBootStart();
const r = Module._gd_boot();
setProgress(92);
if (r && typeof r.then === 'function') {
r.then(function () { say('gd_boot resolved'); setProgress(100); window.gdLoadBootDone(); })
.catch(function (e) {
if (String(e).indexOf('Aborted(native code called abort())') !== -1) {
try { gdPersist(); } catch (e2) {}
}
try {
var ov = document.getElementById('errOverlay');
if (ov) {
ov.textContent = 'The game crashed (' + e + '). Reload the page to ' +
'keep playing. Open it with ?debug to see logs.';
ov.classList.add('on');
}
} catch (e2) {}
say('gd_boot rejected: ' + e);
if (e && e.stack) say('STACK: ' + e.stack);
dumpRegs();
dumpTrace();
window.gdLoadBootDone();
});
} else {
say('gd_boot returned (sync)');
setProgress(100);
window.gdLoadBootDone();
}
} catch (e) {
say('gd_boot exception: ' + e);
window.gdLoadBootDone();
}
});
}, 100);
}
};
(function () {
var nativeFetch = window.fetch;
var nativeXhrOpen = XMLHttpRequest.prototype.open;
var audioObjectUrls = new WeakMap();
function audioFilename(url) {
var path = String(url).replace(/\\/g, '/');
try { path = decodeURIComponent(path); }
catch (e) {
say('[audio] invalid encoded song path: ' + url);
return null;
}
path = path.replace(/\\/g, '/').split(/[?#]/)[0];
var match = /(?:^|\/)([^/]+\.(?:mp3|ogg))$/i.exec(path);
return match ? match[1] : null;
}
function normalizeFsPath(path) {
return String(path).replace(/\\/g, '/').replace(/\/+/g, '/').replace(/\/$/, '') || '/';
}
function songFilename(path) {
var filename = String(path).replace(/\\/g, '/').split(/[?#]/)[0].split('/').pop();
try { filename = decodeURIComponent(filename); }
catch (e) {}
return /\.mp3$/i.test(filename) ? filename.toLowerCase() : null;
}
function removeSavedSongRecords(filename) {
return new Promise(function (resolve) {
var request;
try {
request = indexedDB.open('gdwasm_saves', 1);
} catch (e) {
console.error('[audio] failed to open save database for song deletion:', e);
resolve();
return;
}
request.onupgradeneeded = function () {
if (!request.result.objectStoreNames.contains('files'))
request.result.createObjectStore('files');
};
request.onerror = function () {
console.error('[audio] failed to open save database for song deletion:', request.error);
resolve();
};
request.onsuccess = function () {
var db = request.result, keysRequest;
try {
keysRequest = db.transaction('files', 'readonly').objectStore('files').getAllKeys();
} catch (e) {
console.error('[audio] failed to read saved song keys:', e);
db.close();
resolve();
return;
}
keysRequest.onerror = function () {
console.error('[audio] failed to read saved song keys:', keysRequest.error);
db.close();
resolve();
};
keysRequest.onsuccess = function () {
var keys = keysRequest.result || [], matches = [];
for (var i = 0; i < keys.length; ++i)
if (songFilename(keys[i]) === filename) matches.push(keys[i]);
if (!matches.length) {
db.close();
resolve();
return;
}
var tx;
try {
tx = db.transaction('files', 'readwrite');
var store = tx.objectStore('files');
for (var j = 0; j < matches.length; ++j) store.delete(matches[j]);
} catch (e) {
console.error('[audio] failed to delete saved song records:', e);
db.close();
resolve();
return;
}
tx.oncomplete = function () {
for (var k = 0; k < matches.length; ++k)
persistDebug('deleted IndexedDB song ' + matches[k]);
db.close();
resolve();
};
tx.onerror = tx.onabort = function () {
console.error('[audio] failed to delete saved song records:', tx.error);
db.close();
resolve();
};
};
};
});
}
function readLocalSong(url) {
var requestedFilename = audioFilename(url);
var filename = requestedFilename;
var oggName = null;
if (/\.ogg$/i.test(filename || '')) {
oggName = filename;
filename = filename.replace(/\.ogg$/i, '.mp3');
}
var fs = Module.FS;
if (!filename || !fs || !fs.analyzePath || !fs.readFile) return null;
var cwd = typeof fs.cwd === 'function' ? fs.cwd() : '/';
var roots = ['/Resources', '/', '/AppData', cwd];
var tried = GD_DEBUG ? [] : null;
var mp3Files = GD_DEBUG ? [] : null;
var scanErrors = GD_DEBUG ? [] : null;
var checked = Object.create(null);
function readPath(path, preservePath) {
path = preservePath ? String(path) : normalizeFsPath(path);
if (checked[path]) return null;
checked[path] = true;
if (tried) tried.push(path);
if (!fs.analyzePath(path).exists) return null;
try {
return { path: path, bytes: fs.readFile(path) };
} catch (e) {
console.error('[audio] failed to read saved song ' + path, e);
throw e;
}
}
for (var i = 0; i < roots.length; ++i) {
var direct = readPath(normalizeFsPath(roots[i]) + '/' + filename);
if (direct) return direct;
if (oggName && oggName !== filename) {
var directOgg = readPath(normalizeFsPath(roots[i]) + '/' + oggName);
if (directOgg) return directOgg;
}
}
var visited = Object.create(null);
function scan(directory) {
if (visited[directory]) return null;
visited[directory] = true;
if (tried) tried.push(directory);
var entries;
try {
entries = fs.readdir(directory);
} catch (e) {
if (scanErrors) scanErrors.push({ path: directory, error: String(e) });
return null;
}
for (var j = 0; j < entries.length; ++j) {
var name = entries[j];
if (name === '.' || name === '..') continue;
var path = directory === '/' ? '/' + name : directory + '/' + name;
var stat;
try {
stat = fs.lstat ? fs.lstat(path) : fs.stat(path);
} catch (e) {
if (scanErrors) scanErrors.push({ path: path, error: String(e) });
continue;
}
if (fs.isLink && fs.isLink(stat.mode)) continue;
if (fs.isDir(stat.mode)) {
var found = scan(path);
if (found) return found;
} else if (songFilename(name)) {
if (songFilename(name) === filename.toLowerCase() || (oggName && name.toLowerCase() === oggName.toLowerCase())) {
var song = readPath(path, true);
if (song) return song;
}
if (mp3Files) mp3Files.push(path);
} else if (oggName && String(name).toLowerCase() === oggName.toLowerCase()) {
var oggSong = readPath(path, true);
if (oggSong) return oggSong;
}
}
return null;
}
var recursive = scan('/');
if (recursive) return recursive;
if (GD_DEBUG) console.warn('[audio] song not found in virtual FS', {
filename: filename,
tried: tried,
mp3Files: mp3Files,
scanErrors: scanErrors
});
return null;
}
function removeMatchingSongFiles(filename, unlinkFile) {
var fs = Module.FS;
if (!fs || !fs.readdir || !fs.unlink) return 0;
var paths = [], visited = Object.create(null);
function scan(directory) {
if (visited[directory]) return;
/* Emscripten may expose proc/sys/dev pseudo-directories. They are not
   persistent song storage and can reject stat/lstat with EPERM. Skip them
   during deletion scans to avoid noisy false warnings. */
if (directory === '/proc' || directory.indexOf('/proc/') === 0 ||
    directory === '/sys' || directory.indexOf('/sys/') === 0 ||
    directory === '/dev' || directory.indexOf('/dev/') === 0) return;
visited[directory] = true;
var entries;
try {
entries = fs.readdir(directory);
} catch (e) {
console.warn('[audio] failed to scan for deleted song in ' + directory, e);
return;
}
for (var i = 0; i < entries.length; ++i) {
var name = entries[i];
if (name === '.' || name === '..') continue;
var path = directory === '/' ? '/' + name : directory + '/' + name;
var stat;
try {
stat = fs.lstat ? fs.lstat(path) : fs.stat(path);
} catch (e) {
console.warn('[audio] failed to inspect ' + path + ' while deleting song', e);
continue;
}
if (fs.isLink && fs.isLink(stat.mode)) continue;
if (fs.isDir(stat.mode)) scan(path);
else if (fs.isFile(stat.mode) && songFilename(name) === filename)
paths.push(path);
}
}
scan('/');
var removed = 0;
for (var j = 0; j < paths.length; ++j) {
try {
(unlinkFile || fs.unlink).call(fs, paths[j]);
removed++;
persistDebug('deleted virtual FS song ' + paths[j]);
} catch (e) {
console.error('[audio] failed to delete virtual FS song ' + paths[j], e);
}
}
return removed;
}
window.__gdInstallSongDeleteHook = function () {
var fs = Module.FS;
if (!fs || !fs.unlink || fs.__gdSongDeleteHook) return;
var nativeUnlink = fs.unlink;
fs.unlink = function (path) {
var filename = songFilename(path), result, unlinkError;
try {
result = nativeUnlink.apply(this, arguments);
} catch (e) {
unlinkError = e;
}
if (!filename) {
if (unlinkError) throw unlinkError;
return result;
}
if (!unlinkError) persistDebug('deleted virtual FS song path ' + path);
var removed = removeMatchingSongFiles(filename, nativeUnlink);
removeSavedSongRecords(filename);
if (unlinkError && !removed) throw unlinkError;
return result;
};
fs.__gdSongDeleteHook = true;
};
window.fetch = function (input, init) {
var url = typeof input === 'string' ? input : input && (input.url || input.href);
var method = (init && init.method) || (input && input.method) || 'GET';
var normalizedUrl = typeof input === 'string' ? input.replace(/\\/g, '/') : input;
if (url && String(method).toUpperCase() === 'GET') {
var song = readLocalSong(url);
if (song) return Promise.resolve(new Response(song.bytes, {
status: 200,
headers: { 'Content-Type': 'audio/mpeg' }
}));
/* Windows-style .ogg probes (for example C:\<id>.ogg) are a guest-runtime
   filesystem check, not a real browser network request. When the song is not
   cached locally, reject it here so Brave/Chromium does not emit a CORS error
   for file:// or drive-letter fetches. The normal download path is untouched. */
var su0 = String(url || '');
var suDec = su0;
try { suDec = decodeURIComponent(su0); } catch (_) {}
var suAbs = (suDec || su0).replace(/\\+/g, '/').replace(/%5C/gi, '/');
if ((/^file:/i.test(su0) || /^[A-Za-z]:[\\/]/.test(su0) || /^[A-Za-z]:[\\/]/.test(suDec)) &&
    /\/[^/?#]*\.ogg(?:[?#]|$)/i.test(suAbs)) {
return Promise.reject(new TypeError('Failed to fetch'));
}
}
if (normalizedUrl !== input) return nativeFetch.call(this, normalizedUrl, init);
return nativeFetch.apply(this, arguments);
};
function releaseAudioUrl(xhr) {
var url = audioObjectUrls.get(xhr);
if (url) {
URL.revokeObjectURL(url);
audioObjectUrls.delete(xhr);
}
}
XMLHttpRequest.prototype.open = function (method, url) {
releaseAudioUrl(this);
var args = Array.prototype.slice.call(arguments);
var song = /^GET$/i.test(method) ? readLocalSong(url) : null;
if (song) {
var blobUrl = URL.createObjectURL(new Blob([song.bytes], { type: 'audio/mpeg' }));
audioObjectUrls.set(this, blobUrl);
var xhr = this;
function cleanup() {
if (audioObjectUrls.get(xhr) === blobUrl) releaseAudioUrl(xhr);
}
['loadend', 'abort', 'error', 'timeout'].forEach(function (event) {
xhr.addEventListener(event, cleanup, { once: true });
});
args[1] = blobUrl;
} else if (typeof url === 'string') {
args[1] = url.replace(/\\/g, '/');
}
try {
return nativeXhrOpen.apply(this, args);
} catch (e) {
releaseAudioUrl(this);
throw e;
}
};
})();
var started = false;
function gdStart() {
if (started) return;
try {
var AC = window.AudioContext || window.webkitAudioContext;
if (AC && !Module.gdAudioContext) Module.gdAudioContext = new AC({latencyHint:'interactive'});
if (Module.gdAudioContext) Module.gdAudioContext.resume().catch(function(){});
} catch (_) {}
started = true;
window.__gdLoadStarted = true;
resetProgress();
function loadModule() {
GDAssets.loadScript().then(function (code) {
try {
(function () {
var wrapper = '(function(){var orig=gd_js_audio;var chMap={};var pendingGrpStop1=null;function cancelGrpStop1(){if(pendingGrpStop1!==null){clearTimeout(pendingGrpStop1);pendingGrpStop1=null;}}function flushGrpStop1(){var hadPending = pendingGrpStop1 !== null;cancelGrpStop1();if(hadPending){try{orig(23,1,0,0,0);}catch(e){}}}gd_js_audio=function(op,a,b,f,s){var now=performance.now();if(op===8){var ret=orig.apply(this,arguments);chMap[ret]={t:now,s:a};return ret;}if(op===9){flushGrpStop1();var info=chMap[a];delete chMap[a];if(info){var dt=now-info.t;if(dt<200){var dur=orig(2,info.s,0,0,0);if(dur>0&&dur<2000){return 0;}}}var ret=orig.apply(this,arguments);return ret;}if(op===23 && a===1){cancelGrpStop1();pendingGrpStop1=setTimeout(function(){flushGrpStop1();},50);return 0;}if((op===10||op===12||op===14||op===16||op===17||op===18||op===19)&&pendingGrpStop1!==null){try{var au=window.Module&&window.Module.__gdAudio;var ch=au&&au.channels;if(ch&&ch[a]&&ch[a].group===1)cancelGrpStop1();}catch(e){}}var ret=orig.apply(this,arguments);for(var k in chMap){if(now-chMap[k].t>1000)delete chMap[k];}return ret;};})();';
var patterns = [
'function gd_js_audio(',
'var gd_js_audio=function(',
'let gd_js_audio=function(',
'const gd_js_audio=function(',
'gd_js_audio=function('
];
var patched = false;
for (var i = 0; i < patterns.length; i++) {
var idx = code.indexOf(patterns[i]);
if (idx >= 0) {
var after = code.slice(idx);
var braceIdx = after.indexOf('{');
if (braceIdx >= 0) {
var braceCount = 0;
var funcEnd = -1;
for (var j = braceIdx; j < after.length; j++) {
if (after[j] === '{') braceCount++;
else if (after[j] === '}') {
braceCount--;
if (braceCount === 0) {
funcEnd = j;
break;
}
}
}
if (funcEnd >= 0) {
var fullFunc = after.slice(0, funcEnd + 1);
var rest = after.slice(funcEnd + 1);
if (code.indexOf(fullFunc, idx + 1) === -1) {
code = code.slice(0, idx) + fullFunc + '\n' + wrapper + rest;
patched = true;
break;
}
}
}
}
}
if (!patched) {
console.warn('[audio-fix] gd_js_audio not found or ambiguous; skipping patch');
}
})();
} catch (e) {
console.warn('[audio-fix] patch error:', e);
}
var s = document.createElement('script');
s.textContent = code;
document.body.appendChild(s);
}).catch(function (e) {
GDAssets.fail(e);
});
}
loadModule();
}

gdPersist();
function gdPersistOnInteraction() {
window.removeEventListener('click', gdPersistOnInteraction, true);
window.removeEventListener('keydown', gdPersistOnInteraction, true);
gdPersist();
}
window.addEventListener('click', gdPersistOnInteraction, true);
window.addEventListener('keydown', gdPersistOnInteraction, true);
document.getElementById('saveBtn').addEventListener('click', function (e) {
e.preventDefault(); e.stopPropagation();
if (!window.__gdRuntimeReady) return;
scheduleSave(true);
this.textContent = 'Save requested';
var button = this; setTimeout(function () { button.textContent = 'Save progress'; }, 3000);
});
document.getElementById('clearBtn').addEventListener('click', function (e) {
e.preventDefault();
e.stopPropagation();
gdClearCache();
});
document.addEventListener('keydown', function (e) {
if (!started && (e.code === 'Space' || e.key === ' ' || e.code === 'Enter' ||
e.key === 'Enter' || e.code === 'NumpadEnter')) {
e.preventDefault();
gdStart();
}
});