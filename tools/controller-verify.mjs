import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launch,until,sleep} from './cdp.mjs';
const page=await launch({port:9756,width:1200,height:800});
try{
 await page.init(`window.testPad={id:'SMEAR test pad',index:0,mapping:'standard',connected:true,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad.connected?testPad:null]});`);
 await page.goto(process.env.SMEAR_TEST_URL||pathToFileURL(resolve('index.html')).href);
 await until(()=>page.eval('!!window.__smearComputeReady'),{timeout:90000});
 const hold=async(i,on)=>{await page.eval(`testPad.buttons[${i}]={pressed:${on},value:${+on}}`);await sleep(100);};
 const tap=async i=>{await hold(i,true);await hold(i,false);};
 const controls=()=>page.eval('__smear.controls.state()');
 await tap(0);assert(!(await controls()).paused);
 const before=await page.eval('__smear.state().then(s=>s.player.p)');
 await page.eval('testPad.axes=[0,-.7,.6,0]');await sleep(550);await page.eval('testPad.axes=[0,0,0,0]');
 const after=await page.eval('__smear.state().then(s=>s.player.p)');assert(Math.hypot(...before.map((v,i)=>v-after[i]))>.25);
 await tap(5);assert.equal((await controls()).tool,1);const shots=(await controls()).shots;await tap(7);assert((await controls()).shots>shots);
 await tap(1);assert(await page.eval('!document.querySelector("#toybox").hidden'));
 await tap(15);assert.equal(await page.eval('document.activeElement.dataset.category'),'props');
 await tap(15);await tap(0);assert(await page.eval('!!document.activeElement.dataset.group'));
 await tap(0);assert(await page.eval('__smear.props().then(ps=>ps[11].active||ps[18].active||ps[22].active||ps[23].active)'));
 await tap(9);assert((await controls()).paused);
 // Focus the replay action using directional input, then activate it.
 await tap(13);const focused=await page.eval('document.activeElement.id');assert.equal(focused,'play-replay');
 await tap(0);assert(!(await controls()).paused);
 await tap(8);assert(await page.eval('!document.querySelector("#play-help-content").hidden'));assert((await page.eval('document.querySelector("#play-help-content").innerText')).includes('Left stick'));
 await tap(1);await page.eval('__smear.reset();__smear.tool(0)');await sleep(450);
 const target=await page.eval('__smear.project(0,"Right forearm")');await page.eval(`__smear.view([${target.world[0]},1.68,${target.world[2]+1.8}],${JSON.stringify(target.world)});__smear.pointer(600,400)`);
 await hold(6,true);await until(()=>page.eval('__smear.state().then(s=>!!s.grab)'),{timeout:3500,label:'LT picks visible buddy'});
 const heldName=await page.eval('__smear.state().then(s=>s.grab)');console.log('LT picked',heldName);
 await hold(3,true);await sleep(500);assert(await page.eval('__smear.state().then(s=>!s.parts.find(p=>p.name===s.grab&&p.doll===0).severed)'));
 await hold(12,true);await until(()=>page.eval('__smear.state().then(s=>s.parts.find(p=>p.name===s.grab&&p.doll===0).severed)'),{timeout:4500,label:'controller brace and pull'});
 await hold(12,false);await hold(3,false);assert.equal(await page.eval('__smear.state().then(s=>s.grab)'),heldName);
 await page.eval('testPad.connected=false');await until(async()=>(await controls()).paused);
 assert.equal(await page.eval('__smear.state().then(s=>s.grab)'),null);
 console.log('PASS simulated standard pad: enter, analog move/look, cycle, RT, Toybox, D-pad, demo, replay, help, LT and disconnect');
 await page.eval("testPad.buttons.forEach(b=>{b.pressed=false;b.value=0});testPad.mapping='';testPad.connected=true");
 await tap(0);assert(await page.eval('!document.querySelector("#controller-setup").hidden'));
 for(const [axis,v] of [[0,1],[1,1],[2,1],[3,1]]){await page.eval(`testPad.axes[${axis}]=${v}`);await sleep(90);await page.eval(`testPad.axes[${axis}]=0`);await sleep(90);}
 for(const button of [0,1,2,3,4,5,6,7,8,9,10,12,13,14,15])await tap(button);
 assert(await page.eval('document.querySelector("#controller-setup").hidden'));await tap(9);assert(!(await controls()).paused);await tap(1);assert(await page.eval('!document.querySelector("#toybox").hidden'));
 console.log('PASS simulated unrecognized layout: calibrated all stick directions and bindings and used mapped controls');
 assert.deepEqual(page.logs.filter(s=>s.startsWith('EXCEPTION:')),[]);
}finally{page.kill();}
