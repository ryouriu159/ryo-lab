// プレイ画面（Java版 GameScene の移植）。判定・得点・抽選・FEVER・演出の流れは元と同じ。
import { W, H, C, LINE, INSET, MAX_FLASH_HZ, flags, rgba, mix, core, glow, boxGlow, el, at, label, spaced, hudFrame, glassPanel, svg, brackets, recolor, punch, centerOf, rainbow, comboColor, tierColor, same, NeonBackground, EffectManager, scanlines, vignette } from './ui.js';
import { Sfx, Bgm } from './sound.js';
import { GameMode, Rule, Tier, atLeast, Lottery, Fever, KEY_SLOTS } from './model.js';
import { ScoreManager, WordProvider, Judgement, COMBO_MILESTONES, makeJudge } from './score.js';
import { Result } from './judge.js';
import { txt, ruleName } from './scenes.js?v=practice2';

const GAUGE_SECONDS = 60, MAX_TRACE_SECONDS = 900, SIDE = 56, INNER_W = W - SIDE * 2;
const CARD_W = 920, CARD_H = 214, METER_W = 300, HOLD_SIZE = 3, PILL_W = 220, PILL_H = 38, AORI_KEYS = 3, FEVER_BEAT = 60 / 140;
const fmt = (n) => Math.round(n).toLocaleString('en-US');

export class GameScene {
  constructor(app, mode, difficulty, rule, practice = null) {
    this.practice = practice;
    this.missed = new Map();
    this.reviewIndex = 0;
    this.duration = practice ? 30 : rule.start;
    this.app = app; this.sound = app.sound; this.mode = mode; this.difficulty = difficulty; this.rule = rule;
    this.stats = app.stats; this.T = app.t;
    this.words = new WordProvider(practice?.words || app.words[mode.id], mode, difficulty);
    this.score = new ScoreManager(difficulty);
    this.lottery = new Lottery(); this.fever = new Fever();
    this.keySound = app.profile.keySound;
    this.bestTrace = practice ? [] : app.highScores.getTrace(mode, difficulty, rule);
    this.timeLeft = this.duration;
    this.trace = new Array((rule.endless ? MAX_TRACE_SECONDS : this.duration) + 1).fill(0);
    this.keyOk = new Array(KEY_SLOTS).fill(0); this.keyMiss = new Array(KEY_SLOTS).fill(0);
    this.weakWeight = new Map(); this.queue = [];
    this.state = 'COUNTDOWN'; this.played = 0; this.superBonuses = 0; this.alarmOn = false; this.lastTickSecond = 99;
    this.wordStart = -1; this.scoreAtWordStart = 0; this.wordCount = 0; this.keyStep = 0; this.aori = false;
    this.displayedScore = 0; this.clock = 0; this.level = 0; this.holdRefreshTimer = 0; this.lampColor = null; this.lampEffectTimer = 0;
    this.stime = 0; this.timers = []; // 一時停止で止まるタイマー（カウントダウン・遅れて鳴る音）
    this.background = new NeonBackground(); this.effects = new EffectManager();
    this.build();
  }

