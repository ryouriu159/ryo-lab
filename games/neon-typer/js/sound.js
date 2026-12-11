// 効果音とBGMをプログラムで合成して鳴らす（Java版 SoundManager の移植。レシピは同じ）
// Java版は WAV を一時フォルダに書いて AudioClip で鳴らしていた。ブラウザ版は同じ波形を AudioBuffer にして鳴らす。
import { KeySound } from './model.js';

const RATE = 44100;
const NOTES = 14;
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31];
const DUCK_VOLUME = 0.3;
export const Sfx = Object.fromEntries(['WORD', 'COMBO', 'MISS', 'TICK', 'COUNT', 'GO', 'SLAM', 'SELECT', 'CONFIRM', 'COUNTUP', 'RECORD', 'KYUIN', 'POKO', 'RISER', 'FAIL', 'GAKON', 'FANFARE', 'PREMIUM', 'CUTIN', 'FEVER_END', 'LEVELUP', 'SPARKLE'].map((k) => [k, k]));
export const Bgm = { NONE: 'NONE', MENU: 'MENU', PLAY: 'PLAY', FEVER: 'FEVER' };

// ---- 合成 ----
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) / 4294967296); }; }
const NOISE = rng(42);
const W = { SINE: 0, SQUARE: 1, SAW: 2, TRIANGLE: 3, NOISE: 4, SOFT_NOISE: 5 };
const buffer = (sec) => new Float32Array(Math.floor(sec * RATE));
function osc(w, ph) {
  switch (w) {
    case W.SINE: return Math.sin(2 * Math.PI * ph);
    case W.SQUARE: return ph < 0.5 ? 1 : -1;
    case W.SAW: return 2 * ph - 1;
    case W.TRIANGLE: return 1 - 4 * Math.abs(ph - 0.5);
    default: return NOISE() * 2 - 1;
  }
}
function tone(buf, start, dur, f0, f1, wave, vol, attack) {
  const s0 = Math.floor(start * RATE), n = Math.floor(dur * RATE), at = Math.floor(attack * RATE);
  let ph = 0, lp = 0;
  const ratio = f1 / f0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / n;
    const f = f0 * Math.pow(ratio, t);
    ph += f / RATE; ph -= Math.floor(ph);
    const v = wave === W.SOFT_NOISE ? (lp += ((NOISE() * 2 - 1) - lp) * 0.12) : osc(wave, ph);
    const env = i < at ? i / at : Math.pow(1 - t, 2.2);
    buf[s0 + i] += v * vol * env;
  }
}
function sweepHold(buf, start, rise, hold, f0, f1, wave, vol, vibRate, vibDepth) {
  const s0 = Math.floor(start * RATE), nr = Math.floor(rise * RATE), n = Math.floor((rise + hold) * RATE);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    let f, env;
    if (i < nr) { const t = i / nr; f = f0 * Math.pow(f1 / f0, Math.sqrt(t)); env = Math.min(1, i / (RATE * 0.004)); }
    else { const t = (i - nr) / (n - nr), sec = (i - nr) / RATE; f = f1 * (1 + vibDepth * Math.sin(2 * Math.PI * vibRate * sec)); env = Math.pow(1 - t, 0.9); }
    ph += f / RATE; ph -= Math.floor(ph);
    buf[s0 + i] += osc(wave, ph) * vol * env;
  }
}
function bell(buf, start, dur, f, vol) {
  const ratio = [1, 2.76, 5.40, 8.93], amp = [1, 0.45, 0.22, 0.1];
  for (let k = 0; k < 4; k++) tone(buf, start, dur / (1 + k * 0.8), f * ratio[k], f * ratio[k], W.SINE, vol * amp[k], 0.0008);
}
function fm(buf, start, dur, fc, ratio, index, vol) {
  const s0 = Math.floor(start * RATE), n = Math.floor(dur * RATE);
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / n, sec = i / RATE;
    const mod = index * Math.pow(1 - t, 3) * Math.sin(2 * Math.PI * fc * ratio * sec);
    const env = Math.min(1, i / (RATE * 0.002)) * Math.pow(1 - t, 2.5);
    buf[s0 + i] += Math.sin(2 * Math.PI * fc * sec + mod) * vol * env;
  }
}
function brass(buf, start, dur, f, vol) {
  const s0 = Math.floor(start * RATE), n = Math.floor(dur * RATE);
  let p1 = 0, p2 = 0, lp = 0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / n, sec = i / RATE;
    const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * sec) * Math.min(1, sec * 4);
    p1 += f * vib / RATE; p2 += f * 1.006 * vib / RATE;
    const raw = (2 * (p1 % 1) - 1) + (2 * (p2 % 1) - 1);
    lp += (raw - lp) * 0.35;
    const env = Math.min(1, sec / 0.02) * Math.pow(1 - t, 1.2);
    buf[s0 + i] += lp * 0.5 * vol * env;
  }
}
function pad(buf, start, dur, f, vol) {
  const s0 = Math.floor(start * RATE), n = Math.floor(dur * RATE);
  let p1 = 0, p2 = 0, lp = 0;
  for (let i = 0; i < n && s0 + i < buf.length; i++) {
    const t = i / n;
    p1 += f / RATE; p2 += f * 1.004 / RATE;
    const raw = (2 * (p1 % 1) - 1) + (2 * (p2 % 1) - 1);
    lp += (raw - lp) * 0.06;
    buf[s0 + i] += lp * vol * Math.min(1, t * 6) * Math.min(1, (1 - t) * 6);
  }
}
function echo(buf, delay, gain, taps) {
  const dry = buf.slice(), d = Math.floor(delay * RATE);
  for (let k = 1; k <= taps; k++) { const g = Math.pow(gain, k), off = d * k; for (let i = 0; i + off < buf.length; i++) buf[i + off] += dry[i] * g; }
}
function mix(dst, src, start, gain) { const s0 = Math.floor(start * RATE); for (let i = 0; i < src.length && s0 + i < dst.length; i++) dst[s0 + i] += src[i] * gain; }
const note = (base, i) => base * Math.pow(2, PENTATONIC[i] / 12);

