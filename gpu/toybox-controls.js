let selectedProp=null,activeMachineDemo=null,toyCategory='tools';
const toyNames=['','crate','barrel','paint bucket','fan','conveyor','glass panel','ceramic jug','metal can','crusher','','','spring launcher','spinning sweeper'];
const toolLibrary=[
 ['Grab','1','Pick up, throw and stack. Wheel moves a held object; Q/E twists it.'],
 ['Pistol','2','Precise shots push blood and break fragile junk.'],['Spill','3','Hold to pour.'],
 ['Spiked bat','4','Repeated swings bruise and loosen joints.'],['Grenade','5','Throw a timed explosive.'],['Rocket','6','Hold for rapid rockets.'],
 ['Mop','7','Clean floor spills. Y over a bucket wrings the mop.'],['Blower','8','Push wet blood, loose parts and boards.'],
 ['Washer','9','Clean stains and drive dirty runoff.'],['Wet vacuum','0','Clean up blood and loose debris. Y reverses.'],
 ['Magnet','−','Hold to pull barrels, cans and metal fragments within 7 m. Y launches.'],
 ['Sticky charges','=','Throw to attach. G or Y detonates.'],['Shotgun','Z','Twelve pellets, heavy impacts.'],['Sawblade','J','Bouncing blades cut and carve through blood.']
];
const toybox=document.createElement('div');toybox.id='toybox';toybox.hidden=true;
toybox.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="toy-title"><header><div><small>SMEAR</small><h2 id="toy-title">Toybox</h2></div><button id="toy-close" aria-label="Close Toybox">Close <kbd>B</kbd></button></header><nav aria-label="Toybox categories"></nav><input id="toy-search" type="search" placeholder="Find a tool" aria-label="Search Toybox"><div id="toy-items"></div><p class="toy-hint">Select a tool to equip it. Scroll the wheel in the room to switch.</p></section>';
document.body.appendChild(toybox);
const toyHistory=[];
const focusByCategory=new Map();
let toyOrigin=null;
const browseKey='smear.toybox.browse.v1';
try{
 const saved=JSON.parse(localStorage.getItem(browseKey));
 if(['tools','props','demos','room'].includes(saved?.category)){
  toyCategory=saved.category;
  for(const [category,title] of Object.entries(saved.focus||{}))if(typeof title==='string')focusByCategory.set(category,title);
 }
}catch{}
function saveBrowsePosition(){
 try{localStorage.setItem(browseKey,JSON.stringify({category:toyCategory,focus:Object.fromEntries(focusByCategory)}));}catch{}
}

const toySheet=toybox.querySelector('section');
const resetPrompt=document.createElement('div');
resetPrompt.id='reset-prompt';resetPrompt.hidden=true;
resetPrompt.setAttribute('role','alertdialog');resetPrompt.setAttribute('aria-labelledby','reset-title');
resetPrompt.innerHTML='<h2 id="reset-title">Reset the entire room?</h2><p>Clear all stains and loose parts. Restore the original buddies, props and switches.</p><button id="reset-keep">Keep my scene</button> <button id="reset-confirm">Clear scene and stains</button>';
toySheet.append(resetPrompt);
toySheet.addEventListener('focusin',event=>{
 const el=event.target;if(!controller.active||!el.closest('#toy-items,#pad-keys'))return;
 const r=el.getBoundingClientRect(),top=toybox.querySelector('nav').getBoundingClientRect().bottom+4,bottom=toySheet.getBoundingClientRect().bottom-4;
 if(r.top<top)toySheet.scrollTop-=top-r.top;else if(r.bottom>bottom)toySheet.scrollTop+=r.bottom-bottom;
});
function focusCard(title){
 const card=Array.from($('toy-items').querySelectorAll('button')).find(b=>b.dataset.title===title&&!b.dataset.recent);
 (card||toybox.querySelector('[data-category="'+toyCategory+'"]')).focus();
}
function setResetPrompt(open){
 for(const el of toySheet.children)if(el!==resetPrompt)el.toggleAttribute('inert',open);
 resetPrompt.hidden=!open;toySheet.classList.toggle('confirming',open);
 if(open)$('reset-keep').focus();else focusCard('Full room reset');
}
$('reset-keep').onclick=()=>setResetPrompt(false);
$('reset-confirm').onclick=()=>{setResetPrompt(false);resetWorld();compute.action=6;compute.submit(0);closeToybox();if(controller.active)controllerResume();};

