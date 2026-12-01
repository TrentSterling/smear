// The DOM owns layout, accessibility and input. Its paint is replaced by this
// WebGPU display list once the device, font atlas and thumbnail atlas are ready.
const uiRoots='#play-hud,#play-menu,#toybox,#runtime-profile,#controller-setup,#loading';
const surfaceStyle=document.createElement('style');
surfaceStyle.textContent=uiRoots.split(',').map(id=>'body.gpu-letters '+id).join(',')+'{opacity:0!important} body.gpu-letters #hud{opacity:0}body.gpu-letters #failure{-webkit-text-fill-color:currentColor!important;z-index:2100}body.gpu-letters:has(#loading) #gpu-glyphs{visibility:visible;z-index:2001}';
document.head.append(surfaceStyle);
for(const event of ['focusin','focusout','pointerover','pointerout','change','toggle','selectionchange']){
 document.addEventListener(event,()=>{glyphDirty=true;},true);
}
function surfaceBox(list,x,y,w,h,color,clip=[0,0,W,H],uv=[-1,-1,-1,-1]){
 if(w<=0||h<=0||!color[3])return;
 glyphQuad(list,{box:[0,0,w,h],uv},x,y,1,color,clip);
}
function surfaceBorder(list,r,color,width,clip){
 surfaceBox(list,r.left,r.top,r.width,width,color,clip);
 surfaceBox(list,r.left,r.bottom-width,r.width,width,color,clip);
 surfaceBox(list,r.left,r.top,width,r.height,color,clip);
 surfaceBox(list,r.right-width,r.top,width,r.height,color,clip);
}
function elementPaint(list,node,style,clip,opacity){
 const r=node.getBoundingClientRect();
 const color=value=>{const c=glyphColor(value);c[3]*=opacity;return c;};
 surfaceBox(list,r.x,r.y,r.width,r.height,color(style.backgroundColor),clip);
 for(const [edge,x,y,w,h] of [
  ['Top',r.x,r.y,r.width,parseFloat(style.borderTopWidth)],
  ['Right',r.right-parseFloat(style.borderRightWidth),r.y,parseFloat(style.borderRightWidth),r.height],
  ['Bottom',r.x,r.bottom-parseFloat(style.borderBottomWidth),r.width,parseFloat(style.borderBottomWidth)],
  ['Left',r.x,r.y,parseFloat(style.borderLeftWidth),r.height]]){
  if(w&&h)surfaceBox(list,x,y,w,h,color(style['border'+edge+'Color']),clip);
 }
 if(node.classList.contains('toy-thumb')){
  const i=Number(node.dataset.tile),u=i%6/6,v=Math.floor(i/6)/5;
  surfaceBox(list,r.x,r.y,r.width,r.height,[1,1,1,opacity],clip,[2+u,v,2+u+1/6,v+1/5]);
 }
 if(node===document.activeElement&&(controller.active||node.matches(':focus-visible'))){
  surfaceBorder(list,r,[1,.83,.42,1],2,clip);
 }
 if(node.matches('input,select')){
  const size=parseFloat(style.fontSize),value=node.selectedOptions?.[0]?.text||node.value||node.placeholder||'';
  const x=r.x+parseFloat(style.paddingLeft)+2-(node.scrollLeft||0);
  const fieldClip=[Math.max(r.left+2,clip[0]),Math.max(r.top,clip[1]),Math.min(r.right-2,clip[2]),Math.min(r.bottom,clip[3])];
  if(node===document.activeElement&&typeof node.selectionStart==='number'){
   const advance=part=>[...part].reduce((sum,c)=>sum+(glyphFaces[0].glyphs[c]||glyphFaces[0].glyphs['?']).advance*size,0);
   const start=x+advance(node.value.slice(0,node.selectionStart)),width=advance(node.value.slice(node.selectionStart,node.selectionEnd));
   surfaceBox(list,start,r.y+(r.height-size)/2,Math.max(1,width),size,width?[.2,.42,.51,1]:[1,.9,.68,1],fieldClip);
  }
  glyphLine(list,value,x,r.y+r.height*.5+size*.32,size,color(style.color),0,'left',fieldClip);
 }
 if(node.matches('canvas[id^="perf-"]'))drawChartSurface(list,node,r,clip);
}
const chartSurfaces=new Map();
for(const canvas of document.querySelectorAll('canvas[id^="perf-"]')){
 const g=canvas.getContext('2d'),commands=[];chartSurfaces.set(canvas,commands);
 const clear=g.clearRect.bind(g);g.clearRect=(...args)=>{commands.length=0;clear(...args);};
 g.fillRect=(x,y,w,h)=>commands.push({x,y,w,h,color:glyphColor(g.fillStyle)});
 let x=0,y=0;g.moveTo=(a,b)=>{x=a;y=b;};
 g.lineTo=(a,b)=>{commands.push({x,y,a,b,color:glyphColor(g.strokeStyle)});x=a;y=b;};
}
function surfaceLine(list,x,y,a,b,color,clip){
 const dx=a-x,dy=b-y,len=Math.hypot(dx,dy);if(!len)return;
 // Clip the centreline before constructing a one-pixel quad.
 let lo=0,hi=1;
 for(const [v,t,min,max] of [[dx,x,clip[0],clip[2]],[dy,y,clip[1],clip[3]]]){
  if(v===0){if(t<min||t>max)return;continue;}
  const n=(min-t)/v,f=(max-t)/v;lo=Math.max(lo,Math.min(n,f));hi=Math.min(hi,Math.max(n,f));
 }
 if(lo>hi)return;
 const nx=-dy/len*.7,ny=dx/len*.7,x0=x+dx*lo,y0=y+dy*lo,x1=x+dx*hi,y1=y+dy*hi;
 for(const [u,v] of [[x0+nx,y0+ny],[x1+nx,y1+ny],[x1-nx,y1-ny],[x0+nx,y0+ny],[x1-nx,y1-ny],[x0-nx,y0-ny]]){
  list.push(u/W*2-1,1-v/H*2,-1,-1,...color);
 }
}
function drawChartSurface(list,canvas,r,clip){
 const sx=r.width/canvas.width,sy=r.height/canvas.height;
 for(const p of chartSurfaces.get(canvas)||[]){
  if(p.a!==undefined)surfaceLine(list,r.x+p.x*sx,r.y+p.y*sy,r.x+p.a*sx,r.y+p.b*sy,p.color,clip);
  else surfaceBox(list,r.x+p.x*sx,r.y+p.y*sy,p.w*sx,p.h*sy,p.color,clip);
 }
 for(const row of glyphCharts.get(canvas)||[])glyphLine(list,row.text,r.x+row.x*sx,r.y+row.y*sy,row.size*sy,row.color,0,row.align,clip);
}
const textGeometry=new WeakMap();
function collectSurfaces(){
 const result=[],range=document.createRange();
 function visit(node,parentStyle,clip,opacity){
  if(node.nodeType===3){
   if(!node.textContent.trim())return;
   const style=parentStyle,face=style.fontFamily.includes('Smear Display')?1:0,font=glyphFaces[face],size=parseFloat(style.fontSize),color=glyphColor(style.color);
   color[3]*=opacity;
   range.selectNodeContents(node);const bounds=range.getBoundingClientRect();
   if(bounds.bottom<clip[1]||bounds.top>clip[3])return;
   const key=[node.textContent,size,face,color,clip,W,H,bounds.x,bounds.y,bounds.width,bounds.height,style.textTransform].join('|');
   const cached=textGeometry.get(node);if(cached?.key===key){for(const v of cached.data)result.push(v);return;}
   const start=result.length;
   for(let i=0;i<node.length;i++){
    const c=node.textContent[i];if(/\s/.test(c))continue;
    range.setStart(node,i);range.setEnd(node,i+1);const r=range.getBoundingClientRect();
    if(!r.width||!r.height)continue;
    const glyph=font.glyphs[style.textTransform==='uppercase'?c.toUpperCase():c]||font.glyphs['?'];
    const y=r.y+r.height*font.ascent/(font.ascent+font.descent);
    if(node.parentElement.closest('#play-hud'))glyphQuad(result,glyph,r.x+.8,y+1,size,[0,0,0,.85*opacity],clip);
    glyphQuad(result,glyph,r.x,y,size,color,clip);
   }
   textGeometry.set(node,{key,data:result.slice(start)});return;
  }
  if(node.nodeType!==1||node.hidden||!node.getClientRects().length)return;
  const style=getComputedStyle(node);if(style.visibility!=='visible')return;
  if(!node.matches(uiRoots))opacity*=Number(style.opacity);
  if(opacity<=0)return;
  elementPaint(result,node,style,clip,opacity);
  if(node.matches('select,input,canvas'))return;
  const r=node.getBoundingClientRect();
  if(/auto|scroll|hidden|clip/.test(style.overflow))clip=[Math.max(clip[0],r.left),Math.max(clip[1],r.top),Math.min(clip[2],r.right),Math.min(clip[3],r.bottom)];
  if(clip[0]>=clip[2]||clip[1]>=clip[3])return;
  const sticky=[];
  for(const child of node.childNodes){
   if(child.nodeType===1&&child.matches('#toybox nav'))sticky.push(child);
   else visit(child,style,clip,opacity);
  }
  for(const child of sticky)visit(child,style,clip,opacity);
 }
 for(const root of document.querySelectorAll(uiRoots))visit(root,null,[0,0,W,H],1);
 return result;
}
let panelSurfaces=[],reticleSurface=[];
const canvasRect=rect;
rect=function(x,y,w,h,fill,r,stroke,g=ctx){
 if(!panel||g!==hudContext)return canvasRect(...arguments);
 surfaceBox(panelSurfaces,x,y,w,h,glyphColor(fill));
 if(stroke)surfaceBorder(panelSurfaces,{left:x,top:y,right:x+w,bottom:y+h,width:w,height:h},glyphColor(stroke),1,[0,0,W,H]);
};
function drawAimSurface(x,y,hit){
 reticleSurface=[];
 surfaceBox(reticleSurface,x-2,y-2,4,4,[.07,.1,.1,1]);
 surfaceBox(reticleSurface,x-1,y-1,2,2,[.96,.92,.84,1]);
 if(hit)for(const dx of [-1,1])for(const dy of [-1,1])surfaceLine(reticleSurface,x+dx*6,y+dy*6,x+dx*11,y+dy*11,glyphColor(hitMarkerColor),[0,0,W,H]);
}
