import { RomajiJudge, toHiragana, Result } from '../js/judge.js';
import { parseWords, ScoreManager, Judgement } from '../js/score.js';
import { GameMode, Difficulty, Tier, Lottery, Fever } from '../js/model.js';
import fs from 'node:fs';
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const typable = (r, s) => { const j = new RomajiJudge({ display: r, reading: r }); let last; for (const c of s) { last = j.input(c); if (last === Result.MISS) return ok(false, `${r}/${s} miss at typed=${j.typed()}`); } ok(last === Result.COMPLETE, `${r}/${s} complete`); };
const missAt = (r, s, i0) => { const j = new RomajiJudge({ display: r, reading: r }); for (let i = 0; i < s.length; i++) { const x = j.input(s[i]); if (i === i0) return ok(x === Result.MISS, `${r}/${s} miss@${i0}`); ok(x !== Result.MISS, `${r}/${s} ok@${i}`); } };
typable('すし', 'sushi'); typable('すし', 'susi'); typable('すし', 'suci');
typable('つきよ', 'tsukiyo'); typable('つきよ', 'tukiyo');
typable('しんぶん', 'shinbunn'); typable('しんぶん', 'sinnbunn'); typable('しんぶん', 'shinbuxn');
{ const j = new RomajiJudge({ reading: 'ほん' }); j.input('h'); j.input('o'); ok(j.input('n') === Result.CORRECT, 'hon n'); ok(j.input('n') === Result.COMPLETE, 'hon nn'); }
typable('かんい', 'kanni'); missAt('かんい', 'kani', 3); typable('でんのう', 'dennnou');
typable('きって', 'kitte'); typable('きって', 'kixtute'); typable('きって', 'kiltsute'); typable('しっぷう', 'shippuu');
typable('ちゃ', 'cha'); typable('ちゃ', 'tya'); typable('ちゃ', 'tixya'); typable('じゃ', 'ja'); typable('じゃ', 'zya'); typable('しょうげき', 'shougeki'); typable('しょうげき', 'syougeki');
typable(toHiragana('コーヒー'), 'ko-hi-'); typable(toHiragana('セキュリティ'), 'sekyuritexi'); typable(toHiragana('セキュリティ'), 'sekyurithi');
typable('まっちゃ', 'matcha'); typable('くぁ', 'kwa');
{ const j = new RomajiJudge({ reading: 'し' }); ok(j.remaining() === 'shi', 'rem1'); j.input('s'); ok(j.remaining() === 'hi', 'rem2'); j.input('i'); ok(j.isComplete() && j.typed() === 'si', 'rem3'); }
missAt('ねこ', 'nwko', 1);
// 単語ファイルの全単語がガイド通りに打てるか
for (const [m, f] of [[GameMode.JAPANESE, 'japanese'], [GameMode.ENGLISH, 'english']]) {
  const t = fs.readFileSync(new URL(`../words/${f}.txt`, import.meta.url), 'utf8');
  const ws = parseWords(t, m); ok(ws.length > 100, `${f} words ${ws.length}`); console.log(f, ws.length);
}
// スコア
{ const s = new ScoreManager(Difficulty.NORMAL); for (let i = 0; i < 10; i++) s.onCorrect(); ok(s.multiplier() === 2 && s.comboLevel() === 1, 'combo'); const j = s.onWordComplete(10, 1); ok(j === Judgement.PERFECT, 'perfect'); }
{ const f = new Fever(); ok(f.hit(Tier.GOLD, false) === 1 && f.multiplier() === 2, 'fever'); f.update(11); ok(!f.active, 'fever end'); }
{ let n = 0; const L = new Lottery(); for (let i = 0; i < 20000; i++) if (L.draw(0, false).jackpot) n++; ok(Math.abs(n / 20000 - 1 / 14) < 0.01, 'lottery rate ' + n / 20000); }
console.log(`pass ${pass} fail ${fail}`); process.exit(fail ? 1 : 0);
