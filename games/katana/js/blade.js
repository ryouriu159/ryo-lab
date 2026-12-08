// ===== 刀の3Dモデル（刀身・茎・はばき・拵え）と地鉄・刃文テクスチャ =====
import * as THREE from 'three';
import { cl, lerp, rng, avg, ITO, SAME, METAL, SAYA, SAGEO, HABAKI } from './data.js';

export const TW = 4096, TH = 256;        // 刀身テクスチャ（横＝長さ、縦＝棟→刃）
export const NS = 64;                     // 断面の数
const V3 = THREE.Vector3;

/* ---------- 姿のパラメータ ---------- */
export function defaultShape(L = .3) { return { L, w: Array(NS).fill(.042), th: Array(NS).fill(.024), sori: 0, kiss: 0, ikubi: 0, m: 0, soriPeak: .5 } }
export function idealShape() { const w = [], th = []; for (let i = 0; i < NS; i++) { const t = i / (NS - 1); w.push(lerp(.032, .022, t)); th.push(lerp(.0072, .005, t)) } return { L: .71, w, th, sori: .018, kiss: .085, ikubi: 0, m: 1, soriPeak: .5 } }
const sample = (a, t) => { const f = cl(t) * (a.length - 1), i = Math.floor(f), u = f - i; return lerp(a[i], a[Math.min(a.length - 1, i + 1)], u) };

/* 刀身の各断面（棟の位置・刃の向き・幅・厚み） */
export function stations(s, n = NS) {
  const out = [], tp = cl(s.soriPeak ?? .5, .25, .75), a = Math.log(.5) / Math.log(tp);
  const yOf = t => -s.sori * Math.sin(Math.PI * Math.pow(t, a));
  const kk = s.kiss || 0, ty = 1 - kk;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = t * s.L, y = yOf(t), dt = .002, tx = s.L * dt * 2, tyy = yOf(Math.min(1, t + dt)) - yOf(Math.max(0, t - dt));
    const T = new V3(tx, tyy, 0).normalize(), N = new V3(T.y, -T.x, 0);
    let w = sample(s.w, t), k = sample(s.th, t) / 2, sh = .3;
    if (kk > 0 && t > ty) {
      const u = (t - ty) / kk, w0 = sample(s.w, ty) * (s.ikubi ? 1.08 : 1);
      w = w0 * Math.sqrt(Math.max(0, 1 - Math.pow(u, s.fuku || 1.75)));
      const shAbs = .3 * w0 * (1 - u);
      sh = w > 1e-5 ? cl(shAbs / w, .02, .9) : .1;
      k *= (1 - .55 * u);
    }
    if (t === 1 && kk > 0) { w = 0; k = 0 }
    out.push({ p: new V3(x, y, 0), n: N, t, w, k, sh, m: s.m ?? 1, mune: s.mune, yoko: kk > 0 && t > ty });
  }
  return out;
}

/* 断面を掃引して面を作る（6つの面＝棟・鎬地・平地 × 表裏） */
function sweep(st, uOf = s => s.t) {
  const prof = s => { const m = s.m, mv = s.mune === 'mitsu' ? .5 : s.mune === 'maru' ? .92 : .72, mu = s.mune === 'mitsu' ? .012 : s.mune === 'maru' ? .05 : .035; return [[0, 0], [lerp(.03, mu, m), lerp(1, mv, m)], [lerp(.97, s.sh, m), 1], [1, 0], [lerp(.97, s.sh, m), -1], [lerp(.03, mu, m), -lerp(1, mv, m)]] };
  const pos = [], uv = [], idx = [];
  const P = (s, u, v) => [s.p.x + s.n.x * u * s.w, s.p.y + s.n.y * u * s.w, v * s.k];
  for (let j = 0; j < 6; j++) {
    const base = pos.length / 3;
    for (const s of st) { const pr = prof(s), a = pr[j], b = pr[(j + 1) % 6]; pos.push(...P(s, a[0], a[1]), ...P(s, b[0], b[1])); const u = uOf(s); uv.push(u, 1 - a[0], u, 1 - b[0]) }
    for (let i = 0; i < st.length - 1; i++) { const a = base + i * 2, b = a + 1, c = a + 3, d = a + 2; idx.push(a, b, c, a, c, d) }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
export function bladeGeometry(s) { return sweep(stations(s)) }

/* 茎 */
export function nakagoGeometry(s) {
  const w0 = s.w[0], k0 = s.th[0] / 2, len = Math.min(.24, Math.max(.09, s.L * .3)), st = [];
  const st0 = stations(s, 3)[0], T = new V3(-st0.n.y, st0.n.x, 0).multiplyScalar(-1); // 棟に沿って元側へ
  const dir = new V3(-1, -(stations(s, NS)[1].p.y - st0.p.y) / (s.L / (NS - 1)), 0).normalize();
  for (let i = 0; i < 16; i++) { const t = i / 15, p = st0.p.clone().addScaledVector(dir, t * len); let w = lerp(w0 * .93, w0 * .58, t), k = lerp(k0 * .95, k0 * .7, t); if (t > .85) { const u = (t - .85) / .15; w *= Math.sqrt(1 - u * u * .6); } st.push({ p, n: new V3(dir.y, -dir.x, 0).multiplyScalar(-1).negate(), t, w, k, sh: .3, m: .4 }) }
  st.forEach(s2 => { s2.n = new V3(-dir.y, dir.x, 0).negate(); if (s2.n.y > 0) s2.n.negate() });
  return { geo: sweep(st, s2 => s2.t), len, dir };
}

/* ---------- 地鉄・刃文のテクスチャ ---------- */
export function hamonDepth(mask) { // マスク（白＝焼きが入る）から列ごとの焼きの深さ（刃先から）
  const c = mask.getContext('2d'), d = c.getImageData(0, 0, mask.width, mask.height).data, W = mask.width, H = mask.height, out = [];
  for (let x = 0; x < W; x += 4) { let r = H - 1, gap = 0; for (; r >= 0; r--) { if (d[(r * W + x) * 4] > 128) gap = 0; else if (++gap > 3) break } out.push(cl((H - 1 - r - gap) / H)) }
  return out;
}
export function makeMask(fn, W = 1024, H = 64) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i++) { const t = i / W; x.lineTo(i, H - H * fn(t)) } x.lineTo(W, H); x.closePath(); x.fill(); return c }

