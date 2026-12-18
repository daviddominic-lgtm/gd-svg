(function(){
var load=document.getElementById('gdLoad');
var pct=document.getElementById('gdLoadPct');
var tip=document.createElement('div');
tip.id='gdLoadTip';
tip.style.position='absolute';
tip.style.left='50%';
tip.style.transform='translateX(-50%)';
tip.style.bottom='var(--gd-tip-bottom)';
tip.style.width='min(92vw,460px)';
tip.style.textAlign='center';
tip.style.font='400 14.4px/1.5 system-ui,sans-serif';
tip.style.color='#8aa6d4';
tip.style.opacity='1';
tip.style.transition='opacity .22s ease';
tip.style.pointerEvents='auto';
tip.style.cursor='pointer';
tip.style.userSelect='none';
load.appendChild(tip);
var tips=[
{text:'Press Tab to open the tools menu (export, import, clear cache).',weight:2},
{text:'Lagging? Add ?res=low at the end of the URL.'},
{text:'The downloaded version works offline after the first load.'},
{text:"The game saves your progress automatically, so you don't have to."},
{text:'Your progress is saved in this browser. Export a backup from the Tab menu.'},
{text:'Clearing your browser data also deletes your progress.'},
{text:'Click once to go fullscreen. Hold Esc to exit.'},
{text:'Progress is saved per website address, so always play from the same one.'},
{text:'Use Import in the Tab menu to move your progress to another browser or device.'},
{text:'The first load is the slowest. After that, the game files are cached.'},
{text:'Online levels failing? Wait a moment and try again.'},
{text:'Feedback and bug reports are welcome on GitHub (Issues tab):',link:'https://github.com/Ale7208/Geometry-Dash-webport',weight:2},
{text:'Pro tip: Avoid the pointy triangles.'},
{text:"Tip: If you think you're jumping too early, you're probably jumping too early."},
{text:"Tip: Don't go to Bloodbath after beating Stereo Madness."},
{text:'fire in the hole'},
{text:'This loading bar is a lie'},
{text:'Remember: The 99% fail is part of the experience.'},
{text:'Your spacebar is crying for help.'},
{text:"Practice mode is not cheating, it's therapy."},
{text:'Tip: Blame the hitbox, never yourself.'},
{text:'Counting your attempts... Error: Number too big.'},
{text:'One more attempt means one more attempt. Probably.'},
{text:"The level doesn't know you said this was your last attempt."},
{text:'Coins are optional. Curiosity is not.'},
{text:'A checkpoint is a tiny victory. Enjoy it.'},
{text:"Don't rush the jump. The spikes aren't going anywhere."},
{text:"The soundtrack is part of the challenge. You're welcome."},
{text:'Pro tip: Blink after you beat the level.'},
{text:'Tip: If the screen turns upside down, just flip your monitor.'},
{text:'Have you tried turning your skill off and on again?'},
{text:'Do not trust the first jump of any level.'},
{text:'Wave mode: Where straight lines go to die.'},
{text:"Tip: Don't look at the percentage."},
{text:'Please do not feed the Clubstep monsters.'},
{text:'Never celebrate before the end wall.'},
{text:'RubRub added one extra spike just to mess with you.'},
{text:'Geometry Dash belongs to RobTop. Buy the original game to support him.'},
{text:'Downloaded songs are stored in your browser, so you only download them once.'},
{text:'Cloud saving and loading work with your Geometry Dash account.'},
{text:"Login failed? Try again. The error often comes from RobTop's servers."},
{text:'You can paste text into the game with Ctrl+V.'},
{text:'Reset progress in the Tab menu deletes your save. Export a backup first.'},
{text:"If your browser asks before closing the page, it's protecting your save."},
{text:'Questions? Ask in the Q&A section of GitHub Discussions ',link:'https://github.com/Ale7208/Geometry-Dash-webport/discussions/categories/q-a',linkText:'https://github.com/Ale7208/Geometry-Dash-webport/discussions/categories/q-a',inlineLink:true},
{text:'The official address is gd-webport.pages.dev. Any similar one is a copy made by someone else.'},
{text:'Port by Bog. Modded by Ale7208.'},
{text:'You can see my GitHub repositories at ',link:'https://github.com/Ale7208/',linkText:'https://github.com/Ale7208/',after:' I have very few repositories for now, but I may make more webports in the future.',inlineLink:true},
{text:'Skill issue detected. Restarting...'},
{text:'Your next attempt will definitely be the one.'},
{text:'The spike was innocent. Probably.'},
{text:'Warning: Excessive confidence detected.'},
{text:"You didn't fail. You discovered a new way to lose."},
{text:'99% is just 100% with bad timing.'},
{text:'Remember to collect the secret coins.'},
{text:'The cube is not responsible for your decisions.'},
{text:'Ship control: easier said than done.'},
{text:'Practice mode: Your best friend and worst enemy.'},
{text:'The wave demands precision.'},
{text:'Dash or be dashed.'},
{text:'Pro tip: Spikes are not collectible.'},
{text:"Try not to hit anything. That's the objective."},
{text:"Holding the jump button won't solve everything."},
{text:'The pause button is not a checkpoint.'},
{text:'Press Ctrl+W for a surprise!'},
{text:'You can help this port reach more people by starring the project repository: ',link:'https://github.com/Ale7208/Geometry-Dash-Webport',linkText:'github.com/Ale7208/Geometry-Dash-Webport',inlineLink:true,weight:2},
{text:"You had one job: Don't hit the spike."},
{text:"Your death has been recorded. Thank you for your contribution."},
{text:'The floor is lava. Literally.'},
{text:"That wasn't lag. That was a skill issue."},
{text:'Achievement unlocked: Died in a new way.'},
{text:'Your best attempt is still waiting for you.'},
{text:'Stereo Madness was just the tutorial.'},
{text:'Clubstep wants to know your location.'},
{text:'Deadlocked is not responsible for your sanity.'},
{text:"Don't underestimate the triple spike."},
{text:'Every demon has its day.'},
{text:'The green orb is your friend. Usually.'},
{text:'Pro tip: Gravity is not optional.'},
{text:'Have you considered not dying?'},
{text:'Remember: You can jump, but you cannot fly.'},
{text:'If in doubt, blame the hitboxes.'},
{text:'The next attempt has a 100% chance of happening.'},
{text:'Found a bug? Report it on GitHub.'},
{text:'Enjoying the Webport? Leave a star on GitHub!'},
{text:'Keep your browser updated for the best experience.'},
{text:'Hold down to keep jumping'},
{text:'Listen to the music to help time your jumps'},
{text:'Use practice mode to learn the layout of a level'},
{text:"Spikes are not your friends, don't forget to jump"},
{text:'Pro tip: Jump'},
{text:"Pro tip: Don't crash"},
{text:'Build your own levels using the level editor'},
{text:"Customize your character's icon and color!"},
{text:'Unlock new icons and colors by completing achievements!'},
{text:'Go online to play other players levels!'},
{text:'You can download all songs from the level select page!'},
{text:'A wild RubRub appeared!'},
{text:'RubRub was here'},
{text:'Fake spikes are fake'},
{text:"It's all in the timing"},
{text:'Does anyone even read this?'},
{text:"Why don't you go outside?"},
{text:'Only one button required to crash'},
{text:'Play, Crash, Rage, Quit, Repeat'},
{text:'What if the spikes are the good guys?'},
{text:'Press Save progress in the Tab menu to force a save.'},
{text:'Now in SVG!'}
];
var previousTip=-1;
var tipHovered=false;
var tipTimer=null;
var tipFadeTimer=null;
function chooseTip(){
var totalWeight=0;
for(var i=0;i<tips.length;i++){
if(i!==previousTip)totalWeight+=tips[i].weight||1;
}
var roll=Math.random()*totalWeight;
for(var j=0;j<tips.length;j++){
if(j===previousTip)continue;
var weight=tips[j].weight||1;
if(roll<weight)return j;
roll-=weight;
}
throw new Error('Unable to select a loading tip.');
}
function showTip(){
var next=chooseTip();
previousTip=next;
var item=tips[next];
while(tip.firstChild)tip.removeChild(tip.firstChild);
tip.appendChild(document.createTextNode(item.text));
if(item.link){
if(!item.inlineLink)tip.appendChild(document.createElement('br'));
var link=document.createElement('a');
link.href=item.link;
link.target='_blank';
link.rel='noopener noreferrer';
link.textContent=item.linkText||'github.com/Ale7208/Geometry-Dash-webport';
link.style.color='#6fc3ff';
link.style.textDecoration='underline';
link.style.pointerEvents='auto';
tip.appendChild(link);
if(item.after)tip.appendChild(document.createTextNode(item.after));
}
}
function advanceTip(){
if(tipFadeTimer!==null)clearTimeout(tipFadeTimer);
tip.style.opacity='0';
tipFadeTimer=setTimeout(function(){
showTip();
tip.style.opacity='1';
tipFadeTimer=null;
},220);
}
function startTipTimer(){
if(tipTimer!==null)clearInterval(tipTimer);
tipTimer=setInterval(function(){
if(failed||tipHovered)return;
advanceTip();
},6000);
}
showTip();
tip.addEventListener('mouseenter',function(){tipHovered=true;});
tip.addEventListener('mouseleave',function(){tipHovered=false;});
tip.addEventListener('click',function(e){
e.stopPropagation();
if(e.target.closest&&e.target.closest('a'))return;
advanceTip();
startTipTimer();
});
startTipTimer();
var totals={wasm:123481510,data:322237583};
var loaded={wasm:0,data:0};
var shown=1;
pct.style.setProperty('--p',shown);
var completed=false;
var failed=false;
var completionTimer=null;
var hideTimer=null;
function update(){
if(completed||failed)return;
var value=Math.floor((loaded.wasm+loaded.data)/(totals.wasm+totals.data)*100);
value=Math.max(1,Math.min(99,value));
if(value>shown){shown=value;pct.style.setProperty('--p',shown);}
}
var originalSetAssetBar=window.setAssetBar;
window.setAssetBar=function(which,amount,total){
if(which==='wasm'||which==='data'){
loaded[which]=Math.max(0,Number(amount)||0);
if(Number(total)>0)totals[which]=Number(total);
update();
}
return originalSetAssetBar.apply(this,arguments);
};
function hide(){
if(failed)return;
if(completionTimer!==null)clearTimeout(completionTimer);
if(tipTimer!==null)clearInterval(tipTimer);
if(tipFadeTimer!==null)clearTimeout(tipFadeTimer);
pct.style.setProperty('--p',100);
load.classList.add('off');
try{if(window.gdLoadFrameDone)window.gdLoadFrameDone();}catch(e){}
hideTimer=setTimeout(function(){
load.style.display='none';
},700);
}
function complete(){
if(completed||failed)return;
completed=true;
pct.style.setProperty('--p',100);
completionTimer=setTimeout(hide,300);
}
var originalFirstFrame=window.gdFirstFrame;
window.gdFirstFrame=function(){
try{if(window.gdLoadFrameStart)window.gdLoadFrameStart();}catch(e){}
complete();
if(typeof originalFirstFrame==='function')return originalFirstFrame.apply(this,arguments);
};
var bodyObserver=new MutationObserver(function(){
if(document.body.classList.contains('playing'))complete();
});
bodyObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
var overlay=document.getElementById('errOverlay');
function hideForError(){
failed=true;
if(completionTimer!==null)clearTimeout(completionTimer);
if(hideTimer!==null)clearTimeout(hideTimer);
if(tipTimer!==null)clearInterval(tipTimer);
if(tipFadeTimer!==null)clearTimeout(tipFadeTimer);
load.style.display='none';
}
var errorObserver=new MutationObserver(function(){
if(overlay.classList.contains('on'))hideForError();
});
errorObserver.observe(overlay,{attributes:true,attributeFilter:['class']});
if(overlay.classList.contains('on'))hideForError();
if(document.body.classList.contains('playing'))complete();
if (document.readyState === 'loading')
document.addEventListener('DOMContentLoaded', gdStart, { once: true });
else gdStart();
window.addEventListener('beforeunload',function(e){
if(window.__gdSkipBeforeUnloadSave)return;
if(!window.__gdRuntimeReady)return;
if(gdSaveTimer)clearTimeout(gdSaveTimer);
gdSaveTimer=null;
performSave();
e.preventDefault();
e.returnValue='';
});
/* iOS Safari never fires beforeunload, so a swipe-away or tab close could lose
   the current run. pagehide does fire there (and on desktop it does not prompt),
   so flush the save from both without the dialog. */
window.addEventListener('pagehide',function(){
if(window.__gdSkipBeforeUnloadSave)return;
if(!window.__gdRuntimeReady)return;
if(gdSaveTimer)clearTimeout(gdSaveTimer);
gdSaveTimer=null;
performSave();
});
document.addEventListener('contextmenu',function(e){e.preventDefault();});
function firstPointerDown(e){
var loadTip=document.getElementById('gdLoadTip');
if(loadTip&&loadTip.contains(e.target)){e.stopImmediatePropagation();return;}
var notice=document.getElementById('errOverlay');
if(notice&&notice.contains(e.target))return;
var menu=document.getElementById('gdUtilityMenu');
if(menu&&menu.contains(e.target))return;
document.removeEventListener('pointerdown',firstPointerDown,true);
var audio=window.Module&&window.Module.gdAudioContext;
if(audio&&audio.state==='suspended')audio.resume();
if(!document.fullscreenElement){var button=document.getElementById('fsBtn');if(button)button.click();}
}
document.addEventListener('pointerdown',firstPointerDown,true);
})();