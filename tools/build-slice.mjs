import {readFile,writeFile} from 'node:fs/promises';
import {bakeDummy} from './bake-dummy.mjs';

const {worker,rig}=await bakeDummy();
const template=await readFile('review/slice/template.html','utf8');
const app=await readFile('review/slice/play.js','utf8');
await writeFile('review/slice/index.html',template.replace('/* engine */',()=>worker)
 .replace('/* rig */',()=>JSON.stringify(rig)).replace('/* playground */',()=>app));
