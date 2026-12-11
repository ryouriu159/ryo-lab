// 見た目の共通部品（Java版 NeonStyle / NeonBackground / EffectManager の移植）
// 1280x720 の画面を前提に作り、ウィンドウの大きさに合わせて拡大縮小する。
export const W = 1280, H = 720, INSET = 24, MAX_FLASH_HZ = 3;
export const flags = { reducedFlashes: false };

// ---- 色（[r,g,b] 0〜255） ----
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
export const C = {
  BG: hex('#06040f'), CYAN: hex('#00f0ff'), MAGENTA: hex('#ff2bd6'), GREEN: hex('#3dffb0'), GOLD: hex('#ffc400'),
  RED: hex('#ff3355'), BLUE: hex('#3b8cff'), DIM: hex('#5a6080'), TEXT: hex('#eef6ff'), WHITE: [255, 255, 255], BLACK: [0, 0, 0],
};
export { hex };
export const LINE = 'rgba(255,255,255,0.14)';
export const rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const core = (c) => mix(c, C.WHITE, 0.35);
export const scale = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
export function hsb(h, s, v) {
  h = ((h % 360) + 360) % 360 / 60; const i = Math.floor(h), f = h - i;
  const p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  const [r, g, b] = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
  return [r * 255, g * 255, b * 255];
}
export const rainbow = (time) => hsb(time * 160, 0.8, 1);
export const comboColor = (lv) => [C.CYAN, C.GREEN, C.RED, C.GOLD][lv] || C.WHITE;
export const tierColor = (t, time) => ({ WHITE: C.TEXT, BLUE: C.BLUE, GREEN: C.GREEN, RED: C.RED, GOLD: C.GOLD })[t.id] || rainbow(time);
export const same = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1 && Math.abs(a[1] - b[1]) < 1 && Math.abs(a[2] - b[2]) < 1;
export const spaced = (s) => [...s].join(' ');

/** JavaFX の glow（内側の強い影＋外側のぼかし）を CSS の text-shadow で再現 */
export const glow = (c, r) => `0 0 ${Math.max(2, r * 0.3).toFixed(1)}px ${rgba(c, 1)}, 0 0 ${(r * 0.9).toFixed(1)}px ${rgba(c, 0.85)}`;
export const boxGlow = (c, r) => `0 0 ${Math.max(2, r * 0.3).toFixed(1)}px ${rgba(c, 0.9)}, 0 0 ${(r * 0.9).toFixed(1)}px ${rgba(c, 0.55)}`;
export const dropGlow = (c, r) => `drop-shadow(0 0 ${Math.max(1, r * 0.2).toFixed(1)}px ${rgba(c, 1)}) drop-shadow(0 0 ${(r * 0.45).toFixed(1)}px ${rgba(c, 0.8)})`;

// ---- DOM ヘルパ ----
export function el(tag, cls, text, style) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (style) Object.assign(e.style, style);
  return e;
}
export function at(e, x, y) { e.style.position = 'absolute'; e.style.left = x + 'px'; e.style.top = y + 'px'; return e; }
export function neon(text, cls, color, r) {
  const t = el('div', cls, text);
  setNeon(t, color, r);
  return t;
}
export function setNeon(t, color, r) { t.style.color = rgba(r > 0 ? core(color) : color); t.style.textShadow = r > 0 ? glow(color, r) : 'none'; }
export function label(s, color = C.DIM) { return el('div', 'lbl', spaced(s), { color: rgba(color) }); }

/** ステージ（1280x720）内での要素の中心座標 */
export function centerOf(e) {
  const st = document.getElementById('stage'), s = st.getBoundingClientRect(), r = e.getBoundingClientRect(), k = s.width / W;
  return { x: (r.left + r.width / 2 - s.left) / k, y: (r.top + r.height / 2 - s.top) / k, l: (r.left - s.left) / k, r: (r.right - s.left) / k, t: (r.top - s.top) / k, b: (r.bottom - s.top) / k };
}

