// RYO LAB • The celestial reading room. No network requests or models.
// Geometry is batched by motion, materials share an atlas and a single light pass.
export function createHall(container){
  const T=window.THREE
  const PI=Math.PI, TAU=2*PI, {sin,cos,abs,sqrt,pow,min,max,exp}=Math
  const clamp=(x,a=0,b=1)=>min(b,max(a,x))
  const lite=matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency||6)<5
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let seed=103821
  function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
  const roll=n=>n*(rnd()-.5), pick=arr=>arr[Math.floor(rnd()*arr.length)]
  const plus=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const unit=a=>{const f=1/(Math.hypot(...a)||1);return [a[0]*f,a[1]*f,a[2]*f]}
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1], O=[2.9,3.05,3.4]
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.05,80)
  const renderer=new T.WebGLRenderer({antialias:!lite,alpha:false,powerPreference:'high-performance'})
  renderer.setClearColor(0x040913)
  const canvas=renderer.domElement
  canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none'
  canvas.setAttribute('aria-hidden','true')
  const resources=new Set()
  const keep=x=>{resources.add(x);return x}
  function sheet(w,h=w){
    const c=document.createElement('canvas');c.width=w;c.height=h
    return c.getContext('2d')
  }
  function map(ctx,wrap=false){
    const t=keep(new T.CanvasTexture(ctx.canvas))
    if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=min(lite?2:4,renderer.capabilities.getMaxAnisotropy())
    return t
  }
  // Four independent noise bands. Bilinear periodic boundaries keep the
  // wood, patina and hammered metal continuous along rails of any length.
  function materialSheet(){
    const s=512,ctx=sheet(s),im=ctx.createImageData(s,s),d=im.data
    for(let k=0;k<3;k++){
      const a=new Float32Array(s*s)
      for(let n=[5,21,71][k],amp=.74;n<=512;n*=2,amp*=.53){
        const g=Float32Array.from({length:n*n},rnd)
        for(let j=0;j<s;j++){
          const t=j*n/s,i=Math.floor(t),b=i*n,c=(i+1)%n*n
          let y=t-i;y=y*y*(3-2*y)
          for(let u=0;u<s;u++){
            const p=u*n/s,l=Math.floor(p),r=(l+1)%n
            let x=p-l;x=x*x*(3-2*x)
            a[j*s+u]+=amp*((g[b+l]*(1-x)+g[b+r]*x)*(1-y)+(g[c+l]*(1-x)+g[c+r]*x)*y-.5)
          }
        }
      }
      for(let i=0;i<s*s;i++)d[4*i+k]=(a[i]+.5)*255
    }
    for(let i=0;i<s*s;i++)d[4*i+3]=rnd()*255
    // Store noise bytes unpremultiplied.
    const t=keep(new T.DataTexture(d,s,s))
    t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true
    return t
  }
  function radial(c,x,y,r,stops){
    let g=c.createRadialGradient(x,y,0,x,y,r)
    for(const [k,col] of stops)g.addColorStop(k,col)
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  function circle(c,x,y,r){c.beginPath();c.arc(x,y,r,0,TAU);c.stroke()}
  function line(c,x,y,X,Y){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
  function poly(c,n,r,phase=0,hop=1){
    c.beginPath()
    for(let i=0;i<n;i++)c.lineTo(cos(phase+TAU*i*hop/n)*r,sin(phase+TAU*i*hop/n)*r)
    c.closePath();c.stroke()
  }
  function bookCloth(){
    const c=sheet(1024)
    const dye=['#6f3629','#9a5336','#2d5155','#836546','#7b3428','#382e35','#81512e','#b08452','#405474','#92502b','#595338','#452c31']
    c.fillStyle='#180f0d';c.fillRect(0,0,1024,1024)
    for(let k=0;k<32;k++){
      c.save();c.translate(k%8*128,(k>>3)*256)
      c.fillStyle=pick(dye);c.fillRect(0,0,128,256)
      const g=c.createLinearGradient(0,0,128,0)
      ;['#070000ee','#220a0677','#fbd37d44','#f8e3a22b','#67180b11','#090201cc','#070000f0'].forEach((a,j)=>g.addColorStop([0,.08,.15,.43,.78,.92,1][j],a))
      c.fillStyle=g;c.fillRect(0,0,128,256)
      c.fillStyle=pick(['#230c09ae','#08151ebc','#5a1917a1']);c.fillRect(13,39,102,56)
      for(let i=0;i<650;i++){
        c.fillStyle=rnd()<.5?'#18020026':'#fcda9c1c';c.fillRect(rnd()*128,rnd()*256,1+rnd()*5,1+rnd()*2)
      }
      c.strokeStyle=pick(['#c7a466','#d8a556','#c19161','#987347'])
      c.lineWidth=2
      for(const y of [10,35,39,94,98,210,240,245]){
        line(c,12,y,116,y);c.fillStyle='#10040366';c.fillRect(12,y+1,104,2)
      }
      for(let y=54;y<83;y+=7){
        const w=32+Math.floor(50*rnd())
        for(let x=64-w/2;x<64+w/2;x+=4+rnd()*5)line(c,x,y,x+rnd()*2,y+3)
      }
      c.translate(64,150);c.scale(1.4,1)
      const n=pick([5,6,8,12])
      poly(c,n,24,PI*.5);poly(c,n,22,PI*.5,n===5?2:1)
      if(k%3)circle(c,0,0,18)
      for(let j=0;j<n;j++){c.rotate(TAU/n);line(c,0,3,0,12);line(c,0,28,0,34)}
      c.restore()
    }
    return map(c)
  }
  // A hand-ruled sidereal chart is inlaid in walnut around the plinth.
  function marquetry(){
    const c=sheet(1024)
    c.translate(512,512);c.fillStyle='#402723';c.fillRect(-512,-512,1024,1024)
    c.fillStyle='#1b3039';c.beginPath();c.arc(0,0,463,0,TAU);c.fill()
    c.strokeStyle='#aa7552';c.lineWidth=27;circle(c,0,0,442)
    c.strokeStyle='#542b1d';c.lineWidth=16;circle(c,0,0,442)
    c.strokeStyle='#dcaf67';c.lineWidth=2
    for(const n of [144,149,228,235,339,346,394,397,422,460,465,492,501])circle(c,0,0,n)
    for(let i=0;i<360;i++){
      c.rotate(TAU/360)
      line(c,0,397,0,i%10?i%5?404:410:421)
      if(i%10===0){
        c.beginPath();c.arc(0,442,5,0,TAU);c.stroke()
      }
      if(i%15===0){line(c,0,352,0,390);line(c,-6,368,6,368)}
    }
    c.strokeStyle='#b59457'
    for(let k=0;k<2;k++){c.rotate(PI/8);poly(c,8,338,0,3);poly(c,8,331,0,3)}
    c.lineWidth=1.4
    for(let i=0;i<380;i++){
      const a=TAU*rnd(),r=145+244*rnd()
      c.beginPath();c.arc(r*cos(a),r*sin(a),.7+rnd()*1.8,0,TAU);c.stroke()
    }
    return map(c)
  }
  function mountains(){
    const w=2048,h=1536,c=sheet(w,h)
    const grad=c.createLinearGradient(0,0,0,h)
    ;[[0,'#040f25'],[.24,'#15477c'],[.48,'#5a97c2'],[.64,'#b9d6e4'],[1,'#305386']].forEach(([p,col])=>grad.addColorStop(p,col))
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    const mx=1364,my=526,r=114
    radial(c,mx,my,775,[[0,'#fafbebfd'],[.23,'#a5e1ffc6'],[.45,'#519af67a'],[1,'#1e56ad00']])
    for(let j=0;j<1950;j++){
      const x=w*rnd(),y=rnd()*920,s=rnd()**7*1.8+.36
      c.fillStyle='rgba(233,247,255,'+(.14+.67*rnd())+')';c.fillRect(x,y,s,s)
      if(s>1.89)radial(c,x,y,s*5,[[0,'#d0edffff'],[1,'#83c6ff00']])
    }
    c.save();c.beginPath();c.arc(mx,my,r,0,TAU);c.clip()
    c.fillStyle='#fffbe7';c.fillRect(mx-r,my-r,2*r,2*r)
    for(let i=0;i<290;i++)radial(c,mx+roll(250),my+roll(250),(.7+rnd()**4*29),[[0,'#639aca22'],[1,'#5588ba00']])
    c.restore()
    radial(c,mx,my,r*1.63,[[0,'#fffeeb22'],[.59,'#efffff68'],[.62,'#e1f7ff35'],[1,'#92bfff00']])
    for(let q=0;q<50;q++){
      c.save();c.translate(rnd()*w,410+rnd()*560);c.scale(1,.038+rnd()*.04)
      radial(c,0,0,120+rnd()*520,[[0,'#adcfee1f'],[1,'#adcfee00']]);c.restore()
    }
    // Subdivide each skyline independently. Far peaks catch ice-blue light.
    const colors=['#5484aa','#325d84','#203e63','#142b46','#0d1e36','#061629']
    for(let k=0;k<6;k++){
      const p=new Float32Array(w+1)
      p[0]=670+roll(105)+k*120;p[w]=652+roll(100)+k*110
      function mid(a,b,d){
        if(b-a<=1)return
        const q=(a+b)/2;p[q]=(p[a]+p[b])*.5+roll(d)
        mid(a,q,d*.618);mid(q,b,d*.618)
      }
      mid(0,w,140)
      for(let x=0;x<=w;x++)p[x]+=87*cos(.005*x+2.26*k)+57*sin(.012*x+3.7*k)+19*cos(.029*x-7*k)
      c.fillStyle=colors[k];c.beginPath()
      for(let x=0;x<=w;x++)c.lineTo(x,p[x])
      c.lineTo(w,h);c.lineTo(0,h);c.closePath();c.fill()
      if(k<3){
        c.fillStyle=['#dfedfc57','#a2cfed33','#78c2f013'][k]
        for(let x=4;x<w-4;x+=2){
          const f=clamp(.24+(p[x+4]-p[x-4])*.041)
          const y=p[x],d=(.2+rnd())*f*117
          c.beginPath();c.moveTo(x-3,y+3);c.lineTo(x+4,y+4);c.lineTo(x+d*.34-8,y+d+4);c.fill()
        }
      }
      if(k>=3)for(let x=0;x<w;x+=3){
        const z=6+rnd()**2*(k-2)*22,y=p[x]+6
        c.fillStyle=colors[k]
        for(let j=0;j<4;j++){
          const b=y-z+j*z*.218,R=z*(.046+.018*j)
          c.beginPath();c.moveTo(x,b);c.lineTo(x-R,b+z*.45);c.lineTo(x+R,b+z*.45);c.fill()
        }
      }
      if(k<5){
        const fog=c.createLinearGradient(0,654+k*104,0,920+k*104)
        fog.addColorStop(0,'#7eb8df00');fog.addColorStop(1,k<2?'#a4d2ecbf':'#7dafdb80')
        c.fillStyle=fog;c.fillRect(0,0,w,h)
      }
    }
    return map(c)
  }

  const U={
    grainMap:{value:materialSheet()}, skyMap:{value:mountains()}, spineMap:{value:bookCloth()},inlayMap:{value:marquetry()},
    time:{value:0}, jewel:{value:new T.Vector3(...O)}, lamplight:{value:new T.Vector3(4.18,2.04,7.05)},
    shadowDepth:{value:null}, lightVP:{value:new T.Matrix4()},quality:{value:lite?.62:1}
  }
  const finish=keep(new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:U,extensions:{derivatives:true},
    vertexShader:`
      attribute vec3 tint;
      attribute vec2 feature;
      varying vec3 P,N,C;
      varying vec2 A,F;
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        N=mat3(modelMatrix)*normal;C=tint;A=uv;F=feature;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 P,N,C;
      varying vec2 A,F;
      uniform vec3 jewel,lamplight;
      uniform float time,quality;
      uniform mat4 lightVP;
      uniform sampler2D grainMap,skyMap,spineMap,inlayMap,shadowDepth;
      float sat(float p){return clamp(p,0.,1.);}
      float sq(vec3 p){return dot(p,p);}
      float pool(vec2 p){return exp(-dot(p,p));}
      float shadow(vec2 p,float z){
        vec2 d=texture2D(shadowDepth,p).rg;
        return smoothstep(-.00053,.00053,dot(d,vec2(1.,1./255.))-z);
      }
      float lit(vec3 p){
        vec3 p0=(lightVP*vec4(p,1.)).xyz*.5+.5;
        if(max(abs(p0.x-.5),abs(p0.y-.5))>.495)return 0.;
        vec2 e=vec2(.00083,.00036)/quality;
        float s=shadow(p0.xy,p0.z);
        s+=shadow(p0.xy+e,p0.z)+shadow(p0.xy-e,p0.z);
        return s/3.;
      }
      float highlight(vec3 n,vec3 v,vec3 l,float e){
        return pow(max(0.,dot(n,normalize(v+normalize(l)))),e);
      }
      void main(){
        vec3 v=normalize(cameraPosition-P);
        vec3 n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        float code=F.x;
            vec2 uv=A;
        float d=length(cameraPosition-P);
        vec4 g=texture2D(grainMap,uv*.31+F.y);
        vec4 m=texture2D(grainMap,uv*1.96+F.y*.47);
        vec3 base=C;
        float metal=0.,reflective=0.,amp=.75+.31*g.g+.17*m.g;
        float h=0.;
        vec3 normal0=n;
        vec3 key=normalize(vec3(.512,.602,-1.));
        vec3 toOrb=jewel-P,toLamp=lamplight-P;
        vec3 col;
        if(code>6.5&&code<7.5){
          vec3 sky=texture2D(skyMap,A).rgb;
          sky*=.967+.04*m.b+.037*g.g;
          gl_FragColor=vec4(sky,1.);return;
        }
        if(code>4.5&&code<5.5){
          vec3 pt=P-jewel;
          float phase=.5+.5*sin(1.67*time);
          float rim=pow(1.-sat(dot(v,n)),2.);
          vec3 r=refract(-v,n,1./1.62);
          vec2 bend=pt.xy*.39+r.xy*.29+pt.z*.33;
          vec3 caustic=texture2D(grainMap,bend+vec2(.014*time,-.039*time)).rgb;
          float light=dot(n,normalize(vec3(.36,.41,.87)))*.5+.5;
          float facet=sin(6.*n.x+7.2*n.z+1.73*n.y+.36*sin(time*1.7));
          float core=pool((pt.xy+.128*r.xy)*vec2(4.47,3.14));
          vec3 sea=mix(vec3(.016,.138,.353),vec3(.025,.883,1.),sat(light*.72+facet*.27+caustic.x*.47-.26));
          sea+=vec3(.515,.713,.62)*rim+vec3(.83,1.,1.)*core*(.85+.23*phase);
          float flash=pow(max(0.,sin((bend.x+bend.y*.65)*22.+caustic.r*3.-time*.92)),16.);
          sea+=vec3(.29,.55,.53)*flash;
          sea+=vec3(.34,.61,.76)*pow(max(0.,dot(reflect(-v,n),key)),6.);
          gl_FragColor=vec4(sea,1.);return;
        }
        if(code<.5){
          // Timber: alternating long open pores, curl and stain.
          vec2 grainUV=vec2(uv.x*2.7+.074*g.r+.018*m.r,uv.y*.162);
          vec3 line=texture2D(grainMap,grainUV+F.y).rgb;
          float vein=.63*line.g+.24*line.r+.13*line.b;
          amp*=.61+.72*vein+.112*g.r;
          base*=mix(vec3(.83,.72,.57),vec3(1.15,1.06,.97),vein);
          h=.0028*(vein+.18*m.g);
          reflective=.22;
        }else if(code<1.5){
          float oxide=smoothstep(.55,.73,.62*g.r+.2*g.b+.18*m.g);
          metal=1.-oxide*.46;
          base*=mix(vec3(1.),vec3(.52,.81,.85),oxide);
          h=.00074*(g.b+.29*m.g+.194*m.a);
        }else if(code<2.5){
          float k=floor(F.y+.5);
          vec2 tile=vec2(mod(k,8.),3.-floor(k/8.));
          vec2 offset=(tile+vec2(.024,.012)+uv*vec2(.952,.976))/vec2(8.,4.);
          vec3 binding=texture2D(spineMap,offset,-.21).rgb;
          base*=binding*(.61+.39*smoothstep(.0,.24,min(uv.y,1.-uv.y)));
          h=.00136*binding.r;reflective=.153;
        }else if(code<3.5){
          vec2 row=P.xz+vec2(.1,.41);
          float board=floor(row.x/.289);
          row.y+=sin(board*98.953)*2.;
          vec2 seam=abs(fract(row/vec2(.289,2.18))-.5);
          float gap=smoothstep(.456,.5,seam.x)+smoothstep(.493,.5,seam.y);
          float streak=texture2D(grainMap,row*vec2(2.44,.097)+.047*g.rg).g;
          base*=.54+.75*streak+.095*sin(board*73.);
          base*=1.-.53*sat(gap);
          h=.0022*streak-.004*gap;reflective=.244;
        }else if(code<4.5){
          base*=texture2D(inlayMap,A).rgb;
          h=.00185*(base.r+.108*g.b);reflective=.156;
        }else if(code<6.5){
          gl_FragColor=vec4(C*(.9+.172*m.g+.141*abs(n.y)),1.);return;
        }else if(code<8.5){
          amp=.72+.38*g.g+.19*m.b;
          h=.0054*(g.g+.63*m.b);
        }else{
          float pages=1.-.17*pow(abs(sin(410.*P.y+g.r*9.)),2.);
          base*=pages;
          h=.0015*pages;
        }
        vec3 dx=dFdx(P),dy=dFdy(P),a=cross(dy,n),b=cross(n,dx);
        float det=dot(dx,a);
        vec3 slope=sign(det)*(a*dFdx(h)+b*dFdy(h))/max(.0000001,abs(det));
        n=normalize(n-slope/(1.+3.34*length(slope)));
        float moon=lit(P+normal0*.018);
        vec3 r=reflect(-v,n);
        float rim=pow(1.-sat(dot(n,v)),3.);
        float beam=.20+.80*max(0.,dot(n,key));
        float fill=.13+.87*sat(dot(n,normalize(vec3(.22,.88,.24))));
        float bounce=.23+.77*sat(dot(n,normalize(toOrb)));
        float lamp=.23+.77*sat(dot(n,normalize(toLamp)));
        float cool=(.967+.065*sin(time*1.7))/(1.+.76*sq(toOrb));
        float warm=1./(1.+1.87*sq(toLamp));
        vec2 delta=P.xy-vec2(6.4,5.5);
        float fromWindow=pool(delta*vec2(.16,.115))/(1.+.04*(P.z+5.6)*(P.z+5.6));
        float bounceWindow=sat(dot(n,normalize(vec3(6.45,6.48,-5.94)-P)));
        // Two rows of amber reading lamps tucked below the cornices.
        vec3 shelfLamp=vec3(1.06+3.42*min(0.,floor((P.x-1.06)/3.42+.5)),P.y>4.95?8.44:3.72,-4.11);
        float shelf=1./(1.+.95*sq(P-shelfLamp));
        vec3 sideLamp=vec3(10.42,3.69,3.29*floor((P.z+4.09)/3.29+.5)-4.09);
        shelf+=1./(1.+sq(P-sideLamp));
        shelf+=1./(1.+1.33*sq(P-vec3(-3.28,2.01,6.04)));
        vec3 exposure=vec3(.22,.228,.273)+vec3(.139,.16,.21)*fill;
        exposure+=vec3(.45,.64,.92)*moon*beam;
        exposure+=vec3(.234,.418,.678)*fromWindow*(.41+.59*bounceWindow);
        exposure+=vec3(.16,1.08,1.38)*cool*bounce;
        exposure+=vec3(1.83,1.18,.486)*warm*lamp;
        exposure+=vec3(1.21,.729,.34)*shelf*(.35+.65*sat(dot(n,normalize(shelfLamp-P))));
        float floorAO=.5+.5*smoothstep(.0,.569,P.y);
        if(P.y<.059&&n.y>.73){
          float plinth=length((P-jewel).xz);
          floorAO=.39+.61*smoothstep(1.34,2.19,plinth);
          floorAO*=.45+.55*smoothstep(.08,.96,min(P.z+4.66,10.87-P.x));
          floorAO*=1.-.635*pool((P.xz-vec2(4.65,7.11))*vec2(.47,.79));
          floorAO*=1.-.65*pool((P.xz-vec2(-3.28,6.04))*vec2(.42,.67));
          floorAO*=.872+.21*g.g;
        }
        col=base*amp*exposure*floorAO;
        float rough=32.+52.*m.g;
        float h1=highlight(n,v,key,rough)*moon;
        float h2=highlight(n,v,toOrb,rough*.61)*cool;
        float h3=highlight(n,v,toLamp,rough*.78)*warm;
        vec3 sparkle=vec3(.55,.785,1.)*h1+vec3(.11,.96,1.3)*h2*2.1+vec3(1.4,.858,.359)*h3*2.;
        if(metal>.02){
          vec3 env=mix(vec3(.12,.056,.03),vec3(.86,.71,.57),smoothstep(-.07,.95,r.y));
          float streak=pow(sat(1.-abs(r.y-.21)),12.);
          float gleam=pow(sat(dot(r,normalize(vec3(6.41,5.34,-5.87)-P))),7.);
          env+=vec3(.295,.407,.72)*gleam+vec3(.53,.393,.22)*streak;
          col+=metal*base*env*(.53+.48*rim);
          col+=metal*(sparkle+rim*vec3(.47,.315,.175))*.91;
          col+=metal*vec3(.083,.43,.47)*cool*(.68+rim);
        }
        col+=reflective*(sparkle*.69+vec3(.098,.126,.164)*rim);
        // Elongate the window and crystal reflections over the polished boards.
        if(P.y<.062&&n.y>.7){
          vec3 mirror=normalize(P-cameraPosition);
          mirror.y=-mirror.y;
          float k=(jewel.y-P.y)/max(.01,mirror.y);
          vec2 foot=(P+mirror*k-jewel).xz;
          float trail=pool(foot*vec2(.79,.29));
          float sheen=.24+.76*g.g+.23*m.g;
          col+=floorAO*vec3(.071,.32,.46)*trail*sheen*(.7+.052*sin(time*1.7));
          col+=vec3(.18,.258,.377)*highlight(n,v,vec3(6.7,5.6,-5.8)-P,36.)*sheen*floorAO;
        }
        // A thin volume of dust in the path of the moonlight.
        vec3 q=cameraPosition-vec3(6.8,7.1,-5.84);
        vec3 perpendicular=v-dot(v,key)*key;
        vec3 axis=q-dot(q,key)*key;
        float t=clamp(dot(axis,perpendicular)/max(.004,dot(perpendicular,perpendicular)),0.,d);
        vec3 nearBeam=axis-t*perpendicular;
        float haze=exp(-.126*sq(nearBeam))*smoothstep(.15,5.,d);
        haze*=.61+.29*pow(.5+.5*sin(4.7*nearBeam.x+2.31*nearBeam.y),2.);
        col+=vec3(.057,.135,.235)*haze;
        col=mix(col,vec3(.116,.189,.264),smoothstep(2.5,25.,d)*.32);
        gl_FragColor=vec4(col,1.);
      }`
  }))

  const wood=0x714123,ebony=0x2a1511,oak=0x9b6437,teak=0x4d2c19,black=0x160e0c
  const gold=0xce9349, aged=0x805022, brass=0xf2c678,glass=0xffcd7a
  const glints=[]
  const glow=(p,r,c,k)=>glints.push([p,r,c,k])
  const color=c=>[(c>>16)/255,(c>>8&255)/255,(c&255)/255]
  let p=[],n=[],co=[],uv=[],feature=[],indices=[]
  function flush(pivot=null){
    const g=keep(new T.BufferGeometry())
    for(const [key,data,itemSize] of [['position',p,3],['normal',n,3],['uv',uv,2],['tint',co,3],['feature',feature,2]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,itemSize))
    }
    g.setIndex(indices);g.computeBoundingSphere()
    const m=new T.Mesh(g,finish);scene.add(m)
    if(pivot)m.position.set(...pivot)
    p=[];n=[];co=[];uv=[];feature=[];indices=[]
    return m
  }
  function vertex(a,b,c,u,v,type,seed){
    p.push(a[0],a[1],a[2]);n.push(b[0],b[1],b[2]);co.push((c>>16)/255,(c>>8&255)/255,(c&255)/255)
    uv.push(u,v);feature.push(type,seed)
  }
  function face(a,b,c,d,col,type=0,u=1,v=1,k=0){
    const j=p.length/3,nm=unit(cross(plus(b,a,-1),plus(d,a,-1)))
    vertex(a,nm,col,0,0,type,k);vertex(b,nm,col,u,0,type,k)
    vertex(c,nm,col,u,v,type,k);vertex(d,nm,col,0,v,type,k)
    indices.push(j,j+1,j+2,j,j+2,j+3)
  }
  function panel(center,a,b,w,h,c,t=0,k=0){
    const q=plus(plus(center,a,-w*.5),b,-h*.5),s=plus(q,a,w)
    const boxUV=t===2||t===4||t===7
    face(q,s,plus(s,b,h),plus(q,b,h),c,t,boxUV?1:w,boxUV?1:h,k)
  }
  function box(x,y,z,w,h,d,c=wood,t=0,yaw=0){
    const k=rnd(),a=[cos(yaw),0,-sin(yaw)],b=[sin(yaw),0,cos(yaw)],o=[x,y,z]
    for(const sign of [-1,1]){
      panel(plus(o,b,sign*d*.5),a,Y,w,h,c,t,k)
      panel(plus(o,a,sign*w*.5),b,Y,d,h,c,t,k)
      panel(plus(o,Y,sign*h*.5),a,b,w,d,c,t,k)
    }
  }
  const dir=(a,b,t)=>[a[0]*cos(t)+b[0]*sin(t),a[1]*cos(t)+b[1]*sin(t),a[2]*cos(t)+b[2]*sin(t)]
  function tube(a,b,r,c=gold,t=1,r2=r,count=9){
    const axis=plus(b,a,-1),len=Math.hypot(...axis),u=unit(cross(axis,abs(axis[1])>.98*len?X:Y)),v=unit(cross(axis,u))
    const j=p.length/3
    for(let i=0;i<=count;i++){
      const d=dir(u,v,i/count*TAU),nm=unit(plus(d,axis,(r-r2)/(len*len)))
      vertex(plus(a,d,r),nm,c,i/count*r*TAU,0,t,.53)
      vertex(plus(b,d,r2),nm,c,i/count*r*TAU,len,t,.53)
      const m=j+2*i
      if(i)indices.push(m-2,m,m-1,m-1,m,m+1)
    }
  }
  function lathe(center,points,col=gold,t=1,count=24){
    for(let i=1;i<points.length;i++){
      const [y0,r0]=points[i-1],[y1,r1,c=col,style=t]=points[i]
      if(abs(y1-y0)<.000001){
        for(let j=0;j<count;j++){
          const a=dir(X,Z,j*TAU/count),b=dir(X,Z,(j+1)*TAU/count),o=plus(center,Y,y0)
          if(!r0)face(o,plus(o,b,r1),plus(o,a,r1),plus(o,a,r1),c,style)
          else face(plus(o,a,r0),plus(o,b,r0),plus(o,b,r1),plus(o,a,r1),c,style)
        }
      }else tube(plus(center,Y,y0),plus(center,Y,y1),r0,c,style,r1,count)
    }
  }
  function orb(o,r,c=gold,t=1,count=12){
    const steps=Math.ceil(count*.61)
    for(let j=0;j<=steps;j++){
      const h=PI*(j/steps-.5)
      for(let i=0;i<=count;i++){
        const a=i/count*TAU,nm=[cos(h)*cos(a),sin(h),cos(h)*sin(a)],m=p.length/3
        vertex(plus(o,nm,r),nm,c,i/count,j/steps,t,.123)
        if(i&&j)indices.push(m-count-2,m-count-1,m,m-count-2,m,m-1)
      }
    }
  }
  function ring(o,a,b,r,w,c=gold,t=1,steps=80,l=0,e=TAU,sections=6){
    const axis=unit(cross(a,b))
    for(let i=0;i<=steps;i++){
      const d=dir(a,b,l+(e-l)*i/steps),center=plus(o,d,r)
      for(let j=0;j<=sections;j++){
        const nm=dir(d,axis,j*TAU/sections),m=p.length/3
        vertex(plus(center,nm,w),nm,c,j*w,i*.2,t,.35)
        if(i&&j)indices.push(m-sections-2,m-sections-1,m,m-sections-2,m,m-1)
      }
    }
  }
  function lantern(x,y,z,s=1){
    const base=[x,y,z]
    lathe(base,[[-.36*s,.028*s],[-.31*s,.16*s],[-.26*s,.18*s],[.24*s,.18*s,glass,6],[.29*s,.18*s],[.36*s,.058*s],[.475*s,.041*s]],aged,1,14)
    for(let i=0;i<6;i++){
      const a=plus(base,dir(X,Z,i*PI/3),.18*s)
      tube(plus(a,Y,-.26*s),plus(a,Y,.24*s),.011*s,aged,1,.011*s,5)
    }
    for(let j=-1;j<2;j++)ring(plus(base,Y,.142*j*s),X,Z,.18*s,.005*s,aged,1,16,0,TAU,4)
    glow([x,y,z+.075*s],1.2*s,0xff9039,.71)
  }
  // The open gallery. The camera faces the north window.
  panel([0,-.002,2.6],X,Z,34,22,0x784629,3)
  panel([O[0],.008,O[2]],X,Z,8.84,8.84,0xf4e6cc,4)
  box(-7.45,5.91,-5.97,18.9,12,.3,0x483329,8)
  box(13,5.91,-5.97,3,12,.3,0x483329,8)
  box(11.84,5.91,2.4,.58,12,17,0x453129,8)
  box(-14.71,5.91,2.4,.56,12,17,0x463124,8)
  box(0,11.73,2,31,.6,18,teak)
  // Arch and folding wooden tracery. The moon sits inside an open pane.
  const wx=6.77,wy=6.45,wz=-5.66,R=4.69
  panel([wx,5.825,wz-.46],X,Y,12.88,12.38,0xffffff,7)
  box(wx,.386,wz,10.02,.79,.6,teak)
  box(wx,.834,wz,10.06,.138,.82,oak)
  for(let i=0;i<48;i++){
    const a=i/48*PI,b=(i+1)/48*PI
    const x1=wx+R*cos(a),x2=wx+R*cos(b)
    face([x1,wy+R*sin(a),wz],[x2,wy+R*sin(b),wz],[x2,11.74,wz],[x1,11.74,wz],teak)
  }
  for(const [r,w,c,t] of [[R,.183,teak,0],[R-.18,.041,gold,1],[R+.207,.057,oak,0],[R-.635,.053,ebony,0],[R-.726,.022,gold,1]]){
    ring([wx,wy,wz],X,Y,r,w,c,t,72,0,PI,10)
    for(const sign of [-1,1])box(wx+sign*r,(wy+.86)*.5,wz,w*1.92,wy-.86,w*1.92,c,t)
  }
  for(let i=0;i<=32;i++){
    const u=dir(X,Y,i*PI/32)
    tube(plus([wx,wy,wz],u,R-.644),plus([wx,wy,wz],u,R-.15),.024,wood,0,.024,6)
  }
  for(const dx of [-2.97,-1.5,0,1.5,2.97]){
    const top=wy+sqrt((R-.65)**2-dx*dx)
    box(wx+dx,(top+.871)/2,wz,.102,top-.871,.136,ebony)
    box(wx+dx,(top+.871)/2,wz+.073,.02,top-.871,.02,aged,1)
    for(const y of [2.08,wy])box(wx+dx,y,wz,.192,.21,.212,aged,1)
  }
  for(const y of [1.155,2.08,wy,wy+.134])box(wx,y,wz,9.1,.088,.139,ebony)
  for(let j=-14;j<=14;j++){
    box(wx+j*.301,1.636,wz,.03,.92,.053,teak)
    if(j%2===0)box(wx+j*.301,1.64,wz,.329,.325,.048,wood,0)
  }
  for(const x of [wx-3.66,wx+3.66])for(let j=0;j<13;j++){
    const o=[x,1.22+j*.415,wz+.025]
    ring(o,X,Y,.25,.012,aged,1,14,0,TAU,4)
  }
  // Joinery and eaves carry the shadows across the gallery.
  function post(x,z,height=10.13,r=.171){
    box(x,height/2,z,r*2,height,r*2,teak)
    for(const y of [.31,4.52,9.32]){
      for(const [o,w,h,c,t] of [[-.18,1.44,.29,ebony,0],[-.023,1.45,.04,gold,1],[.081,1.19,.159,wood,0],[.175,1.24,.03,aged,1]]){
        box(x,y+o,z,r*w*2,h,r*w*2,c,t)
      }
    }
    for(let k=0;k<3;k++){
      const w=r*3+k*.38
      box(x,height-.58+k*.173,z,w,.15,.37,wood)
      box(x,height-.51+k*.17,z,.43,.135,w,oak)
    }
  }
  for(const z of [-4.18,.92,5.23]){
    box(-1,10.16,z,27,.39,.47,teak)
    box(-1,9.91,z,27,.083,.55,oak)
    for(const x of [-12.45,-8.93,-5.52,-2.18,1.17,10.59]){
      if(z<0||x< -7.5||x>9)post(x,z)
    }
  }
  for(let i=0;i<24;i++)box(-13+i*1.086,10.78,1.12,.128,.241,17.1,wood)
  for(const x of [1.88,11.58])post(x,-5.11,11.58,.284)
  for(const [x,z] of [[7.37,3.41],[-6.75,3.41]]){
    post(x,z,10.06,.22)
    tube([x,4.096,z],[x*.765,5.6,z],.124,wood,0,.108)
  }
  flush()
  // Individual spines are flat at the back, with rounded shoulders suggested
  // by the leather atlas. Only the visible end and top need extra geometry.
  function bookBay(x,y,z,shelfWidth,side=false){
    const ex=side?Z:X,ez=side?[-1,0,0]:Z
    const at=(u,h,v)=>plus(plus([x,y+h,z],ex,u),ez,v)
    function plank(u,h,v,w,b,d,col,t=0){box(...at(u,h,v),side?d:w,b,side?w:d,col,t)}
    plank(0,2.04,-.333,shelfWidth,4.08,.07,black)
    for(let j=0;j<7;j++){
      const top=.25+j*.529
      plank(0,top-.046,-.05,shelfWidth,.082,.578,wood)
      plank(0,top-.023,.238,shelfWidth,.021,.028,oak)
      if(!j||j===6)plank(0,top-.071,.246,shelfWidth,.011,.039,gold,1)
      let left=-shelfWidth*.5+.067
      while(left<shelfWidth*.5-.174){
        const thick=.082+rnd()*.096,h=.266+rnd()*.184,reach=.068+rnd()*.083
        const u=left+thick/2,id=Math.floor(rnd()*32)
        panel(at(u,top+h/2,reach),ex,Y,thick,h,0xeee3d3,2,id)
        if(!lite||j%2===0)panel(at(u,top+h,reach-.137),ex,ez,thick,.274,0x9c7d57,9)
        if(rnd()<.46)panel(at(left,top+h/2,reach-.138),ez,Y,.276,h,teak)
        left+=thick+.002
        if(rnd()<.059)left+=rnd()*.056
      }
    }
    for(const h of [0,3.96,4.09]){
      plank(0,h,0,shelfWidth,.103,.712,teak)
      plank(0,h+.042,.361,shelfWidth,.023,.032,aged,1)
    }
    for(const u of [-shelfWidth*.5,0,shelfWidth*.5])plank(u,2.06,0,.091,4.14,.592,teak)
    for(let j=-6;j<=6;j++){
      const u=j*shelfWidth/14
      plank(u,3.69,.112,.037,.463,.045,wood)
      if(j%2===0)plank(u,3.615,.113,.19,.018,.046,oak)
    }
  }
  for(const h of [0,4.72]){
    for(let i=0;i<5;i++){
      const x=1.06-i*3.42
      bookBay(x-1.71,h,-5.147,3.4)
      if(i<4){
        tube([x,h+3.97,-4.83],[x,h+3.97,-4.09],.026,aged)
        lantern(x,h+3.72,-4.11,.73)
      }
      if(i%2)flush()
    }
    for(let j=0;j<3;j++){
      bookBay(11.166,h,-3.14+j*3.29,3.268,true)
      if(!h&&j<2)lantern(10.42,3.69,3.29*j-4.09,.81)
    }
    flush()
  }

  // Walnut galleries, turned balusters and the brass-capped stair.
  function baluster(x,y,z,h=.923,large=false){
    const r=large?.064:.034
    tube([x,y,z],[x,y+h,z],r,large?ebony:aged,large?0:1,r,7)
    for(const dy of [.12,h-.142]){
      tube([x,y+dy-.052,z],[x,y+dy,z],r*1.33,gold,1,r*1.52,7)
    }
    if(large)orb([x,y+h+.117,z],.102,gold,1,13)
  }
  function rail(a,b,n){
    for(let i=0;i<=n;i++){
      const q=plus(a,plus(b,a,-1),i/n)
      baluster(...q,.923,i%7===0)
    }
    tube(plus(a,Y,.92),plus(b,Y,.92),.068,teak,0)
    tube(plus(a,Y,.984),plus(b,Y,.984),.033,brass)
    tube(plus(a,Y,.208),plus(b,Y,.208),.027,aged)
  }
  for(const [y,h,z,c,t] of [[4.49,.35,-3.968,teak,0],[4.694,.067,-3.96,oak,0],[4.266,.13,-3.956,ebony,0],[4.365,.041,-3.942,gold,1]]){
    box(-6.71,y,z,16.23,h,3.05,c,t)
    box(10.46,y,1.564,2.26,h,13.94,c,t)
  }
  rail([-14,4.725,-2.458],[-.511,4.725,-2.458],61)
  rail([1.33,4.725,-2.455],[1.33,4.725,-5.13],12)
  rail([9.368,4.725,-4.961],[9.368,4.725,7.29],52)
  for(let j=0;j<22;j++){
    const h=(j+1)*4.72/22,x=-5.983+j*.259,z=3.948-j*.292
    box(x,h-.116,z,1.922,.244,.41,teak,0,-.725)
    box(x,h-.029,z,1.981,.065,.465,oak,0,-.725)
    box(x+.145,h-.033,z+.158,1.97,.033,.025,gold,1,-.725)
  }
  for(const s of [-1,1]){
    const start=[-5.98+s*.65,.213,3.948+s*.576],end=[-.541+s*.65,4.72,-2.184+s*.576]
    rail(start,end,28)
    tube(plus(start,Y,-.244),plus(end,Y,-.244),.193,teak,0,.193,9)
    lantern(start[0],start[1]+1.435,start[2],.82)
  }
  for(const [x,y,z,s] of [[-.676,6.26,1.833,.993],[7.371,5.71,3.42,1.06],[-4.87,6.784,2.11,1.54]]){
    tube([x,y+.412*s,z],[x,10.13,z],.018,aged)
    lantern(x,y,z,s)
    for(let j=0;j<4;j++)tube([x+roll(.13),y-.287*s,z+roll(.16)],[x,y-.691*s,z],.009,wood,0,.006)
  }
  flush()
  function folio(x,y,z,w,h,d,a,c){
    box(x,y+h*.5,z,w,h*.87,d,0xc8ad7c,9,a)
    for(const dy of [.047,.962])box(x,y+dy*h,z,w+.042,.014,d+.04,c,0,a)
    box(x+.5*d*sin(a),y+h*.5,z+.5*d*cos(a),w+.025,h,.032,c,0,a)
    for(const f of [-.409,-.366,.368,.403]){
      const hX=.529*d*sin(a)+f*w*cos(a),hZ=.529*d*cos(a)-f*w*sin(a)
      box(x+hX,y+h*.5,z+hZ,.012,h*1.05,.018,gold,1,a)
    }
  }
  function stack(x,y,z,count){
    for(let j=0;j<count;j++){
      const h=.067+rnd()*.083
      folio(x+roll(.06),y,z+roll(.082),.68+roll(.196),h,.465+roll(.13),roll(.62),pick([0x591c16,teak,0x1b3b3b,0x6c4329,0x462326]))
      y+=h+.008
    }
  }
  function studyLamp(x,y,z){
    const o=[x,y,z]
    lathe(o,[[0,.22],[.034,.22],[.063,.183],[.08,.189],[.12,.084],[.179,.039],[.421,.037],[.449,.089],[.506,.088],[.542,.059],[.637,.038]],gold,1,28)
    lathe(o,[[.621,0],[.621,.344,0xffda98,6],[.654,.356,aged,1],[.697,.351,brass],[1.074,.206,0xffd489,6],[1.104,.211],[1.129,.141],[1.134,0]],gold,1,32)
    orb(plus(o,Y,1.175),.072,aged)
    for(let i=0;i<12;i++){
      const a=dir(X,Z,i*TAU/12)
      tube(plus(plus(o,Y,.699),a,.352),plus(plus(o,Y,1.077),a,.208),.006,aged,1,.005,5)
    }
    glow([x,y+.852,z+.307],1.81,0xffab55,.67)
  }
  for(const [x,z,t] of [[4.68,7.13,1.154],[-4.38,6.636,1.079]]){
    box(x,t-.077,z,3.658,.153,1.909,wood)
    box(x,t-.133,z,3.67,.029,1.924,gold,1)
    box(x,t-.27,z,3.491,.28,1.83,teak)
    for(const s of [-1,1])for(const q of [-1,1])box(x+s*1.54,.417,z+q*.748,.223,.936,.22,ebony)
    if(x>0){
      studyLamp(4.18,t,7.05)
      stack(3.37,t,7.291,3);stack(4.855,t,6.715,5)
      for(let i=0;i<4;i++)box(4.38+roll(.084),t+.006+i*.007,7.642+roll(.052),.738,.005,.505,0xdbbf8b,9,roll(.35))
      lathe([3.802,t,7.83],[[0,.067],[.114,.071],[.141,.045],[.18,.044,aged,1],[.18,.0,black,0]],0x245057,1)
    }else{
      studyLamp(-3.28,t,6.04);stack(-4.277,t,6.528,5);stack(-3.41,t,7.125,3);stack(-3.046,t,7.109,5)
    }
  }
  flush()
  // Stepped platform, polished brass dials and a Japanese lacquer drum.
  const pedestal=[O[0],0,O[2]],midnight=0x142939
  function turned(profile,col=gold,mat=1,seg=72){lathe(pedestal,profile,col,mat,seg)}
  turned([[0,1.668],[.093,1.66],[.129,1.646,gold,1],[.144,1.576,oak,0],[.147,1.39],[.238,1.39,teak,0],[.285,1.32,aged,1],[.296,1.22],[.322,1.22,midnight,0],[.322,.812,teak,0],[.354,.817],[.402,.759],[.43,.71,ebony,0],[.717,.644,midnight,0],[.779,.738],[.839,.752],[.863,.698],[.881,.551,midnight,0],[1.106,.423],[1.215,.411,ebony,0],[1.354,.309],[1.451,.262],[1.476,.225,brass],[1.534,.193],[1.536,0]],aged)
  for(const [h,r,w,c] of [[.132,1.613,.017,brass],[.289,1.259,.017,brass],[.352,.795,.022,gold],[.409,.722,.029,brass],[.728,.677,.02,gold],[.849,.748,.024,brass],[1.146,.431,.018,gold],[1.332,.333,.017,gold]]){
    ring([O[0],h,O[2]],X,Z,r,w,c)
  }
  for(let j=0;j<32;j++){
    const a=dir(X,Z,j*TAU/32)
    tube(plus(plus(pedestal,Y,.431),a,.712),plus(plus(pedestal,Y,.721),a,.648),.013,aged,1,.013,6)
    if(j%4===0)orb(plus(plus(pedestal,Y,.586),a,.698),.046,0x29c6d4,6)
  }
  for(const s of [-1,1]){
    const f=plus(pedestal,X,1.29*s)
    tube(plus(plus(pedestal,X,.714*s),Y,.835),plus(f,Y,1.84),.063,aged,1,.049,12)
    tube(plus(f,Y,1.84),plus(f,Y,2.23),.049,aged,1,.074,12)
    orb(plus(f,Y,1.866),.107,gold,1,18)
  }
  // The brass yoke is open at the top. Its paired arms cradle the moving rings.
  for(const z of [-.032,.032])ring(plus(O,Z,z),X,Y,1.518,.032,aged,1,93,PI-.22,TAU+.22,8)
  for(const s of [-1,1]){
    const q=plus(O,X,1.517*s)
    tube(plus(q,X,-.171),plus(q,X,.17),.069,aged,1,.073,15)
    orb(q,.127,gold,1,18);orb(plus(q,Z,.106),.058,0x76f5f8,6)
  }
  flush()
  const still=scene.children.slice()
  // Only static architecture writes to this map. The lanterns and rotating
  // rings respond to local lights in the material without extra shadow passes.
  const shadowSize=lite?1024:2048
  const target=keep(new T.WebGLRenderTarget(shadowSize,shadowSize,{minFilter:T.NearestFilter,magFilter:T.NearestFilter}))
  const light=new T.OrthographicCamera(-12,12,10,-10,.1,46)
  light.position.set(11.32,15.04,-17.92);light.lookAt(1.08,3,2.08);light.updateMatrixWorld(true)
  U.lightVP.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
  const shadowMaterial=keep(new T.ShaderMaterial({
    side:T.DoubleSide,vertexShader:`attribute vec2 feature;varying float skip;
    void main(){skip=feature.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float skip;
    void main(){
      if(abs(skip-7.)<.1)discard;
      float z=gl_FragCoord.z*255.;
      gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);
    }`
  }))
  function bake(){
    const moving=scene.children.filter(o=>!still.includes(o)&&o.visible)
    for(const o of moving)o.visible=false
    scene.overrideMaterial=shadowMaterial
    renderer.setRenderTarget(target);renderer.setClearColor(0xffffff);renderer.render(scene,light)
    renderer.setRenderTarget(null);renderer.setClearColor(0x040913)
    U.shadowDepth.value=target.texture;scene.overrideMaterial=null
    for(const o of moving)o.visible=true
  }
  bake()
  const motions=[],zero=[0,0,0]
  function orbit(r,a,b,w,col,count,rate,axis,details=1){
    const axle=unit(cross(a,b))
    ring(zero,a,b,r,w,col,1,104,0,TAU,8)
    if(details){
      ring(zero,a,b,r-.074,.009,brass,1,104)
      for(let j=0;j<count;j++){
        const dir0=dir(a,b,TAU*j/count)
        const major=j%10===0
        tube(plus(zero,dir0,r-.076),plus(zero,dir0,r-(major?.006:j%5?.047:.027)),major?.008:.004,brass,1,major?.008:.004,4)
        if(major)orb(plus(zero,dir0,r),.034,gold,1,7)
      }
    }
    for(let j=0;j<3;j++){
      const q=dir(a,b,j*TAU/3+.18)
      const v=plus(zero,q,r)
      const size=j===0?.087:.052
      orb(v,size, j===1?0x66e4ed:gold,j===1?6:1,14)
      ring(v,q,axle,size*1.38,.006,brass,1,24)
    }
    motions.push({obj:flush(O),rate,axis:new T.Vector3(...axis)})
  }
  orbit(1.416,X,Y,.026,gold,180,.032,Z)
  orbit(1.267,X,unit([0,.65,.76]),.024,brass,120,-.054,Z)
  orbit(1.181,unit([.514,0,.86]),Y,.017,aged,80,.084,Y,0)
  orbit(1.567,unit([1,.21,0]),Z,.021,brass,120,-.047,Y)
  orbit(.873,unit([.69,.71,0]),Z,.011,gold,64,.126,Y,0)
  // A faceted beryl. Its crown, girdle and lower pavilion all have distinct
  // face normals, with a narrow illuminated line at each outer arris.
  const facet=(a,b,c)=>face(a,b,c,c,0xffffff,5)
  const gemSides=7
  for(let i=0;i<gemSides;i++){
    const v=(j,h,r)=>plus([0,h,0],dir(X,Z,TAU*j/gemSides),r)
    const a=v(i,.255,.389),b=v(i+1,.255,.389)
    const c=v(i+.5,-.168,.331),d=v(i+1.5,-.168,.331)
    const top=[0,.812,0],bottom=[0,-.834,0]
    facet(a,b,top);facet(a,b,c);facet(c,d,b);facet(d,c,bottom)
    for(const [x,y] of [[a,top],[c,bottom],[a,c],[b,c]])tube(x,y,.0047,0xbbfafd,6,.003,4)
  }
  const gem=flush(O)
  glow([O[0],O[1],O[2]+.37],3.12,0x13bbff,.628)
  glow([O[0],O[1],O[2]+.42],1.246,0x3cf7ff,.625)
  for(const s of [-1,1])glow(plus(O,Y,.817*s),.661,0x79f8ff,.63)

  const additive={transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,uniforms:U}
  // Small, depth-tested light pools rather than a full-screen bloom pass.
  {
    const positions=[],channels=[],sides=[],uvs=[],ix=[]
    for(const [point,r,c,k] of glints){
      const j=positions.length/3
      for(const corner of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        positions.push(...point);channels.push(...color(c));sides.push(r,k);uvs.push(...corner)
      }
      ix.push(j,j+1,j+2,j,j+2,j+3)
    }
    const g=keep(new T.BufferGeometry())
    for(const [name,data,s] of [['position',positions,3],['tint',channels,3],['uv',uvs,2],['prop',sides,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,s))
    g.setIndex(ix)
    const m=keep(new T.ShaderMaterial({...additive,side:T.DoubleSide,
      vertexShader:`attribute vec3 tint;attribute vec2 prop;
      varying vec3 c;varying vec2 point;uniform float time;
      void main(){
        vec4 eye=viewMatrix*vec4(position,1.);
        eye.xy+=uv*prop.x;
        c=tint*prop.y*(tint.b>.9?.92+.073*sin(time*1.72):1.);
        point=uv;gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader:`varying vec3 c;varying vec2 point;void main(){
        float r=length(point);
        float light=(exp(-r*4.85)*.37+exp(-r*r*36.)*.155)*(1.-smoothstep(.52,.992,r));
        light+=.073*exp(-abs(point.y)*217.-abs(point.x)*7.);
        gl_FragColor=vec4(c,light);
      }`
    }))
    const lights=new T.Mesh(g,m);lights.frustumCulled=false;lights.renderOrder=1;scene.add(lights)
  }
  const count=lite?490:1100
  const dots=keep(new T.BufferGeometry())
  dots.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from({length:count*3},rnd),3))
  dots.setAttribute('key',new T.Float32BufferAttribute(Float32Array.from({length:count*2},rnd),2))
  const sparks=keep(new T.ShaderMaterial({...additive,vertexShader:`
    attribute vec2 key;uniform float time;uniform vec3 jewel;varying vec4 tint;
    void main(){
      float t=time*(.28+key.x*.33)+key.y*57.;
      vec3 q=position*vec3(18.,10.,14.)+vec3(-8.6,-.1,-5.);
      q+=vec3(.18*sin(t),.31*cos(t*.79),.24*sin(.4*t));
      float glitter=pow(.5+.5*sin(t*2.6+key.x*31.),4.);
      tint=vec4(mix(vec3(1.,.655,.306),vec3(.74,.88,1.),key.y),.058+.643*glitter);
      if(key.x<.116){
        float a=position.x*6.283+time*(.067+.26*key.x);
        float r=.712+position.z*1.49;
        q=jewel+vec3(cos(a)*r,(position.y-.5)*3.96+.119*sin(t*2.),sin(a)*r);
        tint=vec4(.335,.922,1.,.129+.829*glitter);
      }
      vec4 e=viewMatrix*vec4(q,1.);
      gl_Position=projectionMatrix*e;
      gl_PointSize=clamp((1.46+key.x*2.17+glitter*4.31)*9./max(1.,-e.z),1.,11.);
    }`,
    fragmentShader:`varying vec4 tint;void main(){
      vec2 p=gl_PointCoord-.5;
      float a=exp(-23.*dot(p,p))+.235*exp(-5.*length(p))+.161*exp(-57.*min(abs(p.x),abs(p.y)));
      gl_FragColor=vec4(tint.rgb,tint.a*a);
    }`
  }))
  const stardust=new T.Points(dots,sparks);stardust.frustumCulled=false;stardust.renderOrder=2;scene.add(stardust)
  // Edge roll-off and very light fine-grain dither to soften dark gradients.
  const grade=keep(new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,
    uniforms:{wide:{value:1},home:{value:1}},
    vertexShader:`varying vec2 xy;void main(){xy=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 xy;uniform float wide,home;
    void main(){
      vec2 p=xy-.5;
      float edge=smoothstep(.078,.55,dot(p,p));
      float side=mix(1.-smoothstep(.04,.56,xy.y),1.-smoothstep(.03,.617,xy.x),wide);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float density=.032+edge*.529+side*.442*home+.018*(grain-.5);
      gl_FragColor=vec4(.006,.018,.042,clamp(density,.0,.876));
    }`
  }))
  const vignette=new T.Mesh(keep(new T.PlaneGeometry(2,2)),grade);vignette.frustumCulled=false;vignette.renderOrder=4;scene.add(vignette)
  const lerp=(a,b,k)=>a+(b-a)*k
  const pos=new T.Vector3(),aim=new T.Vector3()
  let px=0,py=0,mouseX=0,mouseY=0,width=1,height=1,aspect=1,wide=1
  let view=0,time=0,prev=0,id=0,adapt=1,frames=0,slow=0
  let closed=false,paused=false,sleeping=false,lost=false,watcher=null
  let goal,home=1
  function composition(){
    const portrait=[.15,2.37,12.4,2.9,1.414,3.4,clamp(50+( .49-aspect)*90,50,68)]
    const desk=[1.02,2.766,10.87,4.172,1.941,7.031,42]
    const shelf=[-5.44,2.331,-.11,-2.873,2.144,-5.112,43]
    const close=[1.54,3.3,9.49,...O,42]
    if(view)return [null,close,shelf,desk][view].map((v,j)=>j===6?v+(1-wide)*(view===3?8:16):v)
    // Place the centre of the instrument at 68% without changing its scale
    // too aggressively at laptop, portrait and ultrawide aspect ratios.
    const a=clamp(aspect,1.04,2.38),dist=10.0
    const desktop=[0,3.21,13.4,dist*Math.tan(Math.atan2(2.9,dist)-Math.atan(.36*a*Math.tan(49*PI/360))),2.854,3.4,49]
    return desktop.map((v,j)=>lerp(portrait[j],v,wide))
  }
  function resolution(){
    const ratio=min(devicePixelRatio||1,lite?1.36:1.67,sqrt((lite?780000:1920000)/(width*height)))
    renderer.setPixelRatio(max(.44,ratio*adapt));renderer.setSize(width,height,false)
    dots.setDrawRange(0,Math.round(count*adapt))
  }
  function size(){
    width=max(1,container.clientWidth||innerWidth)
    height=max(1,container.clientHeight||innerHeight)
    aspect=width/height
    wide=clamp((aspect-.77)/.39);wide*=wide*(3-2*wide)
    camera.aspect=aspect;grade.uniforms.wide.value=wide
    goal=composition();resolution()
    if(!prev||reduced){pos.set(...goal.slice(0,3));aim.set(...goal.slice(3,6));camera.fov=goal[6]}
    queue()
  }
  function draw(dt){
    const s=reduced?1:1-exp(-dt*3.63)
    const ease=reduced?1:1-exp(-dt*4.23)
    px=lerp(px,mouseX,ease);py=lerp(py,mouseY,ease)
    home=lerp(home,view===0?1:0,s);grade.uniforms.home.value=home
    for(let i=0;i<3;i++){
      pos.setComponent(i,lerp(pos.getComponent(i),goal[i],s))
      aim.setComponent(i,lerp(aim.getComponent(i),goal[i+3],s))
    }
    const range=view===3?.59:1
    camera.position.copy(pos)
    camera.position.x+=range*(px*.27+.057*sin(time*.21))
    camera.position.y+=range*(-py*.12+.038*sin(time*.286))
    camera.position.z+=.047*sin(.34*time)
    camera.fov=lerp(camera.fov,goal[6],s)
    camera.updateProjectionMatrix();camera.lookAt(aim.x+px*.063,aim.y-py*.049,aim.z)
    for(const r of motions)r.obj.quaternion.setFromAxisAngle(r.axis,time*r.rate)
    gem.position.y=O[1]+.065*sin(time*1.46);gem.rotation.y=time*.214+.33
    gem.rotation.z=.044*sin(time*.905)
    U.time.value=time
    renderer.render(scene,camera)
  }
  function frame(now){
    id=0
    if(closed||paused||sleeping||lost)return
    const frameTime=now-prev
    if(reduced||!prev||frameTime>=(lite?31:22)){
      if(prev&&!reduced&&frameTime<360){
        if(frameTime>56)slow++
        if(++frames>=45){
          const next=slow>20?max(.64,adapt-.12):slow<2?min(1,adapt+.042):adapt
          if(next!==adapt){adapt=next;resolution()}
          frames=slow=0
        }
      }
      const dt=reduced?0:prev?min(.088,frameTime*.001):.016
      prev=now;time+=dt
      draw(dt)
    }
    if(!reduced)queue()
  }
  function queue(){
    if(!closed&&!lost&&!paused&&!sleeping&&!id)id=requestAnimationFrame(frame)
  }
  function visibility(){
    sleeping=document.hidden;prev=0;queue()
  }
  function onLoss(e){e.preventDefault();lost=true}
  function onRecovery(){lost=false;bake();prev=0;queue()}
  size()
  draw(0)
  if(renderer.info.programs.some(p=>p.diagnostics?.runnable===false)){
    destroy();throw Error('Observatory shader failed')
  }
  container.appendChild(canvas)
  watcher=typeof ResizeObserver!=='undefined'?new ResizeObserver(size):null
  watcher?.observe(container)
  addEventListener('resize',size)
  document.addEventListener('visibilitychange',visibility)
  canvas.addEventListener('webglcontextlost',onLoss)
  canvas.addEventListener('webglcontextrestored',onRecovery)
  function destroy(){
    if(closed)return
    closed=true;cancelAnimationFrame(id)
    watcher?.disconnect()
    removeEventListener('resize',size)
    document.removeEventListener('visibilitychange',visibility)
    canvas.removeEventListener('webglcontextlost',onLoss)
    canvas.removeEventListener('webglcontextrestored',onRecovery)
    for(const resource of resources)resource.dispose()
    resources.clear();scene.clear();renderer.dispose();canvas.remove()
  }
  return {
    destroy,
    pause(state){paused=!!state;prev=0;queue()},
    look(x,y){if(!reduced){mouseX=clamp(+x||0,-1,1);mouseY=clamp(+y||0,-1,1)}},
    focus(index){view=clamp(index|0,0,3);goal=composition();queue()}
  }
}