function alphaMask(mask) { const c = document.createElement('canvas'); c.width = mask.width; c.height = mask.height; const x = c.getContext('2d'); x.drawImage(mask, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255 } x.putImageData(d, 0, 0); return c }
export function paintBlade(sw, opt = {}) {
  const map = document.createElement('canvas'), rm = document.createElement('canvas'); map.width = rm.width = TW; map.height = rm.height = TH;
  const c = map.getContext('2d'), r = rng(sw.seed || 7), hada = sw.hada || '板目肌', W = 2048, H = 128, sh = H * .3; c.scale(TW / W, TH / H);
  // 地
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a4046'); g.addColorStop(.29, '#3e444a'); g.addColorStop(.31, '#5d656d'); g.addColorStop(1, '#6b737b'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const line = (x, y, len, amp, ph, col, lw = 1) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let k = 0; k <= 16; k++) { const xx = x + len * k / 16, yy = y + Math.sin(k / 16 * Math.PI + ph) * amp; k ? c.lineTo(xx, yy) : c.moveTo(xx, yy) } c.stroke() };
  if (hada.includes('柾')) { for (let j = 0; j < 60; j++) line(0, H * .04 + j * H * .016, W, 1, r() * 6, `rgba(0,0,0,${.08 + r() * .1})`) }
  else if (hada.includes('杢')) { for (let j = 0; j < 260; j++) { const x = r() * W, y = H * (.05 + r() * .9), rr = 3 + r() * 9; for (let q = 1; q <= 3; q++) { c.strokeStyle = `rgba(0,0,0,${.16 - q * .035})`; c.lineWidth = 1; c.beginPath(); c.ellipse(x, y, rr * q * 2.4, rr * q * .6, 0, 0, 7); c.stroke() } } }
  else if (hada.includes('綾杉') && !hada.includes('崩')) { for (let j = 0; j < 46; j++) { const y0 = H * .03 + j * H * .021; c.strokeStyle = `rgba(0,0,0,${.1 + r() * .08})`; c.lineWidth = 1; c.beginPath(); for (let x = 0; x <= W; x += 6) { const y = y0 + Math.sin(x / W * Math.PI * 26) * H * .03; x ? c.lineTo(x, y) : c.moveTo(x, y) } c.stroke() } }
  else { const n = hada.includes('小') ? 900 : hada.includes('大') ? 160 : 420, ln = hada.includes('小') ? 50 : hada.includes('大') ? 380 : 170; for (let j = 0; j < n; j++) { line(r() * W, H * (.04 + r() * .93), ln * (.4 + r()), 1 + r() * 4, r() * 6, `rgba(0,0,0,${.07 + r() * .11})`); if (r() < .5) line(r() * W, H * (.04 + r() * .93), ln * .6, 2, r() * 6, 'rgba(255,255,255,.07)') } }
  const WS = new Set(sw.works || []);
  if (WS.has('地景')) for (let j = 0; j < 40; j++) { line(r() * W, H * (.1 + r() * .45), 80 + r() * 160, 3, r() * 6, 'rgba(10,14,18,.5)', 2); line(r() * W, H * (.1 + r() * .45), 60, 2, r() * 6, 'rgba(220,235,245,.16)', 1) }
  // 刃文
  const mask = sw.maskCanvas ? alphaMask(sw.maskCanvas) : null;
  if (mask) {
    const dep = hamonDepth(sw.maskCanvas), nie = (sw.deki || '').startsWith('沸');
    const tmp = document.createElement('canvas'); tmp.width = TW; tmp.height = TH; const t = tmp.getContext('2d'); t.scale(TW / W, TH / H);
    t.filter = `blur(${nie ? 2.2 : 4.2}px)`; t.drawImage(mask, 0, 0, W, H); t.filter = 'none';
    t.globalCompositeOperation = 'source-in'; const hg = t.createLinearGradient(0, 0, 0, H); hg.addColorStop(0, '#b7bfc5'); hg.addColorStop(1, '#cbd2d7'); t.fillStyle = hg; t.fillRect(0, 0, W, H);
    t.globalCompositeOperation = 'source-atop'; for (let k = 0; k < 2600; k++) { t.fillStyle = `rgba(150,160,170,${r() * .18})`; t.fillRect(r() * W, r() * H, 2, 1) }
    c.drawImage(tmp, 0, 0, W, H);
    if (WS.has('映り')) { c.save(); c.filter = 'blur(7px)'; c.fillStyle = 'rgba(225,232,238,.22)'; for (let x = 0; x < W * .9; x += 8) { const y = H * (.38 + Math.sin(x / 90) * .04); c.fillRect(x, y, 10, H * .1) } c.restore() }
    // 匂口と沸
    c.save(); c.shadowColor = '#fff'; c.shadowBlur = nie ? 3 : 8; c.strokeStyle = nie ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.8)'; c.lineWidth = nie ? 1.2 : 2.4; c.beginPath();
    dep.forEach((d, i) => { const x = i / (dep.length - 1) * W, y = H - d * H; i ? c.lineTo(x, y) : c.moveTo(x, y) }); c.stroke(); c.restore();
    const nd = nie ? 7000 : 1800; for (let k = 0; k < nd; k++) { const i = Math.floor(r() * dep.length), x = i / (dep.length - 1) * W + r() * 4, y = H - dep[i] * H + (r() - .5) * H * (nie ? .14 : .05); c.fillStyle = `rgba(255,255,255,${.35 + r() * .65})`; c.fillRect(x, y, nie ? 2 : 1, nie ? 2 : 1) }
    const at = () => { const i = Math.floor(r() * dep.length * .92 + dep.length * .03); return [i / (dep.length - 1) * W, H - dep[i] * H, dep[i]] };
    if (WS.has('金筋')) { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.5; for (let j = 0; j < 18; j++) { const [x, y, d] = at(); c.beginPath(); c.moveTo(x, y + d * H * .2); c.lineTo(x + 40 + r() * 60, y + d * H * .25); c.stroke() } }
    if (WS.has('稲妻')) { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 1.4; for (let j = 0; j < 10; j++) { const [x, y, d] = at(); c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x + 14, y + d * H * .3); c.lineTo(x + 8, y + d * H * .4); c.lineTo(x + 26, y + d * H * .65); c.stroke() } }
    if (WS.has('砂流し')) { c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; for (let j = 0; j < 70; j++) { const [x, y] = at(); c.beginPath(); c.moveTo(x, y + r() * 6); c.lineTo(x + 120 + r() * 120, y + r() * 6); c.stroke() } }
    if (WS.has('湯走り')) { c.save(); c.filter = 'blur(2px)'; for (let j = 0; j < 14; j++) { const [x, y] = at(); c.fillStyle = 'rgba(235,240,243,.55)'; c.beginPath(); c.ellipse(x, y - H * .12, 30 + r() * 30, 3, 0, 0, 7); c.fill() } c.restore() }
    if (WS.has('葉')) { c.fillStyle = 'rgba(120,130,140,.6)'; for (let j = 0; j < 20; j++) { const [x, y, d] = at(); c.beginPath(); c.ellipse(x, y + d * H * .4, 7, 2.5, 0, 0, 7); c.fill() } }
    if (WS.has('二重刃')) { c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; c.beginPath(); dep.forEach((d, i) => { const x = i / (dep.length - 1) * W, y = H - d * H - H * .1; i ? c.lineTo(x, y) : c.moveTo(x, y) }); c.stroke() }
    if (WS.has('金線')) { c.save(); c.shadowColor = '#f2c86a'; c.shadowBlur = 6; c.strokeStyle = 'rgba(242,200,106,.95)'; c.lineWidth = 2; c.beginPath(); dep.forEach((d, i) => { if (i < dep.length * .1 || i > dep.length * .85) return; const x = i / (dep.length - 1) * W, y = H - d * H * .6; c.lineTo(x, y) }); c.stroke(); c.restore() }
    // 粗さ・金属感
    const x2 = rm.getContext('2d'); x2.scale(TW / W, TH / H); x2.fillStyle = 'rgb(0,52,200)'; x2.fillRect(0, 0, W, H); x2.fillStyle = 'rgb(0,26,235)'; x2.fillRect(0, 0, W, sh);
    const m2 = document.createElement('canvas'); m2.width = W; m2.height = H; const mc = m2.getContext('2d'); mc.filter = `blur(${nie ? 1.1 : 2.1}px)`; mc.drawImage(mask, 0, 0, W, H); mc.filter = 'none'; mc.globalCompositeOperation = 'source-in'; mc.fillStyle = 'rgb(0,150,55)'; mc.fillRect(0, 0, W, H); x2.drawImage(m2, 0, 0);
  } else { const x2 = rm.getContext('2d'); x2.scale(TW / W, TH / H); x2.fillStyle = 'rgb(0,70,255)'; x2.fillRect(0, 0, W, H) }
  // 傷
  const K = new Set(sw.kizu || []);
  if (K.has('刃切れ')) { const x = (sw.crackT || .5) * W; c.strokeStyle = '#1a0b07'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, H); c.lineTo(x - 4, H * .78); c.lineTo(x + 3, H * .6); c.stroke() }
  if (K.has('鍛え割れ')) { c.strokeStyle = 'rgba(8,8,8,.85)'; c.lineWidth = 2; const x = W * (.25 + r() * .4), y = H * (.2 + r() * .2); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 70, y + 2); c.stroke() }
  if (K.has('ふくれ')) { c.fillStyle = 'rgba(20,15,12,.45)'; c.beginPath(); c.ellipse(W * (.2 + r() * .5), H * .4, 40, 6, 0, 0, 7); c.fill() }
  if (K.has('剥がれ')) { c.strokeStyle = 'rgba(30,20,15,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(W * .55, H * .14); c.lineTo(W * .75, H * .12); c.stroke() }
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; for (const h of sw.hike || []) { c.beginPath(); c.moveTo(h.t * W, h.f * H); c.lineTo(h.t * W + 90, h.f * H + (h.a || 0) * H); c.stroke() }
  // 樋・彫物（凹凸の高さ図）
  const bump = document.createElement('canvas'); bump.width = TW; bump.height = TH; const b = bump.getContext('2d'); b.fillStyle = '#808080'; b.fillRect(0, 0, TW, TH); b.scale(TW / W, TH / H);
  const x3 = rm.getContext('2d'), u1 = 1 - (sw.kiss || .085) - .035;
  const groove = (y0, y1, a = 0) => { const yc = (y0 + y1) / 2 * H, hh = (y1 - y0) * H / 2; const g = b.createLinearGradient(0, yc - hh, 0, yc + hh); g.addColorStop(0, '#9a9a9a'); g.addColorStop(.25, '#2a2a2a'); g.addColorStop(.75, '#2a2a2a'); g.addColorStop(1, '#9a9a9a'); b.fillStyle = g; b.beginPath(); b.moveTo(W * .015, yc - hh); b.lineTo(W * u1, yc - hh); b.quadraticCurveTo(W * u1 + hh * 2, yc, W * u1, yc + hh); b.lineTo(W * .015, yc + hh); b.closePath(); b.fill();
    c.fillStyle = 'rgba(15,18,22,.55)'; c.fillRect(W * .015, yc - hh * .7, W * (u1 - .015), hh * 1.4); x3.fillStyle = 'rgb(0,18,255)'; x3.fillRect(W * .015, yc - hh, W * (u1 - .015), hh * 2) };
  if (sw.hi === 'bo') groove(.06, .25); if (sw.hi === 'futasuji') { groove(.05, .13); groove(.17, .25) } if (sw.hi === 'soe') { groove(.05, .2); groove(.23, .28) }
  const hor = sw.hori; if (hor && hor !== 'none') { const x0 = W * .035, yc = H * .55, L0 = W * .16; b.save(); c.save(); b.strokeStyle = '#202020'; c.strokeStyle = 'rgba(12,14,18,.75)';
    const both = f => { f(b); f(c) };
    if (hor === 'ken' || hor === 'kurikara') both(z => { z.lineWidth = 6; z.beginPath(); z.moveTo(x0, yc); z.lineTo(x0 + L0, yc); z.stroke(); z.beginPath(); z.moveTo(x0 + L0, yc - 7); z.lineTo(x0 + L0 + 26, yc); z.lineTo(x0 + L0, yc + 7); z.closePath(); z.fillStyle = z === b ? '#202020' : 'rgba(12,14,18,.75)'; z.fill(); z.lineWidth = 4; z.beginPath(); z.moveTo(x0 + 18, yc - 14); z.lineTo(x0 + 18, yc + 14); z.stroke() });
    if (hor === 'kurikara') both(z => { z.lineWidth = 3.5; z.beginPath(); for (let i = 0; i <= 120; i++) { const q = i / 120, x = x0 + 10 + q * (L0 - 10), y = yc + Math.sin(q * Math.PI * 7) * 18 * (1 - q * .4); i ? z.lineTo(x, y) : z.moveTo(x, y) } z.stroke(); z.beginPath(); z.arc(x0 + L0 - 6, yc - 12, 7, 0, 7); z.stroke() });
    if (hor === 'goma') both(z => { z.lineWidth = 4; for (const d of [-9, 9]) { z.beginPath(); z.moveTo(x0, yc + d); z.lineTo(x0 + L0 * 1.2, yc + d); z.stroke() } });
    if (hor === 'text' && sw.horiText) both(z => { z.save(); z.fillStyle = z === b ? '#202020' : 'rgba(12,14,18,.8)'; z.font = `700 40px "Shippori Mincho",serif`; z.textAlign = 'center'; z.textBaseline = 'middle'; [...sw.horiText].slice(0, 8).forEach((ch, i) => { z.save(); z.translate(x0 + 24 + i * 46, yc); z.rotate(Math.PI / 2); z.scale(1, 1); z.fillText(ch, 0, 0); z.restore() }); z.restore() });
    if (hor === 'ryu') both(z => { z.lineWidth = 5; z.beginPath(); for (let i = 0; i <= 160; i++) { const q = i / 160, x = x0 + q * L0 * 1.3, y = yc + Math.sin(q * Math.PI * 5) * 22 * Math.sin(q * Math.PI); i ? z.lineTo(x, y) : z.moveTo(x, y) } z.stroke(); z.lineWidth = 2; for (let i = 0; i < 28; i++) { const q = i / 28, x = x0 + q * L0 * 1.3, y = yc + Math.sin(q * Math.PI * 5) * 22 * Math.sin(q * Math.PI); z.beginPath(); z.moveTo(x, y - 6); z.lineTo(x + 6, y); z.stroke() } z.beginPath(); z.arc(x0 + L0 * 1.3 + 8, yc, 10, 0, 7); z.stroke() });
    b.restore(); c.restore() }
  const nrm = (sw.hi && sw.hi !== 'none') || (hor && hor !== 'none') ? normalCanvas(bump, 6) : null;
  return { map, rm, nrm };
}
export function normalCanvas(src, k = 3) { const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), o = x.createImageData(w, h);
  const L = (i, j) => d[((Math.min(h - 1, Math.max(0, j))) * w + Math.min(w - 1, Math.max(0, i))) * 4] / 255;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const dx = (L(i + 1, j) - L(i - 1, j)) * k, dy = (L(i, j + 1) - L(i, j - 1)) * k, n = Math.hypot(dx, dy, 1), q = (j * w + i) * 4; o.data[q] = (-dx / n * .5 + .5) * 255; o.data[q + 1] = (dy / n * .5 + .5) * 255; o.data[q + 2] = (1 / n * .5 + .5) * 255; o.data[q + 3] = 255 }
  x.putImageData(o, 0, 0); return c }
