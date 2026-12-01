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
function focusNext(root,dx,dy){
 const items=[...root.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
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
function pollController(dt){
 if(!navigator.getGamepads||document.hidden||controller.blocked)return;
 let pads;try{pads=navigator.getGamepads();}catch{return;}
 if(padSetup){const raw=pads[padSetup.index];if(raw&&rawKey(raw)===padSetup.id)captureBinding(raw);else{padSetup=null;setupBox.hidden=true;}return;}
 const rawPads=Array.from(pads);
 const unknown=rawPads.find(p=>p&&p.mapping!=='standard'&&!mappedPad(p)&&p.buttons.some(b=>b.pressed));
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
  controller.active=true;syncQuickOptions();
 }
 controller.index=pad.index;
 if(!controller.active){controller.buttons=down;return;}
 const commit=()=>{controller.buttons=down;};
 if(panel||runtimeProfiler.visible){
  resetController();if(pressed(1)||pressed(9)){if(runtimeProfiler.visible)runtimeProfiler.show(false);if(panel)openPanel(null);}
  else if(panel&&buttons.length){
   const item=uiAt(mouse.x,mouse.y);let i=buttons.indexOf(item);
   if(pressed(12)||pressed(14))i=(i-1+buttons.length)%buttons.length;
   if(pressed(13)||pressed(15))i=(i+1)%buttons.length;
   const b=buttons[Math.max(0,i)];mouse.x=b.x+b.w/2;mouse.y=b.y+b.h/2;if(pressed(0))runtimeProfiler.action(b.label,b.action);
  }
  commit();return;
 }
 if(paused||!toybox.hidden||fpsControl.phase==='ready'){
  resetController();const inToys=!toybox.hidden,root=inToys?toybox:controlOverlay;
  if(pressed(1)||pressed(9)){
   if(inToys)closeToybox();controllerResume();
  }else if(pressed(0)){
   const focused=document.activeElement;
   if(focused===$('play-resume')||(!inToys&&!root.contains(focused)))controllerResume();
   else if(focused?.tagName==='BUTTON'&&root.contains(focused)){focused.click();if(inToys&&focused.dataset.category)root.querySelector('[data-group='+focused.dataset.category+']')?.focus();if(!paused&&toybox.hidden&&!compute.placement)controllerResume();}
   else focusNext(root,0,1);
  }else if(pressed(12)||pressed(13)||pressed(14)||pressed(15)){
   focusNext(root,pressed(14)?-1:pressed(15)?1:0,pressed(12)?-1:pressed(13)?1:0);
  }
  commit();return;
 }
 if(pressed(9)){pauseControls();$('play-resume').focus();commit();return;}
 if(pressed(8)){toggleQuickHelp();$('play-help').focus();commit();return;}
 if(pressed(1)){
  if(compute.placement)cancelBuddyPlacement();else{openToybox();toybox.querySelector('[aria-pressed=true]')?.focus();}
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
 resetController();clearPlayInput(true);controller.active=false;syncQuickOptions();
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
setupBox.innerHTML='<section><h2>Set up controller</h2><p>Release the controls between inputs.</p><strong></strong><p><button type="button">Skip input</button> <button type="button">Cancel</button></p></section>';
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
 const field=rawFields[padSetup.bindings.length],zero=padSetup.zero;
 const axis=p.axes.findIndex((v,i)=>Math.abs(v-zero[i])>.6),button=p.buttons.findIndex(b=>b.pressed);
 if(axis<0&&button<0){padSetup.armed=true;return;}
 if(!padSetup.armed)return;
 if(field[0]==='button'&&button>=0){nextBinding({button});return;}
 if(axis>=0)nextBinding({axis,zero:zero[axis],scale:1/(p.axes[axis]-zero[axis])});
}
function setupRaw(p){
 padSetup={id:rawKey(p),index:p.index,zero:Array.from(p.axes),armed:false,bindings:[]};
 pauseControls();setupBox.hidden=false;setupBox.querySelector('strong').textContent=rawFields[0][2];
}