function backInToybox(){
 if(!resetPrompt.hidden){setResetPrompt(false);return;}
 if(!padKeys.hidden){closePadKeys();return;}
 if($('toy-search').value){$('toy-search').value='';filterToys();$('toy-search').focus();return;}
 const prior=toyHistory.pop();
 if(prior){toyCategory=prior.category;filterToys();focusCard(prior.focus);return;}
 if(toyOrigin){const from=toyOrigin;closeToybox(false);pauseControls();from.focus();return;}
 closeToybox();if(controller.active)controllerResume();
}
for(const [id,title]of [['tools','Tools'],['props','Props'],['demos','Demos'],['room','Room']]){
 const b=document.createElement('button');b.dataset.category=id;b.textContent=title;
 b.onclick=()=>{
  if(id!==toyCategory){
   const previous=toyHistory.findIndex(h=>h.category===id);
   if(previous>=0)toyHistory.splice(previous);else toyHistory.push({category:toyCategory,focus:focusByCategory.get(toyCategory)});
  }
  toyCategory=id;$('toy-search').value='';filterToys();
  if(controller.active)focusCard(focusByCategory.get(id)||toybox.querySelector('[data-group="'+id+'"]')?.dataset.title);
  else if(layoutStudy)toybox.querySelector('[data-section='+id+']')?.scrollIntoView({block:'start'});
 };
 toybox.querySelector('nav').append(b);
}
const toyEntries=[];
function toyItem(category,title,description,action,attributes={}){toyEntries.push({category,title,description,action,attributes,search:(title+' '+description).toLowerCase()});}
// Build only the selected category when the menu is opened, not forty hidden buttons at boot.
const layoutStudy=new URLSearchParams(location.search).get('toybox')==='scroll';
const categoryTitles={tools:'Equip a tool',props:'Place a prop',demos:'Try a demo',room:'Room actions'};
const recentToys=[];
function rememberToy(category,value){
 const item=toyEntries.find(x=>x.category===category&&(category==='tools'?x.attributes.tool:x.attributes.kind)===value);
 if(!item)return;
 const idx=recentToys.indexOf(item);if(idx>=0)recentToys.splice(idx,1);
 recentToys.unshift(item);recentToys.length=Math.min(3,recentToys.length);
}
function thumbnail(item){
 const {tool,kind,id}=item.attributes;
 if(tool!==undefined)return tool;
 if(kind!==undefined)return 14+[1,2,3,4,5,6,7,8,9,12,13].indexOf(kind);
 return ['toy-machine-build','toy-demo-crusher','toy-demo-glass','toy-demo-pinball'].includes(id)?25+['toy-machine-build','toy-demo-crusher','toy-demo-glass','toy-demo-pinball'].indexOf(id):-1;
}
function toyButton(item,recent=false){
 const {category,title,description,action,attributes}=item,b=document.createElement('button');
 if(recent)b.dataset.recent=title;
 else{b.dataset.group=category;for(const [k,v] of Object.entries(attributes)){if(k==='id')b.id=v;else b.dataset[k]=v;}}
 const image=thumbnail(item);
 if(image>=0){const thumb=document.createElement('i');thumb.className='toy-thumb';thumb.dataset.tile=image;thumb.setAttribute('aria-hidden','true');
 thumb.style.backgroundPosition=(image%6*20)+'% '+(Math.floor(image/6)*25)+'%';b.append(thumb);}
 const strong=document.createElement('strong');strong.textContent=title;b.append(strong);
 if(!recent){const span=document.createElement('span');span.textContent=category==='demos'?(demoTitles[activeMachineDemo]===title?'Replay this setup. Keep stains.':description.replace('Replaces the room.','Replaces setup and clears stains.')):description;b.append(span);}
 b.dataset.title=title;
 b.onclick=()=>{focusByCategory.set(category,title);if(category!=='room')toyCategory=category;action();};return b;
}
function renderToyItems(q){
 const list=$('toy-items'),fragment=document.createDocumentFragment();
 function heading(text,category){const el=document.createElement('h3');el.textContent=text;if(category)el.dataset.section=category;fragment.append(el);}
 if(!q&&recentToys.length){heading('Recently used');for(const item of recentToys)fragment.append(toyButton(item,true));}
 let matches=0;
 for(const cat of Object.keys(categoryTitles)){
  if(!q&&!layoutStudy&&cat!==toyCategory)continue;
  const group=toyEntries.filter(item=>item.category===cat&&(!q||item.search.includes(q)));
  if(!group.length)continue;
  heading(categoryTitles[cat],cat);for(const item of group){fragment.append(toyButton(item));matches++;}
 }
 if(!matches)heading('No matches. Try a tool, action or material.');
 list.replaceChildren(fragment);
}
toolLibrary.forEach(([name,key,description],i)=>toyItem('tools',name,description,()=>{setTool(i);closeToybox();},{tool:i,key}));
for(const [kind,name,description]of [[1,'Wooden crate','Splinters under hard impacts.'],[2,'Explosive barrel','Chain reactions and flying metal.'],[3,'Paint bucket','Carry, tip, throw or wring your mop into it.'],[4,'Industrial fan','An air jet. Use its switch to start or stop.'],[5,'Conveyor','Carries bodies and props along its arrow.'],[6,'Glass panel','Reflective shards skate across wet blood.'],[7,'Ceramic jug','Brittle pottery leaves chunky fragments.'],[8,'Metal can','Light, magnetic and easy to kick.'],[9,'Press crusher','Load the bed. Press the red switch on its right post.'],[12,'Spring launcher','Launches whatever touches the pad.'],[13,'Spinning sweeper','Sends loose junk skating through puddles.']])toyItem('props',name,description,()=>beginToyPlacement(kind),{kind});
toyItem('demos','The accident line','Conveyor, crates, barrels and a fan. Replaces the room.',buildDeathMachine,{id:'toy-machine-build'});
for(const [id,name,description]of [['crusher','Pressure test','A press, pottery and one unlucky buddy.'],['glass','Glass run','Launch pottery through glass into wet blood.'],['pinball','Wet pinball','A spinning paddle, spring pad and loose junk.']])toyItem('demos',name,description+' Replaces the room.',()=>buildJunkDemo(id),{id:'toy-demo-'+id});
toyItem('room','Add buddy','Place another test subject.',()=>{closeToybox(false);beginBuddyPlacement(false);},{id:'toy-add'});
toyItem('room','Restore buddy','Repair your last grabbed buddy and choose its spot. Keep props, machines and stains.',restoreFromMenu);
toyItem('room','Clean room','Remove paint and liquid.',()=>{cleanSurfaces();closeToybox();});
toyItem('room','Chaos','A crowd of ragdolls.',()=>{chaosScene();closeToybox();});
toyItem('room','Full room reset','Clear all stains and loose parts. Restore the original buddies, props and switches.',()=>setResetPrompt(true),{reset:'full'});
toyItem('room','Remove selected prop','Its blood drains into the room.',removeSelectedToy,{id:'toy-remove'});
toyItem('room','Restore prop layout','Keep buddies and room paint.',()=>{releaseGrab(false);resetToolTransient();selectedProp=null;selectDemo(null);compute.restoreToys();notify('Original props restored.');},{id:'toy-restore'});
const demoTitles={accident:'The accident line',crusher:'Pressure test',glass:'Glass run',pinball:'Wet pinball'};
function selectDemo(name){
 activeMachineDemo=name;
 const replay=$('play-replay');if(replay){replay.hidden=!name;if(name)replay.textContent='Replay '+demoTitles[name]+' (keep stains)';}
}
function restoreFromMenu(){
 if(!selected){closeToybox();if(paused||fpsControl.phase==='menu')freeCursor();notify(controller.active?'Hold LT on a buddy, release, then press D-pad left with Grab equipped.':'Hold right mouse on a buddy, then press R to restore it.',12);return;}
 closeToybox(false);beginBuddyPlacement(true);
}
function buildJunkDemo(name){const mode=['crusher','glass','pinball'].indexOf(name);if(mode<0)return;releaseGrab(false);resetToolTransient();selectedProp=null;demo=null;computeAccumulator=0;simTime=0;selected=null;compute.junkDemo(mode,name===activeMachineDemo);selectDemo(name);
 const button=[[-1.64,1,4.255],[-2.03,.56,3.955],[-2.6,.785,3.365]][mode];
 const aim=new V(...button);viewAt(new V(aim.x,player.eye,aim.z+1.6),aim);closeToybox();if(controller.active){notify('Aim at the red switch. Press X to start.',6);return;}notify(name==='crusher'?'Load the press. Aim at its red switch and press E.':'Aim at a machine’s red switch and press E to start.',6);}
