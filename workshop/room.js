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
const [ref,empty,surfaces]=await Promise.all(['../forge/poster.jpg','../forge/back.webp','./surfaces.jpg'].map(src=>load.loadAsync(src)))
for(const t of [ref,empty,surfaces])t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
const U={surfaces:{value:surfaces},castMap:{value:null},reflectedRoom:{value:null},cameraReady:{value:0},lightVP:{value:new T.Matrix4()},ripple:{value:new V(-4.683,2.312,-2.8)},tex:{value:noise},reference:{value:ref},room:{value:empty},aoMap:{value:ao},source:{value:origin},fire:{value:hearth},time:{value:0},intensity:{value:1},gust:{value:0},age:{value:10}}
// A ninth sampler is available on WebGL2. Keep the eight-sampler fallback.
const hasLightAtlas=renderer.capabilities.maxTextures>=9
U.projectionAtlas={value:null}
U.qualityLevel={value:1}
U.climate={value:new V()}
U.skyClock={value:0}
U.exposure={value:1}
U.rippleTrail={value:Array.from({length:3},()=>new V(0,0,-10))}
function waterHit(x,z,time){
  if(!Number.isFinite(x+z+time))return
  const ripples=U.rippleTrail.value
  ripples[2].copy(ripples[1]);ripples[1].copy(ripples[0]);ripples[0].copy(U.ripple.value)
  U.ripple.value.set(x,z,time)
}
const field=`
  uniform sampler2D tex;
  uniform float time,intensity,gust,age,qualityLevel;
  uniform vec3 fire,source;
  float sat(float x){return clamp(x,0.,1.);}
  float gauss(vec2 p){return exp(-dot(p,p));}
  vec2 refPoint(vec3 p){
    vec3 q=p-source; float d=dot(q.xz,vec2(.64,-.768375));
    return vec2(.5,.601852)+vec2(dot(q.xz,vec2(.768375,.64))*.713542,q.y*1.26852)/max(.01,d);
  }
`
const finish=new T.ShaderMaterial({
  defines:hasLightAtlas?{LIGHT_ATLAS:1}:{},
  uniforms:U,side:T.DoubleSide,vertexColors:true,extensions:{derivatives:true},
  vertexShader:`attribute vec3 finish; attribute vec2 surfaceUV; varying vec2 localUV; varying vec3 P,N,C,K;
  void main(){
    P=position; N=normal; C=color; K=finish; localUV=surfaceUV;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }`,
  fragmentShader:field+`
  varying vec3 P,N,C,K;
  uniform sampler2D reference,room,aoMap,volume;
  // Nine independent samples of the workshop surfaces. Leave a guard band
  // around each sample so the mip chain cannot bleed into adjacent tiles.
  uniform sampler2D surfaces,castMap;
  uniform samplerCube reflectedRoom;
  uniform mat4 lightVP;
  uniform vec3 ripple;
  uniform vec3 rippleTrail[3];
  #ifdef LIGHT_ATLAS
  uniform sampler2D projectionAtlas;
  // All three tiles encode forward depth in metres. Nearest filtering
  // preserves the discontinuity between a foreground post and a back wall.
  float layerDepth(vec2 p){
    return 16.*dot(texture2D(projectionAtlas,p).rg,vec2(1.,1./255.));
  }
  float visibleSurface(vec2 point,vec3 p){
    float z=dot((p-source).xz,vec2(.64,-.768375));
    float recorded=layerDepth(clamp(point,.001,.999)*vec2(1.,9./17.));
    float bias=.010+.003*z;
    return 1.-smoothstep(bias,bias+.064,z-recorded);
  }
  float occluder(vec2 uv,float distanceToLight){
    float width=.007+.012*distanceToLight;
    return smoothstep(-width,width,.02+width+layerDepth(uv)-distanceToLight);
  }
  float fireVisibility(vec3 p,vec3 lightPos,float tile){
    vec3 d=lightPos-p;
    if(d.x<.05)return 1.;
    vec2 uv=vec2(d.z,-d.y)/(6.*d.x);
    float edge=max(abs(uv.x),abs(uv.y));
    if(edge>.489)return 1.;
    uv=vec2(tile,9./17.)+(.5+uv)*vec2(.5,8./17.);
    vec2 tap=vec2(.00097,.00049);
    float a=occluder(uv+tap,d.x)+occluder(uv-tap,d.x);
    if(qualityLevel>1.5){
      tap=vec2(tap.y,-tap.x);
      a=.5*(a+occluder(uv+tap,d.x)+occluder(uv-tap,d.x));
    }
    return mix(a*.5,1.,smoothstep(.39,.489,edge));
  }
  #endif
  vec2 waterSlope(vec2 p,vec3 pulse){
    float elapsed=time-pulse.z;
    if(elapsed<0.||elapsed>4.8)return vec2(0.);
    vec2 off=p-pulse.xy;
    float radius=length(off),front=radius-.387*elapsed;
    float wave=sin(93.*front)+.34*sin(146.*front+elapsed*5.8);
    float packet=exp(-abs(front)*10.8-.79*elapsed)*smoothstep(0.,.06,elapsed);
    return off/max(.028,radius)*wave*packet;
  }

  uniform float cameraReady,skyClock,exposure;
  uniform vec3 climate;
  // Three ridgelines at different depths behind the window. The horizon follows
  // the eye rather than the window frame, even at the ends of the table.
  float cellNoise(vec2 p){
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float foliage(vec2 uv,float cells){
    float id=floor(uv.x*cells);
    float r=cellNoise(vec2(id,4.51));
    float branch=abs(fract(uv.x*cells)-.5);
    float h=(.28+.72*r)*(1.-2.*branch);
    // Serrated side branches vary with x only, keeping every crown attached.
    return h*.88 + .058*sin(31.*branch+r)+.037*sin(68.*branch+7.*r)+.026*sin(139.*branch+r);
  }
  float weatherLayer(vec2 p,float t,float snowy){
    float offset=cellNoise(vec2(floor(p.x),11.));
    p.y-=offset*4.;
    p.y+=t*(.75+.52*offset);
    vec2 cell=floor(p);
    float seed=cellNoise(cell);
    vec2 q=fract(p)-vec2(.2+.57*seed,.5);
    q.x+=snowy*.085*cos(.73*t+seed*45.);
    float f=length(q*mix(vec2(24.,3.7),vec2(13.,13.),snowy));
    return (1.-smoothstep(.05,1.,f))*smoothstep(.21,.83,seed);
  }
  vec3 landscape(vec3 eyeRay){
    vec2 ray=eyeRay.zy/max(.12,eyeRay.x);
    vec2 p=-ray+vec2(cameraPosition.z*.027,(cameraPosition.y-1.55)*.043);
    vec2 q=vec2(p.x*.10,.43);
    vec3 field=texture2D(tex,q).rgb-.5;
    float summit=.11+.143*exp(-4.8*pow(abs(p.x-.29),1.5))+.26*field.x+.092*field.y+.047*field.z;
    float hill=.036+.128*sin(p.x*3.7-.7)+.095*field.y+.041*field.z;
    float front=-.245+.082*sin(p.x*4.57+2.9)+.1*field.x;
    vec2 local=p+vec2(cameraPosition.z*.085,(cameraPosition.y-1.5)*.14);
    float nearLine=front+.163*foliage(local,14.)+.066*foliage(local,32.);
    vec3 air=texture2D(tex,p*vec2(.14,.58)+vec2(.0014*skyClock,0.)).rgb;
    float sun=exp(-3.86*length((p-vec2(-.28,.25))*vec2(1.,1.29)));
    vec3 sky=mix(vec3(.809,.853,.87),vec3(.194,.365,.534),smoothstep(.04,.95,p.y));
    sky+=.289*(air.r-.5)+.087*(air.g-.5)+sun*vec3(.36,.26,.153);
    float frost=smoothstep(.125,.245,p.y+.16*air.g-.07+.045*air.b);
    vec3 mountain=mix(vec3(.266,.411,.529)+.19*air.g,vec3(.839,.872,.887),.72*frost);
    float fog=smoothstep(.18,.81,air.r+.41*air.g-.21);
    vec3 view=mix(sky,mountain,1.-smoothstep(summit-.004,summit+.004,p.y));
    view=mix(view,vec3(.233,.344,.406)+vec3(.114,.125,.158)*air.g,1.-smoothstep(hill-.006,hill+.004,p.y));
    view+=.151*fog*exp(-abs(p.y-.02)*7.);
    view=mix(view,vec3(.069,.141,.16)+vec3(.08,.117,.112)*air.b+.069*fog,1.-smoothstep(nearLine-.005,nearLine+.005,p.y));
    view=mix(view,view*vec3(1.14,.806,.727)+sun*vec3(.248,.063,.016),climate.x);
    view=mix(view,view*vec3(.184,.258,.401)+vec3(.011,.022,.049),climate.y);
    if(climate.z>.5){
      float snow=step(1.5,climate.z);
      vec3 haze=mix(vec3(.36,.44,.5),vec3(.615,.675,.692),snow);
      view=mix(view,haze*(1.-.71*climate.y),.21+fog*.29);
      if(climate.z<2.5){
        vec2 uv=(P.zy-1.32*ray)*mix(vec2(11.,1.82),vec2(5.,5.),snow);
        uv.x+=uv.y*mix(.59,.24,snow);
        float v=skyClock*mix(9.7,1.35,snow);
        float flakes=weatherLayer(uv,v,snow);
        if(qualityLevel>.5)flakes+=.59*weatherLayer(uv*1.84+2.,v*1.34,snow);
        view+=vec3(.67,.794,.91)*flakes*(.265+.31*snow);
      }else view=mix(view,haze*(1.-.73*climate.y),.5);
    }
    return view;
  }

  varying vec2 localUV;
  vec3 sampleTile(vec2 cell,vec2 uv,vec3 mid){
    vec2 rep=1.-abs(2.*fract(uv*.5)-1.);
    vec2 p=(vec2(cell.x,2.-cell.y)+.031+.938*rep)/3.;
    vec3 raw=texture2D(surfaces,p,-.24).rgb*255./mid;
    return min(vec3(2.32),raw);
  }
  float shadeAt(vec2 c,float z){
    vec2 packedZ=texture2D(castMap,c).rg;
    return smoothstep(-.00062,.00062,dot(packedZ,vec2(1.,1./255.))-z);
  }
  float daylight(vec3 pos){
    vec3 a=(lightVP*vec4(pos,1.)).xyz*.5+.5;
    vec2 h=vec2(.00105,.00046);
    float visibility=shadeAt(a.xy,a.z);
    if(qualityLevel>.5){
    visibility*=2.;
    visibility+=shadeAt(a.xy+h,a.z)+shadeAt(a.xy-h,a.z);
    visibility+=shadeAt(a.xy+vec2(h.y,-h.x),a.z)+shadeAt(a.xy+vec2(-h.y,h.x),a.z);
    visibility/=6.;
    }
    return visibility;
  }
  // A gradient in object space, evaluated from the material itself.
  vec3 relief(vec3 base, float height){
    vec3 dx=dFdx(P),dy=dFdy(P);
    vec3 a=cross(dy,base),b=cross(base,dx);
    float det=dot(dx,a);
    vec3 gradient=dFdx(height)*a+dFdy(height)*b;
    vec3 offset=sign(det)*gradient/max(abs(det),.00000018);
    return normalize(base-offset/(1.+1.46*length(offset)));
  }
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
    vec3 original=texture2D(reference,point).rgb;
    vec3 closeUp=original;
    vec3 plate=texture2D(room,point).rgb;
    float visible=smoothstep(.0,.05,min(min(point.x,1.-point.x),min(point.y,1.-point.y)));
    visible*=smoothstep(.0,.25,dot(n,normalize(source-P)))*step(.0,dot((P-source).xz,vec2(.64,-.768375)));
    float viewChange=length(cameraPosition-source);
    float d=length(P-cameraPosition);
    #ifdef LIGHT_ATLAS
    if(visible>.0 && viewChange>.035){
      // Hide projection on newly revealed surfaces rather than stamping
      // the original foreground across the background when moving sideways.
      float uncovered=visibleSurface(point,P);
      visible*=mix(1.,uncovered,smoothstep(.035,.242,viewChange));
    }
    #endif
    vec4 f=texture2D(tex,uv*.46);
    vec4 m=texture2D(tex,uv*3.41);
    vec3 col=C;
    float metal=0.,glow=0.,glaze=0.,wet=0.,depth=.0;
    float grain=.85+.18*f.g+.12*m.g;
    vec3 patina=vec3(1.);
    float constEdge=K.z;
    if(mat<.5){ // smoke-stained clay
      patina=sampleTile(vec2(1,0),uv*vec2(.541,.57)+.061*f.rg,vec3(162,127,87));
      float soot=gauss((P.zy-vec2(3.72,1.11))*vec2(1.76,1.34))*step(-.06,P.x);
      grain=(.53+f.g*.43+.26*f.r+.223*m.g)*(1.-.81*soot);
      grain*=.74+.26*smoothstep(.104,.45,P.y+.18*f.g);
      float ash=smoothstep(2.29,3.32,P.y+.324*(f.g-.5));
      grain*=(1.-.196*ash)*(.92+.154*m.b);
      col*=mix(vec3(1.),vec3(.83,.829,.868),ash);
      depth=.0056;
    }else if(mat<1.5){
      vec2 slabs=uv*.403+.059*f.rg;
      patina=sampleTile(vec2(2,0),mat2(.976,.217,-.217,.976)*slabs,vec3(111,94,77));
      grain=.655+.39*f.r+.148*f.b+.125*m.g;
      grain*=.70+.30*smoothstep(.25,.8,patina.g);
      float crevice=1.-smoothstep(.28,.82,patina.g+.156*(m.r-.5));
      grain*=1.-.19*crevice;
      depth=.0122;
      // Water darkens individual pores and polishes only the upper faces.
      float damp=gauss((P.xz-vec2(-4.694,2.68))*vec2(.955,1.425));
      float film=smoothstep(.36,.73,damp+f.r*.45+m.g*.20-.35);
      glaze=.4*film*(1.-crevice);
      col*=mix(vec3(1.),vec3(.72,.789,.825),film);
    }else if(mat<2.5){ // sawn timber with object-local grain direction
      bool heart=fract(constEdge)>.48;
      vec2 coord=localUV*vec2(1.22,.75)+.012*f.rg;
      patina=heart?sampleTile(vec2(2),coord,vec3(100,65,46)):sampleTile(vec2(0),coord,vec3(93,60,41));
      grain=.67+.37*f.r+.16*m.g+.141*f.g;
      if(qualityLevel>.5 && d<3.7){
        float detail=texture2D(tex,coord*vec2(5.43,.52)).g-.5;
        grain*=1.+detail*.287*(1.-smoothstep(1.48,3.7,d));
      }
      depth=.00345;
    }else if(mat<3.5){
      metal=.93;depth=.00092;
      patina=sampleTile(vec2(2,1),uv*1.72+f.rg*.025,vec3(81,73,67));
      float rust=smoothstep(.52,.732,.51*f.r+.19*m.g+.24*f.b+.06*m.b);
      grain=(.84+.32*f.r+.11*m.b)*(1.-.28*rust);
      col*=mix(vec3(1.),vec3(1.26,.798,.51),rust);
      metal*=1.-.8*rust;
    }else if(mat<4.5){
      patina=sampleTile(vec2(0,2),uv*1.67+.025*f.rg,vec3(109,95,82));
      grain=.65+.42*f.r+.25*m.g;
      depth=.0053;
    }else if(mat<5.5){
      glow=1.;
      if(P.x< -8.04){
        grain=.55+.65*smoothstep(.46,2.49,P.y)+.147*f.r;
        grain*=.868+.238*f.g+.19*(m.a-.5);
      }else grain=.82+.19*f.r+.118*sin(187.*P.y)*sin(187.*P.y)+.065*sin(time*3.34+f.r);
    }else if(mat<6.5){
      metal=.18;wet=1.;
      vec2 delta=waterSlope(P.xz,ripple);
      delta+=waterSlope(P.xz,rippleTrail[0])*.95;
      if(qualityLevel>.5)delta+=waterSlope(P.xz,rippleTrail[1])*.95+waterSlope(P.xz,rippleTrail[2])*.90;
      vec2 current=texture2D(tex,uv*vec2(.86,1.07)+vec2(time*.036,-time*.061)).rg-.5;
      vec2 capillary=texture2D(tex,uv.yx*vec2(1.2,.74)-vec2(time*.017,time*.027)).gr-.5;
      delta=delta*.31+current*.039+capillary*.021;
      n=normalize(n+vec3(delta.x,.0,delta.y));
    }else if(mat<7.5){
      grain=.56+.61*m.b+.326*f.g+.13*(m.a-.5);
      grain*=.914+.086*sin(localUV.y*1331.-localUV.x*115.);
      depth=.0012;
    }else if(mat<8.5){
      patina=sampleTile(vec2(1,2),uv*2.7,vec3(53,49,48));
      float seams=1.-smoothstep(.45,1.29,patina.r);
      grain=(.15+.96*seams+.33*m.g)*intensity;
      glow=1.;depth=.002;
    }else if(mat<9.5){
      vec2 d=localUV-.5;
      patina=sampleTile(vec2(1,1),localUV,vec3(142,98,62));
      grain=(.66+.24*f.g+.31*m.g)*(.43+.57*smoothstep(.125,.269,length(d)));
      depth=.0021;
    }else if(mat<10.5){
      patina=sampleTile(vec2(1,2),uv*2.91,vec3(53,49,48));
      float ember=(1.-smoothstep(.22,.61,patina.g))*(.48+.6*m.g)*intensity;
      col+=vec3(1.,.169,.08)*ember;
      grain=.755+.384*m.g;
      depth=.005;
    }else if(mat<11.5){ // ridges of live bark
      patina=sampleTile(vec2(0,1),localUV,vec3(85,62,48));
      grain=.63+.43*f.r+.16*m.b;
      depth=.0077;
    }else if(mat<12.5){ // hand-thrown, double fired stoneware
      glaze=.76;
      float freckles=smoothstep(.67,.815,m.b+m.a*.134);
      float baseBand=1.-smoothstep(.052,.09,localUV.y+.027*f.g);
      col=mix(col,vec3(.38,.245,.15),baseBand);
      glaze*=1.-baseBand;
      grain=(.71+.39*f.r+.23*m.g)*(1.-.328*freckles);
      grain+=.048*sin(186.*localUV.y+f.r*9.);
      grain+=.166*smoothstep(.88,.95,localUV.y);
      depth=.00054;
    }else if(mat>13.5){
      metal=.91;depth=.00019;
      grain=.884+.21*m.g+.097*f.g;
      col*=.9+.121*sin(8.*P.x+38.*f.g+3.*m.r);
    }else{
      grain=.7+.47*f.r+.157*m.g;
      depth=.0004;
    }
    float height=depth*(dot(patina,vec3(.22,.66,.12))+.416*grain);
    vec3 geometric=n;
    n=relief(n,height);
    col*=mix(vec3(1.),patina,mat>7.5&&mat<8.5?.073:.855);
    float key=daylight(P+geometric*.0068);
    float flutter=clamp(.43+.181*sin(8.9*time)+.231*sin(5.6*time+.7)+.106*cos(time*15.1)+gust*.32,.02,.98);
    vec3 lowFlame=fire+vec3(-.08,.357,-.057);
    vec3 highFlame=fire+vec3(-.08,.64,.072);
    vec3 lf=fire-P;float dist=length(lf);vec3 l=lf/max(.02,dist);
    vec3 plume=mix(lowFlame,highFlame,flutter)-P;
    float flickerShadow=1.;
    #ifdef LIGHT_ATLAS
    if(qualityLevel>.5 && dist<4.8){
      vec3 receiver=P+.014*geometric;
      float sh=mix(fireVisibility(receiver,lowFlame,.0),fireVisibility(receiver,highFlame,.5),flutter);
      flickerShadow=mix(.26+.74*sh,1.,smoothstep(3.45,4.8,dist));
    }
    #endif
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
    lit+=vec3(.91,.18,.117)*hot*1.93*intensity*(.48+.52*flickerShadow);
    float fireWash=max(0.,dot(n,normalize(plume)))/(1.+dot(plume,plume)*1.49);
    lit+=(vec3(.556,.391,.84)+vec3(.24,.135,.05)*flutter)*fireWash*intensity*flickerShadow;
    lit+=vec3(.101,.112,.187)*intensity*flickerShadow/(1.+.694*dist*dist);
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
    vec3 sunDir=normalize(vec3(-5.3,8.6,2.37));
    float pool=gauss((P.xz-vec2(-3.844,3.112))*vec2(.55,.62));
    float shelf=gauss((P.xy-vec2(-1.95,1.94))*vec2(1.34,2.))*(1.-smoothstep(.41,.85,P.z));
    lit*=.686+.214*key;
    lit+=vec3(.46,.509,.613)*key*max(0.,dot(n,sunDir))*(.328+pool*.85+shelf*.9);
    lit+=vec3(.32,.266,.187)*max(0.,dot(n,normalize(vec3(-2.5,2.65,1.62)-P)))*shelf;
    col=col*grain*lit*oc;
    // The reference colours are baked in world space. Only surfaces facing the
    // survey camera receive them. Hidden faces use the same material palette.
    float map=K.y;
    // Hold on to colour near the entry. Release the finest details
    // faster on nearby surfaces whose viewing direction changes rapidly.
    float angularLoss=1.-sat(dot(normalize(source-P),v));
    float displacement=viewChange*(1.+1.36*smoothstep(.009,.28,angularLoss));
    float alignment=1.-smoothstep(.055,2.04,displacement);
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
    float survey=visible*(1.-smoothstep(.041,1.472,displacement))*.955;
    float core=gauss((r-vec2(.789,.616))*vec2(22.,6.2));
    survey*=1.-smoothstep(.12,.62,core)*smoothstep(.18,.42,P.y);
    original*=vec3(1.,1.025,1.045);
    col=mix(col,original,survey);
    // Retain the moving light over the fixed photographic colour at the door.
    col+=vec3(.13,.112,.247)*fireWash*(intensity*flickerShadow-.76)*survey;
    vec3 refl=reflect(-v,n);
    float glint=pow(max(dot(refl,l),0.),26.);
    float cool=pow(max(dot(refl,sky),0.),22.);
    float indirect=(.12+.88*ao)*(1.-.94*survey);
    col+=metal*indirect*(vec3(.432,.54,.66)*cool+vec3(.79,.37,.24)*glint*intensity/(1.+.52*dist*dist));
    col+=metal*indirect*(vec3(.135,.167,.24)*smoothstep(.53,.87,dot(refl,window)));
    col+=metal*indirect*vec3(.086,.137,.173)*pow(1.-sat(dot(n,v)),3.);
    if(cameraReady>.5 && (metal+wet+glaze)>.02){
      // Parallax-correct the static reflection against the room bounds.
      vec3 nearSide=(vec3(-8.15,.014,.098)-P)/refl;
      vec3 farSide=(vec3(-.09,3.33,8.5)-P)/refl;
      vec3 side=max(nearSide,farSide);
      float t=max(.01,min(min(side.x,side.y),side.z));
      vec3 dir=P+refl*t-vec3(-4.52,1.29,2.49);
      vec3 env=textureCube(reflectedRoom,dir,wet>.5?.28:glaze>.0?1.18:2.54).rgb;
      float fresnel=pow(1.-sat(dot(n,v)),4.);
      float amount=wet*(.52+.46*fresnel)+glaze*(.187+.525*fresnel)+metal*(.268+.35*fresnel);
      col=mix(col,env*vec3(.94,1.03,1.195),sat(amount)*indirect);
      float p=pow(max(0.,dot(refl,window)),76.);
      col+=vec3(.55,.663,.84)*p*glaze*indirect;
      col+=vec3(.88,.39,.086)*glaze*pow(max(0.,dot(refl,normalize(vec3(-1.49,2.,7.67)-P))),59.)*indirect;
      col+=vec3(.32,.46,.57)*fresnel*(glaze*.414+wet*.29)*indirect;
      float liveReflection=pow(max(.0,dot(refl,normalize(plume))),mix(42.,88.,wet));
      col+=vec3(.535,.432,.963)*liveReflection*intensity*(.2+.8*indirect)*(wet+glaze*.39)*flickerShadow;
      if(wet>.5){
        // Ripple slopes deform the reflected window as well as its thin trim.
        float glimmer=pow(max(.0,dot(refl,sky)),86.);
        col+=vec3(.33,.387,.51)*glimmer*indirect;
        col+=vec3(.018,.04,.044)*fresnel;
      }
    }
    if(mat>3.5&&mat<4.5){
      float red=gauss((P.xz-vec2(-.52,3.71))*vec2(1.86,1.92));
      col+=vec3(.24,.047,.027)*red*intensity*(1.-survey)*max(0.,dot(n,l));
    }
    if(mat>9.5&&mat<10.5)col+=vec3(.32,.042,.014)*(1.-smoothstep(.26,.82,patina.g))*intensity*(1.-survey);
    col+=vec3(.083,.03,.011)*(intensity-.76)*hot*2.;
    col=mix(col,C*grain,glow*(1.-survey*.84));
    col=mix(col,vec3(.139,.163,.19),smoothstep(2.,12.,d)*.111);
    // Narrow pool of cool light entering above the workbench.
    vec3 shaftDir=normalize(vec3(.76,-2.8,1.35));
    vec3 offset=cameraPosition-vec3(-4.53,3.41,1.84);
    vec3 span=-v+dot(v,shaftDir)*shaftDir;
    vec3 root=offset-dot(offset,shaftDir)*shaftDir;
    float t=-dot(span,root)/max(.005,dot(span,span));
    float fade=smoothstep(-.6,.87,t)*smoothstep(-.6,.81,d-t);
    vec3 along=root+t*span;
    float scatter=exp(-dot(along,along)*2.03)*fade;
    if(qualityLevel>1.5 && scatter>.012){
      vec3 hazeP=cameraPosition-v*t;
      float hazeNoise=texture2D(tex,hazeP.xz*.121+vec2(time*.005,.031*hazeP.y)).r;
      scatter*=.65+.72*hazeNoise;
    }
    col+=vec3(.056,.086,.118)*scatter*(1.-survey*.79);
    // Keep the lamps warm while the outdoor fill cools towards evening.
    float fill=(1.-glow)*(.52+.48*smoothstep(1.,4.,dist));
    col*=mix(vec3(1.),vec3(1.12,.93,.806),climate.x*fill);
    col*=mix(vec3(1.),vec3(.46,.583,.788),climate.y*fill);
    if(mat>4.5 && mat<5.5 && P.x< -8.04)col=landscape(v)*(.947+.077*f.r);
    gl_FragColor=vec4(col*exposure,1.);
  }`})

