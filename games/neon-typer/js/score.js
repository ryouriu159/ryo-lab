// スコア・コンボ・判定（ScoreManager）と単語の出題（WordProvider）の移植
import { Tier, Rule, GameMode, KEY_SLOTS } from './model.js';
import { RomajiJudge, EnglishJudge, Result } from './judge.js';

export const COMBO_MILESTONES = [10, 25, 50, 100];
const POINT_PER_KEY = 10;
export const Judgement = {
  PERFECT: { id: 'PERFECT', label: 'PERFECT!', bonusPerKey: 30 },
  GREAT: { id: 'GREAT', label: 'GREAT!', bonusPerKey: 20 },
  GOOD: { id: 'GOOD', label: 'GOOD', bonusPerKey: 10 },
  CLEAR: { id: 'CLEAR', label: 'CLEAR', bonusPerKey: 5 },
};

export class ScoreManager {
  constructor(difficulty) {
    this.difficulty = difficulty;
    this.score = 0; this.combo = 0; this.maxCombo = 0; this.correctKeys = 0; this.missKeys = 0; this.wordsCompleted = 0;
    this.missInWord = 0; this.feverMultiplier = 1; this.lastBase = 0; this.lastMultiplier = 1; this.lastPerfectGap = -1;
  }
  onCorrect() {
    this.combo++; this.correctKeys++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.score += Math.round(POINT_PER_KEY * this.totalMultiplier() * this.difficulty.scoreFactor);
    return COMBO_MILESTONES.includes(this.combo) ? this.combo : 0;
  }
  onMiss() {
    this.combo = 0; this.missKeys++; this.missInWord++;
    if (this.difficulty.missPenalty) this.score = Math.max(0, this.score - 30);
  }
  onWordComplete(keyCount, seconds) {
    const kps = keyCount <= 1 ? 99 : (keyCount - 1) / Math.max(seconds, 0.05);
    let j;
    if (this.missInWord === 0 && kps >= this.difficulty.perfectSpeed) j = Judgement.PERFECT;
    else if (this.missInWord === 0) j = Judgement.GREAT;
    else if (this.missInWord <= 2) j = Judgement.GOOD;
    else j = Judgement.CLEAR;
    const f = this.difficulty.scoreFactor;
    this.lastBase = Math.round(keyCount * (POINT_PER_KEY + j.bonusPerKey) * f);
    this.lastMultiplier = this.totalMultiplier();
    this.score += Math.round(keyCount * j.bonusPerKey * this.totalMultiplier() * f);
    this.lastPerfectGap = -1;
    if (j === Judgement.GREAT && keyCount > 1) {
      const needed = (keyCount - 1) / this.difficulty.perfectSpeed;
      this.lastPerfectGap = Math.max(0.01, seconds - needed);
    }
    this.wordsCompleted++; this.missInWord = 0;
    return j;
  }
  onJackpot(tier, keyCount) {
    const perKey = tier === Tier.RAINBOW ? 150 : 50;
    const bonus = Math.round(Math.max(1, keyCount) * perKey * this.multiplier() * this.difficulty.scoreFactor);
    this.score += bonus; return bonus;
  }
  setFeverMultiplier(m) { this.feverMultiplier = Math.max(1, m); }
  totalMultiplier() { return this.multiplier() * this.feverMultiplier; }
  multiplier() { const c = this.combo; return c >= 50 ? 5 : c >= 25 ? 3 : c >= 10 ? 2 : 1; }
  comboLevel() { return COMBO_MILESTONES.filter((m) => this.combo >= m).length; }
  wpm(sec) { return sec <= 0 ? 0 : (this.correctKeys / 5) / (sec / 60); }
  accuracy() { const t = this.correctKeys + this.missKeys; return t === 0 ? 0 : (this.correctKeys * 100) / t; }
  toResult(mode, rule = Rule.SPRINT, elapsedSeconds = 60, jackpots = 0, superBonuses = 0, maxChain = 0, trace = [], keyOk = new Array(KEY_SLOTS).fill(0), keyMiss = new Array(KEY_SLOTS).fill(0)) {
    const wpm = this.wpm(elapsedSeconds), acc = this.accuracy();
    return { mode, rule, difficulty: this.difficulty, score: this.score, wpm, accuracy: acc, maxCombo: this.maxCombo, correctKeys: this.correctKeys, missKeys: this.missKeys, wordsCompleted: this.wordsCompleted, rank: this.difficulty.rankOf(wpm, acc), jackpots, superBonuses, maxChain, elapsedSeconds, trace, keyOk, keyMiss };
  }
}

export const makeJudge = (mode, word) => (mode === GameMode.JAPANESE ? new RomajiJudge(word) : new EnglishJudge(word));

export function parseWords(text, mode) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/﻿/g, '').trim();
    if (!line || line.startsWith('#')) continue;
    let w;
    if (mode === GameMode.JAPANESE) {
      const parts = line.split('|');
      const display = parts[0].trim(), reading = parts.length > 1 ? parts[1].trim() : display;
      if (!display || !reading) continue;
      w = { display, reading };
    } else { const s = line.toLowerCase(); w = { display: s, reading: s }; }
    if (isTypable(w, mode)) out.push(w);
  }
  return out;
}
export function isTypable(w, mode) {
  const j = makeJudge(mode, w); const guide = j.remaining();
  if (!guide) return false;
  for (const c of guide) { const k = c.charCodeAt(0); if (k <= 32 || k >= 127) return false; if (j.input(c) === Result.MISS) return false; }
  return j.isComplete();
}
const WEIGHTED_SAMPLES = 24;
export class WordProvider {
  constructor(all, mode, difficulty, random = Math.random) {
    this.random = random;
    const f = all.filter((w) => difficulty.accepts(mode, w));
    this.words = f.length ? f : [...all];
    this.last = null;
  }
  ri(n) { return Math.floor(this.random() * n); }
  next(weight) {
    if (weight) return this.nextWeighted(weight);
    let w;
    do { w = this.words[this.ri(this.words.length)]; } while (this.words.length > 1 && w === this.last);
    this.last = w; return w;
  }
  nextWeighted(weight) {
    const cand = [], ws = []; let sum = 0;
    for (let i = 0; i < WEIGHTED_SAMPLES; i++) {
      const c = this.words[this.ri(this.words.length)]; cand.push(c);
      const v = c === this.last && this.words.length > 1 ? 0 : Math.max(0, weight(c)); ws.push(v); sum += v;
    }
    if (sum <= 0) return this.next();
    let r = this.random() * sum;
    for (let i = 0; i < WEIGHTED_SAMPLES; i++) { r -= ws[i]; if (r <= 0) { this.last = cand[i]; return cand[i]; } }
    this.last = cand[WEIGHTED_SAMPLES - 1]; return this.last;
  }
}