export function paintRough(seed = 3) { // 研ぐ前の黒皮
  const c = document.createElement('canvas'); c.width = TW; c.height = TH; const x = c.getContext('2d'), r = rng(seed);
  x.fillStyle = '#3d3631'; x.fillRect(0, 0, TW, TH); for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${70 + r() * 40},${55 + r() * 30},${45 + r() * 25},${r() * .5})`; x.fillRect(r() * TW, r() * TH, 2 + r() * 30, 1 + r() * 2) } return c;
}

/* ---------- 拵えの部品 ---------- */
function itoTexture(ito, same, maki = 'hira') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'), W = 512, H = 128;
  x.fillStyle = same; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .25})`; x.beginPath(); x.arc(Math.random() * W, Math.random() * H, 1 + Math.random() * 1.6, 0, 7); x.fill() }
  const n = 9, p = W / n;
  for (let i = 0; i < n; i++) {
    const x0 = i * p;
    for (const dir of [1, -1]) {
      x.save(); x.beginPath(); if (dir > 0) { x.moveTo(x0, 0); x.lineTo(x0 + p * .55, 0); x.lineTo(x0 + p, H / 2); x.lineTo(x0 + p * .55, H); x.lineTo(x0, H); x.lineTo(x0 + p * .45, H / 2) } else { x.moveTo(x0 + p * .45, 0); x.lineTo(x0 + p, 0); x.lineTo(x0 + p * .55, H / 2); x.lineTo(x0 + p, H); x.lineTo(x0 + p * .45, H); x.lineTo(x0, H / 2) }
      x.closePath(); if (maki === 'hineri' && dir < 0) { x.save(); x.translate(x0 + p / 2, H / 2); x.rotate(.12); x.translate(-x0 - p / 2, -H / 2) } const g = x.createLinearGradient(x0, 0, x0 + p, H); g.addColorStop(0, shade(ito, 1.25)); g.addColorStop(.5, ito); g.addColorStop(1, shade(ito, .6)); x.fillStyle = g; x.globalAlpha = dir > 0 ? 1 : .95; x.fill();
      x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.stroke(); if (maki === 'tsumami') { x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; x.beginPath(); x.moveTo(x0 + p * .5, 0); x.lineTo(x0 + p * .5, H); x.stroke() } if (maki === 'hineri' && dir < 0) x.restore(); x.clip(); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 1; for (let k = -H; k < p + H; k += 5) { x.beginPath(); x.moveTo(x0 + k, 0); x.lineTo(x0 + k + H * .3 * dir, H); x.stroke() } x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function shade(hex, f) { const n = parseInt(hex.slice(1), 16), r = cl(((n >> 16) & 255) * f, 0, 255), g = cl(((n >> 8) & 255) * f, 0, 255), b = cl((n & 255) * f, 0, 255); return `rgb(${r | 0},${g | 0},${b | 0})` }
function tsubaShape(type, R) {
  const s = new THREE.Shape(), N = 96;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2; let r = R;
    if (type === 'mokko') r = R * (.88 + .12 * Math.abs(Math.cos(a * 2)));
    if (type === 'aoi') r = R * (.84 + .16 * Math.pow(Math.abs(Math.cos(a * 2)), .5));
    if (type === 'nade') { const c2 = Math.abs(Math.cos(a)), s2 = Math.abs(Math.sin(a)); r = R * .95 / Math.pow(Math.pow(c2, 3) + Math.pow(s2, 3), 1 / 3) }
    if (type === 'kaku') { const c2 = Math.abs(Math.cos(a)), s2 = Math.abs(Math.sin(a)); r = R * .92 / Math.pow(Math.pow(c2, 5) + Math.pow(s2, 5), 1 / 5) }
    const x = Math.cos(a) * r * 1.0, y = Math.sin(a) * r * 1.08; i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  return s;
}
function addHole(shape, pts) { const h = new THREE.Path(); pts.forEach(([x, y], i) => i ? h.lineTo(x, y) : h.moveTo(x, y)); h.closePath(); shape.holes.push(h) }
function circlePts(cx, cy, r, n = 18, sx = 1, sy = 1, rot = 0) { return Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; const x = Math.cos(a) * r * sx, y = Math.sin(a) * r * sy; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)] }) }
export function tsubaGeometry(outline, type, R, w0, k0) {
  const s = tsubaShape(outline, R);
  // 中心穴（茎穴）
  addHole(s, [[-k0 * 1.1, w0 * .1], [k0 * 1.1, w0 * .1], [k0 * .5, -w0 * .95], [-k0 * .5, -w0 * .95]].map(([x, y]) => [x, y + w0 * .42]));
  if (type === 'sakura') { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 2; addHole(s, circlePts(Math.cos(a) * R * .62, Math.sin(a) * R * .66, R * .14, 16, 1, .7, a)) } }
  if (type === 'nami') { for (let i = 0; i < 3; i++) { const a = Math.PI * (.15 + i * .35); const cx = Math.cos(a) * R * .62, cy = -Math.sin(a) * R * .62; addHole(s, circlePts(cx, cy, R * .17, 20, 1.4, .55, -a + Math.PI / 2)) } for (let i = 0; i < 3; i++) { const a = Math.PI * (1.15 + i * .35); addHole(s, circlePts(Math.cos(a) * R * .62, -Math.sin(a) * R * .62, R * .17, 20, 1.4, .55, -a + Math.PI / 2)) } }
  if (type === 'tomoe') { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .4; addHole(s, circlePts(Math.cos(a) * R * .6, Math.sin(a) * R * .6, R * .13, 18)); addHole(s, circlePts(Math.cos(a + .55) * R * .62, Math.sin(a + .55) * R * .62, R * .06, 12)) } }
  if (type === 'kiku') { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; addHole(s, circlePts(Math.cos(a) * R * .66, Math.sin(a) * R * .66, R * .1, 14, 1.5, .55, a)) } }
  if (type === 'kumo') { [[.55, .45], [-.55, .45], [.6, -.4], [-.6, -.4]].forEach(([x, y]) => { addHole(s, circlePts(x * R, y * R, R * .15, 18)); addHole(s, circlePts(x * R * 1.18, y * R * .8, R * .08, 14)) }) }
  const g = new THREE.ExtrudeGeometry(s, { depth: .0055, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -.00275); return g;
}

