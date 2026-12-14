// The board is a passive view. The game owns all move legality and history.
const PI=Math.PI, TAU=2*PI, files='abcdefgh'
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const spot=s=>[files.indexOf(s[0])-3.5,4.5-Number(s[1])]
const name=(x,z)=>files[clamp(Math.floor(x+4),0,7)]+clamp(4-Math.floor(z),1,8)
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const smooth=t=>t*t*(3-2*t)

export function createTable(container,onSquare){
  const T=window.THREE
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'})
  const canvas=renderer.domElement
  const english=document.documentElement.lang==='en'
  canvas.setAttribute('aria-label',english?'Chess board. Drag the rim or right-drag to turn. Arrow keys and Enter select squares.':'チェス盤。外枠のドラッグか右ドラッグで回転、矢印と決定キーで選択')
  canvas.tabIndex=0
  canvas.style.cssText='display:block;position:absolute;inset:0;width:100%;height:100%;touch-action:none;user-select:none;cursor:pointer;-webkit-tap-highlight-color:transparent;background:radial-gradient(ellipse at 50% 60%,rgba(0,7,6,.72),rgba(0,11,11,.48) 49%,transparent 72%),radial-gradient(ellipse at 38% 21%,rgba(42,86,74,.36),rgba(6,32,33,.28) 70%,rgba(4,20,21,.32))'
  const previous=container.style.position
  if(getComputedStyle(container).position==='static')container.style.position='relative'
  container.appendChild(canvas)
  renderer.outputEncoding=T.sRGBEncoding
  renderer.setClearColor(0,0)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene(),mirrorScene=new T.Scene(),camera=new T.PerspectiveCamera(12,1,1,92)
  const V=T.Vector3, vector=(x=0,y=0,z=0)=>new V(x,y,z)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const resources=new Set()
  const own=o=>(resources.add(o),o)
  const color=n=>new T.Color().setRGB(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255).convertSRGBToLinear()
  const paint=(hex,roughness=.42,metalness=.03,more={})=>own(new T.MeshStandardMaterial({color:color(hex),roughness,metalness,...more}))
  const plain=(hex,opacity=1,more={})=>own(new T.MeshBasicMaterial({color:color(hex),opacity,transparent:opacity<1,depthWrite:opacity===1,...more}))
  function put(geo,mat,x=0,y=0,z=0,target=scene){
    const m=new T.Mesh(own(geo),mat)
    m.position.set(x,y,z);target.add(m);return m
  }
  function plane(g,m,y,x=0,z=0,parent=scene){
    const o=put(g,m,x,y,z,parent);o.rotation.x=-PI/2;return o
  }
  function paper(w,h=w){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c.getContext('2d')
  }
  function texture(ctx){
    const t=own(new T.CanvasTexture(ctx.canvas))
    t.encoding=T.sRGBEncoding
    t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
    return t
  }
  let seed=137
  function random(){seed=seed*16807%2147483647;return seed/2147483647}

  // Softbox reflections are built locally, without an HDR download.
  const lightbox=paper(512,256)
  const gradient=lightbox.createLinearGradient(0,0,0,256)
  for(const [i,c] of [[0,'#b4c4ce'],[.32,'#455666'],[.5,'#1b262e'],[.56,'#5c4a30'],[1,'#100d0a']])gradient.addColorStop(i,c)
  lightbox.fillStyle=gradient;lightbox.fillRect(0,0,512,256)
  for(const [x,w,c] of [[20,30,'#f4b874'],[141,65,'#f9fbef'],[245,33,'#9ebdd9'],[401,42,'#fff0cc']]){
    lightbox.fillStyle=c
    for(let k=0;k<3;k++)lightbox.fillRect(x+k*w/3,40,w/3-2,94)
  }
  const env=texture(lightbox)
  env.mapping=T.EquirectangularReflectionMapping
  scene.environment=env
  scene.add(new T.HemisphereLight(0xfff8eb,0xbdd7dd,.305))
  const key=new T.DirectionalLight(0xffebbe,.735)
  key.position.set(-4,10,4);key.castShadow=true
  const shade=key.shadow
  shade.mapSize.set(1536,1536)
  Object.assign(shade.camera,{left:-6.65,right:6.65,bottom:-6.65,top:6.65,near:1,far:23})
  shade.camera.updateProjectionMatrix()
  shade.bias=-.0003;shade.normalBias=.009
  scene.add(key)
  const rim=new T.DirectionalLight(0x99dfff,.47)
  rim.position.set(3,5,-6);scene.add(rim)

  const brass=paint(0xd5aa62,.26,.68,{envMapIntensity:1.15})
  const bronze=paint(0x93602f,.4,.47)
  const dark=paint(0x30211c,.39)
  const trim=paint(0x201914,.37)
  const wood=paper(1024,96)
  const grain=wood.createImageData(1024,96)
  for(let j=0;j<96;j++)for(let i=0;i<1024;i++){
    const y=j+.92*Math.sin(.014*i+j*.052)+1.75*Math.cos(i*.008+j*.028)
    const k=Math.sin(.33*y)+Math.cos(1.6*y+.012*i)*.32+.35*Math.sin(6.7*y)+.63*Math.sin(.007*i+1.5*Math.sin(y*.13))
    const value=k*11+random()*10-5, at=4*(1024*j+i)
    grain.data[at]=106+value*1.32;grain.data[at+1]=56+value*.94;grain.data[at+2]=35+value*.65;grain.data[at+3]=255
  }
  wood.putImageData(grain,0,0)
  const walnut=paint(0xffffff,.39,.06,{map:texture(wood),envMapIntensity:.32})
  function frame(side,h,y,bevel,m){
    const geom=new T.ExtrudeGeometry(new T.Shape([[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>new T.Vector2(x*side*.5,z*side*.5))),
      {depth:h,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3})
    geom.rotateX(-PI/2)
    const {position:p,normal:n,uv}=geom.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),yy=p.getY(i)
      const top=Math.abs(n.getY(i))>.5,across=Math.abs(n.getX(i))>.5
      uv.setXY(i,(across?z:x)/side+.5,top?z/side+.5:yy/h)
    }
    put(geom,m,0,y,0)
  }
  frame(8.47,.074,-.366,.026,trim)
  frame(8.59,.02,-.297,.011,bronze)
  frame(8.59,.14,-.259,.036,walnut)
  frame(8.64,.024,-.112,.01,brass)
  frame(8.69,.042,-.066,.024,dark)
  // Mitred rails: grain follows each edge all the way around the frame.
  function rail(outer,inner,y,mat){
    const p=[],uv=[],ind=[]
    for(let k=0;k<4;k++){
      const s=Math.sin(k*PI/2),c=Math.cos(k*PI/2),q=p.length/3
      for(const [x,z] of [[-outer,outer],[outer,outer],[inner,inner],[-inner,inner]]){
        p.push(c*x+s*z,y,c*z-s*x)
        uv.push(.5+x/(2*outer),(z-inner)/(outer-inner))
      }
      ind.push(q,q+1,q+2,q,q+2,q+3)
    }
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geom.setIndex(ind);geom.computeVertexNormals()
    put(geom,mat)
  }
  rail(4.345,4,.001,walnut)
  rail(4.335,4.307,.004,brass)
  rail(4.279,4.268,.004,bronze)
  rail(4.075,4.061,.004,bronze)
  rail(4.038,4,.004,brass)
  const diamond=own(new T.BoxGeometry(.131,.011,.131))
  for(const a of [-1,1])for(const b of [-1,1]){
    put(diamond,brass,a*4.168,.011,b*4.168).rotation.y=PI/4
    const dot=put(diamond,trim,a*4.168,.018,b*4.168)
    dot.rotation.y=PI/4;dot.scale.set(.43,.53,.43)
  }
  // Independent pieces of green stone and ivory, with fine mineral veins.
  const stone=paper(1024)
  const chips=[]
  for(let k=0;k<6;k++){
    const t=paper(128),img=t.createImageData(128,128)
    const base=k%2?[227,209,172]:[49,98,87],o=random()*40
    for(let j=0;j<128;j++)for(let i=0;i<128;i++){
      const x=i/38,z=j/79+o
      const a=Math.sin(x+z*1.82)+.28*Math.sin(3.1*z-1.7*x)+.064*Math.cos(i*.65+j*.32)
      const s=Math.sin(6.7*z+1.25*x+1.45*a+.075*Math.sin(14*x+25*z))
      const v=2.7*a+2*s+9*Math.pow(Math.max(0,s),48)+6*(random()-.5)+(random()-.5)*2
      const at=4*(j*128+i)
      for(let c=0;c<3;c++)img.data[at+c]=base[c]+v*(k%2?.72:1)
      img.data[at+3]=255
    }
    t.putImageData(img,0,0);chips.push(t.canvas)
  }
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    stone.save();stone.translate(64+128*x,64+128*y);stone.rotate((random()*4|0)*PI/2)
    stone.drawImage(chips[1-(x+y)%2+2*(random()*3|0)],-64,-64)
    stone.fillStyle='rgba(21,18,13,.36)';stone.fillRect(-64,-64,128,1);stone.fillRect(-64,-64,1,128)
    stone.fillStyle='rgba(255,245,213,.28)';stone.fillRect(-64,63,128,1);stone.fillRect(63,-64,1,128)
    stone.restore()
  }
  const top=plane(new T.PlaneGeometry(8,8),paint(0xf0eee9,.49,.045,{map:texture(stone),envMapIntensity:.33}),.004)
  top.receiveShadow=true
  const legends=paper(2048,96),legendTex=texture(legends)
  for(let k=0;k<4;k++){
    const along=k%2===0,t=k<2?1:-1
    const band=plane(new T.PlaneGeometry(along?8:.192,along?.192:8),own(new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:legendTex})),.012,along?0:4.17*t,along?4.17*t:0)
    const uv=band.geometry.attributes.uv
    for(let j=0;j<uv.count;j++){
      const a=uv.getX(j),b=uv.getY(j)
      uv.setXY(j,along?a:1-b,along?.5+b*.5:a*.5)
    }
  }
  function lettering(black){
    legends.clearRect(0,0,2048,96)
    legends.textBaseline='middle';legends.textAlign='center';legends.font='bold 42px Georgia,serif'
    legends.fillStyle='#f9d99a'
    for(let r=0;r<2;r++)for(let i=0;i<8;i++){
      legends.save();legends.translate(128+i*256,24+r*48)
      legends.rotate((black?PI:0)-r*PI/2)
      legends.fillText(r?String(8-i):files[i].toUpperCase(),0,1)
      legends.restore()
    }
    legendTex.needsUpdate=true
  }
  lettering(false)

  // Staunton silhouettes. Each design is merged once and shared by both sides.
  const ivory=paint(0xffebc5,.32,.055,{vertexColors:true,envMapIntensity:.62})
  const onyx=paint(0x23364a,.265,.19,{vertexColors:true,envMapIntensity:.74})
  const ornament=paint(0xe9b76a,.29,.62,{vertexColors:true,envMapIntensity:.93})
  const models={}
  function carve(kind){
    const groups=[[],[]]
    function part(g,x=0,y=0,z=0,gold=0,turn=0){
      if(turn)g.rotateY(turn)
      g.translate(x,y,z);groups[gold].push(g)
    }
    const lathe=(profile,g=0,n=28,angle=0,span=TAU)=>part(new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),n,angle,span),0,0,0,g)
    const bead=(x,y,z,r,g=0,s=1)=>part(new T.SphereGeometry(r,r>.06?24:9,r>.06?14:6).scale(1,s,1),x,y,z,g)
    const ring=(y,r,t,g=1)=>part(new T.TorusGeometry(r,t,7,32).rotateX(PI/2),0,y,0,g)
    const base={p:.28,n:.343,b:.341,r:.358,q:.372,k:.381}[kind]
    lathe([[0,.008],[.86*base,.008],[.974*base,.02],[base,.043],[base,.085],[.979*base,.099],
      [.936*base,.11],[.938*base,.123],[.96*base,.134],[.946*base,.153],[.889*base,.18],[.81*base,.196],
      [.78*base,.206],[.789*base,.221],[.745*base,.233],[0,.233]])
    ring(.1,.968*base,.009)
    if(kind==='p'){
      lathe([[.21,.224],[.203,.245],[.179,.269],[.142,.33],[.117,.391],[.112,.44],[.124,.477],[.174,.493],
        [.185,.511],[.184,.529],[.16,.541],[.128,.544],[.118,.58],[0,.58]])
      bead(0,.691,0,.185)
    }else if(kind==='r'){
      lathe([[.283,.222],[.27,.29],[.237,.357],[.218,.527],[.22,.612],[.232,.64],[.275,.662],
        [.28,.681],[.275,.707],[.285,.734],[.308,.767],[.317,.805],[.317,.863],[.219,.863],[.202,.817],[0,.817]])
      ring(.687,.276,.009)
      for(let i=0;i<6;i++){
        const a=i*PI/3-.319
        lathe([[.218,.855],[.317,.855],[.317,.975],[.307,.99],[.228,.99],[.218,.975],[.218,.855]],0,5,a,.638)
        for(const theta of [a,a+.638]){
          const block=new T.PlaneGeometry(.099,.126)
          block.rotateY(theta-PI/2)
          part(block,.267*Math.sin(theta),.918,.267*Math.cos(theta))
        }
      }
    }else if(kind==='n'){
      lathe([[.27,.221],[.27,.267],[.248,.287],[0,.287]])
      ring(.253,.27,.012)
      const shape=new T.Shape()
      shape.moveTo(-.24,.288);shape.quadraticCurveTo(-.298,.629,-.174,.864)
      shape.quadraticCurveTo(-.133,.948,-.017,.963)
      shape.lineTo(.042,1.095);shape.lineTo(.09,.949)
      shape.lineTo(.167,.911);shape.lineTo(.197,.832);shape.lineTo(.31,.68)
      shape.lineTo(.293,.61);shape.lineTo(.214,.58);shape.lineTo(.076,.687)
      shape.bezierCurveTo(-.11,.545,.203,.493,.232,.288)
      shape.closePath()
      const horse=new T.ExtrudeGeometry(shape,{depth:.166,steps:1,curveSegments:9,bevelThickness:.042,bevelSize:.03,bevelSegments:4})
      horse.translate(0,0,-.083)
      const p=horse.attributes.position
      for(let i=0;i<p.count;i++){
        const taper=1+.42*clamp((.545-p.getY(i))/.21,0,1)-.45*clamp((p.getX(i)-.172)/.16,0,1)
        p.setZ(i,p.getZ(i)*taper)
      }
      horse.computeVertexNormals();part(horse)
      for(let i=0;i<8;i++){
        const t=i/7,h=.443+t*.448,x=-.27+.123*t*t
        const tuft=new T.SphereGeometry(.056,10,8)
        tuft.scale(1.15,.66,1.94);tuft.rotateZ(-t*.76)
        part(tuft,x,h)
      }
      for(const d of [-1,1]){
        bead(.126,.863,d*.125,.023,1,.85)
        bead(.282,.679,d*.087,.012,1)
      }
    }else{
      const collar=kind==='b'?.711:kind==='q'?.822:.86
      lathe([[.287,.223],[.259,.277],[.205,.319],[.161,.412],[.129,.546],[.12,collar-.103],[.133,collar-.053],
        [.167,collar-.034],[.242,collar-.015],[.251,collar+.009],[.227,collar+.034],[.165,collar+.043],
        [.148,collar+.064],[.194,collar+.078],[.192,collar+.098],[.14,collar+.118],[0,collar+.118]])
      ring(collar,.249,.009)
      if(kind==='b'){
        lathe([[.122,.812],[.165,.845],[.195,.886],[.202,.939],[.194,.998],[.152,1.075],[.093,1.129],[.026,1.172],[0,1.18]])
        bead(0,1.204,0,.049)
        // Narrow recessed mitre seam on both sides.
        for(const s of [-1,1]){
          const curve=new T.CatmullRomCurve3([vector(-.11,1.1,.071*s),vector(-.06,1.06,.154*s),vector(0,.986,.193*s),vector(.081,.915,.181*s)])
          part(new T.TubeGeometry(curve,12,.014,6,false),0,0,0,1)
        }
      }else if(kind==='q'){
        lathe([[.145,.931],[.157,.989],[.221,1.074],[.255,1.102],[.239,1.116],[.189,1.102],[.1,1.141],[0,1.151]])
        ring(1.09,.239,.011)
        for(let i=0;i<9;i++){
          const a=TAU*i/9,c=Math.cos(a),s=Math.sin(a)
          const spike=new T.CylinderGeometry(.02,.065,.123,9)
          spike.rotateZ(-.34);spike.rotateY(-a)
          part(spike,c*.239,1.15,s*.239)
          bead(c*.26,1.218,s*.26,.033,1)
        }
        bead(0,1.156,0,.128,0,1.14);bead(0,1.305,0,.037,1)
      }else{
        lathe([[.146,.966],[.186,1.019],[.244,1.086],[.247,1.12],[.221,1.174],[.136,1.209],[.069,1.229],[0,1.24]])
        ring(1.104,.244,.011)
        const shape=new T.Shape([[-.034,1.218],[-.034,1.359],[-.144,1.359],[-.144,1.425],[-.034,1.425],[-.034,1.517],[.034,1.517],[.034,1.425],[.144,1.425],[.144,1.359],[.034,1.359],[.034,1.218]].map(a=>new T.Vector2(...a)))
        const cross=new T.ExtrudeGeometry(shape,{depth:.058,bevelSegments:2,bevelThickness:.01,bevelSize:.009})
        part(cross,0,0,-.029,1)
      }
    }
    const g=own(new T.BufferGeometry()),p=[],n=[],colors=[],idx=[]
    for(const [group,parts] of groups.entries()){
      const start=idx.length
      for(const geo of parts){
        const begin=p.length/3,q=geo.attributes.position,r=geo.attributes.normal
        for(let i=0;i<q.count;i++){
          const y=q.getY(i),v=(.78+.22*clamp(y/.31,0,1))*(.84+.16*clamp(r.getY(i)+.75,0,1))
          p.push(q.getX(i),y,q.getZ(i));n.push(r.getX(i),r.getY(i),r.getZ(i));colors.push(v,v,v)
        }
        if(geo.index){for(const k of geo.index.array)idx.push(begin+k)}
        else for(let i=0;i<q.count;i++)idx.push(begin+i)
        geo.dispose()
      }
      g.addGroup(start,idx.length-start,group)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(idx);g.computeBoundingSphere()
    return g
  }
  for(const k of 'pnrbqk')models[k]=carve(k)
  // The reflection is a small, depth-tested mirror pass of the pieces only.
  const mirror=own(new T.WebGLRenderTarget(512,512))
  const reflected=[0,1].map(v=>own(new T.ShaderMaterial({
    uniforms:{tint:{value:v?vector(.89,.79,.65):vector(.11,.18,.23)}},
    vertexShader:`varying float h; varying vec3 N;
      void main(){h=position.y;N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float h;varying vec3 N;uniform vec3 tint;
      void main(){gl_FragColor=vec4(tint*(.82+.18*normalize(N).x),.24*exp(-1.67*h));}`
  })))
  const mirrorPass=own(new T.ShaderMaterial({
    uniforms:{reflectedPieces:{value:mirror.texture},stepUV:{value:new T.Vector2()}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec4 coord;void main(){
      coord=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=coord;}`,
    fragmentShader:`uniform sampler2D reflectedPieces;uniform vec2 stepUV;varying vec4 coord;
      void main(){
        vec2 uv=coord.xy/coord.w*.5+.5,d=stepUV;
        vec4 c=texture2D(reflectedPieces,uv)*2.+texture2D(reflectedPieces,uv+d)+texture2D(reflectedPieces,uv-d);
        d.x=-d.x;
        gl_FragColor=(c+texture2D(reflectedPieces,uv+d)+texture2D(reflectedPieces,uv-d))/6.;
      }`
  }))
  const sheen=plane(new T.PlaneGeometry(8,8),mirrorPass,.006)
  sheen.renderOrder=1
  const wash=paper(96)
  const shadeGradient=wash.createRadialGradient(48,48,4,48,48,48)
  shadeGradient.addColorStop(0,'#170f0aff');shadeGradient.addColorStop(.52,'#170f0ae9');shadeGradient.addColorStop(.81,'#170f0a4a');shadeGradient.addColorStop(1,'#170f0a00')
  wash.fillStyle=shadeGradient;wash.fillRect(0,0,96,96)
  const contactMat=plain(0xffffff,.84,{map:texture(wash)}),sq=own(new T.PlaneGeometry(1,1))
  const overlay=new T.Group()
  scene.add(overlay)
  const mark={
    last:plain(0xffc45c,.45),select:plain(0x28e1b6,.52),check:plain(0xf34745,.76),
    line:plain(0xffecad),dot:plain(0x063d36),target:plain(0x6bffdb),hint:plain(0x4bdcf6,.91),cursor:plain(0xffffff)
  }
  const point=own(new T.CircleGeometry(.109,32)),halo=own(new T.RingGeometry(.108,.144,32)),capture=own(new T.RingGeometry(.393,.463,48))
  function tag(s,g,m,y=.021){
    const [x,z]=spot(s),o=plane(g,m,y,x,z,overlay)
    o.renderOrder=Math.round(y*1000)
    return o
  }
  function border(s,m){
    const [x,z]=spot(s)
    for(let i=0;i<4;i++){
      const a=i*PI/2,p=plane(sq,m,.031,x+.47*Math.sin(a),z+.47*Math.cos(a),overlay)
      p.scale.set(i%2?.045:.98,i%2?.98:.045,1);p.renderOrder=31
    }
  }
  function hint([from,to]){
    const [x,z]=spot(from),[u,v]=spot(to)
    const span=Math.hypot(u-x,v-z),theta=Math.atan2(v-z,u-x)
    if(!span)return
    const arrow=plane(sq,mark.hint,.037,(x+u)*.5,(z+v)*.5,overlay)
    arrow.rotation.z=-theta;arrow.scale.set(span-.39,.103,1);arrow.renderOrder=37
    for(const s of [-1,1]){
      const a=theta+s*.59
      const wing=plane(sq,mark.hint,.038,u-.14*Math.cos(theta)-.21*Math.cos(a),v-.14*Math.sin(theta)-.21*Math.sin(a),overlay)
      wing.rotation.z=-a;wing.scale.set(.48,.096,1);wing.renderOrder=38
    }
    border(to,mark.hint)
  }
  let state=null,men=new Map(),cursor=null
  function markers(){
    overlay.clear()
    if(!state)return
    for(const s of state.last||[])tag(s,sq,mark.last,.015)
    if(state.selected){tag(state.selected,sq,mark.select,.017);border(state.selected,mark.target)}
    if(state.check){tag(state.check,sq,mark.check,.019);border(state.check,mark.line)}
    for(const s of state.targets||[]){
      if(men.has(s)){tag(s,capture,mark.target);border(s,mark.line)}
      else{tag(s,point,mark.dot);tag(s,halo,mark.target)}
    }
    if(state.hint)hint(state.hint)
    if(cursor)border(cursor,mark.cursor)
  }
  const all=new Set()
  function spawn(type,c){
    const mesh=put(models[type],[c==='w'?ivory:onyx,ornament])
    const ghost=put(models[type],reflected[+(c==='w')],0,0,0,mirrorScene)
    mesh.castShadow=true;mesh.receiveShadow=true
    mesh.rotation.y=ghost.rotation.y=type==='n'?(c==='w'?.69:.69+PI):0
    const contact=plane(sq,contactMat,.009)
    contact.renderOrder=2
    const unit={mesh,ghost,contact,type,c,anim:null}
    all.add(unit)
    return unit
  }
  function remove(unit){
    scene.remove(unit.mesh,unit.contact);mirrorScene.remove(unit.ghost);all.delete(unit)
  }
  let angle=0,goal=0,elevation=56,zoom=1,sim=false,width=1,height=1,queued=0,drawAt=0,killed=false
  function update(view){
    const previous=state,now=performance.now()
    const changeSide=!!previous?.flipped!==!!view.flipped
    state=view
    if(!previous||changeSide){
      goal=view.flipped?PI:0
      if(!previous||reduced.matches||!view.animate)angle=goal
      lettering(view.flipped)
    }
    const old=new Map(men),next=new Map()
    const animate=!!previous&&view.animate&&!reduced.matches
    const [from,to]=view.last||[]
    const moving=animate&&from&&old.has(from)&&!view.board[+from[1]-1]?.[files.indexOf(from[0])]
    const castle=moving&&old.get(from).type==='k'&&Math.abs(spot(from)[0]-spot(to)[0])===2
    for(let row=0;row<8;row++)for(let col=0;col<8;col++){
      const p=view.board[row][col]
      if(!p)continue
      const s=files[col]+(row+1)
      let start=s
      if(moving&&s===to)start=from
      if(castle&&p.type==='r'&&s[1]===to[1]){
        if(s[0]==='f'&&to[0]==='g')start='h'+to[1]
        if(s[0]==='d'&&to[0]==='c')start='a'+to[1]
      }
      let unit=old.get(start)
      if(unit&&unit.c===p.color&&unit.type===p.type)old.delete(start)
      else unit=spawn(p.type,p.color)
      const [x,z]=spot(s)
      if(start!==s){
        const [a,b]=spot(start)
        unit.anim={at:now,duration:210+Math.min(145,Math.hypot(a-x,b-z)*32),a,b,x,z,lift:p.type==='n'?.57:castle?.38:.185}
      }else if(!unit.anim||!view.animate)unit.anim=null
      unit.x=x;unit.z=z;unit.mesh.userData.square=s
      next.set(s,unit)
    }
    for(const unit of old.values())remove(unit)
    men=next;markers();invalidate()
  }
  function fit(){
    // Fit both the base and the tallest back-rank silhouette, at any rotation.
    const d=50,beta=elevation*PI/180,sc=Math.sin(beta),cc=Math.cos(beta)
    const ca=Math.cos(angle),sa=Math.sin(angle)
    let lo=Infinity,hi=-Infinity,xMin=Infinity,xMax=-Infinity
    for(const [r,h] of [[4.38,-.398],[4.38,.022],[3.84,1.52]]){
      for(const u of [-r,r])for(const v of [-r,r]){
        const z=u*sa+v*ca,q=d/(d-cc*z-sc*h)
        const y=(cc*h-sc*z)*q,x=(ca*u-sa*v)*q
        lo=Math.min(lo,y);hi=Math.max(hi,y);xMin=Math.min(xMin,x);xMax=Math.max(xMax,x)
      }
    }
    const aspect=width/height,span=Math.max(hi-lo,(xMax-xMin)/aspect)*1.034/zoom
    camera.aspect=aspect
    camera.fov=360/PI*Math.atan(span/(2*d))
    camera.position.set(d*cc*sa,d*sc,d*cc*ca)
    camera.lookAt(0,0,0);camera.updateMatrixWorld(true)
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8]=(xMax+xMin)/(span*aspect)
    camera.projectionMatrix.elements[9]=(hi+lo)/span
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  function invalidate(){
    if(!queued&&!killed)queued=requestAnimationFrame(render)
  }
  function render(now){
    queued=0
    if(killed||!width||!height)return
    const dt=clamp((now-drawAt)/1000,0,.05)
    drawAt=now
    sim=false
    const turn=wrap(goal-angle)
    if(Math.abs(turn)>.0006){
      angle+=turn*(1-Math.exp(-dt*10.5));sim=true
    }else angle=goal
    fit()
    for(const q of all){
      let {x,z}=q,h=0
      const step=q.anim
      if(step){
        const t=clamp((now-step.at)/step.duration,0,1)
        x=step.a+(x-step.a)*smooth(t);z=step.b+(z-step.b)*smooth(t)
        h=Math.sin(t*PI)*step.lift
        if(t>=1)q.anim=null
        else sim=true
      }
      const lift=state?.selected===q.mesh.userData.square ? .074:0
      q.mesh.position.set(x,.012+h+lift,z)
      q.ghost.position.set(x,-.012-h-lift,z);q.ghost.scale.y=-1
      q.contact.position.set(x,.009,z)
      q.contact.scale.setScalar((q.type==='p'?.797:1.026)*(1-h*.64))
    }
    renderer.setRenderTarget(mirror);renderer.render(mirrorScene,camera)
    renderer.setRenderTarget(null);renderer.shadowMap.needsUpdate=true
    renderer.render(scene,camera)
    if(sim)invalidate()
  }
  function resize(){
    width=container.clientWidth;height=container.clientHeight
    if(!width||!height)return
    const ratio=Math.min(devicePixelRatio||1,2.2,Math.sqrt(1950000/(width*height)))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width,height,false)
    const w=Math.max(1,Math.ceil(width*.56)),h=Math.max(1,Math.ceil(height*.56))
    mirror.setSize(w,h)
    mirrorPass.uniforms.stepUV.value.set(1.1/w,1.1/h)
    invalidate()
  }
  const ray=new T.Raycaster(),floor=new T.Plane(vector(0,1,0),0)
  function pick(e){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
    const hit=ray.intersectObjects(Array.from(all,q=>q.mesh),false)[0]
    const p=ray.ray.intersectPlane(floor,vector())
    const tile=p&&Math.max(Math.abs(p.x),Math.abs(p.z))<4?name(p.x,p.z):null
    return hit?.object.userData.square||tile
  }
  const touches=new Map()
  let grab=null,pinch=0
  function zoomBy(factor){
    if(!Number.isFinite(factor)||factor<=0)return
    zoom=clamp(zoom*factor,.76,1.68);invalidate()
  }
  function distance(){
    const [a,b]=touches.values()
    return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))
  }
  const off=[]
  function on(type,handler,options){
    canvas.addEventListener(type,handler,options)
    off.push(()=>canvas.removeEventListener(type,handler,options))
  }
  on('contextmenu',e=>e.preventDefault())
  on('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return
    e.preventDefault()
    zoomBy(Math.exp(-.0011*clamp(e.deltaY*(e.deltaMode===1?20:1),-215,215)))
  },{passive:false})
  on('pointerdown',e=>{
    if(e.button!==0&&e.button!==2)return
    canvas.setPointerCapture(e.pointerId)
    if(cursor){cursor=null;markers();invalidate()}
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(touches.size>1){grab=null;pinch=distance();return}
    const square=pick(e)
    grab={x:e.clientX,y:e.clientY,id:e.pointerId,angle,elevation,square,drag:false,rotation:e.button===2||!square||e.altKey}
    if(grab.rotation)canvas.style.cursor='grabbing'
  })
  on('pointermove',e=>{
    if(!touches.has(e.pointerId))return
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(touches.size>1){
      const d=distance();zoomBy(d/pinch);pinch=d;return
    }
    if(!grab||grab.id!==e.pointerId)return
    const dx=e.clientX-grab.x,dy=e.clientY-grab.y
    if(Math.hypot(dx,dy)>6)grab.drag=true
    if(grab.drag&&grab.rotation){
      angle=goal=grab.angle-dx*5/Math.max(240,width)
      elevation=clamp(grab.elevation+dy*85/Math.max(240,height),35,83)
      invalidate()
    }
  })
  function release(e){
    touches.delete(e.pointerId)
    canvas.style.cursor='pointer'
    const g=grab
    if(!g||g.id!==e.pointerId)return
    grab=null
    if(e.type==='pointerup'&&!g.rotation&&!g.drag&&g.square)onSquare(g.square)
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(type,release)
  on('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const step={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
    if(step){
      e.preventDefault();e.stopPropagation()
      const s=cursor||state?.selected||'e4'
      const turn=Math.round(angle/(PI/2))*PI/2
      const dx=Math.round(step[0]*Math.cos(turn)-step[1]*Math.sin(turn))
      const dy=Math.round(step[0]*Math.sin(turn)+step[1]*Math.cos(turn))
      cursor=files[clamp(files.indexOf(s[0])+dx,0,7)]+clamp(+s[1]+dy,1,8)
      canvas.setAttribute('aria-label',cursor)
      markers();invalidate()
    }else if((e.key==='Enter'||e.key===' ')&&cursor){
      e.preventDefault();e.stopPropagation();onSquare(cursor)
    }
  })
  on('blur',()=>{if(cursor){cursor=null;markers();invalidate()}})
  on('webglcontextrestored',()=>invalidate())
  const observer=new ResizeObserver(resize)
  observer.observe(container);resize()
  function reset(){
    goal=state?.flipped?PI:0
    if(reduced.matches)angle=goal
    elevation=56;zoom=1;invalidate()
  }
  function destroy(){
    if(killed)return
    killed=true;observer.disconnect()
    if(queued)cancelAnimationFrame(queued)
    for(const removeListener of off)removeListener()
    for(const r of resources)r.dispose()
    shade.dispose?.()
    renderer.dispose();canvas.remove()
    container.style.position=previous
  }
  return {update,reset,destroy,zoomBy}
}
