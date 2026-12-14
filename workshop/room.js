// RYO LAB / 工房  — distances in metres, Y up, walls meet at (0,0,0).
const T=window.THREE, V=T.Vector3, $=id=>document.getElementById(id)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(48,1,.023,32)
const coarse=matchMedia('(pointer:coarse)').matches
const canvas=$('view'), renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.setClearColor(0x100e0c)
let state=7331
function rnd(){state=state*16807%2147483647;return state/2147483647}
const pi=Math.PI, tau=pi*2, clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const roll=(n)=>n*(rnd()-.5)
const origin=new V(-4.888,1.48,6.079), hearth=new V(-.525,.22,3.72)
const refYaw=-Math.asin(.64)
function clouds(){
  const n=512,d=new Uint8Array(n*n*4)
  for(let j=0;j<n*n;j++)d[j*4+3]=Math.floor(rnd()*256)
  for(let ch=0;ch<3;ch++){
    const base=[8,26,72][ch]
    const out=new Float32Array(n*n)
    for(let f=base,w=.62;f<=512;f*=2,w*=.52){
      const u=Float32Array.from({length:f*f},rnd)
      for(let i=0;i<n*n;i++){
        const x=i%n*f/n,y=Math.floor(i/n)*f/n,a=Math.floor(x),b=Math.floor(y)
        const c=(a+1)%f,e=(b+1)%f
        let s=x-a,t=y-b;s*=s*(3-2*s);t*=t*(3-2*t)
        out[i]+=w*((u[a+f*b]*(1-s)+u[c+f*b]*s)*(1-t)+(u[a+f*e]*(1-s)+u[c+f*e]*s)*t-.5)
      }
    }
    for(let i=0;i<n*n;i++)d[i*4+ch]=clamp((.5+out[i])*255,0,255)
  }
  const tex=new T.DataTexture(d,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
  return tex
}
const occ=document.createElement('canvas');occ.width=occ.height=1024
const pen=occ.getContext('2d')
pen.fillStyle='white';pen.fillRect(0,0,1024,1024)
pen.setTransform(112,0,0,112,1008,0)
function shade(x,z,w,d,opacity=.82,a=0){
  pen.save();pen.translate(x,z);pen.rotate(a);pen.scale(w,d)
  const g=pen.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'rgba(0,0,0,'+opacity+')');g.addColorStop(.48,'rgba(0,0,0,'+opacity*.76+')');g.addColorStop(1,'rgba(0,0,0,0)')
  pen.fillStyle=g;pen.fillRect(-1,-1,2,2);pen.restore()
}
const noise=clouds(),ao=new T.CanvasTexture(occ)
const load=new T.TextureLoader()
const [ref,empty]=await Promise.all(['../forge/poster.jpg','../forge/back.webp'].map(src=>load.loadAsync(src)))
for(const t of [ref,empty])t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
const U={tex:{value:noise},reference:{value:ref},room:{value:empty},aoMap:{value:ao},source:{value:origin},fire:{value:hearth},time:{value:0},intensity:{value:1},gust:{value:0},age:{value:10}}
const field=`
  uniform sampler2D tex;
  uniform float time,intensity,gust,age;
  uniform vec3 fire,source;
  float sat(float x){return clamp(x,0.,1.);}
  float gauss(vec2 p){return exp(-dot(p,p));}
  vec2 refPoint(vec3 p){
    vec3 q=p-source; float d=dot(q.xz,vec2(.64,-.768375));
    return vec2(.5,.601852)+vec2(dot(q.xz,vec2(.768375,.64))*.713542,q.y*1.26852)/max(.01,d);
  }
`
const finish=new T.ShaderMaterial({
  uniforms:U,side:T.DoubleSide,vertexColors:true,
  vertexShader:`attribute vec3 finish; varying vec3 P,N,C,K;
  void main(){
    P=position; N=normal; C=color; K=finish;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }`,
  fragmentShader:field+`
  varying vec3 P,N,C,K;
  uniform sampler2D reference,room,aoMap,volume;
  // Horizontal slices of the static ambient occlusion volume, in a 10x10 atlas.
  vec2 cavity(vec3 p){
    vec3 cell=clamp((p+vec3(8.45,.09,.17))*21.,vec3(.5),vec3(191.5,98.,191.5));
    float y=floor(cell.y);
    vec2 a=cell.xz/1920.;
    vec2 s=a+vec2(mod(y,10.),floor(y*.1))*.1;
    float j=y+1.;
    vec2 t=a+vec2(mod(j,10.),floor(j*.1))*.1;
    return mix(texture2D(volume,s).ra,texture2D(volume,t).ra,fract(cell.y));
  }
  void main(){
    vec3 n=normalize(N);
    vec3 v=normalize(cameraPosition-P);
    if(dot(v,n)<0.)n=-n;
    vec3 w=abs(n);
    float mat=K.x;
    vec2 uv=w.y>.65?P.xz:(w.z>w.x?P.xy:P.zy);
    vec2 point=refPoint(P);
    vec2 r=point*vec2(1.,-1.)+vec2(0.,1.);
    vec3 closeUp=texture2D(reference,point).rgb;
    vec3 plate=texture2D(room,point).rgb;
    float visible=smoothstep(.0,.05,min(min(point.x,1.-point.x),min(point.y,1.-point.y)));
    visible*=smoothstep(.0,.25,dot(n,normalize(source-P)))*step(.0,dot((P-source).xz,vec2(.64,-.768375)));
    vec4 f=texture2D(tex,uv*.46);
    vec4 m=texture2D(tex,uv*3.41);
    vec3 col=C;
    float metal=0.,glow=0.;
    float grain= .75+f.r*.29+f.b*.18+(m.a-.5)*.12;
    if(mat<.5){ // cracked clay
      vec2 b=abs(fract(uv*vec2(.74,.427)+.14*f.rg)-.5)*2.;
      vec3 plaster=texture2D(reference,vec2(.303,.413)+b*vec2(.063,.121)).rgb;
      float chip=1.-smoothstep(.003,.009,abs(f.r+m.g*.034-.386));
      grain=(.67+plaster.r*1.65)*(.45+f.g*.5+m.g*.36+f.r*.24+m.a*.032)-chip*.21;
      grain*=1.-.79*gauss((P.zy-vec2(3.72,1.11))*vec2(1.82,1.34))*step(-.06,P.x);
    }else if(mat<1.5){ // stone floor
      vec2 b=abs(fract(uv*.293+.023*f.rg)-.5)*2.;
      vec3 rock=texture2D(room,vec2(.284,.012)+b*vec2(.35,.172)).rgb;
      grain=(.41+rock.r*1.75)*(.68+.31*f.g+.26*f.b+.17*m.g);
    }else if(mat<2.5){ // timber
      vec2 axis=K.z<.5?uv.yx:uv.xy;
      vec4 g=texture2D(tex,axis*vec2(.19,3.8)+f.r*.078);
      grain=.115+.53*g.r+.53*g.g+.43*f.b+.242*m.g;
      grain+=.047*sin(axis.y*741.+g.r*24.);
    }else if(mat<3.5){metal=.91;grain=.61+.27*m.g+.39*f.g+.18*m.b;
      float rust=smoothstep(.49,.63,.64*f.r+.24*m.g+.12*f.b);
      grain*=1.-.283*rust;
      col*=mix(vec3(1.),vec3(1.14,.77,.53),rust);
      n=normalize(n+(m.rgb-.5)*.084);}
    else if(mat<4.5){grain=.53+.47*f.r+.38*m.b+.16*f.g;}
    else if(mat<5.5){glow=1.;grain=.81+.31*f.b;
      if(P.x< -8.1)grain*=.52+.62*smoothstep(.52,2.42,P.y)+.13*f.r;}
    else if(mat<6.5){metal=1.;grain=.94; n=normalize(n+vec3(.026*(f.g-.5),0.,.045*(texture2D(tex,uv*.65+time*.027).r-.5)));}
    else if(mat<7.5){grain=.46+.81*m.b+.36*f.g;}
    else if(mat<8.5){glow=1.;grain=(.35+1.16*m.g)*intensity*(.68+.45*smoothstep(.27,.65,f.g));}
    else if(mat<9.5){
      vec2 d=P.xz-vec2(-3.783,3.432);
      float r=length(d)+f.r*.043+m.r*.005;
      float ring=cos(r*218.+.83*sin(44.*r));
      grain=.37+.22*m.b+.46*f.b+.37*f.g+ring*.065;
      float angle=atan(d.x,d.y);
      float split=abs(sin(9.*angle+.5*sin(13.*angle)+m.r*.14));
      grain*=1.-.77*(1.-smoothstep(.016,.056,split))*smoothstep(.25,.46,r);
      grain*=.76+.24*smoothstep(.14,.236,length(P.xz-vec2(-3.743,3.396)));
    }else{
      float fissure=abs(.62*f.g+.35*m.g-.45);
      float charred=(1.-smoothstep(.004,.051,fissure))*smoothstep(.31,.68,f.r)*intensity;
      col+=vec3(.961,.126,.039)*charred;
      grain=.73+.63*m.g;
    }
    vec3 lf=fire-P;float dist=length(lf);vec3 l=lf/max(.02,dist);
    vec3 sky=normalize(vec3(-4.52,3.6,1.7)-P);
    float oc=texture2D(aoMap,vec2((1008.+112.*P.x)/1024.,1.-P.z*112./1024.)).r;
    float corner=min(min(-P.x,8.25+P.x),min(P.z,8.65-P.z));
    if(w.y>.55&&P.y<.09)oc*=.44+.56*smoothstep(.0,.56,corner);
    oc=mix(oc,1.,smoothstep(.025,.45,P.y));
    oc*=.74+.26*smoothstep(.0,.44,P.y);
    vec2 nearWall=cavity(P+n*.071);
    vec2 farWall=cavity(P+n*.192);
    float ao=clamp(1.-nearWall.x*.99-farWall.y*.95,.195,1.);
    oc*=ao;
    float downlight=.14+.86*max(0.,dot(n,sky));
    float hot=(.11+.89*max(0.,dot(n,l)))/(1.+dist*dist*2.9);
    float shaft=gauss((P.xz-vec2(-4.36+.4*(3.-P.y),1.65+.57*(3.-P.y)))*vec2(.72,.64));
    vec3 lit=vec3(.29,.257,.224)+vec3(.36,.431,.537)*downlight+vec3(.317,.409,.521)*shaft*downlight;
    vec3 window=normalize(vec3(-8.07,2.37,4.59)-P);
    lit+=vec3(.27,.33,.429)*max(0.,dot(n,window))*(.235+.765*smoothstep(1.6,7.9,-P.x));
    lit+=vec3(.91,.18,.117)*hot*1.93*intensity;
    lit+=vec3(.25,.325,.689)*max(0.,dot(n,normalize(lf+vec3(0.,.55,0.))))/(1.+dist*dist*2.74);
    lit+=vec3(.79,.367,.086)*gauss((P.xz-vec2(-1.49,7.67))*.81);
    // Evening light filtered by the wooden lattice on the west side.
    vec2 glass=P.zy+vec2(-.41,.65)*(P.x+8.07);
    vec2 mullion=abs(fract((glass-vec2(1.09,.472))/vec2(.1585,.316))-.5);
    float soft=.026*max(0.,P.x+8.07);
    vec2 sun=1.-smoothstep(vec2(.38-soft),vec2(.455+soft),mullion);
    float light=sun.x*sun.y*smoothstep(1.049,1.58,glass.x)*(1.-smoothstep(6.92,7.39,glass.x))*(1.-smoothstep(2.27,2.87,glass.y));
    lit+=light*vec3(.47,.58,.72)*max(0.,dot(n,normalize(vec3(-1.,.65,-.41))));
    lit+=vec3(.128,.151,.164)*gauss((P.xz-vec2(-3.75,3.45))*.92);
    lit+=vec3(.104,.102,.097)*gauss((P.xy-vec2(-1.81,1.87))*2.05);
    lit+=vec3(.18,.122,.045)*gauss((P.xz+vec2(6.82,-7.55))*.75);
    col=col*grain*lit*oc;
    // The reference colours are baked in world space. Only surfaces facing the
    // survey camera receive them. Hidden faces use the same material palette.
    float map=K.y;
    float viewChange=length(cameraPosition-source);
    float alignment=(1.-smoothstep(.015,.88,viewChange));
    float mask=visible;
    if(map<.5)mask=0.;
    if(map>1.5&&map<2.5){
      closeUp=plate;
      if(mat<.5){
        mask*=1.-smoothstep(.62,.74,point.x);
        mask*=smoothstep(.018,.052,abs(point.x-.208));
        mask*=smoothstep(.35,.44,point.y);
      }else if(mat<1.5){
        mask*=1.-smoothstep(.23,.32,point.y);
        mask*=smoothstep(.025,.071,abs(point.x-.207));
        mask*=1.-smoothstep(.62,.72,point.x);
      }
    }
    if(map>2.5)mask*=.58;
    float blend=mask*mix(map>1.5&&map<2.5?.21:.025,.73,alignment);
    vec3 ink=closeUp*vec3(.96,.994,1.055);
    ink+=vec3(.12,.05,.075)*hot*intensity;
    col=mix(col,ink,blend);
    // At the entrance restore fine carvings and original wear without pinning
    // the material to the moving camera.
    float survey=visible*(1.-smoothstep(.005,.58,viewChange))*.955;
    float core=gauss((r-vec2(.789,.616))*vec2(22.,6.2));
    survey*=1.-smoothstep(.12,.62,core)*smoothstep(.18,.42,P.y);
    vec3 original=texture2D(reference,point).rgb;
    original*=vec3(1.,1.025,1.045);
    col=mix(col,original,survey);
    vec3 refl=reflect(-v,n);
    float glint=pow(max(dot(refl,l),0.),26.);
    float cool=pow(max(dot(refl,sky),0.),22.);
    float indirect=(.12+.88*ao)*(1.-.94*survey);
    col+=metal*indirect*(vec3(.432,.54,.66)*cool+vec3(.79,.37,.24)*glint*intensity/(1.+.52*dist*dist));
    col+=metal*indirect*(vec3(.135,.167,.24)*smoothstep(.53,.87,dot(refl,window)));
    col+=metal*indirect*vec3(.086,.137,.173)*pow(1.-sat(dot(n,v)),3.);
    col+=vec3(.083,.03,.011)*(intensity-.76)*hot*2.;
    col=mix(col,C*grain,glow*(1.-survey*.84));
    float d=length(P-cameraPosition);
    col=mix(col,vec3(.139,.163,.19),smoothstep(2.,12.,d)*.111);
    gl_FragColor=vec4(col,1.);
  }`})

