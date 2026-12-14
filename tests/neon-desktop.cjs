// Run with node --test tests/neon-desktop.cjs. No network, timers or audio devices required.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = (file) => fs.readFileSync(path.join(__dirname, '../games/neon-typer', file), 'utf8');

function browser() {
  let now = 0;
  const handlers = {}, writes = [], timers = new Map();
  const addEventListener = (event, handler) => { handlers[event] = handler; };
  const element = () => ({
    style: {}, classList: { add() {} }, children: [], dataset: {},
    get lastChild() { return this.children.at(-1); },
    get firstChild() { return this.children[0]; },
    append(...children) { for (const child of children) { this.children.push(child); child.parentNode = this; } },
    appendChild(child) { this.append(child); return child; },
    replaceChildren(...children) { this.children = []; this.append(...children); },
    setAttribute(key, value) { this[key] = value; },
    getContext() { return {}; },
    getAnimations() { return []; }, animate() { return { cancel() {} }; },
    getBoundingClientRect() { return { width: 1280, height: 720, left: 0, top: 0 }; },
    addEventListener, blur() {}, remove() {},
  });
  const ids = { stage: element(), ghost: element(), 'game-status': element() };
  const context = vm.createContext({
    window: { addEventListener }, innerWidth: 1280, innerHeight: 720, navigator: { language: 'ja' },
    document: { createElement: element, createElementNS: element, getElementById: id => ids[id],
      addEventListener, documentElement: {} },
    matchMedia: () => ({ matches: false }), requestAnimationFrame() {},
    localStorage: { getItem: () => null, setItem: key => writes.push(key) },
    performance: { now: () => now },
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; }, clearTimeout(fn) { timers.delete(fn); },
    fetch: async file => ({ ok: true, text: async () => read(file) }),
  });

  // Evaluate each shipped module exactly once. Resolve the game's named imports
  // in memory, so this test also works on Nodes without ESM syntax detection.
  const modules = context.modules = {};
  function load(file) {
    if (modules[file]) return;
    const names = new Set();
    const src = read('js/' + file)
      .replace(/import \{([^}]+)\} from '\.\/([\w-]+\.js)(?:\?[^']*)?';/g, (_, bindings, dep) => {
        load(dep);
        return 'const {' + bindings + '} = modules["' + dep + '"];';
      })
      .replace(/export \{([^}]+)\};/g, (_, bindings) => { names.add(bindings.trim()); return ''; })
      .replace(/export (class|function|const) (\w+)/g, (_, type, name) => {
        names.add(name);
        return type + ' ' + name;
      });
    if (file === 'ui.js') ['H', 'INSET', 'MAX_FLASH_HZ'].forEach(name => names.add(name));
    modules[file] = vm.runInContext('(() => { "use strict";\n' + src + '\nreturn {' +
      [...names].join(',') + '}; })()', context, { filename: file });
  }
  load('main.js');
  const app = context.window.__nt;
  const key = (code, key = code, extra) => handlers.keydown({ code, key, preventDefault() {}, ...extra });
  function end() {
    const fn = app.current.endTimer;
    assert.ok(timers.has(fn));
    timers.delete(fn);
    fn();
  }
  return { app, key, writes, context, ids, end, advance: ms => { now += ms; },
    ...modules['model.js'], ...modules['score.js'] };
}

test('Japanese trial waits for input, ignores key repeats and pauses the word clock', async () => {
  const { app, key, advance, GameMode, makeJudge } = browser();
  assert.equal(app.current.japanese, true);
  await app.showTrial(GameMode.JAPANESE);
  const game = app.current;
  assert.equal(game.state, 'READY');
  game.judge = makeJudge(GameMode.JAPANESE, { display: '紙', reading: 'かみ' });
  advance(12000);
  key('KeyK', 'Process', { isComposing: true, keyCode: 229 });
  key('KeyK', 'k', { repeat: true });
  assert.equal(game.judge.typed(), 'k');
  assert.equal(game.timeLeft, 30);
  advance(250);
  key('KeyA', 'Ａ');
  key('Escape');
  assert.equal(game.state, 'PAUSED');
  advance(60000);
  key('Enter');
  advance(250);
  key('KeyM', 'm');
  assert.equal(game.timeLeft, 29.5);
  assert.equal(game.wordStart, 72000);
  key('KeyI', 'i');
  assert.equal(game.score.wordsCompleted, 1);
  assert.equal(game.score.missKeys, 0);
});

