// @ts-nocheck
// 刀鍛冶の工房：AIで描いた1枚の絵を3枚のレイヤー（奥・中・手前）に分け、奥行きで立体にして光を当て直す
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
function pixels(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  return x.getImageData(0, 0, img.width, img.height).data;
}

export async function mountForge(host, opts = {}) {
  const base = opts.base || './';
  const small = !!opts.small;
  const meta = await fetch(base + 'meta.json').then(r => r.json());
  const [depthImg, foreImg] = await Promise.all([loadImg(base + 'depth.png'), loadImg(base + 'fore_mask.png')]);
  const TL = new THREE.TextureLoader();
  const [backTex, midTex, foreTex, emTex] = await Promise.all(['back.webp', 'mid.webp', 'fore.webp', 'emissive.png'].map(f => TL.loadAsync(base + f)));
  for (const t of [backTex, midTex, foreTex]) t.colorSpace = THREE.SRGBColorSpace;
  for (const t of [backTex, midTex, foreTex]) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; }
  emTex.generateMipmaps = false; emTex.minFilter = THREE.LinearFilter;

  const W = meta.w, H = meta.h;
  const dpx = pixels(depthImg), apx = pixels(foreImg);
  const tx = Math.tan(THREE.MathUtils.degToRad(meta.hfov) / 2), ty = tx * H / W;
  const zOf = g => 1 / (1 / meta.zf + (g / 255) * (1 / meta.zn - 1 / meta.zf));
  const at = (ch, x, y) => dpx[(y * W + x) * 4 + ch];
  const unproject = (u, v, z) => [(u * 2 - 1) * tx * z, (1 - v * 2) * ty * z, -z];

  // 奥行き画像の1チャンネルから、凹凸のある面を作る
  function layerGeo(ch, step, cut, alphaGate) {
    const GX = Math.floor((W - 1) / step) + 1, GY = Math.floor((H - 1) / step) + 1;
    const pos = new Float32Array(GX * GY * 3), uv = new Float32Array(GX * GY * 2), zz = new Float32Array(GX * GY), al = new Uint8Array(GX * GY);
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const x = Math.min(i * step, W - 1), y = Math.min(j * step, H - 1), k = j * GX + i;
      const z = zOf(at(ch, x, y)); zz[k] = z;
      const u = x / (W - 1), v = y / (H - 1);
      const p = unproject(u, v, z); pos.set(p, k * 3);
      uv[k * 2] = u; uv[k * 2 + 1] = 1 - v;
      al[k] = alphaGate ? apx[(y * W + x) * 4] : 255;
    }
    const idx = [];
    for (let j = 0; j < GY - 1; j++) for (let i = 0; i < GX - 1; i++) {
      const a = j * GX + i, b = a + 1, c = a + GX, d = c + 1;
      if (alphaGate && al[a] + al[b] + al[c] + al[d] < 8) continue;
      if (cut) {
        const mx = Math.max(zz[a], zz[b], zz[c], zz[d]), mn = Math.min(zz[a], zz[b], zz[c], zz[d]);
        if (mx / mn > cut && (ch!==1 || i/GX<.49)) continue;
      }
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    // Smooth quantization in the depth map but never across layer boundaries.
    const normals=g.getAttribute('normal')
    const src=normals.array.slice()
    for(let j=2;j<GY-2;j++)for(let i=2;i<GX-2;i++){
      const k=j*GX+i
      if(alphaGate&&!al[k])continue
      let nx=0,ny=0,nz=0
      for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
        const h=k+y*GX+x
        if(Math.abs(zz[h]-zz[k])>.065*zz[k])continue
        nx+=src[3*h];ny+=src[3*h+1];nz+=src[3*h+2]
      }
      const inv=1/Math.max(.0001,Math.sqrt(nx*nx+ny*ny+nz*nz))
      normals.setXYZ(k,nx*inv,ny*inv,nz*inv)
    }
    return g;
  }

  const px = (x, y, ch = 1) => new THREE.Vector3(...unproject(x / (W - 1), y / (H - 1), zOf(at(ch, x, y))));
  const forgeP = px(meta.pts.forge[0], meta.pts.forge[1]).add(new THREE.Vector3(-0.15, 0.35, 0.5));

  const U = {
    uBlast:{value:0}, uAge:{value:30}, uForge: { value: forgeP }, uHand: { value: new THREE.Vector3(0, 0, -4) },
    uForgeI: { value: 1 }, uBladeI: { value: 1 }, uHandI: { value: 0 }, uT: { value: 0 }, tEm: { value: emTex },
  };
  // Layers share the same UV space, including the coordinates of the hearth.
  // Work in linear color until the final output pass.
  const frag = (layerKind) => /* glsl */`
    uniform sampler2D tMap, tEm;
    uniform vec3 uForge, uHand;
    uniform float uForgeI, uBladeI, uHandI, uT, uBlast;
    varying vec2 vUv; varying vec3 vP; varying vec3 vN;
    float hash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise2(vec2 p){
      vec2 k=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),
        mix(hash(k+vec2(0,1)),hash(k+vec2(1,1)),f.x),f.y);
    }
    float bell(vec2 p){return exp(-dot(p,p));}
    float diffuse(vec3 normal,vec3 delta){
      return .32+.68*clamp(dot(normal,normalize(delta)),0.,1.);
    }
    void main(){
      vec2 uv=vUv;
      vec4 em=texture2D(tEm,uv);
      vec2 q=(uv-vec2(.787,.285))*vec2(1.778,1.);
      float fire=uForgeI, blast=uBlast;
      float zone=bell((q-vec2(.0,.105))*vec2(9.,4.8));
      float f=0., tip=0., fog=0.;
      ${layerKind !== 2 ? `
        if(zone>.005){
          vec2 drift=vec2(q.x*35.,q.y*13.-uT*2.2-blast*.6);
          float n=noise2(drift);
          float fine=noise2(drift*2.45-vec2(0.,uT*1.7));
          float sway=(n-.5)*.034+(fine-.5)*.012;
          float heat=zone*(.035+.52*em.r+.18*blast)*smoothstep(.001,.064,q.y)*(1.-smoothstep(.058,.162,abs(q.x)));
          uv+=heat*vec2(sway,.022*(fine-.5)-.024*blast);
          vec2 p=q-vec2(sway*(.34+q.y*4.),(.021+.047*blast));
          float y=p.y+.048;
          float w=.042*(.85+blast*.34);
          float tongue=1.-smoothstep(.01,1.,abs(p.x)/w+y*3.7-.86*n-.24*fine);
          f=tongue*smoothstep(-.01,.055,y)*(1.-smoothstep(.11,.34,y));
          tip=pow(max(0.,f),2.)*fire;
          fog=zone*max(n*.82+fine*.35-.32,0.)*smoothstep(.08,.29,q.y);
        }
      ` : '' }
      vec4 tex=texture2D(tMap,uv);
      ${layerKind===2?'if(tex.a < .5) discard;':''}
      vec3 c=tex.rgb;
      vec3 N=normalize(vN);
      float y=uv.y;
      vec3 light=c*mix(vec3(.68,.68,.75),vec3(.86,.96,1.14),smoothstep(.2,.95,y));
      vec3 delta=uForge-vP;
      float side=.38+.49*diffuse(N,delta);
      float spill=bell((q-vec2(.0,-.028))*vec2(2.55,3.7));
      float mantle=bell((q-vec2(.0,.128))*vec2(4.2,3.35));
      float pool=bell((q+vec2(.13,.155))*vec2(2.9,10.));
      float lit=side*(.8+fire*.85);
      light+=(c+.022)*vec3(1.,.348,.072)*(spill*1.8+pool*2.6)*lit*(1.-zone*.93)*(1.+blast*.96);
      light+=(c+.015)*vec3(.08,.22,.69)*mantle*(.34+lit)*(1.-.79*zone);
      light+=vec3(.106,.38,1.0)*(tip*.47+fog*.123)*(1.+blast*.32);
      light+=vec3(1.,.205,.018)*bell((q+vec2(.015,.027))*vec2(10.,20.))*(.093+.051*fire+.18*blast);
      light+=c*em.r*(.034+.12*fire)*zone;
      light+=c*vec3(.27,.72,1.)*em.g*(.4+.6*uBladeI);
      vec3 hand=uHand-vP;
      float warm=(.31+.57*diffuse(N,hand))*uHandI/(1.+dot(hand,hand)*4.6);
      light+=(c+.012)*vec3(2.9,1.48,.52)*warm;
      // Window light through the pitched roof. Break it up around the beams.
      float depth=smoothstep(1.9,6.8,-vP.z);
      float axis=uv.x-(1.-y)*.32;
      float haze=bell(vec2((axis-.286)*10.,(y-.75)*1.97));
      float bands=.24+.10*sin(axis*151.)+.064*sin(axis*306.+.5)+.12*sin(axis*47.)+.16*noise2(vec2(113.*axis,1.));
      float air=noise2(vec2(uv.x*6.-uT*.075,y*4.+uT*.051));
      light+=vec3(.062,.124,.218)*haze*smoothstep(.2,.7,y)*(.31+.69*depth)*(.32+air)*max(0.,bands);
      light+=c*vec3(.16,.29,.42)*haze;
      light+=vec3(.06,.016,.002)*pool*(.62+blast)*(1.-zone)*smoothstep(.43,.76,uv.x);
      light+=vec3(.004,.009,.017)*depth*(.29+air)*smoothstep(.15,.6,uv.x);
      // Plumes drift under the hood, with an amber rim during each gust.
      if(zone>.008 && q.y>.052 && q.y<.411){
        vec2 v=vec2(q.x*11.5,q.y*6.1-uT*.65);
        float flow=noise2(v+vec2(0.,-uT*.47));
        float eddy=noise2(v*2.52+vec2(flow*1.74,.23*uT));
        float curl=noise2(v*5.09+vec2(eddy,flow)*1.42);
        float smoke=smoothstep(.36,.81,flow*.49+eddy*.32+curl*.19);
        smoke*=smoothstep(.052,.19,q.y)*(1.-smoothstep(.27,.411,q.y));
        smoke*=bell(vec2((q.x+.028*sin(10.*q.y-uT))*(11.-10.*q.y),0.));
        light+=smoke*(vec3(.048,.064,.106)+blast*vec3(.22,.101,.024));
      }
      light+=vec3(.008,.016,.053)*zone*(.82*fire+blast)*(.28+air);
      // Compress highlights before bloom, keeping blue in the body of the flame.
      float peak=max(max(light.r,light.g),light.b);
      if(peak>.49)light*=(.49+.80*(1.-exp(-1.25*(peak-.49))))/peak;
      gl_FragColor=vec4(max(light,vec3(0.)),1.);
      #include <colorspace_fragment>
    }`;
  const vert = /* glsl */`varying vec2 vUv; varying vec3 vP; varying vec3 vN;
    void main(){ vUv = uv; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
  const mk = (tex, kind) => new THREE.ShaderMaterial({ uniforms: { ...U, tMap: { value: tex } }, vertexShader: vert, fragmentShader: frag(kind) });

  const s = small ? 2 : 1;
  const back = new THREE.Mesh(layerGeo(2, 7 * s, 0, false), mk(backTex, 0));
  const mid = new THREE.Mesh(layerGeo(1, 2 * s, 1.38, false), mk(midTex, 1));
  const fore = new THREE.Mesh(layerGeo(0, 2 * s, 1.24, true), mk(foreTex, 2));
  back.renderOrder = 0; mid.renderOrder = 1; fore.renderOrder = 2;
  // 奥のレイヤーは少しだけ奥へ押して、中のレイヤーと重ならないように
  back.scale.setScalar(1.048);

  // ---- 3Dのタイトル（中のレイヤーの柱や吊るした道具の「後ろ」を通る） ----
  let title = null;
  if (opts.title !== false) {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512;
    const c = cv.getContext('2d');
    c.fillStyle = '#f1e8dc'; c.textBaseline = 'middle';
    c.font = `400 330px ${opts.titleFont || '"Bebas Neue", "Oswald", Impact, sans-serif'}`;
    const leftWidth=c.measureText('RYO').width
    const gap=165
    c.fillText('RYO',18,256)
    c.fillText('LAB',18+leftWidth+gap,256)
    var textFrac=(leftWidth+gap+c.measureText('LAB').width+18)/2048
    var breakAt=(18+leftWidth+gap*.5)/2048
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const zt = zOf(110), wt = 2 * tx * zt * 0.62;
    title = new THREE.Mesh(new THREE.PlaneGeometry(wt, wt / 4), new THREE.MeshBasicMaterial({ map: t, depthTest:false, transparent: true, depthWrite: false, opacity: 0.95 }));
    title.position.set(...unproject(0.08 + 0.31, 0.40, zt)); title.position.z = -zt;
    title.renderOrder = 1.5;
  }
  let titleY = title ? title.position.y : 0;
  const zTitle = title ? -title.position.z : 0;

  // Embers trace the local velocity field. A short gust gives each
  // ember its own launch angle. Dust remains on a different time scale.
  function sparks(n, origin, spread, dust=false, burst=false) {
    const g=new THREE.BufferGeometry()
    const seed=new Float32Array(n*4)
    for(let i=0;i<seed.length;i++)seed[i]=Math.random()
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3))
    g.setAttribute('seed',new THREE.BufferAttribute(seed,4))
    const m=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{uT:U.uT,uO:{value:origin},uS:{value:spread},uPx:{value:1},uAge:U.uAge},
      vertexShader:`attribute vec4 seed; uniform float uT,uPx,uAge; uniform vec3 uO,uS;
      varying vec4 tint; varying vec2 tangent;
      void main(){
        vec3 p=uO+(seed.xyz-.5)*uS;
        float size;
        ${dust?`
          float t=uT*(.035+.058*seed.y);
          p.x+=.25*sin(t*2.+seed.w*51.);
          p.y+=.18*cos(t*2.6+seed.x*33.);
          p.z+=.23*sin(t+seed.z*21.);
          size=.74+seed.w*1.32;
          tangent=vec2(0.);
          tint=vec4(mix(vec3(1.,.65,.27),vec3(.67,.86,1.),seed.y),.085+.4*pow(abs(sin(t*3.+seed.w*44.)),6.));
        `:`
          float life=${burst?'1.1+seed.z*1.56':'1.1+seed.w*2.25'};
          float t=${burst?'max(0.,uAge-seed.x*.32)':'mod(uT+seed.x*life*7.,life)'};
          float k=clamp(t/life,0.,1.);
          float theta=seed.z*6.28;
          float vx=(seed.x-.56)*.34;
          float vy=.4+.8*seed.y;
          ${burst?`
            vx=(seed.x-.55)*1.38;
            vy=1.43+1.62*seed.w;
            p+=vec3(vx*t,vy*t-1.12*t*t,seed.y*.88*t);
            vy-=2.24*t;
          `:`
            p.y+=t*vy;
            p.x+=t*vx+.126*sin(theta+t*3.)*k;
            p.z+=.08*t+.094*cos(t*2.+theta);
            vx+=.34*cos(theta+t*3.)*k;
          `}
          tangent=normalize(vec2(vx,-vy)+vec2(.0001));
          size=(2.2+3.41*seed.z)*(1.1-.32*k)*${burst?'1.55':'1.'};
          float fade=smoothstep(.0,.065,k)*(1.-smoothstep(.27,.98,k));
          float flash=.67+.33*sin(seed.y*68.+uT*11.);
          vec3 c=mix(vec3(2.4,.29,.028),vec3(3.65,1.67,.31),1.-k);
          if(seed.w>.7)c=vec3(.54,1.18,2.4);
          tint=vec4(c,fade*flash);
        `}
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(uPx*size*4.2/max(.1,-mv.z),1.,24.);
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader:`varying vec4 tint; varying vec2 tangent;
        void main(){
          vec2 p=gl_PointCoord-.5;
          vec2 d=${dust?'p':'vec2(dot(p,tangent),dot(p,vec2(-tangent.y,tangent.x))*2.6)'};
          float a=exp(-dot(d,d)*18.)+.105*exp(-dot(p,p)*13.);
          gl_FragColor=vec4(tint.rgb,a*tint.a);
        }`
    })
    const p=new THREE.Points(g,m);p.frustumCulled=false;return p
  }
  const plume=forgeP.clone().add(new THREE.Vector3(.08,-.27,-.29))
  const sp=sparks(small?96:210,plume,new THREE.Vector3(.61,.185,.37))
  const motes=sparks(small?90:248,new THREE.Vector3(0,0,-4.6),new THREE.Vector3(5.6,3.2,4.1),true)
  const gust=sparks(small?66:146,plume,new THREE.Vector3(.31,.18,.2),false,true)
  gust.visible=false
  // ---- 描画 ----
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default' });
  let ratioLimit=small?1.4:1.7;
  renderer.setClearColor(0x070505); renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  const scene = new THREE.Scene(); scene.add(back, mid, fore, sp, motes, gust); if (title) scene.add(title);
  const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.05, 100);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.27, 0.46, .82); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = host.clientWidth, h = host.clientHeight, a = w / h;
    if(!w||!h)return
    const ratio=Math.min(ratioLimit,devicePixelRatio,Math.sqrt((small?540000:1780000)/(w*h)))
    renderer.setPixelRatio(ratio); composer.setPixelRatio(ratio)
    renderer.setSize(w, h, false); composer.setSize(w,h);
    const v = a > W / H ? 2 * Math.atan(tx / a) : 2 * Math.atan(ty);
    cam.fov = THREE.MathUtils.radToDeg(v) * 0.92; cam.aspect = a; cam.updateProjectionMatrix();
    if(a<1.54){
      const offset=Math.min((tx/Math.tan(cam.fov*Math.PI/360)/a-1)*.48,Math.max(0,.563/a-.193))
      cam.setViewOffset(w,h,w*offset,0,w,h)
    }else cam.clearViewOffset()
    const pr=renderer.getPixelRatio()*Math.max(.72,h/840)*1.15;
    gust.material.uniforms.uPx.value = sp.material.uniforms.uPx.value = motes.material.uniforms.uPx.value = pr;
  }
  resize(); addEventListener('resize', resize);
  const ro = new ResizeObserver(resize); ro.observe(host);

  const st = { titleIn: 0, mx: 0, my: 0, sx: 0, sy: 0, inside: 0, hand: 0, scroll: 0, ss: 0 };
  const move=(e)=>{
    const r=host.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
    if(x<0||x>1||y<0||y>1){leave();return}
    st.mx=x*2-1;st.my=1-2*y;st.inside=1
  }
  function leave(){st.inside=0;st.mx=0;st.my=0}
  const up=e=>{if(e.pointerType!=='mouse')leave()}
  addEventListener('pointermove',move,{passive:true})
  addEventListener('pointerdown',move,{passive:true})
  addEventListener('pointerup',up)
  addEventListener('pointercancel',leave)
  document.addEventListener('pointerleave',leave)
  const ray=new THREE.Raycaster(),sample=new THREE.Vector3()
  // Reproject into the original camera and refine with two depth samples.
  // No full mesh intersection or per-frame triangle walk is necessary.
  function followHand(dt){
    if(!st.inside)return
    cam.updateMatrixWorld()
    ray.setFromCamera({x:st.sx,y:st.sy},cam)
    const {origin,direction}=ray.ray
    let z=4
    for(let i=0;i<2;i++){
      ray.ray.at((-z-origin.z)/direction.z,sample)
      const x=Math.max(0,Math.min(W-1,Math.round((.5+sample.x/(2*tx*z))*(W-1))))
      const y=Math.max(0,Math.min(H-1,Math.round((.5-sample.y/(2*ty*z))*(H-1))))
      z=zOf(at(apx[4*(x+y*W)]>128?0:1,x,y))
    }
    ray.ray.at((-z-origin.z)/direction.z-.34,sample)
    U.uHand.value.lerp(sample,1-Math.exp(-dt*9))
  }
  const noise = t => Math.sin(t * 7.3) * 0.5 + Math.sin(t * 13.1 + 1.3) * 0.3 + Math.sin(t * 23.7 + 2.1) * 0.2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = new THREE.Vector3(0, 0, -8), tmp = new THREE.Vector3();
  let running = true, last = performance.now(), T = 0, fireTime=-50, raf=0, frames=0, slow=0, disposed=false;

  function frame(now) {
    raf=0
    if (!running||disposed||document.hidden) return;
    if(now-last<(small?31:15)){raf=requestAnimationFrame(frame);return}
    if(now-last>48)slow++
    if(++frames===50&&slow>26&&renderer.getPixelRatio()>.82){ratioLimit=renderer.getPixelRatio()*.78;resize()}
    const dt = Math.min(0.085, (now - last) / 1000); last = now; T += dt;
    const k = Math.min(1, dt * 3);
    st.sx += (st.mx - st.sx) * k; st.sy += (st.my - st.sy) * k; st.ss += (st.scroll - st.ss) * Math.min(1, dt * 5);
    const p = st.ss, idle = reduce ? 0 : 1;
    // スクロールで炉に近づく
    cam.position.set(st.sx * (small?.032:.128) + p * (small?.04:.23) + Math.sin(T * 0.21) * (small?.012:.026) * idle, st.sy * (small?.021:.087) - p * 0.15 + Math.sin(T * 0.17) * (small?.014:.025) * idle, -p * (small?.16:.72));
    tmp.copy(target).lerp(forgeP, p * (small?.049:.32)); cam.lookAt(tmp); const zf = 1 - (small?.037:.14) * p; if (Math.abs(cam.zoom - 1 / zf) > 1e-4) { cam.zoom = 1 / zf; cam.updateProjectionMatrix(); }
    followHand(dt)
    const age=T-fireTime
    const blast=(1-Math.exp(-age*11))*Math.exp(-age*1.48)*1.48
    U.uAge.value=age; U.uBlast.value=blast; gust.visible=age<3.1
    bloom.strength=.27+.093*blast
    st.hand += ((st.inside ? 1 : 0) - st.hand) * Math.min(1, dt * 4);
    U.uForgeI.value = 1 + blast*1.44 + 0.18 * noise(T * (reduce ? 0.2 : 1));
    U.uBladeI.value = 0.75 + 0.25 * Math.sin(T * 1.3) + 0.08 * noise(T * 0.7 + 3.0);
    U.uHandI.value = st.hand * 0.9; U.uT.value = reduce ? 0 : T;

    if (title) { title.material.opacity = 0.95 * st.titleIn * (1 - Math.min(1, p * 2.2)); title.position.y = titleY - (1 - st.titleIn) * 0.12; }
    composer.render();
    raf=requestAnimationFrame(frame)
  }
  function sync(){
    cancelAnimationFrame(raf);raf=0;last=performance.now()
    if(running&&!document.hidden&&!disposed)raf=requestAnimationFrame(frame)
  }
  document.addEventListener('visibilitychange',sync)
  sync()
  return {
    layers: { back, mid, fore },
    setTitleIn(v) { st.titleIn = v; },
    // 柱の画面上のx座標（タイトルの空白を柱に合わせるため）
    pillarX() {
      const hr = host.getBoundingClientRect();
      const c0 = cam.position.clone(), q = cam.quaternion.clone();
      cam.position.set(0, 0, 0); cam.lookAt(target); cam.updateMatrixWorld();
      const v = px(277, 300, 1).project(cam);
      cam.position.copy(c0); cam.quaternion.copy(q); cam.updateMatrixWorld();
      return hr.left + (v.x * 0.5 + 0.5) * hr.width;
    },
    // HTMLの見出しの位置（画面上のpx）に合わせて、3Dのタイトルを置く
    placeTitle(r) {
      if (!title) return;
      const hr = host.getBoundingClientRect();
      const c0 = cam.position.clone(), q = cam.quaternion.clone();
      cam.position.set(0, 0, 0); cam.lookAt(target); cam.zoom = 1; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const at = (x, y) => { const v = new THREE.Vector3(((x - hr.left) / hr.width) * 2 - 1, -(((y - hr.top) / hr.height) * 2 - 1), 0.5).unproject(cam); const d = v.normalize(); return d.multiplyScalar(zTitle / -d.z); };
      const L = at(r.left, r.top + r.height / 2), R = at(r.left + r.width, r.top + r.height / 2);
      const ww = (R.x - L.x) * 1.045 / textFrac;
      title.scale.setScalar(ww / title.geometry.parameters.width);
      const pillar=px(277,300,1).project(cam)
      const anchor=at(hr.left+hr.width*(pillar.x+1)/2,r.top+r.height/2)
      const titleX=Math.max(at(hr.left+31,r.top).x+ww*.5,anchor.x+ww*(.5-breakAt))
      title.position.set(titleX,L.y,-zTitle); titleY = L.y;
      cam.position.copy(c0); cam.quaternion.copy(q); cam.updateMatrixWorld();
    },
    setScroll(v) { st.scroll = Math.max(0,Math.min(1,v)) },
    setRunning(v){running=v;sync()},
    fan(){if(T-fireTime>.65)fireTime=T},
    dispose(){
      disposed=true;running=false;sync()
      document.removeEventListener('visibilitychange',sync)
      removeEventListener('pointermove',move);removeEventListener('pointerdown',move)
      removeEventListener('pointerup',up);removeEventListener('pointercancel',leave)
      document.removeEventListener('pointerleave',leave)
      ro.disconnect();removeEventListener('resize',resize)
      for(const o of scene.children){o.geometry?.dispose();o.material?.dispose()}
      for(const tex of [backTex,midTex,foreTex,emTex,title?.material.map])tex?.dispose()
      for(const pass of composer.passes)pass.dispose?.()
      composer.dispose();renderer.dispose();renderer.domElement.remove()
    }
  }
}
