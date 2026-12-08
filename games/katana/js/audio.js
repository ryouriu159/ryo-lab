// ===== 効果音（WebAudioで合成） =====
let AC = null, NB = null, muted = false, master = null;
export const setMute = m => { muted = m };
export function ac() {
  if (muted) return null;
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = .8; master.connect(AC.destination);
      const n = AC.sampleRate * 2; NB = AC.createBuffer(1, n, AC.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended') AC.resume();
  } catch (e) { AC = null }
  return AC;
}
function tone(f, dur, type = 'sine', vol = .2, slide = 0, delay = 0) {
  const a = ac(); if (!a) return; const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol, freq, type = 'bandpass', q = 1, delay = 0) {
  const a = ac(); if (!a) return; const t = a.currentTime + delay, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = NB; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + .05);
}
let fire = null;
export const SFX = {
  clank(q = 1, h = .6) { const b = 650 + h * 520;[1, 1.51, 2.27, 3.03, 4.1].forEach((m, i) => tone(b * m * (1 + (Math.random() - .5) * .012), .28 + q * .55 - i * .06, 'sine', .13 / (i + 1) * (.5 + q))); noise(.07, .4, 2600, 'highpass'); tone(90, .2, 'sine', .25 * q, -30) },
  dull() { tone(160, .18, 'triangle', .25, -60); noise(.08, .2, 600, 'lowpass') },
  thud() { tone(70, .4, 'sine', .5, -30); noise(.25, .35, 220, 'lowpass') },
  whoosh(v = 1) { noise(.3, .13 * v, 380, 'lowpass', .7) },
  hiss() { noise(2.6, .4, 3400, 'highpass', .5); noise(1.4, .3, 900, 'bandpass', .8); noise(.4, .3, 200, 'lowpass') },
  chime(h = 0) { tone(1568 * (1 + h * .12), .8, 'sine', .11); tone(2352 * (1 + h * .12), .55, 'sine', .055, 0, .02) },
  crack() { noise(.09, .7, 4500, 'highpass'); tone(2600, .14, 'square', .08, -1800) },
  grind(q = 1) { noise(.28, .12 + .08 * q, 1500 + q * 700, 'bandpass', 2.5) },
  tick() { tone(1100, .04, 'square', .035) },
  pick() { tone(660, .08, 'triangle', .08) },
  stone() { tone(300, .12, 'triangle', .12, -80); noise(.06, .2, 1200) },
  gong() { tone(98, 3.2, 'sine', .45); tone(196.5, 2.5, 'sine', .18); tone(293, 1.9, 'sine', .09); tone(523, 1.2, 'sine', .04); noise(.5, .15, 150, 'lowpass') },
  drum(i = 0) { tone(110 - i * 4, .25, 'sine', .3, -40); noise(.1, .15, 300, 'lowpass') },
  shing() { noise(.6, .25, 5200, 'highpass', .7); tone(3100, .7, 'sine', .05); tone(4650, .5, 'sine', .03) },
  fireLoop(level) { // 炉の音
    const a = ac(); if (!a) return;
    if (!fire) { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = NB; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); fire = { g, f } }
    fire.g.gain.setTargetAtTime(level * .16, a.currentTime, .15); fire.f.frequency.setTargetAtTime(300 + level * 900, a.currentTime, .2);
  }
};
