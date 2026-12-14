// タイトル・注意・遊び方・選択・設定・記録・クレジット画面（Java版 ui パッケージの移植）
import { W, H, C, LINE, rgba, mix, core, glow, boxGlow, el, at, neon, setNeon, label, spaced, hudFrame, glassPanel, punch, NeonBackground, EffectManager, baseRoot, tierColor, hsb } from './ui.js';
import { Sfx, Bgm } from './sound.js';
import { GameMode, RULES, Rule, DIFFICULTIES, TIERS, Tier, KEY_SOUNDS, ACHIEVEMENTS } from './model.js';
import { PlayStats } from './store.js';

export const VERSION = '1.1.0';
const txt = (s, cls, size, color, extra) => { const e = el('div', cls, s); e.style.fontSize = size + 'px'; if (color) e.style.color = typeof color === 'string' ? color : rgba(color); if (extra) Object.assign(e.style, extra); return e; };
export { txt };
export const ruleName = (r, practice) => practice
  ? (practice.kind === 'review' ? 'REVIEW / 30 SEC' : 'PRACTICE / 30 SEC')
  : ({ SPRINT: '60 SEC', ENDLESS: 'ENDLESS', WEAK_KEYS: 'WEAK KEYS' })[r.id];

/** 1コマごとに背景・演出を動かす共通の画面 */
export class BaseScreen {
  constructor(app, theme, topRight, bottomLeft, bottomRight) {
    this.app = app; this.sound = app.sound; this.clock = 0;
    this.background = new NeonBackground(); this.effects = new EffectManager();
    this.layer = el('div', 'layer');
    this.frameEl = hudFrame(C.CYAN, 'NEON//TYPER', topRight, bottomLeft, bottomRight);
    this.root = baseRoot(this.background, this.effects, this.frameEl, this.layer);
    this.background.setTheme(theme); this.background.setSpeed(0.35); this.background.setGridAlpha(0.45);
  }
  header(step, title, sub) {
    const box = at(el('div', 'col'), 96, 64); box.style.gap = '2px';
    const t = txt(title, 'dispi', 56, C.WHITE, { textShadow: glow(C.CYAN, 16) });
    box.append(label(step, C.CYAN), t);
    if (sub) box.append(txt(sub, 'jpl', 15, rgba(C.TEXT, 0.65)));
    return box;
  }
  frame(dt) { this.clock += dt; this.background.update(dt); this.effects.update(dt); this.tick(dt); }
  tick() {}
  start() {}
  onKey() {}
  onFocusLost() {}
  bgm() { return Bgm.MENU; }
  dispose() {}
}

// ---------------------------------------------------------------
export function action(key, title, click, primary = false) {
  const button = el('button', 'action jp' + (primary ? ' primary' : ''));
  button.type = 'button';
  button.append(el('span', 'disp', key), el('span', '', title));
  button.onclick = click;
  return button;
}

export class WarningScene extends BaseScreen {
  constructor(app) {
    super(app, [0x59, 0x32, 0xe3], 'DESKTOP / KEYBOARD', 'F11 = FULLSCREEN', 'ESC = MENU');
    const T = app.t;
    this.background.setSun(true, 940);
    this.background.setGridAlpha(0.65); this.background.setSpeed(0.18);
    const intro = at(el('div', 'col launch-intro'), 92, 100);
    const logo = el('h1', 'dispi', 'NEON');
    logo.append(el('span', '', '//TYPER'));
    intro.append(label('KEYBOARD   /   TYPING ACTION', C.CYAN), logo,
      txt(T('光る文字を、キーボードで。', 'Type the highlighted letters.'), 'jp', 27, C.WHITE),
      txt(T('ミスせずにつなぐと、スコアの倍率が上がります。', 'Keep your combo going to multiply your score.'), 'jpl', 17, C.TEXT));
    const controls = at(el('div', 'col launch-panel'), 698, 96);
    this.japanese = !app.en;
    const language = el('div', 'row launch-language');
    const hint = el('div', 'jpl');
    const choose = (jp) => {
      this.japanese = jp;
      ja.setAttribute('aria-pressed', String(jp));
      en.setAttribute('aria-pressed', String(!jp));
      hint.textContent = jp ? T('「し」は shi でも si でも正解。半角英数で入力。', 'Use romaji. Both shi and si work for し.')
        : T('英単語をそのまま入力。大文字と小文字は区別しません。', 'Type the English word. Upper or lower case is fine.');
    };
    const ja = action('JP', T('ローマ字', 'Romaji'), () => choose(true));
    const en = action('EN', T('英単語', 'English'), () => choose(false));
    choose(this.japanese);
    language.append(ja, en);
    const pocket = el('a', 'jp', T('スマホでフリック入力  ↗', 'Play on mobile with Pocket  ↗'));
    pocket.href = './pocket/'; pocket.id = 'pocket-link';
    controls.append(label('QUICK PLAY    /    EASY', C.CYAN), language, hint,
      action('ENTER', T('30秒で腕試し', 'Try 30 seconds'), () => this.play(), true),
      txt(T('最初の1打から計測。練習の記録は残りません。', 'Starts on your first key. Practice scores are unsaved.'), 'jpl', 15, C.TEXT),
      action('ESC', T('通常プレイ・設定・記録', 'Full game, settings & records'), () => app.showTitle()), pocket);
    const note = at(el('div', 'launch-note'), 92, 506);
    const description = T('ごくまれに、強い光の刺激や点滅を見ることで、筋肉のけいれんや\n意識の喪失などを起こす人がいます。こうした経験がある方は、\nプレイする前に必ず医師に相談してください。\nプレイ中にめまい・吐き気・けいれんなどを感じたら、すぐにやめてください。',
        'A very small percentage of people may experience seizures when exposed to\nflashing lights or patterns. If you have a history of epilepsy or seizures,\nconsult a doctor before playing. Stop playing immediately if you feel\ndizzy, nauseous, or experience any involuntary movements.');
    const toggle = action('FX', '', () => {
      app.settings.set('reduceFlashes', !app.settings.reduceFlashes);
      app.applySettings(); update();
    });
    const update = () => {
      toggle.setAttribute('aria-pressed', String(app.settings.reduceFlashes));
      toggle.lastChild.textContent = T('点滅を減らす', 'Reduce flashes') + (app.settings.reduceFlashes ? '  ON' : '  OFF');
    };
    update();
    note.append(txt(T('光の点滅についてのご注意', 'PHOTOSENSITIVITY WARNING'), 'jp', 16, C.GOLD),
      el('div', 'jpl', description.replace(/\n/g, app.en ? ' ' : '')), toggle);
    this.layer.append(intro, controls, note);
  }
  play() { this.app.showTrial(this.japanese ? GameMode.JAPANESE : GameMode.ENGLISH); }
  onKey(e) {
    if (['Enter','NumpadEnter','Space'].includes(e.code)) this.play();
    if (e.code === 'Escape') this.app.showTitle();
  }
  bgm() { return Bgm.NONE; }
}

