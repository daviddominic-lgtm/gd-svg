(function(){
'use strict';
var WISP_POOL=[
  'wss://cyberacademy.forwarder-soft.com/wisp/',
  'wss://us-east.wisp.q13x.com/',
  'wss://eu-central.wisp.q13x.com/',
  'wss://se-asia.wisp.q13x.com/',
  'wss://fern.best/wisp/',
  'wss://holyunblocker.org/wisp/',
  'wss://wisp.webmc.xyz/',
  'wss://webmc.xyz/api/wisp/',
  'wss://wisp.mercurywork.shop/'
];
var WISP=WISP_POOL[0];
var clientPromises=new Array(WISP_POOL.length).fill(null);
var clientFailures=new Array(WISP_POOL.length).fill(0);
var clientCooldownUntil=new Array(WISP_POOL.length).fill(0);
var currentWispIndex=0;
function eligible(url){try{var h=new URL(url,document.baseURI).hostname.toLowerCase();return h==='boomlings.com'||h.endsWith('.boomlings.com')||h==='robtopgames.org'||h.endsWith('.robtopgames.org')||h==='ngfiles.com'||h.endsWith('.ngfiles.com')||h==='newgrounds.com'||h.endsWith('.newgrounds.com')||h==='geometrydashfiles.b-cdn.net'||h.endsWith('.geometrydashfiles.b-cdn.net')||h==='geometrydashfiles.com'||h.endsWith('.geometrydashfiles.com')||h==='audio.ngfiles.com'||h.endsWith('.audio.ngfiles.com')||h==='audio-download.ngfiles.com'||h.endsWith('.audio-download.ngfiles.com')||h==='api.geode-sdk.org'||h.endsWith('.api.geode-sdk.org');}catch(e){return false;}}
function headersObject(h){var o={};if(!h)return o;try{if(h.forEach)h.forEach(function(v,k){o[String(k)]=String(v);});else for(var k in h)o[k]=h[k];}catch(e){}return o;}
function headerObj(h){var o=headersObject(h);if(!o['User-Agent']&&!o['user-agent'])o['User-Agent']=' ';if(!o['Accept']&&!o['accept'])o['Accept']='*/*';return o;}
async function bodyOf(input,init,m){if(m==='GET'||m==='HEAD')return undefined;if(init&&Object.prototype.hasOwnProperty.call(init,'body')){var b=init.body;if(b instanceof URLSearchParams)return b.toString();return b;}if(input&&typeof input!=='string'&&input.body){try{return await input.clone().arrayBuffer();}catch(e){}}return undefined;}
function timeout(p,ms,label){var t;return Promise.race([p,new Promise(function(_,rej){t=setTimeout(function(){rej(new TypeError(label+' timed out'));},ms);})]).finally(function(){clearTimeout(t);});}
function rawPairs(resp){var a=[];try{if(resp.headers&&resp.headers.forEach)resp.headers.forEach(function(v,k){a.push([k,v]);});}catch(e){}return a;}
function respHeaders(resp){var h=new Headers();var a=rawPairs(resp);for(var i=0;i<a.length;i++)try{h.set(a[i][0],a[i][1]);}catch(e){}return h;}
function wispDebug(){return /[?&]debug(?:=|&|$)/i.test(location.search);}
function wispDiag(){if(!wispDebug())return false;try{console.info.apply(console,arguments);}catch(e){}return true;}
function markBad(idx,ms,why){clientCooldownUntil[idx]=Date.now()+ms;clientFailures[idx]++;if(wispDebug())wispDiag('[gd-wisp] cooling down '+WISP_POOL[idx]+' for '+Math.round(ms/1000)+'s:',why);}
function nextWispIndex(skipCurrent){var now=Date.now(),start=skipCurrent?((currentWispIndex+1)%WISP_POOL.length):currentWispIndex;for(var n=0;n<WISP_POOL.length;n++){var idx=(start+n)%WISP_POOL.length;if(clientCooldownUntil[idx]<=now)return idx;}return -1;}
async function createClient(idx){var url=WISP_POOL[idx];var c=new window.LibcurlTransport.LibcurlClient({wisp:url,websocket:url,transport:'wisp'});await timeout(c.init(),20000,'libcurl/WISP initialization');if(!c.ready)throw new Error('libcurl/WISP transport is not ready');return c;}
async function getClient(forceNext){if(!window.LibcurlTransport||typeof window.LibcurlTransport.LibcurlClient!=='function')throw new Error('LibcurlTransport.LibcurlClient unavailable');var idx=nextWispIndex(!!forceNext);if(idx<0){throw new Error('all WISP endpoints are temporarily cooling down');}currentWispIndex=idx;WISP=WISP_POOL[idx];window.__gdWispWispURL=WISP;window.__gdWispURL=WISP;var p=clientPromises[idx];if(!p){p=createClient(idx).then(function(c){window.__gdWispClient=c;window.__gdWispReady=true;wispDiag('[gd-wisp] libcurl/WISP ready:',WISP_POOL[idx]);return c;}).catch(function(e){clientPromises[idx]=null;window.__gdWispReady=false;markBad(idx,30000,e);throw e;});clientPromises[idx]=p;}var c=await p;wispDiag('[gd-wisp] using endpoint:',WISP_POOL[idx]);return {client:c,index:idx,url:WISP_POOL[idx]};}
async function doFetch(input,init,target){init=init||{};var m=String(init.method||(input&&input.method)||'GET').toUpperCase(),u=new URL(target||((typeof input==='string')?input:input.url),document.baseURI),b=await bodyOf(input,init,m),h=headerObj(init.headers!=null?init.headers:(input&&input.headers)),signal=init.signal;var lastErr=null;for(var hop=0;hop<WISP_POOL.length;hop++){var info;try{info=await getClient(hop>0);}catch(e){lastErr=e;continue;}var c=info.client;var idx=info.index;try{var p=await timeout(c.session.fetch(u.href,{method:m,headers:h,body:b,redirect:'manual',signal:signal}),25000,'WISP request'),a=rawPairs(p),st=Number(p.status)||0;if(st===403||st===429||st===502||st===503||st===504){var wait=st===403?180000:90000;markBad(idx,wait,'upstream HTTP '+st);lastErr=new TypeError('WISP upstream refused '+st);continue;}if(st>=300&&st<400){var loc=null;a.forEach(function(q){if(String(q[0]).toLowerCase()==='location')loc=q[1];});if(loc){u=new URL(loc,u);if(st!==307&&st!==308){m='GET';b=undefined;delete h['Content-Type'];delete h['content-type'];}continue;}}return new Response(st===204||st===304||m==='HEAD'?null:p.body,{status:st,statusText:p.statusText||'',headers:respHeaders(p)});}catch(e){if(e&&e.name==='AbortError')throw e;markBad(idx,30000,e);lastErr=e;}}
throw lastErr||new TypeError('all WISP endpoints failed');}
var nativeOpen=XMLHttpRequest.prototype.open,nativeSend=XMLHttpRequest.prototype.send,nativeSet=XMLHttpRequest.prototype.setRequestHeader,nativeGet=XMLHttpRequest.prototype.getResponseHeader,nativeAll=XMLHttpRequest.prototype.getAllResponseHeaders,nativeAbort=XMLHttpRequest.prototype.abort;
function ev(x,t){try{x.dispatchEvent(new Event(t));}catch(e){}}
function def(o,n,g,set){try{Object.defineProperty(o,n,{configurable:true,enumerable:true,get:g,set:set});}catch(e){}}
function hval(s,n){n=String(n).toLowerCase();for(var i=0;i<s.rh.length;i++)if(String(s.rh[i][0]).toLowerCase()===n)return String(s.rh[i][1]);return null;}
function hall(s){var z='';for(var i=0;i<s.rh.length;i++)z+=s.rh[i][0]+': '+s.rh[i][1]+'\r\n';return z;}
function install(x,s){def(x,'readyState',function(){return s.rs});def(x,'status',function(){return s.st});def(x,'statusText',function(){return s.stt});def(x,'responseURL',function(){return s.url});def(x,'responseType',function(){return s.rt},function(v){if(!s.sent)s.rt=String(v||'')});def(x,'responseText',function(){if(s.rt&&s.rt!=='text')throw new DOMException('responseText is unavailable for the responseType','InvalidStateError');return s.txt||''});def(x,'response',function(){return s.res});def(x,'responseXML',function(){return null});}
async function finish(x,s,b){try{var rr=await doFetch(s.url,{method:s.m,headers:Object.fromEntries(s.h),body:b,redirect:'manual',signal:s.ctrl.signal},s.url);if(s.ab)return;s.st=Number(rr.status)||0;s.stt=String(rr.statusText||'');s.rh=rawPairs(rr);s.rs=2;ev(x,'readystatechange');var bytes=await rr.arrayBuffer();if(s.ab)return;if(s.rt==='arraybuffer'){s.res=bytes;s.txt='';}else if(s.rt==='blob'){s.res=new Blob([bytes],{type:hval(s,'content-type')||'application/octet-stream'});s.txt='';}else if(s.rt==='json'){var jt=new TextDecoder().decode(bytes);s.txt='';try{s.res=jt?JSON.parse(jt):null;}catch(e){s.res=null;}}else{s.txt=new TextDecoder().decode(bytes);s.res=s.txt;}s.rs=3;ev(x,'readystatechange');s.rs=4;ev(x,'readystatechange');ev(x,'load');ev(x,'loadend');}catch(e){if(s.ab)return;try{if(typeof window.__gdWispXhrProxyFallback==='function'){var fallbackResponse=await window.__gdWispXhrProxyFallback(s.url,{method:s.m,headers:Object.fromEntries(s.h),body:b,redirect:'manual'},s.url);if(s.ab)return;s.st=Number(fallbackResponse.status)||0;s.stt=String(fallbackResponse.statusText||'');s.rh=rawPairs(fallbackResponse);s.rs=2;ev(x,'readystatechange');var fallbackBytes=await fallbackResponse.arrayBuffer();if(s.ab)return;if(s.rt==='arraybuffer'){s.res=fallbackBytes;s.txt='';}else if(s.rt==='blob'){s.res=new Blob([fallbackBytes],{type:hval(s,'content-type')||'application/octet-stream'});s.txt='';}else if(s.rt==='json'){var fallbackText=new TextDecoder().decode(fallbackBytes);s.txt='';try{s.res=fallbackText?JSON.parse(fallbackText):null;}catch(err){s.res=null;}}else{s.txt=new TextDecoder().decode(fallbackBytes);s.res=s.txt;}s.rs=3;ev(x,'readystatechange');s.rs=4;ev(x,'readystatechange');ev(x,'load');ev(x,'loadend');return;}var targetLower=String(s.url||'').toLowerCase();var gdServer=/^https?:\/\/(?:[^/]+\.)?(?:boomlings\.com|robtopgames\.org)(?:\/|$)/i.test(s.url||'');if(gdServer){s.st=500;s.stt='';s.rh=[['content-type','text/plain']];s.rs=2;ev(x,'readystatechange');s.txt='-1';s.res=(s.rt==='arraybuffer')?new TextEncoder().encode('-1').buffer:(s.rt==='blob'?new Blob(['-1'],{type:'text/plain'}):(s.rt==='json'?-1:'-1'));s.rs=3;ev(x,'readystatechange');s.rs=4;ev(x,'readystatechange');ev(x,'load');ev(x,'loadend');if(wispDebug())wispDiag('[gd-wisp] terminal -1 reply after exhausted transport:',s.url,e);return;}nativeOpen.apply(x,s.args);x.responseType=s.rt;for(var i=0;i<s.h.length;i++)nativeSet.call(x,s.h[i][0],s.h[i][1]);nativeSend.call(x,b);}catch(f){s.rs=4;ev(x,'readystatechange');ev(x,'error');ev(x,'loadend');if(wispDebug())wispDiag('[gd-wisp] XHR failed:',s.url,e);}} }
function wopen(m,url,async,user,password){if(async===false||typeof url!=='string'||!eligible(url)){this.__gdWispXhrState=null;return nativeOpen.apply(this,arguments);}var s={m:String(m||'GET').toUpperCase(),url:String(url),args:Array.prototype.slice.call(arguments),rs:1,st:0,stt:'',rt:'',txt:'',res:null,h:[],rh:[],sent:false,ab:false,ctrl:new AbortController()};this.__gdWispXhrState=s;install(this,s);ev(this,'readystatechange');}
function wsend(b){var s=this.__gdWispXhrState;if(!s)return nativeSend.apply(this,arguments);s.sent=true;if(b instanceof URLSearchParams){b=b.toString();if(!s.h.some(function(p){return p[0].toLowerCase()==='content-type';}))s.h.push(['Content-Type','application/x-www-form-urlencoded;charset=UTF-8']);}ev(this,'loadstart');finish(this,s,b);}
window.__gdWispEligible=eligible;
window.__gdWispFetch=doFetch;
window.__gdWispInit=getClient;
window.__gdWispWispURL=WISP;
window.__gdWispOpen=wopen;
window.__gdWispSend=wsend;
window.__gdWispPool=WISP_POOL.slice();
XMLHttpRequest.prototype.open=wopen;
XMLHttpRequest.prototype.setRequestHeader=function(n,v){var s=this.__gdWispXhrState;if(!s)return nativeSet.apply(this,arguments);s.h.push([String(n),String(v)]);};
XMLHttpRequest.prototype.getResponseHeader=function(n){var s=this.__gdWispXhrState;if(!s)return nativeGet.apply(this,arguments);return s.rs<2?null:hval(s,n);};
XMLHttpRequest.prototype.getAllResponseHeaders=function(){var s=this.__gdWispXhrState;if(!s)return nativeAll.apply(this,arguments);return s.rs<2?'':hall(s);};
XMLHttpRequest.prototype.abort=function(){var s=this.__gdWispXhrState;if(!s)return nativeAbort.apply(this,arguments);s.ab=true;try{s.ctrl.abort();}catch(e){}s.rs=0;ev(this,'abort');ev(this,'loadend');};
XMLHttpRequest.prototype.send=wsend;
window.__gdOnlineTransport='cyberacademy-libcurl-wisp-pool-v1';
})();