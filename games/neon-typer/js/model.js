// 列挙型・抽選・FEVER・実績（Java版 core パッケージの移植）
export const GameMode = {
  JAPANESE: { id: 'JAPANESE', label: '日本語（ローマ字）', file: 'words/japanese.txt' },
  ENGLISH: { id: 'ENGLISH', label: 'ENGLISH', file: 'words/english.txt' },
};
export const Rule = {
  SPRINT: { id: 'SPRINT', start: 60, perWord: 0, perBonus: 0, endless: false },
  ENDLESS: { id: 'ENDLESS', start: 30, perWord: 1.4, perBonus: 3.0, endless: true },
  WEAK_KEYS: { id: 'WEAK_KEYS', start: 60, perWord: 0, perBonus: 0, endless: false },
};
export const RULES = [Rule.SPRINT, Rule.ENDLESS, Rule.WEAK_KEYS];

const TIER_DEF = [['WHITE', '', 0], ['BLUE', 'CHANCE', 1], ['GREEN', 'CHANCE+', 2], ['RED', 'BIG CHANCE', 3], ['GOLD', 'BONUS LOCKED', 4], ['RAINBOW', 'SUPER BONUS', 5]];
export const TIERS = TIER_DEF.map(([id, caption, rank], ordinal) => ({ id, caption, rank, ordinal }));
export const Tier = Object.fromEntries(TIERS.map((t) => [t.id, t]));
export const tierUp = (t) => (t === Tier.RAINBOW ? t : TIERS[t.ordinal + 1]);
export const atLeast = (t, o) => t.rank >= o.rank;
export const guaranteed = (t) => atLeast(t, Tier.GOLD);

const DIFF = [
  ['EASY', '短い単語でウォームアップ', 'Short words to warm up', 1, 5, 1, 5, 1.0, 3.0, false, [40, 28, 16]],
  ['NORMAL', '標準的な長さの単語', 'Standard-length words', 5, 9, 5, 8, 1.5, 3.5, false, [55, 40, 25]],
  ['HARD', '長文に挑め。ミスで減点', 'Long words. Misses cost points', 9, 99, 8, 99, 2.0, 4.0, true, [70, 52, 35]],
];
const RANKS = ['S', 'A', 'B'], RANK_ACC = [95, 90, 80];
export const DIFFICULTIES = DIFF.map(([id, desc, descEn, jpMin, jpMax, enMin, enMax, scoreFactor, perfectSpeed, missPenalty, rankWpm], ordinal) => ({
  id, label: id, desc, descEn, jpMin, jpMax, enMin, enMax, scoreFactor, perfectSpeed, missPenalty, rankWpm, ordinal,
  accepts(mode, word) { const n = [...word.reading].length; return mode === GameMode.JAPANESE ? n >= jpMin && n <= jpMax : n >= enMin && n <= enMax; },
  rankOf(wpm, acc) { if (wpm >= rankWpm[0] && acc >= 95) return 'S'; if (wpm >= rankWpm[1] && acc >= 90) return 'A'; if (wpm >= rankWpm[2] && acc >= 80) return 'B'; return 'C'; },
  nextRankGap(wpm, acc) {
    const now = this.rankOf(wpm, acc); const idx = { S: -1, A: 0, B: 1 }[now] ?? 2;
    if (idx < 0) return null;
    return { nextRank: RANKS[idx], wpmShort: Math.max(0, rankWpm[idx] - wpm), accuracyShort: Math.max(0, RANK_ACC[idx] - acc) };
  },
}));
export const Difficulty = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d]));

// ---- ボーナス抽選（保留抽選） ----
export const BASE_CHANCE = 1 / 14, LEVEL_BONUS = 0.012, FEVER_CHANCE = 1 / 5;
const JACKPOT_TIERS = [0.10, 0.15, 0.37, 0.30, 0.08];
const MISS_TIERS = [0.82, 0.13, 0.04, 0.01];
export class Lottery {
  constructor(random = Math.random) { this.random = random; this.forced = null; }
  static chance(level, fever) { return fever ? FEVER_CHANCE : BASE_CHANCE + LEVEL_BONUS * Math.max(0, level); }
  draw(level, fever) {
    if (this.forced) { const d = this.forced; this.forced = null; return d; }
    const jackpot = this.random() < Lottery.chance(level, fever);
    const tier = jackpot ? this.pick(JACKPOT_TIERS, Tier.BLUE) : this.pick(MISS_TIERS, Tier.WHITE);
    return { jackpot, tier, shown: this.initialShown(tier), hidden() { return this.shown.rank < this.tier.rank; } };
  }
  initialShown(tier) {
    const r = Math.floor(this.random() * 10);
    const drop = r <= 4 ? 0 : r <= 7 ? 1 : 2;
    const floor = guaranteed(tier) ? Tier.BLUE.ordinal : 0;
    return TIERS[Math.max(floor, tier.ordinal - drop)];
  }
  advance(d, chanceOfUp) { if (!d.hidden()) return false; if (this.random() < chanceOfUp) { d.shown = tierUp(d.shown); return true; } return false; }
  static reveal(d) { const upset = d.hidden(); d.shown = d.tier; return upset; }
  forceNext(jackpot, tier, shown) { this.forced = { jackpot, tier, shown, hidden() { return this.shown.rank < this.tier.rank; } }; }
  pick(w, first) { const r = this.random(); let acc = 0; for (let i = 0; i < w.length; i++) { acc += w[i]; if (r < acc) return TIERS[first.ordinal + i]; } return TIERS[first.ordinal + w.length - 1]; }
}