// ---------------------------------------------------------------
const TICKER = 'TYPE FAST  //  FEEL EVERYTHING  //  COMBO x5  //  JAPANESE + ENGLISH  //  BONUS WORDS  //  FEVER  //  ';
export class TitleScene extends BaseScreen {
  constructor(app) {
    super(app, [0xb1, 0x4c, 0xff], `v${VERSION}`, 'ENTER = START   H = HOW TO   R = RECORDS   S = SETTINGS', 'F11 = FULLSCREEN   ESC = EXIT');
    const T = app.t, L = this.layer;
    this.background.setSun(true, 930); this.background.setSpeed(0.45); this.background.setAutoPulse(0.6); this.background.setGridAlpha(1);
    const left = at(el('div', 'col'), 96, 96);
    const logo = el('div', 'logo');
    const layer = (c) => { const t = el('div', 'dispi logo-l', null); t.innerHTML = 'NEON<br>//TYPER'; t.style.color = rgba(c); return t; };
    this.tMag = layer(C.MAGENTA); this.tCyan = layer(C.CYAN); this.tMain = layer(C.WHITE);
    this.tMag.style.mixBlendMode = 'screen'; this.tCyan.style.mixBlendMode = 'screen';
    this.tMain.style.textShadow = glow(C.CYAN, 30); this.tMain.style.position = 'relative';
    logo.append(this.tMag, this.tCyan, this.tMain);
    const cta = el('div', 'cta row'); cta.append(txt('PRESS ENTER', 'disp', 20, C.WHITE), txt('→', 'disp', 20, C.CYAN));
    this.cta = cta;
    const chip = (k, l) => { const h = el('div', 'row chip'); h.append(el('span', 'kcap disp', k), txt(l, app.en ? 'disp' : 'jp', 13, rgba(C.TEXT, 0.75))); h.dataset.key = k; return h; };
    const menu = el('div', 'row'); menu.style.gap = '10px';
    menu.append(chip('T', T('30秒練習', 'PRACTICE')), chip('H', T('遊び方', 'HOW TO PLAY')), chip('R', T('記録', 'RECORDS')), chip('S', T('設定', 'SETTINGS')), chip('ESC', T('サイトへ', 'BACK TO SITE')));
    const ctaRow = el('div', 'row'); ctaRow.style.gap = '28px'; ctaRow.append(cta, menu);
    left.append(label(`01 — TYPING ACTION — v${VERSION}`, C.CYAN), el('div', null, null, { height: '18px' }), logo, el('div', null, null, { height: '26px' }),
      txt(T('打鍵が、光になる。', 'Every keystroke becomes light.'), app.en ? 'dispi' : 'jp', 30, C.TEXT), el('div', null, null, { height: '6px' }),
      txt(T('打って、つないで、光らせろ。', 'Type it. Chain it. Light it up.'), 'jpl', 16, rgba(C.TEXT, 0.6)), el('div', null, null, { height: '30px' }), ctaRow);
    L.append(left);
    const specs = at(el('div', 'col'), W - 96 - 240, 470); specs.style.gap = '8px';
    for (const [l, v] of [['MODES', '02'], ['RULES', '03'], ['LEVELS', '03'], ['MAX MULTIPLIER', 'x10']]) {
      const r = el('div', 'row spec'); r.append(label(l), txt(v, 'disp', 18, C.TEXT)); specs.append(r);
    }
    L.append(specs);
    const tp = at(el('div', 'ticker'), 25, H - 24 - 40);
    this.ticker = txt(TICKER.repeat(4), 'mono', 14, rgba(C.TEXT, 0.45), { whiteSpace: 'pre' });
    tp.append(this.ticker); L.append(tp);
    this.glitchTimer = 1.2; this.glitchLeft = 0; this.sparkleTimer = 0;
    cta.addEventListener('click', () => this.next());
    menu.addEventListener('click', (e) => { const k = e.target.closest('.chip')?.dataset.key; if (k) this.onKey({ code: k === 'ESC' ? 'Escape' : 'Key' + k }); });
  }
  start() { const probe = txt(TICKER, 'mono', 14, null, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre' }); this.layer.append(probe); this.tickerWidth = probe.offsetWidth || 900; probe.remove(); }
  tick(dt) {
    const c = this.clock;
    this.glitchTimer -= dt;
    if (this.glitchTimer <= 0) { this.glitchLeft = 0.16; this.glitchTimer = 1.4 + Math.random() * 2.6; }
    const tr = (e, x, y = 0) => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
    if (this.glitchLeft > 0) {
      this.glitchLeft -= dt;
      tr(this.tMag, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 8); tr(this.tCyan, (Math.random() - 0.5) * 30); tr(this.tMain, (Math.random() - 0.5) * 8);
    } else { tr(this.tMag, -4 + Math.sin(c * 2) * 2); tr(this.tCyan, 4 - Math.sin(c * 2) * 2); tr(this.tMain, 0); }
    this.cta.style.opacity = 0.55 + 0.45 * Math.abs(Math.sin(c * 2.6));
    this.ticker.style.transform = `translateX(${-((c * 40) % (this.tickerWidth || 900))}px)`;
    this.sparkleTimer -= dt;
    if (this.sparkleTimer <= 0) { this.sparkleTimer = 0.3; this.effects.sparkle(780 + Math.random() * 300, 200 + Math.random() * 160, Math.random() < 0.5 ? C.GOLD : C.MAGENTA, 5); }
  }
  next() {
    this.sound.play(Sfx.CONFIRM);
    this.app.showDifficulty();
  }
  onKey(e) {
    const a = this.app;
    switch (e.code) {
      case 'Enter': case 'Space': case 'NumpadEnter': this.next(); break;
      case 'KeyT': a.showWarning(); break;
      case 'KeyH': this.sound.play(Sfx.CONFIRM); a.showHowTo(() => a.showTitle()); break;
      case 'KeyR': this.sound.play(Sfx.CONFIRM); a.showStats(); break;
      case 'KeyS': this.sound.play(Sfx.CONFIRM); a.showSettings(); break;
      case 'Escape': a.quit(); break;
    }
  }
}

// ---------------------------------------------------------------
export class HowToScene extends BaseScreen {
  constructor(app, then) {
    super(app, [0x1f, 0x6b, 0xff], 'HOW TO PLAY', app.t('←→ ページ   ENTER 次へ', '←→ PAGE   ENTER NEXT'), app.t('ESC = とばす', 'ESC = SKIP'));
    const T = app.t; this.then = then; this.done = false;
    this.layer.append(this.header('HOW TO PLAY', T('遊び方', 'HOW TO PLAY')));
    const page = (title, body, visual) => {
      const v = el('div', 'col'); v.style.gap = '22px';
      v.append(txt(title, app.en ? 'dispi' : 'jp', app.en ? 34 : 30, C.WHITE, { textShadow: glow(C.CYAN, 10) }),
        txt(body, 'jpl pre', 18, rgba(C.TEXT, 0.85), { lineHeight: '1.9', maxWidth: (W - 200) + 'px' }));
      if (visual) v.append(visual);
      return v;
    };
    const sample = el('div', 'col howto-card'); sample.append(txt('寿司', 'jp', 44, C.WHITE));
    const line = el('div', 'row mono'); line.style.fontSize = '34px';
    line.append(el('span', null, 'sus', { color: rgba(core(C.CYAN)) }), el('span', null, 'h', { color: '#fff', textDecoration: 'underline' }), el('span', null, 'i', { color: rgba(C.TEXT, 0.35) }));
    sample.append(line);
    const tiers = el('div', 'row'); tiers.style.gap = '12px';
    const chance = [T('ボーナスなし', 'no bonus'), T('まれ', 'rare'), T('ときどき', 'sometimes'), T('約7割', 'about 70%'), T('確定', 'guaranteed'), T('確定＋特大', 'guaranteed + huge')];
    for (const t of TIERS) {
      const c = tierColor(t, t.ordinal * 0.4), w = t === Tier.WHITE;
      const chip = el('div', 'col center tierchip', null, { background: rgba(c, w ? 0.04 : 0.16), borderColor: rgba(c, w ? 0.3 : 1) });
      chip.append(txt(w ? '—' : '★'.repeat(t.rank), 'jp', 13, core(c)), txt(w ? 'NORMAL' : t.caption, 'disp', 15, C.WHITE), txt(chance[t.ordinal], 'jpl', 13, rgba(C.TEXT, 0.7)));
      tiers.append(chip);
    }
    const fever = el('div', 'row'); fever.style.gap = '14px';
    for (const [a, b] of [['BONUS!!', T('キュイン＋光', 'chime + flash')], ['FEVER!!', T('10秒 スコア×2', '10 sec, score ×2')], ['FEVER EXTEND!!', T('FEVER 中のボーナスで延長', 'extend with another bonus')], ['SUPER BONUS!!', T('虹の単語。背景が虹色になる', 'rainbow word, sky turns rainbow')]]) {
      const v = el('div', 'col feverchip'); v.append(neon(a, 'dispi', C.GOLD, 10), txt(b, 'jpl', 14, rgba(C.TEXT, 0.75))); v.firstChild.style.fontSize = '22px'; fever.append(v);
    }
    this.pages = [
      page(T('1. 打つ', '1. TYPE'), T('画面に出たローマ字を、そのまま打つ。shi / si、tsu / tu など、いつもの打ち方でOK。\n間違えるとコンボが切れる。続けるほど倍率が上がる（10コンボで ×2、25で ×3、50で ×5）。',
        'Type the letters shown on screen. For Japanese, common romaji spellings all work (shi / si, tsu / tu...).\nA miss breaks your combo. Longer combos raise the multiplier (10 = ×2, 25 = ×3, 50 = ×5).'), sample),
      page(T('2. ボーナス単語', '2. BONUS WORDS'), T('単語の枠の色は「ボーナスの出やすさ」。色は 白 → 青 → 緑 → 赤 → 金 → 虹 の順に高い。\n次に出る単語（NEXT）の色が途中で上がることもある。金と虹は必ずボーナス。',
        "A word's color shows its chance of being a BONUS, rising from white → blue → green → red → gold → rainbow.\nColors in the NEXT queue can rise while you type. Gold and rainbow are guaranteed bonuses."), tiers),
      page('3. FEVER', T('ボーナス単語を打ち切ると FEVER。10秒間スコアが ×2 になり、ボーナスも出やすくなる。\nFEVER 中にまたボーナスが出ると延長。演出が出ても手は止めなくていい。そのまま打ち続けよう。',
        'Clear a bonus word to start FEVER: score ×2 for 10 seconds and bonuses come more often.\nAnother bonus during FEVER extends it. Bonus effects never block input, so just keep typing.'), fever),
      page(T('4. コツ', '4. TIPS'), T('・IME（日本語入力）は「半角英数」にしてプレイする\n・Esc で一時停止。別のタブやウィンドウに切り替えても自動で止まる\n・ルールは 60秒 / ENDLESS / 苦手キー練習 の3つ。記録画面で苦手なキーがわかる\n・光の点滅が苦手なら、設定の「点滅を減らす」をオンに\n・記録はこのブラウザに保存される',
        '• Turn your IME off (half-width alphanumeric) before playing\n• Press Esc to pause. The game also pauses when you switch tabs or windows\n• Three rules: 60 SEC / ENDLESS / WEAK KEYS. The RECORDS screen shows your weak keys\n• If flashing bothers you, turn on REDUCE FLASHES in SETTINGS\n• Records are saved in this browser')),
    ];
    this.pageBox = at(el('div'), 96, 190); this.layer.append(this.pageBox);
    const dots = at(el('div', 'row'), 96, 620); dots.style.gap = '10px';
    this.dots = this.pages.map(() => { const d = el('div', 'dot'); dots.append(d); return d; });
    this.layer.append(dots);
    this.show(0);
    app.settings.set('tutorialSeen', true);
    this.root.addEventListener('pointerdown', () => this.onKey({ code: 'Enter' }));
  }
  show(i) {
    this.page = Math.max(0, Math.min(this.pages.length - 1, i));
    this.pageBox.replaceChildren(this.pages[this.page]);
    this.dots.forEach((d, k) => { d.style.background = k === this.page ? rgba(C.CYAN) : LINE; });
  }
  finish() { if (this.done) return; this.done = true; this.sound.play(Sfx.CONFIRM); this.then(); }
  onKey(e) {
    const last = this.page === this.pages.length - 1;
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': if (this.page > 0) { this.show(this.page - 1); this.sound.play(Sfx.SELECT); } break;
      case 'ArrowRight': case 'KeyD': if (!last) { this.show(this.page + 1); this.sound.play(Sfx.SELECT); } break;
      case 'Enter': case 'Space': case 'NumpadEnter': if (!last) { this.show(this.page + 1); this.sound.play(Sfx.SELECT); } else this.finish(); break;
      case 'Escape': this.finish(); break;
    }
  }
}

// ---------------------------------------------------------------
const DIFF_COLORS = [C.CYAN, C.MAGENTA, C.RED], LENGTH_TEXT = ['SHORT', 'MEDIUM', 'LONG'];
const MODES = [GameMode.JAPANESE, GameMode.ENGLISH];
const sel = { mode: 0, diff: 1, rule: 0 }; // Java版と同じく、画面を出入りしても選択を覚えておく
export const keySoundDescription = (k, T) => ({ NEON: T('ネオン', 'Neon'), CHIME: T('チャイム', 'Chime'), BIT8: T('ファミコン風', 'Retro 8-bit'), CRYSTAL: T('クリスタル', 'Crystal'), PACHI: T('玉はじき', 'Metal ball') })[k.id];

export class DifficultyScene extends BaseScreen {
  constructor(app) {
    super(app, C.MAGENTA, '02 / SELECT', '< >  DIFFICULTY   TAB  MODE   R  RULE   K  SOUND', 'ENTER = START   ESC = BACK');
    const T = app.t, L = this.layer, prof = app.profile;
    this.background.setSpeed(0.6); this.background.setAutoPulse(0.75); this.background.setGridAlpha(0.7);
    this.soundChoice = prof.keySound;
    const head = at(el('div', 'col'), 96, 70); head.style.gap = '4px';
    head.append(label('STEP 02', C.CYAN), txt('SELECT MODE', 'dispi', 64, C.WHITE, { textShadow: glow(C.CYAN, 18) }), txt(T('モード・ルール・難易度を選んでください', 'Choose a mode, rule and difficulty'), 'jpl', 15, rgba(C.TEXT, 0.6)));
    L.append(head);
    // ルール
    const ruleRow = at(el('div', 'row'), 96, 200); ruleRow.style.gap = '14px';
    const ruleSeg = el('div', 'row');
    this.ruleSegs = RULES.map((r, i) => { const s = el('div', 'seg disp', ruleName(r), { width: '132px', height: '32px', fontSize: '14px' }); s.onclick = () => { sel.rule = i; this.refresh(true); }; ruleSeg.append(s); return s; });
    this.ruleNote = txt('', 'jpl', 13, rgba(C.TEXT, 0.6));
    ruleRow.append(label('RULE  [ R ]'), ruleSeg, this.ruleNote); L.append(ruleRow);
    // モード
    const modeBox = at(el('div', 'col'), W - 96 - 440, 104); modeBox.style.gap = '8px'; modeBox.style.alignItems = 'flex-end'; modeBox.style.width = '440px';
    const seg = el('div', 'row');
    this.modeSegs = MODES.map((m, i) => { const s = el('div', 'seg jp', m === GameMode.JAPANESE ? T('日本語（ローマ字）', 'JAPANESE') : 'ENGLISH', { width: '220px', height: '48px', fontSize: '17px' }); s.onclick = () => { sel.mode = i; this.refresh(true); }; seg.append(s); return s; });
    modeBox.append(label('MODE   [ TAB ]'), seg); L.append(modeBox);
    // 難易度カード
    const gap = 34, startX = (W - (340 * 3 + gap * 2)) / 2;
    this.cards = DIFFICULTIES.map((d, i) => {
      const card = at(el('div', 'dcard'), startX + i * (340 + gap), 256);
      const frame = el('div', 'dframe'), accent = el('div', 'daccent');
      const body = el('div', 'col dbody'); body.style.gap = '10px';
      const name = txt(d.label, 'dispi', 52, C.WHITE);
      const spec = (l, v) => { const r = el('div', 'row between'); r.append(label(l), txt(v, 'disp', 16, C.TEXT)); return r; };
      const specs = el('div', 'col'); specs.style.gap = '8px';
      specs.append(spec('WORD LENGTH', LENGTH_TEXT[i]), spec('SCORE RATE', 'x' + d.scoreFactor.toFixed(1)), spec('MISS PENALTY', d.missPenalty ? '-30' : 'NONE'));
      const best = txt('0', 'disp', 34, C.TEXT);
      const bestBox = el('div', 'col'); bestBox.append(label('BEST SCORE'), best);
      body.append(label(String(i + 1).padStart(2, '0')), name, txt(app.en ? (d.id === 'HARD' ? 'Long phrases. Misses cost points' : d.descEn) : d.desc, 'jpl', 15, rgba(C.TEXT, 0.75)), el('div', 'hr'), specs, el('div', 'hr'), bestBox);
      card.append(frame, accent, body);
      card.onclick = () => { if (sel.diff === i) this.startGame(); else { sel.diff = i; this.refresh(true); } };
      L.append(card);
      return { card, frame, accent, name, best };
    });
    // レベルと打鍵音
    const bottom = at(el('div', 'row between'), 96, 624); bottom.style.width = (W - 192) + 'px';
    const lvRow = el('div', 'row'); lvRow.style.gap = '12px';
    const bar = el('div', 'bar', null, { width: '140px' }); bar.append(el('div', 'fill', null, { width: (140 * prof.levelProgress()) + 'px', background: rgba(C.CYAN) }));
    lvRow.append(txt('LV ' + prof.level, 'dispi', 24, C.WHITE, { textShadow: glow(C.CYAN, 10) }), bar, label('NEXT ' + prof.xpToNext() + ' XP'));
    const soundRow = el('div', 'row'); soundRow.style.gap = '12px';
    this.soundName = txt('', 'dispi', 22); this.soundNote = txt('', 'jpl', 14);
    soundRow.append(label('KEY SOUND   [ K ]'), this.soundName, this.soundNote);
    soundRow.style.cursor = 'pointer'; soundRow.onclick = () => this.cycleSound();
    bottom.append(lvRow, soundRow); L.append(bottom);
    this.renderSound();
    this.refresh(false);
  }
  refresh(withSound) {
    this.modeSegs.forEach((s, i) => this.segStyle(s, i === sel.mode, C.CYAN, true));
    this.ruleSegs.forEach((s, i) => this.segStyle(s, i === sel.rule, C.GOLD, false));
    const mode = MODES[sel.mode];
    this.cards.forEach((c, i) => {
      const on = i === sel.diff, col = DIFF_COLORS[i];
      Object.assign(c.frame.style, {
        background: `linear-gradient(to bottom, ${on ? rgba(col, 0.2) : 'rgba(20,16,44,0.65)'}, ${on ? 'rgba(6,4,18,0.85)' : 'rgba(6,4,18,0.80)'})`,
        border: `${on ? 1.5 : 1}px solid ${on ? rgba(col) : 'rgba(255,255,255,0.12)'}`, boxShadow: on ? boxGlow(col, 28) : 'none',
      });
      c.accent.style.background = on ? rgba(col) : rgba(col, 0.25);
      c.name.style.color = on ? '#fff' : rgba(C.TEXT, 0.45); c.name.style.textShadow = on ? glow(col, 14) : 'none';
      c.card.style.opacity = on ? 1 : 0.72; c.card.style.transform = `translateY(${on ? -14 : 0}px)`;
      c.best.textContent = this.app.highScores.getBest(mode, DIFFICULTIES[i], RULES[sel.rule]).toLocaleString('en-US');
    });
    const T = this.app.t;
    this.ruleNote.textContent = { SPRINT: T('60秒でどこまで稼げるか', 'Score as much as you can in 60 seconds'), ENDLESS: T('30秒から。打ち切るたびに時間が増える', 'Start with 30s. Each word adds time'), WEAK_KEYS: T('苦手なキーを含む単語が多めに出る', 'More words with your weak keys') }[RULES[sel.rule].id];
    this.background.setTheme(DIFF_COLORS[sel.diff]);
    if (withSound) { this.sound.play(Sfx.SELECT); this.background.kick(0.35); }
  }
  segStyle(s, on, col, glowOn) {
    Object.assign(s.style, { background: on ? rgba(col, 0.9) : 'rgba(0,0,0,0.35)', border: `1.5px solid ${on ? rgba(col) : 'rgba(255,255,255,0.18)'}`, color: on ? rgba(C.BG) : rgba(C.TEXT, 0.6), boxShadow: on && glowOn ? boxGlow(col, 14) : 'none' });
  }
  cycleSound() {
    const i = KEY_SOUNDS.indexOf(this.soundChoice);
    this.soundChoice = KEY_SOUNDS[(i + 1) % KEY_SOUNDS.length];
    if (this.soundChoice.unlockedAt(this.app.profile.level)) {
      this.app.profile.keySound = this.soundChoice;
      for (let k = 0; k < 4; k++) setTimeout(() => this.sound.playKey(this.soundChoice, k, 0), 90 * k + 1);
    } else this.sound.play(Sfx.SELECT);
    this.renderSound();
  }
  renderSound() {
    const k = this.soundChoice, ok = k.unlockedAt(this.app.profile.level), T = this.app.t;
    this.soundName.textContent = k.label;
    this.soundName.style.color = ok ? rgba(core(C.CYAN)) : rgba(C.DIM); this.soundName.style.textShadow = ok ? glow(C.CYAN, 10) : 'none';
    this.soundNote.textContent = ok ? keySoundDescription(k, T) : T(`LV ${k.unlockLevel} で解放`, `Unlocks at LV ${k.unlockLevel}`);
    this.soundNote.style.color = ok ? rgba(C.TEXT, 0.7) : rgba(C.GOLD, 0.8);
  }
  startGame() { this.sound.play(Sfx.CONFIRM); this.app.showGame(MODES[sel.mode], DIFFICULTIES[sel.diff], RULES[sel.rule]); }
  onKey(e) {
    switch (e.code) {
      case 'ArrowLeft': case 'KeyA': sel.diff = (sel.diff + 2) % 3; this.refresh(true); break;
      case 'ArrowRight': case 'KeyD': sel.diff = (sel.diff + 1) % 3; this.refresh(true); break;
      case 'ArrowUp': case 'ArrowDown': case 'Tab': case 'KeyW': case 'KeyS': sel.mode = (sel.mode + 1) % 2; this.refresh(true); break;
      case 'KeyK': this.cycleSound(); break;
      case 'KeyR': sel.rule = (sel.rule + 1) % RULES.length; this.refresh(true); break;
      case 'Enter': case 'Space': case 'NumpadEnter': this.startGame(); break;
      case 'Escape': this.app.showTitle(); break;
    }
  }
}

// ---------------------------------------------------------------
const ITEMS = ['BGM', 'SFX', 'FLASH', 'FULLSCREEN', 'LANGUAGE', 'HOWTO', 'CREDITS', 'BACK'];
export class SettingsScene extends BaseScreen {
  constructor(app, startIndex = 0) {
    super(app, [0x3a, 0x4c, 0xff], 'SETTINGS', app.t('↑↓ 選択   ←→ 変更', '↑↓ SELECT   ←→ CHANGE'), app.t('ESC = もどる', 'ESC = BACK'));
    const T = app.t; this.index = startIndex;
    this.layer.append(this.header('SETTINGS', T('設定', 'SETTINGS')));
    const names = { BGM: T('BGM の音量', 'MUSIC VOLUME'), SFX: T('効果音の音量', 'SFX VOLUME'), FLASH: T('点滅を減らす', 'REDUCE FLASHES'), FULLSCREEN: T('全画面', 'FULLSCREEN'), LANGUAGE: T('言語 / LANGUAGE', 'LANGUAGE / 言語'), HOWTO: T('遊び方を見る', 'HOW TO PLAY'), CREDITS: T('クレジット', 'CREDITS'), BACK: T('もどる', 'BACK') };
    this.helps = {
      BGM: T('メニューとプレイ中の音楽の大きさ。0 で消える。', 'Volume of menu and gameplay music. 0 = off.'),
      SFX: T('打鍵音・ボーナス音などの大きさ。0 で消える。', 'Volume of key sounds and effects. 0 = off.'),
      FLASH: T('画面全体のフラッシュ・揺れ・背景の脈打ちを弱くし、画面の縁のランプを点滅させないようにする。光の点滅が苦手な人におすすめ。', 'Softens full-screen flashes, screen shake and background pulses, and stops the edge lamp from blinking. Recommended if you are sensitive to flashing lights.'),
      FULLSCREEN: T('F11 キーでも切り替えられる。', 'You can also press F11.'),
      LANGUAGE: T('画面の表示言語。単語リストは変わらない。', 'Language of menus and messages. Word lists are not affected.'),
      HOWTO: T('ルール・ボーナスの色の意味・FEVER の説明。', 'Rules, bonus colors and FEVER.'),
      CREDITS: T('フォント・単語データなどのライセンス表記。', 'Fonts, word data and license notices.'),
      BACK: T('タイトルにもどる。', 'Back to the title screen.'),
    };
    const list = at(el('div', 'col'), 96, 190); list.style.gap = '8px';
    this.rows = ITEMS.map((it, i) => {
      const row = el('div', 'row between srow');
      const name = txt(names[it], app.en ? 'disp' : 'jp', app.en ? 20 : 19);
      const value = el('div', 'row'); value.style.gap = '8px';
      row.append(name, value);
      row.onclick = () => { this.index = i; this.change(1); this.refresh(); };
      list.append(row);
      return { row, name, value };
    });
    this.layer.append(list);
    const helpBox = at(el('div', 'col'), 900, 200); helpBox.style.gap = '8px'; helpBox.style.width = '300px';
    this.help = txt('', 'jpl', 15, rgba(C.TEXT, 0.75), { lineHeight: '1.6' });
    helpBox.append(label('INFO', C.CYAN), this.help); this.layer.append(helpBox);
    this.refresh();
  }
  refresh() {
    const s = this.app.settings;
    this.rows.forEach((r, i) => {
      const on = i === this.index;
      Object.assign(r.row.style, { background: on ? rgba(C.CYAN, 0.16) : 'rgba(10,8,28,0.55)', border: `${on ? 1.5 : 1}px solid ${on ? rgba(C.CYAN) : 'rgba(255,255,255,0.10)'}`, boxShadow: on ? boxGlow(C.CYAN, 14) : 'none' });
      r.name.style.color = on ? '#fff' : rgba(C.TEXT, 0.7);
      const vt = (t) => txt(t, 'disp', 18, on ? C.WHITE : rgba(C.TEXT, 0.6));
      const toggle = (v) => { const t = vt(v ? 'ON' : 'OFF'); t.style.color = v ? rgba(core(C.GREEN)) : rgba(C.TEXT, 0.5); return t; };
      const vol = (v) => { const bars = el('div', 'row'); bars.style.gap = '3px'; for (let k = 0; k < 10; k++) bars.append(el('div', null, null, { width: '14px', height: '16px', background: k < v ? (on ? rgba(C.CYAN) : rgba(C.CYAN, 0.6)) : LINE })); const n = vt(String(v)); n.style.width = '36px'; n.style.textAlign = 'right'; return [bars, n]; };
      const it = ITEMS[i];
      const nodes = it === 'BGM' ? vol(s.bgmVolume) : it === 'SFX' ? vol(s.sfxVolume) : it === 'FLASH' ? [toggle(s.reduceFlashes)] : it === 'FULLSCREEN' ? [toggle(this.app.isFullscreen())]
        : it === 'LANGUAGE' ? [vt(this.app.en ? '◀ ENGLISH ▶' : '◀ 日本語 ▶')] : it === 'BACK' ? [vt('ESC')] : [vt('ENTER')];
      r.value.replaceChildren(...nodes);
    });
    this.help.textContent = this.helps[ITEMS[this.index]];
  }
  change(dir) {
    const a = this.app, s = a.settings, it = ITEMS[this.index];
    switch (it) {
      case 'BGM': s.set('bgmVolume', s.bgmVolume + dir); a.applySettings(); break;
      case 'SFX': s.set('sfxVolume', s.sfxVolume + dir); a.applySettings(); this.sound.play(Sfx.WORD); break;
      case 'FLASH': s.set('reduceFlashes', !s.reduceFlashes); a.applySettings(); break;
      case 'FULLSCREEN': a.setFullscreen(!a.isFullscreen()); setTimeout(() => a.current === this && this.refresh(), 300); break;
      case 'LANGUAGE': s.set('lang', s.lang === 'JA' ? 'EN' : 'JA'); a.applySettings(); a.showSettingsAt(this.index); return;
      case 'HOWTO': a.showHowTo(() => a.showSettings()); return;
      case 'CREDITS': a.showCredits(); return;
      case 'BACK': a.showTitle(); return;
    }
    if (it !== 'SFX') this.sound.play(Sfx.SELECT);
  }
  onKey(e) {
    const n = ITEMS.length;
    switch (e.code) {
      case 'ArrowUp': case 'KeyW': this.index = (this.index + n - 1) % n; this.sound.play(Sfx.SELECT); break;
      case 'ArrowDown': case 'KeyS': case 'Tab': this.index = (this.index + 1) % n; this.sound.play(Sfx.SELECT); break;
      case 'ArrowLeft': case 'KeyA': this.change(-1); break;
      case 'ArrowRight': case 'KeyD': case 'Enter': case 'Space': case 'NumpadEnter': this.change(1); break;
      case 'Escape': this.sound.play(Sfx.CONFIRM); this.app.showTitle(); return;
      default: return;
    }
    if (this.app.current === this) this.refresh();
  }
}

// ---------------------------------------------------------------
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm-'];
export class StatsScene extends BaseScreen {
  constructor(app) {
    super(app, [0x00, 0xa3, 0xc4], 'RECORDS', '', app.t('ESC = もどる', 'ESC = BACK'));
    const T = app.t, st = app.stats, L = this.layer;
    L.append(this.header('RECORDS', T('記録', 'RECORDS')));
    const tile = (l, v) => { const b = el('div', 'col stile'); b.append(label(l), txt(v, 'disp', 26, C.WHITE)); return b; };
    const totals = at(el('div', 'row'), 96, 170); totals.style.gap = '14px';
    totals.append(tile(T('プレイ回数', 'PLAYS'), String(st.plays)), tile(T('合計打鍵', 'TOTAL KEYS'), Math.round(st.totalKeys).toLocaleString('en-US')), tile(T('最高 WPM', 'BEST WPM'), st.bestWpm.toFixed(1)), tile(T('レベル', 'LEVEL'), 'LV ' + app.profile.level));
    L.append(totals);
    const chart = at(el('div', 'col'), 96, 258); chart.style.gap = '6px';
    chart.append(label(T('最近のWPM', 'RECENT WPM'), C.CYAN), this.wpmChart(st, 520, 120)); L.append(chart);
    const keys = at(el('div', 'col'), 680, 170); keys.style.gap = '6px';
    keys.append(label(T('キー別のミス率', 'MISS RATE BY KEY'), C.CYAN));
    KEY_ROWS.forEach((r, i) => {
      const row = el('div', 'row', null, { gap: '4px', paddingLeft: (i * 18) + 'px' });
      for (const c of r) {
        const enough = st.samples(c) >= PlayStats.MIN_SAMPLES, rate = st.missRate(c), k = Math.min(1, rate / 0.10);
        const col = enough ? mix(C.GREEN, C.RED, k) : C.DIM;
        const cap = el('div', 'col center keycap', null, { background: rgba(col, enough ? 0.25 : 0.08), border: `1px solid ${rgba(col, enough ? 0.9 : 0.3)}` });
        cap.append(txt(c.toUpperCase(), 'disp', 16, C.WHITE), txt(enough ? Math.round(rate * 100) + '%' : '—', 'mono', 10, rgba(C.TEXT, 0.75)));
        row.append(cap);
      }
      keys.append(row);
    });
    const weak = st.weakKeys(5);
    keys.append(txt(weak.length ? T('苦手キー：', 'WEAK KEYS: ') + weak.map((c) => c.toUpperCase()).join('  ') : T('もう少し遊ぶと苦手なキーがわかる', 'Play a little more to find your weak keys'), 'jp', 16, weak.length ? core(C.GOLD) : rgba(C.TEXT, 0.6), { marginTop: '6px' }));
    L.append(keys);
    const achBox = at(el('div', 'col'), 96, 424); achBox.style.gap = '8px';
    const flow = el('div', 'row wrap', null, { gap: '6px 10px', width: (W - 192) + 'px' });
    const lang = app.settings.lang;
    for (const a of ACHIEVEMENTS) {
      const on = st.isUnlocked(a);
      const v = el('div', 'col ach', null, { borderColor: on ? rgba(C.GOLD, 0.7) : 'rgba(255,255,255,0.08)' });
      v.append(txt((on ? '★ ' : '☆ ') + a.title(lang), 'jp', 14, on ? core(C.GOLD) : rgba(C.TEXT, 0.45)), txt(a.description(lang), 'jpl', 11, rgba(C.TEXT, on ? 0.7 : 0.4)));
      flow.append(v);
    }
    achBox.append(label(T('実績', 'ACHIEVEMENTS') + `   ${st.unlockedCount} / ${ACHIEVEMENTS.length}`, C.CYAN), flow);
    L.append(achBox);
  }
  wpmChart(st, w, h) {
    const cv = el('canvas'); cv.width = w * 2; cv.height = h * 2; cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const g = cv.getContext('2d'); g.scale(2, 2);
    g.fillStyle = 'rgba(20,16,44,0.72)'; g.fillRect(0, 0, w, h);
    const hist = st.history, n = Math.min(30, hist.length);
    if (n < 2) { g.fillStyle = rgba(C.TEXT, 0.5); g.font = '400 14px ' + getComputedStyle(document.body).getPropertyValue('--jp'); g.fillText(this.app.t('2回以上遊ぶとグラフが出る', 'Play twice to see your progress'), 16, h / 2); return cv; }
    const last = hist.slice(hist.length - n);
    let max = 10; for (const e of last) max = Math.max(max, e.wpm); max = Math.ceil(max / 10) * 10;
    g.strokeStyle = LINE; g.lineWidth = 1; g.font = "11px 'Share Tech Mono', monospace";
    for (let k = 1; k <= 3; k++) { const y = h - 16 - (h - 32) * k / 3; g.beginPath(); g.moveTo(36, y); g.lineTo(w - 10, y); g.stroke(); g.fillStyle = rgba(C.DIM); g.fillText(String(Math.floor(max * k / 3)), 6, y + 4); }
    g.strokeStyle = rgba(C.CYAN); g.lineWidth = 2; g.beginPath();
    const pts = last.map((e, i) => [40 + (w - 56) * i / (n - 1), h - 16 - (h - 32) * e.wpm / max]);
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.fillStyle = '#fff'; for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill(); }
    return cv;
  }
  onKey(e) { if (['Escape', 'Enter', 'Backspace', 'NumpadEnter'].includes(e.code)) { this.sound.play(Sfx.CONFIRM); this.app.showTitle(); } }
}

