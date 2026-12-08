// ===== データ・道具 =====
export const R = Math.random;
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const avg = a => a.length ? a.reduce((p, c) => p + c, 0) / a.length : 0;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

export const STEPS = ['選鋼', '積み沸かし', '鍛錬', '造込み', '火造り', '土置き', '焼き入れ', '研ぎ', '拵え', '銘・鑑定'];
export const SUMI = [
  { n: '松炭', d: '火力最強。温度が暴れる', p: 1.3, v: 1.5 },
  { n: '栗炭', d: '穏やかで扱いやすい', p: .85, v: .55 },
  { n: '樫炭', d: '均一で長く燃える', p: 1.05, v: .85 }];
export const KITAE = [
  { id: 'masa', n: '柾目鍛え', hada: '柾目肌', d: '同じ向きに折る。真っ直ぐな肌' },
  { id: 'ita', n: '板目鍛え', hada: '板目肌', d: '縦横に折る王道の肌' },
  { id: 'moku', n: '杢目鍛え', hada: '杢目肌', d: '年輪のような渦' },
  { id: 'aya', n: '綾杉鍛え', hada: '綾杉肌', d: '波打つ肌。槌の精度8割以上で成功' }];
export const TSUKURI = [
  { id: 'kobuse', n: '甲伏せ', d: '皮鉄で心鉄を包む。標準', ky: .72, ki: .72, adj: 0, lv: 1 },
  { id: 'sanmai', n: '本三枚', d: '刃鉄を両側から挟む。切れと粘りの両立', ky: .8, ki: .84, adj: 2, lv: 1 },
  { id: 'shiho', n: '四方詰め', d: '四方から包む最上の造り。鍛錬精度7割未満だと剥がれる', ky: .93, ki: .9, adj: 4, lv: 4 },
  { id: 'maru', n: '丸鍛え', d: '心鉄なしの一枚鋼。鋭いが脆い', ky: .38, ki: .96, adj: -2, lv: 1 }];
export const KISSAKI = [
  { id: 'ko', n: '小切先', k: .055, d: '小さく詰まった古風な切先' },
  { id: 'chu', n: '中切先', k: .085, d: 'もっとも標準的' },
  { id: 'o', n: '大切先', k: .13, d: '豪壮で迫力がある' },
  { id: 'ikubi', n: '猪首切先', k: .07, d: '短く幅広い。鎌倉の豪刀', wide: 1 },
  { id: 'kamasu', n: 'カマス切先', k: .08, d: 'ふくらが枯れた直線的な切先', fuku: 3.6 }];
export const WATER = [
  { n: 'ぬるま湯', d: '割れにくいが刃は柔い', h: -.1, cr: .45 },
  { n: '井戸水', d: '標準の焼き入れ水', h: 0, cr: 1 },
  { n: '雪解け水', d: '硬く鋭い。割れやすい', h: .12, cr: 1.9 }];
export const STONES = ['備水砥', '改正名倉', '細名倉', '内曇砥', '刃艶・地艶'];
export const SH_TRAITS = [
  { n: '澄み鉄', d: '不純物が少ない', p: .12, fx: { imp: -.1 } },
  { n: '粘り鉄', d: '強靭さが上がる', p: .1, fx: { ky: 6 } },
  { n: '冴え鉄', d: '切れ味が上がる', p: .1, fx: { ki: 6 } },
  { n: '古鉄の味', d: '美しさ↑・地景が出やすい', p: .08, fx: { bi: 5, chikei: 1 } },
  { n: '沸え鉄', d: '沸の働きが出やすい', p: .07, fx: { nie: 1.5 } },
  { n: '星の欠片', d: '隕鉄。あらゆる働きが出やすい', p: .012, fx: { all: 1.7, star: 1 } },
  { n: '錆び混じり', d: '不純物が多い', p: .1, fx: { imp: .14 }, bad: 1 }];
