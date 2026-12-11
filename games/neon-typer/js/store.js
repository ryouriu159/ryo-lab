// セーブデータ（Java版は %APPDATA% の .properties。ブラウザ版は localStorage に同じ項目で保存する）
import { GameMode, Rule, Difficulty, ACHIEVEMENTS, KEY_SLOTS, KeySound, keySoundUnlockedExactlyAt } from './model.js';

function load(name) { try { return JSON.parse(localStorage.getItem('neontyper.' + name) || '{}') || {}; } catch { return {}; } }
function store(name, obj) { try { localStorage.setItem('neontyper.' + name, JSON.stringify(obj)); } catch { /* 保存できなくてもゲームは止めない */ } }
const int = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const num = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };

export class Settings {
  static VOLUME_MAX = 10;
  constructor() {
    const p = load('settings'); const c = (v) => Math.max(0, Math.min(10, v));
    this.bgmVolume = c(int(p.bgmVolume, 6)); this.sfxVolume = c(int(p.sfxVolume, 8));
    this.reduceFlashes = p.reduceFlashes === true || matchMedia('(prefers-reduced-motion: reduce)').matches && p.reduceFlashes === undefined;
    this.fullscreen = false;
    this.lang = p.lang === 'EN' || p.lang === 'JA' ? p.lang : (navigator.language || 'ja').startsWith('ja') ? 'JA' : 'EN';
    this.tutorialSeen = p.tutorialSeen === true;
  }
  set(k, v) { if (k === 'bgmVolume' || k === 'sfxVolume') v = Math.max(0, Math.min(10, v)); this[k] = v; this.save(); }
  save() { store('settings', { bgmVolume: this.bgmVolume, sfxVolume: this.sfxVolume, reduceFlashes: this.reduceFlashes, lang: this.lang, tutorialSeen: this.tutorialSeen }); }
}

export class PlayerProfile {
  static XP_PER_JACKPOT = 50;
  constructor() { this.p = load('profile'); }
  get xp() { return Math.max(0, int(this.p.xp, 0)); }
  get level() { return PlayerProfile.levelOf(this.xp); }
  static xpForLevel(l) { return 150 * l * (l - 1); }
  static levelOf(xp) { let l = 1; while (PlayerProfile.xpForLevel(l + 1) <= xp) l++; return l; }
  levelProgress() { const xp = this.xp, lv = PlayerProfile.levelOf(xp), a = PlayerProfile.xpForLevel(lv), b = PlayerProfile.xpForLevel(lv + 1); return (xp - a) / (b - a); }
  xpToNext() { const xp = this.xp; return PlayerProfile.xpForLevel(PlayerProfile.levelOf(xp) + 1) - xp; }
  addResult(r) {
    const gained = r.correctKeys + r.jackpots * PlayerProfile.XP_PER_JACKPOT;
    const before = this.level; this.p.xp = this.xp + gained; const after = this.level;
    let unlocked = null;
    for (let lv = before + 1; lv <= after; lv++) { const k = keySoundUnlockedExactlyAt(lv); if (k) unlocked = k; }
    store('profile', this.p);
    return { xpGained: gained, levelBefore: before, levelAfter: after, unlocked, leveledUp: after > before };
  }
  get keySound() { const k = KeySound[this.p.keySound] || KeySound.NEON; return k.unlockedAt(this.level) ? k : KeySound.NEON; }
  set keySound(k) { this.p.keySound = k.id; store('profile', this.p); }
}

