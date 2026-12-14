'use strict';

// Run with "node --test tests/typing.cjs". No network, browser or installed packages.
// Exercise Pocket's shipped code, including its dictionaries, rather than a second judge.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const file = join(__dirname, '..', 'games', 'neon-typer', 'pocket', 'index.html');
const html = readFileSync(file, 'utf8');
const source = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(match => match[1]).find(js => js.includes('function evaluateText('));
assert.ok(source, 'Pocket game script not found');
const pocket = new vm.Script(source, { filename: 'pocket/index.html' });

// Minimal DOM for the controls used in these tests. No audio, layout or real IME.
class Element {
  constructor(name) {
    this.name = name;
    this.dataset = {};
    this.children = [];
    this.value = '';
    this.listeners = {};
    this.style = { setProperty() {} };
    const classes = new Set();
    this.classList = {
      add: (...names) => names.forEach(n => classes.add(n)),
      remove: (...names) => names.forEach(n => classes.delete(n)),
      contains: n => classes.has(n),
      toggle: (n, yes) => yes ? classes.add(n) : classes.delete(n)
    };
  }
  set innerHTML(text) { this.html = text; this.children = []; this.insight = null; }
  get innerHTML() { return this.html || ''; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this[name] = String(value); }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  querySelectorAll(name) { return this.children.filter(el => el.name === name); }
  querySelector(name) {
    assert.equal(name, '.insight');
    assert.match(this.innerHTML, /class="insight"/);
    return this.insight ||= new Element('section');
  }
  focus() {}
  blur() {}
}

function fixture() {
  const elements = new Map(), storage = new Map(), timers = new Map();
  let clock = 0, sequence = 0;
  function get(id) {
    if (!elements.has(id)) {
      assert.ok(html.includes('id="' + id + '"'), 'Missing control #' + id);
      elements.set(id, new Element(id));
    }
    return elements.get(id);
  }
  function advance(ms) {
    const end = clock + ms;
    while (timers.size) {
      const [id, entry] = [...timers].sort((a, b) => a[1].due - b[1].due)[0];
      if (entry.due > end) break;
      timers.delete(id);
      clock = entry.due;
      entry.callback();
    }
    clock = end;
  }
  const context = vm.createContext({
    document: { getElementById: get, createElement: name => new Element(name), addEventListener() {} },
    window: { scrollTo() {} }, innerWidth: 390, innerHeight: 844, addEventListener() {},
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    performance: { now: () => clock },
    setTimeout(callback, delay = 0) {
      timers.set(++sequence, { callback, due: clock + delay });
      return sequence;
    },
    clearTimeout: id => timers.delete(id),
    setInterval() {} // Advance the game loop explicitly with sync().
  });
  pocket.runInContext(context);
  const api = vm.runInContext('(' + function expose() {
    return {
      bank, menu, start, sync, pause, sameSetup,
      get game() { return run; }, get phase() { return phase; },
      configure(language, methodName, level = 0, type = 3) {
        lang = language; pref = methodName; diff = level; rule = type; menu();
      }
    };
  }.toString() + ')()', context);
  const field = get('nativeInput'), sheet = get('sheet');
  const send = (event, data = {}) => field.listeners[event]({ preventDefault() {}, ...data });
  function input(text, options, delay = 40) {
    field.value = text;
    send('input', options);
    advance(delay);
  }
  function question(method, display, reading, language = 0) {
    api.configure(language, method);
    // A second word catches double commits, including those straddling two targets.
    api.start([{ display, reading }, { display, reading }]);
  }
  function action(pattern) {
    const target = sheet.querySelectorAll('button').find(el => pattern.test(el.textContent));
    assert.ok(target, 'Missing action ' + pattern);
    target.onclick();
  }
  const saved = () => JSON.stringify([...storage]);
  return { api, field, sheet, send, input, advance, question, action, saved, get };
}

test('Kana composition, conversion, flick modifiers and explicit confirmation', () => {
  const { api, field, send, input, advance, question, get } = fixture();
  question('kana', '学校', 'がっこう');
  input('か');
  assert.equal(field['aria-invalid'], 'false');
  send('compositionstart');
  input('学校', { isComposing: true });
  send('keydown', { key: 'Enter', keyCode: 229 });
  assert.equal(api.game.score.correctKeys, 0);
  send('compositionend');
  input('学校', { inputType: 'insertFromComposition' });
  advance(100);
  assert.equal(api.game.score.wordsCompleted, 1);
  assert.equal(api.game.score.correctKeys, 4);
  assert.equal(field.value, '');
  for (const answer of ['ｶﾞｯｺｳ', 'か゛っこう', 'か\u3099っこう', 'ガッコウ']) {
    question('kana', '学校', 'がっこう');
    input(answer);
    assert.equal(api.game.score.wordsCompleted, 1, answer);
  }
  question('kana', '教室', 'きょうしつ');
  input('きよ');
  assert.equal(field.classList.contains('invalid'), false);
  input('きょーしつ');
  assert.equal(api.game.score.missKeys, 0);
  get('confirm').onclick();
  assert.equal(api.game.score.missKeys, 1);
  send('compositionstart');
  input('きょうしつ', { isComposing: true });
  get('confirm').onclick();
  advance(100);
  assert.equal(api.game.score.wordsCompleted, 1);
  question('kana', 'ゲーム', 'ゲーム');
  input('げむ');
  get('confirm').onclick();
  assert.equal(api.game.slips.size, 1, 'Katakana entry must resolve to a dictionary ID');
  input('ｹﾞｰﾑ');
  assert.equal(api.game.score.wordsCompleted, 1);
});

