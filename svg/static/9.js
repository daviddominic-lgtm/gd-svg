(function(){
var gdLoad=document.getElementById('gdLoad');
var gdLoadPhaseEl=document.getElementById('gdLoadPhase');
var gdLoadElapsedEl=document.getElementById('gdLoadElapsed');
var gdLoadPhasesEl=document.getElementById('gdLoadPhases');
var gdLoadLogEl=document.getElementById('gdLoadLog');
if(!gdLoad||!gdLoadPhaseEl||!gdLoadElapsedEl||!gdLoadPhasesEl||!gdLoadLogEl){
window.gdLoadManifestReady=window.gdLoadDownloadProgress=window.gdLoadCacheEvent=window.gdLoadCompileStart=window.gdLoadCompileDone=window.gdLoadEngineStart=window.gdLoadEngineDone=window.gdLoadRestoreStart=window.gdLoadRestoreDone=window.gdLoadBootStart=window.gdLoadBootDone=window.gdLoadWasmRetry=window.gdLoadFrameStart=window.gdLoadFrameDone=function(){};
return;
}
var PHASES=['Loading the manifest','Downloading the game','Compiling the game code','Starting the engine','Reading saved data (IndexedDB)','Starting the game','Drawing the first frame'];
var N=PHASES.length;
var state=[];
var els=[];
var i;
for(i=0;i<N;i++)state.push({started:false,start:0,end:0,done:false});
var startTime=performance.now();
var timer=null;
var spinners=['⠋','⠙','⠹','⠸','⠼','⠴','⠦','⠧','⠇','⠏'];
var spin=0;
var compileReady=false;
var compileStartTime=0;
var compileDetail='';
var lastText={};
function setText(node,key,text){
if(lastText[key]!==text){node.textContent=text;lastText[key]=text;}
}
var lastDisplay=[];
function setDisplay(row,i,display){
if(lastDisplay[i]!==display){row.style.display=display;lastDisplay[i]=display;}
}
function gdTry(fn){
try{fn();}catch(e){if(/[?&]debug(?:=|&|$)/.test(location.search))console.error(e);}}
function ensureTimer(){
if(timer)return;
timer=setInterval(tick,200);
tick();
}
function stopTimer(){
if(timer){clearInterval(timer);timer=null;}
}
function buildRows(){
for(i=0;i<N;i++){
var row=document.createElement('div');
row.className='gd-phase';
var m=document.createElement('span');m.className='gd-phase-marker';
var n=document.createElement('span');n.className='gd-phase-name';n.textContent=PHASES[i];
var d=document.createElement('span');d.className='gd-phase-detail';
var t=document.createElement('span');t.className='gd-phase-dur';
row.appendChild(m);row.appendChild(n);row.appendChild(d);row.appendChild(t);
gdLoadPhasesEl.appendChild(row);
els.push({row:row,m:m,d:d,t:t});
}
}
buildRows();
function gdLoadLog(msg){
try{
var line=document.createElement('div');
line.className='gd-log-line'+(/^error:/.test(msg)?' error':'');
line.textContent=msg;
gdLoadLogEl.appendChild(line);
while(gdLoadLogEl.children.length>8)gdLoadLogEl.removeChild(gdLoadLogEl.firstChild);
gdLoadLogEl.scrollTop=gdLoadLogEl.scrollHeight;
}catch(e){}
}
window.gdLog=gdLoadLog;
function gdLogSafe(msg){try{if(window.gdLog)window.gdLog(msg);}catch(e){}}
function formatBytes(b){if(!b)return'0 B';var k=1024,sizes=['B','KB','MB','GB'],i=Math.floor(Math.log(b)/Math.log(k));return parseFloat((b/Math.pow(k,i)).toFixed(i?1:0))+' '+sizes[i];}
window.gdLogSafe=gdLogSafe;
window.formatBytes=formatBytes;
function phaseStart(i){
var s=state[i];
if(!s.started){s.started=true;s.start=performance.now();}
}
function phaseDone(i,detail){
var s=state[i];
if(s.done)return;
s.done=true;s.end=performance.now();
var e=els[i];
setText(e.m,'m'+i,'✓');e.m.className='gd-phase-marker gd-phase-ok';
if(detail!==undefined)setText(e.d,'d'+i,detail);
setText(e.t,'t'+i,((s.end-s.start)/1000).toFixed(1)+' s');
if(i+1<N)phaseStart(i+1);
}
function completeUpTo(i){
for(var j=0;j<i&&j<N;j++){
if(!state[j].done){
var detail='';
if(j===1&&dlBytes>0&&dlTotal>0)detail=(dlBytes/1048576).toFixed(1)+' MB';
else if(j===2&&compileDetail)detail=compileDetail;
phaseDone(j,detail);
}
}
}
function setDetail(i,text){
var e=els[i];
if(e)setText(e.d,'d'+i,text);
}
function currentIndex(){
for(i=0;i<N;i++)if(!state[i].done)return i;
return N-1;
}
function tick(){
if(!gdLoad||gdLoad.style.display==='none'){stopTimer();return;}
var ov=document.getElementById('errOverlay');
if(ov&&ov.classList.contains('on')){stopTimer();return;}
var cur=currentIndex();
var now=performance.now();
setText(gdLoadElapsedEl,'elapsed',((now-startTime)/1000).toFixed(1)+' s');
setText(gdLoadPhaseEl,'phase',cur<N?PHASES[cur]: '');
spin=(spin+1)%10;
for(i=0;i<N;i++){
var s=state[i];var e=els[i];
if(i===cur&&!s.done){
setDisplay(e.row,i,'');
setText(e.m,'m'+i,spinners[spin]);e.m.className='gd-phase-marker';
if(i===1)setText(e.d,'d'+i,downloadDetail());else setText(e.d,'d'+i,'');
setText(e.t,'t'+i,s.started?((now-s.start)/1000).toFixed(1)+' s':'');
}else if(s.done){
setDisplay(e.row,i,'');
}else{
setDisplay(e.row,i,'none');
}
}
}
var dlBytes=0,dlTotal=0,dlDataDone=false,dlWasmDone=false;
var dlDataLoaded=0,dlDataExpected=0,dlWasmLoaded=0,dlWasmExpected=0;
var dlCacheHits=0,dlCacheMisses=0;
function downloadDetail(){
if(dlTotal<=0)return '';
var pct=Math.min(99,Math.floor(dlBytes/dlTotal*100));
var mb=dlBytes/1048576;
var tmb=dlTotal/1048576;
return mb.toFixed(1)+' of '+tmb.toFixed(1)+' MB, '+pct+'%';
}
function gdLoadManifestReady(m){
gdTry(function(){
phaseDone(0);
if(m&&m.data)dlTotal+=m.data.size;
if(m&&m.wasm)dlTotal+=m.wasm.size;
gdLoadLog('manifest ready');
});
}
function gdLoadDownloadProgress(kind,bytes,expected){
gdTry(function(){
if(kind==='data'){ dlDataLoaded+=bytes; if(expected!==undefined)dlDataExpected=expected; if(dlDataExpected>0&&dlDataLoaded>=dlDataExpected)dlDataDone=true; }
if(kind==='wasm'){ dlWasmLoaded+=bytes; if(expected!==undefined)dlWasmExpected=expected; if(dlWasmExpected>0&&dlWasmLoaded>=dlWasmExpected)dlWasmDone=true; }
dlBytes+=bytes;
maybeFinishDownload();
});
}
function maybeFinishDownload(){
if(!dlDataDone||!dlWasmDone)return;
var detail;
if(dlCacheMisses===0&&dlCacheHits>0){
detail=(dlBytes/1048576).toFixed(1)+' MB from cache';
}else{
detail=(dlBytes/1048576).toFixed(1)+' MB';
}
phaseDone(1,detail);
gdLoadLog('download complete');
}
function gdLoadCacheEvent(url,hit){
gdTry(function(){
if(hit)dlCacheHits++;else dlCacheMisses++;
var name=url;
try{name=url.split('/').pop();}catch(e){}
if(hit)gdLoadLog('cache hit: '+name);
else gdLoadLog('downloading from CDN: '+name);
});
}
function gdLoadCompileStart(){
gdTry(function(){compileStartTime=performance.now();phaseStart(2);});
}
function gdLoadCompileDone(){
gdTry(function(){
var endTime=performance.now();
var detail='';
if(compileStartTime>0){
var phase2Start=state[2].start||0;
var effectiveStart=compileStartTime>phase2Start?compileStartTime:phase2Start;
detail='wasm compiled in '+((endTime-effectiveStart)/1000).toFixed(1)+' s';
}
compileDetail=detail;
phaseDone(2,detail);gdLoadLog('wasm compiled');
});
}
function gdLoadEngineStart(){
gdTry(function(){completeUpTo(3);phaseStart(3);});
}
function gdLoadEngineDone(){
gdTry(function(){phaseDone(3);gdLoadLog('engine ready');});
}
function gdLoadRestoreStart(){
gdTry(function(){completeUpTo(4);phaseStart(4);gdLoadLog('restore: opening IndexedDB');});
}
function gdLoadRestoreDone(count,bytes,failed){
gdTry(function(){
var detail;
if(failed)detail='unavailable';
else if(count===0)detail='nothing saved yet';
else detail=count+' file(s), '+(bytes/1048576).toFixed(2)+' MB';
phaseDone(4,detail);
gdLoadLog('restore: '+count+' file(s), '+bytes+' bytes'+(failed?' (failed)':''));
});
}
function gdLoadBootStart(){
gdTry(function(){completeUpTo(5);phaseStart(5);gdLoadLog('starting game (_gd_boot)');});
}
function gdLoadBootDone(){
gdTry(function(){if(!state[5].done){phaseDone(5);gdLoadLog('_gd_boot done');}});
}
function gdLoadWasmRetry(){
gdTry(function(){dlBytes -= dlWasmLoaded; dlWasmLoaded = 0; dlWasmDone = false;});
}
function gdLoadFrameStart(){
gdTry(function(){completeUpTo(5);phaseStart(6);});
tick();
}
function gdLoadFrameDone(){
gdTry(function(){phaseDone(6);});
tick();
}
window.gdLoadManifestReady=gdLoadManifestReady;
window.gdLoadDownloadProgress=gdLoadDownloadProgress;
window.gdLoadCacheEvent=gdLoadCacheEvent;
window.gdLoadCompileStart=gdLoadCompileStart;
window.gdLoadCompileDone=gdLoadCompileDone;
window.gdLoadEngineStart=gdLoadEngineStart;
window.gdLoadEngineDone=gdLoadEngineDone;
window.gdLoadRestoreStart=gdLoadRestoreStart;
window.gdLoadRestoreDone=gdLoadRestoreDone;
window.gdLoadBootStart=gdLoadBootStart;
window.gdLoadBootDone=gdLoadBootDone;
window.gdLoadWasmRetry=gdLoadWasmRetry;
window.gdLoadFrameStart=gdLoadFrameStart;
window.gdLoadFrameDone=gdLoadFrameDone;
phaseStart(0);
ensureTimer();
})();