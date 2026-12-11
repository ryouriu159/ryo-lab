// 画面の切り替え・入力・共有データ（Java版 App の移植）
import { W, H, flags } from './ui.js';
import { SoundManager, Bgm } from './sound.js';
import { GameMode, KEY_SOUNDS } from './model.js';
import { parseWords } from './score.js';
import { Settings, PlayerProfile, PlayStats, HighScoreStore } from './store.js';
import { WarningScene, TitleScene, HowToScene, DifficultyScene, SettingsScene, StatsScene, CreditsScene } from './scenes.js';
import { GameScene } from './game.js';
import { ResultScene } from './result.js';

class App {
  constructor(stage) {
    this.stage = stage;
    this.settings = new Settings(); this.profile = new PlayerProfile(); this.stats = new PlayStats(); this.highScores = new HighScoreStore();
    this.sound = new SoundManager();
    this.words = {};
    this.t = (ja, en) => (this.settings.lang === 'EN' ? en : ja);
    this.applySettings();
    this.wordsReady = this.loadWords();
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
  async loadWords() {
    const get = async (m) => { const r = await fetch(m.file); this.words[m.id] = parseWords(await r.text(), m); };
    await Promise.all([get(GameMode.JAPANESE), get(GameMode.ENGLISH)]);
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
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', "Quote", 'Slash'].includes(e.code) || (this.current instanceof GameScene && (e.key.length === 1 || e.key === 'Escape'))) e.preventDefault();
      if (this.current) this.current.onKey(e);
    });
    // スマホの画面キーボード：keydown で文字が取れない端末のために input からも受ける
    const ghost = document.getElementById('ghost');
    ghost.addEventListener('input', (e) => {
      if (this.current instanceof GameScene && e.data) for (const ch of e.data) this.current.onChar(ch);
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
    this.current = next;
    this.stage.replaceChildren(next.root);
    const b = next.bgm(); if (b != null) this.sound.playBgm(b);
    next.start();
  }
  showWarning() { this.switchTo(new WarningScene(this)); }
  showTitle() { this.switchTo(new TitleScene(this)); }
  showDifficulty() { this.switchTo(new DifficultyScene(this)); }
  async showGame(mode, diff, rule) {
    if (!this.words[mode.id]) { await this.wordsReady; }
    this.switchTo(new GameScene(this, mode, diff, rule));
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