export class PlayStats {
  static HISTORY_MAX = 50; static MIN_SAMPLES = 15;
  constructor() {
    const p = load('stats');
    this.plays = int(p.plays, 0); this.totalKeys = num(p.totalKeys, 0); this.bestWpm = num(p.bestWpm, 0);
    this.ok = Array.from({ length: KEY_SLOTS }, (_, c) => num(p.ok?.[c], 0));
    this.miss = Array.from({ length: KEY_SLOTS }, (_, c) => num(p.miss?.[c], 0));
    this.unlocked = new Set((p.ach || []).filter((id) => ACHIEVEMENTS.some((a) => a.id === id)));
    this.history = (p.history || []).map((e) => ({ ...e, mode: GameMode[e.mode], rule: Rule[e.rule], difficulty: Difficulty[e.difficulty] })).filter((e) => e.mode && e.rule && e.difficulty);
  }
  record(r, level) {
    this.plays++; this.totalKeys += r.correctKeys; this.bestWpm = Math.max(this.bestWpm, r.wpm);
    for (let c = 0; c < KEY_SLOTS; c++) { this.ok[c] += r.keyOk[c] || 0; this.miss[c] += r.keyMiss[c] || 0; }
    this.history.push({ epochSeconds: Math.floor(Date.now() / 1000), mode: r.mode, rule: r.rule, difficulty: r.difficulty, score: r.score, wpm: r.wpm, accuracy: r.accuracy, rank: r.rank });
    while (this.history.length > PlayStats.HISTORY_MAX) this.history.shift();
    const fresh = []; const ctx = { r, plays: this.plays, totalKeys: this.totalKeys, level };
    for (const a of ACHIEVEMENTS) if (!this.unlocked.has(a.id) && a.test(ctx)) { this.unlocked.add(a.id); fresh.push(a); }
    this.save(); return fresh;
  }
  code(c) { return typeof c === 'number' ? c : c.charCodeAt(0); }
  missRate(c) { c = this.code(c); if (c >= KEY_SLOTS) return 0; return (this.miss[c] + 0.5) / (this.ok[c] + this.miss[c] + 5); }
  samples(c) { c = this.code(c); return c < KEY_SLOTS ? this.ok[c] + this.miss[c] : 0; }
  weakKeys(n) {
    const keys = [];
    for (let c = 97; c <= 122; c++) if (this.samples(c) >= PlayStats.MIN_SAMPLES) keys.push(String.fromCharCode(c));
    if (this.samples('-') >= PlayStats.MIN_SAMPLES) keys.push('-');
    keys.sort((a, b) => this.missRate(b) - this.missRate(a));
    const avg = keys.length ? keys.reduce((s, k) => s + this.missRate(k), 0) / keys.length : 0;
    const weak = [];
    for (const k of keys) { if (weak.length >= n) break; if (this.missRate(k) > avg * 1.1) weak.push(k); }
    return weak;
  }
  weakness(c) {
    if (this.samples(c) < PlayStats.MIN_SAMPLES) return 1;
    let avg = 0, n = 0;
    for (let k = 97; k <= 122; k++) if (this.samples(k) >= PlayStats.MIN_SAMPLES) { avg += this.missRate(k); n++; }
    if (n === 0 || avg === 0) return 1;
    avg /= n; return Math.max(0.3, Math.min(4, this.missRate(c) / avg));
  }
  isUnlocked(a) { return this.unlocked.has(a.id); }
  get unlockedCount() { return this.unlocked.size; }
  save() {
    const sparse = (arr) => Object.fromEntries(arr.map((v, i) => [i, v]).filter(([, v]) => v > 0));
    store('stats', { plays: this.plays, totalKeys: this.totalKeys, bestWpm: this.bestWpm, ok: sparse(this.ok), miss: sparse(this.miss), ach: [...this.unlocked],
      history: this.history.map((e) => ({ ...e, mode: e.mode.id, rule: e.rule.id, difficulty: e.difficulty.id })) });
  }
}

export class HighScoreStore {
  constructor() { this.p = load('highscore'); }
  key(mode, diff, rule) { const b = mode.id + '.' + diff.id; return rule === Rule.SPRINT ? b : b + '.' + rule.id; }
  getBest(mode, diff, rule = Rule.SPRINT) { return int(this.p[this.key(mode, diff, rule)], 0); }
  submit(r) {
    const best = this.getBest(r.mode, r.difficulty, r.rule);
    if (r.score <= best || r.score <= 0) return false;
    const k = this.key(r.mode, r.difficulty, r.rule);
    this.p[k] = r.score; if (r.trace?.length) this.p[k + '.trace'] = r.trace.join(',');
    store('highscore', this.p); return true;
  }
  getTrace(mode, diff, rule = Rule.SPRINT) {
    const s = this.p[this.key(mode, diff, rule) + '.trace'];
    if (!s) return [];
    const a = String(s).split(',').map((x) => parseInt(x, 10));
    return a.some((x) => !Number.isFinite(x)) ? [] : a;
  }
}