function buildDeathMachine(){const replay=activeMachineDemo==='accident';selectDemo('accident');selected=null;releaseGrab(false);resetToolTransient();selectedProp=null;demo=null;computeAccumulator=0;simTime=0;compute.contraption(replay);viewAt(new V(-1.45,player.eye,3.505),new V(-1.45,.62,1.905));closeToybox();if(controller.active){notify('Aim at the red switch. Press X to start.',6);return;}notify('Use the conveyor’s red switch to start the line.',6);}
function runDeathMachine(){compute.runContraption();closeToybox();notify('Machines running.');}
function updateUtilityHUD(){}
function openToybox(category){toyOrigin=paused&&controlOverlay.contains(document.activeElement)?document.activeElement:null;toyHistory.length=0;if(typeof category==='string')toyCategory=category;if(!compute?.ready)return;if(guideStep==='toys')setGuideStep('done');panel=null;runtimeProfiler.show(false);toybox.hidden=false;pauseControls();fpsControl.phase='menu';$('toy-search').value='';filterToys();const sheet=toybox.querySelector('section');sheet.tabIndex=-1;sheet.style.outline='none';sheet.scrollTop=0;if(layoutStudy&&typeof category==='string')toybox.querySelector('[data-section='+category+']')?.scrollIntoView({block:'start'});if(controller.active)focusCard(focusByCategory.get(toyCategory));else sheet.focus({preventScroll:true});syncControlMenu();}
function closeToybox(resume=true){const focused=document.activeElement;if(focused.dataset.title&&!$('toy-search').value)focusByCategory.set(toyCategory,focused.dataset.title);saveBrowsePosition();if(!resetPrompt.hidden)setResetPrompt(false);toybox.hidden=true;padKeys.hidden=true;document.activeElement?.blur();if(resume){if(fpsControl.mode==='fps'&&!fpsControl.inspection)freeCursor();else{paused=false;fpsControl.phase='playing';syncControlMenu();}}else syncControlMenu();}
function filterToys(){$('toy-title').textContent='Toybox';const q=$('toy-search').value.toLowerCase().trim();renderToyItems(q);for(const b of toybox.querySelectorAll('[data-category]'))b.setAttribute('aria-pressed',String(b.dataset.category===toyCategory&&!q));updateToyHints();}
function updateToyHints(){$('toy-search').placeholder='Search all toys and actions';toybox.querySelector('.toy-hint').textContent=({tools:'Select a tool. Left mouse uses it. Right mouse holds a limb. Scroll to switch tools.',props:'Click to place · Q/E to turn · Esc to cancel',demos:'Replay the active demo to keep stains. A different demo replaces the room and clears stains.',room:'B or Esc returns to the room with your mouse free.'})[toyCategory];if(controller.active)$('toy-search').placeholder='Search toys (A opens keyboard)';
 if(controller.active)toybox.querySelector('.toy-hint').textContent='LT / RT changes tabs. D-pad browses. A selects. B goes back.';}
