const T=THREE, V=T.Vector3, vec=(x=0,y=0,z=0)=>new V(x,y,z);
const renderer=new T.WebGLRenderer({antialias:true});
document.body.prepend(renderer.domElement);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(), camera=new T.OrthographicCamera(), ray=new T.Raycaster();
scene.background=new T.Color(0x243035);
camera.position.set(0,1,4); camera.lookAt(0,1,0);
scene.add(new T.HemisphereLight(0xfff3de,0x748585,1.55));
const key=new T.DirectionalLight(0xffddb6,1.6);key.position.set(-2,4,3);scene.add(key);
const floor=new T.GridHelper(8,40,0x708085,0x394a50);scene.add(floor);
const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.56});
const skin=new T.Color(0xe1b258), wound=new T.Color(0x941f32);
const data=meshAsset(rig), pieces=new Set(), statusLine=document.querySelector('output');
// Drops keep their last floor mark until the bounded pool reuses that slot.
const dropPool=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
 new T.MeshStandardMaterial({color:0x921c29,roughness:.28}),160);
const drops=[],stamp=new T.Object3D();let nextDrop=0;
dropPool.count=0;dropPool.frustumCulled=false;scene.add(dropPool);
function spray(origin,axis,amount){
 for(let i=0;i<amount;i++){
  const slot=nextDrop++%dropPool.instanceMatrix.count;
  const v=axis.clone().multiplyScalar(.35+Math.random()*.65);
  v.add(vec(Math.random()-.5,Math.random()*.65,Math.random()-.5));
  drops[slot]={p:origin.clone(),v,r:.008+Math.random()*.009};
 }
 dropPool.count=drops.length;
}
function advanceDrops(dt){
 for(let i=0;i<drops.length;i++){
  const d=drops[i];if(d.settled)continue;
  d.v.y-=3.2*dt;d.p.addScaledVector(d.v,dt);
  if(d.p.y<d.r){d.p.y=.004;d.settled=true;}
  stamp.position.copy(d.p);stamp.scale.setScalar(d.r);
  if(d.settled)stamp.scale.multiply(vec(2.2,.28,1.65));
  stamp.updateMatrix();dropPool.setMatrixAt(i,stamp.matrix);
 }
 dropPool.instanceMatrix.needsUpdate=true;
}
function resize(){
 const ratio=innerWidth/innerHeight,h=Math.max(2.35,1.45/ratio);
 camera.left=-h*ratio/2;camera.right=-camera.left;camera.top=h/2;camera.bottom=-h/2;
 camera.near=.1;camera.far=12;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
}
resize();addEventListener('resize',resize);
function vertex(p,c){return {p,c};}
function geometry(tris){
 const pos=[],col=[];
 for(const tri of tris)for(const {p,c} of tri){pos.push(p.x,p.y,p.z);col.push(c.r,c.g,c.b);}
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.computeVertexNormals();g.computeBoundingBox();return g;
}
function piece(tris){
 const mesh=new T.Mesh(geometry(tris),material);mesh.userData.tris=tris;
 pieces.add(mesh);scene.add(mesh);return mesh;
}
function remove(mesh){scene.remove(mesh);pieces.delete(mesh);mesh.geometry.dispose();}
function reset(){
 for(const mesh of pieces)remove(mesh);
 drops.length=0;nextDrop=0;dropPool.count=0;
 const vertices=data.vertices, all=[], groups=[], owner=[];
 let offset=0;
 for(const stat of data.stats){
  groups.push([]);
  for(let j=0;j<stat.vertices;j++,offset++){
   const color=data.uvs[offset*2]===0?skin:new T.Color(0x524a3d);
   all.push(vertex(vec().fromArray(vertices,offset*3),color));owner.push(groups.length-1);
  }
 }
 for(let i=0;i<data.indices.length;i+=3){
  const [a,b,c]=data.indices.slice(i,i+3);groups[owner[a]].push([all[a],all[b],all[c]]);
 }
 for(const tris of groups)if(tris.length)piece(tris);
 statusLine.textContent='Ready';renderer.render(scene,camera);
}
// A crossing edge is shared by adjacent triangles. Weld its intersection so
// the cut boundary forms loops even after earlier cuts duplicated vertices.
function split(tris,plane){
 const sides=[[],[]],neighbors=new Map(),points=new Map();
 const id=p=>[p.x,p.y,p.z].map(x=>Math.round(x*1e7)).join(',');
 function link(a,b){if(!neighbors.has(a))neighbors.set(a,new Set());neighbors.get(a).add(b);}
 for(const tri of tris){
  const ds=tri.map(v=>plane.distanceToPoint(v.p));
  if(ds.every(x=>x>=0)){sides[1].push(tri);continue;}
  if(ds.every(x=>x<=0)){sides[0].push(tri);continue;}
  const poly=[[],[]],edge=[];
  for(let i=0;i<3;i++){
   const j=(i+1)%3,a=tri[i],b=tri[j],d=ds[i];
   if(d<=0)poly[0].push(a);if(d>=0)poly[1].push(a);
   if(d===0)edge.push(a);
   if(d*ds[j]<0){
    const t=d/(d-ds[j]),v=vertex(a.p.clone().lerp(b.p,t),a.c.clone().lerp(b.c,t));
    poly[0].push(v);poly[1].push(v);edge.push(v);
   }
  }
  for(let s=0;s<2;s++)for(let k=1;k+1<poly[s].length;k++)sides[s].push([poly[s][0],poly[s][k],poly[s][k+1]]);
  if(edge.length===2){
   const [a,b]=edge.map(v=>id(v.p));if(a===b)continue;
   points.set(a,edge[0].p);points.set(b,edge[1].p);link(a,b);link(b,a);
  }
 }
 if(!points.size)return;
 const n=plane.normal,u=vec(0,0,1).cross(n);
 if(u.lengthSq()<.001)u.copy(vec(0,1,0).cross(n));u.normalize();
 const v=n.clone().cross(u),seen=new Set();let caps=0;
 for(const start of points.keys()){
  if(seen.has(start))continue;
  const loop=[];let at=start,prev;
  do{
   if(seen.has(at)||neighbors.get(at)?.size!==2)return;
   seen.add(at);loop.push(points.get(at));const next=[...neighbors.get(at)].find(key=>key!==prev);
   prev=at;at=next;
  }while(at!==start);
  const face=loop.map(p=>new T.Vector2(p.dot(u),p.dot(v)));
  const indices=T.ShapeUtils.triangulateShape(face,[]);
  if(!indices.length)return;
  const inner=loop.map(p=>vertex(p,wound));
  for(const [a,b,c] of indices){sides[0].push([inner[a],inner[b],inner[c]]);sides[1].push([inner[c],inner[b],inner[a]]);caps++;}
 }
 return {sides,caps,opening:points.values().next().value};
}
function pointer(e){return new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);}
function onRay(p){ray.setFromCamera(p,camera);return ray.intersectObjects([...pieces])[0];}
function dent(hit){
 const mesh=hit.object,center=mesh.worldToLocal(hit.point.clone()),normal=hit.face.normal;
 const moved=new Map();
 for(const tri of mesh.userData.tris)for(const v of tri){
  if(moved.has(v))continue;moved.set(v,true);
  const d=v.p.distanceTo(center);if(d>=.085)continue;
  const weight=(1-d/.085)**2;v.p.addScaledVector(normal,-.045*weight);
  v.c=v.c.clone().lerp(wound,Math.sqrt(weight));
 }
 mesh.geometry.dispose();mesh.geometry=geometry(mesh.userData.tris);spray(hit.point,normal.clone().transformDirection(mesh.matrixWorld),5);statusLine.textContent='Impact';
}
function slice(a,b){
 const world=p=>vec(p.x,p.y,0).unproject(camera),start=world(a),end=world(b);
 const delta=end.clone().sub(start),len=delta.length();delta.normalize();
 const normal=vec(-delta.y,delta.x,0),time=performance.now();
 let count=0,caps=0;
 for(const mesh of [...pieces]){
  mesh.updateMatrixWorld();const box=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
  const center=box.getCenter(vec()),extent=box.getSize(vec()).multiplyScalar(.5);
  const reach=Math.abs(delta.x)*extent.x+Math.abs(delta.y)*extent.y,along=center.clone().sub(start).dot(delta);
  if(along+reach<0||along-reach>len)continue;
  const plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,start);
  if(!plane.intersectsBox(box))continue;
  plane.applyMatrix4(mesh.matrixWorld.clone().invert());
  const cut=split(mesh.userData.tris,plane);if(!cut)continue;
  for(let s=0;s<2;s++){
   const child=piece(cut.sides[s]),pivot=child.geometry.boundingBox.getCenter(vec());
   // Recenter the actual stored vertices too, so subsequent cuts use the same local frame.
   const unique=new Map();
   child.userData.tris=cut.sides[s].map(tri=>tri.map(v=>{
    if(!unique.has(v))unique.set(v,vertex(v.p.clone().sub(pivot),v.c));return unique.get(v);
   }));
   child.geometry.translate(-pivot.x,-pivot.y,-pivot.z);
   child.position.copy(mesh.localToWorld(pivot));child.quaternion.copy(mesh.quaternion);
   const sign=s?1:-1;
   child.userData.motion={velocity:normal.clone().multiplyScalar(sign*.45).add(vec(0,.3,.08)),spin:sign*2.3};
  }
  spray(mesh.localToWorld(cut.opening.clone()),normal,14);remove(mesh);count++;caps+=cut.caps;
 }
 statusLine.textContent=count?count+' parts sliced · '+caps+' cap triangles per side · '+(performance.now()-time).toFixed(1)+' ms':'Miss';
}
const canvas=renderer.domElement,guide=document.querySelector('line');let from;
canvas.onpointerdown=e=>{from=pointer(e);canvas.setPointerCapture(e.pointerId);
 for(const k of ['1','2']){guide.setAttribute('x'+k,e.clientX);guide.setAttribute('y'+k,e.clientY);}
 guide.style.display='';};
canvas.onpointermove=e=>{if(from){guide.setAttribute('x2',e.clientX);guide.setAttribute('y2',e.clientY);}};
canvas.onpointerup=e=>{if(!from)return;const to=pointer(e);
 if(to.distanceTo(from)<.018){const hit=onRay(to);if(hit)dent(hit);}else slice(from,to);
 from=null;guide.style.display='none';};
canvas.onpointercancel=()=>{from=null;guide.style.display='none';};
document.querySelector('button').onclick=reset;
reset();let last=performance.now();
function animate(now){
 const dt=Math.min(.035,(now-last)/1000);last=now;advanceDrops(dt);
 for(const mesh of pieces){
  const m=mesh.userData.motion;if(!m)continue;
  m.velocity.y-=2.8*dt;mesh.position.addScaledVector(m.velocity,dt);mesh.rotation.x+=dt*m.spin;
  mesh.updateMatrixWorld();const low=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld).min.y;
  if(low<=0){mesh.position.y-=low;delete mesh.userData.motion;}
 }
 renderer.render(scene,camera);requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
