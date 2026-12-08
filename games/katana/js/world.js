// ===== 3Dの鍛冶場 =====
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { R, cl, lerp, rng } from './data.js';
import { heatRGB } from './blade.js';
const V3 = THREE.Vector3;

export const SPOT = {
  table: new V3(-1.55, .78, .35), forge: new V3(0, .62, -1.35), anvil: new V3(0, .47, 0), trough: new V3(1.5, .5, -.55), togi: new V3(1.65, .62, .95), show: new V3(-1.5, 1.0, -1.55)
};
export const CAM = {
  table: [new V3(-1.55, 1.95, 1.3), new V3(-1.55, .74, .3)],
  forge: [new V3(.08, 1.02, -.55), new V3(0, .6, -1.3)],
  anvil: [new V3(0, .78, .38), new V3(0, .46, 0)],
  shape: [new V3(0, 1.28, .5), new V3(0, .47, .02)],
  clay: [new V3(0, 1.25, .38), new V3(0, .47, .02)],
  cross: [new V3(-.04, .66, .3), new V3(0, .6, 0)],
  quench: [new V3(.7, 1.15, .5), new V3(.6, .58, -.85)],
  togi: [new V3(1.65, 1.12, 1.62), new V3(1.65, .66, .95)],
  show: [new V3(-1.5, 1.08, -.72), new V3(-1.5, 1.0, -1.55)],
  wide: [new V3(.4, 1.9, 2.6), new V3(0, .5, -.3)]
};

function woodTex(seed, base, w = 1024, h = 1024, planks = 8) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), r = rng(seed);
  for (let i = 0; i < planks; i++) { const y = i * h / planks, ph = h / planks, l = .75 + r() * .4; x.fillStyle = `rgb(${base[0] * l | 0},${base[1] * l | 0},${base[2] * l | 0})`; x.fillRect(0, y, w, ph);
    for (let k = 0; k < 40; k++) { x.strokeStyle = `rgba(0,0,0,${.05 + r() * .12})`; x.lineWidth = 1 + r() * 2; x.beginPath(); const yy = y + r() * ph; x.moveTo(0, yy); for (let xx = 0; xx <= w; xx += 32) x.lineTo(xx, yy + Math.sin(xx / 90 + k) * 3); x.stroke() }
    x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, y, w, 3) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function stoneTex(seed) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = rng(seed); x.fillStyle = '#3a3633'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 70; i++) { const w = 60 + r() * 90, h = 40 + r() * 50, px = r() * 512, py = r() * 512, l = 40 + r() * 30; x.fillStyle = `rgb(${l},${l - 4},${l - 8})`; x.fillRect(px, py, w, h); x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 3; x.strokeRect(px, py, w, h) } for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(0,0,0,${r() * .25})`; x.fillRect(r() * 512, r() * 512, 2, 2) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t }
export function normalFrom(canvas, k = 2) { // 明るさを高さとみなして法線マップを作る
  const w = canvas.width, h = canvas.height, src = canvas.getContext('2d').getImageData(0, 0, w, h).data, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), out = x.createImageData(w, h);
  const L = (i, j) => { i = (i + w) % w; j = (j + h) % h; const o = (j * w + i) * 4; return (src[o] + src[o + 1] + src[o + 2]) / 765 };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = (L(i + 1, j) - L(i - 1, j)) * k, dy = (L(i, j + 1) - L(i, j - 1)) * k, n = Math.hypot(dx, dy, 1), o = (j * w + i) * 4; out.data[o] = (-dx / n * .5 + .5) * 255; out.data[o + 1] = (dy / n * .5 + .5) * 255; out.data[o + 2] = (1 / n * .5 + .5) * 255; out.data[o + 3] = 255 }
  x.putImageData(out, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const GradeShader = { uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .9 }, uGrain: { value: .012 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,uVig,uGrain;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*7.)*43758.5453);}
  void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 col=c.rgb;
  float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.08);
  col=mix(col,col*vec3(1.04,.99,.92),.6);col=mix(col,col+vec3(-.01,0.,.025)*(1.-l),.8);
  vec2 d=vUv-.5;col*=mix(1.,smoothstep(.85,.2,length(d*vec2(1.1,1.))),uVig*.55);
  col+=(h(vUv*vec2(1920.,1080.))-.5)*uGrain;gl_FragColor=vec4(col,c.a);}` };