function synthKey(pack, i) {
  switch (pack) {
    case 'NEON': { const f = note(523.25, i) * 2, b = buffer(0.11); tone(b, 0, 0.012, 1, 1, W.NOISE, 0.35, 0); tone(b, 0, 0.09, f, f * 0.985, W.SINE, 0.5, 0.001); tone(b, 0, 0.04, f / 2, f / 2, W.SQUARE, 0.07, 0.001); return b; }
    case 'CHIME': { const f = note(523.25, i), b = buffer(0.45); bell(b, 0, 0.45, f * 2, 0.24); tone(b, 0, 0.006, 1, 1, W.NOISE, 0.12, 0); return b; }
    case 'BIT8': { const f = note(523.25, i), b = buffer(0.1); tone(b, 0, 0.012, f * 2, f * 2, W.SQUARE, 0.26, 0); tone(b, 0.012, 0.08, f, f, W.SQUARE, 0.32, 0); return b; }
    case 'CRYSTAL': { const f = note(523.25, i) * 2, b = buffer(0.35); fm(b, 0, 0.35, f, 3.5, 2.5, 0.35); tone(b, 0, 0.25, f * 2, f * 2, W.SINE, 0.08, 0.002); return b; }
    default: { // PACHI
      const f = note(523.25, i) * 3, b = buffer(0.09); tone(b, 0, 0.006, 1, 1, W.NOISE, 0.5, 0);
      const ratio = [1, 2.41, 3.98], amp = [0.42, 0.22, 0.11];
      for (let k = 0; k < 3; k++) tone(b, 0, 0.07 / (k + 1), f * ratio[k], f * ratio[k], W.SINE, amp[k], 0.0005);
      return b;
    }
  }
}
function kyuin(vol) {
  const b = buffer(1.05), rise = 0.06, hold = 0.42;
  sweepHold(b, 0, rise, hold, 1400, 2900, W.SQUARE, 0.28 * vol, 10, 0.012);
  sweepHold(b, 0, rise, hold, 1410, 2920, W.SAW, 0.22 * vol, 10.5, 0.012);
  sweepHold(b, 0, rise, hold, 700, 1450, W.SINE, 0.3 * vol, 10, 0.012);
  tone(b, rise, 0.25, 5800, 5800, W.SINE, 0.06 * vol, 0.002);
  tone(b, 0, 0.025, 1, 1, W.NOISE, 0.25 * vol, 0);
  echo(b, 0.12, 0.45, 3);
  return b;
}
function synth(s) {
  switch (s) {
    case 'WORD': { const b = buffer(0.5), n = [1046.5, 1318.5, 1568, 2093]; n.forEach((f, i) => { tone(b, i * 0.04, 0.22, f, f, W.SQUARE, 0.08, 0.002); tone(b, i * 0.04, 0.26, f, f, W.SINE, 0.24, 0.002); }); tone(b, 0.16, 0.25, 4186, 4186, W.SINE, 0.06, 0.002); return b; }
    case 'COMBO': { const b = buffer(1.0); tone(b, 0, 0.4, 250, 1600, W.SAW, 0.14, 0.01); tone(b, 0, 0.45, 1, 1, W.SOFT_NOISE, 0.35, 0.25); for (const f of [1046.5, 1318.5, 1568, 2093]) { tone(b, 0.35, 0.6, f, f, W.SQUARE, 0.05, 0.003); tone(b, 0.35, 0.65, f, f, W.SINE, 0.14, 0.003); } return b; }
    case 'MISS': { const b = buffer(0.14); tone(b, 0, 0.12, 190, 110, W.SQUARE, 0.16, 0.002); tone(b, 0, 0.12, 201, 116, W.SAW, 0.13, 0.002); tone(b, 0, 0.03, 1, 1, W.NOISE, 0.15, 0); return b; }
    case 'TICK': { const b = buffer(0.08); tone(b, 0, 0.06, 1000, 1000, W.SINE, 0.5, 0.001); tone(b, 0, 0.03, 2000, 2000, W.SQUARE, 0.06, 0.001); return b; }
    case 'COUNT': { const b = buffer(0.22); tone(b, 0, 0.2, 660, 660, W.SQUARE, 0.15, 0.003); tone(b, 0, 0.2, 660, 660, W.SINE, 0.3, 0.003); return b; }
    case 'GO': { const b = buffer(0.55); tone(b, 0, 0.5, 1320, 1320, W.SQUARE, 0.14, 0.003); tone(b, 0, 0.5, 660, 660, W.SAW, 0.16, 0.003); tone(b, 0, 0.3, 1, 1, W.SOFT_NOISE, 0.3, 0.01); return b; }
    case 'SLAM': { const b = buffer(0.9); tone(b, 0, 0.85, 140, 32, W.SINE, 1.0, 0.002); tone(b, 0, 0.3, 1, 1, W.SOFT_NOISE, 0.6, 0); tone(b, 0, 0.12, 90, 40, W.SQUARE, 0.25, 0.001); return b; }
    case 'SELECT': { const b = buffer(0.06); tone(b, 0, 0.05, 900, 1300, W.TRIANGLE, 0.35, 0.001); return b; }
    case 'CONFIRM': { const b = buffer(0.25); tone(b, 0, 0.08, 660, 660, W.SQUARE, 0.15, 0.002); tone(b, 0.07, 0.16, 990, 990, W.SQUARE, 0.15, 0.002); tone(b, 0.07, 0.16, 1980, 1980, W.SINE, 0.1, 0.002); return b; }
    case 'COUNTUP': { const b = buffer(0.03); tone(b, 0, 0.025, 1800, 1800, W.SINE, 0.25, 0.0005); return b; }
    case 'RECORD': { const b = buffer(1.3), a = [1046.5, 1318.5, 1568, 2093]; a.forEach((f, i) => { tone(b, i * 0.08, 0.2, f, f, W.SQUARE, 0.1, 0.002); tone(b, i * 0.08, 0.2, f, f, W.SINE, 0.22, 0.002); }); for (const f of a) { tone(b, 0.32, 0.9, f, f, W.SQUARE, 0.05, 0.003); tone(b, 0.32, 0.95, f, f, W.SINE, 0.13, 0.003); } return b; }
    case 'KYUIN': return kyuin(1.55);
    case 'POKO': { const b = buffer(0.16); tone(b, 0, 0.05, 480, 1150, W.SINE, 0.6, 0.001); tone(b, 0, 0.04, 480, 1150, W.TRIANGLE, 0.2, 0.001); tone(b, 0.04, 0.11, 2349, 2349, W.SINE, 0.22, 0.001); return b; }
    case 'RISER': {
      const dur = 1.4, b = buffer(dur), r = rng(5); let ph = 0, ph2 = 0, lp = 0;
      for (let i = 0; i < b.length; i++) {
        const t = i / b.length, f = 180 * Math.pow(1800 / 180, t * t);
        ph += f / RATE; ph2 += f * 1.008 / RATE;
        const trem = 0.6 + 0.4 * Math.sin(2 * Math.PI * (6 * t + 9 * t * t) * dur);
        const saw = (2 * (ph % 1) - 1) * 0.5 + (2 * (ph2 % 1) - 1) * 0.5;
        lp += ((r() * 2 - 1) - lp) * (0.05 + 0.4 * t);
        b[i] = (saw * 0.36 * trem + lp * 0.5) * Math.pow(t, 1.6);
      }
      return b;
    }
    case 'FAIL': { const b = buffer(0.3); tone(b, 0, 0.28, 900, 300, W.SINE, 0.22, 0.004); tone(b, 0, 0.12, 1, 1, W.SOFT_NOISE, 0.1, 0.01); return b; }
    case 'GAKON': {
      const b = buffer(1.0); tone(b, 0, 0.02, 1, 1, W.NOISE, 0.7, 0);
      [1, 2.32, 3.87, 5.13].forEach((r, k) => tone(b, 0, 0.3 / (1 + k * 0.6), 360 * r, 350 * r, W.SINE, 0.32 / (k + 1), 0.001));
      tone(b, 0.11, 0.35, 170, 60, W.SINE, 0.9, 0.001); tone(b, 0.11, 0.06, 1, 1, W.NOISE, 0.4, 0); tone(b, 0.11, 0.85, 62, 38, W.SINE, 0.7, 0.01); return b;
    }
    case 'FANFARE': {
      const b = buffer(1.5); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => brass(b, i * 0.085, 0.14, f, 0.16));
      for (const f of [523.25, 659.25, 783.99, 1046.5, 1318.5]) brass(b, 0.34, 1.1, f, 0.11);
      tone(b, 0.34, 0.6, 1, 1, W.SOFT_NOISE, 0.25, 0.005); tone(b, 0.34, 0.5, 130, 45, W.SINE, 0.6, 0.002); echo(b, 0.16, 0.25, 2); return b;
    }
    case 'PREMIUM': {
      const b = buffer(2.6); mix(b, kyuin(0.9), 0, 1);
      for (const f of [261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1568, 2093]) brass(b, 0.12, 2.2, f, 0.075);
      tone(b, 0, 1.2, 1, 1, W.SOFT_NOISE, 0.4, 0.002); tone(b, 0, 1.4, 90, 30, W.SINE, 1.0, 0.002); echo(b, 0.21, 0.3, 3); return b;
    }
    case 'CUTIN': { const b = buffer(0.7); tone(b, 0, 0.18, 1, 1, W.SOFT_NOISE, 0.4, 0.12); bell(b, 0.12, 0.55, 3136, 0.25); tone(b, 0.12, 0.4, 6272, 6000, W.SINE, 0.06, 0.001); echo(b, 0.09, 0.3, 2); return b; }
    case 'FEVER_END': { const b = buffer(0.7); [1568, 1318.5, 1046.5, 783.99].forEach((f, i) => { tone(b, i * 0.1, 0.25, f, f, W.SINE, 0.22, 0.003); tone(b, i * 0.1, 0.2, f, f, W.SQUARE, 0.05, 0.003); }); return b; }
    case 'LEVELUP': { const b = buffer(1.1); [1046.5, 1318.5, 1568, 2093, 2637].forEach((f, i) => bell(b, i * 0.07, 0.6, f, 0.22)); for (const f of [1046.5, 1568, 2093]) brass(b, 0.36, 0.7, f, 0.08); return b; }
    case 'SPARKLE': { const b = buffer(0.08); tone(b, 0, 0.07, 5274, 5274, W.SINE, 0.16, 0.001); tone(b, 0.015, 0.06, 7040, 7040, W.SINE, 0.09, 0.001); return b; }
  }
  return buffer(0.01);
}
const CHORDS4 = [[220.00, 261.63, 329.63], [174.61, 220.00, 261.63], [261.63, 329.63, 392.00], [196.00, 246.94, 293.66]];
function synthFeverLoop() {
  const beat = 60 / 140, b = buffer(beat * 8);
  const chords = [[261.63, 329.63, 392.00], [261.63, 329.63, 392.00], [349.23, 440.00, 523.25], [392.00, 493.88, 587.33]];
  for (let bt = 0; bt < 8; bt++) {
    const t0 = bt * beat;
    tone(b, t0, 0.22, 150, 42, W.SINE, 0.75, 0.001);
    if (bt % 2 === 1) tone(b, t0, 0.1, 1, 1, W.NOISE, 0.22, 0.001);
    tone(b, t0 + beat / 2, 0.035, 1, 1, W.NOISE, 0.08, 0);
    const ch = chords[Math.floor(bt / 2)], root = ch[0] / 2;
    tone(b, t0, beat * 0.45, root, root, W.SQUARE, 0.1, 0.004);
    tone(b, t0 + beat / 2, beat * 0.45, root * 2, root * 2, W.SQUARE, 0.07, 0.004);
    for (let k = 0; k < 4; k++) { const n = ch[k % 3] * (k === 3 ? 4 : 2); tone(b, t0 + k * beat / 4, beat / 4 * 0.9, n, n, W.SQUARE, 0.035, 0.002); tone(b, t0 + k * beat / 4, beat / 4 * 0.9, n, n, W.SINE, 0.07, 0.002); }
  }
  return b;
}
function synthMenuLoop() {
  const beat = 60 / 100, b = buffer(beat * 16);
  for (let bar = 0; bar < 4; bar++) {
    const t0 = bar * beat * 4, ch = CHORDS4[bar];
    for (const n of ch) pad(b, t0, beat * 4, n, 0.05);
    tone(b, t0, beat * 3.8, ch[0] / 2, ch[0] / 2, W.TRIANGLE, 0.16, 0.05);
    for (let k = 0; k < 8; k++) { const n = ch[k % 3] * (k >= 4 ? 4 : 2); tone(b, t0 + k * beat / 2, beat * 0.45, n, n, W.SINE, 0.07, 0.004); }
    for (let q = 0; q < 4; q++) { const tq = t0 + q * beat; if (q % 2 === 0) tone(b, tq, 0.18, 120, 45, W.SINE, 0.35, 0.002); tone(b, tq + beat / 2, 0.03, 1, 1, W.NOISE, 0.03, 0); }
  }
  return b;
}
function synthPlayLoop() {
  const beat = 60 / 128, b = buffer(beat * 16);
  for (let bt = 0; bt < 16; bt++) {
    const t0 = bt * beat, ch = CHORDS4[Math.floor(bt / 4)];
    tone(b, t0, 0.2, 140, 42, W.SINE, 0.6, 0.001);
    if (bt % 2 === 1) tone(b, t0, 0.09, 1, 1, W.NOISE, 0.12, 0.001);
    tone(b, t0 + beat / 2, 0.03, 1, 1, W.NOISE, 0.05, 0);
    for (let k = 0; k < 4; k++) { const n = ch[0] / 2 * (k === 2 ? 2 : 1); tone(b, t0 + k * beat / 4, beat / 4 * 0.8, n, n, W.SQUARE, 0.06, 0.003); }
    if (bt % 2 === 0) { const n = ch[(bt / 2) % 3] * 4; tone(b, t0, beat * 0.9, n, n, W.SINE, 0.05, 0.01); }
  }
  return b;
}
// Java版は 16bit WAV に書き出すときにソフトクリップ（tanh）と末尾フェードをかけていた。同じ処理をする
function finish(samples) {
  const n = samples.length, fade = Math.min(n, Math.floor(RATE / 200)), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = Math.tanh(samples[i] * 1.2); if (i > n - fade) v *= (n - i) / fade; out[i] = v * 0.9; }
  return out;
}
export const noteIndex = (step) => { const period = (NOTES - 1) * 2; const k = ((step % period) + period) % period; return k < NOTES ? k : period - k; };

