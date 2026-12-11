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
        if (mx / mn > cut) continue;
      }
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  const px = (x, y, ch = 1) => new THREE.Vector3(...unproject(x / (W - 1), y / (H - 1), zOf(at(ch, x, y))));
  const forgeP = px(meta.pts.forge[0], meta.pts.forge[1]).add(new THREE.Vector3(-0.15, 0.35, 0.5));
  const bladeP = px(meta.pts.blade[0], meta.pts.blade[1], 0).add(new THREE.Vector3(0, 0.1, 0.15));
  const U = {
    uForge: { value: forgeP }, uBlade: { value: bladeP }, uHand: { value: new THREE.Vector3(0, 0, -4) },
    uForgeI: { value: 1 }, uBladeI: { value: 1 }, uHandI: { value: 0 }, uT: { value: 0 }, tEm: { value: emTex },
  };
  const frag = (layerKind) => /* glsl */`
    uniform sampler2D tMap, tEm; uniform vec3 uForge, uBlade, uHand; uniform float uForgeI, uBladeI, uHandI, uT;
    varying vec2 vUv; varying vec3 vP; varying vec3 vN;
    vec3 lit(vec3 c, vec3 N, vec3 lp, vec3 col, float r){ vec3 L = lp - vP; float d = length(L); L /= d;
      return c * col * max(dot(N, L), 0.0) / (1.0 + d*d/(r*r)); }
    void main(){
      vec4 em = texture2D(tEm, vUv);
      vec2 uv = vUv;
      // 炎のゆらぎ（炎の部分だけ絵をわずかに揺らす）
      float fl = em.r * ${layerKind === 0 ? '0.0' : '1.0'};
      uv += fl * vec2(sin(uv.y*90.0 + uT*7.0)*0.0016, sin(uv.x*70.0 + uT*9.0)*0.0022 + 0.0012*sin(uT*3.0));
      vec4 tex = texture2D(tMap, uv);
      ${layerKind === 2 ? 'if (tex.a < 0.5) discard;' : ''}
      vec3 c = tex.rgb; vec3 N = normalize(vN);
      vec3 add = lit(c, N, uForge, vec3(0.55, 0.72, 1.0), 2.6) * uForgeI * 1.2
               + lit(c, N, uForge + vec3(0.0,-0.3,0.0), vec3(1.0, 0.42, 0.18), 1.6) * uForgeI * 0.9
               + lit(c, N, uBlade, vec3(0.45, 0.85, 1.0), 0.7) * uBladeI * 0.9
               + lit(c, N, uHand, vec3(1.0, 0.7, 0.42), 1.2) * uHandI * 2.2;
      vec3 col = c * (0.72 + 0.1 * uForgeI) + add;
      col += c * fl * (0.12 + 0.22 * uForgeI);
      col += c * em.g * ${layerKind === 2 ? '1.0' : '0.0'} * (0.4 + 0.6 * uBladeI);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`;
  const vert = /* glsl */`varying vec2 vUv; varying vec3 vP; varying vec3 vN;
    void main(){ vUv = uv; vP = position; vN = -normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
  const mk = (tex, kind) => new THREE.ShaderMaterial({ uniforms: { ...U, tMap: { value: tex } }, vertexShader: vert, fragmentShader: frag(kind) });

  const s = small ? 2 : 1;
  const back = new THREE.Mesh(layerGeo(2, 4 * s, 0, false), mk(backTex, 0));
  const mid = new THREE.Mesh(layerGeo(1, 2 * s, 1.18, false), mk(midTex, 1));
  const fore = new THREE.Mesh(layerGeo(0, 2 * s, 1.12, true), mk(foreTex, 2));
  back.renderOrder = 0; mid.renderOrder = 1; fore.renderOrder = 2;
  // 奥のレイヤーは少しだけ奥へ押して、中のレイヤーと重ならないように
  back.scale.setScalar(1.02);

  // ---- 3Dのタイトル（中のレイヤーの柱や吊るした道具の「後ろ」を通る） ----
  let title = null;
  if (opts.title !== false) {
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512;
    const c = cv.getContext('2d');
    c.fillStyle = '#f1e8dc'; c.textBaseline = 'middle';
    c.font = `400 330px ${opts.titleFont || '"Bebas Neue", "Oswald", Impact, sans-serif'}`;
    c.fillText(opts.titleText || 'RYO LAB', 20, 256);
    var textFrac = (c.measureText(opts.titleText || 'RYO LAB').width + 20) / 2048;
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const zt = zOf(110), wt = 2 * tx * zt * 0.62;
    title = new THREE.Mesh(new THREE.PlaneGeometry(wt, wt / 4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.95 }));
    title.position.set(...unproject(0.08 + 0.31, 0.40, zt)); title.position.z = -zt;
    title.renderOrder = 1.5;
  }
  let titleY = title ? title.position.y : 0;
  const zTitle = title ? -title.position.z : 0;

  // ---- 火の粉 ----
  function sparks(n, origin, spread, hot) {
    const g = new THREE.BufferGeometry(); const seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uO: { value: origin }, uS: { value: spread }, uPx: { value: 1 } },
      vertexShader: /* glsl */`attribute vec4 seed; uniform float uT, uPx; uniform vec3 uO, uS; varying float vA; varying float vK;
        void main(){ float life = 1.6 + seed.w * 2.4; float t = mod(uT + seed.x * life * 7.0, life); float k = t / life;
          vec3 p = uO + (seed.xyz - 0.5) * uS; p.y += t * (0.5 + seed.y * 0.7);
          p.x += sin(t * 2.3 + seed.z * 12.0) * 0.14 * k - t * 0.05; p.z += cos(t * 1.9 + seed.x * 9.0) * 0.12 * k + t * 0.1;
          vA = (1.0 - k) * smoothstep(0.0, 0.06, k) * (0.6 + 0.4 * sin(uT * 19.0 + seed.y * 40.0)); vK = seed.z;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = uPx * (1.6 + seed.z * 2.6) * (5.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`varying float vA; varying float vK;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA;
          vec3 col = mix(vec3(1.0, 0.5, 0.15), vec3(0.6, 0.8, 1.0), step(${hot}, vK));
          gl_FragColor = vec4(col * a * 2.2 + vec3(1.0) * pow(a, 4.0), a); }`,
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  }
  const sp = sparks(small ? 140 : 360, forgeP.clone().add(new THREE.Vector3(0, -0.25, -0.2)), new THREE.Vector3(0.7, 0.2, 0.5), '0.55');
  const motes = sparks(small ? 40 : 90, new THREE.Vector3(-0.5, -0.2, -3.5), new THREE.Vector3(5, 2.5, 3), '0.2');
  motes.material.uniforms.uO.value = new THREE.Vector3(-0.3, -0.6, -4);

  // ---- 描画 ----
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 2));
  renderer.setClearColor(0x070505); renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  const scene = new THREE.Scene(); scene.add(back, mid, fore, sp, motes); if (title) scene.add(title);
  const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.05, 100);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.5, 0.9); composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = host.clientWidth, h = host.clientHeight, a = w / h;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    const v = a > W / H ? 2 * Math.atan(tx / a) : 2 * Math.atan(ty);
    cam.fov = THREE.MathUtils.radToDeg(v) * 0.92; cam.aspect = a; cam.updateProjectionMatrix();
    const pr = renderer.getPixelRatio() * h / 900 * 3;
    sp.material.uniforms.uPx.value = motes.material.uniforms.uPx.value = pr;
  }
  resize(); addEventListener('resize', resize);
  const ro = new ResizeObserver(resize); ro.observe(host);

  const st = { titleIn: 0, mx: 0, my: 0, sx: 0, sy: 0, inside: 0, hand: 0, scroll: 0, ss: 0 };
  addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); st.mx = ((e.clientX - r.left) / r.width) * 2 - 1; st.my = -(((e.clientY - r.top) / r.height) * 2 - 1); st.inside = 1; });
  document.addEventListener('pointerleave', () => { st.inside = 0; });
  const ray = new THREE.Raycaster();
  const noise = t => Math.sin(t * 7.3) * 0.5 + Math.sin(t * 13.1 + 1.3) * 0.3 + Math.sin(t * 23.7 + 2.1) * 0.2;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = new THREE.Vector3(0, 0, -8), tmp = new THREE.Vector3();
  let running = true, last = performance.now(), T = 0;

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    const k = Math.min(1, dt * 3);
    st.sx += (st.mx - st.sx) * k; st.sy += (st.my - st.sy) * k; st.ss += (st.scroll - st.ss) * Math.min(1, dt * 5);
    const p = st.ss, idle = reduce ? 0 : 1;
    // スクロールで炉に近づく
    cam.position.set(st.sx * 0.22 + p * 0.25 + Math.sin(T * 0.21) * 0.04 * idle, st.sy * 0.12 - p * 0.15 + Math.sin(T * 0.17) * 0.025 * idle, -p * 0.9);
    tmp.copy(target).lerp(forgeP, p * 0.35); cam.lookAt(tmp); const zf = 1 - 0.16 * p; if (Math.abs(cam.zoom - 1 / zf) > 1e-4) { cam.zoom = 1 / zf; cam.updateProjectionMatrix(); }
    ray.setFromCamera({ x: st.sx, y: st.sy }, cam);
    const hit = ray.intersectObjects([fore, mid], false)[0];
    if (hit) U.uHand.value.lerp(hit.point.clone().add(ray.ray.direction.clone().multiplyScalar(-0.5)), Math.min(1, dt * 8));
    st.hand += ((st.inside ? 1 : 0) - st.hand) * Math.min(1, dt * 4);
    U.uForgeI.value = 1 + 0.25 * noise(T * (reduce ? 0.2 : 1));
    U.uBladeI.value = 0.75 + 0.25 * Math.sin(T * 1.3) + 0.08 * noise(T * 0.7 + 3.0);
    U.uHandI.value = st.hand * 0.9; U.uT.value = reduce ? 0 : T;
    sp.material.uniforms.uT.value = T; motes.material.uniforms.uT.value = T * 0.15;
    if (title) { title.material.opacity = 0.95 * st.titleIn * (1 - Math.min(1, p * 2.2)); title.position.y = titleY - (1 - st.titleIn) * 0.12; }
    composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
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
      const ww = (R.x - L.x) / textFrac;
      title.scale.setScalar(ww / title.geometry.parameters.width);
      title.position.set(L.x + ww / 2, L.y, -zTitle); titleY = L.y;
      cam.position.copy(c0); cam.quaternion.copy(q); cam.updateMatrixWorld();
    },
    setScroll(v) { st.scroll = Math.max(0, Math.min(1, v)); },
    setRunning(v) { if (v && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } else running = v; },
    step(t, mx = 0, my = 0, sc = 0) { running = false; st.mx = st.sx = mx; st.my = st.sy = my; st.inside = 1; st.hand = 1; st.scroll = st.ss = sc; T = t; running = true; last = performance.now(); frame(performance.now()); running = false; },
    dispose() { running = false; ro.disconnect(); removeEventListener('resize', resize); renderer.dispose(); renderer.domElement.remove(); },
  };
}