// ---- FEVER ----
export class Fever {
  static GOLD_SECONDS = 10; static RAINBOW_SECONDS = 15; static PERFECT_BONUS = 2; static MAX_SECONDS = 25;
  constructor() { this.active = false; this.timeLeft = 0; this.total = 0; this.chain = 0; this.maxChain = 0; this.jackpots = 0; }
  hit(tier, perfect) {
    const add = (tier === Tier.RAINBOW ? Fever.RAINBOW_SECONDS : Fever.GOLD_SECONDS) + (perfect ? Fever.PERFECT_BONUS : 0);
    this.jackpots++;
    if (this.active) { this.chain++; this.timeLeft = Math.min(Fever.MAX_SECONDS, this.timeLeft + add); this.total = Math.max(this.total, this.timeLeft); }
    else { this.active = true; this.chain = 1; this.timeLeft = add; this.total = this.timeLeft; }
    this.maxChain = Math.max(this.maxChain, this.chain);
    return this.chain;
  }
  update(dt) { if (!this.active) return false; this.timeLeft -= dt; if (this.timeLeft <= 0) { this.timeLeft = 0; this.active = false; this.chain = 0; return true; } return false; }
  multiplier() { return this.active ? 2 : 1; }
  ratio() { return this.total <= 0 ? 0 : Math.max(0, Math.min(1, this.timeLeft / this.total)); }
}

// ---- 打鍵音・実績 ----
export const KEY_SOUNDS = [['NEON', 'ネオン', 1], ['CHIME', 'チャイム', 3], ['BIT8', 'ファミコン風', 5, '8-BIT'], ['CRYSTAL', 'クリスタル', 8], ['PACHI', '玉はじき', 12]]
  .map(([id, desc, unlockLevel, label]) => ({ id, label: label || id, desc, unlockLevel, unlockedAt: (lv) => lv >= unlockLevel }));
export const KeySound = Object.fromEntries(KEY_SOUNDS.map((k) => [k.id, k]));
export const keySoundUnlockedExactlyAt = (lv) => KEY_SOUNDS.find((k) => k.unlockLevel === lv && lv > 1) ?? null;

export const KEY_SLOTS = 128;
export const ACHIEVEMENTS = [
  ['FIRST_PLAY', 'はじめの一歩', 'First Steps', '1回プレイする', 'Play once', (c) => c.plays >= 1],
  ['FIRST_BONUS', 'BONUS!!', 'BONUS!!', 'ボーナス単語を打ち切る', 'Clear a bonus word', (c) => c.r.jackpots >= 1],
  ['SUPER_BONUS', '虹を見た', 'Over the Rainbow', 'SUPER BONUS を出す', 'Get a SUPER BONUS', (c) => c.r.superBonuses >= 1],
  ['FEVER_CHAIN', '止まらない', 'Unstoppable', 'FEVER を2回延長する', 'Extend FEVER twice in a row', (c) => c.r.maxChain >= 3],
  ['COMBO_50', '50コンボ', '50 Combo', '50コンボを達成', 'Reach a 50 combo', (c) => c.r.maxCombo >= 50],
  ['COMBO_100', '100コンボ', '100 Combo', '100コンボを達成', 'Reach a 100 combo', (c) => c.r.maxCombo >= 100],
  ['RANK_A', '実力者', 'Skilled', 'A ランクを取る', 'Get rank A', (c) => c.r.rank === 'A' || c.r.rank === 'S'],
  ['RANK_S', '伝説', 'Legend', 'S ランクを取る', 'Get rank S', (c) => c.r.rank === 'S'],
  ['FLAWLESS', 'ノーミス', 'Flawless', '100打以上をミスなしで終える', 'Finish with 100+ keys and no misses', (c) => c.r.missKeys === 0 && c.r.correctKeys >= 100],
  ['WPM_60', '60 WPM', '60 WPM', 'WPM 60 以上', 'Reach 60 WPM', (c) => c.r.wpm >= 60],
  ['WPM_90', '90 WPM', '90 WPM', 'WPM 90 以上', 'Reach 90 WPM', (c) => c.r.wpm >= 90],
  ['ENDLESS_120', '耐久', 'Endurance', 'ENDLESS で2分以上続ける', 'Survive 2 minutes in ENDLESS', (c) => c.r.rule === Rule.ENDLESS && c.r.elapsedSeconds >= 120],
  ['PLAYS_10', '常連', 'Regular', '10回プレイする', 'Play 10 times', (c) => c.plays >= 10],
  ['PLAYS_50', 'やり込み', 'Dedicated', '50回プレイする', 'Play 50 times', (c) => c.plays >= 50],
  ['KEYS_10000', '1万打', '10,000 Keys', '合計1万打', 'Type 10,000 keys in total', (c) => c.totalKeys >= 10000],
  ['LEVEL_10', 'LV 10', 'Level 10', 'プレイヤーレベル10', 'Reach player level 10', (c) => c.level >= 10],
].map(([id, titleJa, titleEn, descJa, descEn, test]) => ({ id, title: (l) => (l === 'EN' ? titleEn : titleJa), description: (l) => (l === 'EN' ? descEn : descJa), test }));
