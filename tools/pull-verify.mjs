import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launch,until} from './cdp.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const out=resolve('tools/out/pull-review');await mkdir(out,{recursive:true});
const page=await launch({port:9769,width:1200,height:800});
const key=(type)=>page.call('Input.dispatchKeyEvent',{type,key:'y',code:'KeyY',windowsVirtualKeyCode:89});
try{
 await page.goto(process.env.SMEAR_TEST_URL||pathToFileURL(resolve('index.html')).href);
 await until(()=>page.eval('!!window.__smearComputeReady'),{timeout:90000});
 await page.eval('__smear.manual(true);__smear.tool(0);__smear.reset();__smear.step(0)');
 const part='Right forearm',target=await page.eval(`__smear.project(0,"${part}")`);
 await page.eval(`__smear.view([${target.world[0]},2,${target.world[2]+2}],${JSON.stringify(target.world)});__smear.pointer(600,400);__smear.render()`);
 await page.mouse('mousePressed',600,400);await page.eval('__smear.render()');await until(()=>page.eval('__smear.state().then(s=>!!s.grab)'));
 const name=await page.eval('__smear.state().then(s=>s.grab)');console.log('Native grab:',name);
 const state=()=>page.eval('__smear.state()');
 const selected=s=>s.parts.find(p=>p.name===name&&p.doll===0);
 await page.eval('__smear.step(100)');assert(!selected(await state()).severed);
 await key('keyDown');await page.eval('__smear.step(95)');assert(!selected(await state()).severed);await page.mouse('mouseMoved',680,400);await page.eval('__smear.step(8)');await page.shot(resolve(out,'pull-stretched.png'));assert(!selected(await state()).severed);
 await key('keyUp');await page.eval('__smear.step(20)');assert(!selected(await state()).severed);
 await key('keyDown');await page.eval('__smear.step(3)');await page.mouse('mouseMoved',1120,400);
 const trace=[];
 for(let t=0;t<42;t+=3){
  await page.eval('__smear.step(3)');
  const sample=await page.eval(`(async()=>{const s=await __smear.state(),g=__smearGPU,i=s.parts.findIndex(p=>p.name===s.grab&&p.doll===0);const b=g.buffer('test pull trace',4,GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST),e=g.device.createCommandEncoder();e.copyBufferToBuffer(g.workBuffer,(g.destructionBase+i*8+3)*4,b,0,4);g.device.queue.submit([e.finish()]);await b.mapAsync(GPUMapMode.READ);const stretch=new Uint32Array(b.getMappedRange())[0];b.unmap();b.destroy();return {tick:g.steps,stretch,held:s.grab,severed:s.parts[i].severed,position:s.parts[i].p,velocity:s.parts[i].v};})()`);
  trace.push(sample);await page.shot(resolve(out,'frame-'+String(t/3).padStart(2,'0')+'.png'));
 }
 await writeFile(resolve(out,'trace.json'),JSON.stringify(trace,null,2));
 assert(trace.some(p=>p.stretch>0&&!p.severed)&&trace.some(p=>p.stretch>0&&p.severed));
 await key('keyUp');const torn=await state();assert(selected(torn).severed);assert.equal(torn.grab,name);assert.equal(torn.parts.filter(p=>p.severed).length,1);
 assert(torn.parts.filter(p=>p.socketMask).length===2);await page.shot(resolve(out,'pull-separated.png'));
 await page.mouse('mouseReleased',600,400);await page.eval('__smear.step(4)');assert.equal((await state()).grab,null);assert.deepEqual(torn.errors,[]);
 console.log('PASS ordinary hold, interrupted pull, sustained pull, retained piece, two exposed ends and release',torn.version);
}finally{page.kill();}