test('practice cannot change XP, scores or stats, even during a one-word review', async () => {
  const { app, key, advance, end, GameMode, writes, Rule } = browser();
  await app.showTrial(GameMode.ENGLISH);
  const game = app.current;
  const word = game.judge.word;
  key('Digit9', '9');
  key('Digit9', '9');
  advance(31000);
  key('KeyA', 'a');
  assert.equal(game.score.correctKeys, 0);
  assert.equal(game.state, 'FINISHED');
  end();
  assert.equal(app.current.result.elapsedSeconds, 30);
  assert.equal(app.current.result.retryWords.length, 1);
  assert.equal(app.current.result.retryWords[0], word);
  key('KeyR', 'r');
  assert.equal(app.current.practice.kind, 'review');
  assert.equal(app.current.judge.word, word);
  for (const ch of word.reading) app.current.onChar(ch);
  assert.equal(app.current.score.wordsCompleted, 1);
  advance(30000);
  app.current.advanceClock();
  end();
  assert.equal(app.current.result.retryWords.length, 0);
  key('Enter');
  assert.equal(app.current.practice.kind, 'review');
  key('Escape');
  key('KeyR');
  assert.equal(app.current.practice.kind, 'review');
  assert.equal(writes.length, 0);
  await app.showGame(GameMode.ENGLISH, app.current.difficulty, Rule.SPRINT);
  assert.equal(app.current.timeLeft, 60);
  app.current.go();
  advance(61000);
  app.current.advanceClock();
  end();
  assert.ok(writes.length > 0);
});

test('failed dictionary requests can retry and late responses cannot switch screens', async () => {
  const { app, context, ids, GameMode } = browser();
  context.fetch = async () => ({ ok: false });
  await app.showTrial(GameMode.JAPANESE);
  assert.equal(ids['game-status'].hidden, false);
  let respond;
  context.fetch = () => new Promise(resolve => { respond = resolve; });
  const request = app.showTrial(GameMode.JAPANESE);
  app.showWarning();
  const screen = app.current;
  respond({ ok: true, text: async () => '紙|かみ' });
  await request;
  assert.equal(app.current, screen);
  await app.showTrial(GameMode.JAPANESE);
  assert.equal(app.current.judge.word.reading, 'かみ');
  assert.equal(ids['game-status'].hidden, true);
});

test('both dictionaries are playable and accept alternative romaji', () => {
  const { GameMode, parseWords, makeJudge } = browser();
  for (const mode of Object.values(GameMode)) {
    const words = parseWords(read(mode.file), mode);
    assert.ok(words.length > 50);
    for (const word of words) {
      const judge = makeJudge(mode, word);
      for (const ch of judge.remaining()) judge.input(ch);
      assert.ok(judge.isComplete());
    }
  }
  for (const input of ['shi', 'si']) {
    const judge = makeJudge(GameMode.JAPANESE, { display: 'し', reading: 'し' });
    for (const key of input) judge.input(key);
    assert.ok(judge.isComplete());
  }
});

test('review cycles through the exact missed set and S opens a ranked sprint', async () => {
  const { app, key, GameMode, DIFFICULTIES, Rule, advance, end } = browser();
  const words = ['sky', 'moon', 'star'].map(reading => ({ reading, display: reading }));
  await app.showGame(GameMode.ENGLISH, DIFFICULTIES[0], Rule.SPRINT, { kind: 'review', words });
  const game = app.current;
  for (const word of [...words, words[0]]) {
    assert.equal(game.judge.word, word);
    for (const ch of word.reading) game.onChar(ch);
  }
  advance(30000);
  game.advanceClock();
  end();
  key('KeyS', 's');
  assert.equal(app.current.state, 'COUNTDOWN');
  assert.equal(app.current.timeLeft, 60);
  assert.equal(app.current.practice, null);
});
