// The armillary is a separate 3D scene over a fixed, art-directed environment.
// Every dimension is expressed in the same units as the machined rings.
import './three.min.js'
const T=globalThis.THREE

const tau = Math.PI * 2
const clamp = (n, a, b) => Math.max(a, Math.min(n, b))
function randomStream(seed) {
  return () => ((seed = seed * 16807 % 2147483647) / 2147483647)
}

function surfaceMaps(maxAnisotropy) {
  const random = randomStream(870)
  function map(w, h, draw) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const ctx = c.getContext('2d')
    draw(ctx, w, h)
    const tex = new T.CanvasTexture(c)
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = Math.min(maxAnisotropy, 8)
    return tex
  }
  const grain = map(1024, 512, (ctx,w,h) => {
    const a = ctx.createImageData(w,h)
    for (let y=0;y<h;y++) {
      let brush=0, streak=0
      const groove = (random()-.5)*25
      for(let x=0;x<w;x++){
        const i=4*(x+y*w)
        brush=brush*.94+(random()-.5)*14
        streak=streak*.99+(random()-.5)*2
        a.data[i]=128+brush+streak+groove+(random()-.5)*60
        a.data[i+1]=128+(random()-.5)*160
        a.data[i+2]=128+(random()-.5)*100
        a.data[i+3]=255
      }
    }
    ctx.putImageData(a,0,0)
    for(let i=0;i<720;i++){
      const x=random()*w, y=random()*h
      ctx.strokeStyle=random()<.5?'rgba(255,146,150,.5)':'rgba(0,90,100,.55)'
      ctx.lineWidth=random()*.7+.15
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+random()**3*180,y+(random()-.5)*random()**3*100)
      ctx.stroke()
    }
  })
  const scale = map(2048,128,(ctx,w,h)=>{
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#fff'
    for(const y of [6,12,47,113,120])ctx.fillRect(0,y,w,1.6)
    ctx.font='500 39px Georgia, serif'
    ctx.textAlign='center'
    for(let i=0;i<180;i++){
      const x=w*(i+.5)/180
      const width=i%10===0?3:1.5
      ctx.fillRect(x-width/2,12,width,i%10===0?47:i%5===0?32:17)
      if(i%10===0)ctx.fillText(String(i).padStart(2,'0'),x,96)
      if(i%10===5){
        ctx.beginPath()
        ctx.arc(x,82,4,0,tau)
        ctx.fill()
      }
    }
  })
  return {grain,scale}
}

const vertex=`
varying vec3 P,N,W,L;
varying vec2 U;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  W=w.xyz; P=position; N=normalize(mat3(modelMatrix)*normal);
  L=normalize((cameraPosition-w.xyz)*mat3(modelMatrix));
  U=uv;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const environment=`