export const WORKS = [
  { n: '金筋', d: '刃中に光る線', p: .07, b: 4, k: ['nie'] },
  { n: '稲妻', d: '稲光のような沸の線', p: .04, b: 5, k: ['nie'] },
  { n: '砂流し', d: '箒で掃いたような沸の流れ', p: .08, b: 3, k: ['nie'] },
  { n: '湯走り', d: '地に沸がほとばしる', p: .05, b: 3, k: ['nie'] },
  { n: '地景', d: '地鉄に黒く光る線', p: .07, b: 3, k: ['ita', 'moku', 'chikei'] },
  { n: '映り', d: '地に影のように浮かぶ白い帯', p: .05, b: 4, k: ['nioi', 'choji'] },
  { n: '匂口冴え', d: '刃縁が澄みきる', p: .08, b: 3, k: ['nioi'] },
  { n: '葉', d: '刃中に浮かぶ小さな島', p: .06, b: 2, k: ['gunome'] },
  { n: '二重刃', d: '刃文が二重に走る', p: .035, b: 3, k: ['sugu'] },
  { n: '金線', d: '刃に金色の光が走る。極めて稀', p: .01, b: 8, k: ['star'] },
  { n: '足よく入る', d: '刃中に足が整然と入る', p: 0, b: 2 },
  { n: '飛焼', d: '地に焼が飛ぶ', p: 0, b: 2 }];
export const KIZU = {
  hagire: { n: '刃切れ', d: '刃に横に入った割れ。刀として致命傷', b: -16 },
  kitaeware: { n: '鍛え割れ', d: '地鉄に割れ目', b: -5 },
  fukure: { n: 'ふくれ', d: '沸かし不足で地鉄が膨れた', b: -4 },
  shinae: { n: 'しなえ', d: '細かな皺状の傷', b: -3 },
  hagare: { n: '剥がれ', d: '皮鉄が剥離した', b: -9 },
  hike: { n: 'ヒケ', d: '研ぎの擦り傷', b: -2 },
  nie_kuzure: { n: '焼き落ち', d: '焼きが入らず刃文が途切れた', b: -4 }};
export const RANKS = [[0, 'なまくら', '#8a837c'], [35, '数打物', '#a39382'], [50, '業物', '#6fb388'], [62, '良業物', '#5ea4d1'], [74, '大業物', '#8f9ef0'], [85, '最上大業物', '#e6b450'], [94, '名物', '#ff6a3d']];
export const YOTO = ['妖刀', '#d0304f'];
export const rankOf = s => { let r = RANKS[0]; for (const x of RANKS) if (s >= x[0]) r = x; return r };
export const scoreOf = (Q, ji) => ji * (10 + 72 * Math.pow(cl(Q), 1.4));
export const HAMON_B = { '直刃': .6, '細直刃': .55, '広直刃': .63, '湾れ': .7, '大湾れ': .76, '互の目': .75, '互の目乱れ': .8, '大互の目': .79, '丁子': .88, '重花丁子': .96, '皆焼': .92, '焼き落ち': .3 };
export const LV = [0, 120, 300, 560, 900, 1350, 1900, 2600, 3500, 4600];
export const KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export const LVNAME = ['見習い', '弟子', '手代', '鍛冶', '刀工', '上工', '名工', '刀匠', '大刀匠', '名匠'];
export const lvOf = xp => { let l = 1; LV.forEach((t, i) => { if (xp >= t) l = i + 1 }); return l };
export const GO1 = ['月', '雪', '雷', '霞', '朧', '焔', '蒼', '白', '夜', '鬼', '龍', '鷹', '霧', '嵐', '桜', '玄', '銀', '鳴', '影', '暁', '凪', '楓', '狐', '星', '紅', '黒'];
export const GO2 = ['切', '丸', '斬', '光', '守', '嵐', '影', '断', '祓', '一文字', '鳴', '颯', '宗', '兼', '国', '牙'];