// ---------------------------------------------------------------
export class CreditsScene extends BaseScreen {
  constructor(app) {
    super(app, [0x3a, 0x2a, 0x6b], 'CREDITS', `NEON//TYPER v${VERSION}`, app.t('ESC = もどる', 'ESC = BACK'));
    const T = app.t;
    this.layer.append(this.header('CREDITS', T('クレジット', 'CREDITS')));
    const list = at(el('div', 'col'), 96, 170); list.style.gap = '16px';
    const entry = (h, a, b) => { const box = el('div', 'col'); box.style.gap = '4px'; box.append(label(h, C.CYAN), txt(a, 'jp', 17, C.WHITE)); if (b) box.append(txt(b, 'jpl', 14, rgba(C.TEXT, 0.65))); return box; };
    list.append(
      entry(T('フォント', 'FONTS'), 'Chakra Petch — Cadson Demak / SIL Open Font License 1.1', 'Share Tech Mono — Carrois Apostrophe / SIL Open Font License 1.1'),
      entry(T('単語データ（日本語）', 'WORD DATA (JAPANESE)'), 'JMdict — © Electronic Dictionary Research and Development Group / CC BY-SA 4.0', 'https://www.edrdg.org/edrdg/licence.html'),
      entry(T('単語データ（英語）・使用頻度', 'WORD DATA (ENGLISH) / FREQUENCY'), 'wordfreq — Robyn Speer / CC BY-SA 4.0', T('単語リスト（words/*.txt）は CC BY-SA 4.0 で配布しています。', 'The word lists (words/*.txt) are distributed under CC BY-SA 4.0.')),
      entry(T('ブラウザ版', 'WEB BUILD'), T('JavaFX 版（v1.1.0）を JavaScript に移植。判定・得点・抽選は元のコードと同じ計算。', 'Ported from the JavaFX build (v1.1.0). Judging, scoring and the bonus lottery use the same math.'), T('Canvas / Web Audio / ES Modules のみ。外部ライブラリなし。', 'Canvas, Web Audio and ES modules only. No external libraries.')),
      entry(T('効果音・BGM', 'SOUND & MUSIC'), T('すべてプログラムで合成（外部素材なし）', 'All synthesized in code (no external audio assets)')));
    this.layer.append(list);
  }
  onKey(e) { if (['Escape', 'Enter', 'Backspace', 'NumpadEnter'].includes(e.code)) { this.sound.play(Sfx.CONFIRM); this.app.showSettingsAt(6); } }
}
