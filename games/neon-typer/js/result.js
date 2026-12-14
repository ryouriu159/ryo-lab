// 結果画面（Java版 ResultScene の移植）。数字のカウントアップ → ランクを叩きつける → XP → 記録・実績、の順に見せる。
import { W, H, C, LINE, rgba, core, glow, boxGlow, el, at, label, spaced, hudFrame, glassPanel, punch, centerOf, rainbow, hex, NeonBackground, EffectManager, baseRoot } from './ui.js';
import { Sfx, Bgm } from './sound.js';
import { GameMode, Rule } from './model.js';
import { PlayerProfile } from './store.js';
import { action, txt, ruleName } from './scenes.js?v=practice2';

const RIGHT_X = 600, RIGHT_W = W - 96 - RIGHT_X, TILE_GAP = 16, SMALL_W = (RIGHT_W - TILE_GAP * 2) / 3;
const fmt = (n) => Math.round(n).toLocaleString('en-US');

export class ResultScene {
  constructor(app, result) {
    this.app = app; this.sound = app.sound; this.result = result; const T = app.t, r = result;
    if (!r.practice) {
      this.previousBest = app.highScores.getBest(r.mode, r.difficulty, r.rule);
      this.newRecord = app.highScores.submit(r);
      this.gain = app.profile.addResult(r);
      this.xpBefore = app.profile.xp - this.gain.xpGained;
      this.shownLevel = this.gain.levelBefore;
      this.unlocked = app.stats.record(r, app.profile.level);
    }
    this.steps = []; this.stepIndex = 0; this.stepTime = 0; this.stepStarted = false; this.speed = 3; this.clock = 0; this.lastCountSound = 0; this.finished = false;
    this.background = new NeonBackground(); this.effects = new EffectManager();
    const layer = this.layer = el('div', 'layer');
    const rc = this.rankColor();
    // 左：ランク
    const left = at(el('div', 'col'), 96, 70);
    this.rankText = txt(r.rank, 'dispi rank', 330, core(rc), { textShadow: glow(rc, 46), opacity: 0 });
    this.rankCaption = el('div', 'col', null, { gap: '2px', opacity: 0, marginTop: '-60px', marginLeft: '10px' });
    const word = { S: 'LEGENDARY', A: 'EXCELLENT', B: 'GREAT' }[r.rank] || 'KEEP GOING';
    const wordJp = { S: T('伝説級のタイピング。', 'Legendary typing.'), A: T('かなりの腕前。S まであと少し。', 'Seriously good. S is close.'), B: T('いい調子。コンボをつなごう。', 'Nice pace. Keep that combo going.') }[r.rank] || T('まずは正確さから。次はもっと光る。', "Accuracy first. You'll shine next time.");
    this.rankCaption.append(txt(word, 'dispi', 30, C.WHITE), txt(wordJp, 'jpl', 15, rgba(C.TEXT, 0.65)), txt(this.rankGapText(), 'jp', 16, core(C.GOLD), { textShadow: glow(C.GOLD, 8), marginTop: '8px' }));
    left.append(label('RANK', C.CYAN), this.rankText, this.rankCaption);
    layer.append(left);
    // 右：数字
    const modeName = r.mode === GameMode.JAPANESE ? 'JAPANESE' : 'ENGLISH', rn = ruleName(r.rule, r.practice);
    const head = el('div', 'col');
    head.append(label(r.practice ? 'TRAINING' : 'STEP 03', C.CYAN), txt('RESULT', 'dispi', 56, C.WHITE, { textShadow: glow(C.CYAN, 16) }), label(`${modeName} / ${r.difficulty.label} / ${rn}`));
    const scoreTile = this.tile('SCORE', r.score, fmt, C.CYAN, RIGHT_W, 76, 1);
    const row = el('div', 'row', null, { gap: TILE_GAP + 'px' });
    row.append(this.tile('WPM', r.wpm, (v) => v.toFixed(1), C.GREEN, SMALL_W, 40, Math.min(1, r.wpm / 100)),
      this.tile('ACCURACY', r.accuracy, (v) => v.toFixed(1) + '%', C.MAGENTA, SMALL_W, 40, r.accuracy / 100),
      this.tile('MAX COMBO', r.maxCombo, (v) => String(Math.round(v)), C.GOLD, SMALL_W, 40, Math.min(1, r.maxCombo / 100)));
    const detail = label(`WORDS ${r.wordsCompleted}     KEYS ${r.correctKeys}     MISS ${r.missKeys}` + (r.jackpots > 0 ? `     BONUS ${r.jackpots}` : '') + (r.rule.endless ? `     TIME ${Math.round(r.elapsedSeconds)}s` : ''));
    detail.style.whiteSpace = 'pre'; detail.style.fontSize = '12px';
    const weak = txt(this.weakKeysText(), 'jp', 14, rgba(C.TEXT, 0.75));
    const right = at(el('div', 'col'), RIGHT_X, 70);
    right.style.gap = '11px'; right.style.width = RIGHT_W + 'px';
    right.append(head, scoreTile, row, detail, weak);
    layer.append(right);
    if (r.practice) {
      right.append(txt(T('練習では自己ベストと経験値は更新されません。', 'Practice does not change records or XP.'), 'jpl', 16, C.CYAN));
    } else {
      this.xpLevel = txt('', 'dispi', 22, C.WHITE, { transformOrigin: 'left center' });
      this.xpGain = label('+' + this.gain.xpGained + ' XP', C.CYAN);
      const xpHead = el('div', 'row between'); const xl = el('div', 'row', null, { gap: '12px' }); xl.append(label('PLAYER'), this.xpLevel); xpHead.append(xl, this.xpGain);
      const xpBar = el('div', 'bar', null, { width: RIGHT_W + 'px', height: '4px' }); this.xpFill = el('div', 'fill', null, { height: '4px', background: rgba(C.CYAN), boxShadow: boxGlow(C.CYAN, 8) }); xpBar.append(this.xpFill);
      this.unlockText = txt('', 'jp', 14, core(C.GOLD), { minHeight: '18px' });
      this.xpBox = el('div', 'col', null, { gap: '6px', opacity: 0 }); this.xpBox.append(xpHead, xpBar, this.unlockText);
      this.setXp(this.xpBefore);
      right.append(this.xpBox);
      this.badge = el('div', 'dispi badge', 'NEW RECORD!', { opacity: 0, boxShadow: boxGlow(C.GOLD, 26) });
      const best = Math.max(this.previousBest, r.score);
      this.bestText = txt(r.score < best ? T(`BEST  ${fmt(best)}   あと ${fmt(best - r.score)}`, `BEST  ${fmt(best)}   ${fmt(best - r.score)} TO GO`) : `BEST  ${fmt(best)}`, 'disp', 20, rgba(C.TEXT, 0.7), { opacity: 0, whiteSpace: 'pre' });
      const slot = at(el('div', 'stack'), RIGHT_X, H - 118);
      slot.append(this.badge, this.bestText);
      layer.append(slot);
    }
    const actions = at(el('div', 'col result-actions'), 96, 491);
    const rowActions = el('div', 'row');
    if (r.retryWords.length) {
      const n = r.retryWords.length;
      rowActions.append(action('R', T(`ミスした${n}語を復習`, `Review ${n} word${n === 1 ? '' : 's'}`), () => this.review()));
    }
    rowActions.append(action('ESC', T('選択画面へ', 'Select mode'), () => app.showDifficulty()));
    actions.append(action('ENTER', T('もう一度', 'Play again'), () => this.retry(), true), rowActions);
    layer.append(actions);
    const speedNote = txt(T(`1分あたり ${Math.round(r.wpm * 5)} 打鍵成功  /  5打鍵 = 1 WPM`,
      `${Math.round(r.wpm * 5)} correct keys/min  /  5 keys = 1 WPM`), 'jpl', 15, C.TEXT);
    if (r.practice) right.append(speedNote,
      action('S', T('同じ難易度で60秒に挑戦', 'Play a ranked 60 seconds'), () => this.sprint()));
    else layer.append(at(speedNote, RIGHT_X + 295, H - 108));
    this.toasts = at(el('div', 'col'), W - 96 - 320, 64); Object.assign(this.toasts.style, { width: '320px', alignItems: 'flex-end', gap: '8px' });
    layer.append(this.toasts);
    this.frameEl = hudFrame(C.CYAN, 'NEON//TYPER', '03 / RESULT', `${modeName} / ${r.difficulty.label} / ${rn}`, 'ENTER = RETRY   ESC = MENU');
    this.root = baseRoot(this.background, this.effects, this.frameEl, layer);
    this.effects.setShakeTarget(layer);
    this.background.setTheme(hex('#b14cff')); this.background.setSpeed(0.35); this.background.setGridAlpha(0.6);
    this.buildRankSteps();
    this.root.addEventListener('pointerdown', (e) => { if (!e.target.closest('.action')) if (!this.finished) this.speed = 8; });
  }
  tile(name, target, format, color, width, size, ratio) {
    const v = txt(format(0), 'disp', size, core(color), { textShadow: glow(color, 14), transformOrigin: 'left center' });
    const bar = el('div', 'bar', null, { width: (width - 40) + 'px', height: '3px' }), fill = el('div', 'fill', null, { height: '3px', background: rgba(color), boxShadow: boxGlow(color, 8) });
    bar.append(fill);
    const body = el('div', 'col', null, { gap: '4px', padding: '16px 20px 18px' }); body.append(label(name), v, bar);
    const tile = el('div', 'stack', null, { width: width + 'px', opacity: 0 }); tile.append(glassPanel(), body);
    this.steps.push({
      d: 0.85,
      start: () => { tile.style.opacity = 1; tile.style.transform = 'translateY(16px)'; this.sound.play(Sfx.SELECT); },
      prog: (t) => {
        const e = 1 - Math.pow(1 - t, 3);
        tile.style.transform = `translateY(${16 * (1 - Math.min(1, t * 4))}px)`;
        v.textContent = format(target * e); fill.style.width = ((width - 40) * ratio * e) + 'px';
        if (this.clock - this.lastCountSound > 0.045 && t < 1) { this.lastCountSound = this.clock; this.sound.play(Sfx.COUNTUP, 0.5); }
      },
      end: () => {
        v.textContent = format(target); punch(v, 1.25, 220); this.sound.play(Sfx.COUNT, 0.7);
        const p = centerOf(v); this.effects.sparkle(p.x, p.y, color, 24); this.background.kick(0.4);
      },
    });
    this.steps.push({ d: 0.15 });
    return tile;
  }
  buildRankSteps() {
    const rc = this.rankColor(), r = this.result;
    this.steps.push({ d: 0.3 });
    this.steps.push({
      d: 0.28,
      start: () => { this.rankText.style.opacity = 0; },
      prog: (t) => { const s = 3.2 - 2.2 * t * t; this.rankText.style.transform = `scale(${s})`; this.rankText.style.opacity = Math.min(1, t * 2); },
      end: () => {
        this.rankText.style.transform = 'scale(1)'; this.rankCaption.style.opacity = 1;
        this.sound.play(Sfx.SLAM, 1.0); this.effects.shake(26); this.effects.flash(rc, 0.8, 380);
        const p = centerOf(this.rankText);
        this.effects.shockwave(p.x, p.y, rc, 700, 0.8); this.effects.shockwave(p.x, p.y, C.WHITE, 400, 0.5); this.effects.burst(p.x, p.y, rc, 160, 1100);
        this.background.setTheme(rc); this.background.kick(1.3);
        if (r.rank === 'S') this.background.setRainbow(true);
      },
    });
    if (r.practice) {
      this.steps.push({ d: 0.15, end: () => { this.finished = true; } });
      return;
    }
    this.steps.push({ d: 0.45 });
    this.steps.push({
      d: 1.1,
      start: () => { this.xpBox.style.opacity = 1; },
      prog: (t) => {
        this.setXp(Math.round(this.xpBefore + this.gain.xpGained * (1 - Math.pow(1 - t, 2))));
        if (this.clock - this.lastCountSound > 0.06 && t < 1) { this.lastCountSound = this.clock; this.sound.play(Sfx.COUNTUP, 0.35); }
      },
      end: () => this.setXp(this.xpBefore + this.gain.xpGained),
    });
    this.steps.push({
      d: 0.6,
      start: () => {
        if (this.newRecord) {
          this.badge.style.opacity = 1; punch(this.badge, 1.8, 220); this.sound.play(Sfx.RECORD);
          this.effects.confetti(200, H, 150, 1100); this.effects.confetti(W - 200, H, 150, 1100);
          this.effects.flash(C.GOLD, 0.6, 400); this.background.setAutoPulse(0.45);
        } else this.bestText.style.opacity = 1;
        this.showAchievements();
      },
      end: () => { this.finished = true; },
    });
  }
  start() {}
  bgm() { return Bgm.MENU; }
  frame(dt) {
    this.clock += dt; this.background.update(dt); this.effects.update(dt);
    if (this.toastUntil && this.clock >= this.toastUntil) { this.toasts.replaceChildren(); this.toastUntil = 0; }
    if (this.stepIndex < this.steps.length) {
      const s = this.steps[this.stepIndex];
      if (!this.stepStarted) { s.start?.(); this.stepStarted = true; }
      this.stepTime += dt * this.speed;
      const t = Math.min(1, this.stepTime / s.d);
      s.prog?.(t);
      if (t >= 1) { s.end?.(); this.stepIndex++; this.stepTime = 0; this.stepStarted = false; }
    }
    if (this.result.rank === 'S' && +this.rankText.style.opacity > 0) {
      const c = rainbow(this.clock); this.rankText.style.color = rgba(core(c)); this.rankText.style.textShadow = glow(c, 46);
    }
    if (this.newRecord && +this.badge.style.opacity > 0 && this.finished !== null) {
      this.badge.style.filter = `brightness(${0.75 + 0.25 * Math.abs(Math.sin(this.clock * 5))})`;
      if (Math.random() < dt * 4) this.effects.confetti(Math.random() * W, H + 10, 25, 900);
    }
  }
  weakKeysText() {
    const m = this.result.keyMiss, T = this.app.t, keys = [];
    if (m) {
      for (let c = 33; c < 127; c++) if (m[c]) keys.push(c);
      keys.sort((a, b) => m[b] - m[a]);
    }
    if (!keys.length) return this.result.correctKeys ? T('ミスなし。', 'No mistakes.') : T('入力なし。', 'No input.');
    return T('間違えやすかったキー： ', 'MOST MISSED KEYS: ') + keys.slice(0, 3).map((c) => `${String.fromCharCode(c).toUpperCase()} ×${m[c]}`).join('   ');
  }
  showAchievements() {
    if (!this.unlocked.length) return;
    this.toastUntil = this.clock + 3.5;
    this.sound.play(Sfx.LEVELUP, 0.7);
    const lang = this.app.settings.lang;
    this.unlocked.slice(0, 3).forEach((a) => {
      const chip = el('div', 'col toast'); chip.append(label(this.app.t('実績解除', 'ACHIEVEMENT'), C.GOLD), txt('★ ' + a.title(lang), 'jp', 16, C.WHITE));
      this.toasts.append(chip); punch(chip, 1.3, 220);
    });
    if (this.unlocked.length > 3) this.toasts.append(label(`+${this.unlocked.length - 3} MORE`, C.GOLD));
  }
  setXp(xp) {
    const lv = PlayerProfile.levelOf(xp), from = PlayerProfile.xpForLevel(lv), to = PlayerProfile.xpForLevel(lv + 1);
    this.xpLevel.textContent = 'LV ' + lv;
    this.xpFill.style.width = (RIGHT_W * (xp - from) / (to - from)) + 'px';
    if (lv > this.shownLevel) {
      this.shownLevel = lv;
      this.sound.play(Sfx.LEVELUP); punch(this.xpLevel, 1.8, 220); this.effects.flash(C.CYAN, 0.6, 400);
      const p = centerOf(this.xpLevel); this.effects.sparkle(p.x, p.y, C.CYAN, 40); this.effects.shockwave(p.x, p.y, C.CYAN, 260, 0.5);
      this.xpGain.textContent = spaced('LEVEL UP!'); this.xpGain.style.color = rgba(core(C.GOLD));
      const u = this.gain.unlocked;
      if (u) this.unlockText.textContent = this.app.t(`UNLOCK  打鍵音「${u.label}」— 選択画面の K キーで切り替え`, `UNLOCKED  key sound "${u.label}" — press K on the select screen`);
    }
  }
  rankGapText() {
    const r = this.result, g = r.difficulty.nextRankGap(r.wpm, r.accuracy), T = this.app.t;
    if (!g) return T('最高ランク。次はスコア更新を狙え。', 'Top rank. Now go for a new high score.');
    let s = T(`${g.nextRank} まで あと `, `TO RANK ${g.nextRank}: `);
    if (g.wpmShort > 0) s += `+${g.wpmShort.toFixed(1)} WPM`;
    if (g.wpmShort > 0 && g.accuracyShort > 0) s += T(' ＋ ', ' AND ');
    if (g.accuracyShort > 0) s += T(`正確率 +${g.accuracyShort.toFixed(1)}%`, `+${g.accuracyShort.toFixed(1)}% ACCURACY`);
    return s;
  }
  rankColor() { return { S: C.GOLD, A: C.MAGENTA, B: C.CYAN }[this.result.rank] || hex('#8899bb'); }
  retry() {
    const r = this.result;
    this.sound.play(Sfx.CONFIRM);
    this.app.showGame(r.mode, r.difficulty, r.rule, r.practice);
  }
  review() {
    const r = this.result;
    if (r.retryWords.length) this.app.showGame(r.mode, r.difficulty, Rule.SPRINT, { kind: 'review', words: r.retryWords });
  }
  sprint() {
    const r = this.result;
    if (r.practice) this.app.showGame(r.mode, r.difficulty, Rule.SPRINT);
  }
  onKey(e) {
    switch (e.code) {
      case 'Enter': case 'Space': case 'NumpadEnter': this.retry(); break;
      case 'KeyR': this.review(); break;
      case 'KeyS': this.sprint(); break;
      case 'Escape': this.app.showDifficulty(); break;
    }
  }
  onFocusLost() {}
  dispose() {}
}