// Static mesh batches. Round the edges of the boards and stones before baking.
let P=[],N=[],C=[],K=[],idx=[]
const obstacles=[]
const aabb=(x,z,w,d)=>obstacles.push([x-w/2,z-d/2,x+w/2,z+d/2])
const mat4=new T.Matrix4(), m3=new T.Matrix3(),rot=new T.Quaternion(),up=new V(0,1,0),one=new V(1,1,1),vert=new V(),norm=new V()
function batch(){
  if(!idx.length)return
  const mesh=new T.BufferGeometry()
  for(const [a,b] of [['position',P],['normal',N],['color',C],['finish',K]])mesh.setAttribute(a,new T.Float32BufferAttribute(b,3))
  mesh.setIndex(idx);scene.add(new T.Mesh(mesh,finish))
  P=[];N=[];C=[];K=[];idx=[]
}
function add(g,x,y,z,col,style=2,map=0,angles=null,axis=0){
  if(P.length>185000)batch()
  let start=P.length/3
  if(angles?.isQuaternion)rot.copy(angles)
  else rot.setFromEuler(new T.Euler(...(angles||[0,0,0]),'YXZ'))
  mat4.compose(new V(x,y,z),rot,one);m3.setFromMatrix4(mat4)
  const {position:p,normal:n}=g.attributes
  for(let j=0;j<p.count;j++){
    vert.fromBufferAttribute(p,j).applyMatrix4(mat4)
    norm.fromBufferAttribute(n,j).applyMatrix3(m3)
    P.push(vert.x,vert.y,vert.z);N.push(norm.x,norm.y,norm.z)
    C.push((col>>16)/255,(col>>8&255)/255,(col&255)/255);K.push(style,map,axis)
  }
  if(g.index){for(const j of g.index.array)idx.push(j+start)}else for(let j=0;j<p.count;j++)idx.push(j+start)
  g.dispose()
}
function box(x,y,z,w,h,d,c=0x503525,t=2,map=0,r=0,angles=null){
  let b=Math.min(r,w*.39,h*.39,d*.39),g=new T.BoxGeometry(w,h,d,b?3:1,b?3:1,b?3:1)
  if(b){
    const v=g.attributes.position
    const ax=q=>Math.sign(q)
    for(let i=0;i<v.count;i++){
      const X=v.getX(i),Y=v.getY(i),Z=v.getZ(i)
      const a=Math.abs(X)>w*.34,u=Math.abs(Y)>h*.34,l=Math.abs(Z)>d*.34
      const k=b/Math.sqrt(+a+u+l)
      v.setXYZ(i,ax(X)*(w*.5-b+(a?k:0)),ax(Y)*(h*.5-b+(u?k:0)),ax(Z)*(d*.5-b+(l?k:0)))
    }
    g.computeVertexNormals()
  }
  add(g,x,y,z,c,t,map,angles,h>=Math.max(w,d)?0:1)
}
function cyl(x,y,z,top,bot,height,c=0x513422,t=2,map=0,a=null,sides=20){
  add(new T.CylinderGeometry(top,bot,height,sides),x,y,z,c,t,map,a)
}
function bar(A,B,r,c,t=3,map=0,r2=r,sides=9){
  const a=new V(...A),b=new V(...B),d=b.clone().sub(a),h=d.length()
  const m=a.lerp(b,.5),q=new T.Quaternion().setFromUnitVectors(up,d.normalize())
  cyl(m.x,m.y,m.z,r2,r,h,c,t,map,q,sides)
}
function rock(x,y,z,w,h,d,c=0x575251,t=4,map=0){
  const g=new T.IcosahedronGeometry(1,0)
  g.scale(w,h,d)
  add(g,x,y,z,c,t,map,[roll(.8),roll(pi),roll(.45)])
}
function loop(x,y,z,rx,ry,th,c,angle=0,count=26,style=7){
  let prev
  for(let i=0;i<=count;i++){
    const a=tau*i/count,xx=Math.sin(a)*rx*(.9-.16*Math.cos(a))
    const p=[x+xx*Math.cos(angle),y+ry*Math.cos(a),z+xx*Math.sin(angle)]
    if(prev)bar(prev,p,th,c,style,0,th,6)
    prev=p
  }
}
const stone=0x645e56, soil=0x594b40, ebony=0x30231e, wood=0x503529, oak=0x72503b,black=0x211c1a,iron=0x454342, rope=0xae8150,brass=0xb4844e
const pick=a=>a[Math.floor(rnd()*a.length)]
const tint=()=>pick([0x402b20,0x453125,0x543b2b,0x4a3628,0x39251d])
function post(x,z,h=3.18,w=.145,map=0){
  box(x,h*.5,z,w,h,w,tint(),2,map,.014)
  box(x,.072,z,w+.087,.144,w+.087,stone,4,0,.022)
  box(x,h-.22,z,w+.018,.078,w+.018,black,3,0,.005)
  shade(x,z,.45,.45);aabb(x,z,w,w)
}
function vat(x,z,r,h,map=0){
  const seg=22
  cyl(x,h*.505,z,r*.95,r*.87,h*.99,ebony,2,map)
  for(let j=0;j<seg;j++){
    const a=tau*j/seg
    box(x+r*Math.sin(a),h*.5,z+r*Math.cos(a),r*.279,h+roll(.009),r*.104,pick([oak,wood,0x745039,0x94663e]),2,map,.003,[0,a,0])
  }
  for(const f of [.08,.18,.81,.91])cyl(x,h*f,z,r*1.085,r*1.085,h*.043,iron,3,map,null,seg*2)
  cyl(x,h+.008,z,r*.99,r*.99,.022,oak,2,map)
  shade(x,z,r*1.85,r*1.78);aabb(x,z,r*2,r*2)
}
function jar(x,y,z,s,c){
  const profile=[[0,0],[.56,0],[.7,.12],[.82,.76],[.79,1.02],[.63,1.19],[.37,1.36],[.35,1.6],[.412,1.62],[.41,1.71],[.31,1.71],[.27,1.38],[0,1.17]]
  add(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*s,b*s)),16),x,y,z,c,4)
}
function lamp(x,y,z,s){
  cyl(x,y+s*.66,z,s*.395,s*.42,s*1.1,0xffb04c,5)
  for(let i=0;i<10;i++){
    const a=i*tau/10, xx=x+Math.cos(a)*s*.421,zz=z+Math.sin(a)*s*.421
    bar([xx,y+.1*s,zz],[xx,y+1.28*s,zz],.005,ebony,2)
  }
  for(const i of [.06,.2,1.19,1.31])cyl(x,y+i*s,z,s*.452,s*.452,s*.08,ebony)
}
// A pitched roof, cross bracing and four enclosing walls.
box(-4.12,-.065,4.32,8.31,.13,8.73,0x696359,1,2)
box(-4.13,1.66,-.09,8.5,3.32,.18,0x705b46,0,2)
box(.08,1.66,4.33,.16,3.32,8.73,0x6c5545,0,2)
box(-8.33,1.66,4.33,.16,3.32,8.73,soil,0)
box(-4.13,1.66,8.75,8.5,3.32,.2,0x675442,0)
for(const z of [.052,8.59]){
  const endwall=new T.BufferGeometry()
  endwall.setAttribute('position',new T.Float32BufferAttribute([-4.24,0,0,4.24,0,0,0,1.44,0],3))
  endwall.computeVertexNormals();add(endwall,-4.12,3.18,z,soil,0)
  for(const dx of [-1.55,0,1.55])box(-4.12+dx,3.6,z+(z<1?.065:-.065),.095,dx===0?1.52:.848,.086,ebony)
  box(-4.12,3.75,z+(z<1?.055:-.055),4.81,.099,.088,ebony)
  for(let i=0;i<6;i++)post(-.07-i*1.62,z,3.35,.12)
  for(const y of [.227,2.72,3.21])box(-4.13,y,z,8.3,.157,.152,ebony,2,0,.008)
  for(let i=0;i<32;i++)rock(-.13-i*.258,.079,z,.18,.136,.123,stone)
}
for(const x of [-.055,-8.19]){
  for(const z of [1.28,2.39,4.47,5.99,7.6])post(x,z,3.29,.119)
  for(const y of [.209,2.96,3.22])box(x,y,4.3,.17,.148,8.6,ebony,2,0,.007)
  for(let i=0;i<34;i++)rock(x,.077,.133+i*.254,.147,.124,.167,stone)
}
for(let i=0;i<2;i++){
  const s=i===0?1:-1
  box(-4.12+s*2.13,3.89,4.32,4.68,.128,8.8,0x281d17,2,0,.002,[0,0,-s*.325])
  for(let j=0;j<11;j++)box(-4.12+s*2.13,3.75,.18+j*.825,4.68,.18,.166,tint(),2,0,.01,[0,0,-s*.325])
}
for(const z of [1.29,4.47,7.6]){
  box(-4.12,3.024,z,8.28,.219,.199,ebony,2,0,.013)
  box(-4.12,3.69,z,.168,1.36,.173,ebony,2)
}
for(const x of [-3.373,-6.65]){
  box(x,2.92,4.32,.165,.198,8.61,ebony,2,0,.009)
  for(const z of [1.29,7.6])post(x,z,3.07,.207,x>-4&&z<2?1:0)
}
for(let i=0;i<5;i++)loop(-3.329+roll(.055),1.72+roll(.26),1.429+roll(.04),.128,.317+roll(.187),.012,rope,.02)
bar([-6,2.27,1.37],[-2.83,2.27,1.37],.03,oak,2)
for(const x of [-4.42,-3.84,-3.61,-3.16,-2.98]){
  loop(x,2.205,1.4,.048,.072,.008,iron,0,16,3)
  for(const s of [-1,1])bar([x,2.16,1.4],[x+s*.077,1.74+roll(.17),1.42],.012,iron)
}
bar([-2.19,2.39,1.18],[-.075,2.39,1.18],.028,oak,2)
for(const x of [-1.94,-1.29,-.27])bar([x,2.37,1.18],[x,2.98,1.27],.008,rope,7)
bar([-1.29,2.39,1.18],[-1.29,.95,1.18],.012,rope,7)
loop(-1.29,1.63,1.2,.085,.154,.01,rope)

