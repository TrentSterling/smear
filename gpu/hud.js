// A single quiet gameplay HUD. Actions live in the menu; machines have real switches.
const playHUD=document.createElement('div');playHUD.id='play-hud';playHUD.hidden=true;playHUD.innerHTML='<div id="tool-readout"><div id="equipped-tool"></div><div id="weapon-ammo"></div><div id="play-state"></div></div><div id="interaction-hint"></div><div id="play-toast" role="status"></div>';document.body.appendChild(playHUD);
const menuLinks=document.createElement('div');menuLinks.className='menu-links';
for(const [id,title,action]of [['play-toys','Toybox',openToybox],['play-demos','Try a demo',()=>openToybox('demos')],['play-tune','Settings',()=>openPanel('tune')],['play-help','Quick help  ?',toggleQuickHelp],['play-profile','Performance',()=>runtimeProfiler.show(true)],['play-about','About',()=>openPanel('about')],['play-sound','Mute  M',changeMute],['play-slow','Slow motion: off',()=>{slow=!slow;syncQuickOptions();}]]){const b=document.createElement('button');b.id=id;b.textContent=title;b.onclick=action;menuLinks.append(b);}
const replayDemo=document.createElement('button');replayDemo.id='play-replay';replayDemo.hidden=true;
replayDemo.onclick=()=>{if(activeMachineDemo==='accident')buildDeathMachine();else if(activeMachineDemo)buildJunkDemo(activeMachineDemo);};
menuLinks.prepend(replayDemo);
const restoreBuddy=document.createElement('button');restoreBuddy.textContent='Restore buddy';restoreBuddy.id='play-restore';restoreBuddy.onclick=restoreFromMenu;menuLinks.append(restoreBuddy);
$('play-resume').after(menuLinks);
const guideToggle=document.createElement('button');guideToggle.id='guide-toggle';
guideToggle.textContent=guideStep==='done'?'Replay first steps':'Hide first steps';
guideToggle.onclick=()=>setGuideStep(guideStep==='done'?'move':'done');
menuLinks.append(guideToggle);
const guide=document.createElement('aside');guide.id='first-steps';guide.hidden=true;
guide.innerHTML='<strong id="guide-title"></strong><span id="guide-action"></span>';
playHUD.append(guide);
function firstSteps(){
 const cursor=!controller.active&&fpsControl.phase==='cursor'&&fpsControl.mode==='fps';
 if(grab&&!grab.manual&&['move','grab'].includes(guideStep))guideStep='throw';
 const visible=(cursor||guideStep!=='done')&&!compute.placement&&!fpsControl.inspection;
 if(guide.hidden===visible)guide.hidden=!visible;
 if(!visible)return;
 let title,action;
 if(cursor){title='Mouse free';action='Press Tab to look around again.';}
 else if(guideStep==='move'){title='Walk up to a dummy';action=fpsControl.mode==='fps'?'Move with W A S D. Move the mouse to look.':'Move with W A S D. Point the cursor at a dummy.';}
 else if(guideStep==='grab'||(guideStep==='throw'&&!grab)){title='Grab a limb';action='Aim at an arm or leg. Hold the right mouse button.';}
 else if(guideStep==='throw'){title='Give it a throw';action='Swing the mouse and release the button.';}
 else{title='Pick your next toy';action='Press B for tools, props and ready-made demos.';}
 if(controller.active)action=guideStep==='move'?'Left stick moves. Right stick looks.':guideStep==='grab'||(guideStep==='throw'&&!grab)?'Aim with the right stick. Hold LT on a limb.':guideStep==='throw'?'Swing the right stick and release LT.':'Press B for the Toybox.';
 hudText('guide-title',title);hudText('guide-action',action);
}
const help=document.createElement('div');help.id='play-help-content';help.hidden=true;help.innerHTML='<h2>Quick help</h2><p>W A S D to move. Move the mouse to look.</p><p id="help-tool"></p><p>B opens the Toybox. Backtick swaps to your previous tool. Tab frees or captures the mouse.</p>';
$('play-cursor').before(help);help.append($('play-cursor'),$('play-defaults'));
const toolActions=['Hold left mouse on a limb. Swing and release to throw, or hold Y and pull away to tear it free.','Hold left mouse to fire. Y aims.','Hold left mouse to pour.','Click to swing.','Click to throw.','Hold left mouse to launch.','Hold left mouse to mop. Press Y over a bucket to wring.','Hold left mouse to blow.','Hold left mouse to wash.','Hold left mouse to vacuum. Y reverses.','Hold left mouse to attract. Y launches.','Click to place a charge. G detonates.','Click to fire.','Click to launch a blade.'];
let helpOrigin=null;
function toggleQuickHelp(){
 if(help.hidden){
  helpOrigin=paused?'menu':document.pointerLockElement===canvas?'locked':fpsControl.mode==='fps'?'free':'cursor';
  if(!paused)pauseControls();
  help.hidden=false;updateHelpHints();
 }else{
  help.hidden=true;
  if(helpOrigin==='locked')requestLook();else if(helpOrigin==='free')freeCursor();else if(helpOrigin==='cursor')setControlMode('cursor',false);
  helpOrigin=null;
 }
}
function updateHelpHints(){
 help.querySelector('p').textContent=controller.active?'Left stick moves. Right stick looks.':'W A S D to move. Move the mouse to look.';
  help.querySelector('p:last-of-type').textContent=controller.active?'B opens the Toybox. D-pad navigates. A selects. Menu pauses.':'B opens the Toybox. Backtick swaps tools. Tab frees or captures the mouse.';
  hudText('help-tool',toolLibrary[tool][0]+': '+(controller.active?controllerToolHint():toolActions[tool]));
}
function controllerToolHint(){
 if(tool===0)return 'LT grabs. Hold Y and pull away to tear. D-pad moves held parts.';
 return toolActions[tool].replace(/left mouse/gi,'RT').replace(/^Click/,'Press RT').replace('G detonates','Y detonates');
}
const padLegend=document.createElement('p');controlOverlay.querySelector('section').append(padLegend);
padLegend.textContent='D-pad or stick moves. A selects. B goes back.';
function syncQuickOptions(){
 padLegend.hidden=!controller.active;
 if(!help.hidden)updateHelpHints();if(!toybox.hidden&&$('toy-title').textContent==='Toybox')updateToyHints();

 hudText('play-sound',soundOn?'Mute  M':'Unmute  M');hudText('play-slow','Slow motion: '+(slow?'on':'off'));
 hudText('play-help',controller.active?'Quick help':'Quick help  ?');if(controller.active)hudText('play-sound',soundOn?'Mute':'Unmute');
 hudText('quick-keys',controller.active?'View: help   B: Toybox':(soundOn?'? Help   /   M Mute':'? Help   /   M Unmute'));
}
function changeMute(){toggleSound();updateScrape(0,0);syncQuickOptions();}
const quickKeys=document.createElement('div');quickKeys.id='quick-keys';playHUD.append(quickKeys);syncQuickOptions();
controlStyle.textContent+=`#play-menu{background:#0b191a80}#play-menu section{box-sizing:border-box;width:min(390px,calc(100vw - 32px));padding:26px;max-height:calc(100vh - 40px);overflow:auto;box-shadow:none}#play-menu h1{font-size:30px;margin:10px 0}#play-menu .menu-links{display:grid;grid-template-columns:1fr 1fr;margin:10px 0 16px;gap:6px}#play-menu .menu-links button{background:none;color:#d9e1d7;border-color:#425a58;text-align:left;font-size:14px;padding:11px}#play-menu button:hover{filter:brightness(1.16)}#play-menu button:focus-visible{outline:2px solid #eee0bd;outline-offset:3px}#play-menu #play-defaults{font-size:11px!important}#play-help-content[hidden]{display:none}
#quick-keys{position:fixed;bottom:10px;right:12px;padding:4px 7px;background:#122125db;color:#eee6ce;font-size:13px}#first-steps{position:fixed;bottom:clamp(14px,4vh,40px);left:clamp(12px,3vw,40px);max-width:calc(100vw - 48px);padding:10px 14px;border-left:3px solid #dfbd70;background:#112124f5;color:#eee6ce}#first-steps[hidden]{display:none}#first-steps strong,#first-steps span{display:block}#first-steps strong{font:20px 'Smear Display',sans-serif}#first-steps span{font-size:15px;margin-top:3px}
#play-hud{pointer-events:none;color:#fff5df;font:16px Arial;--aim-x:50vw;--aim-y:50vh}#play-hud[hidden]{display:none}
#tool-readout{position:fixed;right:12px;bottom:42px;max-width:min(340px,50vw);text-align:right}
#tool-readout[hidden],#tool-readout [hidden]{display:none}
#play-hud #equipped-tool{position:static;transform:none;font-size:17px;line-height:1.2;letter-spacing:.2px}
#weapon-ammo,#play-state{font-size:14px;line-height:1.4;color:#f4d69a}
#interaction-hint{position:fixed;top:calc(var(--aim-y) + 108px);left:var(--aim-x);transform:translateX(-50%);padding:6px 10px;background:#0c181dea;font-size:18px}#interaction-hint:empty{display:none}
#play-toast{position:fixed;top:calc(var(--aim-y) + 150px);left:var(--aim-x);transform:translateX(-50%);max-width:min(560px,75vw);text-align:center;font-size:16px;line-height:1.5}

`;
function hudText(id,value){const element=$(id);if(element.textContent!==value)element.textContent=value;}
function hudFade(id,remaining){const element=$(id),alpha=String(Math.round(clamp(remaining/350,0,1)*20)/20);if(element.style.opacity!==alpha)element.style.opacity=alpha;}
drawHUDLive=()=>{
 hideHUDLayer(badgeLayer);hideHUDLayer(demoLayer);if(footerHUD.style.display!=='none')footerHUD.style.display='none';
 const visible=window.__smearComputeReady&&showHUD&&!panel&&!paused&&toybox.hidden&&!runtimeProfiler.visible;if(playHUD.hidden===visible)playHUD.hidden=!visible;
 if(!visible){reticleSurface=[];hideHUDLayer(aimLayer);return;}
 firstSteps();
 const aim=aimXY(),gap=tool===1?4+viewKick*19:4,hit=simTime<hitMarkerUntil;
 drawAimSurface(aim.x,aim.y,hit);
 if(playHUD.dataset.aim!==aim.x+','+aim.y){playHUD.dataset.aim=aim.x+','+aim.y;playHUD.style.setProperty('--aim-x',aim.x+'px');playHUD.style.setProperty('--aim-y',aim.y+'px');}
 const words=compute.cache.toolbox||[],reloading=reloadAge<reloadDuration;let ammo='';
 if(tool===6)ammo=Math.min(100,Math.round((words[0]||0)/16777216/.25*100))+'% soaked';if(tool===9)ammo=Math.min(100,Math.round((words[1]||0)/16777216/2*100))+'% full';
 if(reloading)ammo='Reloading '+Math.round(reloadAge/reloadDuration*100)+'%';
 hudText('equipped-tool',toolLibrary[tool][0]);hudText('weapon-ammo',ammo);
 const remaining=toolHintUntil-performance.now(),hint=slow?'0.25x speed | T to restore':remaining>0&&(guide.hidden||tool!==0)?(fpsControl.phase==='cursor'&&!controller.active?'Tab to capture mouse':controller.active?controllerToolHint():toolActions[tool]):'';
 const showToolName=remaining>0&&hint!=='';
 const nameLabel=$('equipped-tool'),readout=$('tool-readout'),hideReadout=!showToolName&&!ammo&&!hint;
 if(nameLabel.hidden===showToolName)nameLabel.hidden=!showToolName;
 if(readout.hidden!==hideReadout)readout.hidden=hideReadout;
 hudText('play-state',hint);hudFade('play-state',slow?350:remaining);
 const target=compute.cache.control||0;const name=target?toyNames[compute.props[(target&255)-1]?.box.propKind]||'machine':'';
 hudText('interaction-hint',!grab&&!compute.placement&&target?(controller.active?'X':'E')+' - '+(target&256?'Stop ':'Start ')+name:'');
 hudText('play-toast',grab?(remaining>0?(tool===0&&grab.body.prop==null?(controller.active?'Hold Y and pull away. D-pad moves the limb.':'Hold Y and pull away. Wheel moves it.'):'Wheel moves. Q/E rotates.'):''):performance.now()/1000<toastUntil?toast:'');hudFade('play-toast',grab?remaining:toastUntil*1000-performance.now());
};