// Static mesh batches. Round the edges of the boards and stones before baking.
let P=[],N=[],C=[],K=[],UV=[],idx=[]
const obstacles=[]
const aabb=(x,z,w,d)=>obstacles.push([x-w/2,z-d/2,x+w/2,z+d/2])
const mat4=new T.Matrix4(), m3=new T.Matrix3(),rot=new T.Quaternion(),up=new V(0,1,0),one=new V(1,1,1),vert=new V(),norm=new V()
function batch(){
  if(!idx.length)return
  const mesh=new T.BufferGeometry()
  for(const [a,b] of [['position',P],['normal',N],['color',C],['finish',K]])mesh.setAttribute(a,new T.Float32BufferAttribute(b,3))
  mesh.setAttribute('surfaceUV',new T.Float32BufferAttribute(UV,2))
  UV=[];mesh.setIndex(idx);mesh.computeBoundingSphere();scene.add(new T.Mesh(mesh,finish))
  P=[];N=[];C=[];K=[];idx=[]
}
function add(g,x,y,z,col,style=2,map=0,angles=null,axis=0){
  if(P.length>185000)batch()
  let start=P.length/3
  if(angles?.isQuaternion)rot.copy(angles)
  else rot.setFromEuler(new T.Euler(...(angles||[0,0,0]),'YXZ'))
  mat4.compose(new V(x,y,z),rot,one);m3.setFromMatrix4(mat4)
  const {position:p,normal:n}=g.attributes
  const sourceUV=g.attributes.uv,ox=Math.sin(13*x+3*z+y)*1.31,oy=Math.cos(5*x-z*3+y)*1.32
  for(let j=0;j<p.count;j++){
    const px=p.getX(j),py=p.getY(j),pz=p.getZ(j)
    if(style===9)UV.push(.5+px/(Math.abs(x+3.743)<.05?.984:.711),.5-pz/(Math.abs(x+3.743)<.05?.984:.711))
    else if((style===11||style===12||style===7)&&sourceUV)UV.push(sourceUV.getX(j),sourceUV.getY(j))
    else if(axis===1)UV.push(ox+py+pz*.53,oy+px)
    else if(axis===2)UV.push(ox+py+px*.53,oy+pz)
    else UV.push(ox+px+pz*.824,oy+py)
    vert.fromBufferAttribute(p,j).applyMatrix4(mat4)
    norm.fromBufferAttribute(n,j).applyMatrix3(m3)
    P.push(vert.x,vert.y,vert.z);N.push(norm.x,norm.y,norm.z)
    C.push((col>>16)/255,(col>>8&255)/255,(col&255)/255);K.push(style,map,axis+Math.abs(ox)*.74)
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
  add(g,x,y,z,c,t,map,angles,h>=Math.max(w,d)?0:w>d?1:2)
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
  const g=new T.IcosahedronGeometry(1,w>.04?1:0)
  if(w>.04){
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),k=p.getZ(i)
      const scale=1+.19*Math.sin(12*u+17*v+38*k+81*x)*Math.cos(7*k+31*z)
      p.setXYZ(i,u*scale,v*scale,k*scale)
    }
    g.computeVertexNormals()
  }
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
// Local sweep surfaces keep the strands, tree rings and chipped edges intact
// when seen in silhouette. UV coordinates run around and along each surface.
function patch(cols,rows,sample){
  const p=[],uv=[],faces=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,v=j/rows,k=j*(cols+1)+i
    const [x,y,z,a=u,b=v]=sample(u,v,i,j)
    p.push(x,y,z);uv.push(a,b)
    if(i&&j)faces.push(k-cols-2,k-cols-1,k-1,k-1,k-cols-1,k)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(faces);g.computeVertexNormals();return g
}
function cord(points,r,closed=false,finishColor=0xac865d){
  const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)),closed)
  const length=curve.getLength(), divisions=Math.ceil(length/.008)
  const path=curve.getSpacedPoints(divisions),frame=curve.computeFrenetFrames(divisions,closed)
  const turns=Math.max(1,Math.round(length/.085))
  const mesh=patch(15,divisions,(s,t,i,j)=>{
    const a=s*tau,phase=tau*(3*s-turns*3*t)
    const width=r*(.91+.14*Math.cos(phase)-.022*Math.sin(phase*2.))
    const v=path[j].clone().addScaledVector(frame.normals[j],Math.cos(a)*width).addScaledVector(frame.binormals[j],Math.sin(a)*width)
    return [v.x,v.y,v.z,s,t*length]
  })
  add(mesh,0,0,0,finishColor,7)
}
function splitStone(x,y,z,w,h,d,c,map,rot){
  const dims=[w*.5,h*.5,d*.5],round=.027
  const g=new T.BoxGeometry(w,h,d,10,6,7),p=g.attributes.position
  const seed=x*937+y*8+z*76
  for(let i=0;i<p.count;i++){
    const v=[p.getX(i),p.getY(i),p.getZ(i)]
    const center=v.map((a,j)=>clamp(a,-dims[j]+round,dims[j]-round))
    const q=v.map((a,j)=>a-center[j]),len=Math.hypot(...q)
    const n=Math.sin(seed+63*v[0]+114*v[1]-89*v[2])*Math.sin(99*v[0]-54*v[1]+131*v[2]-seed)
    const weather=round+.0053*n-.015*Math.pow(Math.max(0,n),5)
    p.setXYZ(i,...center.map((a,j)=>a+q[j]*weather/len))
  }
  g.computeVertexNormals()
  add(g,x,y,z,c,4,map,rot)
}
function bole(x,z,R,H){
  const phase=x*11,segments=154
  function radius(a,t){
    return R*(1.+.068*(1.-t)+.021*Math.sin(5*a+phase)+.013*Math.cos(9*a)+.009*Math.sin(19*a-2.*t)+.011*Math.cos(48*a+1.63*t)+.009*Math.sin(58*a+t))
  }
  const bark=patch(segments,12,(s,t)=>{
    const a=s*tau,r=radius(a,t)
    return [r*Math.sin(a),t*(H-.006+.004*Math.sin(16*a)),r*Math.cos(a),s*5.7,t*1.23]
  })
  add(bark,x,0,z,0x73513b,11,3)
  const top=patch(segments,4,(s,t,i,j)=>{
    const a=s*tau
    const r=radius(a,1)*[1,.976,.954,.795,0][j]
    return [r*Math.sin(a),H+[-.021,-.003,0,0,0][j],r*Math.cos(a)]
  })
  add(top,x,0,z,0x997353,9,1)
  for(let k=0;k<13;k++){
    const a=phase+k*2.4+Math.sin(k*.9)*.32,base=R*(.48+.21*Math.cos(k*4.4)),span=R*.98-base
    const crack=patch(1,13,(s,t,i,j)=>{
      const r=base+t*span,off=(s-.5)*(.001+t*t*.008)+.003*Math.sin(j*1.22+k*6.)+.0025*Math.cos(j*5.4)
      return [Math.sin(a)*r+off*Math.cos(a),H+.00065,Math.cos(a)*r-off*Math.sin(a)]
    })
    add(crack,x,0,z,0x1d1716,13)
  }
}
function pin(x,y,z,r,c=iron,alongZ=true){
  const g=new T.SphereGeometry(r,9,6)
  g.scale(alongZ?1:.47,1,alongZ?.47:1)
  add(g,x,y,z,c,3)
}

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
  for(const f of [.08,.18,.81,.91]){
    cyl(x,h*f,z,r*1.085,r*1.085,h*.043,iron,3,map,null,seg*2)
    for(let i=0;i<7;i++){
      const a=i*tau/7
      pin(x+r*1.086*Math.sin(a),h*f,z+r*1.086*Math.cos(a),.009,0x6b5b44,Math.abs(Math.cos(a))>.65)
    }
  }
  cyl(x,h+.008,z,r*.99,r*.99,.022,oak,2,map)
  for(let j=-3;j<=3;j++)box(x+j*.276*r,h+.019,z,.003,.002,1.977*r*Math.sqrt(1-(j*.276)**2),0x2d211c,2)
  shade(x,z,r*1.85,r*1.78);aabb(x,z,r*2,r*2)
}
function jar(x,y,z,s,c){
  const profile=[[0,0],[.523,0],[.57,.014],[.578,.077],[.641,.114],[.71,.166],[.777,.293],[.817,.539],[.82,.775],[.78,.955],[.694,1.106],[.53,1.219],[.393,1.306],[.352,1.397],[.344,1.523],[.359,1.583],[.399,1.607],[.411,1.636],[.405,1.676],[.372,1.7],[.309,1.7],[.291,1.66],[.287,1.451],[.29,1.29],[0,1.133]]
  const g=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a*s,b*s)),z<.35?40:18)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const h=p.getY(i)/s,a=Math.atan2(p.getZ(i),p.getX(i))
    const off=1+.008*Math.sin(a*4.+x*11.)+.009*Math.cos(3*a-2*h+z*9.)
    p.setXYZ(i,p.getX(i)*off,p.getY(i)*(1+.004*Math.cos(a*3.+z)),p.getZ(i)*off)
    g.attributes.uv.setY(i,h/1.7)
  }
  g.computeVertexNormals();add(g,x,y,z,c,12)
  if(z<.35){
    for(const [h,r,tone] of [[.137,.678,0x624631],[1.468,.35,0xa08054],[1.536,.352,0x71513a]]){
      add(new T.TorusGeometry(s*r,s*.011,5,36),x,y+h*s,z,tone,3,0,[pi/2,0,0])
    }
    cyl(x,y+s*1.391,z,.285*s,.28*s,.002,0x15110d,13)
  }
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
batch()
for(const x of [-3.373,-6.65]){
  box(x,2.92,4.32,.165,.198,8.61,ebony,2,0,.009)
  for(const z of [1.29,7.6])post(x,z,3.07,.207,x>-4&&z<2?1:0)
}
batch()
// Rope coiled on a peg, with a bound end and a few loose fibres.
bar([-3.37,2.041,1.37],[-3.37,2.046,1.55],.019,iron,3)
for(let j=0;j<4;j++){
  const pts=[]
  for(let k=0;k<24;k++){
    const a=k/24*tau
    pts.push([-3.365+.019*Math.cos(j*3.)+Math.sin(a)*(.112+.014*j-.055*Math.cos(a)),2.046-(1.-Math.cos(a))*(.305+j*.024),1.423+.025*j+.018*Math.sin(a)])
  }
  cord(pts,.012,true,[0xa98556,0xbda171,0x80623f,0xa58254][j])
}
for(let j=0;j<6;j++)add(new T.TorusGeometry(.054,.004,6,25),-3.368,1.986+j*.008,1.465,0x795e38,7,0,[pi*.5,0,0])
batch()
bar([-6,2.27,1.37],[-2.83,2.27,1.37],.03,oak,2)
for(const x of [-4.42,-3.84,-3.61,-3.16,-2.98]){
  loop(x,2.205,1.4,.048,.072,.008,iron,0,16,3)
  for(const s of [-1,1])bar([x,2.16,1.4],[x+s*.077,1.74+roll(.17),1.42],.012,iron)
}
bar([-2.19,2.39,1.18],[-.075,2.39,1.18],.028,oak,2)
for(const x of [-1.94,-1.29,-.27])bar([x,2.37,1.18],[x,2.98,1.27],.008,rope,7)
cord([[-1.29,2.394,1.18],[-1.29,2.18,1.18],[-1.287,1.83,1.187],[-1.344,1.717,1.197],[-1.356,1.532,1.19],[-1.312,1.462,1.173],[-1.247,1.523,1.162],[-1.239,1.68,1.159],[-1.29,1.825,1.165]],.012)
cord([[-1.297,1.826,1.168],[-1.316,1.757,1.154],[-1.308,1.452,1.143],[-1.292,1.212,1.128],[-1.294,.974,1.124]],.009)
for(const y of [2.368,1.813,1.794,.996])for(let i=0;i<3;i++)add(new T.TorusGeometry(y>2?.03:.018,.004,5,18),-1.293,y+i*.007,y<1.1?1.124:1.178,0x906039,7,0,[pi*.5,.03,.13])
for(let i=0;i<18;i++)bar([-1.294+roll(.012),.981,1.124+roll(.01)],[-1.295+roll(.034),.93+roll(.05),1.124+roll(.037)],.0018,0xab8c5c,7,0,.00042,4)