function sayaTexture(col, deco) { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'), r = rng(31); x.fillStyle = col; x.fillRect(0, 0, 1024, 128);
  if (deco === 'makie') { x.fillStyle = 'rgba(214,169,62,.95)'; for (let i = 0; i < 26; i++) { const cx = 60 + r() * 900, cy = 20 + r() * 88, s2 = 5 + r() * 7; for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; x.beginPath(); x.ellipse(cx + Math.cos(a) * s2, cy + Math.sin(a) * s2, s2 * .7, s2 * .45, a, 0, 7); x.fill() } } x.strokeStyle = 'rgba(214,169,62,.8)'; x.lineWidth = 2.5; for (let w = 0; w < 3; w++) { x.beginPath(); for (let i = 0; i <= 1024; i += 8) { const y = 100 - w * 9 + Math.sin(i / 40 + w) * 6; i ? x.lineTo(i, y) : x.moveTo(i, y) } x.stroke() } }
  if (deco === 'raden') { for (let i = 0; i < 380; i++) { const hue = 160 + r() * 160; x.fillStyle = `hsla(${hue},70%,${70 + r() * 20}%,${.5 + r() * .5})`; x.beginPath(); const px = r() * 1024, py = r() * 128, s2 = 1 + r() * 4; x.moveTo(px, py); x.lineTo(px + s2, py + r() * s2); x.lineTo(px + r() * s2, py + s2); x.fill() } }
  if (deco === 'ishime') { for (let i = 0; i < 9000; i++) { const l = r() < .5 ? 0 : 255; x.fillStyle = `rgba(${l},${l},${l},${r() * .12})`; x.fillRect(r() * 1024, r() * 128, 2, 2) } }
  if (deco === 'kizami') { for (let i = 0; i < 1024; i += 10) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(i, 0, 3, 128); x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(i + 3, 0, 2, 128) } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