const SVGNS = 'http://www.w3.org/2000/svg';
export function svg(w, h) { const s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.style.position = 'absolute'; s.style.left = '0'; s.style.top = '0'; s.style.overflow = 'visible'; s.style.pointerEvents = 'none'; return s; }
/** 角のカギ括弧4つ */
export function brackets(parent, x, y, w, h, len, color, width) {
  const g = document.createElementNS(SVGNS, 'g');
  const pts = [[x, y + len, x, y, x + len, y], [x + w - len, y, x + w, y, x + w, y + len], [x, y + h - len, x, y + h, x + len, y + h], [x + w - len, y + h, x + w, y + h, x + w, y + h - len]];
  for (const p of pts) {
    const pl = document.createElementNS(SVGNS, 'polyline');
    pl.setAttribute('points', p.join(' ')); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke-width', width);
    g.appendChild(pl);
  }
  parent.appendChild(g);
  recolor(g, color);
  return g;
}
export function recolor(g, c) { for (const n of g.children) n.setAttribute('stroke', rgba(c)); }

/** 画面の外枠（線・四隅のカギ括弧・四隅のラベル） */
export function hudFrame(accent, tl, tr, bl, br) {
  const p = el('div', 'layer'); p.style.pointerEvents = 'none';
  const s = svg(W, H); p.appendChild(s);
  const x0 = INSET, y0 = INSET, x1 = W - INSET, y1 = H - INSET;
  const rect = document.createElementNS(SVGNS, 'rect');
  Object.entries({ x: x0 + 0.5, y: y0 + 0.5, width: x1 - x0, height: y1 - y0, fill: 'none', stroke: LINE }).forEach(([k, v]) => rect.setAttribute(k, v));
  s.appendChild(rect);
  const g = brackets(s, x0, y0, x1 - x0, y1 - y0, 22, accent, 2);
  const corner = (txt, x, cy, right) => {
    if (!txt) return;
    const t = label(txt, mix(C.BG, C.TEXT, 0.45)); t.classList.add('corner');
    t.style.top = (cy - 8) + 'px';
    if (right) t.style.right = (W - x) + 'px'; else t.style.left = x + 'px';
    p.appendChild(t);
  };
  corner(tl, x0 + 30, y0 / 2, false); corner(tr, x1 - 30, y0 / 2, true);
  corner(bl, x0 + 30, y1 + INSET / 2, false); corner(br, x1 - 30, y1 + INSET / 2, true);
  p.brackets = g;
  return p;
}
export const vignette = () => el('div', 'layer vignette');
export const scanlines = () => el('div', 'layer scanlines');
export const glassPanel = () => el('div', 'glass');

/** 拡大して戻す「ポンッ」 */
export function punch(e, from, ms = 130) {
  if (!e) return;
  if (e._punch) e._punch.cancel();
  e._punch = e.animate([{ transform: `scale(${from})` }, { transform: 'scale(1)' }], { duration: ms, easing: 'ease-out' });
}