batch()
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
  jar(x,1.819,.178,.115,0x456a66)
  // Fold and bend each leaf along its midrib.
  for(let j=0;j<29;j++){
    const a=j*2.399+x,h=.151+rnd()*.217,r=.046+rnd()*.084
    const start=new V(x+roll(.042),1.981,.173+roll(.043)),H=.039+h*.4
    const stem=start.clone().add(new V(Math.cos(a)*r*.39,H,Math.sin(a)*r*.39))
    bar(start.toArray(),stem.toArray(),.0026,0x473e25,2,0,.0018,4)
    const leaf=patch(4,8,(u,t)=>{
      const w=(2*u-1)*.025*Math.pow(Math.sin(pi*t),.69)
      const R=t*r
      return [Math.cos(a)*R-Math.sin(a)*w,(h-H)*t+.039*Math.sin(t*pi)-Math.abs(w)*.39,Math.sin(a)*R+Math.cos(a)*w]
    })
    add(leaf,stem.x,stem.y,stem.z,[0x395533,0x283f31,0x477046,0x495e32,0x253c2b][j%5],13)
  }
}
for(const [j,x] of [-2.17,-1.98,-1.71,-1.52].entries()){
  const s=[.047,.056,.054,.049][j]
  cyl(x,1.821,.284,s*.92,s*.77,.008,0x372019,2,0,null,30)
  jar(x,1.825,.284,s,0xd2c4a1)
}
// Small copper fittings on the cedar cabinet. Unpainted carved frame.
for(const s of [-1,1]){
  const x=-1.84+s*.141
  for(const y of [1.889,2.098]){
    box(x,y,.273,.058,.024,.008,0x855f30,3,0,.003)
    for(const sign of [-1,1])pin(x+sign*.016,y,.28,.004,0xc3a26e)
  }
  add(new T.TorusGeometry(.015,.0024,6,24),-1.84+s*.024,1.951,.29,0xae8248,3)
  for(let i=0;i<6;i++)box(-1.84+s*(.033+.04*i),2.169,.25,.023,.045,.096,wood,2,0,.003)
}
for(let i=0;i<2;i++)for(let j=0;j<17;j++){
  const dx=(j-8)*.026
  box(-1.84+dx,2.267+i*.008+.018*(dx/.23)**2,.168,.026,.013,.313,0x48342a,2,1,.003,[.08,0,dx*.355])
}
for(let i=0;i<3;i++){
  const x=-1.84+(i-1)*.14
  box(x,2.282,.183,.019,.042,.193,0x614431,2,0,.002)
}
for(const x of [-2.32,-1.32]){
  box(x,1.642,.053,.084,.343,.065,oak,2,1,.01)
  for(const h of [1.512,1.72])pin(x,h,.088,.011,iron)
}
for(let i=0;i<9;i++)pin(-2.422+i*.15,1.784,.353,.0055,0x685133)
batch()
for(let i=0;i<9;i++)box(-1.07+roll(.46),.422,.33+roll(.29),.066,.88+roll(.32),.051,tint(),2,0,.006,[.29,0,roll(.43)])
box(-.412,.4,.71,.65,.116,.56,wood,2,0,.014)
for(const x of [-.66,-.171])for(const z of [.51,.914])box(x,.207,z,.061,.414,.062,ebony)
bar([-.186,2.231,.24],[-.186,2.231,2.813],.022,oak,2)
for(const z of [1.21,2.27])bar([-.201,2.224,z],[-.212,1.922,z],.008,rope,7)
for(const [z,c] of [[1.21,0x242418],[2.27,0xa8743d]]){
  for(let i=0;i<172;i++){
    const a=rnd()*tau,rad=Math.sqrt(rnd())
    bar([-.21+Math.sin(a)*.019,2.064,z+Math.cos(a)*.019],[-.237+Math.sin(a)*rad*.114,1.203+roll(.09),z+Math.cos(a)*rad*.178],.0036,pick([c,c,c,0x81603b,0x584025]),7,0,.0087,5)
  }
  for(const y of [1.846,1.795]){
    for(let k=-2;k<=2;k++)add(new T.TorusGeometry(.053-.153*(y-1.846),.0046,5,22),-.216,y+k*.008,z,0xad8d58,7,0,[pi*.5,0,.02])
  }
  for(let j=0;j<31;j++){
    const a=j*2.4
    bar([-.213+Math.sin(a)*.029,1.799,z+Math.cos(a)*.047],[-.243+Math.sin(a)*.118,1.212+roll(.135),z+Math.cos(a)*.186],.0036,c,7,0,.001,4)
  }
}
// A tapered pail made of individual staves, with hoops and an arched bail.
const bucketZ=1.763
cyl(-.249,1.571,bucketZ,.135,.135,.021,ebony,2,1)
for(let j=0;j<20;j++){
  const a=j*tau/20
  const slat=patch(4,2,(s,t)=>{
    const R=.142-.026*t,theta=a+(s-.5)*tau*.0492
    return [R*Math.sin(theta),t*.425,R*Math.cos(theta)]
  })
  add(slat,-.249,1.556,bucketZ,[0x89552f,0xb58148,0x8d5933,0xa57345][j%4],2,1)
}
for(const y of [1.582,1.778,1.953]){
  const radius=.146-.062*(y-1.56)
  add(new T.CylinderGeometry(radius,radius,.02,42,1,true),-.249,y,bucketZ,0x432c20,3)
  for(const h of [-.009,.009])add(new T.TorusGeometry(radius,.0026,5,44),-.249,y+h,bucketZ,0x68482a,3,0,[pi*.5,0,0])
}
add(new T.TorusGeometry(.117,.006,7,36),-.249,1.979,bucketZ,oak,2,0,[pi*.5,0,0])
cord([[-.25,1.948,1.644],[-.25,2.066,1.656],[-.248,2.127,1.768],[-.25,2.062,1.873],[-.25,1.943,1.886]],.008)
cord([[-.25,2.124,1.767],[-.21,2.246,1.778],[-.171,2.24,1.778],[-.201,2.165,1.762]],.008)
box(-.712,.467,2.035,.723,.586,1.47,0x372017,2,1,.016)
for(let j=0;j<5;j++)box(-.744+j*.005,.193+.126*j,2.04,.775,.123,1.43,tint(),2,1,.009)
box(-.726,.757,2.223,.79,.074,1.303,0x754c37,2,1,.01,[.251,0,0])
for(const z of [1.45,2.527]){
  box(-.757,.116,z,1.16,.13,.15,oak,2,1,.012)
  box(-1.16,.536,z,.1,.903,.087,wood,2,1,.009,[.08,0,0])
  for(const y of [.275,.715])bar([-1.193,y,z],[-1.225,y,z],.023,iron)
}
for(const h of [.237,.626]){
  box(-1.154,h,2.005,.046,.056,1.392,0x573825,2,1,.007)
  for(let k=0;k<7;k++)pin(-1.181,h,1.391+.206*k,.0105,iron,false)
}
for(const x of [-.42,-.981]){
  box(x,.442,2.789,.064,.607,.028,0x3d2921,2,1,.004)
  for(let j=0;j<5;j++)pin(x,.217+.117*j,2.812,.011,0x453423)
}
for(let i=0;i<12;i++){
  const y=.023+.004*roll(1)
  box(-1.2-roll(.421),y,2.19+roll(.91),.057,.047,.311+roll(.19),tint(),2,0,.003,[roll(.112),roll(.72),roll(.334)])
}
shade(-.77,2.065,.938,1.36);aabb(-.754,2,1.032,1.53);aabb(-.42,.73,.654,.566);aabb(-1.07,.314,.573,.37);aabb(-1.29,1.18,.03,.03)
batch()
// Low, recessed hearth and masonry. An open flue hangs from the rafters.
for(const z of [3.164,4.242]){
  for(let j=0;j<3;j++)for(let i=0;i<3;i++){
    splitStone(-.175-i*.342,.081+j*.162,z+roll(.013),.344,.165,.215,
      pick([0x645552,0x554d47,0x594a45,0x72685f]),3,[roll(.02),roll(.032),roll(.031)])
  }
  shade(-.52,z,.91,.24)
}
for(let i=0;i<5;i++)for(let j=0;j<3;j++)splitStone(-.12,.077+i*.15,3.32+j*.379,.174,.153,.379,0x302628,0,[0,roll(.031),roll(.02)])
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
// Drifts of slate, ash and clinker collect around the threshold.
for(let i=0;i<429;i++){
  const x=-.93+roll(.744),z=3.71+roll(1.627)
  if(x> -1.035&&Math.abs(z-3.71)>.42)continue
  const h=x> -1.007?.125:.008,s=.005+rnd()**2*.026
  rock(x,h+roll(.012),z,s*1.2,.57*s,.73*s,pick([0x766c67,0x554c4a,0xb6aaa2,0x493e3b,0x30231e]),4)
}
for(let i=0;i<69;i++){
  const a=rnd()*tau,r=.125+rnd()*.252
  rock(-.58+Math.sin(a)*r,.138+rnd()*.043,3.711+Math.cos(a)*r,.037,.031,.033,pick([0x403335,0x594c45,0x928581,0x543739]),10)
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
batch()
// Workbench and heavy turned stump in the near left foreground.
const ax=-3.743,az=3.396
bole(ax,az,.48,.506)
aabb(ax,az,.925,.925);shade(ax,az,.87,.844,.96)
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
{
  const ribbon=new T.BoxGeometry(.869,.045,.036,60,1,1)
  const p=ribbon.attributes.position
  for(let j=0;j<p.count;j++){
    const u=p.getX(j)/.869+.5
    p.setXYZ(j,p.getX(j),p.getY(j)+.04*(u-.42)**2,p.getZ(j)+.036*u)
  }
  ribbon.computeVertexNormals()
  add(ribbon,ax+.008,.932,az-.028,0x869eab,14,1)
}
function benchProps(x,y,z,ang){
  let s=Math.sin(ang),c=Math.cos(ang)
  bar([x,y,z],[x+s*.45,y,z+c*.45],.018,oak,2)
  box(x,y+.017,z,.189,.071,.066,iron,3,1,.009,[0,ang,0])
}
benchProps(-3.49,.538,3.732,.46)
for(let i=0;i<96;i++){
  const a=rnd()*tau,r=.215+.063*rnd()
  const s=.0015+rnd()**3*.009
  rock(ax+Math.sin(a)*r,.509,az+Math.cos(a)*r,s,s*.34,s*1.79,pick([0x362c25,0x756c62,0x918278,0x4a433f]),3)
}
for(let i=0;i<2;i++)bar([-4.006,.522,3.449+i*.061],[-3.818,.526,3.791],.012,iron)
bole(-4.666,3.308,.34,.57)
shade(-4.666,3.308,.61,.64);aabb(-4.66,3.31,.57,.57)
benchProps(-4.593,.603,3.399,-1.9)
const tubX=-4.664,tubZ=2.237
box(tubX,.371,tubZ,1.81,.667,.668,0x41342a,3,1,.016)
box(tubX,.711,tubZ,1.77,.016,.64,0x10181c,6,0,.003)
for(const v of [-1,1]){
  box(tubX,.728,tubZ+.334*v,1.89,.085,.048,0x695544,3,1,.008)
  box(tubX+.921*v,.728,tubZ,.054,.085,.71,0x635143,3,1,.009)
}
for(let i=0;i<6;i++){
  const x=tubX-.846+i*.338
  for(const y of [.173,.648])pin(x,y,tubZ+.34,.012)
}
for(const s of [-1,1]){
  box(tubX+s*.857,.39,tubZ+.338,.066,.61,.019,iron,3,0,.006)
  box(tubX,.635,tubZ+s*.34,1.821,.047,.02,0x635145,3,1,.004)
}
shade(tubX,tubZ,1.54,.69);aabb(tubX,tubZ,1.842,.723)
vat(-4.196,1.014,.299,.724,1)
for(let i=0;i<7;i++)box(-4.236,.769+i*.021,1.043,.964,.015,.063,tint(),2,1,.002,[0,roll(.348),0])
batch()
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
  batch()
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
  const x=-.21-.142*(i%6)+roll(.039),y=.078+Math.floor(i/6)*.14+roll(.015)
  const a=[x,y,5.551+roll(.133)],b=[x+roll(.061),y+roll(.023),6.086+roll(.095)],r=.067+rnd()*.012
  bar(a,b,r,tint(),11,0,r*.94,13)
  for(const [p,s] of [[a,-1],[b,1]])bar(p,[p[0],p[1],p[2]+s*.005],r*.82,0x8a6640,2,0,r*.81,12)
}
shade(-.554,5.81,.817,.55);aabb(-.55,5.828,.951,.604)
batch()
for(let j=0;j<360;j++){
  const x=-8*rnd(),z=8.54*rnd()
  if(x< -1.38&&z<6.48&&rnd()>.31)continue
  rock(x,.003,z,.012+rnd()*.017,.001+rnd()*.012,.013+rnd()*.02,pick([stone,soil,0x433930]),4)
}
batch()
function installDisplays(){
  // Coordinates on the western writing desk: u runs to the reader's right,
  // v runs toward the aisle. All vertices are baked in world space.
  const X=-7.47, Y=.854, Z=5.315
  const at=(u,h,v)=>[X+v,Y+h,Z-u]
  const block=(u,h,v,w,b,d,c,m=13,r=0)=>box(...at(u,h,v),d,b,w,c,m,0,r)
  const disc=(u,h,v,r,b,c,m=14,n=12)=>cyl(...at(u,h,v),r,r,b,c,m,0,null,n)
  const rod=(a,b,r,c,m=14,n=7)=>bar(at(...a),at(...b),r,c,m,0,r,n)
  const orb=(u,h,v,r,c,m=13)=>add(new T.SphereGeometry(r,10,7),...at(u,h,v),c,m)
  const gold=0xe4b16a, copper=0xba7147, walnut=0x875e43, ink=0x262427
  const stations=[
    ['chess-ai','CHESS AI',-.819,.073,.308],
    ['neon-typer','NEON // TYPER',-.19,.042,.264],
    ['haisen-lab','WIRING LAB',.385,.059,.223],
    ['profile','FIELD NOTES',.875,.031,.22]
  ]
  // One transparent atlas for small lettering, etched brass and the journal.
  const page=document.createElement('canvas')
  page.width=page.height=1024
  const p=page.getContext('2d'),pos=[],uvs=[],tri=[]
  const print=(sx,sy,w,h,u,y,v,width,depth,dy=0)=>{
    const first=pos.length/3
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      pos.push(...at(u+(a-.5)*width,y+(a-.5)*dy,v+(b-.5)*depth))
      uvs.push((sx+a*w)/1024,1-(sy+b*h)/1024)
    }
    tri.push(first,first+3,first+2,first,first+2,first+1)
  }
  function write(s,x,y,size,fill='#30221a',font='serif',align='center'){
    p.fillStyle=fill;p.font='bold '+size+'px '+font;p.textAlign=align
    p.textBaseline='middle';p.fillText(s,x,y)
  }
  const line=(points,c='#433125',w=1)=>{
    p.beginPath();points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
    p.strokeStyle=c;p.lineWidth=w;p.stroke()
  }

  // Pegged trestles, uneven cedar boards, stretcher, inlaid brass fillets.
  aabb(X,Z,.86,2.31)
  shade(X,Z,.74,1.71,.77)
  for(let i=0;i<5;i++)block(0,-.033,(i-2)*.172,2.31,.066,.171,[0x7c533d,0x81593f,0x72513f,0x79543f,0x80573d][i],2,.004)
  for(const s of [-1,1]){
    const z=s*.335
    block(0,-.123,z,2.07,.109,.067,0x664330,2,.006)
    block(0,-.147,z+s*.034,1.862,.006,.004,copper,14)
    for(const u of [-1.021,1.021]){
      block(u,-.454,z,.097,.778,.097,0x5f392a,2,.006)
      block(u,-.793,z,.108,.112,.108,0x4a3e35,3,.007)
      block(u,-.737,z,.11,.009,.11,copper,14)
      disc(u,.0004,z,.009,.002,0x49382f)
      shade(X+z,Z-u,.17,.17,.86)
      rod([u,-.118,z-.052],[u,-.118,z+.052],.01,0xad7841)
    }
    block(s*1.02,-.58,0,.065,.082,.73,walnut,2,.006)
    block(s*1.02,-.119,0,.069,.1,.69,0x63402b,2,.008)
    block(0,.0003,s*.414,2.264,.001,.003,copper,14)
  }
  block(0,-.581,0,2.201,.068,.067,0x573825,2,.005)
  for(const u of [-.501,.126,.632])block(u,.0006,.003,.002,.001,.747,0xa17b52,14)
  for(const [i,[,name,u]] of stations.entries()){
    block(u,.003,.348,.212,.005,.048,gold,14,.002)
    for(const s of [-1,1])disc(u+s*.096,.006,.348,.003,.002,ink)
    write('0'+(i+1)+'   '+name,128+i*256,28,19,'#241b13','monospace')
    print(4+i*256,4,248,48,u,.0059,.348,.199,.039)
  }
  lamp(X-.303,Y,Z+.481,.121)
  lamp(X-.3,Y,Z-.635,.109)
  // The tournament board has raised rails and hand-turned miniature pieces.
  const board=stations[0][2], ivory=0xffedcb, ebonyPiece=0x353038
  block(board,.014,0,.542,.028,.542,0x764527,2,.006)
  block(board,.029,0,.528,.004,.528,gold,14)
  block(board,.032,0,.522,.004,.522,0x704b3b)
  for(let j=0;j<8;j++)for(let f=0;f<8;f++){
    block(board+(f-3.5)*.06,.035,(j-3.5)*.06,.0597,.003,.0597,(j+f)%2?0x573e35:0xeed5a5)
  }
  for(let i=0;i<8;i++){
    write('ABCDEFGH'[i],20+i*28,78,23,'#e8c78b')
    print(7+i*28,64,26,28,board+(i-3.5)*.06,.0345,.25,.0115,.012)
  }
  const profiles=[
    [[19,0],[20,4],[17,8],[18,10],[11,14],[6,30],[11,32],[11,35],[6,38]],
    [[21,0],[22,5],[18,9],[19,12],[13,15],[10,40],[17,43],[17,53],[0,53]],
    [[21,0],[22,5],[17,10],[18,13],[13,17],[13,19],[0,20]],
    [[20,0],[22,5],[17,10],[18,13],[10,19],[5,41],[14,45],[13,48],[7,51],[11,59],[6,69],[0,74]],
    [[21,0],[22,5],[17,11],[19,14],[13,19],[6,48],[14,51],[13,55],[7,58],[17,77],[0,74]],
    [[21,0],[22,6],[17,11],[19,14],[13,19],[7,50],[15,54],[13,59],[8,61],[13,73],[0,78]]
  ]
  function piece(file,row,kind,side){
    const u=board+(file-3.5)*.06,v=(row-3.5)*.06,c=side>0?ivory:ebonyPiece,y=.0366
    const points=profiles[kind].map(([r,h])=>new T.Vector2(r*.001,h*.001))
    add(new T.LatheGeometry(points,kind?12:10),...at(u,y,v),c,13)
    if(!kind)orb(u,y+.047,v,.0116,c)
    if(kind===1)for(let i=0;i<6;i++){
      const a=i*pi/3
      block(u+.012*Math.sin(a),y+.056,v+.012*Math.cos(a),.007,.009,.007,c)
    }
    if(kind===2){
      const shape=new T.Shape()
      const outline=[[-.015,.019],[-.013,.044],[-.003,.063],[.003,.068],[.005,.061],[.02,.047],[.018,.039],[.008,.039],[.003,.044],[.005,.032],[.015,.019]]
      outline.forEach(([x,h],j)=>j?shape.lineTo(-side*x,h):shape.moveTo(-side*x,h))
      shape.closePath()
      add(new T.ExtrudeGeometry(shape,{depth:.014,bevelEnabled:true,bevelThickness:.002,bevelSize:.0015,bevelSegments:1}),...at(u+.007,y,v),c,13)
    }
    if(kind===3)orb(u,y+.074,v,.004,c)
    if(kind===4)orb(u,y+.08,v,.0065,c)
    if(kind===5){
      block(u,y+.085,v,.005,.023,.005,c)
      block(u,y+.089,v,.017,.005,.005,c)
    }
    if(kind)disc(u,y+.012,v,.019,.0019,gold,14,12)
  }
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      piece(i,side===1?7:0,[1,2,3,4,5,3,2,1][i],side)
      piece(i,side===1?(i===4?4:6):(i===4?3:1),0,side)
    }
  }
  // A 60% keyboard. Keycaps taper toward the printed legend. No backlight
  // sprites are needed: the perimeter strips sit below the cap lips.
  const kb=stations[1][2]
  block(kb,.014,.018,.547,.027,.239,0x744531,2,.008)
  block(kb,.029,.018,.539,.005,.235,0x55b8dc,5,.002)
  block(kb,.036,.018,.54,.011,.234,ink,14,.003)
  block(kb,.041,.018,.512,.002,.211,0x53658c,5)
  const rows=['ESC 1 2 3 4 5 6 7 8 9 0 BS','TAB Q W E R T Y U I O P','CAP A S D F G H J K L ENTER','SHIFT Z X C V B N M , . /','CTRL ALT SPACE FN ↑ ← ↓ →']
  let cap=0
  for(const [row,str] of rows.entries()){
    const names=str.split(' '),unit=(s)=>s==='SPACE'?5:s==='SHIFT'||s==='ENTER'?1.67:s==='TAB'||s==='CAP'?1.4:1
    const step=.5/names.reduce((a,s)=>a+unit(s),0)
    let left=kb-.25
    for(const key of names){
      const w=unit(key)*step,u=left+w*.5,v=.018+(row-2)*.041
      const action=key==='ESC'||key==='ENTER', accent=key.length>1
      const color=action?0xaf4c42:accent?0x42576a:0x393640
      const geom=new T.BoxGeometry(.037,.019,w-.003)
      const pos=geom.getAttribute('position')
      for(let j=0;j<pos.count;j++)if(pos.getY(j)>0){
        pos.setXYZ(j,pos.getX(j)*.83,pos.getY(j),pos.getZ(j)*(1-.007/w))
      }
      geom.computeVertexNormals()
      add(geom,...at(u,.052,v),color,13)
      const col=cap%16*60,r=110+Math.floor(cap/16)*60
      const label=key==='SPACE'?'—':key
      write(label,col+30,r+30,label.length>1?17:31,'#ecdfc7','monospace')
      print(col+2,r+2,56,56,u,.062,v,label.length>1?.037:.025,.025)
      left+=w;cap++
    }
  }
  for(const [j,c] of [0xdb73e7,0x79dcf6,0x87cfed].entries())disc(kb+.214+j*.011,.0425,-.091,.0026,.003,c,5)
  const lead=[[kb,.022,-.102],[kb,.017,-.163],[kb+.043,.011,-.22],[kb+.16,.009,-.231],[kb+.233,.009,-.277],[kb+.289,.014,-.421]]
  for(let j=1;j<lead.length;j++)rod(lead[j-1],lead[j],.006,ink,13)
  block(kb,.009,.214,.501,.018,.085,0x88634d,2,.005)

  // The wiring exhibit: copper tracks, plated vias, DIP socket and lamps.
  const pcb=stations[2][2]
  block(pcb,.011,0,.409,.021,.324,0x734429,2,.007)
  block(pcb,.027,0,.385,.011,.298,0x22584e,13,.002)
  for(const s of [-1,1])for(const d of [-1,1]){
    const u=pcb+s*.176,v=d*.132
    disc(u,.035,v,.008,.006,gold)
    block(u,.0382,v,.01,.001,.002,ink)
  }
  block(pcb,.041,.01,.09,.017,.164,0x262429,14,.003)
  block(pcb,.051,.01,.081,.007,.151,ink,13,.002)
  write('RN  028',372,78,23,'#e6decb','monospace')
  print(302,58,140,36,pcb,.055,.01,.067,.018)
  disc(pcb-.028,.055,-.049,.003,.002,0xb3aca4)
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const v=(i-4)*.016+.008,end=(i-4)*.027+.006
      block(pcb+s*.049,.042,v,.015,.009,.006,0xc2c9bf,14)
      disc(pcb+s*.058,.034,v,.004,.002,0xd6b97a)
      const path=[[.057,v],[.071,v],[.071+Math.abs(end-v),end],[.152,end]]
      for(let j=1;j<path.length;j++){
        const [u0,v0]=path[j-1],[u1,v1]=path[j]
        rod([pcb+s*u0,.033,v0],[pcb+s*u1,.033,v1],.00145,gold,14,5)
      }
      disc(pcb+s*.154,.034,end,.004,.003,gold)
      if(i%2===0){
        disc(pcb+s*.154,.056,end,.014,.044,0x364050,14)
        disc(pcb+s*.154,.079,end,.011,.002,0xc6bda1,14)
        block(pcb+s*.154,.0802,end,.011,.0009,.002,ink)
      }else{
        block(pcb+s*.126,.038,end,.03,.008,.01,0xe4bb8f,13)
        for(let j=-1;j<=1;j++)block(pcb+s*.126+j*.005,.0425,end,.002,.001,.01,j===0?0xc24f2d:ink)
      }
    }
  }
  for(const [i,color] of [0xfb9847,0xffbf60,0x4fdfac].entries()){
    const u=pcb+(i-1)*.052
    disc(u,.042,-.109,.018,.017,gold)
    disc(u,.057,-.109,.012,.015,ink)
    orb(u,.07,-.109,.012,color,5)
  }
  for(let i=0;i<6;i++){
    const u=pcb-.062+i*.025
    block(u,.043,.119,.023,.021,.03,0x425c74)
    disc(u,.055,.119,.006,.005,gold)
  }
  // Paper, book cloth, ruled pages and a hand-drawn camera diagram.
  const book=stations[3][2]
  block(book,.007,.015,.442,.013,.315,0x693625,2,.004)
  block(book,.015,.015,.027,.029,.33,0x402925,13,.004)
  for(const s of [-1,1]){
    const u=book+s*.106
    block(u,.019,.015,.203,.014,.301,0xd3b681)
    for(let i=0;i<4;i++)block(u,.014+i*.003,.015,.205,.0009,.302,0xf3d6a3)
    box(...at(u,.034,.015),.303,.006,.208,0xffecbb,13,0,.002,[s*.072,0,0])
    print(s<0?8:408,364,380,558,u,.0376,.015,.2,.294,s*.0144)
  }
  for(let j=0;j<2;j++){
    const left=29+400*j
    for(let i=0;i<21;i++)line([[left,411+i*23],[left+338,411+i*23]],'#64452655',1)
    line([[left+29,382],[left+29,886]],'#902e2088')
    write('RYO LAB     /    0'+(j+1),left+168,392,15,'#603723','monospace')
    write('—    '+(j+1)+'    —',left+168,898,16)
  }
  write('Ryo Nagayama',204,454,36)
  write('WORKSHOP   ·   2028',204,500,18,'#954225','monospace')
  const draw=(x,y,w,h)=>{
    line([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],'#3b322c',3)
  }
  draw(118,555,188,187);draw(134,591,79,47);draw(262,597,39,94);draw(143,673,36,36)
  for(const [x,y] of [[111,627],[129,562],[148,584],[138,531]])line([[211,724],[x,y]],'#af4029',2)
  line([[118,555],[212,724],[305,555]],'#863d20',3)
  write('01   /   floor plan',203,784,22)
  write('Three.js    +    WebGL',203,830,19)
  write('Camera studies',614,455,33)
  for(let j=0;j<3;j++){
    const yy=519+56*j
    line([[485,yy],[598,yy-19],[727,yy+17],[607,yy+29],[485,yy]],'#543728',3)
    line([[485,yy],[486,yy+19],[606,yy+50],[727,yy+39],[727,yy+17]],'#793b26',2)
  }
  for(let i=0;i<5;i++)line([[497+i*46,516],[497+i*46,684]],'#54372888',1.4)
  write('x / y / z',612,722,23,'#9b4624','monospace')
  write('02    —   projection',610,788,21)
  write('03    —   shadow map',610,834,21)
  block(book+.041,.004,.193,.012,.003,.058,0x8d2821)
  rod([book-.161,.011,.23],[book+.133,.011,.205],.006,0xecad45,13,6)
  rod([book+.129,.011,.205],[book+.151,.011,.203],.006,gold,14,6)
  batch()
  if(p){
    const atlas=new T.CanvasTexture(page)
    atlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    const decals=new T.BufferGeometry()
    decals.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    decals.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
    decals.setIndex(tri)
    scene.add(new T.Mesh(decals,new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,transparent:true,depthWrite:false})))
  }
  return stations.map(([id,,u,y,radius])=>({
    id,center:new V(...at(u,y,.012)),radius,
    eye:[-6.757,Z-u+(u<0?.085:-.085),1.392]
  }))
}