export class SoundManager {
  constructor() {
    this.ctx = null; this.available = true; this.clips = {}; this.keyPacks = {}; this.bgms = {};
    this.currentBgm = Bgm.NONE; this.bgmNode = null; this.bgmGain = 0.6; this.sfxGain = 0.8; this.duckUntil = 0;
    this.playing = new Map(); // 鳴っている効果音（stop用）
  }
  /** 最初のキー入力で呼ぶ（ブラウザは操作があるまで音を出せない） */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      const want = this.currentBgm; this.currentBgm = Bgm.NONE; if (want !== Bgm.NONE) this.playBgm(want);
    } catch { this.available = false; }
  }
  buf(samples) { const f = finish(samples); const b = this.ctx.createBuffer(1, f.length, RATE); b.copyToChannel(f, 0); return b; }
  clip(s) { return this.clips[s] ||= this.buf(synth(s)); }
  keyPack(p) { return this.keyPacks[p] ||= Array.from({ length: NOTES }, (_, i) => this.buf(synthKey(p, i))); }
  bgmBuf(b) { return this.bgms[b] ||= this.buf(b === Bgm.FEVER ? synthFeverLoop() : b === Bgm.MENU ? synthMenuLoop() : synthPlayLoop()); }
  now() { return performance.now(); }
  ducked(v) { return this.now() < this.duckUntil ? v * DUCK_VOLUME : v; }
  duck(sec) { this.duckUntil = Math.max(this.duckUntil, this.now() + sec * 1000); }
  start(buffer, vol, loop = false) {
    const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = loop;
    const g = this.ctx.createGain(); g.gain.value = vol; src.connect(g).connect(this.master); src.start();
    return src;
  }
  play(sfx, volume = 0.8) {
    if (!this.ready() || this.sfxGain <= 0) return;
    const loud = sfx === Sfx.KYUIN || sfx === Sfx.PREMIUM;
    const src = this.start(this.clip(sfx), loud ? this.sfxGain : this.ducked(volume) * this.sfxGain);
    if (loud) this.duck(sfx === Sfx.PREMIUM ? 1.6 : 0.8);
    const set = this.playing.get(sfx) || new Set(); set.add(src); this.playing.set(sfx, set); src.onended = () => set.delete(src);
  }
  stop(sfx) { const set = this.playing.get(sfx); if (set) for (const s of set) { try { s.stop(); } catch { /* */ } } }
  stopAll() {
    if (!this.ctx) return;
    for (const set of this.playing.values()) for (const s of set) { try { s.stop(); } catch { /* */ } }
    if (this.bgmNode) { try { this.bgmNode.stop(); } catch { /* */ } this.bgmNode = null; }
    this.currentBgm = Bgm.NONE;
  }
  setVolumes(bgm, sfx) {
    this.bgmGain = Math.max(0, Math.min(10, bgm)) / 10; this.sfxGain = Math.max(0, Math.min(10, sfx)) / 10;
    const b = this.currentBgm; this.currentBgm = Bgm.NONE;
    if (this.bgmNode) { try { this.bgmNode.stop(); } catch { /* */ } this.bgmNode = null; }
    this.playBgm(b);
  }
  playBgm(b) {
    if (b === this.currentBgm) return;
    if (this.bgmNode) { try { this.bgmNode.stop(); } catch { /* */ } this.bgmNode = null; }
    this.currentBgm = b;
    if (!this.ready() || b === Bgm.NONE || this.bgmGain <= 0) return;
    const base = { MENU: 0.5, PLAY: 0.45, FEVER: 0.6 }[b] || 0;
    this.bgmNode = this.start(this.bgmBuf(b), base * this.bgmGain, true);
  }
  playKey(pack, step, comboLevel) {
    if (!this.ready() || this.sfxGain <= 0) return;
    this.start(this.keyPack(pack.id || pack)[noteIndex(step)], this.ducked(0.6) * this.sfxGain);
    if (comboLevel >= 3) this.start(this.clip(Sfx.SPARKLE), this.ducked(0.25 + 0.05 * comboLevel) * this.sfxGain);
  }
  startFeverLoop() { this.playBgm(Bgm.FEVER); }
  stopFeverLoop() { if (this.currentBgm === Bgm.FEVER) this.playBgm(Bgm.PLAY); }
  playVoice() { return false; }
  ready() { return this.available && this.ctx && this.ctx.state !== 'closed'; }
  /** 重い合成（BGM・打鍵音）を先に作っておく。少しずつ進めて画面を止めない */
  warm(packs = [KeySound.NEON]) {
    if (!this.ready()) return;
    const jobs = [() => this.bgmBuf(Bgm.MENU), () => this.bgmBuf(Bgm.PLAY), () => this.bgmBuf(Bgm.FEVER), ...packs.map((p) => () => this.keyPack(p.id)), ...Object.keys(Sfx).map((s) => () => this.clip(s))];
    const step = () => { const j = jobs.shift(); if (!j) return; j(); setTimeout(step, 0); };
    step();
  }
}