// Shelf and the alcove on the far wall.
box(-1.823,1.785,.176,1.32,.063,.35,wood,2,1,.01)
for(const x of [-2.32,-1.32])bar([x,1.47,.035],[x,1.76,.299],.031,ebony,2)
box(-1.84,2.006,.143,.426,.39,.217,ebony,2,1,.008)
for(let i=0;i<4;i++)box(-1.84,2.19+.026*i,.162,.55-.04*i,.033,.32-.02*i,tint(),2,1,.004)
for(const x of [-2,-1.68])bar([x,1.824,.259],[x,2.19,.259],.017,oak,2)
for(let j=-3;j<=3;j++)box(-1.84+.039*j,1.991,.257,.016,.289,.016,wood,2,0,.004)
for(const y of [1.846,2.031,2.144])box(-1.84,y,.272,.358,.024,.023,oak,2,0,.005)
for(const x of [-1.862,-1.818])bar([x,1.963,.267],[x,1.963,.29],.009,brass)
for(const x of [-2.31,-1.363]){
  jar(x,1.819,.178,.115,0x415650)
  for(let j=0;j<16;j++){
    const a=j*2.4,reach=.074+.041*Math.cos(a*4.)
    const leaf=new T.SphereGeometry(.012,5,5)
    leaf.scale(1.84,6.6,.36)
    add(leaf,x+Math.sin(a)*reach,2.106+j*.008,.17+Math.cos(a)*reach,[0x324839,0x253520,0x33452a][j%3],4,0,[1.066-j*.039,a,.43])
  }
  for(let i=0;i<15;i++)bar([x,2.01,.17],[x+roll(.185),2.11+rnd()*.17,.18+roll(.17)],.012,0x293e2c,4,0,.001)
}
for(const x of [-2.185,-1.98,-1.71,-1.52])jar(x,1.818,.29,.057,0xb3a586)
for(let i=0;i<9;i++)box(-1.07+roll(.46),.422,.33+roll(.29),.066,.88+roll(.32),.051,tint(),2,0,.006,[.29,0,roll(.43)])
box(-.412,.4,.71,.65,.116,.56,wood,2,0,.014)
for(const x of [-.66,-.171])for(const z of [.51,.914])box(x,.207,z,.061,.414,.062,ebony)
bar([-.186,2.231,.24],[-.186,2.231,2.813],.022,oak,2)
for(const z of [1.21,1.81,2.27])bar([-.201,2.224,z],[-.212,1.922,z],.008,rope,7)
for(const [z,c] of [[1.21,0x242418],[2.27,0xa8743d]]){
  for(let i=0;i<104;i++){
    const a=rnd()*tau,rad=Math.sqrt(rnd())
    bar([-.21+Math.sin(a)*.019,2.064,z+Math.cos(a)*.019],[-.237+Math.sin(a)*rad*.114,1.203+roll(.09),z+Math.cos(a)*rad*.178],.004,c,7,0,.012,5)
  }
  for(const y of [1.846,1.795])cyl(-.216,y,z,.076,.081,.025,rope,7)
}
const bucketZ=1.763
cyl(-.249,1.769,bucketZ,.118,.146,.42,0xa16c39,2,1)
for(let j=0;j<19;j++){
  const t=j*tau/19
  bar([-.249+.143*Math.cos(t),1.56,bucketZ+.143*Math.sin(t)],[-.249+.118*Math.cos(t),1.98,bucketZ+.118*Math.sin(t)],.004,0x55311b,2)
}
for(const y of [1.582,1.778,1.953])cyl(-.249,y,bucketZ,.152-.062*(y-1.56),.152-.062*(y-1.56),.018,ebony)
loop(-.249,1.974,bucketZ,.128,.119,.008,rope,pi*.5)
box(-.712,.49,2.035,.751,.582,1.47,0x734330,2,1,.026)
for(let j=0;j<5;j++)box(-.744+j*.013,.193+.126*j,2.04,.775,.113,1.43,tint(),2,1,.009)
box(-.726,.757,2.223,.79,.074,1.303,0x754c37,2,1,.01,[.251,0,0])
for(const z of [1.45,2.527]){
  box(-.757,.116,z,1.16,.13,.15,oak,2,1,.012)
  box(-1.16,.536,z,.1,.903,.087,wood,2,1,.009,[.08,0,0])
  for(const y of [.275,.715])bar([-1.193,y,z],[-1.225,y,z],.023,iron)
}
shade(-.77,2.065,.938,1.36);aabb(-.754,2,1.032,1.53);aabb(-.42,.73,.654,.566);aabb(-1.07,.314,.573,.37);aabb(-1.29,1.18,.03,.03)
// Low, recessed hearth and masonry. An open flue hangs from the rafters.
for(const z of [3.164,4.242]){
  for(let j=0;j<3;j++)for(let i=0;i<3;i++){
    box(-.175-i*.342,.081+j*.162,z+roll(.013),.338,.163,.206,
      pick([0x645552,0x554d47,0x594a45,0x72685f]),4,3,.027,[roll(.02),roll(.032),roll(.031)])
  }
  shade(-.52,z,.91,.24)
}
for(let i=0;i<5;i++)for(let j=0;j<3;j++)box(-.12,.077+i*.15,3.32+j*.379,.174,.148,.369,0x2a201f,4,0,.018)
box(-.566,.038,3.699,.988,.071,.975,black,4)
aabb(-.582,3.697,1.422,1.508);shade(-.62,3.71,1.29,1.065)
for(let i=0;i<191;i++){
  const x=-.638+roll(.764),z=3.706+roll(.847)
  rock(x,.117+roll(.041),z,.04+rnd()*.046,.048,.056,pick([0xe23720,0xff5431,0xca2117,0x48191a,0x2f211f,0x2d222a]),8)
}
for(let i=0;i<82;i++){
  let r=.023+rnd()*.058
  rock(-1.039+roll(.32),.027,3.718+roll(1.21),r,r*.79,r*.86,pick([0x342d2f,0x5d5551,0x30292c]),4)
}
for(let i=0;i<11;i++){
  const a=tau*i/11,s=Math.sin(a),c=Math.cos(a)
  bar([-.601+s*.352,.157,3.703+c*.347],[-.54+roll(.27),.264+rnd()*.172,3.72+roll(.28)],.047,0x302427,10,0,.072,9)
}
const hood=new T.CylinderGeometry(.37,.957,.702,4,1,false,pi*.25)
hood.scale(.8,1,1.123)
add(hood,-.596,2.212,3.716,0x554e42,0,1)
box(-.596,1.818,3.716,1.126,.13,1.577,0x16151a,3,1,.012)
box(-.59,2.863,3.716,.517,1.186,.585,0x5a5148,0,1,.021)
for(const h of [1.753,1.873])box(-.596,h,3.716,1.14,.018,1.6,0x1c1817,3,0,.004)
for(let j=0;j<13;j++)bar([-1.163,1.819,3+.117*j],[-1.174,1.819,3+.117*j],.01,iron,3)
box(-.304,.158,4.875,.475,.305,.4,0x363235,3,0,.012)
box(-.304,.312,4.875,.431,.013,.366,0x0d0c0c,3)
for(let j=0;j<9;j++)bar([-.306+roll(.29),.21,4.85+roll(.21)],[-.18+roll(.22),1.1+roll(.551),4.91+roll(.238)],.013,iron)
shade(-.334,4.84,.54,.474);aabb(-.307,4.857,.5,.44)
// Workbench and heavy turned stump in the near left foreground.
const ax=-3.743,az=3.396
cyl(ax,.247,az,.482,.511,.5,0x654839,2,3,null,42)
cyl(ax,.5,az,.474,.476,.014,0x84664c,9,1,null,42)
aabb(ax,az,.86,.86);shade(ax,az,.87,.844,.96)
for(let i=0;i<76;i++){
  const a=tau*i/76,s=Math.sin(a),c=Math.cos(a)
  bar([ax+.496*s,.015,az+.496*c],[ax+.466*s,.484+roll(.021),az+.466*c],.024+rnd()*.013,tint(),2,3,.02+rnd()*.016,6)
}
for(const [y,w,h,d] of [[.539,.426,.075,.341],[.595,.33,.049,.269],[.819,.355,.082,.287],[.88,.444,.066,.272]])box(ax,y,az,w,h,d,0x504945,3,1,.012)
{
  const g=new T.BoxGeometry(1,.213,1,1,24,1),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const h=p.getY(i)/.213
    const curve=1.-Math.sqrt(Math.max(0.,1.-h*h*3.993))
    p.setXYZ(i,p.getX(i)*(.194+.16*curve),p.getY(i),p.getZ(i)*(.157+.119*curve))
  }
  g.computeVertexNormals()
  add(g,ax,.693,az,0x58514e,3,1)
}
bar([ax+.145,.829,az],[ax+.463,.867,az],.082,0x6d6865,3,1,.009,18)
box(ax-.255,.863,az,.135,.073,.181,0x615b55,3,1,.008)
// A decorative silver inlay on top, following the highlight in the reference.
for(let i=0;i<20;i++){
  const u=i/19
  box(ax-.404+u*.825,.932+.04*((u-.42)**2),az-.028+u*.036,.047,.048,.035,0x73909b,3,1,.003,[0,0,.112*(u-.42)])
}
function benchProps(x,y,z,ang){
  let s=Math.sin(ang),c=Math.cos(ang)
  bar([x,y,z],[x+s*.45,y,z+c*.45],.018,oak,2)
  box(x,y+.017,z,.189,.071,.066,iron,3,1,.009,[0,ang,0])
}
benchProps(-3.49,.538,3.732,.46)
for(let i=0;i<2;i++)bar([-4.006,.522,3.449+i*.061],[-3.818,.526,3.791],.012,iron)
cyl(-4.666,.283,3.308,.34,.358,.57,wood,2,1)
shade(-4.666,3.308,.61,.64);aabb(-4.66,3.31,.57,.57)
benchProps(-4.593,.603,3.399,-1.9)
const tubX=-4.664,tubZ=2.237
box(tubX,.371,tubZ,1.81,.667,.668,0x41342a,3,1,.016)
box(tubX,.711,tubZ,1.77,.016,.64,0x10181c,6,0,.003)
for(const v of [-1,1]){
  box(tubX,.728,tubZ+.334*v,1.89,.085,.048,0x695544,3,1,.008)
  box(tubX+.921*v,.728,tubZ,.054,.085,.71,0x635143,3,1,.009)
}
shade(tubX,tubZ,1.54,.69);aabb(tubX,tubZ,1.842,.723)
vat(-4.196,1.014,.299,.724,1)
for(let i=0;i<7;i++)box(-4.236,.769+i*.021,1.043,.964,.015,.063,tint(),2,1,.002,[0,roll(.348),0])
// The reverse angle: lattice doors, light leaking through slats, stored timber.
for(let j=0;j<3;j++){
  const z=2.04+j*2.096
  box(-8.118,1.58,z,.04,2.212,1.884,0x8096ad,5)
  for(let i=0;i<=12;i++)box(-8.069,1.58,z-.951+.1585*i,.065,2.3,i%6===0?.068:.022,ebony)
  for(let i=0;i<=7;i++)box(-8.066,.472+.316*i,z,.063,.036,1.925,ebony)
}
for(let i=0;i<40;i++)box(-6.85+i*.116,1.343,8.475,.111,2.687,.119,tint(),2,0,.004)
for(const x of [-6.9,-4.56,-2.23])box(x,1.393,8.388,.12,2.785,.113,black,2,0,.007)
for(const y of [.2,1.233,2.56])box(-4.568,y,8.357,4.79,.112,.095,ebony,2,0,.008)
for(const x of [-4.703,-4.42])loop(x,1.2,8.274,.054,.082,.009,brass,0,23,3)
for(const [x,z] of [[-7.46,1.417],[-7.48,3.312],[-1.407,7.624]]){
  for(let i=0;i<5;i++){
    const y=.19+i*.411
    box(x,y,z,.587,.084,1.475,tint(),2,0,.006)
    for(let j=0;j<5;j++){
      if(rnd()>.35)jar(x+roll(.25),y+.042,z-.55+.28*j,.068+rnd()*.083,pick([0x657273,0x856442,0x503d2e,0x82614b]))
    }
  }
  for(const u of [-1,1])for(const v of [-1,1])box(x+u*.27,.93,z+v*.72,.052,1.876,.06,ebony)
  aabb(x,z,.64,1.51);shade(x,z,.831,1.33)
}
for(const p of [[-7.43,7.51,.415,.96],[-6.57,7.82,.329,.793],[-7.05,6.878,.311,.76],[-.587,6.681,.428,.871],[-.655,7.801,.391,.693],[-5.533,.598,.306,.64]])vat(...p)
lamp(-7.43,.99,7.51,.33);lamp(-1.49,1.877,7.675,.255)
for(let i=0;i<48;i++){
  const x=-.21-.142*(i%6),y=.092+Math.floor(i/6)*.14
  bar([x,y,5.565],[x,y,6.086+roll(.095)],.078,tint(),2,0,.071,10)
}
shade(-.554,5.81,.817,.55);aabb(-.55,5.828,.951,.604)
for(let j=0;j<360;j++){
  const x=-8*rnd(),z=8.54*rnd()
  if(x< -1.38&&z<6.48&&rnd()>.31)continue
  rock(x,.003,z,.012+rnd()*.017,.001+rnd()*.012,.013+rnd()*.02,pick([stone,soil,0x433930]),4)
}
batch()
ao.needsUpdate=true