const displays=installDisplays()
// The lower journal ledge fits under the original shelf. Both framed prints
// sit between the rails of the back doors, outside the walkable floor.
{
  const walnut=0x673d27, flax=0xd6b58a, gilt=0xdda15c, ink=0x332620
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=1024
  const ctx2=sheet.getContext('2d')
  const verts=[],uv=[],ix=[]
  const face=(x,y,z,w,h,sx,sy,sw,sh,dir=1)=>{
    const i=verts.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      verts.push(x+dir*w*(u-.5),y+h*(.5-v),z)
      uv.push((sx+u*sw)/1024,1-(sy+v*sh)/1024)
    }
    ix.push(i,i+2,i+1,i,i+3,i+2)
  }
  const ledge=-1.823
  box(ledge,1.284,.15,.934,.035,.296,walnut,2,0,.006)
  box(ledge,1.28,.299,.905,.003,.002,gilt,14)
  for(const s of [-1,1]){
    const x=ledge+s*.428
    box(x,1.181,.05,.045,.198,.063,walnut,2,0,.004)
    bar([x,1.101,.077],[x,1.264,.24],.014,gilt,14)
    box(x,1.394,.128,.02,.184,.227,walnut,2,0,.003)
    for(let i=0;i<2;i++)pin(x,1.109+i*.119,.083,.006,gilt)
  }
  const spines=[0x484a39,0x7b4034,0x455862,0x99502c,0x2d494e,0x892d21,0x342c2a]
  const titles=['工房日誌','視点移動','光と影','製作記録','水の表情','環境音','設計図']
  for(let i=0;i<7;i++){
    const x=ledge-.378+i*.079,h=[.3,.275,.294,.338,.313,.267,.28][i]
    const y=1.303+h*.5,z=.242+.009*Math.sin(i*21)
    const cloth=spines[i]
    // Sewn case bindings. The paper block and cloth caps are separate solids.
    box(x,y,z-.099,.06,h-.009,.191,flax,13,0,.001)
    for(const s of [-1,1])box(x+s*.032,y,z-.095,.005,h,.199,cloth,13)
    box(x,y,z,.066,h,.015,cloth,13,0,.005)
    for(const a of [-.42,-.385,.39,.425])box(x,y+h*a,z+.0078,.056,.003,.001,gilt,14)
    const labelH=.142
    box(x,y+.016,z+.008,.036,labelH,.0017,0xf3d29b,13)
    face(x,y+.016,z+.0092,.032,.138,669+50*i,619,42,184)
    for(let j=0;j<=i;j++)box(x-.018+.006*j,y-h*.293,z+.008,.002,.009,.001,gilt,14)
  }
  for(let i=0;i<3;i++){
    const y=1.328+i*.054,x=ledge+.269-.007*i,z=.148+.013*Math.sin(4*i)
    box(x,y,z,.263,.04,.18,flax,13,0,.001)
    for(const a of [-1,1])box(x,y+.022*a,z,.274,.005,.19,spines[5-i],13,0,.001)
    box(x,y,z+.094,.273,.05,.01,spines[5-i],13,0,.003)
    for(const s of [-1,1])box(x+s*.107,y,z+.1,.004,.045,.002,gilt,14)
    box(x,y,z+.1,.102,.017,.002,gilt,14)
    for(let j=0;j<3;j++)box(x-.006+.006*j,y,z+.1015,.002,.012,.001,ink,13)
  }
  // Small brass ring binder rests on top of the last volume.
  for(const s of [-1,1])add(new T.TorusGeometry(.022,.0027,6,18),ledge+.251+s*.041,1.484,.17,gilt,14)
  const rearFrame=(x,y,w,h)=>{
    const z=8.309
    box(x,y,z,w+.09,h+.09,.047,0x51362a,2,0,.005)
    box(x,y,z-.025,w+.04,h+.04,.006,0xb69467,13)
    for(const s of [-1,1]){
      box(x+s*(w*.5+.035),y,z-.028,.03,h+.1,.041,walnut,2,0,.004)
      box(x,y+s*(h*.5+.035),z-.028,w+.04,.03,.041,walnut,2,0,.004)
      box(x+s*(w*.5+.018),y,z-.034,.005,h+.036,.01,gilt,14)
      box(x,y+s*(h*.5+.018),z-.034,w+.034,.005,.01,gilt,14)
      for(const t of [-1,1])pin(x+s*(w*.5+.034),y+t*(h*.5+.034),z-.05,.006,gilt)
      bar([x+s*w*.32,y+h*.5+.046,z],[x,2.478,8.339],.004,0x996846,7)
    }
    bar([x,2.476,8.376],[x,2.476,8.32],.011,0xbf8945,14)
    return z-.029
  }
  const printZ=rearFrame(-5.636,1.875,1.267,.694)
  face(-5.636,1.875,printZ,1.267,.694,12,12,998,546,-1)
  const graphZ=rearFrame(-2.809,1.855,.73,.449)
  face(-2.809,1.855,graphZ,.73,.449,12,600,629,387,-1)
  batch()
  if(ctx2){
    const p=ctx2
    const solid=(x,y,w,h,c)=>{p.fillStyle=c;p.fillRect(x,y,w,h)}
    const poly=(c,xy,width=0)=>{
      p.beginPath();p.moveTo(xy[0],xy[1])
      for(let i=2;i<xy.length;i+=2)p.lineTo(xy[i],xy[i+1])
      if(width){p.strokeStyle=c;p.lineWidth=width;p.stroke()}
      else if(p.fill){p.fillStyle=c;p.fill()}
    }
    const circle=(x,y,r,c)=>{
      const ring=[]
      for(let j=0;j<48;j++)ring.push(x+r*Math.cos(j*tau/48),y+r*Math.sin(j*tau/48))
      poly(c,ring)
    }
    const type=(s,x,y,size,c,style='monospace',align='left')=>{
      p.textAlign=align;p.textBaseline='middle';p.font='bold '+size+'px '+style
      p.fillStyle=c;p.fillText(s,x,y)
    }
    let seed=719
    const hash=()=>((seed=seed*16807%2147483647)/2147483647)
    const red='#af492e',sea='#345664',cream='#ebcf9a',dark='#1e3133',tan='#c69556'
    // A woodcut-inspired landscape and an illustrated race course, not a road map.
    solid(8,8,1006,554,'#d6b983')
    solid(29,31,662,489,'#dfc394')
    circle(535,128,76,'#bc5137')
    for(let j=0;j<48;j++)solid(45+hash()*510,118+hash()*81,hash()*103,1.8,'#edd6adbb')
    poly('#ac8a71',[29,275,29,201,120,177,171,190,255,133,342,196,507,147,633,211,691,154,691,277])
    poly(sea,[29,307,29,219,133,182,195,135,254,108,286,95,323,110,360,105,416,159,544,206,613,214,691,197,691,308])
    poly(cream,[145,173,195,135,254,108,286,95,323,110,360,105,416,159,462,181,359,139,389,177,314,132,313,164,274,126,207,172,237,139])
    for(let i=0;i<31;i++){
      const u=193+i*7.3,k=142+Math.abs(287-u)*.47+hash()*19
      poly('#ecce925d',[u,k,u-43+hash()*87,k+hash()*50],1.3)
    }
    poly('#657357',[29,217,105,194,225,231,327,184,471,228,523,211,610,223,691,205,691,333,29,333])
    for(let j=0;j<70;j++){
      const x=35+hash()*644,h=6+hash()*18,y=247+hash()*7
      poly(dark,[x-6,y,x,y-h,x+6,y])
    }
    solid(29,252,662,95,'#b59952')
    for(let i=0;i<23;i++){
      const x=30+i*29
      poly('#6c663e',[x,253,Math.max(29,x-50),347],2)
    }
    poly('#8eb5ac',[691,269,471,273,390,286,258,298,315,329,29,366,29,315,214,311,187,295,391,281,425,271])
    poly(dark,[29,346,170,324,298,336,428,322,605,326,691,310,691,520,29,520])
    poly('#c16839',[29,378,186,354,274,362,423,329,473,330,323,371,329,385,29,421])
    poly('#915232',[473,337,578,321,691,324,691,378,443,384,548,351])
    poly('#d5b07b',[39,520,188,407,445,339,499,314,482,301,443,294,491,300,532,317,526,333,424,395,317,468,312,520])
    poly('#243439',[52,520,196,408,455,338,504,314,483,301,492,303,526,318,521,331,414,393,306,467,302,520])
    for(let j=0;j<5;j++)poly(cream,[170+j*63,490-j*32,200+j*59,470-j*30],5-j*.8)
    for(let j=0;j<42;j++){
      const x=495+hash()*186,y=422+hash()*73,h=17+hash()*78
      poly('#1a3030',[x-10,y,x,y-h,x+10,y])
    }
    type('SHONAI DRIFT',45,68,58,dark,'serif')
    type('庄 内   /   YAMAGATA',53,118,20,dark)
    solid(710,31,277,489,'#243f41')
    type('COURSE SKETCH',735,67,23,cream)
    for(let i=0;i<13;i++)solid(729+i*20,98,1,347,'#62847c65')
    for(let i=0;i<18;i++)solid(729,98+i*20,241,1,'#62847c65')
    for(let i=0;i<6;i++)poly('#75958b',[711,230+i*14,825,168+i*11,888,159+i*9,986,104+i*7],1.6)
    const trace=[787,370,753,331,764,268,812,238,840,194,831,152,866,128,932,163,944,236,911,261,872,231,839,271,885,326,925,348,922,390,866,409,787,370]
    poly(cream,trace,12);poly(red,trace,7)
    for(let i=0;i<3;i++){
      const a=[0,12,26][i],x=trace[a],y=trace[a+1]
      circle(x,y,15,cream);type(''+(i+1),x,y+1,20,dark,'monospace','center')
    }
    type('01    /    CONCEPT',744,478,20,cream)
    for(let i=0;i<11000;i++)solid(29+hash()*959,31+hash()*490,hash()*2.8,.9,hash()<.5?'#fff1b52e':'#2d1d152d')

    // The framed GitHub card shows a simple branching diagram.
    solid(8,596,637,396,dark)
    solid(37,620,579,2,tan);solid(37,962,579,2,tan)
    type('GITHUB',52,700,84,cream,'serif')
    type('RYO LAB',600,670,23,cream,'monospace','right')
    type('SOURCE',600,708,23,tan,'monospace','right')
    poly(cream,[62,805,590,805],5)
    poly('#e3784a',[154,805,206,853,382,853,437,805],5)
    for(const i of [62,154,280,437,507,590]){circle(i,805,12,cream);circle(i,805,7,dark)}
    for(const i of [226,309,373]){circle(i,853,11,'#e3784a');circle(i,853,5,dark)}
    type('github.com/ryouriu159',326,913,34,cream,'monospace','center')
    for(const [i,s] of titles.entries()){
      const x=690+i*50
      for(let j=0;j<s.length;j++)type(s[j],x,684+(j-(s.length-1)*.5)*37,32,'#30251e','serif','center')
      solid(x-11,762,22,22,red)
      type(''+(i+1),x,774,17,'#ffe7be','serif','center')
    }
    const map=new T.CanvasTexture(sheet)
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ix)
    scene.add(new T.Mesh(g,new T.MeshBasicMaterial({map,side:T.DoubleSide,color:0xbfc1c8,transparent:true,depthWrite:false})))
  }
  displays.push(
    {id:'workshop',center:new V(-1.826,1.453,.248),radius:.474,eye:[-1.939,1.65,1.47]},
    {id:'shonai-drift',center:new V(-5.636,1.875,printZ),radius:.725,eye:[-5.487,6.053,1.536]},
    {id:'github',center:new V(-2.809,1.855,graphZ),radius:.449,eye:[-2.765,6.982,1.52]}
  )
}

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

