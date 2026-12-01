import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launch,until} from './cdp.mjs';

const page=await launch({port:9796,width:Number(process.env.SMEAR_UI_WIDTH)||1280,height:process.env.SMEAR_UI_WIDTH==='3840'?1956:800});
const out=resolve('tools/out/controller-ui',process.env.SMEAR_UI_WIDTH||'1280');
mkdirSync(out,{recursive:true});
const frame='new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))))';
async function tap(index){
 for(const on of [true,false])await page.eval('window.pad.buttons['+index+']={pressed:'+on+',value:'+Number(on)+'};'+frame);
}
async function select(selector){
 for(let i=0;i<75;i++){
  if(await page.eval('document.activeElement.matches('+JSON.stringify(selector)+')')){await tap(0);return;}
  await tap(5);
 }
 throw Error('Controller could not reach '+selector+' from '+await page.eval('document.activeElement.outerHTML'));
}
try{
 await page.init("window.pad={index:0,mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});");
 await page.goto(process.env.SMEAR_TEST_URL||pathToFileURL(resolve('index.html')).href);
 await until(async()=>{if(page.logs.some(s=>s.startsWith('EXCEPTION')))throw Error(page.logs.join('\n'));return page.eval('!!window.__smearComputeReady')},{timeout:90000});
 await tap(0);
 assert.equal(await page.eval('__smear.controls.state().paused'),false);
 await tap(8);
 assert(await page.eval('!document.querySelector("#play-help-content").hidden'));
 await select('#play-sound');
 assert.match(await page.eval('document.querySelector("#play-sound").textContent'),/Unmute/);
 await tap(1);await tap(1);
 await page.eval('pad.axes[0]=1;'+frame);await page.eval('pad.axes[0]=0;'+frame);
 assert.equal(await page.eval('document.activeElement.dataset.category'),'props');
 await select('#toy-search');
 assert(await page.eval('!document.querySelector("#pad-keys").hidden'));
 // Find Mop using only controller focus and activation.
 for(const k of ['m','o','p']){
  for(let i=0;i<40;i++){if(await page.eval('document.activeElement.textContent')===k)break;await tap(5);}
  await tap(0);
 }
 assert.equal(await page.eval('document.querySelector("#toy-search").value'),'mop');
 await tap(1);await select('[data-tool="6"]');
 assert.equal(await page.eval('__smear.controls.state().tool'),6);
 await tap(1);assert.equal(await page.eval('document.activeElement.dataset.tool'),'6');
 await tap(7);assert.equal(await page.eval('document.activeElement.dataset.group'),'props');await tap(1);
 assert.equal(await page.eval('document.activeElement.dataset.tool'),'6');
 await select('[data-category="demos"]');await select('#toy-demo-pinball');
 await until(()=>page.eval('document.querySelector("#interaction-hint").textContent.includes("X - Start")'));await tap(2);
 await until(()=>page.eval('document.querySelector("#interaction-hint").textContent.includes("Stop")'));
 await tap(9);await select('#play-replay');await tap(2);await tap(9);
 await select('#play-tune');
 const before=await page.eval('(async()=>(await __smear.state()).tune.grab)()');
 for(let i=0;i<6;i++)await tap(13);
 await tap(15);
 const after=await page.eval('(async()=>(await __smear.state()).tune.grab)()');
 assert.notEqual(after,before,'Controller adjusts a settings slider');
 await page.shot(resolve(out,'settings.png'));await tap(1);
 await select('#play-profile');
 await select('#perf-budget');
 assert.notEqual(await page.eval('document.querySelector("#perf-budget").value'),'60');
 await select('#perf-capture');await page.shot(resolve(out,'profile.png'));await tap(1);
 await tap(9);await tap(1);
 await select('[data-category="props"]');
 assert.equal(await page.eval('getComputedStyle(document.querySelector("#toybox")).opacity'),'0');
 assert(await page.eval('__smearGPU.glyphUI.glyphCount>100'));
 await page.shot(resolve(out,'toybox.png'));
 await select('[data-kind]');
 assert(await page.eval('!!__smear.buddy.state().placement'));
 await tap(1);
 assert.equal(await page.eval('!!__smear.buddy.state().placement'),false);
 await tap(1);await select('[data-category="room"]');await select('[data-reset="full"]');
 assert.equal(await page.eval('document.activeElement.id'),'reset-keep');
 const ring=await page.eval('document.activeElement.getBoundingClientRect().toJSON()');
 await page.shot(resolve(out,'reset.png'));writeFileSync(resolve(out,'focus.json'),JSON.stringify(ring));
 // Point at the safe action, then switch back to controller without leaving the dialog.
 await page.mouse('mousePressed',ring.x+4,ring.y+4);await page.mouse('mouseReleased',ring.x+4,ring.y+4);
 assert.equal(await page.eval('document.activeElement.dataset.reset'),'full');await tap(0);
 assert.equal(await page.eval('document.activeElement.id'),'reset-keep');
 await tap(1);assert.equal(await page.eval('document.activeElement.dataset.reset'),'full');
 assert.equal(await page.eval('document.querySelector("#play-replay").hidden'),false);
 await tap(0);await select('#reset-confirm');
 assert(await page.eval('document.querySelector("#toybox").hidden'));
 assert.equal(await page.eval('document.querySelector("#play-replay").hidden'),true);
 assert.deepEqual(await page.eval('__smearGPU.errors'),[]);
 assert.deepEqual(page.logs.filter(s=>s.startsWith('EXCEPTION')),[]);
 console.log('PASS controller-only entry, help, mute, Toybox keyboard search, equip, demo, replay, settings slider, profiler budget, capture stick navigation, prop preview/cancel and room reset');
}catch(e){console.error(page.logs.slice(-6));throw e;}finally{page.kill();}