test('Romanization alternatives and one miss per mismatch across edits', () => {
  const { api, input, send, question } = fixture();
  for (const spelling of ['ＳＩ', 'shi', 'ci']) {
    question('roman', '詩', 'し');
    input(spelling);
    assert.equal(api.game.score.correctKeys, spelling.length);
    assert.equal(api.game.score.wordsCompleted, 1);
  }
  question('roman', 'neon', 'neon', 1);
  input('na');
  input('nax');
  input('na', { inputType: 'deleteContentBackward' });
  send('keydown', { key: 'Enter' });
  assert.equal(api.game.score.missKeys, 1);
  input('NEON');
  assert.equal(api.game.score.wordsCompleted, 1);
});

test('Same-setup history, private input and untimed practice without XP or score writes', () => {
  const { api, sheet, input, advance, saved, action, get } = fixture();
  api.configure(0, 'kana');
  api.start();
  const word = api.game.j.word.reading;
  input('wrong');
  get('confirm').onclick();
  input(word);
  advance(61000);
  api.sync();
  assert.equal(api.phase, 'result');
  assert.equal(api.sameSetup().length, 1);
  assert.match(sheet.innerHTML, /WPM TREND/);
  const before = saved();
  assert.ok(!before.includes('wrong'));
  action(/ミスした 1 語を復習/);
  assert.equal(api.game.drill.length, 1);
  assert.equal(api.game.j.word.reading, word);
  input('wrong');
  get('confirm').onclick();
  advance(90000);
  api.sync();
  assert.equal(api.phase, 'playing');
  input(word);
  assert.equal(api.phase, 'result');
  assert.match(sheet.innerHTML, /復習完了/);
  action(/ミスした 1 語を復習/);
  input(word);
  assert.equal(api.game.slips.size, 0);
  assert.equal(saved(), before);
  api.menu();
  get('records').onclick();
  action(/ミスした 1 語を復習/);
  assert.equal(api.game.j.word.reading, word);
  api.menu();
  api.start();
  input(word);
  advance(61000);
  api.sync();
  assert.equal(api.sameSetup().length, 2);
  assert.match(sheet.innerHTML, /前回比/);
  for (const config of [[0, 'kana', 1], [0, 'kana', 0, 0], [0, 'board'], [1, 'roman']]) {
    api.configure(...config);
    assert.equal(api.sameSetup().length, 0);
  }
});

test('Game keyboard, pausing, resuming and restarting the drill', () => {
  const { api, sheet, get, advance, action } = fixture();
  api.configure(1, 'board');
  api.start();
  const press = c => {
    const key = get('board').children.flatMap(row => row.children)
      .find(el => el.dataset.key === c.toUpperCase());
    assert.ok(key, 'Missing key ' + c);
    key.onclick({ detail: 0 });
  };
  const answer = api.game.j.remaining();
  press(answer[0] === 'q' ? 'w' : 'q');
  assert.equal(api.game.slips.size, 1);
  for (const c of answer) press(c);
  advance(61000);
  api.sync();
  action(/ミスした 1 語を復習/);
  api.pause();
  action(/再開/);
  assert.equal(api.phase, 'ready');
  api.pause();
  action(/最初から/);
  assert.equal(api.game.drill.length, 1);
  for (const c of answer) press(c);
  assert.match(sheet.innerHTML, /復習完了/);
});

test('Every supplied Japanese and English prompt accepts its displayed input guide', t => {
  const { api, input } = fixture();
  let total = 0;
  for (const [language, method] of [[0, 'kana'], [0, 'roman'], [1, 'roman']]) {
    api.configure(language, method);
    const words = api.bank[language];
    assert.ok(words.length > 0);
    api.start(words);
    for (const [index, word] of words.entries()) {
      const answer = api.game.j.remaining();
      assert.equal(api.game.j.word.display, word.display);
      input(answer, {}, 36);
      assert.equal(api.game.score.wordsCompleted, index + 1, method + ' / ' + word.display + ' / ' + answer);
    }
    assert.equal(api.phase, 'result');
    assert.equal(api.game.score.missKeys, 0);
    total += words.length;
    t.diagnostic((language ? 'EN' : 'JA') + ' ' + method + ': ' + words.length);
  }
  t.diagnostic('Accepted word/input combinations: ' + total);
});