  // ---------------- 画面づくり ----------------
  build() {
    const T = this.T, jp = this.mode === GameMode.JAPANESE;
    const modeName = jp ? 'JAPANESE' : 'ENGLISH';
    this.frameEl = hudFrame(C.CYAN, 'NEON//TYPER', ruleName(this.rule, this.practice), `${modeName} / ${this.difficulty.label}`, T('ESC = 一時停止', 'ESC = PAUSE'));
    const content = this.content = el('div', 'layer game col');
    // HUD
    const hud = el('div', 'row hud');
    const left = el('div', 'col', null, { width: '300px' });
    this.scoreValue = txt('0', 'disp', 46); this.scoreDelta = txt('', 'mono', 17, C.GOLD, { opacity: 0, transformOrigin: 'left center', height: '22px' });
    left.append(label('SCORE'), this.scoreValue, this.scoreDelta);
    const center = el('div', 'col', null, { alignItems: 'center' });
    this.timeValue = txt(this.duration.toFixed(1), 'disp', 50, C.TEXT); this.paceText = txt('', 'mono', 14, C.DIM, { height: '18px' });
    center.append(label('TIME'), this.timeValue, this.paceText);
    const right = el('div', 'col', null, { width: '300px', alignItems: 'flex-end' });
    this.multValue = txt('×1', 'dispi', 50, null, { transformOrigin: 'right center' });
    const pipBox = el('div', 'row', null, { gap: '4px' });
    this.pips = COMBO_MILESTONES.map(() => { const p = el('div', null, null, { width: '18px', height: '4px' }); pipBox.append(p); return p; });
    this.feverText = txt('', 'dispi', 15, core(C.GOLD), { textShadow: glow(C.GOLD, 10) });
    const fg = el('div', 'bar', null, { width: '84px', height: '3px' }); this.feverBar = el('div', 'fill', null, { background: rgba(C.GOLD), height: '3px' }); fg.append(this.feverBar);
    this.feverRow = el('div', 'row', null, { gap: '8px', visibility: 'hidden' }); this.feverRow.append(this.feverText, fg);
    const pipRow = el('div', 'row', null, { gap: '14px', height: '20px' }); pipRow.append(this.feverRow, pipBox);
    right.append(label('MULTIPLIER'), this.multValue, pipRow);
    hud.append(left, center, right);
    // 時間ゲージ
    const gauge = el('div', 'row gauge'); const gw = (INNER_W - 3 * (GAUGE_SECONDS - 1)) / GAUGE_SECONDS;
    this.segs = Array.from({ length: GAUGE_SECONDS }, () => { const s = el('div', null, null, { width: gw + 'px', height: '3px' }); gauge.append(s); return s; });
    this.segColor = null;
    this.judgeSlot = el('div', 'jslot');
    // 単語カード
    const card = this.card = el('div', 'gcard');
    this.shimmer = el('div', 'shimmer', null, { display: 'none' });
    const bs = svg(CARD_W, CARD_H); this.cardBrackets = brackets(bs, 0, 0, CARD_W, CARD_H, 16, C.CYAN, 2);
    const header = el('div', 'row gheader');
    this.wordIndex = label('WORD 001');
    this.nearMiss = txt('', 'jp', 14, core(C.GOLD), { opacity: 0 });
    this.tierCaption = txt('', 'jp', 15, null, { whiteSpace: 'nowrap' });
    const lb = el('div', null, null, { width: '240px' }); lb.append(this.wordIndex);
    const rb = el('div', 'row', null, { width: '240px', justifyContent: 'flex-end', gap: '14px', whiteSpace: 'nowrap' }); rb.append(this.tierCaption, label(`${jp ? 'JP' : 'EN'} / ${this.difficulty.label}`));
    header.append(lb, this.nearMiss, rb);
    const wb = this.wordBox = el('div', 'col wordbox');
    this.displayText = txt('', 'jp', 60, C.TEXT, { display: jp ? '' : 'none', lineHeight: '1.25' });
    const kana = el('div', 'jp', null, { fontSize: '22px', display: jp ? '' : 'none', lineHeight: '1.3' });
    this.kanaDone = el('span'); this.kanaRest = el('span', null, null, { color: rgba(C.TEXT, 0.45) }); kana.append(this.kanaDone, this.kanaRest);
    const rom = this.romaji = el('div', 'mono romaji', null, { fontSize: (jp ? 36 : 72) + 'px' });
    this.typedText = el('span'); this.nextChar = el('span', 'nextch'); this.restText = el('span', null, null, { color: rgba(C.TEXT, 0.32) });
    rom.append(this.typedText, this.nextChar, this.restText);
    wb.append(this.displayText, kana, rom);
    card.append(glassPanel(), this.shimmer, bs, header, wb);
    // 保留
    const hold = el('div', 'row hold'); hold.append(label('NEXT'));
    this.pills = Array.from({ length: HOLD_SIZE }, (_, i) => {
      const w = i === 0 ? PILL_W : PILL_W - 30;
      const p = el('div', 'pill jp', null, { width: w + 'px', height: PILL_H + 'px', fontSize: (i === 0 ? 16 : 14) + 'px' });
      hold.append(p); return p;
    });
    // コンボ
    const comboBox = el('div', 'combobox'); this.comboValue = txt('0', 'disp', 76); comboBox.append(this.comboValue);
    const meterRow = el('div', 'row meter');
    this.comboLabel = label('COMBO'); this.nextLabel = label('NEXT 10');
    const meter = el('div', 'bar', null, { width: METER_W + 'px', height: '4px' }); this.meterFill = el('div', 'fill', null, { height: '4px' }); meter.append(this.meterFill);
    meterRow.append(this.comboLabel, meter, this.nextLabel);
    const ime = txt(jp ? T('ローマ字入力  /  し = shi・si    つ = tsu・tu    語尾の「ん」= nn', 'Romaji  /  し = shi or si    つ = tsu or tu    Final ん = nn')
      : T('半角英数で入力。大文字と小文字は区別しません。', 'Use direct input. Upper and lower case both work.'), 'jpl', 15, rgba(C.TEXT, 0.82), { paddingTop: '10px' });
    content.append(hud, gauge, this.judgeSlot, card, hold, comboBox, meterRow, ime);
    // ランプ・暗転・一時停止
    this.lamp = el('div', 'lamp'); this.dim = el('div', 'layer', null, { background: '#000', opacity: 0, transition: 'opacity .2s' });
    this.blackout = el('div', 'layer', null, { background: '#000', opacity: 0 });
    this.pauseOverlay = this.buildPause();
    this.root = el('div', 'screen');
    this.root.append(this.background.canvas, vignette(), this.dim, this.effects.back, this.frameEl, this.lamp, content, this.effects.front, scanlines(), this.blackout, this.pauseOverlay);
    this.effects.setShakeTarget(content);
    this.background.setGridAlpha(0.8);
    this.applyLevel(0); this.updateHud(); this.renderHold();
  }
  buildPause() {
    const T = this.T, o = el('div', 'layer center col pause', null, { display: 'none' });
    const title = txt('PAUSE', 'dispi', 96, core(C.CYAN), { textShadow: glow(C.CYAN, 26) });
    this.pauseMsg = txt('', 'jp', 18, core(C.GOLD), { maxWidth: '900px', textAlign: 'center' });
    const menu = el('div', 'col', null, { gap: '10px' });
    for (const [k, l, code] of [['ESC / ENTER', T('再開する', 'RESUME'), 'Enter'], ['R', T('最初からやり直す', 'RESTART'), 'KeyR'], ['Q', T('やめて選択画面へ', 'QUIT TO MENU'), 'KeyQ']]) {
      const row = el('div', 'row', null, { gap: '16px', width: '420px', cursor: 'pointer' });
      row.append(el('span', 'kcap disp', k, { minWidth: '130px', fontSize: '16px', padding: '3px 10px', textAlign: 'center' }), txt(l, this.app.en ? 'disp' : 'jp', this.app.en ? 20 : 19, C.WHITE));
      row.onclick = () => this.onKey({ code, key: '' }); menu.append(row);
    }
    o.append(title, this.pauseMsg, menu); o.style.gap = '26px';
    return o;
  }