uniform sampler2D env;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float sheen(vec3 v,vec3 l,float gloss){return pow(max(dot(v,normalize(l)),0.),gloss);}
vec3 sky(vec3 r){
  vec2 st=vec2(.5+atan(r.x,r.z)*.159155,.5+asin(clamp(r.y,-1.,1.))*.31831);
  vec3 room=texture2D(env,st,-.65).rgb;
  float up=smoothstep(-.4,.94,r.y);
  vec3 color=mix(vec3(.071,.044,.038),vec3(.106,.132,.17),up);
  color+=room*room*.72;
  color+=vec3(.31,.37,.45)*sheen(r,vec3(-.57,.66,.46),12.);
  color+=vec3(.4,.5,.68)*sheen(r,vec3(.93,.1,-.28),9.);
  color+=vec3(1.,.62,.33)*sheen(r,vec3(-.36,-.82,.34),22.)*1.28;
  color+=vec3(1.,.79,.59)*sheen(r,vec3(.77,.08,.64),34.)*1.4;
  color+=vec3(1.,.74,.39)*sheen(r,vec3(.28,-.85,-.61),22.);
  return color;
}`
const metalFrag=environment+`
varying vec3 P,N,W;
varying vec2 U;
uniform sampler2D grain,marks;
uniform vec3 alloy;
uniform float kind,patina;
void main(){
  vec3 eye=normalize(cameraPosition-W);
  vec2 st=U*vec2(8.,.55);
  vec3 small=texture2D(grain,st).rgb-.5;
  float aged=texture2D(grain,U*vec2(3.,.22)).g-.5;
  float stain=texture2D(grain,U*vec2(1.,.094)).b-.5;
  float rough=patina*(small.x+aged*.32+stain*.3);
  vec3 n=normalize(N+.05*patina*small+rough*.052);
  vec3 r=reflect(-eye,n);
  float rim=pow(1.-sat(dot(n,eye)),3.);
  vec3 base=sky(r);
  float panel=smoothstep(.7,.86,-r.z)*smoothstep(.05,.32,r.x);
  base+=vec3(.32,.4,.52)*panel;
  float strip=exp(-sq((r.y+.38*r.x-.4)*19.))*smoothstep(.4,.95,r.z);
  float strip2=exp(-sq((r.y-.18*r.x+.36)*23.))*smoothstep(.13,.92,-r.x);
  base+=vec3(.95,.92,.85)*strip+vec3(1.,.65,.31)*strip2;
  base+=sheen(r,vec3(.75,.18,.66),120.)*vec3(2.6,2.45,2.35);
  base+=sheen(r,vec3(-.67,.36,.56),180.)*vec3(1.8,2.1,2.6);
  base+=sheen(r,vec3(.39,-.31,.81),95.)*vec3(2.,.84,.25);
  base+=sheen(r,vec3(-.9,-.08,-.3),66.)*vec3(.94,.63,.33);
  vec3 tint=alloy;
  float engraved=0.;
  if(kind>.5){
    vec2 dial=vec2(U.x*1.5,.5+P.z*6.17);
    float outer=smoothstep(.741,.748,length(P.xy));
    float mask=(1.-smoothstep(.47,.50,abs(dial.y-.5)));
    engraved=texture2D(marks,dial).r*mask;
    tint=mix(tint,vec3(.32,.27,.24),mask*outer);
  }
  float ambient=.58+.34*smoothstep(-.88,.55,W.y)+.12*dot(n,normalize(vec3(.46,.69,.5)));
  vec3 c=(base+.058)*mix(tint,vec3(1.),rim*.45)*(1.+rough*1.2)*ambient;
  float light=sat(dot(n,normalize(vec3(.7,.32,.34))));
  c+=tint*(.042+.135*light)*(.8+rough);
  c+=vec3(1.,.44,.12)*.22*pow(sat(-n.y),3.);
  c+=vec3(.07,.2,.26)*pow(sat(dot(n,-normalize(W+.0001))),8.);
  // Cool daylight reaches into the workshop from the right.
  // Keep the recessed face of each band in shadow behind the spindle.
  float back=1.-smoothstep(-.4,.22,W.z);
  float recession=smoothstep(0.,.44,-dot(n,normalize(W+.0001)));
  c*=1.-.56*back*recession;
  c+=vec3(.54,.31,.1)*sheen(r,vec3(.54,.67,-.84),42.);
  c=pow(max(c-.026,vec3(.001)),vec3(1.13));
  // Project the window mullions and the warm task lights over broad curved surfaces.
  float stripLight=exp(-sq((W.x-.733+.24*W.y)*8.));
  float lamp=exp(-sq((W.x+.43+.26*W.y)*7.));
  float topLight=exp(-sq((W.x+.27-.18*W.y)*7.));
  float curve=sat((n.z+.38)*.95);
  float bandLight=smoothstep(.61,.91,length(P.xy));
  c+=bandLight*(.56+.7*curve)*(.74+rough*1.34)*(
    vec3(1.,.92,.86)*stripLight*(.44+.58*sat(W.y+.5))+
    vec3(1.,.55,.16)*lamp*.57*sat(.8-W.y)+
    vec3(1.,.78,.43)*topLight*sat(1.55*W.y+.11));
  c+=tint*(.05+.21*sat(dot(n,vec3(.34,.87,.44))))*(.65+rough)*bandLight;
  c+=kind*vec3(.21,.116,.049);
  c=mix(c,vec3(1.29,.73,.23)*(.94+.36*base.r),min(1.,engraved*1.9));
  c+=rim*vec3(.114,.126,.14);
  gl_FragColor=vec4(max(c,vec3(.0)),1.);
}`

// A convex cut gem. Trace the ray to the opposing facet, then refract or
// internally reflect it. Half-space intersections are local to the crystal.
function cutGem(){
  const vertices=[],planes=[]
  const rim=[], lower=[]
  for(let i=0;i<6;i++){
    const a=i*tau/6+.14
    rim.push(new T.Vector3(.132*Math.cos(a),.066,.114*Math.sin(a)))
    lower.push(new T.Vector3(.126*Math.cos(a),-.076,.109*Math.sin(a)))
  }
  const up=new T.Vector3(.014,.38,-.014), down=new T.Vector3(-.01,-.385,.016)
  function face(a,b,c,store=true){
    const n=new T.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize()
    if(n.dot(a)<0){n.negate();[b,c]=[c,b]}
    for(const v of [a,b,c])vertices.push(...v.toArray())
    if(store)planes.push(new T.Vector4(n.x,n.y,n.z,n.dot(a)))
  }
  for(let i=0;i<6;i++){
    const j=(i+1)%6
    face(up,rim[i],rim[j])
    face(down,lower[j],lower[i])
    face(rim[i],lower[i],lower[j])
    face(lower[j],rim[j],rim[i],false)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  return {geo,planes}
}
const gemFrag=environment+`
varying vec3 W,N,P,L;
uniform vec4 plane[18];
uniform float time;
uniform mat3 gemRotation;
uniform sampler2D grain;
vec3 exitFacet(vec3 pos,vec3 direction,out float d){
  d=8.;
  vec3 n=vec3(0.,1.,0.);
  for(int i=0;i<18;i++){
    vec3 norm=plane[i].xyz;
    float q=dot(norm,direction);
    float dist=(plane[i].w-dot(pos,norm))/max(q,.00001);
    if(q>.0001&&dist<d&&dist>.00005){d=dist;n=norm;}
  }
  return n;
}
vec3 mineral(vec3 dir) {
  vec3 r=normalize(gemRotation*dir);
  vec3 c=sky(r);
  c+=vec3(.27,.85,1.28)*pow(max(0.,1.-abs(r.y+.2)),8.);
  c+=vec3(1.95,2.2,2.4)*sheen(r,vec3(-.4,.58,-.45),20.);
  c+=vec3(.24,.73,1.38)*sheen(r,vec3(.44,-.34,.8),10.);
  float beam = pow(max(0.,1.-abs(r.y-.36*r.x+.52)),22.);
  c+=vec3(.81,1.68,1.95)*beam;
  c+=vec3(1.32,1.64,1.72)*sheen(r,vec3(.46,.48,-.44),25.);
  return c*vec3(.52,1.19,1.31)+vec3(.005,.045,.073);
}
void main(){
  vec3 n=normalize(cross(dFdx(P),dFdy(P)));
  vec3 eye=normalize(L);
  if(dot(n,eye)<0.)n=-n;
  vec3 ray=refract(-eye,n,.664);
  float d;
  vec3 hit=exitFacet(P,ray,d);
  vec3 mid=P+d*ray;
  vec3 bounce=reflect(ray,hit);
  vec3 c=mineral(bounce)*.64;
  vec3 second=exitFacet(mid,bounce,d);
  vec3 b=reflect(bounce,second);
  c+=mineral(b)*.53;
  vec3 outDir=refract(ray,-hit,1.507);
  if(dot(outDir,outDir)>.001)c=mix(c,mineral(outDir),.6);
  vec3 refl=reflect(-normalize(cameraPosition-W),normalize(N));
  float fresnel=.1+.83*pow(1.-sat(dot(n,eye)),2.);
  c=mix(c,sky(refl)*1.3+vec3(.1,.23,.32),fresnel);
  float edge=1.;
  for(int i=0;i<18;i++){
    vec4 f=plane[i];
    if(dot(n,f.xyz)<.999)edge=min(edge,max(0.,f.w-dot(f.xyz,P)));
  }
  float glint=1.-smoothstep(0.,.00165,edge);
  vec2 micro=vec2(P.x+P.z*.72,P.y*.43);
  float ice=texture2D(grain,micro).g;
  // Secondary light along the crystal's cleavage planes.
  vec2 fissure=micro*vec2(2.,1.);
  float vein=texture2D(grain,fissure).r;
  float glimmer=texture2D(grain,fissure*.29+vec2(.32,0.)).g;
  vec3 cut=normalize(mid+.004);
  float split=abs(dot(cut,vec3(.67,.37,.58)));
  float flare=pow(max(0.,1.-abs(split-.23)),9.);
  float flake=pow(sat((ice+glimmer)*.8),8.);
  float bright=pow(sat(abs(P.y)*2.82),1.43);
  c*=vec3(.52,.88,.93)*(.57+.54*ice);
  c+=flare*vec3(.16,.47,.63)*(.43+vein);
  c*=.61+.59*smoothstep(.12,.78,split);
  c+=vec3(.68,.85,1.)*flake*.35;
  c+=vec3(.28,.37,.43)*bright;
  c+=vec3(.73,.83,.78)*pow(sat(c.g*.85),3.)*.51;
  c=pow(max(vec3(.0001),c),vec3(1.17));
  c+=vec3(.41,.89,1.)*glint*.83;
  c+=vec3(.13,.15,.19)*pow(abs(P.y)*2.6,3.);
  c+=vec3(1.,1.,1.)*pow(sat(1.-abs(P.y*4.+P.x*2.+sin(time*.62))*1.9),8.)*.26;
  gl_FragColor=vec4(c/(1.+.31*max(c-.76,vec3(0.))),1.);
}`

function model(scene, common, lightMode) {
  const random=randomStream(217001)
  const group=(parent)=>{
    const g=new T.Group()
    parent.add(g)
    return g
  }
  const metal=(color,patina=1,kind=0)=>new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:metalFrag,
    uniforms:{...common,alloy:{value:new T.Vector3(...color)},kind:{value:kind},patina:{value:patina}}
  })
  const steel=metal([.87,.85,.84],1.04)
  const rim=metal([1.1,1.01,.88],.45)
  const antique=metal([1.1,.62,.24],1.28)
  const gold=metal([1.42,.98,.48],.52)
  const black=metal([.21,.18,.16],1.28)
  const brass=metal([1.29,.81,.31],.94,1)
  const bronze=metal([.42,.27,.15],1.25)
  const cuts=lightMode?96:160
  const turn=group(scene)
  const armature=group(turn)
  const jewel=group(turn)
  const place=(parent,geo,mat)=>{
    const m=new T.Mesh(geo,mat)
    parent.add(m)
    return m
  }
  function band(parent,r,thick,wide,mat,bevel=.0025,z=0){
    const o=r+thick/2,i=r-thick/2,h=wide/2
    const b=Math.min(thick*.34,wide*.34,bevel)
    const profile=[
      [i,-h+b],[i+b,-h],[o-b,-h],[o,-h+b],[o,h-b],[o-b,h],[i+b,h],[i,h-b],[i,-h+b]
    ].map(([x,y])=>new T.Vector2(x,y+z))
    // Duplicate profile edges for sharp metallic faces with real bevels.
    const pts=[]
    for(let a=1;a<profile.length;a++){
      const v=profile[a-1],w=profile[a]
      pts.push(v,w)
    }
    const geometry=new T.LatheGeometry(pts,cuts)
    geometry.rotateX(Math.PI/2)
    // Lathe normals at duplicated vertices are ambiguous. Each surface gets its own.
    const n=geometry.attributes.normal
    for(let i=0;i<=cuts;i++){
      const a=i*tau/cuts
      for(let j=0;j<pts.length;j+=2){
        const tangent=pts[j+1].clone().sub(pts[j]).normalize()
        const k=i*pts.length+j
        for(let q=0;q<2;q++)n.setXYZ(k+q,Math.sin(a)*tangent.y,-Math.cos(a)*tangent.y,-tangent.x)
      }
    }
    return place(parent,geometry,mat)
  }
  function disc(parent,y,r,h,mat,bottom=r,x=0,z=0){
    const m=place(parent,new T.CylinderGeometry(r,bottom,h,Math.max(16,Math.min(96,Math.round(260*r)))),mat)
    m.position.set(x,y,z)
    return m
  }
  function rail(parent,angle,yaw,tilt){
    const g=group(parent)
    g.rotation.order='ZXY'
    g.rotation.set(tilt,yaw,angle,'ZXY')
    return g
  }
  function fasteners(parent,r,z,count,scale,mat){
    for(let j=0;j<count;j++){
      const a=tau*j/count+.16
      const peg=group(parent)
      peg.rotation.z=a
      disc(peg,r,.018*scale,.007*scale,black,.018*scale,0,z)
      disc(peg,r+.003*scale,.013*scale,.009*scale,mat,.013*scale,0,z)
      disc(peg,r+.008*scale,.006*scale,.001*scale,black,.006*scale,0,z)
    }
  }
  function clampBand(parent,r,thick,wide,count){
    const b=new T.BoxGeometry(.039,thick+.009,wide+.016)
    for(let j=0;j<count;j++){
      const buckle=group(parent)
      buckle.rotation.z=tau*j/count+.32
      place(buckle,b,bronze).position.y=r
      for(const dx of [-.016,.016]){
        const edge=place(buckle,new T.BoxGeometry(.003,thick+.012,wide+.018),antique)
        edge.position.set(dx,r,0)
      }
      for(const z of [-.32,.32])disc(buckle,r+thick/2+.006,.006,.007,gold,.007,0,wide*z)
    }
  }
  // Stationary turned foot sits on the brass centre of the background artwork.
  const foot=group(scene)
  const steps=[
    [-.969,.405,.02,black],[-.954,.368,.012,gold],[-.938,.314,.025,steel,.352],
    [-.919,.22,.012,bronze],[-.907,.16,.019,gold,.198],[-.892,.106,.018,black],
    [-.844,.064,.092,antique,.083],[-.81,.091,.017,gold],[-.79,.116,.022,black],
    [-.775,.121,.012,antique],[-.733,.067,.079,steel,.101],[-.682,.081,.035,gold],
    [-.651,.066,.04,black],[-.618,.098,.029,antique],[-.595,.071,.018,rim],
  ]
  for(const s of steps)disc(foot,...s)
  for(let a=0;a<20;a++){
    const ang=tau*a/20
    disc(foot,-.845,.005,.073,gold,.006,.071*Math.cos(ang),.071*Math.sin(ang))
  }
  for(const [height,radius] of [[-.94,.35],[-.903,.171],[-.878,.085],[-.856,.08],[-.733,.09],[-.697,.076]]) {
    disc(foot,height,radius,.006,gold)
  }
  const oblique=rail(armature,.64,0,-1.24)
  band(oblique,1.135,.065,.168,steel,.008)
  for(const side of [-1,1]){
    band(oblique,1.139,.071,.011,rim,.002,side*.08)
    band(oblique,1.166,.006,.004,bronze,.001,side*.071)
    band(oblique,1.106,.012,.006,antique,.001,side*.052)
    band(oblique,1.13,.007,.004,bronze,.001,side*.085)
  }
  fasteners(oblique,1.169,0,20,1.2,antique)
  clampBand(oblique,1.135,.065,.168,6)
  const indexed=rail(armature,.88,.04,-.96)
  band(indexed,.765,.053,.162,brass,.004)
  for(const side of [-1,1]){
    band(indexed,.765,.057,.008,gold,.002,.081*side)
    band(indexed,.742,.013,.005,black,.001,.074*side)
    band(indexed,.789,.008,.004,antique,.001,.069*side)
  }
  clampBand(indexed,.765,.052,.162,4)
  indexed.scale.setScalar(.992)
  indexed.position.set(-.031,.031,0)
  const waist=rail(armature,-.28,.04,-1.305)
  band(waist,.831,.024,.046,antique,.003)
  band(waist,.831,.026,.006,gold,.0015,.023)
  band(waist,.831,.024,.005,steel,.001,-.022)
  fasteners(waist,.843,.001,26,.35,rim)
  const compass=rail(armature,.76,.075,-1.42)
  band(compass,.94,.012,.018,gold,.002)
  band(compass,.922,.004,.007,antique,.001)
  const inside=rail(armature,.415,.04,-1.389)
  band(inside,.667,.012,.021,rim,.002)
  band(inside,.649,.004,.01,gold,.001)
  const axle=group(turn)
  for(const side of [-1,1]){
    const rod=group(axle)
    rod.rotation.z=side===1?0:Math.PI
    const cap=side===1?.874:.635
    disc(rod,(cap+.4)*.5,.015,cap-.4,antique)
    disc(rod,.428,.009,.091,gold,.001)
    disc(rod,.458,.018,.009,antique)
    disc(rod,.48,.027,.018,black,.017)
    disc(rod,.494,.047,.011,gold)
    disc(rod,.516,.053,.033,bronze,.031)
    disc(rod,.536,.067,.009,rim)
    disc(rod,.57,.077,.06,antique,.059)
    disc(rod,.601,.09,.013,gold)
    disc(rod,.62,.075,.022,black)
    if(side===1){
      disc(rod,.681,.069,.102,steel,.084)
      disc(rod,.75,.11,.036,bronze)
      disc(rod,.766,.111,.009,gold)
      disc(rod,.78,.064,.027,black)
      disc(rod,.823,.057,.071,antique)
      disc(rod,.854,.071,.013,gold)
      disc(rod,.871,.066,.027,bronze)
      disc(rod,.895,.053,.02,gold,.081)
      disc(rod,.906,.042,.005,rim)
    }
  }
  for(const side of [-1,1]){
    const g=group(waist)
    g.rotation.z=side*Math.PI*.5
    disc(g,.84,.038,.109,bronze)
    disc(g,.864,.058,.021,gold)
    disc(g,.892,.039,.029,steel)
    disc(g,.91,.053,.013,antique)
    disc(g,.924,.026,.016,black)
    disc(g,.998,.006,.135,gold)
  }
  // Turned rings, trim and the pivot's engraved collars.
  for(const [y,r] of [[.81,.066],[.833,.066],[.881,.082],[.734,.081],[.703,.081],[.699,.081],[.676,.087],[.642,.092],[.599,.096],[.523,.062],[.493,.042],[-.52,.06]]) {
    disc(axle,y,r,.007,gold)
    disc(axle,y-.006,r,.004,black)
  }
  disc(axle,.367,.004,.111,gold,.001)
  disc(axle,.424,.012,.018,antique)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    disc(axle,.866,.004,.021,antique,.004,.066*Math.cos(a),.066*Math.sin(a))
    disc(axle,.568,.003,.043,gold,.003,.068*Math.cos(a),.068*Math.sin(a))
  }
  // Merge rigid parts by finish and by their mechanical pivot. No per-screw draw calls.
  function bake(root){
    root.updateWorldMatrix(true,true)
    const inv=root.matrixWorld.clone().invert(),batches=new Map(),sources=new Set()
    root.traverse(obj=>{
      if(!obj.isMesh)return
      sources.add(obj.geometry)
      const geo=obj.geometry.clone()
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,obj.matrixWorld))
      if(!batches.has(obj.material))batches.set(obj.material,[])
      batches.get(obj.material).push(geo)
    })
    root.clear()
    for(const [mat,geos] of batches){
      const batch=new T.BufferGeometry()
      for(const a of ['position','normal','uv']){
        const stride=a==='uv'?2:3
        const buffer=new Float32Array(geos.reduce((n,g)=>n+g.attributes[a].array.length,0))
        let offset=0
        for(const g of geos){const attr=g.attributes[a].array;buffer.set(attr,offset);offset+=attr.length}
        batch.setAttribute(a,new T.BufferAttribute(buffer,stride))
      }
      // Reuse vertices across the lathe strips. The seams that separate
      // bevels have coincident ends and do not need rasterizing.
      const indices=[]
      let vertexOffset=0
      const pa=new T.Vector3(),pb=new T.Vector3(),pc=new T.Vector3()
      for(const g of geos){
        const attr=g.attributes.position
        const idx=g.index?.array
        if(!idx)throw new Error('Expected indexed armillary geometry')
        for(let i=0;i<idx.length;i+=3){
          const a=idx[i],b=idx[i+1],c=idx[i+2]
          pa.fromBufferAttribute(attr,a)
          pb.fromBufferAttribute(attr,b)
          pc.fromBufferAttribute(attr,c)
          if(pa.equals(pb)||pa.equals(pc)||pb.equals(pc))continue
          indices.push(vertexOffset+a,vertexOffset+b,vertexOffset+c)
        }
        vertexOffset+=attr.count
      }
      batch.setIndex(indices)
      place(root,batch,mat)
      for(const g of geos)g.dispose()
    }
    for(const g of sources)g.dispose()
  }
  for(const obj of [oblique,indexed,waist,compass,inside,axle,foot])bake(obj)
  const {geo,planes}=cutGem()
  const gemRotation=new T.Matrix3()
  const gemMat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:gemFrag,
    extensions:{derivatives:true},uniforms:{...common,plane:{value:planes},gemRotation:{value:gemRotation}}})
  const core=place(jewel,geo,gemMat)
  core.rotation.order='ZXY'
  core.rotation.z=-.51
  core.scale.setScalar(1.012)
  const shards=[]
  for(const [x,y,z,s] of [[-.191,.219,.22,.122],[.254,.292,.006,.085],[-.27,-.04,.17,.083],[.21,-.19,.08,.114],[-.34,-.236,-.16,.056],[.07,-.219,.2,.062]]){
    const shard=place(jewel,geo,gemMat)
    shard.scale.setScalar(s)
    shard.rotation.set(random()*.48,random()*6,-.32-random()*.48,'ZXY')
    shards.push({shard,x,y,z})
  }
  // Small highlights only. The crystal body and its internal reflections are geometry.
  const aura=place(jewel,new T.PlaneGeometry(1.1,1.1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:vertex,fragmentShader:`varying vec2 U;
    void main(){vec2 p=U-.5;float r=length(p);
      float ray=exp(-abs(p.y)*510.)*exp(-abs(p.x)*14.);
      gl_FragColor=vec4(.16,.66,1.,.56*exp(-r*r*39.)+.23*ray); }`
  }))
  aura.position.z=-.17
  const particles=new T.BufferGeometry(),pos=[]
  for(let i=0;i<(lightMode?55:130);i++)pos.push(random()*2.5-1.25,random()*2.2-1.1,random()*2-1)
  particles.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  const dust=new T.Points(particles,new T.PointsMaterial({size:.0045,color:0xffdfa8,opacity:.68,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(dust)
  return function update(t,yaw,pitch,focus){
    turn.rotation.set(0,yaw+.035*Math.sin(t*.157),0,'YXZ')
    armature.rotation.x=pitch
    jewel.rotation.x=pitch
    oblique.rotation.z=.662+.022*Math.sin(t*.27)
    oblique.rotation.x=-1.236+.031*Math.sin(t*.165)
    oblique.rotation.y=-.043*Math.sin(t*.27)
    for(const m of oblique.children)m.rotation.z=-t*.041
    indexed.rotation.y=.015+.064*Math.sin(t*.21)
    for(const m of indexed.children)m.rotation.z=t*.102
    indexed.rotation.x=-1.049+.046*Math.sin(t*.419)
    indexed.rotation.z=.838+.035*Math.sin(t*.38)
    waist.rotation.z=-.265-.072*Math.sin(t*.245)
    waist.rotation.y=.02+.061*Math.sin(t*.31)
    for(const m of waist.children)m.rotation.z=-t*.162
    waist.rotation.x=-1.267+.045*Math.sin(t*.31)
    compass.rotation.z=.74+.14*Math.sin(t*.28)
    compass.rotation.x=-.927+.09*Math.sin(t*.45)
    inside.rotation.z=.38+.234*Math.sin(t*.33)
    inside.rotation.x=-1.18+.085*Math.cos(t*.42)
    core.rotation.y=t*.32+.26
    core.rotation.z=-.51+.06*Math.sin(t*.31)
    core.position.y=.077+.015*Math.sin(t*1.05)
    core.position.x=-.038
    core.updateWorldMatrix(true,false)
    gemRotation.setFromMatrix4(core.matrixWorld)
    for(const [i,{shard,x,y,z}] of shards.entries()){
      shard.rotation.y=.5*i+t*(.34+.07*i)
      shard.position.set(x+.018*Math.sin(i+1.3*t),y+.033*Math.cos(t*.74+i),z+.04*Math.sin(t*.38+i))
    }
    dust.rotation.y=t*.044
    dust.position.y=.08*Math.sin(t*.21)
    armature.rotation.z=focus*.27
  }
}

// Keep WebGL out of the critical path. Rendering stops while off screen.
export async function mountOrrery(host, url, onFailure) {
  const image = new Image()
  image.src = url
  await image.decode()
  const lightMode = matchMedia('(max-width:760px), (pointer:coarse)').matches
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'default'})
  const canvas=renderer.domElement
  renderer.setClearColor(0,0)
  const env=new T.Texture(image)
  env.needsUpdate=true
  const {grain,scale}=surfaceMaps(renderer.capabilities.getMaxAnisotropy())
  const time={value:0}
  const common={env:{value:env},grain:{value:grain},marks:{value:scale},time}
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(22.05,1,.1,25)
  const update=model(scene,common,lightMode)
  let running=true, visible=false, disposed=false, raf=0, last=0, previous=0
  let yaw=0,pitch=0, goalX=0,goalY=0,lookX=0,lookY=0,focus=0,zoom=0,inertia=0
  let drag=null, pixelRatio=1, samples=0, slow=0
  function draw(){
    time.value=time.value%100000
    update(time.value,yaw,pitch,focus)
    camera.position.set(.16*lookX,.58+.1*lookY,6.11-1.41*focus)
    camera.lookAt(0,.012*focus,0)
    renderer.render(scene,camera)
  }
  function resize(){
    const w=host.clientWidth,h=host.clientHeight
    if(w===0||h===0||disposed)return
    pixelRatio=Math.min(devicePixelRatio,lightMode?1.65:1.6,Math.sqrt((lightMode?630000:1460000)/(w*h)))
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(w,h,false)
    camera.setViewOffset(w,h,0,h*.095,w,h)
    draw()
  }
  function tick(now){
    raf=0
    if(disposed||!visible||document.hidden)return
    const step=lightMode?1000/31:1000/61
    if(now-last<step-1){raf=requestAnimationFrame(tick);return}
    const dt=Math.min(.07,(now-last)/1000)
    if(running&&!drag){
      time.value+=dt
      goalX+=inertia*dt
      inertia*=Math.exp(-4.1*dt)
    }
    const f=1-Math.exp(-(drag?23:8)*dt)
    yaw+=(goalX-yaw)*f
    pitch+=(goalY-pitch)*f
    focus+=(zoom-focus)*f
    draw()
    if(running&&previous&&samples<90) {
      if(now-previous>(lightMode?56:42))slow++
      if(++samples===90&&slow>55&&pixelRatio>.8)renderer.setPixelRatio(pixelRatio*.76)
    }
    previous=last=now
    if(running||drag||Math.abs(goalX-yaw)+Math.abs(goalY-pitch)+Math.abs(focus-zoom)>.001)raf=requestAnimationFrame(tick)
  }
  function wake(){
    if(!raf&&visible&&!document.hidden&&!disposed) {
      last=performance.now()-20; previous=0
      raf=requestAnimationFrame(tick)
    }
  }
  function lost(e){
    e.preventDefault()
    onFailure()
  }
  const obs=new ResizeObserver(resize)
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)wake()})
  function dispose(){
    if(disposed)return
    disposed=true
    cancelAnimationFrame(raf)
    obs.disconnect()
    io.disconnect()
    document.removeEventListener('visibilitychange',wake)
    canvas.removeEventListener('webglcontextlost',lost)
    const unique=new Set([env,grain,scale])
    scene.traverse(obj=>{if(obj.geometry)unique.add(obj.geometry);if(obj.material)unique.add(obj.material)})
    unique.forEach(item=>item.dispose())
    renderer.dispose()
    canvas.remove()
  }
  try {
    resize()
    if(renderer.info.programs?.some(program=>program.diagnostics?.runnable===false))throw new Error('Shader not supported')
    host.appendChild(canvas)
    obs.observe(host)
    io.observe(host)
    document.addEventListener('visibilitychange',wake)
    canvas.addEventListener('webglcontextlost',lost)
  } catch(error){dispose();throw error}
  return {
    setMotion(value){running=value;inertia=0;if(value)wake()},
    setScroll(value){zoom=running?value:0;wake()},
    begin(x,y){drag={x,y,at:performance.now()};inertia=0;wake()},
    move(x,y){
      if(!drag)return
      const now=performance.now(), k=3.1/Math.max(host.clientHeight,300)
      inertia=clamp((x-drag.x)*k*1000/Math.max(12,now-drag.at),-2,2)
      goalX+=(x-drag.x)*k
      goalY=clamp(goalY+(y-drag.y)*k*.62,-.43,.43)
      drag={x,y,at:now}
    },
    end(){if(drag&&performance.now()-drag.at>90)inertia=0;drag=null},
    look(x,y){if(running){lookX=x;lookY=y}},
    step(dir){goalX+=dir*.37;inertia=0;wake()},
    reset(){inertia=0;yaw%=tau;if(yaw>Math.PI)yaw-=tau;if(yaw< -Math.PI)yaw+=tau;lookX=lookY=goalX=goalY=0;time.value=0;wake()},
    dispose
  }
}