// 拵え
export const ITO = [['黒', '#141214'], ['濃紺', '#18213a'], ['茶', '#4a2e1c'], ['白', '#d8d2c4'], ['朱', '#9c2a1f'], ['深緑', '#1d3326'], ['紫紺', '#2c1f3a'], ['金茶', '#8a6528']];
export const SAME = [['白鮫', '#e6e0d0'], ['黒鮫', '#1b1a1a'], ['金鮫', '#b8954a']];
export const METAL = [['鉄', '#2b2a29', .55, 1], ['赤銅', '#3a1f1a', .3, 1], ['真鍮', '#b08a3a', .28, 1], ['銀', '#c8ccd0', .2, 1], ['金', '#d6a93e', .18, 1], ['素銅', '#a0583a', .3, 1]];
export const TSUBA = [{ id: 'maru', n: '丸形' }, { id: 'mokko', n: '木瓜形' }, { id: 'kaku', n: '角形' }, { id: 'nade', n: '撫角形' }, { id: 'aoi', n: '葵形' }];
export const SUKA = [{ id: 'none', n: 'なし' }, { id: 'sakura', n: '桜' }, { id: 'nami', n: '波' }, { id: 'kumo', n: '雲' }, { id: 'tomoe', n: '巴' }, { id: 'kiku', n: '菊' }];
export const MAKI = [{ id: 'hira', n: '平巻' }, { id: 'hineri', n: '捻り巻' }, { id: 'tsumami', n: '諸摘み巻' }];
export const DECO = [{ id: 'none', n: '無地' }, { id: 'makie', n: '蒔絵' }, { id: 'raden', n: '螺鈿' }, { id: 'ishime', n: '石目' }, { id: 'kizami', n: '刻み' }];
export const HI = [{ id: 'none', n: 'なし' }, { id: 'bo', n: '棒樋' }, { id: 'futasuji', n: '二筋樋' }, { id: 'soe', n: '添樋' }];
export const HORI = [{ id: 'none', n: 'なし' }, { id: 'ken', n: '素剣' }, { id: 'kurikara', n: '倶利伽羅' }, { id: 'ryu', n: '昇り龍' }, { id: 'goma', n: '護摩箸' }, { id: 'text', n: '文字彫り' }];
export const MUNE = [{ id: 'iori', n: '庵棟', d: '屋根形。最も一般的' }, { id: 'mitsu', n: '三ツ棟', d: '平らな面のある棟' }, { id: 'maru', n: '丸棟', d: '丸みのある古風な棟' }];
export const SAYA = [['黒呂', '#0d0c0c', .12], ['朱塗', '#8e1d14', .15], ['溜塗', '#3b130b', .14], ['白鞘', '#d9cdb2', .6], ['青漆', '#14262e', .14], ['金梨地', '#5b4420', .25], ['石目', '#2a2826', .7]];
export const SAGEO = [['紫', '#4a2a63'], ['朱', '#b02a1c'], ['紺', '#1c2a55'], ['白', '#ddd6c8'], ['金', '#b8923a'], ['黒', '#151313']];
export const HABAKI = [['金', '#d9ad46'], ['銀', '#cfd3d6'], ['銅', '#b06a40']];

export const DEX = {
  sugata: ['短刀', '脇差', '打刀', '太刀', '大太刀'],
  hamon: Object.keys(HAMON_B),
  hada: ['柾目肌', '板目肌', '小板目肌', '大板目肌', '杢目肌', '綾杉肌', '綾杉崩れ'],
  kissaki: KISSAKI.map(k => k.n),
  deki: ['沸出来', '匂出来', '匂本位小沸つく'],
  rank: [...RANKS.map(r => r[1]), YOTO[0]],
  work: WORKS.map(w => w.n)
};
export const DEXN = { sugata: '姿', hamon: '刃文', hada: '地鉄', kissaki: '切先', deki: '出来', rank: '位', work: '働き' };
