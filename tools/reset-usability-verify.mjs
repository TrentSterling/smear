import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {launch,until} from './cdp.mjs';
import {installJunkFixture} from './junk-fixture.mjs';
const page=await launch({port:9784,width:1600,height:1000}),checks=[];
const click=async selector=>{
 const {x,y}=await page.eval(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
 await page.mouse('mousePressed',x,y);await page.mouse('mouseReleased',x,y);
};
const key=async(code,k=code.slice(-1))=>{for(const type of ['keyDown','keyUp'])await page.call('Input.dispatchKeyEvent',{type,code,key:k,windowsVirtualKeyCode:code==='Tab'?9:code==='Escape'?27:k.toUpperCase().charCodeAt(0)});};
const pass=s=>{checks.push(s);console.log('PASS',s)};
try{
 await page.goto(process.env.SMEAR_TEST_URL||pathToFileURL(resolve('index.html')).href);await until(()=>page.eval('!!window.__smearComputeReady'),{timeout:90000});
 await installJunkFixture(page);
 await click('#play-demos');await click('#toy-demo-pinball');await key('Tab','Tab');await until(()=>page.eval('!!document.pointerLockElement'));await until(()=>page.eval('document.getElementById("interaction-hint").textContent.includes("Start")'),{timeout:5000,label:'visible switch prompt'});await key('KeyE','e');
 await until(()=>page.eval('__junkTest.stats().then(s=>s.power[23]===1)'),{timeout:5000,label:'switch reachable from demo entry'});pass('Pinball starts with Tab and E from its entry view');
 await page.eval('__smear.manual(true);__smear.step(0)');
 // Add a real wall stain using the equipped Spill tool. Displace and damage one prop and buddy.
 await page.eval('__smear.tool(2);__smear.view([0,1.6,0],[0,2.5,-8]);__smear.pointer(800,500)');
 await page.mouse('mousePressed',800,500);await page.eval('__utilityTest.advance(180)');await page.mouse('mouseReleased',800,500);
 await page.eval('__utilityTest.advance(120)');
 const stain=()=>page.eval('__smear.compute.paintHash(16)');
 const stained=await stain();assert(stained.painted>0,JSON.stringify(stained));
 await page.eval('__smear.toybox.open("props")');await click('[data-kind="1"]');
 for(const z of [5,0,-3]){
  for(const x of [-1.5,3,5,-4]){
   await page.eval(`__smear.view([${x},3,${z+2}],[${x},0,${z}]);__smear.pointer(800,500);__smear.render()`);
   const valid=await page.eval('(async()=>new Uint32Array(await __destructionFixture.read(__smearGPU.workBuffer,1008*4,4))[0])()');
   if(valid!==1)continue;
   await page.call('Input.dispatchMouseEvent',{type:'mousePressed',x:800,y:500,button:'left',buttons:1,clickCount:1,modifiers:8});
   await page.mouse('mouseReleased',800,500);await until(()=>page.eval('!__smear.buddy.state().busy'));break;
  }
 }
 const addedProps=(await page.eval('__smear.props()')).filter(p=>p.kind==='crate'&&p.active);assert.equal(addedProps.length,3);const added={slot:addedProps[0].id};await key('Escape','Escape');
 await page.eval('(async()=>{const s=await __smear.state();__smear.blast(s.parts[0].p);await __smear.step(1)})()');
 const damage=await page.eval('__smear.state().then(s=>s.parts.filter(p=>p.damage>0||p.severed).length)');assert(damage>0);
 const before=await stain();
 const persistentDigest=()=>page.eval(`(async()=>{
 const g=__smearGPU,read=__destructionFixture.read.bind(__destructionFixture);
 const hash=async(buffer,start,bytes)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await read(buffer,start,bytes)))).join(',');
 const base=g.surfaces.length*3136*4,n=g.filmCells*4;
 return {pigment:await hash(g.paintBuffer,0,g.paintBuffer.size),wet:await hash(g.wetBuffer,0,base+n),residue:await hash(g.wetBuffer,base+2*n,n),flow:await hash(g.wetBuffer,base+5*n,2*n)};
 })()`);
 // Restore the deliberately injured rig inside the active, stained demo before replaying.
 await page.eval('__smear.grab(0,"Torso")');await page.eval('__smear.release(false);__smear.toybox.open("room")');
 const restoreDigest=await persistentDigest(),restoreProps=await page.eval('__smear.props()'),restorePower=await page.eval('__junkTest.stats().then(s=>s.power)');
 const restoreButton=await page.eval("Array.from(document.querySelectorAll('#toy-items button')).find(b=>b.querySelector('strong')?.textContent==='Restore buddy').outerHTML");
 assert(restoreButton);
 await page.eval("Array.from(document.querySelectorAll('#toy-items button')).find(b=>b.querySelector('strong')?.textContent==='Restore buddy').id='verify-restore'");
 await click('#verify-restore');
 let placed=false;
 for(const [x,z] of [[-3,5],[3,5],[-3,-4],[5,-3]]){
  await page.eval(`__smear.view([${x},2,${z+2}],[${x},0,${z}]);__smear.pointer(800,500);__smear.render()`);
  await page.mouse('mousePressed',800,500);await page.mouse('mouseReleased',800,500);await until(()=>page.eval('!__smear.buddy.state().busy'));
  if(!await page.eval('__smear.buddy.state().placement')){placed=true;break;}
 }
 assert(placed);assert.deepEqual(await persistentDigest(),restoreDigest);assert.deepEqual(await page.eval('__smear.props()'),restoreProps);assert.deepEqual(await page.eval('__junkTest.stats().then(s=>s.power)'),restorePower);
 assert(await page.eval('__smear.state().then(s=>s.parts.slice(0,15).every(p=>p.damage===0&&!p.severed))'));
 pass('Restore buddy in the altered demo repairs the rig and retains all three placed crates, machine switches and all persistent stains');
 const wetBefore=await persistentDigest();
 await page.eval('document.querySelector("#play-replay").click()');
 assert.deepEqual(await stain(),before);assert.deepEqual(await persistentDigest(),wetBefore);
 assert.equal(await page.eval('__junkTest.stats().then(s=>s.power[23])'),0);
 const props=await page.eval('__smear.props()');assert.equal(props[added.slot].active,false);assert(props[23].active);
 assert.equal(await page.eval('__smear.state().then(s=>s.parts.filter(p=>p.severed).length)'),0);pass('Replay preserves real wall pigment and persistent wet supply, residue and flow, restores the demo props and bodies, and stops the switch');
 await page.eval('__smear.toybox.open()');await click('[data-category="room"]');await click('#toy-items button[data-group="room"]:has-text("Full room reset")'.replace(':has-text("Full room reset")','[data-reset="full"]'));
 await click('#reset-keep');assert.deepEqual(await stain(),before);await click('[data-reset="full"]');await click('#reset-confirm');
 const clean=await stain();assert.equal(clean.painted,0);
 const full=await page.eval('__smear.props()');assert.deepEqual(full.filter(p=>p.active).map(p=>p.id),[0,1,2,3,4,5]);
 assert.equal(await page.eval('__smear.state().then(s=>s.bodyCount)'),45);assert(await page.eval('document.querySelector("#play-replay").hidden'));pass('Full reset clears wall stain, removes demo machines, restores original six props and three buddies, and clears replay action');
 await writeFile('tools/out/reset-usability.json',JSON.stringify({checks,stained,before,clean,damage,wetBefore},null,2));
}finally{page.kill();}