// Bake two scales of contact shading once. This also works on WebGL 1.
function bakeVolume(){
  const W=192,D=100,H=W*W,count=H*D
  let grid=new Uint8Array(count),tmp=new Uint8Array(count)
  for(const object of scene.children){
    const g=object.geometry,ix=g.index.array,p=g.getAttribute('position').array
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3
      const X=(p[a]+8.45)*21,Y=(p[a+1]+.09)*21,Z=(p[a+2]+.17)*21
      const bx=(p[b]-p[a])*21,by=(p[b+1]-p[a+1])*21,bz=(p[b+2]-p[a+2])*21
      const cx=(p[c]-p[a])*21,cy=(p[c+1]-p[a+1])*21,cz=(p[c+2]-p[a+2])*21
      const n=Math.max(1,Math.ceil(1.36*Math.max(Math.abs(bx),Math.abs(by),Math.abs(bz),Math.abs(cx),Math.abs(cy),Math.abs(cz))))
      for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
        const x=(X+(bx*j+cx*k)/n)|0,y=(Y+(by*j+cy*k)/n+.5)|0,z=(Z+(bz*j+cz*k)/n)|0
        if(x>=0&&x<W&&z>=0&&z<W&&y>=0&&y<D)grid[x+W*z+H*y]=255
      }
    }
  }
  function blur(radius){
    for(const [stride,size] of [[1,W],[W,W],[H,D]]){
      const row=stride*size
      for(let start=0;start<count;start+=row)for(let j=start;j<start+stride;j++){
        let sum=0
        for(let m=0;m<radius;m++)sum+=grid[j+stride*m]
        for(let i=0,k=j;i<size;i++,k+=stride){
          if(i+radius<size)sum+=grid[k+stride*radius]
          if(i>radius)sum-=grid[k-stride*(radius+1)]
          tmp[k]=(sum+radius)/(2*radius+1)
        }
      }
      const swap=tmp;tmp=grid;grid=swap
    }
  }
  const data=new Uint8Array(count*4)
  for(const [r,channel] of [[1,0],[4,3]]){
    blur(r);blur(r)
    for(let i=0;i<D;i++)for(let z=0;z<W;z++){
      const a=i*H+z*W,b=(i%10)*W+((i/10|0)*W+z)*W*10
      for(let j=0;j<W;j++)data[(b+j)*4+channel]=grid[a+j]
    }
  }
  const tex=new T.DataTexture(data,W*10,W*10)
  tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
  return tex
}
U.volume={value:bakeVolume()}