  // ---------------- 進行 ----------------
  bgm() { return Bgm.NONE; }
  later(sec, fn) { this.timers.push({ at: this.stime + sec, fn }); }
  start() {
    while (this.queue.length < HOLD_SIZE + 1) this.queue.push(this.newEntry());
    this.renderHold();
    if (this.practice) {
      this.state = 'READY';
      this.nextWord();
      this.updateTimer();
      this.paceText.textContent = this.T('入力するとスタート', 'TYPE TO START');
      this.paceText.className = 'jp';
      this.paceText.style.color = rgba(C.CYAN);
      return;
    }
    this.later(0.3, () => this.count('3')); this.later(1.0, () => this.count('2')); this.later(1.7, () => this.count('1')); this.later(2.4, () => this.go());
  }
  count(n) {
    const c = centerOf(this.card);
    this.effects.banner(n, C.CYAN, 150, 380); this.effects.shockwave(c.x, c.y, C.CYAN, 300, 0.5);
    this.background.kick(0.5); this.sound.play(Sfx.COUNT);
  }
  go() {
    const c = centerOf(this.card);
    this.effects.banner('GO!', C.MAGENTA, 160, 250); this.effects.shockwave(c.x, c.y, C.MAGENTA, 700, 0.7);
    this.effects.flashFull(0.3, 250); this.background.kick(1.0);
    this.sound.play(Sfx.GO); this.sound.playBgm(Bgm.PLAY);
    this.state = 'PLAYING'; this.lastPlayTime = performance.now(); this.nextWord();
  }
  // Use a monotonic clock for scoring. Animation deltas are capped on slow displays.
  advanceClock() {
    const now = performance.now();
    const delta = Math.min(this.timeLeft, Math.max(0, (now - this.lastPlayTime) / 1000));
    this.lastPlayTime = now;
    this.timeLeft -= delta; this.played += delta;
    if (this.fever.update(delta)) this.onFeverEnd();
    if (this.timeLeft <= 0) this.finish();
  }
  frame(dt) {
    this.clock += dt;
    if (this.state !== 'PAUSED') {
      this.stime += dt;
      const due = this.timers.filter((t) => t.at <= this.stime);
      if (due.length) { this.timers = this.timers.filter((t) => t.at > this.stime); due.forEach((t) => t.fn()); }
    }
    if (this.state === 'PLAYING') {
      this.advanceClock();
      this.recordTrace();
      this.updateTimer();
    }
    this.updateFeverHud(); this.updateScoreRoll(dt); this.updateLamp(); this.updateShimmer();
    if (this.level >= 4 && this.score.combo > 0) {
      const rc = rainbow(this.clock);
      this.comboValue.style.color = rgba(core(rc)); this.typedText.style.color = rgba(core(rc)); this.meterFill.style.background = rgba(rc);
    }
    if (this.draw && (this.draw.shown === Tier.RAINBOW || this.level >= 4)) this.colorCard();
    this.holdRefreshTimer -= dt;
    if (this.holdRefreshTimer <= 0) { this.holdRefreshTimer = 0.1; if (this.queue.some((e) => e.draw.shown === Tier.RAINBOW)) this.renderHold(); }
    this.background.update(dt); this.effects.update(dt);
  }
  updateTimer() {
    this.timeValue.textContent = this.timeLeft.toFixed(1);
    const alarm = this.timeLeft <= 10, lit = Math.min(GAUGE_SECONDS, Math.ceil(this.timeLeft * (this.practice ? GAUGE_SECONDS / this.duration : 1)));
    if (!alarm && this.alarmOn) {
      this.alarmOn = false; this.lastTickSecond = 99; this.background.setAlarm(false);
      this.timeValue.style.color = rgba(C.TEXT); this.timeValue.style.textShadow = glow(this.currentColor(), 16);
    }
    const on = alarm ? C.RED : this.fever.active ? C.GOLD : this.currentColor();
    const key = rgba(on) + lit;
    if (key !== this.segColor) { this.segColor = key; this.segs.forEach((s, i) => { s.style.background = i < lit ? rgba(on) : LINE; }); }
    const sec = Math.ceil(this.timeLeft);
    if (alarm && sec !== this.lastTickSecond && sec > 0) {
      if (this.lastTickSecond > 10) {
        this.alarmOn = true; this.background.setAlarm(true);
        this.timeValue.style.color = rgba(core(C.RED)); this.timeValue.style.textShadow = glow(C.RED, 22);
      }
      this.lastTickSecond = sec; this.sound.play(Sfx.TICK, 0.7); punch(this.timeValue, 1.35);
    }
  }
  recordTrace() {
    const e = this.played, idx = Math.min(this.trace.length - 1, Math.floor(e));
    for (let i = idx; i < this.trace.length; i++) this.trace[i] = this.score.score;
    const b = this.bestTrace;
    if (this.practice) {
      const n = this.score.correctKeys + this.score.missKeys;
      this.paceText.textContent = n ? this.T('正確率 ', 'ACCURACY ') + this.score.accuracy().toFixed(1) + '%' : '';
      return;
    }
    if (b.length < 2) { this.paceText.textContent = ''; return; }
    const i0 = Math.min(b.length - 1, Math.floor(e)), i1 = Math.min(b.length - 1, i0 + 1), f = e - Math.floor(e);
    const diff = Math.round(this.score.score - (b[i0] + (b[i1] - b[i0]) * f));
    this.paceText.textContent = `${spaced('BEST')}  ${diff >= 0 ? '+' : '-'}${fmt(Math.abs(diff))}`;
    this.paceText.style.color = diff >= 0 ? rgba(core(C.GREEN)) : rgba(C.RED, 0.9);
  }
  finish() {
    this.state = 'FINISHED';
    this.background.setAlarm(false); this.sound.stop(Sfx.RISER); this.sound.stopFeverLoop();
    this.setDim(0); this.sound.play(Sfx.SLAM);
    this.wordBox.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
    this.effects.banner('TIME UP', C.MAGENTA, 120, 1100); this.effects.shake(22); this.effects.flashFull(0.4, 400);
    const last = Math.min(this.trace.length - 1, Math.ceil(this.played));
    this.trace[last] = this.score.score;
    const finalTrace = this.trace.slice(0, last + 1), elapsed = Math.max(1, this.played);
    this.sound.playBgm(Bgm.NONE);
    const result = this.score.toResult(this.mode, this.rule, elapsed, this.fever.jackpots,
      this.superBonuses, this.fever.maxChain, finalTrace, this.keyOk.slice(), this.keyMiss.slice());
    result.practice = this.practice;
    result.retryWords = [...this.missed.values()].sort((a, b) => b.count - a.count)
      .slice(0, 12).map(({ word }) => word);
    this.endTimer = setTimeout(() => this.app.showResult(result), 1150);
  }