function beginToyPlacement(kind){closeToybox(false);releaseGrab(false);resetToolTransient();demo=null;compute.beginToy(kind);beginPlacementControls();if(controller.active){notify('RT places. Hold Y + RT to repeat. LB / RB turn. B cancels.',60);return;}notify('Place '+toyNames[kind]+' · Click to place · Shift-click to repeat · Q/E turn · Esc cancel',60);}
async function removeSelectedToy(){releaseGrab(false);resetToolTransient();const removed=await compute.removeToy(selectedProp??-1);if(removed){selectedProp=null;notify('Prop removed.');}else notify('Select a prop with Grab, then press Delete.');}
$('toy-search').oninput=filterToys;$('toy-close').onclick=()=>{toyHistory.length=0;$('toy-search').value='';backInToybox();};
const toyStyle=document.createElement('style');toyStyle.textContent=`
#toybox{position:fixed;inset:0;z-index:5;background:#0b191ac9;display:grid;place-items:center;color:#eae2cd;font:16px Arial}#toybox[hidden]{display:none}
#toybox section{box-sizing:border-box;width:min(860px,calc(100vw - 32px));max-height:calc(100vh - 40px);overflow:auto;padding:24px;background:#182728;border:1px solid #58706d}
#toybox header{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}#toybox small{font-size:10px;letter-spacing:2px;color:#d9c496}#toybox h2{font-size:28px;margin:5px 0 0}
#toybox button{font:16px Arial;cursor:pointer;color:inherit;background:none;border:1px solid #425a58;padding:12px;text-align:left}#toybox button:hover,#toybox button:focus-visible{background:#294240;border-color:#ddc591}#toybox button:focus-visible{outline:2px solid #ddc591;outline-offset:2px}
#toybox nav{display:flex;border-bottom:1px solid #425a58;margin-bottom:16px}#toybox nav button{border:0;border-bottom:2px solid transparent;padding:10px 18px}#toybox nav [aria-pressed=true]{color:#f4dba6;border-bottom-color:#ddc591}
#toy-search{box-sizing:border-box;width:100%;padding:11px;background:#101d1e;border:1px solid #425a58;color:#eee6d2;font:16px Arial}#toy-items{display:grid;grid-template-columns:1fr 1fr;gap:0 20px;margin-top:12px}#toy-items button{border:0;border-bottom:1px solid #354c49;padding:14px 8px;min-height:98px}#toy-items button[hidden]{display:none}#toy-items strong,#toy-items span{display:block}#toy-items strong{font-size:20px;margin-bottom:6px}#toy-items span{font-size:16px;line-height:1.5;color:#d6e0dc}#toybox kbd{float:right;margin-left:10px;color:#d9c496;font:15px Arial}#toybox .toy-hint{color:#d6e0dc;font:15px/1.5 Arial;margin:18px 0 0}@media(max-width:520px){#toy-items{grid-template-columns:1fr}#toybox nav button{padding:10px 12px}}
`;document.head.appendChild(toyStyle);