// Render a single depth field from the clerestory. The woodwork, ceramics
// and smaller debris all cast shadows, with no shadow pass during navigation.
// One depth atlas records visibility from the entry and from two heights
// inside the flame. Crossfading the two shadow fields moves the penumbra
// without redrawing a second scene during navigation.
let bakedLights=null
function bakeLights(){
  if(!hasLightAtlas)return
  const unit=coarse?32:64
  const target=new T.WebGLRenderTarget(unit*16,unit*17,{
    magFilter:T.NearestFilter,minFilter:T.NearestFilter,generateMipmaps:false
  })
  const previousTarget=renderer.getRenderTarget(),autoClear=renderer.autoClear
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`varying float linearEye;
      void main(){
        vec4 eye=viewMatrix*vec4(position,1.);
        linearEye=-eye.z/16.;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`varying float linearEye;
      void main(){
        float d=linearEye*255.;
        gl_FragColor=vec4(floor(d)/255.,fract(d),0.,1.);
      }`
  })
  renderer.autoClear=false
  scene.overrideMaterial=material
  renderer.setRenderTarget(target);renderer.clear()
  function bake(x,y,width,height,eye,angle,fov){
    const lensCamera=new T.PerspectiveCamera(fov,width/height,.021,16)
    lensCamera.position.copy(eye)
    lensCamera.rotation.set(0,angle,0,'YXZ')
    if(!y)lensCamera.projectionMatrix.elements[9]-=.203704
    lensCamera.projectionMatrixInverse.copy(lensCamera.projectionMatrix).invert()
    target.viewport.set(x*unit,y*unit,width*unit,height*unit)
    renderer.setRenderTarget(target)
    renderer.render(scene,lensCamera)
  }
  bake(0,0,16,9,origin,refYaw,2*Math.atan(540/1370)*180/pi)
  bake(0,9,8,8,hearth.clone().add(new V(-.08,.357,-.057)),pi*.5,2*Math.atan(3)*180/pi)
  bake(8,9,8,8,hearth.clone().add(new V(-.08,.64,.072)),pi*.5,2*Math.atan(3)*180/pi)
  renderer.setRenderTarget(previousTarget);renderer.autoClear=autoClear
  scene.overrideMaterial=null;material.dispose()
  if(bakedLights)bakedLights.dispose()
  bakedLights=target
  U.projectionAtlas.value=target.texture
}
function castOnce(){
  const transient=scene.children.filter(o=>o.visible&&o.material!==finish)
  for(const mesh of transient)mesh.visible=false
  const size=coarse?1024:2048
  const buffer=new T.WebGLRenderTarget(size,size,{magFilter:T.NearestFilter,minFilter:T.NearestFilter})
  const light=new T.OrthographicCamera(-6.25,6.25,5.9,-5.9,.1,24)
  const at=new V(-4.13,.91,4.325)
  light.position.copy(at).add(new V(-5.3,8.6,2.37));light.lookAt(at)
  light.updateMatrixWorld(true)
  const depth=new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`varying vec3 location;void main(){
      location=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 location;void main(){
      if(location.y>2.787||location.x< -8.026||location.z>8.53)discard;
      float a=gl_FragCoord.z*255.;
      gl_FragColor=vec4(floor(a)/255.,fract(a),0.,1.);
    }`
  })
  scene.overrideMaterial=depth
  renderer.setRenderTarget(buffer);renderer.setClearColor(0xffffff)
  renderer.render(scene,light)
  bakeLights()
  for(const mesh of transient)mesh.visible=true
  renderer.setRenderTarget(null);renderer.setClearColor(0x100e0c)
  scene.overrideMaterial=null;depth.dispose()
  U.castMap.value=buffer.texture
  U.lightVP.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
  return buffer
}
let shadowBuffer=castOnce()
const probeBuffer=new T.WebGLCubeRenderTarget(coarse?128:256,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
const probe=new T.CubeCamera(.042,21,probeBuffer)
probe.position.set(-4.52,1.29,2.49)
function capture(){
  U.cameraReady.value=0;U.reflectedRoom.value=null
  probe.update(renderer,scene)
  U.reflectedRoom.value=probeBuffer.texture;U.cameraReady.value=1
}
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
    const int maxSteps=${coarse?28:44};
    int steps=qualityLevel<.5?${coarse?14:18}:(qualityLevel>1.5?maxSteps:${coarse?21:32});
    // Skip the empty space either side of the column.
    float hd=max(.001,dot(d.xz,d.xz));
    float center=-dot(r.xz,d.xz)/hd,span=.40/sqrt(hd);
    if(length(r.xz+center*d.xz)>.465)discard;
    a=max(a,center-span);b=min(b,center+span);
    if(b<=a)discard;
    float stepSize=(b-a)/float(steps);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 result=vec3(0.);
    for(int j=0;j<maxSteps;j++){
      if(j>=steps)break;
      vec3 p=r+d*(a+(float(j)+jitter)*stepSize);
      float y=max(.0,p.y);
      float h=y/(1.+gust*.39);
      vec2 fuv=vec2(p.z-.73*p.x,(p.y-time*(.72+gust*.13))*.57)*.334;
      vec3 n=texture2D(tex,fuv+.08*p.x,-3.5).rgb;
      vec3 m=texture2D(tex,vec2(p.x+.73*p.z,(p.y-time*.92)*.62)*.28+n.r*.058,-3.5).rgb;
      vec2 st=p.xz+vec2(.057*sin(12.*y-4.*time),.048*cos(6.*time-11.*y))*y;
      st+=vec2(m.g-.5,n.r-.5)*(.131+y*.293);
      float turb=(m.r+n.g+m.g+n.r)*.25;
      float wave=(m.g+n.g-1.)*.126+(m.b+n.b-1.)*.074;
      float rad=length(st*vec2(1.12,1.1));
      float core=.157+.144*(turb-.5)-h*.126-rad+wave*.84;
      vec2 side=vec2(st.x,abs(st.y)-.197+.041*sin(y*11.+p.z*8.-time*5.));
      float edge=.091-h*.146-length(side)+wave*.83;
      float sideJet=length(st+vec2(.066*sin(h*6.4-time*4.),.104*cos(h*7.-time*3.)));
      float jet=.094-.079*h+wave*.48-sideJet;
      float hot=max(jet,max(core,edge));
      float k=smoothstep(-.005,.029,hot)*smoothstep(-.112,.103,p.y)*(1.-smoothstep(.67,1.19,h));
      vec3 lit=mix(vec3(.98,.188,.107),vec3(.346,.426,1.12),smoothstep(.0,.16,h));
      lit=mix(lit,vec3(.94,.91,1.065),smoothstep(.005,.103,hot)*.815);
      float haze=gauss(st*3.36)*smoothstep(.36,.754,h)*smoothstep(.32,.72,turb)*(1.-smoothstep(.98,1.38,y));
      float coal=gauss(p.xz*2.7)*exp(-abs(p.y+.092)*16.);
      result+=stepSize*((5.66+2.82*smoothstep(.094,.58,h))*k*lit+coal*vec3(.69,.086,.009)+vec3(.095,.106,.137)*haze);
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
        vec3 rayStart=vec3(-4.53,3.41,1.84);
        vec3 axis=normalize(vec3(.76,-2.8,1.35));
        vec3 delta=p-rayStart;
        vec3 perp=delta-axis*dot(delta,axis);
        float shaft=exp(-dot(perp,perp)*2.65);
        float flash=pow(.5+.5*cos(time+key.x*27.),3.);
        vColor=vec4(.81,.83,.91,.043+.204*flash+shaft*(.328+.35*flash));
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
const airMotes=flecks(coarse?470:940,0),fireMotes=flecks(coarse?187:356,1)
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

// The uniforms and draw ranges change without recompiling the programs.
function setRenderQuality(level){
  const tier=clamp(level|0,0,2)
  U.qualityLevel.value=tier
  for(const cloud of [airMotes,fireMotes,burst]){
    const count=cloud.geometry.attributes.position.count
    cloud.geometry.setDrawRange(0,Math.floor(count*[.42,.794,1][tier]))
  }
}
setRenderQuality(1)

// Local display preferences only. Audio remains opt-in on every visit.
const prefs={quality:'auto',light:'day',weather:'clear',exposure:1,sensitivity:1,volume:.55,bob:!matchMedia('(prefers-reduced-motion:reduce)').matches}
try{
  const saved=JSON.parse(localStorage.getItem('ryo-workshop-1')||'{}')
  if(['auto','low','medium','high','ultra'].includes(saved.quality))prefs.quality=saved.quality
  if(['day','evening','night'].includes(saved.light))prefs.light=saved.light
  if(['clear','rain','snow','mist'].includes(saved.weather))prefs.weather=saved.weather
  if(Number.isFinite(saved.exposure))prefs.exposure=clamp(saved.exposure,.78,1.3)
  if(Number.isFinite(saved.sensitivity))prefs.sensitivity=clamp(saved.sensitivity,.5,1.8)
  if(Number.isFinite(saved.volume))prefs.volume=clamp(saved.volume,0,1)
  if(typeof saved.bob==='boolean')prefs.bob=saved.bob
}catch{}

const here=origin.clone(),moveKeys=new Set(),stick={x:0,y:0}
const body=document.body,reduce=matchMedia('(prefers-reduced-motion:reduce)').matches
let yaw=refYaw-(innerWidth/innerHeight<.9?.146:0),tilt=0,lens=1,clock=0,lastGust=-12,walk=0,bob=0,grip=null,path=[],aim=null,compare=false,view=0,scale=1
const viewpoints=[
  [origin.x,origin.z,0,0,0],
  [-3.18,4.991,-3.78,.717,3.359],
  [-2.603,4.407,-.538,.575,3.706],
  [-2.165,2.38,-1.805,1.918,.202],
  [-5.938,3.112,-4.602,.717,2.223]
]
// Shared resolution budget. Only resize the drawing buffer on a real change.
let qualityMode='',qualityTier=-1,frames=0,slow=0,fast=0
function resize(){
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),a=w/h
  const budget=coarse?690000:1890000
  renderer.setPixelRatio(Math.min(devicePixelRatio,coarse?1.45:1.65,Math.sqrt(budget/(w*h)))*scale)
  renderer.setSize(w,h,false)
  camera.aspect=a
  const vf=Math.min(77,2*Math.atan(Math.max(540,960/a)/1370)*180/pi)
  camera.fov=vf;camera.updateProjectionMatrix()
}
function applyDetail(level,s){
  if(qualityTier!==level){qualityTier=level;setRenderQuality(level)}
  if(scale!==s){scale=s;resize()}
}
function qualityStep(elapsed){
  if(qualityMode!==prefs.quality){
    qualityMode=prefs.quality
    frames=slow=fast=0
    if(qualityMode==='ultra')applyDetail(2,coarse?1.27:1.5)
    else if(qualityMode==='high')applyDetail(2,1.1)
    else if(qualityMode==='low')applyDetail(0,.69)
    else applyDetail(1,1)
    return
  }
  if(qualityMode!=='auto'||compare||elapsed<=0||elapsed>360)return
  if(elapsed>49)slow++
  if(elapsed<37)fast++
  if(++frames<64)return
  // Two thresholds prevent resolution oscillation at the 30 fps boundary.
  if(slow>18){
    const next=Math.max(.61,scale-.13)
    applyDetail(next<.8?0:1,next)
  }else if(fast>58&&slow<3){
    const next=Math.min(1,scale+.065)
    applyDetail(next===1&&scale===1?2:next>.85?1:qualityTier,next)
  }
  frames=slow=fast=0
}
resize();qualityStep(0);addEventListener('resize',resize)
function mark(i){
  view=i
  document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.view===i)))
}
function can(x,z){
  if(x< -7.76||x>-.36||z<.415||z>8.03)return false
  for(const [l,t,r,b] of obstacles)if(x>l-.185&&x<r+.185&&z>t-.185&&z<b+.185)return false
  return true
}
// Exact segment against expanded obstacle bounds, including diagonal approaches.
function clearPath(a,b){
  if(!can(b.x,b.z))return false
  const dx=b.x-a.x,dz=b.z-a.z
  for(const [l,t,r,d] of obstacles){
    let enter=0,exit=1
    if(Math.abs(dx)<1e-9){
      if(a.x<=l-.185||a.x>=r+.185)continue
    }else{
      const u=(l-.185-a.x)/dx,v=(r+.185-a.x)/dx
      enter=Math.max(enter,Math.min(u,v));exit=Math.min(exit,Math.max(u,v))
      if(enter>=exit)continue
    }
    if(Math.abs(dz)<1e-9){
      if(a.z<=t-.185||a.z>=d+.185)continue
    }else{
      const u=(t-.185-a.z)/dz,v=(d+.185-a.z)/dz
      enter=Math.max(enter,Math.min(u,v));exit=Math.min(exit,Math.max(u,v))
    }
    if(enter<exit)return false
  }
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
// Replace hard turns with short quadratic arcs, only where there is clearance.
function roundRoute(nodes){
  if(nodes.length<2)return nodes
  const out=[]
  for(let i=0;i+1<nodes.length;i++){
    const a=i?nodes[i-1]:here,b=nodes[i],c=nodes[i+1]
    const d1=Math.hypot(a.x-b.x,a.z-b.z),d2=Math.hypot(c.x-b.x,c.z-b.z)
    let radius=Math.min(.42,d1*.4,d2*.4),smoothed=false
    while(radius>.049){
      const p={x:b.x+(a.x-b.x)*radius/d1,z:b.z+(a.z-b.z)*radius/d1}
      const q={x:b.x+(c.x-b.x)*radius/d2,z:b.z+(c.z-b.z)*radius/d2}
      const arc=[p]
      for(let j=1;j<=6;j++){
        const t=j/6,k=1-t
        arc.push({x:p.x*k*k+2*t*k*b.x+q.x*t*t,z:p.z*k*k+2*t*k*b.z+q.z*t*t})
      }
      if(arc.every((pt,j)=>clearPath(j?arc[j-1]:(out[out.length-1]||here),pt))){
        out.push(...arc);smoothed=true;break
      }
      radius*=.5
    }
    if(!smoothed)out.push(b)
  }
  out.push(nodes[nodes.length-1])
  return out
}
const gait={x:0,z:0,speed:0,step:.3,left:true}
function brake(){
  gait.x=gait.z=gait.speed=0
}
function beginWalk(x,z){
  brake()
  path=roundRoute(route(x,z))
  marker.visible=false
}
// A small, depth-tested brass ring is shown at the reachable destination.
const marker=new T.Mesh(new T.RingGeometry(.133,.147,56),new T.MeshBasicMaterial({
  color:0xffde9e,transparent:true,depthWrite:false,opacity:.86
}))
marker.rotation.x=-pi/2;marker.visible=false
scene.add(marker)
let markerStart=0
function showPoint(){
  if(reduce||!path.length)return
  const endpoint=path[path.length-1]
  marker.position.set(endpoint.x,.027,endpoint.z)
  markerStart=clock;marker.visible=true
}
function fadePoint(){
  if(!marker.visible)return
  const t=clamp((clock-markerStart)/1.07,0,1)
  marker.scale.setScalar(.65+.44*(1-(1-t)**4))
  marker.material.opacity=.88*(1-t*t)
  marker.visible=t<1
}
const turnDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
function stop(){if(selected)clearExhibit();if(view!==-1)mark(-1);if(path.length)path=[];aim=null;marker.visible=false;gait.speed=0}
let noteTimer
function note(msg,duration=2200){
  clearTimeout(noteTimer);$('note').textContent=msg;$('note').classList.remove('gone')
  noteTimer=setTimeout(()=>$('note').classList.add('gone'),duration)
}
function go(i){
  if(compare)toggleReference()
  const [x,z,u,v,w]=viewpoints[i]
  beginWalk(x,z);mark(i)
  if(i===4)note(host.en?'Tap the water to make ripples':'水面をタップすると波紋が広がります',4100)
  const h=i===1?1.30:i===2?1.21:i===4?1.427:1.48
  const horizontal=Math.hypot(u-x,w-z)
  aim={yaw:i===0?refYaw-(camera.aspect<.9?.146:0):Math.atan2(x-u,z-w),pitch:i===0?0:Math.atan2(v-h,horizontal),h,lens:i===0?1:i===2?1.035:1.105}
  if(reduce){here.set(x,h,z);yaw=aim.yaw;tilt=aim.pitch;lens=aim.lens;path=[];aim=null}
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{clearExhibit();go(+b.dataset.view)})
function toggleReference(){
  compare=!compare;body.classList.toggle('ref',compare)
  $('compare').textContent=host.en?(compare?'Back to 3D':'Reference'):(compare?'3Dに戻る':'見本')
  $('compare').title=compare?'3Dに戻る':'元画像を表示'
  $('compare').setAttribute('aria-pressed',String(compare))
  if(compare)note(host.en?'Original image':camera.aspect<.9?'見本画像　·　横向きで大きく表示':'見本画像　／　元の構図',3400)
  else $('note').classList.add('gone')
  clear()
}
$('compare').onclick=toggleReference
function quiet(){
  if(compare)toggleReference()
  const hidden=body.classList.toggle('quiet')
  $('show').tabIndex=hidden?0:-1
  if(hidden){canvas.focus();note(host.en?(coarse?'Use the eye icon to show controls':'Press H to show controls'):(coarse?'右上の目で操作を表示':'H で操作を表示'))}
}
$('hide').onclick=$('show').onclick=quiet
$('full').hidden=!document.fullscreenEnabled
if(!document.fullscreenEnabled)$('full').style.display='none'
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{note('この端末では全画面に切り替えられません')}}
// Only the sound button creates the context. Effects and ambience share a
// master volume, but the fire and water have separate stereo positions.
let windowBus,weatherRain,weatherWind,echo,ctx,gain,wind,noiseBuffer,fireBus,waterBus,footBus,soundOn=false
let nextCrackle=0,nextSplash=0
function soundBus(){
  const output=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain()
  output.connect(gain)
  if(echo)output.connect(echo)
  const cutoff=ctx.createBiquadFilter()
  cutoff.type='lowpass';cutoff.frequency.value=16000;cutoff.Q.value=.42;cutoff.connect(output)
  const level=ctx.createGain();level.connect(cutoff)
  return {level,pan:output.pan,cutoff}
}
function placeSound(bus,x,z,level){
  const dx=x-here.x,dz=z-here.z,d=Math.hypot(dx,dz)
  const pan=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(.4,d)
  if(bus.pan)bus.pan.setTargetAtTime(pan*.87,ctx.currentTime,.05)
  bus.cutoff.frequency.setTargetAtTime(16000/(1+.081*d*d),ctx.currentTime,.075)
  bus.level.gain.setTargetAtTime(level/(1+.126*d*d),ctx.currentTime,.07)
}
function noiseHit(bus,hz,q,amp,time,len){
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),envelope=ctx.createGain()
  src.buffer=noiseBuffer;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q
  src.connect(filter);filter.connect(envelope);envelope.connect(bus.level)
  envelope.gain.setValueAtTime(.0001,time)
  envelope.gain.exponentialRampToValueAtTime(amp,time+.005)
  envelope.gain.exponentialRampToValueAtTime(.0001,time+len)
  src.start(time,Math.random()*3,len+.006)
}
function footfall(strength){
  if(!soundOn||!ctx||ctx.state!=='running')return
  const t=ctx.currentTime
  if(footBus.pan)footBus.pan.setTargetAtTime(gait.left?-.13:.13,t,.009)
  gait.left=!gait.left
  const scuff=here.z>6.7||here.x< -6.15
  const pitch=.91+.18*Math.random()
  noiseHit(footBus,(scuff?164:119)*pitch,.66,.48*strength,t,.175)
  noiseHit(footBus,(scuff?820:1460)*pitch,1.02,.066*strength,t+.033,.1)
}
function splash(){
  if(!soundOn||!ctx||ctx.state!=='running'||ctx.currentTime<nextSplash)return
  const t=ctx.currentTime
  nextSplash=t+.09
  noiseHit(waterBus,1540,.83,.095,t,.22)
  for(let i=0;i<3;i++){
    const at=t+i*.054,osc=ctx.createOscillator(),env=ctx.createGain()
    const f=(425+Math.random()*130)*(1+i*.43)
    osc.frequency.setValueAtTime(f,at)
    osc.frequency.exponentialRampToValueAtTime(f*1.68,at+.057)
    env.gain.setValueAtTime(.0001,at)
    env.gain.exponentialRampToValueAtTime(.043/(1+i),at+.005)
    env.gain.exponentialRampToValueAtTime(.0001,at+.109)
    osc.connect(env);env.connect(waterBus.level);osc.start(at);osc.stop(at+.115)
  }
}
function mixSound(gust){
  if(!ctx||!soundOn||ctx.state!=='running')return
  const t=ctx.currentTime
  gain.gain.setTargetAtTime(clamp(prefs.volume,0,1)*.83,t,.043)
  wind.gain.setTargetAtTime(.28+gust*.42,t,.045)
  placeSound(fireBus,hearth.x,hearth.z,1)
  placeSound(waterBus,tubX,tubZ,.96)
  placeSound(windowBus,-8.12,4.56,1)
  weatherWind.gain.setTargetAtTime(.057+.013*Math.sin(.78*t)+(prefs.weather==='snow'?.05:0),t,.11)
  weatherRain.gain.setTargetAtTime(prefs.weather==='rain'?.062+.009*Math.sin(1.6*t):0,t,.18)
  if(t>=nextCrackle){
    nextCrackle=t+(.071+Math.random()**2*.42)/(1+.78*gust)
    noiseHit(fireBus,760+Math.random()*3400,2.7,.036+Math.random()*.14,t,.023+Math.random()*.071)
  }
}
function setSound(){
  if(!ctx){
    const A=window.AudioContext||window.webkitAudioContext
    if(!A){note(host.en?'Audio is unavailable on this device':'環境音に対応していません');return}
    try{ctx=new A()}catch{note(host.en?'Could not start audio':'環境音を開始できません');return}
    noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
    const data=noiseBuffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    gain=ctx.createGain();gain.gain.value=0;gain.connect(ctx.destination)
    // Early reflections in a small timber room. No impulse-response downloads.
    echo=ctx.createDelay(.25)
    echo.delayTime.value=.044
    const tail=ctx.createGain(),lowpass=ctx.createBiquadFilter()
    lowpass.frequency.value=2160;tail.gain.value=.156
    echo.connect(lowpass);lowpass.connect(tail);tail.connect(gain);tail.connect(echo)
    fireBus=soundBus();waterBus=soundBus();footBus=soundBus();windowBus=soundBus()
    function layer(f,q,level,bus=fireBus){
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),vol=ctx.createGain()
      src.buffer=noiseBuffer;src.loop=true;filter.type='bandpass';filter.frequency.value=f;filter.Q.value=q
      vol.gain.value=level;src.connect(filter);filter.connect(vol);vol.connect(bus.level);src.start(0,Math.random()*2);return vol
    }
    wind=layer(158,.72,.28);layer(546,1.6,.046)
    weatherWind=layer(304,1.81,.05,windowBus)
    weatherRain=layer(2350,.56,0,windowBus)
  }
  soundOn=!soundOn
  if(soundOn)ctx.resume().catch(()=>{})
  else{
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setTargetAtTime(0,ctx.currentTime,.014)
    setTimeout(()=>{if(!soundOn)ctx.suspend().catch(()=>{})},90)
  }
  $('sound').setAttribute('aria-pressed',String(soundOn))
  $('wave').setAttribute('d',soundOn?'M16 8q4 4 0 8m3-11q7 7 0 14':'m17 10 5 5m-5 0 5-5')
}
$('sound').onclick=setSound
$('fan').onclick=()=>{
  if(selected)clearExhibit()
  if(clock-lastGust<.53)return
  lastGust=clock
  const toward=hearth.clone().project(camera)
  if(here.distanceTo(hearth)>5.35||toward.z>1||toward.z<0||Math.abs(toward.x)>.98||toward.y< -1.03){go(2);lastGust=clock+.92}
}
const ray=new T.Raycaster(),staticObjects=scene.children.filter(obj=>obj.material===finish)
function visitPoint(x,y){
  clearExhibit()
  ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
  const hit=ray.intersectObjects(staticObjects,false)[0]
  if(!hit)return
  const p=hit.point
  if(atExhibit(p))return
  if(Math.abs(p.x-tubX)<.919&&Math.abs(p.z-tubZ)<.373&&p.y<.788){
    if(p.y>.71&&p.y<.729){waterHit(p.x,p.z,clock);splash()}
    if(hit.distance>3.5)go(4)
    return
  }
  if(p.x>-1.21&&Math.abs(p.z-3.71)<.84&&p.y<1.84)return focusExhibit(exhibits.find(e=>e.id==='katana'))
  if(Math.hypot(p.x-ax,p.z-az)<.55&&p.y<1.01)return go(1)
  if(p.z<.4&&p.y>1.4&&p.y<2.39&&Math.abs(p.x+1.83)<.73)return go(3)
  if(p.y>.082||hit.distance>10.4){note(host.en?'Click a spot on the floor':'移動したい場所の床を選んでください',1350);return}
  const len=Math.hypot(here.x-p.x,here.z-p.z)
  const back=Math.min(.25,len*.11)
  p.lerp(here,back/Math.max(.001,len))
  stop();beginWalk(p.x,p.z)
  if(!path.length){note(host.en?'Click a clear spot on the floor':'通路の床を選んでください');return}
  showPoint()
  aim={yaw,pitch:clamp(tilt,-.39,-.167),h:1.48,lens:1}
  if(reduce){
    const dest=path[path.length-1]
    here.set(dest.x,aim.h,dest.z);tilt=aim.pitch;lens=1;path=[];aim=null
  }
}
let pinch=null
function zoomTo(z){
  lens=clamp(z,.92,3.25)
  if(aim)aim.lens=lens
}
function zoomToggle(){
  if(compare)return
  const target=lens<1.49?2.13:1.
  if(reduce)zoomTo(target)
  else if(aim)aim.lens=target
  else aim={yaw,pitch:tilt,h:here.y,lens:target}
}
$('zoom').onclick=zoomToggle
canvas.onpointerdown=e=>{
  if(!host.tour||compare||pinch||e.button!==0)return
  canvas.focus();canvas.setPointerCapture(e.pointerId)
  if(grip){
    const p=grip.now,q=new V(e.clientX,e.clientY,0)
    pinch={a:grip.id,b:e.pointerId,p,q,start:lens/dist2D(p,q)}
    grip=null;return
  }
  grip={id:e.pointerId,x:e.clientX,y:e.clientY,s:yaw,t:tilt,drag:false,now:new V(e.clientX,e.clientY,0)}
}
function dist2D(a,b){return Math.max(8,a.distanceTo(b))}
canvas.onpointermove=e=>{
  if(pinch){
    const {a,b,p,q,start}=pinch
    if(e.pointerId!==a&&e.pointerId!==b)return
    ;(e.pointerId===a?p:q).set(e.clientX,e.clientY,0)
    zoomTo(dist2D(p,q)*start)
    return
  }
  if(!grip||grip.id!==e.pointerId)return
  grip.now.set(e.clientX,e.clientY,0)
  const dx=e.clientX-grip.x,dy=e.clientY-grip.y
  if(!grip.drag&&Math.hypot(dx,dy)>4){grip.drag=true;grip.s=yaw;grip.t=tilt}
  if(grip.drag){
    stop()
    yaw=grip.s-dx*2.92*prefs.sensitivity/(lens*Math.max(600,innerWidth))
    tilt=clamp(grip.t-dy*2.16*prefs.sensitivity/(lens*Math.max(500,innerHeight)),-1.31,1.18)
  }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(pinch&&(pinch.a===e.pointerId||pinch.b===e.pointerId))pinch=null
  if(!grip||grip.id!==e.pointerId)return
  if(!grip.drag&&e.type==='pointerup')visitPoint(e.clientX,e.clientY)
  grip=null
}
canvas.onwheel=e=>{
  if(!host.tour||compare)return
  e.preventDefault()
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1)
  zoomTo(lens*Math.exp(-clamp(delta,-280,280)*.0013))
}
const joystick=$('stick')
function stickTo(e){
  if(!joystick.hasPointerCapture(e.pointerId))return
  const rect=joystick.getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2,mag=Math.max(27,Math.hypot(dx,dy))
  const dead=Math.hypot(dx,dy)<2
  stick.x=dead?0:dx/mag;stick.y=dead?0:-dy/mag
  joystick.firstElementChild.style.transform='translate('+stick.x*25+'px,'+-stick.y*25+'px)'
}
joystick.onpointerdown=e=>{joystick.setPointerCapture(e.pointerId);stickTo(e)}
joystick.onpointermove=stickTo
function release(){stick.x=stick.y=0;joystick.firstElementChild.style.transform='none'}
joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=release
// A same-origin host may use this view as a non-interactive background.
// Pointer, wheel and keyboard control only go to the tour after entry.
const embedded=document.documentElement.classList.contains('exhibit')
const host={tour:!embedded,hold:false,running:true,progress:0,x:0,y:0,dx:0,dy:0,en:false}
function signal(type){
  if(embedded)parent.postMessage({src:'ryo-workshop',type},location.origin)
}
function language(en){
  host.en=en;setStudioLang()
  document.documentElement.lang=en?'en':'ja'
  document.querySelector('header a').innerHTML=en?'RYO LAB <small>Back</small>':'RYO LAB <small>戻る</small>'
  const names=en?['Entrance','Bench','Fire','Shelf','Water']:['入口','作業台','炉','奥の棚','水槽']
  document.querySelectorAll('[data-view]').forEach(b=>b.textContent=names[+b.dataset.view])
  $('compare').textContent=en?'Reference':'見本'
  $('fan').lastChild.textContent=en?'Fan the flames':'炉に風を送る'
  $('keys').innerHTML=en?'<kbd>W A S D</kbd> Move · Drag to look around':'<kbd>W A S D</kbd> 移動 · ドラッグで見回す'
  const namesById={sound:['環境音','Sound'],hide:['操作パネルを隠す','Hide controls'],show:['操作パネルを表示','Show controls'],full:['全画面表示','Fullscreen'],zoom:['拡大','Zoom in']}
  for(const [id,label] of Object.entries(namesById))$(id).setAttribute('aria-label',label[+en])
}
// A short crossfade on return avoids sweeping the camera through furniture.
function blendBack(){
  if(reduce || !canvas.animate)return
  const old=document.createElement('canvas')
  old.id='last-pose'
  old.width=canvas.width;old.height=canvas.height
  const context=old.getContext('2d',{alpha:false})
  if(!context)return
  renderer.render(scene,camera)
  context.drawImage(canvas,0,0)
  body.insertBefore(old,document.querySelector('.shade'))
  const fade=old.animate([{opacity:1},{opacity:0}],{duration:390,easing:'ease-in-out',fill:'forwards'})
  fade.onfinish=fade.oncancel=()=>old.remove()
}
function switchTour(active){
  if(host.tour===active)return
  host.tour=active;host.hold=false
  for(const d of panelList)if(d.open)d.close()
  clearExhibit()
  clear();path=[];aim=null;bob=walk=0;gait.step=.3;marker.visible=false
  if(compare)toggleReference()
  if(body.classList.contains('quiet'))quiet()
  document.documentElement.classList.toggle('exhibit',!active)
  if(active){
    // The preview already rendered the actual eye position, tilt and lens.
    // Only grant input here. Changing camera parameters would cut to a new shot.
    mark(here.distanceTo(origin)<.14?0:-1)
    $('last-pose')?.remove()
    note(host.en?(coarse?'Swipe to look · Pinch to zoom':'Click the floor to move · Esc to return'):(coarse?'スワイプで見回す　·　ピンチで拡大':'床をクリックして移動　·　Esc で戻る'),3800)
    canvas.focus({preventScroll:true})
  }else{
    if(soundOn)setSound()
    if(ctx)ctx.suspend().catch(()=>{})
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
    mark(0)
    const position=here.clone(),heading=yaw,pitch=tilt,zoom=lens
    preview(0)
    if(position.distanceTo(here)>.04 || Math.abs(turnDiff(heading,yaw))+Math.abs(pitch-tilt)+Math.abs(zoom-lens)>.018)blendBack()
  }
  tick(0);renderer.render(scene,camera)
}
if(embedded){
  document.querySelector('header a').onclick=e=>{e.preventDefault();signal('exit')}
  addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==parent||e.data?.src!=='ryo-hero')return
    const {type,value}=e.data
    if(type==='hold')host.hold=!!value
    if(type==='tour')switchTour(!!value)
    if(type==='lang')language(value==='en')
    if(type==='run')host.running=!!value
    if(type==='scroll')host.progress=clamp(+value||0,0,1)
    if(type==='pointer'&&Array.isArray(value)){
      host.dx=clamp(+value[0]||0,-.5,.5);host.dy=clamp(+value[1]||0,-.5,.5)
    }
    if(type==='fan'&&!host.tour)lastGust=clock
  })
}
function preview(dt){
  const p=host.progress, k=p*p*(3-2*p), a=1-Math.exp(-dt*4.6)
  host.x+=(host.dx-host.x)*a;host.y+=(host.dy-host.y)*a
  const turn=camera.aspect<.9?.21:camera.aspect<1.4?.052:0
  const [x,z,u,v,w]=viewpoints[2]
  const f=refYaw-turn
  const drift=(1-k)*host.x*.103
  here.set(origin.x+(x-origin.x)*k+drift*.768,1.48-.27*k-(1-k)*host.y*.075,origin.z+(z-origin.z)*k+drift*.64)
  yaw=f+(Math.atan2(x-u,z-w)-f)*k+drift*.073
  tilt=k*Math.atan2(v-1.21,Math.hypot(u-x,w-z))+(1-k)*host.y*.011
  lens=(1+.133*k)*(1+.04*p)
}
const keys=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyQ','KeyE','ShiftLeft','ShiftRight']
const editing=el=>!!el?.closest?.('input,textarea,select,[contenteditable],dialog,[role="dialog"],[role="slider"],[data-settings],#settings')
addEventListener('focusin',e=>{if(editing(e.target))clear()})
addEventListener('keydown',e=>{
  if(!host.tour||e.defaultPrevented||e.isComposing||editing(e.target)||e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='KeyF'&&nearby&&!selected&&!compare){e.preventDefault();focusExhibit(nearby);return}
  if(e.code==='KeyG'&&!e.repeat){e.preventDefault();showSheet($('gallery'));return}
  if(e.code==='Escape'&&selected&&!document.fullscreenElement&&!compare&&!body.classList.contains('quiet')){e.preventDefault();stopTour();return}
  if(!e.repeat&&e.code==='KeyH')quiet()
  if(!e.repeat&&e.code==='KeyZ')zoomToggle()
  if(e.code==='Escape'&& !document.fullscreenElement){
    if(embedded)e.preventDefault()
    if(compare)toggleReference()
    else if(body.classList.contains('quiet'))quiet()
    else signal('exit')
    return
  }
  if(compare)return
  if(e.code==='Home'||e.code==='KeyR'||/^Digit[1-5]$/.test(e.code))clearExhibit()
  if(e.code==='Home'||e.code==='KeyR'){e.preventDefault();go(0)}
  if(!e.repeat&&/^Digit[1-5]$/.test(e.code))go(+e.code.slice(-1)-1)
  if(keys.includes(e.code)){e.preventDefault();moveKeys.add(e.code)}
})
addEventListener('keyup',e=>moveKeys.delete(e.code))
function clear(){moveKeys.clear();grip=null;pinch=null;brake();release()}
addEventListener('blur',clear)
document.addEventListener('visibilitychange',()=>{
  clear()
  if(ctx){if(document.hidden)ctx.suspend();else if(soundOn)ctx.resume().catch(()=>{})}
})
const key=k=>Number(moveKeys.has(k))
function followTrack(dt){
  let remaining=0,from=here
  for(const p of path){remaining+=Math.hypot(p.x-from.x,p.z-from.z);from=p}
  const speed=Math.min(1.79,Math.sqrt(remaining*7.9))
  gait.speed+=(speed-gait.speed)*(1-Math.exp(-dt*8.2))
  let budget=gait.speed*dt
  while(path.length){
    const p=path[0],dx=p.x-here.x,dz=p.z-here.z,len=Math.hypot(dx,dz)
    if(len<=budget+.0001){
      here.x=p.x;here.z=p.z;budget-=len;path.shift()
    }else{
      if(budget>0){here.x+=dx*budget/len;here.z+=dz*budget/len}
      break
    }
  }
  if(!path.length)gait.speed=0
}
function walkInput(x,z,dt){
  const mag=Math.max(1,Math.hypot(x,z)),pace=(key('ShiftLeft')||key('ShiftRight')?2.37:1.44)/mag
  const a=1-Math.exp(-dt*(x||z?11:17))
  gait.x+=((x*Math.cos(yaw)-z*Math.sin(yaw))*pace-gait.x)*a
  gait.z+=(-(x*Math.sin(yaw)+z*Math.cos(yaw))*pace-gait.z)*a
  if(Math.hypot(gait.x,gait.z)<.008){gait.x=gait.z=0;return}
  // Resolve axes separately so lateral motion continues along a wall.
  const count=Math.max(1,Math.ceil(dt*2.37/.048))
  for(let i=0;i<count;i++){
    const nx=here.x+gait.x*dt/count,nz=here.z+gait.z*dt/count
    if(can(nx,here.z))here.x=nx
    else gait.x=0
    if(can(here.x,nz))here.z=nz
    else gait.z=0
  }
}
function tick(dt){
  const ax=key('KeyD')-key('KeyA')+stick.x,az=key('KeyW')+key('ArrowUp')-key('KeyS')-key('ArrowDown')+stick.y
  const spin=key('ArrowLeft')-key('ArrowRight'),pitch=key('KeyE')-key('KeyQ')
  if(Math.abs(ax)+Math.abs(az)+Math.abs(spin)+Math.abs(pitch)>.01){
    stop();yaw+=spin*dt*1.33*prefs.sensitivity;tilt=clamp(tilt+pitch*dt*prefs.sensitivity,-1.3,1.19)
  }
  const x0=here.x,z0=here.z
  if(path.length)followTrack(dt)
  else if(host.tour)walkInput(ax,az,dt)
  const distance=Math.hypot(here.x-x0,here.z-z0),moved=distance>.0001
  if(aim){
    const f=1-Math.exp(-dt*(path.length?2.88:6.16))
    yaw+=turnDiff(yaw,aim.yaw)*f;tilt+=(aim.pitch-tilt)*f
    here.y+=(aim.h-here.y)*f;lens+=(aim.lens-lens)*f
    if(!path.length&&Math.abs(turnDiff(yaw,aim.yaw))+Math.abs(tilt-aim.pitch)+Math.abs(here.y-aim.h)+Math.abs(lens-aim.lens)<.002){
      yaw=aim.yaw;tilt=aim.pitch;lens=aim.lens;here.y=aim.h;aim=null
    }
  }else if(view===-1&&moved){here.y+=(1.48-here.y)*Math.min(1,dt*3.4)}
  const speed=dt>0?distance/dt:0
  if(moved){
    walk+=distance*tau/.76
    gait.step+=distance
    if(gait.step>=.76){
      gait.step%=.76
      footfall(clamp(speed/1.62,.33,1.1))
    }
  }
  const amount=prefs.bob&&!reduce?Math.min(1,speed/1.55):0
  bob+=(amount-bob)*(1-Math.exp(-dt*12))
  camera.position.copy(here);camera.position.y+=Math.sin(walk)*.01*bob
  fadePoint()
  camera.rotation.set(tilt,yaw,0,'YXZ')
  const magnified=lens>1.49
  if($('zoom').getAttribute('aria-pressed')!==String(magnified)){
    $('zoom').setAttribute('aria-pressed',String(magnified))
    $('zoom').title=magnified?'縮小（Z）':'拡大（Z）'
    $('zoom').setAttribute('aria-label',host.en?(magnified?'Zoom out':'Zoom in'):(magnified?'縮小':'拡大'))
  }
  camera.zoom=lens;camera.updateProjectionMatrix()
  // Set the original horizon at y=430 on a 1080px high frame.
  camera.projectionMatrix.elements[9]-=.203704*Math.min(1,camera.aspect/(16/9))*lens*Math.max(0,1-here.distanceTo(origin)*.77)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld(true)
}
let then=0
function render(now){
  requestAnimationFrame(render)
  if(document.hidden||(!host.tour&&!host.running))return
  if(now-then<(!host.tour?32:coarse?31:15))return
  if(!host.tour&&!host.hold)preview(Math.min(.1,(now-then)/1000))
  qualityStep(now-then)
  const dt=Math.min(.14,(now-then)/1000);then=now
  if(!compare)tick(dt)
  clock+=dt
  const age=Math.max(0,clock-lastGust),gust=(1-Math.exp(-10*age))*Math.exp(-1.43*age)*1.64
  U.skyClock.value=reduce?0:clock;U.time.value=clock;U.age.value=age;U.gust.value=gust
  U.intensity.value=1+gust*1.16+(reduce?0:.09*Math.sin(clock*12.)+.065*Math.sin(clock*19.4)+.079*Math.sin(clock*5.2))
  burst.visible=age>0&&age<2.26
  glow.position.copy(hearth).add(new V(-.176,.381,.074));glow.quaternion.copy(camera.quaternion)
  $('fan').classList.toggle('hot',age<.46)
  mixSound(gust)
  if(!compare){renderer.render(scene,camera);updateStudio(now);diagnostics(now)}
}
canvas.addEventListener('webglcontextlost',()=>{body.classList.remove('ready');$('loading').textContent='3D を再接続中…'})
canvas.addEventListener('webglcontextrestored',()=>{shadowBuffer.dispose();shadowBuffer=castOnce();capture();body.classList.add('ready')})
// Each display has a real location and an ordinary deep link. Opening a game
// in a separate tab leaves the camera and the user's settings intact.
const exhibits=[
  {id:'chess-ai',media:'chess',title:['Chess AI','Chess AI'],hint:['3Dチェス盤','3D chessboard'],link:'games/chess-ai/'},
  {id:'neon-typer',media:'typer',title:['NEON//TYPER','NEON//TYPER'],hint:['日本語タイピング','Typing game'],link:'games/neon-typer/'},
  {id:'haisen-lab',media:'haisen',title:['配線ラボ','Wiring Lab'],hint:['回路シミュレーター','Circuit simulator'],link:'games/haisen-lab.html'},
  {id:'profile',title:['永山 諒','Ryo Nagayama'],hint:['プロフィール・代表作','Profile and selected work'],link:'profile/'},
  {id:'shonai-drift',mark:'庄',title:['SHONAI DRIFT','SHONAI DRIFT'],hint:['庄内のコース地図','Shonai course map'],link:'index.html#works/shonai-drift',action:['作品紹介','Project']},
  {id:'github',mark:'&lt;/&gt;',title:['GitHub','GitHub'],hint:['公開リポジトリ','Public repositories'],link:'https://github.com/ryouriu159',action:['開く','Open']},
  {id:'workshop',mark:'本',title:['工房の開発記録','Workshop journal'],hint:['奥の棚・制作ノート','Books on the back shelf'],link:'workshop/journal/',action:['読む','Read']},
  {id:'katana',media:'katana',title:['玉鋼 刀鍛冶','Tamahagane'],hint:['炉のそばで作品を見る','Project at the hearth'],link:'games/katana/'}
]
const panelList=[$('gallery'),$('settings')]
const showingPanel=()=>panelList.some(d=>d.open)
let selected=null,nearby=null,trip=-1,nextStop=0,lookAtTime=0
const tagAnchor=new V()
const localized=v=>v[+host.en]
const txt=(ja,en)=>host.en?en:ja
function setStudioLang(){
  document.querySelectorAll('[data-en]').forEach(el=>{
    if(!el.dataset.ja)el.dataset.ja=el.textContent
    el.textContent=host.en?el.dataset.en:el.dataset.ja
  })
  $('options').setAttribute('aria-label',txt('工房の設定','Workshop settings'))
  $('journal').href='./journal/'+(host.en?'?lang=en':'')
  $('spotClose').setAttribute('aria-label',txt('展示案内を閉じる','Close exhibit'))
  $('stick').setAttribute('aria-label',txt('移動スティック','Walk joystick'))
  $('places').setAttribute('aria-label',txt('視点を移動','Viewpoints'))
  $('options').title=txt('設定・撮影','Settings and photo')
  $('view').setAttribute('aria-label',txt('工房。床を押して移動、ドラッグで見回す','Workshop. Click the floor to move and drag to look around.'))
  $('browse').title=txt('展示に移動','Walk to an exhibit')
  $('directory').replaceChildren()
  for(const item of exhibits){
    const b=document.createElement('button')
    b.className='entry'
    b.innerHTML=(item.media?'<img alt="" width="70" height="46" loading="lazy" src="../media/'+item.media+'.webp">':'<span class="book" aria-hidden="true">'+(item.mark||'RN')+'</span>')+
      '<span>'+localized(item.title)+'<small>'+localized(item.hint)+'</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>'
    b.onclick=()=>{$('gallery').close();focusExhibit(item)}
    $('directory').append(b)
  }
  if(selected)describe(selected)
}
function describe(item){
  $('spot').hidden=false
  $('ui').classList.add('has-spot')
  $('spotName').textContent=localized(item.title)
  $('spotKind').textContent=localized(item.hint)
  $('spotOpen').href=(item.id==='github'?'':'../')+item.link+((item.id==='profile'||item.id==='workshop')&&host.en?'?lang=en':'')
  $('spotOpen').textContent=(item.action?localized(item.action):item.id==='profile'?txt('開く','Open'):txt('遊ぶ','Play'))+' ↗'
  $('spotNotes').hidden=!!item.action||item.id==='profile'
  $('spotNotes').href='../index.html#works/'+(item.id==='profile'?'workshop':item.id)
}
function clearExhibit(){
  selected=null;nearby=null;trip=-1;nextStop=0
  $('ui').classList.remove('has-spot')
  $('spot').hidden=$('tourStop').hidden=$('benchFocus').hidden=true
}
function focusExhibit(item,automatic=false){
  if(compare)toggleReference()
  if(!automatic)clearExhibit()
  if(item.id==='katana')go(2)
  else{
    const where=displays.find(d=>d.id===item.id)
    if(!where)return
    const [x,z,h]=where.eye,c=where.center
    beginWalk(x,z);mark(-1)
    const delta=Math.hypot(c.x-x,c.z-z)
    aim={yaw:Math.atan2(x-c.x,z-c.z),pitch:Math.atan2(c.y-h,delta),h,lens:camera.aspect<.72?clamp(camera.aspect*(item.id==='shonai-drift'?1.37:item.id==='workshop'?1.71:item.id==='chess-ai'?1.85:2.10),.56,1.10):1.08}
    if(reduce){here.set(x,h,z);yaw=aim.yaw;tilt=aim.pitch;lens=aim.lens;path=[];aim=null}
  }
  if(!automatic&&soundOn&&ctx?.state==='running'){
    const pitch=({'chess-ai':1090,'neon-typer':2840,'haisen-lab':1890,profile:490,workshop:520})[item.id]||660
    noiseHit(footBus,pitch,1.8,.07,ctx.currentTime,.057)
    noiseHit(footBus,pitch*.49,1.04,.034,ctx.currentTime+.044,.092)
  }
  selected=item;nextStop=0
  $('benchFocus').hidden=true
  $('note').classList.add('gone')
  describe(item)
  if(automatic)$('tourStop').hidden=false
  canvas.focus({preventScroll:true})
}
function stopTour(){
  clearExhibit();stop();brake();canvas.focus({preventScroll:true})
}
function atExhibit(p){
  let nearest=null,dist=Infinity
  for(const d of displays){
    const n=d.center.distanceTo(p)
    if(n<d.radius && n<dist){dist=n;nearest=d}
  }
  if(!nearest)return false
  focusExhibit(exhibits.find(v=>v.id===nearest.id))
  return true
}
function updateStudio(now){
  if(!host.tour || showingPanel() || compare || document.hidden)return
  if(trip>=0 && !path.length && !aim){
    if(!nextStop)nextStop=now+4200
    if(now>=nextStop){
      if(++trip<exhibits.length)focusExhibit(exhibits[trip],true)
      else{trip=-1;$('tourStop').hidden=true}
    }
  }
  if(selected || body.classList.contains('quiet') || now<lookAtTime)return
  lookAtTime=now+70
  let best=2
  nearby=null
  for(const d of displays){
    if(here.distanceTo(d.center)>2.25)continue
    tagAnchor.copy(d.center).project(camera)
    if(Math.abs(tagAnchor.x)>.75||Math.abs(tagAnchor.y)>.59||Math.abs(tagAnchor.z)>1)continue
    const score=Math.hypot(tagAnchor.x,tagAnchor.y)
    if(score>=best)continue
    best=score;nearby=exhibits.find(v=>v.id===d.id)
    const el=$('benchFocus')
    el.style.left=clamp((tagAnchor.x+1)*innerWidth/2,92,innerWidth-92)+'px'
    el.style.top=clamp((1-tagAnchor.y)*innerHeight/2-24,110,innerHeight-126)+'px'
  }
  $('benchFocus').hidden=!nearby
  if(nearby)$('benchFocus').textContent=localized(nearby.title)
}
function showSheet(el){
  if(compare)toggleReference()
  stopTour()
  if(!el.open)el.showModal()
}
$('options').onclick=()=>showSheet($('settings'))
$('browse').onclick=()=>showSheet($('gallery'))
$('benchFocus').onclick=()=>{if(nearby)focusExhibit(nearby)}
$('spotClose').onclick=$('tourStop').onclick=stopTour
$('tourStart').onclick=()=>{
  $('gallery').close()
  trip=0;focusExhibit(exhibits[0],true)
}
for(const d of panelList){
  d.querySelector('.dismiss').onclick=()=>d.close()
  d.addEventListener('click',e=>{
    const r=d.getBoundingClientRect()
    if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()
  })
  d.addEventListener('cancel',e=>{e.preventDefault();d.close()})
}
function updateLighting(){
  const climate=U.climate.value
  climate.set(+(prefs.light==='evening'),+(prefs.light==='night'),['clear','rain','snow','mist'].indexOf(prefs.weather))
  U.exposure.value=prefs.exposure
}
updateLighting()
for(const id of Object.keys(prefs)){
  const el=$(id),out=el.parentElement.querySelector('output')
  function show(){if(out)out.textContent=id==='volume'?Math.round(prefs[id]*100)+'%':prefs[id].toFixed(2)+'×'}
  if(id==='bob')el.checked=prefs[id]
  else el.value=String(prefs[id])
  show()
  el.oninput=()=>{
    prefs[id]=id==='bob'?el.checked:['quality','weather','light'].includes(id)?el.value:Number(el.value)
    show()
    if(id==='quality')qualityStep(0)
    updateLighting()
    try{localStorage.setItem('ryo-workshop-1',JSON.stringify(prefs))}catch{}
  }
}
$('statsToggle').onclick=()=>{
  $('metrics').hidden=!$('metrics').hidden
  $('statsToggle').setAttribute('aria-pressed',String(!$('metrics').hidden))
}
// The diagnostic view reads the same expanded bounds and remaining waypoints
// as the collision solver. Throttle its redraw independently of the GPU.
let mapFrame=-Infinity
const radar=$('floorplan'), ink=radar.getContext('2d')
function drawPlan(now){
  if(now-mapFrame<85||!ink)return
  mapFrame=now
  const px=x=>139+x*15.4,pz=z=>8+z*15.4
  ink.setTransform(2,0,0,2,0,0);ink.clearRect(0,0,148,152)
  ink.fillStyle='#eacfa81c';ink.fillRect(px(-8.1),pz(.1),124.74,129)
  ink.lineWidth=.6;ink.strokeStyle='#ecce9860';ink.strokeRect(px(-8.1),pz(.1),124.74,129)
  for(const [l,t,r,b] of obstacles){
    ink.fillStyle='#edbe7221';ink.fillRect(px(l-.185),pz(t-.185),(r-l+.37)*15.4,(b-t+.37)*15.4)
    ink.fillStyle='#eed7ba69';ink.fillRect(px(l),pz(t),(r-l)*15.4,(b-t)*15.4)
  }
  for(const {center:c,id} of displays){
    ink.fillStyle=id===selected?.id?'#fff':'#f7a652'
    ink.fillRect(px(c.x)-1.8,pz(c.z)-1.8,3.6,3.6)
  }
  ink.fillStyle='#f7a652';ink.fillRect(px(hearth.x)-2,pz(hearth.z)-2,4,4)
  ink.strokeStyle='#7ff5e8';ink.lineWidth=1.5
  ink.beginPath();ink.moveTo(px(here.x),pz(here.z))
  for(const p of path)ink.lineTo(px(p.x),pz(p.z))
  ink.stroke()
  ink.save()
  ink.translate(px(here.x),pz(here.z));ink.rotate(-yaw)
  ink.beginPath();ink.moveTo(0,0);ink.lineTo(-9,-19);ink.lineTo(9,-19)
  ink.fillStyle='#98fff346';ink.fill()
  ink.beginPath();ink.moveTo(0,-6);ink.lineTo(3.8,3);ink.lineTo(0,1.9);ink.lineTo(-3.8,3)
  ink.fillStyle='#a4fffa';ink.fill();ink.restore()
}

let sampled=0,epoch=0
function diagnostics(now){
  if($('metrics').hidden||!host.tour)return
  drawPlan(now)
  if(!epoch||now-epoch>2900){epoch=now;sampled=0}
  sampled++
  if(now-epoch>=850){
    const stats=renderer.info.render
    $('counts').textContent=Math.round(1000*sampled/(now-epoch))+' fps   '+canvas.width+' × '+canvas.height+'\n'+stats.triangles.toLocaleString()+' tris   '+stats.calls+' draws'
    sampled=0;epoch=now
  }
}
$('snap').onclick=()=>{
  $('settings').close()
  renderer.render(scene,camera)
  canvas.toBlob(blob=>{
    if(!blob){note(txt('撮影できませんでした','Could not save the photo'));return}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob);a.download='ryo-lab-'+Date.now()+'.png'
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  },'image/png')
}
setStudioLang()
if(!embedded && new URLSearchParams(location.search).get('lang')==='en')language(true)

if(embedded)preview(0)
tick(0);capture();renderer.render(scene,camera)
if(renderer.info.programs.some(p=>p.diagnostics?.runnable===false))throw new Error('Shader compilation failed')
body.classList.add('ready')
const locationParams=new URLSearchParams(location.search)
const startPoint=['entry','bench','fire','shelf','water'].indexOf(locationParams.get('view'))
const startExhibit=exhibits.find(e=>e.id===locationParams.get('exhibit'))
if(embedded)signal('ready')
else if(startExhibit)focusExhibit(startExhibit)
else if(startPoint>0){$('note').classList.add('gone');go(startPoint)}
else note(coarse?txt('左で移動　·　スワイプで見回す　·　ピンチで拡大','Walk with the left stick · Swipe to look · Pinch to zoom'):txt('床をクリックして移動　·　ホイールで拡大　·　H で表示を隠す','Click to walk · Scroll to zoom · H hides the controls'),4500)
requestAnimationFrame(render)