// A bounded density field integrated along the eye ray. No flame sprites.
const fireVolume=new T.Mesh(new T.BoxGeometry(1.68,2.08,1.74),new T.ShaderMaterial({
  transparent:true,depthTest:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,
  uniforms:U,
  vertexShader:`varying vec3 Q;void main(){vec4 p=modelMatrix*vec4(position,1.);Q=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:field+`
  varying vec3 Q;
  void main(){
    vec3 base=fire+vec3(-.065,.034,0.);
    vec3 d=normalize(Q-cameraPosition);
    vec3 r=Q-base;
    vec3 lo=vec3(-.695,-.147,-.69),hi=vec3(.69,1.517,.69);
    vec3 t0=(lo-r)/d,t1=(hi-r)/d;
    vec3 first=min(t0,t1),last=max(t0,t1);
    float a=max(0.,max(first.x,max(first.y,first.z)));
    float b=min(last.x,min(last.y,last.z));
    if(b<=a)discard;
    const int steps=${coarse?21:34};
    // Skip the empty space either side of the column.
    float hd=max(.001,dot(d.xz,d.xz));
    float center=-dot(r.xz,d.xz)/hd,span=.40/sqrt(hd);
    if(length(r.xz+center*d.xz)>.465)discard;
    a=max(a,center-span);b=min(b,center+span);
    if(b<=a)discard;
    float stepSize=(b-a)/float(steps);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 result=vec3(0.);
    for(int j=0;j<steps;j++){
      vec3 p=r+d*(a+(float(j)+jitter)*stepSize);
      float y=max(.0,p.y);
      float h=y/(1.+gust*.39);
      vec2 fuv=vec2(p.z-.73*p.x,(p.y-time*(.72+gust*.13))*.57)*.334;
      vec3 n=texture2D(tex,fuv+.08*p.x,-3.5).rgb;
      vec3 m=texture2D(tex,vec2(p.x+.73*p.z,(p.y-time*.92)*.62)*.28+n.r*.058,-3.5).rgb;
      vec2 st=p.xz+vec2(.057*sin(12.*y-4.*time),.048*cos(6.*time-11.*y))*y;
      st+=vec2(m.g-.5,n.r-.5)*(.17+y*.35);
      float turb=(m.r+n.g+m.g+n.r)*.25;
      float wave=(m.g+n.g-1.)*.126+(m.b+n.b-1.)*.074;
      float rad=length(st*vec2(1.12,1.1));
      float core=.146+.16*(turb-.5)-h*.108-rad+wave;
      vec2 side=vec2(st.x,abs(st.y)-.197+.041*sin(y*11.+p.z*8.-time*5.));
      float edge=.091-h*.146-length(side)+wave*.83;
      float hot=max(core,edge);
      float k=smoothstep(-.012,.038,hot)*smoothstep(-.112,.103,p.y)*(1.-smoothstep(.67,1.19,h));
      vec3 lit=mix(vec3(.98,.188,.107),vec3(.32,.419,1.08),smoothstep(.0,.16,h));
      lit=mix(lit,vec3(.94,.91,1.065),smoothstep(.012,.129,hot)*.84);
      float haze=gauss(st*3.36)*smoothstep(.36,.754,h)*smoothstep(.32,.72,turb)*(1.-smoothstep(.98,1.38,y));
      float coal=gauss(p.xz*2.7)*exp(-abs(p.y+.092)*16.);
      result+=stepSize*(5.73*k*lit+coal*vec3(.69,.086,.009)+vec3(.095,.106,.137)*haze);
    }
    vec3 mapped=1.-exp(-result*(1.06+.21*intensity));
    gl_FragColor=vec4(mapped,1.);
  }`
}))
fireVolume.position.copy(hearth).add(new V(-.065,.701,0));fireVolume.renderOrder=1
scene.add(fireVolume)
function flecks(count,kind){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3),3))
  g.setAttribute('key',new T.Float32BufferAttribute(Float32Array.from({length:count*4},rnd),4))
  let m=new T.ShaderMaterial({
    uniforms:U,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:field+`
      attribute vec4 key; varying vec4 vColor; varying vec2 drift;
      void main(){
        vec3 p=fire;
        float size=1.;
        ${kind===0?`
        p=vec3(-.4,0.,.2)+key.xyz*vec3(-7.,3.34,8.);
        p+=vec3(.127*sin(key.z*26.+time*.26),.21*sin(key.w*51.+time*.36),.24*cos(key.x*41.+time*.22));
        vColor=vec4(.81,.83,.91,.054+.266*pow(.5+.5*cos(time+key.x*27.),3.));
        drift=vec2(0.);size=1.34+key.w*2.18;
        `:`
        float life=.68+key.z*1.24;
        float t=${kind===1?'mod(time+8.*key.w,life)':'max(0.,age-key.w*.23)'};
        float u=sat(t/life);
        p+=vec3((key.x-.54)*.43,.061,(key.y-.5)*.57);
        p+=vec3(.083*sin(t*5.+key.w*36.)*u,.97*t,.067*cos(t*6.+key.x*54.)*u);
        ${kind===2?'p+=vec3(-key.y*t*.94,t*(1.25+key.w*.82)-1.52*t*t,(key.x-.5)*t*1.4);':''}
        float a=smoothstep(.0,.066,u)*(1.-smoothstep(.53,.99,u))*(1.-smoothstep(1.22,1.62,p.y));
        drift=normalize(vec2(key.x-.57,-1.));
        vColor=vec4(mix(vec3(1.,.46,.08),vec3(.76,.81,1.),step(.28,key.y)),a*(.62+.38*sin(17.*time+48.*key.z)));
        size=3.21+key.x*4.8;
        `}
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(size*4.1/max(.27,-mv.z),1.,14.);
      }`,
    fragmentShader:`varying vec4 vColor;varying vec2 drift;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float a=dot(p,vec2(-drift.y,drift.x));
      gl_FragColor=vec4(vColor.rgb,(exp(-dot(p,p)*15.-a*a*78.)+.18*exp(-dot(p,p)*9.))*vColor.a);
    }`
  })
  const points=new T.Points(g,m);points.frustumCulled=false;points.renderOrder=2;scene.add(points);return points
}
flecks(coarse?344:725,0);flecks(coarse?157:291,1)
const burst=flecks(146,2)
const glow=new T.Mesh(new T.PlaneGeometry(2.52,2.57),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:U,
  vertexShader:`varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:field+`varying vec2 u;void main(){
    vec3 c=vec3(.067,.072,.157)*gauss(u*vec2(4.75,3.14))+
      vec3(.106,.018,.024)*gauss((u+vec2(.0,.125))*4.89);
    gl_FragColor=vec4(c,.78*intensity);
  }`
}))
glow.renderOrder=3;scene.add(glow)

