// 入力判定（Java版 RomajiJudge / EnglishJudge の移植。挙動を1文字単位で合わせている）
export const Result = { CORRECT: 'CORRECT', MISS: 'MISS', COMPLETE: 'COMPLETE' };

const TABLE = new Map();
const put = (k, ...r) => TABLE.set(k, r);
put('あ', 'a'); put('い', 'i', 'yi'); put('う', 'u', 'wu', 'whu'); put('え', 'e'); put('お', 'o');
put('か', 'ka', 'ca'); put('き', 'ki'); put('く', 'ku', 'cu', 'qu'); put('け', 'ke'); put('こ', 'ko', 'co');
put('さ', 'sa'); put('し', 'shi', 'si', 'ci'); put('す', 'su'); put('せ', 'se', 'ce'); put('そ', 'so');
put('た', 'ta'); put('ち', 'chi', 'ti'); put('つ', 'tsu', 'tu'); put('て', 'te'); put('と', 'to');
put('な', 'na'); put('に', 'ni'); put('ぬ', 'nu'); put('ね', 'ne'); put('の', 'no');
put('は', 'ha'); put('ひ', 'hi'); put('ふ', 'fu', 'hu'); put('へ', 'he'); put('ほ', 'ho');
put('ま', 'ma'); put('み', 'mi'); put('む', 'mu'); put('め', 'me'); put('も', 'mo');
put('や', 'ya'); put('ゆ', 'yu'); put('よ', 'yo');
put('ら', 'ra'); put('り', 'ri'); put('る', 'ru'); put('れ', 're'); put('ろ', 'ro');
put('わ', 'wa'); put('を', 'wo');
put('が', 'ga'); put('ぎ', 'gi'); put('ぐ', 'gu'); put('げ', 'ge'); put('ご', 'go');
put('ざ', 'za'); put('じ', 'ji', 'zi'); put('ず', 'zu'); put('ぜ', 'ze'); put('ぞ', 'zo');
put('だ', 'da'); put('ぢ', 'di'); put('づ', 'du'); put('で', 'de'); put('ど', 'do');
put('ば', 'ba'); put('び', 'bi'); put('ぶ', 'bu'); put('べ', 'be'); put('ぼ', 'bo');
put('ぱ', 'pa'); put('ぴ', 'pi'); put('ぷ', 'pu'); put('ぺ', 'pe'); put('ぽ', 'po');
put('ゔ', 'vu');
put('ぁ', 'xa', 'la'); put('ぃ', 'xi', 'li'); put('ぅ', 'xu', 'lu'); put('ぇ', 'xe', 'le'); put('ぉ', 'xo', 'lo');
put('ゃ', 'xya', 'lya'); put('ゅ', 'xyu', 'lyu'); put('ょ', 'xyo', 'lyo'); put('ゎ', 'xwa', 'lwa');
put('ゕ', 'xka', 'lka'); put('ゖ', 'xke', 'lke');
put('ー', '-'); put('、', ','); put('。', '.'); put('！', '!'); put('？', '?');
put('きゃ', 'kya'); put('きぃ', 'kyi'); put('きゅ', 'kyu'); put('きぇ', 'kye'); put('きょ', 'kyo');
put('しゃ', 'sha', 'sya'); put('しゅ', 'shu', 'syu'); put('しぇ', 'she', 'sye'); put('しょ', 'sho', 'syo');
put('ちゃ', 'cha', 'tya', 'cya'); put('ちゅ', 'chu', 'tyu', 'cyu'); put('ちぇ', 'che', 'tye', 'cye');
put('ちょ', 'cho', 'tyo', 'cyo');
put('にゃ', 'nya'); put('にゅ', 'nyu'); put('にょ', 'nyo');
put('ひゃ', 'hya'); put('ひゅ', 'hyu'); put('ひょ', 'hyo');
put('みゃ', 'mya'); put('みゅ', 'myu'); put('みょ', 'myo');
put('りゃ', 'rya'); put('りゅ', 'ryu'); put('りょ', 'ryo');
put('ぎゃ', 'gya'); put('ぎゅ', 'gyu'); put('ぎょ', 'gyo');
put('じゃ', 'ja', 'jya', 'zya'); put('じゅ', 'ju', 'jyu', 'zyu'); put('じぇ', 'je', 'jye', 'zye');
put('じょ', 'jo', 'jyo', 'zyo');
put('ぢゃ', 'dya'); put('ぢゅ', 'dyu'); put('ぢょ', 'dyo');
put('びゃ', 'bya'); put('びゅ', 'byu'); put('びょ', 'byo');
put('ぴゃ', 'pya'); put('ぴゅ', 'pyu'); put('ぴょ', 'pyo');
put('ふぁ', 'fa'); put('ふぃ', 'fi'); put('ふぇ', 'fe'); put('ふぉ', 'fo'); put('ふゅ', 'fyu');
put('てぃ', 'thi'); put('でぃ', 'dhi'); put('でゅ', 'dhu'); put('とぅ', 'twu'); put('どぅ', 'dwu');
put('うぃ', 'wi'); put('うぇ', 'we'); put('うぉ', 'who');
put('ゔぁ', 'va'); put('ゔぃ', 'vi'); put('ゔぇ', 've'); put('ゔぉ', 'vo');
put('つぁ', 'tsa'); put('つぃ', 'tsi'); put('つぇ', 'tse'); put('つぉ', 'tso');
put('くぁ', 'kwa', 'qa'); put('くぃ', 'qi', 'kwi'); put('くぇ', 'qe', 'kwe'); put('くぉ', 'qo', 'kwo');
put('ぐぁ', 'gwa'); put('すぃ', 'swi'); put('ずぃ', 'zwi');
put('でぇ', 'dhe'); put('てぇ', 'the'); put('ふゃ', 'fya'); put('ふょ', 'fyo');