// ---------------------------------------------------------------
// 背景：奥へ流れるネオングリッド（NeonBackground）
// ---------------------------------------------------------------
const HORIZON = H * 0.58;
export class NeonBackground {
  constructor() {
    this.canvas = el('canvas', 'layer'); this.canvas.width = W; this.canvas.height = H;
    this.g = this.canvas.getContext('2d');
    this.stars = Array.from({ length: 90 }, () => [Math.random() * W, Math.random() * HORIZON * 0.9, Math.random() * Math.PI * 2]);
    this.theme = C.CYAN; this.target = C.CYAN; this.rainbowOn = false;
    this.speed = 0.5; this.targetSpeed = 0.5; this.phase = 0; this.time = 0; this.pulse = 0;
    this.autoPulseInterval = 0; this.autoPulseTimer = 0; this.alarm = false; this.sun = false; this.sunX = W / 2; this.gridAlpha = 1;
  }
  setTheme(c) { this.target = c; this.rainbowOn = false; }
  setRainbow(on) { this.rainbowOn = on; }
  setSpeed(s) { this.targetSpeed = s; }
  kick(a) { if (flags.reducedFlashes) a *= 0.3; this.pulse = Math.min(1.3, this.pulse + a); }
  tap(a) { const cap = flags.reducedFlashes ? 0.08 : 0.3; if (this.pulse < cap) this.pulse = Math.min(cap, this.pulse + a); }
  setAutoPulse(sec) { if (flags.reducedFlashes) sec = 0; this.autoPulseInterval = sec <= 0 ? 0 : Math.max(1 / MAX_FLASH_HZ, sec); }
  setAlarm(on) { this.alarm = on; }
  setSun(on, x) { this.sun = on; this.sunX = x; }
  setGridAlpha(a) { this.gridAlpha = a; }
  update(dt) {
    this.time += dt;
    this.speed += (this.targetSpeed - this.speed) * Math.min(1, dt * 3);
    this.phase = (this.phase + this.speed * dt) % 1;
    const goal = this.rainbowOn ? rainbow(this.time) : this.target;
    this.theme = mix(this.theme, goal, Math.min(1, dt * 5));
    if (this.autoPulseInterval > 0) {
      this.autoPulseTimer += dt;
      if (this.autoPulseTimer >= this.autoPulseInterval) { this.autoPulseTimer -= this.autoPulseInterval; this.kick(0.45); }
    }
    this.pulse *= Math.pow(0.03, dt);
    this.draw();
  }
  draw() {
    const g = this.g, th = this.theme, p = this.pulse;
    let gr = g.createLinearGradient(0, 0, 0, HORIZON);
    gr.addColorStop(0, rgba(C.BG)); gr.addColorStop(1, rgba(scale(th, 0.22 + p * 0.2)));
    g.fillStyle = gr; g.fillRect(0, 0, W, HORIZON);
    for (const s of this.stars) {
      const a = 0.25 + 0.35 * Math.sin(this.time * 2 + s[2]);
      if (a > 0) { g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`; g.fillRect(s[0], s[1], 2, 2); }
    }
    if (this.sun) this.drawSun(g);
    gr = g.createLinearGradient(0, HORIZON, 0, H);
    gr.addColorStop(0, rgba(scale(th, 0.18))); gr.addColorStop(1, rgba(C.BG));
    g.fillStyle = gr; g.fillRect(0, HORIZON, W, H - HORIZON);
    g.lineWidth = 1.2; g.strokeStyle = rgba(th, 0.3 * this.gridAlpha);
    g.beginPath();
    for (let i = -24; i <= 24; i++) { g.moveTo(W / 2 + i * 16, HORIZON); g.lineTo(W / 2 + i * 140, H); }
    g.stroke();
    const rows = 18;
    for (let k = 0; k < rows; k++) {
      const t = (k + this.phase) / rows, y = HORIZON + (H - HORIZON) * t * t;
      g.strokeStyle = rgba(th, (0.06 + 0.55 * t) * this.gridAlpha); g.lineWidth = 1 + 2.2 * t;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }
    gr = g.createRadialGradient(W / 2, HORIZON, 0, W / 2, HORIZON, 460 + p * 200);
    gr.addColorStop(0, rgba(th, 0.32 + p * 0.35)); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(mix(th, C.WHITE, 0.4), 0.9); g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(0, HORIZON); g.lineTo(W, HORIZON); g.stroke();
    if (p > 0.01) { g.fillStyle = rgba(th, p * 0.12); g.fillRect(0, 0, W, H); }
    if (this.alarm) {
      const a = flags.reducedFlashes ? 0.35 : 0.5 + 0.5 * Math.cos(this.time * Math.PI * 2);
      g.fillStyle = `rgba(255,20,60,${(0.3 * a * a).toFixed(3)})`; g.fillRect(0, 0, W, H);
    }
  }
  drawSun(g) {
    const r = 170 + this.pulse * 10, cx = this.sunX, cy = HORIZON - 40;
    let gr = g.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
    gr.addColorStop(0, rgba(C.MAGENTA, 0.32 + this.pulse * 0.2)); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, HORIZON);
    gr = g.createLinearGradient(0, cy - r, 0, cy + r);
    gr.addColorStop(0, rgba(C.GOLD)); gr.addColorStop(0.5, '#ff4f8b'); gr.addColorStop(1, '#8a2bff');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    const skyLow = scale(this.theme, 0.22 + this.pulse * 0.2), bands = 7, drift = (this.time * 0.2) % 1;
    for (let i = 0; i < bands; i++) {
      const t = (i + drift) / bands, y = cy + r * 0.08 + t * r, h = 2 + t * 13;
      g.fillStyle = rgba(mix(C.BG, skyLow, Math.min(1, y / HORIZON)));
      g.fillRect(cx - r - 2, y, r * 2 + 4, h);
    }
  }
}

// ---------------------------------------------------------------
// 演出（EffectManager）。背面：爆発・衝撃波・紙吹雪・流れる文字 / 前面：火花・判定文字・縁のフラッシュ
// ---------------------------------------------------------------
const MAX_PARTICLES = 1800, LOW_PARTICLES = 260, FLASH_GAP = 1000 / MAX_FLASH_HZ;
export class EffectManager {
  constructor() {
    this.back = el('div', 'layer fx'); this.front = el('div', 'layer fx');
    this.backCanvas = el('canvas', 'layer'); this.frontCanvas = el('canvas', 'layer');
    for (const c of [this.backCanvas, this.frontCanvas]) { c.width = W; c.height = H; }
    this.backText = el('div', 'layer'); this.frontText = el('div', 'layer');
    this.edgeFlash = el('div', 'layer'); this.fullFlash = el('div', 'layer', null, { background: '#fff', opacity: 0 });
    this.edgeFlash.style.opacity = 0;
    this.back.append(this.backCanvas, this.backText);
    this.front.append(this.frontCanvas, this.frontText, this.edgeFlash, this.fullFlash);
    this.bp = []; this.fp = []; this.rings = [];
    this.lastEdge = -1e9; this.lastFull = -1e9; this.slot = null; this.shakeTarget = null; this.shakePower = 0;
    this.frameAvg = 1 / 60; this.lastFrame = -1; this.cap = MAX_PARTICLES;
  }
  setShakeTarget(n) { this.shakeTarget = n; }
  make(x, y, vx, vy, life, size, color, spark) { return { x, y, vx, vy, life, maxLife: life, size, color, spark, gravity: 0 }; }
  add(list, p) { if (list.length < this.cap) list.push(p); }
  sparkle(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const dir = Math.random() < 0.5 ? -1 : 1, a = dir * (Math.PI / 2) + (Math.random() - 0.5) * 1.6, sp = 160 + Math.random() * 320;
      const p = this.make(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.22 + Math.random() * 0.28, 1.2 + Math.random() * 2, Math.random() < 0.25 ? C.WHITE : color, true);
      p.gravity = 300; this.add(this.fp, p);
    }
  }
  burst(x, y, color, count, power) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, sp = power * (0.25 + Math.random() * 0.85);
      const p = this.make(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.5 + Math.random() * 0.8, 2 + Math.random() * 4, Math.random() < 0.2 ? C.WHITE : color, Math.random() < 0.6);
      p.gravity = 260; this.add(this.bp, p);
    }
  }
  confetti(x, y, count, power) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = power * (0.5 + Math.random() * 0.7);
      const p = this.make(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 1.2 + Math.random() * 1.2, 2.5 + Math.random() * 3.5, hsb(Math.random() * 360, 0.8, 1), false);
      p.gravity = 420; this.add(this.bp, p);
    }
  }
  shockwave(x, y, color, maxRadius, seconds) { this.rings.push({ x, y, maxRadius, life: seconds, maxLife: seconds, width: 10, color }); }
  shake(power) { if (flags.reducedFlashes) power *= 0.35; this.shakePower = Math.max(this.shakePower, power); }
  flash(color, opacity, ms) {
    const now = performance.now(); if (now - this.lastEdge < FLASH_GAP) return; this.lastEdge = now;
    if (flags.reducedFlashes) opacity *= 0.3;
    this.edgeFlash.style.background = `radial-gradient(ellipse 72% 72% at 50% 50%, rgba(0,0,0,0) 35%, ${rgba(color)} 100%)`;
    this.fade(this.edgeFlash, opacity, ms);
  }
  flashFull(opacity, ms) {
    const now = performance.now(); if (now - this.lastFull < FLASH_GAP) return; this.lastFull = now;
    if (flags.reducedFlashes) opacity *= 0.15;
    this.fade(this.fullFlash, opacity, ms);
  }
  fade(n, from, ms) { if (n._a) n._a.cancel(); n._a = n.animate([{ opacity: from }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); }
  /** 中央寄せのテキストを置く（x,y は中心） */
  place(layer, t, x, y) {
    const w = el('div', 'fxt'); w.style.left = x + 'px'; w.style.top = y + 'px'; w.appendChild(t); layer.appendChild(w); return w;
  }
  slotText(text, x, y, color, size) {
    if (this.slot) { this.slot.anim.cancel(); this.slot.w.remove(); }
    const t = neon(text, 'dispi', color, 22); t.style.fontSize = size + 'px';
    const w = this.place(this.frontText, t, x, y);
    const anim = t.animate([
      { transform: 'translateY(10px) scale(.4)', opacity: 0, offset: 0 },
      { transform: 'translateY(0) scale(1.18)', opacity: 1, offset: 90 / 820, easing: 'ease-out' },
      { transform: 'translateY(0) scale(1)', opacity: 1, offset: 180 / 820 },
      { transform: 'translateY(0) scale(1)', opacity: 1, offset: 560 / 820, easing: 'ease-in' },
      { transform: 'translateY(-8px) scale(1)', opacity: 0, offset: 1 }], { duration: 820, fill: 'forwards' });
    this.slot = { w, anim };
    anim.onfinish = () => { w.remove(); if (this.slot && this.slot.w === w) this.slot = null; };
  }
  sweep(text, color, size, y) {
    const t = el('div', 'dispi sweep', text);
    Object.assign(t.style, { fontSize: size + 'px', color: rgba(color, 0.16), WebkitTextStroke: `2px ${rgba(color, 0.85)}`, textShadow: glow(color, 24), top: y + 'px' });
    this.backText.appendChild(t);
    const w = t.getBoundingClientRect().width / (document.getElementById('stage').getBoundingClientRect().width / W) || text.length * size * 0.6;
    const start = W + 40, m1 = W / 2 - w / 2 + 60, m2 = W / 2 - w / 2 - 60, end = -w - 40;
    const a = t.animate([
      { transform: `translate(${start}px,-50%)`, offset: 0, easing: 'ease-out' },
      { transform: `translate(${m1}px,-50%)`, offset: 260 / 1400 },
      { transform: `translate(${m2}px,-50%)`, offset: 1100 / 1400, easing: 'ease-in' },
      { transform: `translate(${end}px,-50%)`, offset: 1 }], { duration: 1400, fill: 'forwards' });
    a.onfinish = () => t.remove();
  }
  banner(text, color, size, hold) {
    const t = neon(text, 'dispi', color, 40); t.style.fontSize = size + 'px';
    const w = this.place(this.frontText, t, W / 2, H / 2), total = 140 + hold + 240;
    const a = t.animate([
      { transform: 'scale(2.6)', opacity: 0, offset: 0, easing: 'ease-in' },
      { transform: 'scale(1)', opacity: 1, offset: 140 / total },
      { transform: 'scale(1.06)', opacity: 1, offset: (140 + hold) / total },
      { transform: 'scale(1.4)', opacity: 0, offset: 1 }], { duration: total, fill: 'forwards' });
    a.onfinish = () => w.remove();
  }
  gimmickDrop(text, color, size, onLand) {
    const t = neon(text, 'dispi', color, 44); t.style.fontSize = size + 'px'; t.style.webkitTextStroke = '2px #fff';
    const w = this.place(this.frontText, t, W / 2, H / 2), top = -H / 2 - size;
    setTimeout(() => onLand && onLand(), 230);
    const a = t.animate([
      { transform: `translateY(${top}px)`, opacity: 1, offset: 0, easing: 'ease-in' },
      { transform: 'translateY(0)', offset: 230 / 1400, easing: 'ease-out' },
      { transform: 'translateY(-46px)', offset: 340 / 1400, easing: 'ease-in' },
      { transform: 'translateY(0) scale(1)', offset: 440 / 1400, easing: 'ease-out' },
      { transform: 'translateY(-10px)', offset: 500 / 1400, easing: 'ease-in' },
      { transform: 'translateY(0)', offset: 560 / 1400 },
      { transform: 'scale(1.04)', opacity: 1, offset: 1150 / 1400 },
      { transform: 'scale(1.5)', opacity: 0, offset: 1 }], { duration: 1400, fill: 'forwards' });
    a.onfinish = () => w.remove();
  }
  update(dt) {
    const now = performance.now();
    if (this.lastFrame > 0) {
      const real = Math.min(1, (now - this.lastFrame) / 1000);
      this.frameAvg += (real - this.frameAvg) * 0.1;
      if (this.frameAvg > 0.045 && this.cap === MAX_PARTICLES) { this.cap = LOW_PARTICLES; this.bp.length = Math.min(this.bp.length, this.cap); this.fp.length = Math.min(this.fp.length, this.cap); }
    }
    this.lastFrame = now;
    this.updateShake(dt);
    const b = this.begin(this.backCanvas); this.drawRings(b, dt); this.drawParticles(b, this.bp, dt);
    const f = this.begin(this.frontCanvas); this.drawParticles(f, this.fp, dt);
  }
  begin(c) { const g = c.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; return g; }
  drawRings(g, dt) {
    this.rings = this.rings.filter((r) => {
      r.life -= dt; if (r.life <= 0) return false;
      const k = 1 - r.life / r.maxLife, radius = r.maxRadius * (1 - Math.pow(1 - k, 3)), a = 1 - k;
      g.strokeStyle = rgba(r.color, a * 0.35); g.lineWidth = r.width * a * 3 + 2;
      g.beginPath(); g.arc(r.x, r.y, radius, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = rgba(mix(r.color, C.WHITE, 0.5), a); g.lineWidth = r.width * a + 1;
      g.beginPath(); g.arc(r.x, r.y, radius, 0, Math.PI * 2); g.stroke();
      return true;
    });
  }
  drawParticles(g, list, dt) {
    const drag = Math.pow(0.08, dt);
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.life -= dt; if (p.life <= 0) continue;
      list[w++] = p;
      p.vx *= drag; p.vy = p.vy * drag + p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const a = p.life / p.maxLife;
      if (p.spark) {
        g.strokeStyle = rgba(p.color, a); g.lineWidth = p.size * (0.4 + a * 0.6);
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke();
      } else {
        const r = p.size * 3;
        g.fillStyle = rgba(p.color, a * 0.25); g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = rgba(mix(p.color, C.WHITE, 0.5), a); g.beginPath(); g.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2); g.fill();
      }
    }
    list.length = w;
  }
  updateShake(dt) {
    if (!this.shakeTarget) return;
    if (this.shakePower > 0.3) {
      this.shakeTarget.style.translate = `${((Math.random() * 2 - 1) * this.shakePower).toFixed(1)}px ${((Math.random() * 2 - 1) * this.shakePower).toFixed(1)}px`;
      this.shakePower *= Math.pow(0.0008, dt);
    } else if (this.shakePower !== 0) { this.shakePower = 0; this.shakeTarget.style.translate = '0 0'; }
  }
}

/** 画面の共通の土台：背景・周辺減光・背面演出・枠・中身・前面演出・走査線 */
export function baseRoot(bg, fx, frame, ...content) {
  const root = el('div', 'screen');
  root.append(bg.canvas, vignette(), fx.back, frame, ...content, fx.front, scanlines());
  return root;
}