  // ---------------- 一時停止 ----------------
  imeMessage() { return this.T('IME（日本語入力）がオンになっています。「半角英数」に切り替えてから再開してください', 'Your IME seems to be on. Switch to direct (half-width) input, then resume'); }
  pause(msg) {
    if (this.state === 'PLAYING') this.advanceClock();
    if (!['READY', 'PLAYING', 'COUNTDOWN', 'CELEBRATE'].includes(this.state)) return;
    this.pausedAt = performance.now();
    this.pausedFrom = this.state; this.state = 'PAUSED';
    this.sound.stop(Sfx.RISER); this.sound.playBgm(Bgm.NONE);
    this.pauseMsg.textContent = msg || ''; this.pauseMsg.style.display = msg ? '' : 'none';
    this.pauseOverlay.style.display = 'flex';
    this.sound.play(Sfx.SELECT);
  }
  resume() {
    if (this.state !== 'PAUSED') return;
    this.state = this.pausedFrom; this.pauseOverlay.style.display = 'none';
    if (this.state === 'PLAYING') {
      this.lastPlayTime = performance.now();
      if (this.wordStart >= 0) this.wordStart += this.lastPlayTime - this.pausedAt;
      this.sound.playBgm(this.fever.active ? Bgm.FEVER : Bgm.PLAY);
    }
    this.sound.play(Sfx.CONFIRM);
  }
  onFocusLost() { this.pause(this.T('ウィンドウが切り替わったので一時停止しました', 'Paused because the window lost focus')); }