export function toHiragana(s) {
  let o = '';
  for (const c of s) { const k = c.charCodeAt(0); o += (k >= 0x30a1 && k <= 0x30f6) ? String.fromCharCode(k - 0x60) : c; }
  return o;
}
const isConsonant = (c) => c >= 'a' && c <= 'z' && !'aiueon'.includes(c);
const startingWith = (list, prefix) => list.filter((c) => c.romaji.startsWith(prefix));
const exact = (list, s) => (s.length === 0 ? null : list.find((c) => c.romaji === s) ?? null);

export class RomajiJudge {
  constructor(word) { this.word = word; this.kana = toHiragana(word.reading); this.pos = 0; this.buffer = ''; this._typed = ''; }
  input(raw) {
    if (this.isComplete()) return Result.COMPLETE;
    const c = raw.toLowerCase();
    const cands = this.candidates(this.pos);
    const matched = startingWith(cands, this.buffer + c);
    if (matched.length) { this.accept(c, matched); return this.isComplete() ? Result.COMPLETE : Result.CORRECT; }
    const pending = exact(cands, this.buffer);
    if (pending) {
      const after = startingWith(this.candidates(this.pos + pending.kanaLength), c);
      if (after.length) { this.commit(pending); this.accept(c, after); return this.isComplete() ? Result.COMPLETE : Result.CORRECT; }
    }
    return Result.MISS;
  }
  accept(c, matched) {
    this.buffer += c; this._typed += c;
    const s = this.buffer;
    const done = exact(matched, s);
    const longer = matched.some((m) => m.romaji.length > s.length);
    if (done && !longer) this.commit(done);
  }
  commit(c) { this.pos += c.kanaLength; this.buffer = ''; }
  typed() { return this._typed; }
  remaining() {
    let sb = '', p = this.pos;
    const buf = this.buffer;
    if (p < this.kana.length) {
      const cur = startingWith(this.candidates(p), buf);
      const c = cur.length ? cur[0] : this.candidates(p)[0];
      sb += c.romaji.substring(Math.min(buf.length, c.romaji.length));
      p += c.kanaLength;
    }
    while (p < this.kana.length) { const d = this.candidates(p)[0]; sb += d.romaji; p += d.kanaLength; }
    return sb;
  }
  readingProgress() { return this.pos; }
  isComplete() { return this.pos >= this.kana.length; }
  candidates(p) {
    const list = [];
    const kana = this.kana;
    if (p >= kana.length) return list;
    const ch = kana[p];
    if (ch === 'ん') {
      if (this.singleNAllowed(p + 1)) list.push({ romaji: 'n', kanaLength: 1 });
      list.push({ romaji: 'nn', kanaLength: 1 }, { romaji: 'xn', kanaLength: 1 });
      return list;
    }
    if (ch === 'っ') {
      for (const n of this.candidates(p + 1)) {
        const first = n.romaji[0];
        if (isConsonant(first)) list.push({ romaji: first + n.romaji, kanaLength: 1 + n.kanaLength });
        if (n.romaji.startsWith('ch')) list.push({ romaji: 't' + n.romaji, kanaLength: 1 + n.kanaLength });
      }
      for (const r of ['xtu', 'ltu', 'xtsu', 'ltsu']) list.push({ romaji: r, kanaLength: 1 });
      return list;
    }
    if (p + 1 < kana.length) { const two = TABLE.get(kana.substring(p, p + 2)); if (two) for (const r of two) list.push({ romaji: r, kanaLength: 2 }); }
    const one = TABLE.get(ch);
    if (one) for (const r of one) list.push({ romaji: r, kanaLength: 1 });
    else list.push({ romaji: ch.toLowerCase(), kanaLength: 1 });
    return list;
  }
  singleNAllowed(next) {
    if (next >= this.kana.length) return false;
    for (const c of this.candidates(next)) if ('aiueoyn'.includes(c.romaji[0])) return false;
    return true;
  }
}

export class EnglishJudge {
  constructor(word) { this.word = word; this.target = word.reading; this.pos = 0; }
  input(c) {
    if (this.isComplete()) return Result.COMPLETE;
    if (c.toLowerCase() === this.target[this.pos].toLowerCase()) { this.pos++; return this.isComplete() ? Result.COMPLETE : Result.CORRECT; }
    return Result.MISS;
  }
  typed() { return this.target.substring(0, this.pos); }
  remaining() { return this.target.substring(this.pos); }
  readingProgress() { return this.pos; }
  isComplete() { return this.pos >= this.target.length; }
}