toyStyle.textContent+=`
#toybox section{width:min(920px,calc(100vw - 24px));padding:0 20px 16px}
#toybox header{padding:14px 0 6px;margin:0}#toybox header small{display:none}
#toybox nav{position:sticky;top:0;z-index:1;background:#182728;padding:4px 0;margin-bottom:8px}
#toy-items{grid-template-columns:repeat(auto-fit,minmax(min(162px,100%),1fr));gap:8px}
#toy-items h3{grid-column:1/-1;margin:12px 0 0;font-size:18px;scroll-margin-top:54px}
#toy-items button{box-sizing:border-box;display:flex;align-items:stretch;flex-direction:column;gap:4px;min-height:0;padding:6px 8px 10px;background:#203231;border:1px solid #405553}
#toy-items button:hover,#toy-items button:focus-visible{border-color:#dfbd70;background:#2d423e}
#toy-items strong{font-size:17px;margin:0}#toy-items span{font-size:14px;line-height:1.3}
.toy-thumb{display:block;width:100%;aspect-ratio:160/88;background:#263a39}
#toy-items button[data-recent]{flex-direction:row;align-items:center;padding:4px}#toy-items [data-recent] .toy-thumb{width:48px;flex-shrink:0}
@media(max-width:550px){#toybox section{padding:0 10px 10px}#toy-items{grid-template-columns:repeat(2,minmax(0,1fr))}#toybox nav button{flex:1;padding:10px 3px}}
`;

toyStyle.textContent+=' #pad-keys:not([hidden]){display:grid;grid-template-columns:repeat(9,1fr);gap:3px;margin:6px 0}#pad-keys button{text-align:center;padding:5px}';

toyStyle.textContent+='#toybox section.confirming>:not(#reset-prompt){display:none!important}#toybox section.confirming{width:min(450px,95vw);padding:22px}#toybox button{scroll-margin-block:64px 12px}';