  // ---------------- 入力 ----------------
  onKey(e) {
    if (this.state === 'PAUSED') {
      switch (e.code) {
        case 'Escape': case 'Enter': case 'Space': case 'NumpadEnter': this.resume(); break;
        case 'KeyR': this.app.showGame(this.mode, this.difficulty, this.rule, this.practice); break;
        case 'KeyQ': this.app.showDifficulty(); break;
      }
      return;
    }
    if (e.code === 'Escape') { this.pause(null); return; }
    if (e.repeat) return;
    if (e.key === 'Process' || e.isComposing || e.keyCode === 229) {
      // A real keyboard exposes the physical code even under a Japanese IME.
      // The focused soft-keyboard field instead sends committed input once.
      if (e.target?.id === 'ghost') return;
      const key = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3).toLowerCase()
        : e.code === 'Minus' ? '-' : /^Digit[0-9]$/.test(e.code) ? e.code.slice(5) : '';
      if (key) { e.preventDefault(); this.onChar(key); }
      else if (e.key === 'Process' && (!e.code || e.code === 'Unidentified')) this.pause(this.imeMessage());
      return;
    }
    if (e.key && [...e.key].length === 1) this.onChar(e.key);
  }
  onChar(s) {
    if ((this.state !== 'PLAYING' && this.state !== 'READY') || !this.judge) return;
    let c = s;
    const code = c.codePointAt(0);
    if (code >= 0xff01 && code <= 0xff5e) c = String.fromCharCode(code - 0xfee0); else if (c === 'ー') c = '-';
    const k = c.charCodeAt(0);
    if (k <= 32 || k === 127) return;
    if (k >= 128) { this.pause(this.imeMessage()); return; }
    if (this.state === 'READY') {
      this.state = 'PLAYING'; this.lastPlayTime = performance.now();
      this.sound.playBgm(Bgm.PLAY);
    } else {
      this.advanceClock();
      if (this.state !== 'PLAYING') return;
    }
    const key = c.toLowerCase().charCodeAt(0);
    if (this.wordStart < 0) this.wordStart = performance.now();
    const expected = this.judge.remaining();
    const r = this.judge.input(c);
    if (r === Result.CORRECT) { this.keyOk[key]++; this.onCorrect(); }
    else if (r === Result.COMPLETE) { this.keyOk[key]++; this.onCorrect(); this.onWordComplete(); }
    else {
      const target = expected?.toLowerCase().charCodeAt(0);
      if (target < KEY_SLOTS) this.keyMiss[target]++;
      const word = this.judge.word;
      const previous = this.missed.get(word.reading);
      this.missed.set(word.reading, { word, count: (previous?.count || 0) + 1 });
      this.onMiss();
    }
  }
  onCorrect() {
    const milestone = this.score.onCorrect();
    this.renderWord();
    const c = this.currentColor(), p = this.typedEndPoint();
    this.effects.sparkle(p.x, p.y, c, 8 + this.level * 4);
    this.sound.playKey(this.keySound, this.keyStep++, this.level);
    this.background.tap(0.12 + this.level * 0.04);
    punch(this.romaji, 1.06); punch(this.comboValue, 1.18);
    this.updateHud();
    if (milestone > 0) this.onMilestone(milestone);
    this.checkAori();
  }
  checkAori() {
    if (this.aori || this.judge.isComplete() || !this.draw) return;
    if (!(atLeast(this.draw.tier, Tier.RED) || atLeast(this.draw.shown, Tier.RED))) return;
    if (this.judge.remaining().length > AORI_KEYS) return;
    this.aori = true;
    this.sound.play(Sfx.RISER, 0.9); this.setDim(0.65);
    punch(this.card, 1.05); this.effects.flash(tierColor(this.draw.shown, this.clock), 0.5, 500);
  }
  onWordComplete() {
    const seconds = (performance.now() - this.wordStart) / 1000;
    const j = this.score.onWordComplete(this.judge.typed().length, seconds);
    const c = this.currentColor(), cc = centerOf(this.card), slot = centerOf(this.judgeSlot), lv = this.level;
    const jColor = { PERFECT: C.GOLD, GREAT: C.MAGENTA, GOOD: C.CYAN, CLEAR: C.TEXT }[j.id];
    this.effects.burst(cc.l, cc.y, c, 25 + lv * 10, 700 + lv * 120); this.effects.burst(cc.r, cc.y, c, 25 + lv * 10, 700 + lv * 120);
    this.effects.shockwave(cc.x, cc.y, c, 420 + lv * 60, 0.5);
    this.effects.slotText(j.label, slot.x, slot.y, jColor, j === Judgement.PERFECT ? 46 : 40);
    if (j === Judgement.PERFECT) { this.effects.flash(C.GOLD, 0.35, 220); this.effects.shake(3); }
    const gap = this.score.lastPerfectGap;
    if (gap > 0 && gap <= 0.6) this.showNearMiss(this.T(`PERFECT まで あと ${gap.toFixed(2)} 秒`, `${gap.toFixed(2)}s FROM PERFECT`));
    this.showScoreDelta(this.score.lastBase, this.score.lastMultiplier, this.score.score - this.scoreAtWordStart, null);
    this.sound.play(Sfx.WORD); this.background.kick(0.7); punch(this.card, 1.03);
    this.updateHud();
    if (this.rule.endless) this.addTime(this.rule.perWord + (j === Judgement.PERFECT ? 0.4 : 0));
    const wasAori = this.aori; this.aori = false;
    this.sound.stop(Sfx.RISER); this.setDim(0);
    Lottery.reveal(this.draw);
    if (this.draw.jackpot) this.celebrate(this.draw.tier, j === Judgement.PERFECT);
    else { if (wasAori) this.sound.play(Sfx.FAIL, 0.6); this.nextWord(); }
  }
  addTime(sec) {
    this.timeLeft += sec;
    this.timeValue.style.color = rgba(core(C.GREEN)); punch(this.timeValue, 1.2);
    clearTimeout(this.timeColorTimer);
    this.timeColorTimer = setTimeout(() => { if (!this.alarmOn) this.timeValue.style.color = rgba(C.TEXT); }, 220);
  }
  onMiss() {
    const prev = this.score.combo;
    this.score.onMiss();
    this.effects.shake(9); this.effects.flash(C.RED, 0.5, 240); this.sound.play(Sfx.MISS, 0.6);
    this.nextChar.style.color = rgba(C.RED);
    clearTimeout(this.missTimer); this.missTimer = setTimeout(() => { this.nextChar.style.color = '#fff'; }, 180);
    if (prev >= 10) {
      this.comboLabel.textContent = spaced('BREAK'); this.comboLabel.style.color = rgba(C.RED); this.breakShown = true;
      clearTimeout(this.breakTimer);
      this.breakTimer = setTimeout(() => { this.breakShown = false; this.comboLabel.textContent = spaced('COMBO'); this.updateHud(); }, 800);
    }
    this.applyLevel(0); this.updateHud();
  }
  onMilestone(combo) {
    this.applyLevel(this.score.comboLevel());
    const c = this.currentColor(), cc = centerOf(this.card);
    this.effects.sweep(combo + ' COMBO', c, 190, cc.y);
    this.effects.shockwave(cc.x, cc.y, c, 900, 0.8); this.effects.shockwave(cc.x, cc.y, C.WHITE, 600, 0.5);
    this.effects.burst(SIDE + 20, cc.y, c, 80, 900); this.effects.burst(W - SIDE - 20, cc.y, c, 80, 900);
    this.effects.flash(c, 0.6, 400); this.effects.shake(8);
    this.sound.play(Sfx.COMBO); punch(this.multValue, 1.6);
  }
  celebrate(tier, perfect) {
    const keys = this.judge.typed().length, chain = this.fever.hit(tier, perfect);
    this.score.setFeverMultiplier(this.fever.multiplier());
    const bonus = this.score.onJackpot(tier, keys), premium = tier === Tier.RAINBOW;
    if (premium) this.superBonuses++;
    if (this.rule.endless) this.addTime(this.rule.perBonus);
    const c = tierColor(tier, this.clock), cc = centerOf(this.card), slot = centerOf(this.judgeSlot);
    this.sound.play(premium ? Sfx.PREMIUM : Sfx.KYUIN);
    if (chain === 1) this.later(0.45, () => this.sound.play(Sfx.FANFARE, 0.7));
    this.sound.startFeverLoop();
    this.effects.flash(premium ? C.WHITE : c, 0.9, premium ? 600 : 420);
    this.effects.shake(premium ? 8 : 5);
    this.effects.shockwave(cc.x, cc.y, c, 1100, 0.9); this.effects.shockwave(cc.x, cc.y, C.WHITE, 700, 0.6);
    this.effects.burst(cc.l, cc.y, c, premium ? 130 : 90, 1300); this.effects.burst(cc.r, cc.y, c, premium ? 130 : 90, 1300);
    this.effects.sweep(chain >= 2 ? 'FEVER EXTEND!!' : 'FEVER!!', C.GOLD, 190, cc.y);
    this.effects.slotText(`${premium ? 'SUPER BONUS!!' : 'BONUS!!'}  +${fmt(bonus)}`, slot.x, slot.y, premium ? rainbow(this.clock) : C.GOLD, 44);
    if (premium) { this.effects.confetti(120, H, 90, 1300); this.effects.confetti(W - 120, H, 90, 1300); }
    this.background.kick(1.3);
    this.showScoreDelta(0, 0, bonus, premium ? 'SUPER BONUS' : 'BONUS');
    punch(this.multValue, 1.6);
    this.applyLevel(this.level);
    if (premium) this.background.setRainbow(true);
    this.updateHud(); this.nextWord();
  }
  onFeverEnd() {
    this.score.setFeverMultiplier(1); this.sound.stopFeverLoop(); this.sound.play(Sfx.FEVER_END, 0.7);
    const s = centerOf(this.judgeSlot); this.effects.slotText('FEVER END', s.x, s.y, C.GOLD, 30);
    this.background.setRainbow(false); this.applyLevel(this.level); this.updateHud();
  }
  updateFeverHud() {
    if (this.fever.active) {
      this.feverText.textContent = 'FEVER ' + this.fever.timeLeft.toFixed(1); this.feverBar.style.width = (84 * this.fever.ratio()) + 'px';
      this.feverRow.style.visibility = 'visible';
    } else this.feverRow.style.visibility = 'hidden';
  }

  // ---------------- 単語と保留 ----------------
  newEntry() {
    // Visit every missed word before repeating one, most frequent mistakes first.
    const review = this.practice?.words;
    const w = review ? review[this.reviewIndex++ % review.length]
      : this.rule === Rule.WEAK_KEYS ? this.words.next((x) => this.weakKeyWeight(x)) : this.words.next();
    return { word: w, draw: this.lottery.draw(this.score.comboLevel(), this.fever.active) };
  }
  weakKeyWeight(w) {
    if (!this.weakWeight.has(w)) {
      const guide = makeJudge(this.mode, w).remaining();
      let v = 1;
      if (guide) { let sum = 0; for (const ch of guide) sum += this.stats.weakness(ch.toLowerCase()); const m = sum / guide.length; v = m * m * m; }
      this.weakWeight.set(w, v);
    }
    return this.weakWeight.get(w);
  }
  nextWord() {
    let e = this.queue.shift(); if (!e) e = this.newEntry();
    while (this.queue.length < HOLD_SIZE) this.queue.push(this.newEntry());
    this.draw = e.draw;
    this.judge = makeJudge(this.mode, e.word);
    this.displayText.textContent = e.word.display;
    this.wordStart = -1; this.scoreAtWordStart = this.score.score; this.keyStep = 0; this.aori = false;
    this.wordCount++; this.wordIndex.textContent = spaced('WORD ' + String(this.wordCount).padStart(3, '0'));
    let changed = -1;
    this.queue.slice(0, HOLD_SIZE).forEach((q, i) => { if (this.lottery.advance(q.draw, 0.3) && changed < 0) changed = i; });
    const curChanged = this.lottery.advance(this.draw, 0.55);
    this.renderHold(); this.colorCard(); this.renderWord();
    if (changed >= 0) this.holdChange(changed);
    if (curChanged) { this.sound.play(Sfx.POKO, 0.9); this.effects.flash(tierColor(this.draw.shown, this.clock), 0.45, 300); }
    const s = this.wordScale();
    this.wordBox.getAnimations().forEach((a) => a.cancel());
    this.wordBox.animate([{ opacity: 0, transform: `scale(${s * 1.2})` }, { opacity: 1, transform: `scale(${s})`, offset: 0.9 }, { opacity: 1, transform: `scale(${s})` }], { duration: 130, easing: 'ease-out' });
  }
  holdChange(i) {
    const pill = this.pills[i]; if (!pill) return;
    this.sound.play(Sfx.POKO, 0.8); punch(pill, 1.35);
    const p = centerOf(pill), e = this.queue[i], c = e ? tierColor(e.draw.shown, this.clock) : C.TEXT;
    this.effects.sparkle(p.x, p.y, c, 24); this.effects.shockwave(p.x, p.y, c, 90, 0.35);
  }
  renderHold() {
    this.pills.forEach((p, i) => {
      const e = this.queue[i];
      if (!e) { p.textContent = ''; return; }
      const t = e.draw.shown, c = tierColor(t, this.clock + i * 0.3), d = e.word.display, plain = t === Tier.WHITE;
      const word = [...d].length > 8 ? [...d].slice(0, 7).join('') + '…' : d;
      p.textContent = plain ? word : `★${t.rank}  ${word}`;
      Object.assign(p.style, {
        background: plain ? 'rgba(255,255,255,0.04)' : rgba(c, 0.18), border: `${plain ? 1 : 2}px solid ${plain ? 'rgba(255,255,255,0.16)' : rgba(c)}`,
        boxShadow: plain ? 'none' : boxGlow(c, atLeast(t, Tier.GOLD) ? 18 : 10), color: plain ? rgba(C.TEXT, 0.55) : rgba(core(c)), opacity: 1 - i * 0.18,
      });
    });
  }
  colorCard() {
    if (!this.draw) return;
    const t = this.draw.shown, c = t === Tier.WHITE ? this.currentColor() : tierColor(t, this.clock);
    recolor(this.cardBrackets, c);
    this.cardBrackets.parentNode.style.filter = t === Tier.WHITE ? '' : `drop-shadow(0 0 6px ${rgba(c, 0.8)})`;
    this.tierCaption.textContent = t.caption; this.tierCaption.style.color = rgba(core(c));
    this.tierCaption.style.textShadow = t === Tier.WHITE ? 'none' : glow(c, 10);
    this.shimmer.style.display = atLeast(t, Tier.GOLD) ? '' : 'none';
  }
  updateShimmer() {
    if (this.shimmer.style.display === 'none' || !this.draw) return;
    const k = (this.clock * 0.9) % 1.6 - 0.3, x = k * (CARD_W + 300) - 150;
    const c = this.draw.shown === Tier.RAINBOW ? rainbow(this.clock) : C.GOLD;
    this.shimmer.style.background = `linear-gradient(68deg, transparent ${x - 120}px, ${rgba(mix(c, C.WHITE, 0.4), 0.28)} ${x}px, transparent ${x + 120}px)`;
  }
  updateLamp() {
    const t = !this.draw || this.state === 'COUNTDOWN' ? Tier.WHITE : this.draw.shown;
    let c, hz;
    if (t !== Tier.WHITE) { c = tierColor(t, this.clock); hz = { BLUE: 1, GREEN: 1.5, RED: 2, GOLD: 2.5 }[t.id] || 3; if (this.aori) hz = MAX_FLASH_HZ; }
    else if (this.fever.active) { c = C.GOLD; hz = 1 / FEVER_BEAT; }
    else { this.lamp.style.opacity = 0; return; }
    hz = Math.min(hz, MAX_FLASH_HZ);
    const s = flags.reducedFlashes ? 0.8 : Math.abs(Math.sin(Math.PI * hz * this.clock));
    this.lampEffectTimer -= 1 / 60;
    if (!this.lampColor || (!same(c, this.lampColor) && this.lampEffectTimer <= 0)) {
      this.lamp.style.borderColor = rgba(c); this.lamp.style.boxShadow = `${boxGlow(c, 18)}, inset ${boxGlow(c, 18)}`;
      this.lampColor = c; this.lampEffectTimer = 0.1;
    }
    this.lamp.style.opacity = 0.25 + 0.75 * s;
  }
  renderWord() {
    const w = this.judge.word;
    if (this.mode === GameMode.JAPANESE) {
      const chars = [...w.reading], p = Math.min(this.judge.readingProgress(), chars.length);
      this.kanaDone.textContent = chars.slice(0, p).join(''); this.kanaRest.textContent = chars.slice(p).join('');
    }
    const rem = this.judge.remaining();
    this.typedText.textContent = this.judge.typed();
    this.nextChar.textContent = rem.slice(0, 1); this.restText.textContent = rem.slice(1);
  }
  updateHud() {
    const sc = this.score, combo = sc.combo, lv = this.level;
    this.multValue.textContent = '×' + sc.totalMultiplier();
    this.comboValue.textContent = String(combo);
    const c = combo === 0 ? C.DIM : this.currentColor();
    this.comboValue.style.color = rgba(combo === 0 ? c : core(c));
    this.comboValue.style.textShadow = combo === 0 ? 'none' : glow(c, 16 + lv * 5);
    if (!this.breakShown) this.comboLabel.style.color = rgba(combo === 0 ? C.DIM : c);
    let prev = 0, next = -1;
    for (const m of COMBO_MILESTONES) { if (combo >= m) prev = m; else { next = m; break; } }
    if (next < 0) { this.meterFill.style.width = METER_W + 'px'; this.nextLabel.textContent = spaced('MAX'); }
    else { this.meterFill.style.width = (METER_W * (combo - prev) / (next - prev)) + 'px'; this.nextLabel.textContent = spaced('NEXT ' + next); }
    this.meterFill.style.background = rgba(c);
    this.pips.forEach((p, i) => { p.style.background = i < lv ? rgba(this.currentColor()) : LINE; });
    const mc = this.fever.active ? C.GOLD : lv === 0 ? C.MAGENTA : this.currentColor();
    this.multValue.style.color = rgba(core(mc)); this.multValue.style.textShadow = glow(mc, 16 + lv * 5 + (this.fever.active ? 10 : 0));
  }
  updateScoreRoll(dt) {
    const target = this.score.score;
    if (this.displayedScore === target) return;
    let step = (target - this.displayedScore) * Math.min(1, dt * 9);
    if (Math.abs(step) < 1) step = Math.sign(target - this.displayedScore) * Math.min(Math.abs(target - this.displayedScore), 7);
    this.displayedScore += step;
    if (Math.abs(target - this.displayedScore) < 0.5) this.displayedScore = target;
    this.scoreValue.textContent = fmt(this.displayedScore);
  }
  showScoreDelta(base, mult, total, lbl) {
    if (total <= 0) return;
    const d = this.scoreDelta;
    clearTimeout(this.deltaTimer); if (this.deltaAnim) this.deltaAnim.cancel();
    if (lbl) { d.textContent = `+${fmt(total)}  ${lbl}`; d.style.color = rgba(core(C.GOLD)); punch(d, 1.5); }
    else if (mult > 1) { d.textContent = `+${fmt(base)}  ×${mult}`; d.style.color = rgba(core(this.currentColor())); }
    else { d.textContent = `+${fmt(total)}`; d.style.color = rgba(C.GOLD); }
    if (!lbl && mult > 1) this.deltaTimer = setTimeout(() => { d.textContent = `= +${fmt(total)}`; d.style.color = rgba(C.GOLD); punch(d, 1.4); punch(this.scoreValue, 1.12); }, 260);
    this.deltaAnim = d.animate([{ opacity: 1, translate: '0 0' }, { opacity: 1, translate: '0 0', offset: 900 / 1300 }, { opacity: 0, translate: '0 -10px' }], { duration: 1300, fill: 'forwards' });
  }
  showNearMiss(text) {
    this.nearMiss.textContent = text;
    if (this.nearAnim) this.nearAnim.cancel();
    this.nearAnim = this.nearMiss.animate([{ opacity: 1 }, { opacity: 1, offset: 1100 / 1600 }, { opacity: 0 }], { duration: 1600, fill: 'forwards' });
  }
  setDim(to) { this.dim.style.opacity = to; }
  applyLevel(lv) {
    this.level = lv;
    const c = this.currentColor(), bg = this.background;
    if (this.fever.active) { bg.setTheme(C.GOLD); bg.setSpeed(2.8); bg.setAutoPulse(FEVER_BEAT); }
    else { bg.setTheme(c); bg.setRainbow(lv >= 4); bg.setSpeed(0.5 + lv * 0.55); bg.setAutoPulse([0, 0, 0.5, 0.35][lv] ?? 0.35); }
    this.typedText.style.color = rgba(core(c)); this.typedText.style.textShadow = glow(c, 10 + lv * 3);
    this.kanaDone.style.color = rgba(core(c)); this.kanaDone.style.textShadow = glow(c, 8);
    this.displayText.style.textShadow = glow(c, 16 + lv * 4);
    this.scoreValue.style.color = rgba(core(c)); this.scoreValue.style.textShadow = glow(c, 14);
    if (this.lastTickSecond > 10) this.timeValue.style.textShadow = glow(c, 16);
    this.comboValue.style.fontSize = (76 + lv * 10) + 'px';
    this.colorCard();
    recolor(this.frameEl.brackets, this.fever.active ? C.GOLD : c);
    this.segColor = null;
    this.wordBox.style.transform = `scale(${this.wordScale()})`;
  }
  currentColor() { return this.level >= 4 ? rainbow(this.clock) : comboColor(this.level); }
  wordScale() { return 1 + this.level * 0.04; }
  typedEndPoint() {
    const has = this.typedText.textContent.length > 0, r = centerOf(has ? this.typedText : this.nextChar);
    return { x: has ? r.r : r.l, y: r.y };
  }
  dispose() {
    clearTimeout(this.endTimer); clearTimeout(this.missTimer); clearTimeout(this.breakTimer); clearTimeout(this.deltaTimer); clearTimeout(this.timeColorTimer);
    this.timers = [];
    this.sound.stop(Sfx.RISER); this.sound.stopFeverLoop(); this.sound.playBgm(Bgm.NONE);
  }
  // テスト用
  debugGuide() { return this.judge ? this.judge.remaining() : ''; }
  debugForceBonus(tier) { this.lottery.forceNext(true, tier, tier); }
}
