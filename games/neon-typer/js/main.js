// 画面の切り替え・入力・共有データ（Java版 App の移植）
import { W, H, flags } from './ui.js';
import { SoundManager, Bgm } from './sound.js';
import { GameMode, Rule, DIFFICULTIES, KEY_SOUNDS } from './model.js';
import { parseWords } from './score.js';
import { Settings, PlayerProfile, PlayStats, HighScoreStore } from './store.js';
import { WarningScene, TitleScene, HowToScene, DifficultyScene, SettingsScene, StatsScene, CreditsScene } from './scenes.js?v=practice2';
import { GameScene } from './game.js?v=practice2';
import { ResultScene } from './result.js?v=practice2';

class App {
  constructor(stage) {
    this.stage = stage;
    this.settings = new Settings(); this.profile = new PlayerProfile(); this.stats = new PlayStats(); this.highScores = new HighScoreStore();
    this.sound = new SoundManager();
    this.words = {};
    this.t = (ja, en) => (this.settings.lang === 'EN' ? en : ja);
    this.applySettings();
    this.loading = new Map();
    this.status = document.getElementById('game-status');
    this.bindInput();
    window.addEventListener('resize', () => this.fit()); this.fit();
    let last = -1;
    const loop = (now) => {
      const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
      if (this.current) this.current.frame(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    this.showWarning();
  }
  get en() { return this.settings.lang === 'EN'; }
  async loadWords(mode) {
    if (this.words[mode.id]) return this.words[mode.id];
    if (!this.loading.has(mode)) {
      const request = fetch(mode.file)
        .then((response) => {
          if (!response.ok) throw new Error('Dictionary unavailable');
          return response.text();
        })
        .then((text) => {
          const words = parseWords(text, mode);
          if (!words.length) throw new Error('Empty dictionary');
          return this.words[mode.id] = words;
        })
        .finally(() => this.loading.delete(mode));
      this.loading.set(mode, request);
    }
    return this.loading.get(mode);
  }
  /** 1280x720 を、縦横比を保ったまま画面いっぱいに */
  fit() {
    const k = Math.min(innerWidth / W, innerHeight / H);
    this.stage.style.transform = `translate(${(innerWidth - W * k) / 2}px, ${(innerHeight - H * k) / 2}px) scale(${k})`;
  }
  bindInput() {
    const unlock = () => { this.sound.unlock(); if (!this.warmed && this.sound.ready()) { this.warmed = true; this.sound.warm(KEY_SOUNDS.filter((k) => k.unlockedAt(this.profile.level))); } };
    window.addEventListener('keydown', (e) => {
      unlock();
      if (e.code === 'F11') { e.preventDefault(); this.setFullscreen(!this.isFullscreen()); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Tab' && (this.current instanceof WarningScene || this.current instanceof ResultScene)) return;
      if (e.target?.closest?.('a,button') && ['Enter','NumpadEnter','Space'].includes(e.code)) return;
      if (e.repeat) { e.preventDefault(); return; }
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', "Quote", 'Slash'].includes(e.code) || (this.current instanceof GameScene && (e.key.length === 1 || e.key === 'Escape'))) e.preventDefault();
      if (this.current) this.current.onKey(e);
    });
    // スマホの画面キーボード：keydown で文字が取れない端末のために input からも受ける
    const ghost = document.getElementById('ghost');
    ghost.addEventListener('input', (e) => {
      if (e.isComposing) return;
      if (this.current instanceof GameScene && e.data && !/paste|drop/i.test(e.inputType)) {
        for (const ch of e.data) this.current.onChar(ch);
      }
      ghost.value = '';
    });
    this.stage.addEventListener('pointerdown', () => { unlock(); if (matchMedia('(pointer: coarse)').matches && this.current instanceof GameScene) ghost.focus(); });
    const lost = () => { if (this.current) this.current.onFocusLost(); };
    window.addEventListener('blur', lost);
    document.addEventListener('visibilitychange', () => { if (document.hidden) lost(); });
  }
  applySettings() {
    flags.reducedFlashes = this.settings.reduceFlashes;
    this.sound.setVolumes(this.settings.bgmVolume, this.settings.sfxVolume);
    document.documentElement.lang = this.en ? 'en' : 'ja';
  }
  isFullscreen() { return !!document.fullscreenElement; }
  setFullscreen(on) {
    try { if (on && !document.fullscreenElement) document.documentElement.requestFullscreen?.(); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch { /* 全画面にできない環境もある */ }
  }
  switchTo(next) {
    if (this.current) this.current.dispose();
    this.pending = null;
    this.status.hidden = true;
    document.getElementById('ghost').blur();
    this.current = next;
    this.stage.replaceChildren(next.root);
    const b = next.bgm(); if (b != null) this.sound.playBgm(b);
    next.start();
  }
  showWarning() { this.switchTo(new WarningScene(this)); }
  showTitle() { this.switchTo(new TitleScene(this)); }
  showDifficulty() { this.switchTo(new DifficultyScene(this)); }
  showTrial(mode) { return this.showGame(mode, DIFFICULTIES[0], Rule.SPRINT, { kind: 'trial' }); }
  async showGame(mode, diff, rule, practice = null) {
    const token = this.pending = {};
    if (!this.words[mode.id]) {
      this.status.hidden = false;
      this.status.textContent = this.t('単語を読み込んでいます…', 'Loading words…');
      try { await this.loadWords(mode); }
      catch {
        if (token === this.pending) this.status.textContent = this.t(
          '単語を読み込めませんでした。通信を確認して、もう一度スタートしてください。',
          'Could not load the words. Check your connection and try starting again.');
        return;
      }
    }
    if (token === this.pending) this.switchTo(new GameScene(this, mode, diff, rule, practice));
  }
  showResult(r) { this.switchTo(new ResultScene(this, r)); }
  showSettings() { this.switchTo(new SettingsScene(this)); }
  showSettingsAt(i) { this.switchTo(new SettingsScene(this, i)); }
  showHowTo(then) { this.switchTo(new HowToScene(this, then)); }
  showStats() { this.switchTo(new StatsScene(this)); }
  showCredits() { this.switchTo(new CreditsScene(this)); }
  quit() { this.sound.stopAll(); location.href = '../../#arcade'; }
}

window.__nt = new App(document.getElementById('stage'));