const here=origin.clone(),moveKeys=new Set(),stick={x:0,y:0}
const body=document.body,reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
let yaw=refYaw,tilt=0,lens=1,clock=0,lastGust=-12,walk=0,bob=0,grip=null,path=[],aim=null,compare=false,view=0,scale=1
const viewpoints=[
  [origin.x,origin.z,0,0,0],
  [-3.18,4.991,-3.78,.717,3.359],
  [-2.603,4.407,-.538,.575,3.706],
  [-2.165,2.662,-1.805,1.853,.202]
]
function resize(){
  const w=innerWidth,h=innerHeight,a=w/h
  renderer.setPixelRatio(Math.min(devicePixelRatio,coarse?1.45:1.65,Math.sqrt((coarse?690000:1890000)/(w*h)))*scale)
  renderer.setSize(w,h,false)
  camera.aspect=a
  const vf=Math.min(77,2*Math.atan(Math.max(540,960/a)/1370)*180/pi)
  camera.fov=vf;camera.updateProjectionMatrix()
  if(view===0){if(aim)aim.yaw=refYaw-(a<.9?.146:0);else yaw=refYaw-(a<.9?.146:0)}
}
resize();addEventListener('resize',resize)
function mark(i){
  view=i
  document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.view===i)))
}
function can(x,z){
  if(x< -7.76||x>-.36||z<.415||z>8.03)return false
  for(const [l,t,r,b] of obstacles)if(x>l-.185&&x<r+.185&&z>t-.185&&z<b+.185)return false
  return true
}
function clearPath(a,b){
  const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.058)
  for(let i=1;i<=n;i++)if(!can(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false
  return true
}
// Find a collision-free walking route even when a pillar blocks direct sight.
function route(x,z){
  const end={x,z}
  if(can(x,z)&&clearPath(here,end))return [end]
  const todo=[{x:here.x,z:here.z,i:0,j:0}],seen=new Set([0]);let best=todo[0],dist=Infinity
  for(let k=0;k<todo.length;k++){
    const a=todo[k],err=Math.hypot(x-a.x,z-a.z)
    if(err<dist){dist=err;best=a}
    if(err<.16&&can(x,z)&&clearPath(a,end)){best={x,z,prev:a};break}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
      const i=a.i+dx,j=a.j+dz,key=i*1000+j
      if(seen.has(key))continue
      const p={x:here.x+i*.125,z:here.z+j*.125,i,j,prev:a}
      if(!can(p.x,p.z)||!clearPath(a,p))continue
      seen.add(key);todo.push(p)
    }
  }
  const track=[]
  for(let p=best;p;p=p.prev)track.unshift(p)
  const result=[]
  for(let i=0;i<track.length-1;){
    let j=track.length-1
    while(j>i+1&&!clearPath(track[i],track[j]))j--
    result.push(track[j]);i=j
  }
  return result
}
const turnDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
function stop(){if(view!==-1)mark(-1);path=[];aim=null}
let noteTimer
function note(msg,duration=2200){
  clearTimeout(noteTimer);$('note').textContent=msg;$('note').classList.remove('gone')
  noteTimer=setTimeout(()=>$('note').classList.add('gone'),duration)
}
function go(i){
  if(compare)toggleReference()
  const [x,z,u,v,w]=viewpoints[i]
  path=route(x,z);mark(i)
  const h=i===1?1.30:i===2?1.21:1.48
  const horizontal=Math.hypot(u-x,w-z)
  aim={yaw:i===0?refYaw-(camera.aspect<.9?.146:0):Math.atan2(x-u,z-w),pitch:i===0?0:Math.atan2(v-h,horizontal),h,lens:i===0?1:i===2?1.035:1.105}
  if(reduce){here.set(x,h,z);yaw=aim.yaw;tilt=aim.pitch;lens=aim.lens;path=[];aim=null}
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>go(+b.dataset.view))
function toggleReference(){
  compare=!compare;body.classList.toggle('ref',compare)
  $('compare').textContent=compare?'3Dに戻る':'見本'
  $('compare').title=compare?'3Dに戻る':'元画像を表示'
  $('compare').setAttribute('aria-pressed',String(compare))
  if(compare)note(camera.aspect<.9?'見本画像　·　横向きで大きく表示':'見本画像　／　元の構図',3400)
  else $('note').classList.add('gone')
  clear()
}
$('compare').onclick=toggleReference
function quiet(){
  if(compare)toggleReference()
  const hidden=body.classList.toggle('quiet')
  $('show').tabIndex=hidden?0:-1
  if(hidden){canvas.focus();note(coarse?'右上の目で操作を表示':'H で操作を表示')}
}
$('hide').onclick=$('show').onclick=quiet
$('full').hidden=!document.fullscreenEnabled
if(!document.fullscreenEnabled)$('full').style.display='none'
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{note('この端末では全画面に切り替えられません')}}
let ctx,gain,wind,crackle,noiseBuffer
function setSound(){
  if(!ctx){
    const A=window.AudioContext||window.webkitAudioContext
    if(!A){note('環境音に対応していません');return}
    ctx=new A()
    noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
    const data=noiseBuffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination)
    function layer(f,q,level){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),vol=ctx.createGain()
      src.buffer=noiseBuffer;src.loop=true;filter.type='bandpass';filter.frequency.value=f;filter.Q.value=q
      vol.gain.value=level;src.connect(filter);filter.connect(vol);vol.connect(gain);src.start(0,rnd()*2);return vol
    }
    wind=layer(158,.72,.27);layer(546,1.6,.032)
    crackle=setInterval(()=>{
      if(!soundOn||document.hidden||Math.random()>.37)return
      const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),e=ctx.createGain()
      f.type='bandpass';f.frequency.value=740+rnd()*3900;f.Q.value=2.7
      src.buffer=noiseBuffer;src.connect(f);f.connect(e);e.connect(gain)
      e.gain.value=.021+rnd()*.136;e.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.014+rnd()*.074)
      src.start(0,rnd()*2,.113)
    },85)
  }
  ctx.resume().catch(()=>{});soundOn=!soundOn
  $('sound').setAttribute('aria-pressed',String(soundOn))
  $('wave').setAttribute('d',soundOn?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 5 5m-5 0 5-5')
}
let soundOn=false
$('sound').onclick=setSound
$('fan').onclick=()=>{
  if(clock-lastGust<.53)return
  lastGust=clock
  const toward=hearth.clone().project(camera)
  if(here.distanceTo(hearth)>5.35||toward.z>1||toward.z<0||Math.abs(toward.x)>.98||toward.y< -1.03){go(2);lastGust=clock+.92}
}
const ray=new T.Raycaster(),staticObjects=scene.children.filter(obj=>obj.material===finish)
function visitPoint(x,y){
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
  const hit=ray.intersectObjects(staticObjects,false)[0]
  if(!hit)return
  const p=hit.point
  if(p.x>-1.21&&Math.abs(p.z-3.71)<.84&&p.y<1.84)return go(2)
  if(Math.hypot(p.x-ax,p.z-az)<.55&&p.y<1.01)return go(1)
  if(p.z<.4&&p.y>1.4&&p.y<2.39&&Math.abs(p.x+1.83)<.73)return go(3)
  if(p.y>.082||hit.distance>10.4){note('移動したい場所の床を選んでください',1350);return}
  const len=Math.hypot(here.x-p.x,here.z-p.z)
  const back=Math.max(.0,Math.min(.97,len*.21))
  p.lerp(here,back/Math.max(.001,len))
  stop();path=route(p.x,p.z)
  if(!path.length){note('通路の床を選んでください');return}
  aim={yaw,pitch:clamp(tilt,-.39,-.167),h:1.48,lens:1}
  if(reduce){
    const dest=path[path.length-1]
    here.set(dest.x,aim.h,dest.z);tilt=aim.pitch;lens=1;path=[];aim=null
  }
}
canvas.onpointerdown=e=>{
  if(compare||grip||e.button!==0)return
  canvas.focus();canvas.setPointerCapture(e.pointerId)
  grip={id:e.pointerId,x:e.clientX,y:e.clientY,s:yaw,t:tilt,drag:false}
}
canvas.onpointermove=e=>{
  if(!grip||grip.id!==e.pointerId)return
  const dx=e.clientX-grip.x,dy=e.clientY-grip.y
  if(Math.hypot(dx,dy)>4)grip.drag=true
  if(grip.drag){
    stop()
    yaw=grip.s-dx*2.92/Math.max(600,innerWidth)
    tilt=clamp(grip.t-dy*2.16/Math.max(500,innerHeight),-1.31,1.18)
  }
}
canvas.onpointerup=e=>{
  if(!grip||grip.id!==e.pointerId)return
  if(!grip.drag)visitPoint(e.clientX,e.clientY)
  grip=null
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(grip?.id===e.pointerId)grip=null}
canvas.onwheel=e=>{if(compare)return;e.preventDefault();stop();lens=clamp(lens*Math.exp(-e.deltaY*.001),.92,1.68)}
const joystick=$('stick')
function stickTo(e){
  if(!joystick.hasPointerCapture(e.pointerId))return
  const rect=joystick.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2,mag=Math.max(27,Math.hypot(dx,dy))
  stick.x=dx/mag;stick.y=-dy/mag
  joystick.firstElementChild.style.transform='translate('+stick.x*25+'px,'+-stick.y*25+'px)'
}
joystick.onpointerdown=e=>{joystick.setPointerCapture(e.pointerId);stickTo(e)}
joystick.onpointermove=stickTo
function release(){stick.x=stick.y=0;joystick.firstElementChild.style.transform='none'}
joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=release
const keys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyQ','KeyE','ShiftLeft']
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(!e.repeat&&e.code==='KeyH')quiet()
  if(e.code==='Escape'){if(compare)toggleReference();else if(body.classList.contains('quiet'))quiet()}
  if(compare)return
  if(e.code==='Home'||e.code==='KeyR'){e.preventDefault();go(0)}
  if(!e.repeat&&/^Digit[1-4]$/.test(e.code))go(+e.code.slice(-1)-1)
  if(keys.includes(e.code)){e.preventDefault();moveKeys.add(e.code)}
})
addEventListener('keyup',e=>moveKeys.delete(e.code))
function clear(){moveKeys.clear();grip=null;release()}
addEventListener('blur',clear)
document.addEventListener('visibilitychange',()=>{
  clear()
  if(ctx){if(document.hidden)ctx.suspend();else if(soundOn)ctx.resume().catch(()=>{})}
})
const key=k=>Number(moveKeys.has(k))
function tick(dt){
  let ax=key('KeyD')-key('KeyA')+stick.x,az=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')+stick.y
  const spin=key('ArrowLeft')-key('ArrowRight'),pitch=key('KeyE')-key('KeyQ')
  let moved=false
  if(Math.abs(ax)+Math.abs(az)+Math.abs(spin)+Math.abs(pitch)>.01){
    stop();yaw+=spin*dt*1.33;tilt=clamp(tilt+pitch*dt,-1.3,1.19)
    const mag=Math.max(1,Math.hypot(ax,az)),pace=dt*(key('ShiftLeft')?2.37:1.44)/mag
    const x=here.x+pace*(ax*Math.cos(yaw)-az*Math.sin(yaw)),z=here.z-pace*(ax*Math.sin(yaw)+az*Math.cos(yaw))
    if(can(x,here.z)){moved||=Math.abs(here.x-x)>.0001;here.x=x}
    if(can(here.x,z)){moved||=Math.abs(here.z-z)>.0001;here.z=z}
  }
  if(path.length){
    const p=path[0],dx=p.x-here.x,dz=p.z-here.z,len=Math.hypot(dx,dz),d=Math.min(len,dt*(path.length===1?clamp(len*4,.41,1.86):1.86))
    if(len>.0001){here.x+=dx*d/len;here.z+=dz*d/len;moved=true}
    if(d>=len-.0001)path.shift()
  }
  if(aim){
    const f=1-Math.exp(-dt*(path.length?2.88:6.16))
    yaw+=turnDiff(yaw,aim.yaw)*f;tilt+=(aim.pitch-tilt)*f
    here.y+=(aim.h-here.y)*f;lens+=(aim.lens-lens)*f
    if(!path.length&&Math.abs(turnDiff(yaw,aim.yaw))+Math.abs(tilt-aim.pitch)+Math.abs(here.y-aim.h)+Math.abs(lens-aim.lens)<.002){
      yaw=aim.yaw;tilt=aim.pitch;lens=aim.lens;here.y=aim.h;aim=null
    }
  }else if(view===-1&&moved){here.y+=(1.48-here.y)*Math.min(1,dt*3.4)}
  bob+=((moved&&!reduce?1:0)-bob)*Math.min(1,dt*10);walk+=dt*8.
  camera.position.copy(here);camera.position.y+=Math.sin(walk)*.012*bob
  camera.rotation.set(tilt,yaw,0,'YXZ')
  camera.zoom=lens;camera.updateProjectionMatrix()
  // Set the original horizon at y=430 on a 1080px high frame.
  camera.projectionMatrix.elements[9]-=.203704*Math.min(1,camera.aspect/(16/9))*lens*Math.max(0,1-here.distanceTo(origin)*.77)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld(true)
}
let then=0,frames=0,slow=0
function render(now){
  requestAnimationFrame(render)
  if(document.hidden)return
  if(now-then<(coarse?31:15))return
  if(++frames<65&&now-then>48)slow++
  if(frames===65&&slow>38){scale=.78;resize()}
  const dt=Math.min(.14,(now-then)/1000);then=now
  if(!compare)tick(dt)
  clock+=dt
  const age=Math.max(0,clock-lastGust),gust=(1-Math.exp(-10*age))*Math.exp(-1.43*age)*1.64
  U.time.value=clock;U.age.value=age;U.gust.value=gust
  U.intensity.value=1+gust*1.16+(reduce?0:.09*Math.sin(clock*12.)+.065*Math.sin(clock*19.4)+.079*Math.sin(clock*5.2))
  burst.visible=age>0&&age<2.26
  glow.position.copy(hearth).add(new V(-.176,.381,.074));glow.quaternion.copy(camera.quaternion)
  $('fan').classList.toggle('hot',age<.46)
  if(ctx){
    gain.gain.setTargetAtTime(soundOn?.54/(1.+.149*here.distanceTo(hearth)**2):0,ctx.currentTime,.12)
    wind.gain.setTargetAtTime(.27+gust*.71,ctx.currentTime,.046)
  }
  if(!compare)renderer.render(scene,camera)
}
canvas.addEventListener('webglcontextlost',()=>{body.classList.remove('ready');$('loading').textContent='3D を再接続中…'})
canvas.addEventListener('webglcontextrestored',()=>body.classList.add('ready'))
tick(0);renderer.render(scene,camera)
if(renderer.info.programs.some(p=>p.diagnostics?.runnable===false))throw new Error('Shader compilation failed')
body.classList.add('ready')
note(coarse?'左のスティックで移動　·　スワイプで見回す':'床をクリックして移動　·　H で表示を隠す',4200)
requestAnimationFrame(render)
