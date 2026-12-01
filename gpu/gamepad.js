// Browser-standard gamepads use positional button indices regardless of transport.
const controller={active:false,index:-1,buttons:[],moveX:0,moveY:0,run:false,brace:false,turn:0,blocked:false};
function resetController(){
 controller.moveX=controller.moveY=controller.turn=0;
 controller.run=controller.brace=false;
}
function controllerResume(){
 help.hidden=true;helpOrigin=null;panel=null;paused=false;fpsControl.phase='playing';
 mouse.x=W/2;mouse.y=H/2;document.activeElement?.blur();syncControlMenu();startAudio();
}
function menuItems(root){
 return [...root.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary')].filter(el=>el.getClientRects().length);
}
function focusNext(root,dx,dy){
 const items=menuItems(root);
 if(!items.length)return;
 const current=document.activeElement;
 if(!items.includes(current)){items[0].focus();return;}
 const rect=current.getBoundingClientRect(),cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;
 let best=null,score=Infinity;
 for(const item of items){
  const box=item.getBoundingClientRect(),x=box.x+box.width/2-cx,y=box.y+box.height/2-cy;
  const ahead=x*dx+y*dy,side=Math.max(0,Math.abs(x*dy-y*dx)-(dy?(box.width+rect.width):(box.height+rect.height))/2);
  if(ahead<=2||side>ahead+4)continue;
  const cost=ahead+side*3;if(cost<score){score=cost;best=item;}
 }
 if(best)best.focus();
}
const padKeys=document.createElement('div');padKeys.id='pad-keys';padKeys.hidden=true;
$('toy-search').after(padKeys);
for(const key of [...'abcdefghijklmnopqrstuvwxyz0123456789','Space','Delete','Done']){
 const b=document.createElement('button');b.type='button';b.textContent=key;
 b.onclick=()=>{
  const search=$('toy-search');
  if(key==='Done'){closePadKeys();return;}
  search.value=key==='Delete'?search.value.slice(0,-1):search.value+(key==='Space'?' ':key);
  filterToys();
 };
 padKeys.append(b);
}
function closePadKeys(){padKeys.hidden=true;$('toy-search').focus();}
let stickRepeatAt=0,lastMenuDirection='',padPanel=null,padPanelIndex=0;
function menuDirection(pressed,mx,my){
 const direct=[14,15,12,13].find(i=>pressed(i));
 if(direct!==undefined)return direct;
 const d=Math.max(Math.abs(mx),Math.abs(my))<.48?'':Math.abs(mx)>Math.abs(my)?(mx<0?14:15):(my<0?12:13);
 const now=performance.now(),changed=d!==lastMenuDirection;lastMenuDirection=d;
 if(d!==''&&(changed||now>=stickRepeatAt)){stickRepeatAt=now+(changed?380:145);return d;}
 return -1;
}
function browseMenu(root,d,pressed){
 if(pressed(4)||pressed(5)){
  const items=menuItems(root),idx=items.indexOf(document.activeElement);
  if(items.length)items[(idx+(pressed(4)?-1:1)+items.length)%items.length].focus();
 }else if(d>=0)focusNext(root,d===14?-1:d===15?1:0,d===12?-1:d===13?1:0);
}
function pollController(dt){
 if(!navigator.getGamepads||document.hidden||controller.blocked)return;
 let pads;try{pads=navigator.getGamepads();}catch{return;}
 if(padSetup){const raw=pads[padSetup.index];if(raw&&rawKey(raw)===padSetup.id)captureBinding(raw);else{padSetup=null;setupBox.hidden=true;}return;}
 const rawPads=Array.from(pads);
 if(controller.rawCancel&&!rawPads.some(p=>p&&rawKey(p)===controller.rawCancel&&p.buttons.some(b=>b.pressed)))controller.rawCancel=null;
 const unknown=rawPads.find(p=>p&&p.mapping!=='standard'&&rawKey(p)!==controller.rawCancel&&!mappedPad(p)&&p.buttons.some(b=>b.pressed));
 if(unknown&&!controller.active&&controlOverlay.style.display==='flex'){setupRaw(unknown);return;}
 pads=rawPads.map(mappedPad);
 const valid=p=>p&&p.connected!==false&&p.mapping==='standard';
 const pad=valid(pads[controller.index])?pads[controller.index]:Array.from(pads).find(p=>valid(p)&&p.buttons.some(b=>b.pressed));
 if(!pad){
  if(controller.active){resetController();clearPlayInput();pauseControls();controller.active=false;syncQuickOptions();}
  controller.buttons=[];controller.index=-1;return;
 }
 const down=pad.buttons.map(b=>b.pressed||b.value>.55);
 const pressed=i=>!!down[i]&&!controller.buttons[i],released=i=>!down[i]&&!!controller.buttons[i];
 const stick=(i)=>{const x=pad.axes[i]||0,y=pad.axes[i+1]||0,r=Math.hypot(x,y);const gain=r>.18?Math.min(1,(r-.18)/.82)/r:0;return [x*gain,y*gain];};
 const [mx,my]=stick(0),[lx,ly]=stick(2);
 if(!controller.active&&(down.some((_,i)=>pressed(i))||mx||my||lx||ly)){
  controller.active=true;syncQuickOptions();syncControlMenu();
 }
 controller.index=pad.index;
 if(!controller.active){controller.buttons=down;return;}
 const commit=()=>{controller.buttons=down;};
 if(!compute.ready){
  const loading=$('loading');
  if(pressed(0)&&!loading.classList.contains('exploring')){loading.classList.add('exploring');controllerResume();}
  if(loading.classList.contains('exploring')){
   controller.moveX=mx;controller.moveY=my;yaw-=lx*dt*2.9*tune.look;
   pitch=clamp(pitch-ly*dt*2.3*tune.look,-1.48,1.46);camera.rotation.set(pitch,yaw,0,'YXZ');
  }
  commit();return;
 }
 if(padPanel!==panel){padPanel=panel;padPanelIndex=0;}
 if(panel||runtimeProfiler.visible||paused||!toybox.hidden||fpsControl.phase==='ready'){
  resetController();
  const d=menuDirection(pressed,mx,my),back=pressed(1)||pressed(9);
  if(runtimeProfiler.visible){
   const root=$('runtime-profile'),el=document.activeElement;
   if(back){runtimeProfiler.show(false);$('play-profile').focus();}
   else if(el?.tagName==='SELECT'&&(pressed(0)||d===14||d===15)){
    el.selectedIndex=(el.selectedIndex+(d===14?-1:1)+el.options.length)%el.options.length;
    el.dispatchEvent(new Event('change',{bubbles:true}));
   }else if(pressed(0)&&root.contains(el))el.click();
   else browseMenu(root,d,pressed);
  }else if(panel){
   if(back){const from=panel;openPanel(null);$(from==='about'?'play-about':'play-tune').focus();}
   else if(buttons.length){
    let idx=Math.min(padPanelIndex,buttons.length-1);
    const current=buttons[idx];
    if(current?.slider&&(d===14||d===15)){
     const key=current.slider,[lo,hi]=TUNE_RANGES[key],step=key==='drying'||key==='fov'?1:(hi-lo)/40;
     applyTuning({[key]:clamp(tune[key]+(d===14?-step:step),lo,hi)});if(key==='fov'){camera.fov=tune.fov;camera.updateProjectionMatrix();}saveTuning();
    }else{
     if(d>=0||pressed(4)||pressed(5))idx=(idx+(d===12||d===14||pressed(4)?-1:1)+buttons.length)%buttons.length;
     padPanelIndex=idx;const item=buttons[idx];mouse.x=item.x+item.w/2;mouse.y=item.y+item.h/2;
     if(pressed(0)&&!item.slider)runtimeProfiler.action(item.label,item.action);
    }
   }
  }else{
   const inToys=!toybox.hidden,typing=inToys&&!padKeys.hidden,root=inToys&&!resetPrompt.hidden?resetPrompt:typing?padKeys:inToys?toybox:controlOverlay,el=document.activeElement;
   if(back){
    if(inToys)backInToybox();else if(!inToys&&!help.hidden&&helpOrigin==='menu')toggleQuickHelp();
    else{if(inToys)closeToybox();controllerResume();}
   }else if(pressed(0)){
    if(el===$('play-resume')||(!inToys&&!root.contains(el)))controllerResume();
    else if(el===$('toy-search')){padKeys.hidden=false;padKeys.firstChild.focus();}
    else if(el?.tagName==='BUTTON'&&root.contains(el)){
     el.click();
     if(!toybox.hidden&&!typing&&!toybox.contains(document.activeElement))toybox.querySelector('[aria-pressed=true]')?.focus();
     if(!paused&&toybox.hidden&&!compute.placement)controllerResume();
    }else focusNext(root,0,1);
   }else if(inToys&&root===toybox&&(pressed(6)||pressed(7))){
    const tabs=Array.from(toybox.querySelectorAll('[data-category]')),i=tabs.findIndex(tab=>tab.dataset.category===toyCategory);
    tabs[(i+(pressed(6)?tabs.length-1:1))%tabs.length].click();
   }else browseMenu(root,d,pressed);
  }
  commit();return;
 }
 lastMenuDirection='';
 if(pressed(9)){pauseControls();$('play-resume').focus();commit();return;}
 if(pressed(8)){toggleQuickHelp();$('play-help').focus();commit();return;}
 if(pressed(1)){
  if(compute.placement)cancelBuddyPlacement();else openToybox();
  commit();return;
 }
 controller.moveX=mx;controller.moveY=my;controller.run=!!down[10];controller.brace=!!down[3];
 if((mx||my)&&guideStep==='move')guideStep='grab';
 yaw-=lx*Math.abs(lx)*dt*2.9*tune.look;pitch=clamp(pitch-ly*Math.abs(ly)*dt*2.3*tune.look,-1.48,1.46);
 camera.rotation.set(clamp(pitch+recoilPitch,-1.48,1.47),yaw,0,'YXZ');mouse.x=W/2;mouse.y=H/2;
 if(grab){grab.distance=clamp(grab.distance+dt*4*((down[12]?1:0)-(down[13]?1:0)),.55,20);updateGrab();}
 controller.turn=compute.placement||grab?Number(!!down[5])-Number(!!down[4]):0;
 if(!grab&&!compute.placement&&(pressed(4)||pressed(5)))setTool((tool+(pressed(5)?1:13))%14);
 if(!grab&&!compute.placement&&pressed(14)){if(tool===0)beginBuddyPlacement(true);else reloadWeapon();}
 if(!grab&&!compute.placement&&pressed(15))changeMute();
 if(pressed(0))player.jump=true;
 if(pressed(2)){if(compute.placement)confirmBuddyPlacement();else compute.interactMachine();}
 if(pressed(3)&&tool!==0){if(tool===10)compute.secondary();if(tool===11)compute.detonateCharges();}
 if(tool===1)aimDown=controller.brace;
 if(pressed(6)&&!compute.placement){rightGrab=true;grabButton=2;if(!grab)compute.pick();}
 if(pressed(7)){if(compute.placement)confirmBuddyPlacement(!!down[3]);else usePrimary();}
 if(released(6))releaseGameplayButton(2);
 if(released(7))releaseGameplayButton(0);
 commit();
}
function controllerKeyboard(){
 if(!controller.active)return;
 resetController();clearPlayInput(true);controller.active=false;syncQuickOptions();syncControlMenu();
}
window.addEventListener('keydown',controllerKeyboard,true);
window.addEventListener('pointerdown',controllerKeyboard,true);
window.addEventListener('blur',()=>{controller.blocked=true;resetController();});
window.addEventListener('focus',()=>{controller.blocked=false;});
const rawLayouts=new Map();
let padSetup=null;
const rawFields=[
 ['axis',0,'Move the left stick right'],['axis',1,'Move the left stick down'],['axis',2,'Move the right stick right'],['axis',3,'Move the right stick down'],
 ['button',0,'Press Confirm / Jump'],['button',1,'Press Back / Toybox'],['button',2,'Press Use switch'],['button',3,'Press Brace / Alternate'],
 ['button',4,'Press Previous tool'],['button',5,'Press Next tool'],['button',6,'Press Grab'],['button',7,'Press Use tool'],
 ['button',8,'Press Help'],['button',9,'Press Pause'],['button',10,'Press Sprint'],
 ['button',12,'Press D-pad up'],['button',13,'Press D-pad down'],['button',14,'Press D-pad left'],['button',15,'Press D-pad right']
];
function rawKey(p){return 'smear.pad.'+p.id+'.'+p.axes.length+'.'+p.buttons.length;}
function mappedPad(p){
 if(!p||p.connected===false)return null;
 if(p.mapping==='standard')return p;
 const id=rawKey(p);
 if(!rawLayouts.has(id)){
  let map=null;try{const saved=JSON.parse(localStorage.getItem(id));if(Array.isArray(saved)&&saved.length===rawFields.length)map=saved;}catch{}
  rawLayouts.set(id,map);
 }
 const map=rawLayouts.get(id);
 if(!map)return null;
 const axes=[0,0,0,0],buttons=Array.from({length:16},()=>({pressed:false,value:0}));
 rawFields.forEach(([type,slot],i)=>{
  const binding=map[i];if(!binding)return;
  const value=binding.button!==undefined?(p.buttons[binding.button]?.value||0):((p.axes[binding.axis]??binding.zero)-binding.zero)*binding.scale;
  if(type==='axis')axes[slot]=clamp(value,-1,1);
  else{const v=clamp(value,0,1);buttons[slot]={value:v,pressed:v>.55};}
 });
 return {index:p.index,mapping:'standard',buttons,axes};
}
const setupBox=document.createElement('div');setupBox.hidden=true;setupBox.id='controller-setup';
setupBox.innerHTML='<section><h2>Set up controller</h2><p>Release between inputs. Hold two buttons to skip an input or three to cancel.</p><strong></strong><p><button type="button">Skip input</button> <button type="button">Cancel</button></p></section>';
document.body.append(setupBox);
const setupStyle=document.createElement('style');setupStyle.textContent='#controller-setup:not([hidden]){position:fixed;inset:0;z-index:20;display:grid;place-items:center;background:#132426f2;color:#eee3c8}#controller-setup section{padding:20px}#controller-setup button{padding:8px}';document.head.append(setupStyle);
function nextBinding(binding){
 if(!padSetup)return;
 padSetup.bindings.push(binding);padSetup.armed=false;
 if(padSetup.bindings.length===rawFields.length){
  const {id,bindings}=padSetup;rawLayouts.set(id,bindings);try{localStorage.setItem(id,JSON.stringify(bindings));}catch{}
  padSetup=null;setupBox.hidden=true;controller.buttons=Array(16).fill(true);return;
 }
 setupBox.querySelector('strong').textContent=rawFields[padSetup.bindings.length][2];
}
setupBox.querySelector('button').onclick=()=>nextBinding(null);
setupBox.querySelector('button:last-child').onclick=()=>{padSetup=null;setupBox.hidden=true;};
function captureBinding(p){
 const held=p.buttons.filter(b=>b.pressed).length;
 if(held>=2){
  padSetup.pendingButton=null;
  if(padSetup.chord!==held){padSetup.chord=held;padSetup.chordAt=performance.now();}
  if(padSetup.armed&&performance.now()-padSetup.chordAt>550){
   if(held>=3){padSetup=null;setupBox.hidden=true;controller.rawCancel=rawKey(p);}
   else nextBinding(null);
  }
  return;
 }
 padSetup.chord=0;
 const field=rawFields[padSetup.bindings.length],zero=padSetup.zero;
 const axis=p.axes.findIndex((v,i)=>Math.abs(v-zero[i])>.6),button=p.buttons.findIndex(b=>b.pressed);
 if(axis<0&&button<0){if(padSetup.pendingButton!=null){const binding=padSetup.pendingButton;padSetup.pendingButton=null;nextBinding({button:binding});if(!padSetup)return;}padSetup.armed=true;return;}
 if(!padSetup.armed)return;
 if(field[0]==='button'&&button>=0){padSetup.pendingButton=button;return;}
 if(axis>=0)nextBinding({axis,zero:zero[axis],scale:1/(p.axes[axis]-zero[axis])});
}
function setupRaw(p){
 padSetup={id:rawKey(p),index:p.index,zero:Array.from(p.axes),armed:false,bindings:[]};
 pauseControls();setupBox.hidden=false;setupBox.querySelector('strong').textContent=rawFields[0][2];
}