function dot() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }

function makeEnv() { // 映り込み用：暗い部屋に柔らかな光源
  const e = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 16);
  const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#3a3e46'); gr.addColorStop(.5, '#24211f'); gr.addColorStop(1, '#3a2a1e'); x.fillStyle = gr; x.fillRect(0, 0, 16, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; e.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })));
  const panel = (w, h, col, k, pos, look) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.copy(pos); m.lookAt(look); e.add(m) };
  const o = new V3(0, 0, 0);
  panel(9, .35, 0xfff0dc, 2.6, new V3(0, 6, -.5), o); panel(.3, 7, 0xffe2c0, 1.8, new V3(6, 1, -1), o); panel(.3, 7, 0xa9c0ff, 1.2, new V3(-6, 1, -2), o); panel(5, .4, 0xff8a40, 1.5, new V3(0, -.5, -6), o); panel(2.5, .25, 0xffffff, 1.2, new V3(-3, 2.5, 5), o);
  return e;
}
export class World {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x1a1410); s.fog = new THREE.FogExp2(0x1a1410, .07);
    this.camera = new THREE.PerspectiveCamera(38, 1, .01, 60); this.camera.position.copy(CAM.wide[0]); this.target = CAM.wide[1].clone(); this.camera.lookAt(this.target);
    const pm = new THREE.PMREMGenerator(r); this.env = pm.fromScene(makeEnv(), .02).texture; s.environment = this.env;
    this.composer = new EffectComposer(r); this.composer.addPass(new RenderPass(s, this.camera));
    this.bokeh = new BokehPass(s, this.camera, { focus: 1.0, aperture: .0035, maxblur: .008 }); this.composer.addPass(this.bokeh);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .45, .45, .96); this.composer.addPass(this.bloom); this.grade = new ShaderPass(GradeShader); this.composer.addPass(this.grade); this.composer.addPass(new OutputPass());
    this.controls = new OrbitControls(this.camera, canvas); this.controls.enabled = false; this.controls.enableDamping = true; this.controls.minDistance = .2; this.controls.maxDistance = 3.2;
    this.tw = null; this.fire = .2; this.t = 0; this.shake = 0; this.build(); this.collectShop(); this.particles(); this.backdrop = 'shop';
  }
  resize(w, h) { this.renderer.setSize(w, h, false); this.composer.setSize(w, h); this.camera.aspect = w / h; this.W = w; this.H = h; this.applyOffset() }
  setPanel(f) { this.pf = f; this.applyOffset() }
  applyOffset() { const f = this.pf || 0, w = this.W || 1, h = this.H || 1; if (f > 0) { this.camera.aspect = w * (1 + f) / h; this.camera.setViewOffset(w * (1 + f), h, w * f, 0, w, h) } else { this.camera.aspect = w / h; this.camera.clearViewOffset() } this.camera.updateProjectionMatrix() }
  build() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xb8c4dc, 0x4a3020, 1.1); s.add(this.hemi);
    this.amb = new THREE.AmbientLight(0xffe6cc, .35); s.add(this.amb);
    this.room = new THREE.PointLight(0xffd2a0, 6, 8, 1.4); this.room.position.set(.2, 2.3, .6); s.add(this.room);
    const moon = new THREE.DirectionalLight(0x7d93c6, .55); moon.position.set(-3, 4, -2); s.add(moon);
    const lamp = this.lamp = new THREE.SpotLight(0xffd7a0, 22, 6, .7, .55, 1.6); lamp.position.set(.3, 2.6, .9); lamp.target.position.set(0, .45, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0005; s.add(lamp, lamp.target);
    const showL = this.showLight = new THREE.SpotLight(0xfff1dc, 0, 5, .5, .65, 1.2);
    const fill = this.fillLight = new THREE.PointLight(0xffc89a, 0, 3, 1.5); s.add(fill); showL.position.set(-1.2, 2.4, -.6); showL.target.position.copy(SPOT.show); s.add(showL, showL.target);
    const rim = this.rim = new THREE.PointLight(0x6f8cff, 0, 2.2, 2); rim.position.set(-1.9, 1.4, -2.0); s.add(rim);
    this.fireLight = new THREE.PointLight(0xff7a2a, 3, 4, 2); this.fireLight.position.set(0, .9, -1.25); s.add(this.fireLight);
    this.workLight = new THREE.PointLight(0xff8a3a, 0, 1.6, 2); s.add(this.workLight);
    // 床・壁
    const floorT = woodTex(4, [62, 44, 32], 1024, 1024, 10); floorT.repeat.set(4, 4);
    const fN = normalFrom(floorT.image, 3); fN.repeat.set(4, 4); const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: floorT, normalMap: fN, roughness: .82 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    const wallT = woodTex(9, [40, 30, 24], 1024, 1024, 14); wallT.repeat.set(3, 1); const wN = normalFrom(wallT.image, 3); wN.repeat.set(3, 1); const wm = new THREE.MeshStandardMaterial({ map: wallT, normalMap: wN, roughness: .9 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), wm); back.position.set(0, 2.5, -2.6); s.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), wm); left.rotation.y = Math.PI / 2; left.position.set(-3.2, 2.5, 0); s.add(left);
    // 神棚と注連縄
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(.9, .05, .3), new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: .8 })); shelf.position.set(-.2, 2.1, -2.45); s.add(shelf);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(-1.4, 2.0, -2.5), new V3(-.7, 1.85, -2.45), new V3(0, 1.82, -2.45), new V3(.7, 1.85, -2.45), new V3(1.4, 2.0, -2.5)]), 60, .035, 8), new THREE.MeshStandardMaterial({ color: 0xcdb98a, roughness: .9 })); s.add(rope);
    for (let i = 0; i < 4; i++) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(.08, .22), new THREE.MeshStandardMaterial({ color: 0xf1ece0, side: THREE.DoubleSide, roughness: .9 })); sh.position.set(-1.05 + i * .7, 1.68, -2.43); s.add(sh) }
    // 火床
    const st = stoneTex(2); st.repeat.set(2, 1); const sN = normalFrom(st.image, 4); sN.repeat.set(2, 1); const stoneM = new THREE.MeshStandardMaterial({ map: st, normalMap: sN, roughness: .92 });
    const forge = new THREE.Mesh(new THREE.BoxGeometry(1.3, .5, .9), stoneM); forge.position.set(0, .25, -1.35); forge.castShadow = forge.receiveShadow = true; s.add(forge);
    const pit = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .45), new THREE.MeshStandardMaterial({ color: 0x120a07, roughness: 1 })); pit.position.set(0, .51, -1.3); s.add(pit);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(.35, .75, .7, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0x1b1715, roughness: .8, metalness: .3, side: THREE.DoubleSide })); hood.rotation.y = Math.PI / 4; hood.position.set(0, 1.85, -1.5); s.add(hood);
    const coalG = new THREE.IcosahedronGeometry(.032, 0), coalM = new THREE.MeshBasicMaterial({ color: 0xffffff }); const N = 240; this.coals = new THREE.InstancedMesh(coalG, coalM, N); this.coalBase = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), r = rng(11);
    for (let i = 0; i < N; i++) { const p = new V3((r() - .5) * .86, .54 + r() * .05, -1.3 + (r() - .5) * .42); q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)); const sc = .7 + r() * .8; m4.compose(p, q, new V3(sc, sc * .7, sc)); this.coals.setMatrixAt(i, m4); this.coalBase.push(r()); this.coals.setColorAt(i, new THREE.Color(0, 0, 0)) }
    s.add(this.coals);
    // ふいご
    const wb = new THREE.MeshStandardMaterial({ color: 0x4a3526, roughness: .85 });
    const bel = new THREE.Mesh(new THREE.BoxGeometry(.32, .38, .7), wb); bel.position.set(.95, .19, -1.35); bel.castShadow = true; s.add(bel);
    this.belHandle = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .55), new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: .7 })); this.belHandle.position.set(.95, .3, -.92); s.add(this.belHandle);
    // 金床
    const anvM = new THREE.MeshPhysicalMaterial({ color: 0x4a4846, metalness: .75, roughness: .42, envMapIntensity: 1.2, clearcoat: .1 });
    const anvil = new THREE.Mesh(new RoundedBoxGeometry(.36, .1, .22, 3, .012), anvM); anvil.position.set(0, .4, 0); anvil.castShadow = anvil.receiveShadow = true; s.add(anvil);
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .35, 16), new THREE.MeshStandardMaterial({ map: woodTex(5, [70, 50, 35], 256, 256, 3), roughness: .9 })); stump.position.set(0, .175, 0); stump.castShadow = true; s.add(stump);
    // 槌
    const ham = this.hammer = new THREE.Group(); const head = new THREE.Mesh(new THREE.BoxGeometry(.11, .05, .05), new THREE.MeshStandardMaterial({ color: 0x222020, metalness: .9, roughness: .4 })); head.position.y = 0; ham.add(head);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.009, .011, .38, 8), new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: .7 })); handle.rotation.x = Math.PI / 2; handle.position.z = .2; ham.add(handle); ham.visible = false; s.add(ham);
    // 水槽
    const trough = new THREE.Mesh(new THREE.BoxGeometry(1.2, .34, .36), new THREE.MeshStandardMaterial({ map: woodTex(7, [58, 42, 30], 512, 256, 4), roughness: .85 })); trough.position.set(1.5, .17, -.55); s.add(trough);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1.12, .28), new THREE.MeshPhysicalMaterial({ color: 0x0b1a22, roughness: .05, metalness: .1, transmission: 0, clearcoat: 1, envMapIntensity: 1.2 })); this.water.rotation.x = -Math.PI / 2; this.water.position.set(1.5, .325, -.55); s.add(this.water);
    // 研ぎ場
    const tb = new THREE.Mesh(new THREE.BoxGeometry(.9, .5, .5), new THREE.MeshStandardMaterial({ map: woodTex(8, [80, 60, 42], 512, 256, 4), roughness: .85 })); tb.position.set(1.65, .25, .95); tb.castShadow = true; s.add(tb);
    this.stone = new THREE.Mesh(new THREE.BoxGeometry(.22, .06, .07), new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: .95 })); this.stone.position.set(1.65, .53, .95); s.add(this.stone);
    // 選鋼の台
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.3, .06, .8), new THREE.MeshStandardMaterial({ map: woodTex(3, [92, 68, 46], 512, 512, 5), roughness: .8 })); table.position.set(-1.55, .72, .3); table.castShadow = table.receiveShadow = true; s.add(table);
    for (const [x, z] of [[-.6, -.35], [.6, -.35], [-.6, .35], [.6, .35]]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(.06, .72, .06), new THREE.MeshStandardMaterial({ color: 0x3a2a1e })); lg.position.set(-1.55 + x, .36, .3 + z); s.add(lg) }
    const trayM = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: .9 });
    this.trays = {}; [['kawa', -1.8, .58, .52], ['shin', -1.2, .58, .3]].forEach(([k, x, z, w]) => { const t = new THREE.Mesh(new THREE.BoxGeometry(w, .02, .18), trayM); t.position.set(x + (k === 'kawa' ? 0 : .07), .76, z); s.add(t); this.trays[k] = t });
    // 展示台
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.1, .8, .5), new THREE.MeshStandardMaterial({ color: 0x0e0b0a, roughness: .35, metalness: .2, clearcoat: 1 })); stand.position.set(-1.5, .4, -1.6); s.add(stand);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.05, .01, .45), new THREE.MeshStandardMaterial({ color: 0x3a0e0e, roughness: .95 })); cloth.position.set(-1.5, .805, -1.6); s.add(cloth);
    // 写真用の背景
    const pc = document.createElement('canvas'); pc.width = pc.height = 512; const px = pc.getContext('2d'), pr = rng(21); px.fillStyle = '#e6ddc9'; px.fillRect(0, 0, 512, 512); for (let i = 0; i < 3000; i++) { px.strokeStyle = `rgba(120,100,70,${pr() * .12})`; px.beginPath(); const a = pr() * 512, b = pr() * 512; px.moveTo(a, b); px.lineTo(a + (pr() - .5) * 40, b + (pr() - .5) * 40); px.stroke() } const ptx = new THREE.CanvasTexture(pc); ptx.colorSpace = THREE.SRGBColorSpace;
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshStandardMaterial({ map: ptx, roughness: 1 })); this.paper.position.set(SPOT.show.x, 1.0, SPOT.show.z - .45); this.paper.visible = false; s.add(this.paper);
    this.moon = new THREE.Mesh(new THREE.CircleGeometry(.09, 48), new THREE.MeshBasicMaterial({ color: 0xfff3d6 })); this.moon.position.set(SPOT.show.x + .6, 1.38, SPOT.show.z - .9); this.moon.visible = false; s.add(this.moon);
    // 炭俵など
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .42, 14), new THREE.MeshStandardMaterial({ color: 0x8b7a52, roughness: 1 })); b.rotation.z = Math.PI / 2; b.position.set(-.9 + i * .05, .14 + (i === 2 ? .26 : 0), -2.1 + (i === 2 ? .14 : i * .28)); s.add(b) }
  }
  collectShop() { this.shop = this.scene.children.filter(o => (o.isMesh || o.isInstancedMesh) && o !== this.paper && o !== this.moon && o !== this.hammer) }
  particles() {
    const cap = 1800, g = new THREE.BufferGeometry(); this.pPos = new Float32Array(cap * 3); this.pCol = new Float32Array(cap * 3); this.pVel = new Float32Array(cap * 3); this.pLife = new Float32Array(cap); this.pMax = new Float32Array(cap); this.pBase = new Float32Array(cap * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.sparksP = new THREE.Points(g, new THREE.PointsMaterial({ size: .012, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); this.sparksP.frustumCulled = false; this.scene.add(this.sparksP); this.pi = 0; this.cap = cap;
    const sc = 300, sg = new THREE.BufferGeometry(); this.sPos = new Float32Array(sc * 3); this.sVel = new Float32Array(sc * 3); this.sLife = new Float32Array(sc); this.sMax = new Float32Array(sc).fill(1); this.sAl = new Float32Array(sc);
    sg.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3)); this.steamP = new THREE.Points(sg, new THREE.PointsMaterial({ size: .22, map: dot(), color: 0xc8ccd0, transparent: true, opacity: .16, depthWrite: false, sizeAttenuation: true })); this.steamP.frustumCulled = false; this.scene.add(this.steamP); this.si = 0;
    for (let i = 0; i < cap; i++) this.pPos[i * 3 + 1] = -10; for (let i = 0; i < sc; i++) this.sPos[i * 3 + 1] = -10;
  }
  sparks(p, n, col = [1, .62, .25], spd = 1, up = 1) { for (let k = 0; k < n; k++) { const i = this.pi = (this.pi + 1) % this.cap, a = R() * Math.PI * 2, e = R() * Math.PI * .45, v = (.6 + R() * 2.2) * spd; this.pPos.set([p.x, p.y, p.z], i * 3); this.pVel.set([Math.cos(a) * Math.cos(e) * v * .9, (Math.sin(e) * v + .4) * up, Math.sin(a) * Math.cos(e) * v * .9], i * 3); this.pLife[i] = 0; this.pMax[i] = .3 + R() * .6; this.pBase.set(col, i * 3) } }
  ember(p, w) { if (R() < .5) { const i = this.pi = (this.pi + 1) % this.cap; this.pPos.set([p.x + (R() - .5) * w, p.y, p.z + (R() - .5) * w * .5], i * 3); this.pVel.set([(R() - .5) * .1, .2 + R() * .35, (R() - .5) * .1], i * 3); this.pLife[i] = 0; this.pMax[i] = 1.2 + R() * 1.5; this.pBase.set([1, .45, .15], i * 3) } }
  steam(p, n, w = .3) { for (let k = 0; k < n; k++) { const i = this.si = (this.si + 1) % this.sLife.length; this.sPos.set([p.x + (R() - .5) * w, p.y, p.z + (R() - .5) * .2], i * 3); this.sVel.set([(R() - .5) * .15, .25 + R() * .45, (R() - .5) * .1], i * 3); this.sLife[i] = 0; this.sMax[i] = 1.5 + R() * 2 } }
  setQuality(hq) { this.hq = hq; this.bokeh.enabled = hq; this.grade.uniforms.uGrain.value = hq ? .012 : .006; this.renderer.setPixelRatio(hq ? Math.min(2, window.devicePixelRatio || 1) : 1); if (this.W) this.resize(this.W, this.H) }
  setBackdrop(kind) { this.backdrop = kind; const show = kind === 'shop'; this.shop.forEach(m => m.visible = show); this.paper.visible = kind === 'paper'; this.moon.visible = kind === 'moon';
    const bg = { shop: 0x1a1410, black: 0x030303, paper: 0xd9d0bf, moon: 0x070b18 }[kind]; this.scene.background.set(bg); this.scene.fog.color.set(bg); this.scene.fog.density = show ? .07 : 0; this.rim.color.set(kind === 'moon' ? 0x7d9cff : 0x6f8cff); this.rim.intensity = kind === 'moon' ? 3 : kind === 'shop' ? .6 : 1.2 }
  setBright(k) { this.bright = k; this.renderer.toneMappingExposure = [1.25, 1.6, 2.05][k]; this.hemi.intensity = [.8, 1.1, 1.5][k]; this.amb.intensity = [.25, .35, .55][k]; this.room.intensity = [4, 6, 9][k] }
  spotAt(p, k = 7) { this.showLight.position.set(p.x + .2, p.y + 1.3, p.z + .9); this.showLight.target.position.copy(p); this.showLight.intensity = k * 1.2; this.fillLight.position.set(p.x - .6, p.y + .2, p.z + .8); this.fillLight.intensity = k * .5 }
  tweenPos(p, t, dur = .8, cb) { if (this.controls.enabled) this.orbit(false); this.tw = { p0: this.camera.position.clone(), t0: this.target.clone(), p1: p.clone(), t1: t.clone(), k: 0, dur, cb } }
  tweenTo(name, dur = 1.1) { const c = CAM[name]; if (!c) return; const va = (this.W || 1) * (1 - (this.pf || 0)) / (this.H || 1), k = Math.max(1, 1.45 / Math.max(.4, va)); const p1 = c[1].clone().add(c[0].clone().sub(c[1]).multiplyScalar(k)); if (this.controls.enabled) this.orbit(false); this.tw = { p0: this.camera.position.clone(), t0: this.target.clone(), p1, t1: c[1].clone(), k: 0, dur } }
  orbit(on, target) { this.controls.enabled = on; if (on) { this.tw = null; this.controls.target.copy(target || this.target); this.controls.update() } }
  project(v) { const p = v.clone().project(this.camera); return { x: (p.x + 1) / 2 * this.W, y: (1 - p.y) / 2 * this.H, z: p.z } }
  ray(x, y) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(x / this.W * 2 - 1, -(y / this.H) * 2 + 1), this.camera); return rc }
  update(dt) {
    this.t += dt;
    if (this.tw) { const w = this.tw; w.k = Math.min(1, w.k + dt / w.dur); const e = w.k < .5 ? 4 * w.k ** 3 : 1 - Math.pow(-2 * w.k + 2, 3) / 2; this.camera.position.lerpVectors(w.p0, w.p1, e); this.target.lerpVectors(w.t0, w.t1, e); if (w.k >= 1) { this.tw = null; if (w.cb) w.cb() } }
    if (this.controls.enabled) { this.controls.update(); this.target.copy(this.controls.target) } else { const j = (this.shake || 0) * .0025; this.camera.lookAt(this.target.x + (R() - .5) * j, this.target.y + (R() - .5) * j, this.target.z + (R() - .5) * j) }
    this.shake = Math.max(0, (this.shake || 0) - dt * 50);
    // 炭火
    const f = this.fire, c = new THREE.Color();
    for (let i = 0; i < this.coalBase.length; i++) { const b = this.coalBase[i], fl = .5 + .5 * Math.sin(this.t * (1.5 + b * 3) + b * 20); const b2 = b * b, h = cl(.06 + f * .62 * b2 + b2 * .12 + fl * .07 * f); const [r, g, bb] = heatRGB(h); const k = .5 + f * .7; c.setRGB(r / 255 * k, g / 255 * k * .85, bb / 255 * k * .7); this.coals.setColorAt(i, c) }
    this.coals.instanceColor.needsUpdate = true;
    this.fireLight.intensity = 1.5 + f * 6 + Math.sin(this.t * 13) * .5 * f + Math.sin(this.t * 7.3) * .3; this.fireLight.color.setRGB(1, .42 + f * .2, .14 + f * .1);
    if (R() < .3 + f) this.ember(new V3(0, .58, -1.3), .8);
    this.belHandle.position.y = .3 + Math.sin(this.t * (2 + f * 10)) * .03 * f;
    // 粒子
    for (let i = 0; i < this.cap; i++) { if (this.pLife[i] >= this.pMax[i]) { if (this.pPos[i * 3 + 1] > -5) { this.pPos[i * 3 + 1] = -10; } continue } this.pLife[i] += dt; const k = i * 3, life = this.pLife[i] / this.pMax[i], slow = this.pMax[i] > 1.1; this.pVel[k + 1] -= (slow ? .02 : 6.5) * dt; this.pPos[k] += this.pVel[k] * dt; this.pPos[k + 1] += this.pVel[k + 1] * dt; this.pPos[k + 2] += this.pVel[k + 2] * dt; if (this.pPos[k + 1] < .02 && !slow) { this.pVel[k + 1] *= -.3; this.pPos[k + 1] = .02 } const a = 1 - life; this.pCol[k] = this.pBase[k] * a * 3; this.pCol[k + 1] = this.pBase[k + 1] * a * 3; this.pCol[k + 2] = this.pBase[k + 2] * a * 3 }
    this.sparksP.geometry.attributes.position.needsUpdate = true; this.sparksP.geometry.attributes.color.needsUpdate = true;
    for (let i = 0; i < this.sLife.length; i++) { if (this.sLife[i] >= this.sMax[i]) { this.sPos[i * 3 + 1] = -10; continue } this.sLife[i] += dt; const k = i * 3; this.sPos[k] += this.sVel[k] * dt; this.sPos[k + 1] += this.sVel[k + 1] * dt; this.sPos[k + 2] += this.sVel[k + 2] * dt; this.sVel[k] *= .99 }
    this.steamP.geometry.attributes.position.needsUpdate = true;
    this.grade.uniforms.uTime.value = this.t % 100; if (this.bokeh.enabled) this.bokeh.uniforms.focus.value = this.camera.position.distanceTo(this.target);
    this.composer.render();
  }
}