function meiTexture(mei, date) { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'), r = rng(5);
  const g = x.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, '#4a3a2c'); g.addColorStop(1, '#1e1712'); x.fillStyle = g; x.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${90 + r() * 60},${50 + r() * 30},20,${r() * .3})`; x.fillRect(r() * 1024, r() * 128, 2 + r() * 6, 2) }
  x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; for (let i = 300; i < 1024; i += 9) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i - 30, 128); x.stroke() }
  const carve = (str, x0, size) => { [...str].slice(0, 12).forEach((ch, i) => { x.save(); x.translate(x0 + i * size * 1.05, 64); x.rotate(Math.PI / 2); x.font = `800 ${size}px "Shippori Mincho",serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(230,200,150,.45)'; x.fillText(ch, 1, 1); x.fillStyle = '#0c0907'; x.fillText(ch, 0, 0); x.restore() }) };
  if (mei) carve(mei, 70, 46); if (date) carve(date, 70 + Math.min(12, [...(mei || '')].length) * 49 + 40, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
/* ---------- 刀一振り（刀身＋茎＋はばき＋拵え） ---------- */
export class Katana {
  constructor(envMap) { this.group = new THREE.Group(); this.env = envMap; this.heatCanvas = document.createElement('canvas'); this.heatCanvas.width = 128; this.heatCanvas.height = 1; this.heatTex = new THREE.CanvasTexture(this.heatCanvas); this.heatTex.colorSpace = THREE.SRGBColorSpace;
    this.mapTex = null; this.rmTex = null;
    this.bladeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: .35, envMapIntensity: 1.5, clearcoat: .15, clearcoatRoughness: .08, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide });
    this.bladeMat.emissiveMap = this.heatTex;
    this.nakagoMat = new THREE.MeshStandardMaterial({ color: 0x2a211b, metalness: .7, roughness: .82, envMapIntensity: .6, side: THREE.DoubleSide });
    this.blade = new THREE.Mesh(new THREE.BufferGeometry(), this.bladeMat); this.blade.castShadow = true; this.group.add(this.blade);
    this.nakago = new THREE.Mesh(new THREE.BufferGeometry(), this.nakagoMat); this.group.add(this.nakago);
    this.extras = new THREE.Group(); this.group.add(this.extras); this.saya = new THREE.Group(); this.group.add(this.saya);
    this.shape = defaultShape(); this.showKoshirae = false; this.sayaOn = false; this.heat = new Float32Array(128); this.setHeatAll(0);
  }
  setShape(s) { this.shape = s; this.blade.geometry.dispose(); this.blade.geometry = bladeGeometry(s); const n = nakagoGeometry(s); this.nakago.geometry.dispose(); this.nakago.geometry = n.geo; this.nakago.visible = s.m > .5; this.nkInfo = n; if (this.showKoshirae) this.buildKoshirae(this.ko) }
  setTextures(map, rm, nrm) {
    if (this.nTex) { this.nTex.dispose(); this.nTex = null } if (nrm) { this.nTex = new THREE.CanvasTexture(nrm); this.nTex.anisotropy = 8 } this.bladeMat.normalMap = this.nTex; this.bladeMat.normalScale.set(1, -1);
    if (!this.mapTex || this.mapTex.image !== map) { this.mapTex && this.mapTex.dispose(); this.mapTex = new THREE.CanvasTexture(map); this.mapTex.colorSpace = THREE.SRGBColorSpace; this.mapTex.anisotropy = 8; }
    else this.mapTex.needsUpdate = true;
    if (rm) { if (!this.rmTex || this.rmTex.image !== rm) { this.rmTex && this.rmTex.dispose(); this.rmTex = new THREE.CanvasTexture(rm); this.rmTex.anisotropy = 8 } else this.rmTex.needsUpdate = true }
    this.bladeMat.map = this.mapTex; this.bladeMat.roughnessMap = this.rmTex || null; this.bladeMat.metalnessMap = this.rmTex || null; this.bladeMat.roughness = 1; this.bladeMat.metalness = 1; this.bladeMat.needsUpdate = true;
  }
  plain(color = 0x8a8f94, rough = .45) { this.bladeMat.map = null; this.bladeMat.roughnessMap = null; this.bladeMat.metalnessMap = null; this.bladeMat.color.set(color); this.bladeMat.roughness = rough; this.bladeMat.metalness = .9; this.bladeMat.needsUpdate = true }
  setHeatAll(h) { this.heat.fill(h); this.flushHeat() }
  flushHeat(heatCol) {
    const x = this.heatCanvas.getContext('2d'), img = x.createImageData(128, 1); let mx = 0;
    for (let i = 0; i < 128; i++) { const [r, g, b] = heatRGB(this.heat[i]); const a = cl((this.heat[i] - .12) / .3); img.data[i * 4] = r * a; img.data[i * 4 + 1] = g * a; img.data[i * 4 + 2] = b * a; img.data[i * 4 + 3] = 255; mx = Math.max(mx, this.heat[i]) }
    x.putImageData(img, 0, 0); this.heatTex.needsUpdate = true; this.bladeMat.emissiveIntensity = mx > .12 ? .22 + mx * .55 : 0;
  }
  setMei(mei, date) { this.nakagoMat.map && this.nakagoMat.map.dispose(); this.nakagoMat.map = meiTexture(mei, date); this.nakagoMat.color.set(0xffffff); this.nakagoMat.needsUpdate = true }
  clearKoshirae() { [this.extras, this.saya].forEach(g => { while (g.children.length) { const m = g.children.pop(); m.geometry && m.geometry.dispose() } }) }
  buildKoshirae(ko) {
    this.ko = ko; this.clearKoshirae(); this.showKoshirae = true; const s = this.shape, w0 = s.w[0], k0 = s.th[0] / 2, env = this.env;
    const metal = (i) => { const m = METAL[i] || METAL[0]; return new THREE.MeshPhysicalMaterial({ color: m[1], metalness: m[3], roughness: m[2], envMapIntensity: 1.3, clearcoat: .2 }) };
    const st = stations(s, NS), b0 = st[0], ang = Math.atan2(st[2].p.y - b0.p.y, st[2].p.x - b0.p.x);
    // はばき
    const hb = HABAKI[ko.habaki] || HABAKI[0], hbm = new THREE.MeshPhysicalMaterial({ color: hb[1], metalness: 1, roughness: .22, envMapIntensity: 1.6, clearcoat: .5 });
    const hs = { L: .034, w: Array(4).fill(w0 * 1.06), th: [k0 * 2 * 1.9, k0 * 2 * 1.9, k0 * 2 * 1.7, k0 * 2 * 1.5], sori: 0, kiss: 0, m: .3 };
    const habaki = new THREE.Mesh(sweep(stations(hs, 4)), hbm); habaki.position.set(b0.p.x - .002, b0.p.y + w0 * .03, 0); habaki.rotation.z = ang; this.extras.add(habaki);
    // 茎の向き
    const dir = this.nkInfo.dir, nkLen = this.nkInfo.len, tsukaLen = Math.min(.3, Math.max(.11, nkLen * 1.12)), ctr = b0.p.clone().add(new V3(0, -w0 * .5, 0));
    const axisAng = Math.atan2(dir.y, dir.x);
    const holder = new THREE.Group(); holder.position.copy(ctr); holder.rotation.z = axisAng; this.extras.add(holder);
    // 鍔・切羽
    const tsu = TSUBA_IDS.indexOf(ko.tsuba), R = Math.max(.034, w0 * 1.25);
    const outl = ko.tsuba && ['sakura', 'nami', 'kumo'].includes(ko.tsuba) ? 'maru' : (ko.tsuba || 'maru'), suka = ko.suka || (['sakura', 'nami', 'kumo'].includes(ko.tsuba) ? ko.tsuba : 'none');
    const tg = tsubaGeometry(outl, suka, R, w0, k0), tm = new THREE.Mesh(tg, metal(ko.tsubaMetal ?? 0)); tm.rotation.y = Math.PI / 2; tm.position.x = .004; holder.add(tm);
    if (ko.fukurin) { const rs = tsubaShape(outl, R * 1.015), inner = tsubaShape(outl, R * .94); rs.holes.push(new THREE.Path(inner.getPoints(96).reverse())); const rg = new THREE.ExtrudeGeometry(rs, { depth: .0075, bevelEnabled: true, bevelThickness: .0008, bevelSize: .0008, bevelSegments: 2, curveSegments: 6 }); rg.translate(0, 0, -.00375); const rm2 = new THREE.Mesh(rg, metal(ko.fittingMetal ?? 2)); rm2.rotation.y = Math.PI / 2; rm2.position.x = .004; holder.add(rm2) }
    for (const x of [.0115, -.0035]) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .0016, 32), metal(ko.fittingMetal ?? 2)); sp.scale.set(w0 * .62, 1, k0 * 2.6); sp.rotation.z = Math.PI / 2; sp.position.x = x; holder.add(sp) }
    // 縁・柄・頭
    const fm = metal(ko.fittingMetal ?? 2), oval = (rx, ry, len, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, len, 40, 1), mat); m.scale.set(ry, 1, rx); m.rotation.z = Math.PI / 2; return m };
    const tsx = .013, tw = w0 * .62, tz = Math.max(k0 * 3.1, .0125);
    const fuchi = oval(tz * 1.02, tw * 1.03, .012, fm); fuchi.position.x = tsx + .006; holder.add(fuchi);
    const ito = [0, ko.itoC || (ITO[ko.ito] || ITO[0])[1]], same = SAME[ko.same] || SAME[0], tex = itoTexture(ito[1], same[1], ko.maki || 'hira'); tex.repeat.set(1, Math.max(3, tsukaLen / .03) / 9 * 9 / 9);
    const tg2 = new THREE.CylinderGeometry(1, 1, tsukaLen, 48, 24, true), pos = tg2.attributes.position;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / tsukaLen + .5, f = 1 - .1 * Math.sin(y * Math.PI) * -1 - .06 * y; pos.setX(i, pos.getX(i) * f); pos.setZ(i, pos.getZ(i) * f) } tg2.computeVertexNormals();
    const uv = tg2.attributes.uv; for (let i = 0; i < uv.count; i++) { const ux = uv.getX(i), uy = uv.getY(i); uv.setXY(i, uy * tsukaLen / .25, ux * 2) }
    tex.repeat.set(1, 1);
    const tsuka = new THREE.Mesh(tg2, new THREE.MeshStandardMaterial({ map: tex, roughness: .78, metalness: .05, envMapIntensity: .5 })); tsuka.scale.set(tw, 1, tz); tsuka.rotation.z = Math.PI / 2; tsuka.position.x = tsx + .012 + tsukaLen / 2; holder.add(tsuka);
    const kashira = oval(tz * .97, tw * .95, .014, fm); kashira.position.x = tsx + .012 + tsukaLen + .006; holder.add(kashira);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), fm); cap.scale.set(tw * .95, .006, tz * .97); cap.rotation.z = -Math.PI / 2; cap.position.x = tsx + .012 + tsukaLen + .013; holder.add(cap);
    if (ko.menuki !== false) { const mm = new THREE.MeshPhysicalMaterial({ color: 0xd6a93e, metalness: 1, roughness: .25 }); for (const z of [1, -1]) { const me = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mm); me.scale.set(.014, .005, .003); me.position.set(tsx + .012 + tsukaLen * (z > 0 ? .55 : .45), z * 0, z * tz * 1.0); holder.add(me) } }
    // 鞘
    const sy = SAYA[ko.saya] || SAYA[0], scol = ko.sayaC || sy[1], deco = ko.deco || 'none', rough = deco === 'ishime' ? .7 : sy[2], smat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: sayaTexture(scol, deco), roughness: rough, metalness: 0, clearcoat: rough < .3 ? 1 : .1, clearcoatRoughness: .06, envMapIntensity: 1.1 });
    const sst = stations(Object.assign({}, s, { kiss: 0, m: 1 }), 48).map((q, i, arr) => { const t = q.t; const w = Math.max(w0 * 1.0, q.w) * 1.15 + .004; return { p: q.p.clone().addScaledVector(q.n, -.0025), n: q.n, t, w: t > .97 ? w * (1 - (t - .97) / .03 * .35) : w, k: Math.max(k0 * 2.3, .0085) * (1 - .25 * t), sh: .5, m: 0 } });
    const last = sst[sst.length - 1], tipExt = { ...last, p: last.p.clone().add(new V3(.03, 0, 0).applyAxisAngle(new V3(0, 0, 1), Math.atan2(last.p.y - sst[sst.length - 2].p.y, last.p.x - sst[sst.length - 2].p.x))), t: 1.02, w: last.w * .75 }; sst.push(tipExt);
    const sayaG = sweep(sst.map(q => ({ ...q, m: .0 })), q => q.t); const sayaM = new THREE.Mesh(sayaG, smat); this.saya.add(sayaM);
    const koi = new THREE.Mesh(sweep(sst.slice(0, 2).map((q, i) => ({ ...q, p: q.p.clone(), w: q.w * 1.03 + .0006, k: q.k * 1.08, t: i }))), new THREE.MeshPhysicalMaterial({ color: 0x0b0a0a, roughness: .2, clearcoat: 1 })); this.saya.add(koi);
    const kj = sst.slice(-4).map((q, i) => ({ ...q, w: q.w * 1.04, k: q.k * 1.08 })); const kojiri = new THREE.Mesh(sweep(kj), metal(ko.fittingMetal ?? 2)); this.saya.add(kojiri);
    // 栗形と下緒
    const sg = [0, ko.sageoC || (SAGEO[ko.sageo] || SAGEO[0])[1]], cord = new THREE.MeshStandardMaterial({ color: sg[1], roughness: .85 });
    const q1 = sst[6], kp = q1.p.clone().addScaledVector(q1.n, q1.w * .35).add(new V3(0, 0, q1.k + .002));
    const kuri = new THREE.Mesh(new THREE.TorusGeometry(.005, .0022, 8, 16), smat); kuri.position.copy(kp); this.saya.add(kuri);
    const pts = [kp.clone(), kp.clone().add(new V3(.025, -.008, .006)), kp.clone().add(new V3(.07, -.02, .01)), kp.clone().add(new V3(.12, -.035, .01)), kp.clone().add(new V3(.09, -.065, .016)), kp.clone().add(new V3(.03, -.085, .02)), kp.clone().add(new V3(-.015, -.07, .016)), kp.clone().add(new V3(-.022, -.035, .01)), kp.clone().add(new V3(-.005, -.012, .006))];
    const curve = new THREE.CatmullRomCurve3(pts, true); const sageo = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, .0018, 8, true), cord); this.saya.add(sageo);
    this.setSaya(this.sayaOn);
  }
  setSaya(on) { this.sayaOn = on; this.saya.visible = on && this.showKoshirae; this.blade.visible = !this.saya.visible || this.forceBlade }
}
export const TSUBA_IDS = ['maru', 'mokko', 'kaku', 'aoi', 'sakura', 'nami', 'kumo'];
const HEAT = [[34, 26, 22], [92, 24, 12], [170, 40, 18], [226, 92, 30], [247, 158, 48], [255, 214, 110], [255, 248, 224]];
export function heatRGB(t) { t = cl(t); const f = t * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(f)), u = f - i; return HEAT[i].map((v, j) => Math.round(v + (HEAT[i + 1][j] - v) * u)) }
export const heatCss = (t, a = 1) => `rgba(${heatRGB(t).join(',')},${a})`;
