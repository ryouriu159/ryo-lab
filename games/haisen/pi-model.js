/* A dedicated inspection model. Millimetres, +Y up, USB-C toward +Z.
   Component positions are illustrative. GPIO uses the physical pin IDs in engine.js. */
(function(){
'use strict'
// All dimensions are in millimetres in the board coordinate system.
function addDesk(T,scene,compact){
 let seed=994
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
 const pi=Math.PI
 function paint(w,h,k,fn){
  const c=document.createElement('canvas');c.width=w*k;c.height=h*k
  const a=c.getContext('2d');a.scale(k,k);fn(a)
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=compact?2:4;return t
 }
 function mat(color,metalness=0,roughness=.65,map=null){return new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),metalness,roughness,map})}
 function mesh(g,geo,m,x,y,z){
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;g.add(o);return o
 }
 function floor(w,h,y,t){
  const p=mesh(scene,new T.PlaneGeometry(w,h),mat(0xffffff,0,.93,t),0,y,0)
  p.rotation.x=-pi/2;p.castShadow=false
 }
 const grain=paint(256,256,3,a=>{
  a.fillStyle='#d6b58c';a.fillRect(0,0,256,256)
  for(let i=0;i<3800;i++){
   const x=rnd()*307,z=rnd()*256
   a.strokeStyle=rnd()<.54?'#75462921':'#fff2cb30';a.lineWidth=.05+rnd()*.38
   a.beginPath();a.moveTo(x,z);a.bezierCurveTo(x-36,z-1,x-54,z+1.3,x-72,z+rnd()-.5);a.stroke()
  }
  for(const z of [46,148,239]){
   a.fillStyle='#513b2844';a.fillRect(0,z,256,.25);a.fillStyle='#fff7dc70';a.fillRect(0,z+.28,256,.26)
  }
 })
 grain.wrapS=grain.wrapT=T.MirroredRepeatWrapping;grain.repeat.set(4,4);floor(1024,1024,-2.85,grain)
 const cutting=paint(180,120,compact?6:10,a=>{
  a.fillStyle='#456069';a.fillRect(0,0,180,120)
  for(let i=0;i<32000;i++){
   a.fillStyle=i%2?'#d5eadb16':'#122c3416';a.fillRect(rnd()*180,rnd()*120,.05+rnd()*.2,.18)
  }
  function stroke(x,z,u,v,c,w){a.strokeStyle=c;a.lineWidth=w;a.beginPath();a.moveTo(x,z);a.lineTo(u,v);a.stroke()}
  const ink='#e0ebd7b5'
  for(let x=0;x<=160;x+=5){
   const major=x%10===0,c=major?'#d3ebdf65':'#d3ebdf2d',w=major?.135:.09
   stroke(x+10,10,x+10,110,c,w)
   if(x<=100)stroke(10,x+10,170,x+10,c,w)
  }
  a.fillStyle=ink;a.font='bold 2.2px monospace';a.textAlign='center'
  for(let x=0;x<=160;x++){
   const s=x%10===0?3:x%5===0?2:1
   stroke(10+x,110,10+x,110+s,ink,.12);stroke(10+x,10,10+x,10-s,ink,.12)
   if(x%10===0){a.fillText(x,10+x,116);a.fillText(x,10+x,6)}
   if(x<=100){stroke(10,x+10,10-s,x+10,ink,.12);if(x%10===0)a.fillText(x,4,x+10.8)}
  }
  for(let x=20;x<170;x+=20)for(let z=20;z<110;z+=20){
   stroke(x-.8,z,x+.8,z,ink,.15);stroke(x,z-.8,x,z+.8,ink,.15)
  }
  for(let i=0;i<145;i++){
   const x=rnd()*180,z=rnd()*120;stroke(x,z,x+rnd()*22-11,z+rnd()*14-7,'#c7e5d429',.07)
  }
  for(const [x,z,w,h,angle] of [[0,1,68,43,0],[20,-44,44,6,.026],[25,-54,44,6,-.025],[64,30,43,5,1.31],[-37,43,6,2,-.3]]){
   a.save();a.translate(x+90,z+60);a.rotate(angle);a.scale(w,h)
   const shadow=a.createRadialGradient(0,0,0,0,0,1)
   shadow.addColorStop(0,'#10232899');shadow.addColorStop(1,'#10232800')
   a.fillStyle=shadow;a.fillRect(-1,-1,2,2);a.restore()
  }
 })
 mesh(scene,new T.BoxGeometry(180,1.28,120),mat(0x284348),0,-2.17,0);floor(180,120,-1.5,cutting)
 const steel=mat(0xc5d0d3,.34,.33),light=mat(0xe4e9e4,.18,.31)
 function group(x,y,z,angle){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=angle;scene.add(g);return g
 }
 function rod(g,start,end,r,s,m){
  mesh(g,new T.CylinderGeometry(s,r,end-start,compact?12:20),m,(start+end)/2,0,0).rotation.z=-pi/2
 }
 function wire(g,points,r,m){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  mesh(g,new T.TubeGeometry(path,24,r,8,false),m,0,0,0)
 }
 for(let i=0;i<2;i++){
  const g=group(-34+i*5,2.55,i?-54:-44,i?.025:-.026)
  const rubber=mat(i?0x24282a:0xb83225,.02,.5),ridge=mat(i?0x363b3e:0xd84734,.02,.5)
  rod(g,0,3,.035,.46,light);rod(g,3,14,.46,.46,steel)
  rod(g,14,16,.65,1.55,rubber);rod(g,16,36,1.55,2.83,rubber)
  rod(g,36,38,4.05,4.05,ridge);rod(g,38,74,3,3.38,rubber)
  for(let j=0;j<4;j++)rod(g,60+j*3,61+j*3,3.45,3.45,ridge)
  rod(g,74,78,3.4,2,rubber);rod(g,78,87,2,1.46,rubber)
  wire(g,[[87,0,0],[100,-1,0],[114,-2,-5],[119,-2,-20],[114,-2,-39]],1.18,rubber)
 }
 const arms=group(56,-.55,-2,.26)
 for(const side of [-1,1]){
  const s=new T.Shape()
  s.moveTo(side*2.2,0);s.lineTo(side*2.45,.7);s.lineTo(side*3.85,18);s.lineTo(side*2.7,78)
  s.lineTo(0,90);s.lineTo(0,63);s.lineTo(side*2.15,18);s.closePath()
  mesh(arms,new T.ExtrudeGeometry(s,{depth:.7,bevelEnabled:true,bevelSize:.09,bevelThickness:.12,bevelSegments:1}),steel,0,0,0).rotation.x=pi/2
  for(let j=0;j<5;j++)mesh(arms,new T.BoxGeometry(1.85,.12,.28),light,side*2,.1,28+j*1.35).rotation.y=side*.12
 }
 const r=group(-37,-.23,43,.3),ceramic=mat(0xeac491)
 wire(r,[[-17,-.93,1.6],[-9,-.95,.6],[-5,-.25,0],[0,0,0],[5,-.08,0],[11,-.94,-.9],[16,-1,-.9]],.21,steel)
 rod(r,-3.3,-2.75,.66,1.24,ceramic);rod(r,-2.75,2.75,1.24,1.24,ceramic);rod(r,2.75,3.3,1.24,.66,ceramic)
 ;[0xc72a20,0xc72a20,0x7f4129,0xc2a04c].forEach((c,i)=>{
  const x=[-2.3,-1.22,-.14,1.9][i];rod(r,x,x+.45,1.27,1.27,mat(c,i===3?.35:0))
 })
}
function buildPi(T,group,parts,header,compact){
 const colors=new Map(),batches=new Map(),cube=new T.BoxGeometry()
 const metal='#bbc2c2',dark='#181f21',gold='#e3a436',tin='#c7ccc7',resin='#27272c',ceramic='#c5a478'
 const mat=c=>{
  if(typeof c!=='string')return c
  if(!colors.has(c))colors.set(c,new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness:[metal,tin,gold].includes(c)?.31:.045,roughness:[metal,gold].includes(c)?.34:.66}))
  return colors.get(c)
 }
 const hit=[]
 function mesh(geom,m,x,y,z,k){
  const o=new T.Mesh(geom,mat(m));o.position.set(x,y,z);o.castShadow=o.receiveShadow=true
  if(k!=null){o.userData.key=k;hit.push(o)}
  group.add(o);return o
 }
 function box(x,y,z,w,h,d,c,k){
  if(k!==undefined){const o=mesh(cube,c,x,y,z,k);o.scale.set(w,h,d);return o}
  if(!batches.has(c))batches.set(c,[])
  batches.get(c).push([x,y,z,w,h,d])
 }
 const tube=(x,y,z,r,h,c,k)=>mesh(new T.CylinderGeometry(r,r,h,24),c,x,y,z,k)
 function decal(x,y,z,w,h,draw,back=false){
  const c=document.createElement('canvas'),scale=w>60?(compact?14:22):24
  c.width=Math.round(w*scale);c.height=Math.round(h*scale)
  const a=c.getContext('2d');a.scale(scale,scale);a.translate(w/2,h/2);draw(a)
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=compact?2:6
  const m=new T.MeshStandardMaterial({transparent:true,alphaTest:.12,map:t,roughness:.7})
  const o=mesh(new T.PlaneGeometry(w,h),m,x,y,z);o.rotation.x=back?Math.PI/2:-Math.PI/2;o.castShadow=false
 }
 // A rounded PCB with drilled mounting holes and plated surrounds.
 const outline=new T.Shape()
 outline.moveTo(-39.5,-28);outline.lineTo(39.5,-28);outline.quadraticCurveTo(42.5,-28,42.5,-25)
 outline.lineTo(42.5,25);outline.quadraticCurveTo(42.5,28,39.5,28)
 outline.lineTo(-39.5,28);outline.quadraticCurveTo(-42.5,28,-42.5,25)
 outline.lineTo(-42.5,-25);outline.quadraticCurveTo(-42.5,-28,-39.5,-28)
 const holes=[[-39,24.5],[-39,-24.5],[19,24.5],[19,-24.5]]
 for(const [x,z] of holes){
  const h=new T.Path();h.absarc(x,-z,1.4,0,Math.PI*2,false);outline.holes.push(h)
  for(const side of [1,-1]){
   const o=mesh(new T.RingGeometry(1.43,2.93,32),gold,x,side*.86,z)
   o.rotation.x=-side*Math.PI/2
  }
 }
 mesh(new T.ExtrudeGeometry(outline,{depth:1.6,bevelEnabled:false}), '#07804a',0,-.8,0).rotation.x=-Math.PI/2
 let seed=531
 const roll=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 function silk(a,back){
  if(back)a.scale(1,-1)
  for(let i=0;i<430;i++){
   const x=roll()*71-36,z=roll()*40-20,s=roll()>.5?1:-1
   a.strokeStyle=i%3?'#4cb577a6':'#054c3599';a.lineWidth=.105
   a.beginPath();a.moveTo(x,z);a.lineTo(x+3*s,z);a.lineTo(x+5*s,z+2*s);a.lineTo(x+5*s,z+4*s);a.stroke()
  }
  for(let j=0;j<20;j++){
   const x=header(1+2*j)[0]
   for(let i=0;i<3;i++){
    const y=-18+Math.abs(j-10)*.8+i*.35
    a.beginPath();a.moveTo(x+i*.4,-23);a.lineTo(x+i*.4,y);a.lineTo(x+i*.4+(j>10?-6:6),y+6)
    a.strokeStyle='#8bd26d96';a.lineWidth=.14;a.stroke()
   }
  }
  for(let i=0;i<490;i++){
   const x=roll()*78-39,z=roll()*43-21.5
   a.fillStyle='#7ec592';a.fillRect(x,z,.31,.31);a.fillStyle='#035a34';a.fillRect(x+.05,z+.05,.22,.22)
  }
  a.fillStyle='#f7f8e7';a.lineWidth=.16;a.strokeStyle=a.fillStyle;a.font='bold 1.12px monospace'
  if(!back){
   a.strokeRect(-35.9,-27.35,51.8,5.85);a.strokeRect(-23.8,-12.5,16.4,16.4)
   for(const [x,z,t] of [[-37.5,-22.1,'1'],[-37.5,-26.1,'2'],[15.8,-19.9,'39'],[-33,-20,'GPIO'],[-36,22,'PWR'],[-33.4,20.3,'USB-C'],[-19,21.5,'HDMI0'],[-5.4,21.5,'HDMI1'],[11,13.5,'A/V'],[-23,6.5,'BCM2711'],[33,10.7,'USB2'],[33,-7.4,'USB3'],[26,-20,'LAN']])a.fillText(t,x,z)
   a.font='bold 1.32px sans-serif';a.fillText('Raspberry Pi 4 Model B',-24,10.8)
   a.font='.97px monospace';a.fillText('GPIO  /  J8     40 PIN',-24,12.4)
   a.save();a.translate(-35.8,3);a.rotate(-Math.PI/2);a.fillText('DISPLAY',0,0);a.restore()
   a.save();a.translate(6.1,22);a.rotate(-Math.PI/2);a.fillText('CAMERA',0,0);a.restore()
  }else{
   a.scale(1,-1);a.font='2px monospace';a.fillText('Raspberry Pi 4',-14,-7);a.font='1.25px monospace';a.fillText('microSD',-37,-8)
   for(let i=0;i<20;i++)a.fillText(i*2+1,header(i*2+1)[0]-.6,20)
   a.fillStyle='#f4f2da';a.fillRect(-9,-3,18,6)
   a.fillStyle='#191d1b';for(let i=0;i<55;i++)a.fillRect(-8+i*.29,-2.4,.04+roll()*.22,4.8)
  }
 }
 decal(0,.825,0,84,55,a=>silk(a,false));decal(0,-.825,0,84,55,a=>silk(a,true),true)
 // J8. Odd pins face the processor. The opposite end is visible on the solder side.
 box(-10,2.13,-24.5,50.8,2.56,5.08,dark,0)
 for(let n=1;n<=40;n++){
  const [x,z]=header(n)
  box(x,6.38,z,.65,6.18,.65,gold)
  box(x,9.6,z,.4,.29,.4,'#ffe08a')
  box(x,-1.16,z,1.62,.58,1.62,tin);box(x,-1.95,z,.62,1.17,.62,gold)
 }
 for(const x of [21.3,23.84])for(const z of [-18.8,-16.26]){
   box(x,2.15,z,2.54,2.55,2.54,dark);box(x,6.38,z,.64,6.12,.64,gold)
 }
 function chip(k,x,z,w,h,label,shield=false){
  box(x,1.44,z,w,1.2,h,resin,k)
  if(shield)box(x,2.47,z,w-1.6,.9,h-1.6,metal,k)
  decal(x,shield?2.96:2.08,z,w-1.8,h-1.8,a=>{
   a.textAlign='center';a.fillStyle=shield?'#404c4c':'#c0c4c5'
   a.font='bold '+(w*.091)+'px monospace';a.fillText(label,0,-.45)
   a.font=(w*.067)+'px monospace';a.fillText(shield?'BCM2711':'4B',0,1.14)
   a.fillRect(-w/2+1.45,-h/2+1.45,.55,.55)
  })
 }
 chip(1,-15.6,-4.3,15,15,'BROADCOM',true);chip(2,1,-4.5,12,14,'LPDDR4')
 chip(11,17,7,8.6,8.6,'VL805');chip(12,16,-8,6.4,6.4,'BCM54213')
 box(-30,1.95,-9,8.7,2.2,10.3,metal,9)
 decal(-30,3.09,-9,8,8,a=>{a.fillStyle='#4e5e60';a.font='bold 1px monospace';a.fillText('WIRELESS',-2.5,.5)})
 box(-30,1.55,10,5,1.4,5,dark,13)
 for(let j=0;j<3;j++)box(-34.5+j*3.9,2.1,15.15,3.1,2.54,3.1,'#58595b',13)
 // Port housings, contacts and recessed openings.
 for(const [k,z,plug] of [[4,-.1,'#11499b'],[5,17.9,'#181b20']]){
  box(35.95,8.75,z,17.4,15.8,13.18,metal,k)
  for(const y of [4.91,12.52]){
   box(44.72,y,z,.18,6.25,12.48,dark,k);box(44.85,y+1.14,z,.28,2.09,11.8,plug,k)
   for(let j=0;j<4;j++)box(45,y+.42,z-3.75+j*2.5,.16,.4,.75,gold)
  }
  for(const dz of [-3.1,3.1]){
   box(38.9,16.69,z+dz,3.65,.095,1.78,'#727d7e');box(38.4,16.76,z+dz,3.1,.08,1.46,tin)
  }
  box(32.2,16.69,z,1,.1,11.8,'#a5b0b3')
 }
 box(33.75,7.64,-17.25,21.8,13.6,15.66,metal,3)
 box(44.75,6.69,-17.25,.3,9.7,12.2,dark,3)
 box(44.75,12.51,-17.25,.4,2.2,5,dark,3)
 for(let i=0;i<8;i++)box(44.95,3.95,-20.75+i,.1,2,.51,gold)
 for(const s of [-1,1]){
  box(44.8,12.8,-17.25+s*5.5,.4,1.5,2.4,s>0?'#90bd46':'#e7b339')
  box(37.48,14.47,-17.25+s*4,6,.08,.26,'#839092')
 }
 for(const [x,k] of [[-31.3,6],[-16.5,7],[-3,7]]){
  const w=k===6?9:7.7
  box(x,2.53,26.3,w,3.35,6.37,metal,k);box(x,2.53,29.54,w-.85,2.62,.22,dark,k)
  box(x,2.53,29.7,w-2.4,.55,.17,'#777574')
  for(let j=0;j<10;j++)box(x-2.25+.5*j,2.53,29.83,.17,.26,.12,gold)
 }
 box(11.5,3.92,21,6.1,6.1,12.7,dark,10)
 tube(11.5,3.9,28.7,3,3.1,dark,10).rotation.x=Math.PI/2
 tube(11.5,3.9,30.33,2,.2,'#08090a',10).rotation.x=Math.PI/2
 for(const [k,x,z] of [[14,-39.8,0],[15,3.3,17.6]]){
  box(x,3.3,z,3.45,4.9,20,'#ebe7d5',k);box(x-.44,5.97,z,1.82,.66,20.24,'#382d27',k)
  for(let j=0;j<15;j++)box(x+1.95,1.1,z-7+j,.6,.52,.43,tin)
 }
 box(-34.8,-1.72,0,14.6,1.65,13.74,metal,8);box(-39.28,-1.85,0,6.8,1.05,11.97,dark,8)
 box(-41.6,-2.65,0,1.05,.3,11.4,resin,8)
 for(let n=0;n<8;n++)box(-27.2,-1.12,-4.5+n*1.23,1.84,.6,.58,gold)
 for(const [x,z,n,v] of [[-24,-18,14,0],[-34,4,7,0],[-25,-14,14,1],[9,-18,17,1],[23,-12,18,1],[-22,15.3,11,0],[10,14,7,0],[-4,-15,7,0],[1,6.2,7,0],[-34,18.6,6,0],[-23,20,12,0],[17,17,4,1],[20,-3,5,1],[26,8,9,1]]){
  for(let j=0;j<n;j++){
   const u=x+(v?0:j*1.57),t=z+(v?j*1.63:0)
   box(u,1.14,t,v?2:.84,.53,v?.84:2,tin)
   box(u,1.23,t,v?1.25:.88,.78,v?.88:1.25,roll()<.64?ceramic:dark)
  }
 }
 for(const [x,z] of [[-20,-11],[5,-15],[19,12],[-32,13],[10,4],[-16,7]]){
  for(let j=0;j<22;j++){
   const u=x+(j%6)*1.32,t=z+Math.floor(j/6)*1.42
   box(u,-1.13,t,.67,.57,1.2,tin);box(u,-1.26,t,.69,.56,.7,roll()<.6?ceramic:dark)
  }
 }
 for(const [c,items] of batches){
  const inst=new T.InstancedMesh(cube,mat(c),items.length),a=new T.Matrix4()
  items.forEach(([x,y,z,w,h,d],i)=>inst.setMatrixAt(i,a.makeScale(w,h,d).setPosition(x,y,z)))
  inst.castShadow=inst.receiveShadow=true;inst.frustumCulled=false;group.add(inst)
 }
 return hit
}
function init(T,host,parts,header,select,annotate){
 const compact=matchMedia('(pointer:coarse)').matches||navigator.hardwareConcurrency<5
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(31,1,.5,1250)
 const r=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'})
 r.outputEncoding=T.sRGBEncoding;r.setPixelRatio(Math.min(devicePixelRatio,compact?1.5:2))
 r.setClearColor(0xe6dbcb)
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false
 const sun=new T.DirectionalLight(0xfff3de,.74)
 sun.position.set(-75,137,60);sun.castShadow=true;sun.shadow.mapSize.setScalar(compact?1024:2048)
 Object.assign(sun.shadow.camera,{left:-100,right:100,top:93,bottom:-93,near:1,far:360})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00012;sun.shadow.normalBias=.055
 const edge=new T.DirectionalLight(0xebf7ff,.35);edge.position.set(75,60,-62)
 scene.add(sun,sun.target,new T.HemisphereLight(0xfffcf4,0xbfccd1,.62),edge)
 addDesk(T,scene,compact)
 const board=new T.Group();scene.add(board)
 const objects=buildPi(T,board,parts,header,compact)
 const canvas=r.domElement;host.prepend(canvas)
 canvas.setAttribute('aria-label','基板をドラッグで回転。矢印キーで視点を変え、＋と−で拡大縮小します。')
 canvas.tabIndex=0
 const cursor=new T.Mesh(new T.TorusGeometry(1.1,.21,10,36),new T.MeshBasicMaterial({color:0xff3806,depthTest:false}))
 cursor.rotation.x=1.57;cursor.visible=false;cursor.renderOrder=8;board.add(cursor)
 let state=[.64,.88,0,0,1,0,3],dest=state.slice(),spin=false,raf=0,last=0,shown=false,focus=null,width=1,height=1,prior=''
 const point=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(board.matrixWorld)
 const project=(x,y,z)=>{
   const p=point(x,y,z).project(cam)
   return [(1+p.x)*width/2,(1-p.y)*height/2]
 }
 const bound=(x,a,b)=>Math.max(a,Math.min(b,x))
 function draw(t){
  raf=0;if(!shown)return
  const dt=Math.min(50,t-last||16);last=t
  if(spin)dest[0]+=dt*.00023
  const f=reduced.matches?1:1-Math.exp(-dt/113)
  state=state.map((s,i)=>Math.abs(dest[i]-s)<.0006?dest[i]:s+(dest[i]-s)*f)
  const [az,el,x,z,zoom,flip,level]=state
  board.rotation.x=flip
  board.position.y=5.4+16*(1-Math.cos(flip))*.5+26*Math.sin(flip)
  board.updateMatrixWorld()
  const key=[flip,board.position.y].join(',')
  if(prior!==key){prior=key;r.shadowMap.needsUpdate=true}
  const center=point(x,level,z)
  const dist=Math.max(198,232/cam.aspect)/zoom
  cam.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(dist).add(center)
  cam.lookAt(center);cam.setViewOffset(width,height,0,Math.min(height*.055,40),width,height);cam.updateMatrixWorld()
  r.render(scene,cam)
  annotate(project,flip>Math.PI/2,width,height)
  if(spin||state.some((s,i)=>s!==dest[i]))request()
 }
 function request(){if(!raf&&shown&&!document.hidden)raf=requestAnimationFrame(draw)}
 function resize(){
  if(!host.clientWidth||!host.clientHeight)return
  width=host.clientWidth;height=host.clientHeight;cam.aspect=width/height;cam.updateProjectionMatrix()
  r.setSize(width,height,false);request()
 }
 function pose(name,k=-1,n=0){
  const flip=name==='back'||k===8
  const p=parts[k],pin=n&&header(n)
  focus=pin?[pin[0],9.85,pin[1]]:p?p.pos:null
  cursor.visible=!!pin
  if(pin)cursor.position.set(...focus)
  const zoom=pin?2.38:k===0?1.71:p?1.92:1
  const az=pin||name==='top'||flip||k===0?0:name==='front'?.05:p&&k>=3&&k<=5?1.07:.64
  const el=pin?1.43:flip||name==='top'?Math.PI/2-.0001:name==='front'?.35:k===0?1.25:.88
  state[0]=az+Math.atan2(Math.sin(state[0]-az),Math.cos(state[0]-az))
  dest=[az,el,focus?focus[0]*.86:0,focus?focus[2]*.85:0,zoom,flip?Math.PI:0,focus?.[1]||3]
  request()
 }
 function zoom(f){dest[4]=bound(dest[4]*f,.67,4.6);request()}
 function orbit(x,y){
  dest[0]-=x*.009;dest[1]=bound(dest[1]+y*.008,.22,Math.PI/2-.0001)
  request()
 }
 const pointers=new Map()
 let start=null,distance=0
 function gap(){
  const [a,b]=[...pointers.values()];return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
 }
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
  start=pointers.size===1?e:null
  if(pointers.size===2)distance=gap()
 }
 canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p)return
  pointers.set(e.pointerId,e)
  if(pointers.size===2){
   const d=gap();if(distance&&d)zoom(d/distance);distance=d
  }else if(pointers.size===1){
   if(start&&Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)>4)start=null
   if(!start)orbit(e.clientX-p.clientX,e.clientY-p.clientY)
  }
 }
 const ray=new T.Raycaster()
 canvas.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(!start)return
  start=null
  const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top
  if(state[5]<.05){
   let best=10,n=0
   for(let i=1;i<=40;i++){
    const [u,v]=header(i),[a,b]=project(u,9.7,v),d=Math.hypot(x-a,y-b)
    if(d<best){best=d;n=i}
   }
   if(n){select(0,n);return}
  }
  ray.setFromCamera(new T.Vector2(2*x/width-1,1-2*y/height),cam)
  const h=ray.intersectObjects(objects).find(q=>(q.object.userData.key===8)===(state[5]>Math.PI/2))
  if(h)select(h.object.userData.key)
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);start=null}
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-bound(e.deltaY,-180,180)*.0014))},{passive:false})
 canvas.onkeydown=e=>{
  const delta={ArrowUp:[0,18],ArrowDown:[0,-18],ArrowLeft:[18,0],ArrowRight:[-18,0]}[e.key]
  if(delta)orbit(...delta)
  else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?.83:1.2)
  else return
  e.preventDefault()
 }
 const observer=new ResizeObserver(resize)
 document.addEventListener('visibilitychange',request)
 return {pose,zoom,spin(on){spin=on;request()},update:request,
  show(){shown=true;observer.observe(host);resize()},
  hide(){shown=spin=false;observer.disconnect();pointers.clear();start=null;cancelAnimationFrame(raf);raf=0}}
}
window.PiScene=init
})()
