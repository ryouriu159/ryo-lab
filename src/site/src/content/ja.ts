import type en from './en'
const ja: typeof en = {
  nav: { works: '作品', games: 'ゲーム', about: '自己紹介', contact: '連絡', status: '2028年卒 就活中', menu: 'メニュー', close: '閉じる' },
  hero: {
    role: 'Software Engineer & Game Developer',
    tagline: '好奇心で、つくる。',
    works: '作品を見る',
    play: 'ゲームで遊ぶ',
  },
  hud: { coords: 'TSURUOKA, JP // 38.7275° N, 139.8268° E', scene0: '01 / FORGE — SELECTED SYSTEMS & INTERACTIVE WORLDS', scroll: 'SCROLL TO EXPLORE' },

  marquee: ['REACT', 'THREE.JS', 'JAVA', 'C#', 'C', 'TYPESCRIPT', 'CLAUDE API', 'WEBASSEMBLY', 'GOOGLE APPS SCRIPT', 'UNREAL ENGINE'],
  manifesto: {
    label: '02 / WHY I FORGE',
    text: '作れるか試したいから、作る。地元の道を走るレースゲーム。ブラウザで動くチェスAI。自分で刀を鍛えるゲーム。どの作品も「問い」から始まって、実際に触れるものになった。',
    stats: [['10+', '公開した作品'], ['9', 'ブラウザで遊べる'], ['2028', '春から働けます']],
  },
  works: { label: '03 / FORGED', title: 'Works', all: 'すべて', game: 'ゲーム', web: 'Webアプリ', ai: 'AI', view: '詳しく', question: 'はじまり', build: '仕組み', points: '工夫したところ', learned: '学んだこと', demo: '遊んでみる', source: 'ソースコード', close: '閉じる' },
  arcade: { label: '04 / PLAY', title: 'Arcade', sub: 'ぜんぶブラウザでそのまま遊べます。インストール不要。', play: '遊ぶ', soon: '制作中', count: 'GAME' },
  process: {
    label: '05 / HOW I BUILD', title: 'Process',
    steps: [
      ['Spark', '問いから始める。「チェスエンジンはブラウザで動く？」「腕のゲームのまま、タイピングをパチンコみたいに気持ちよくできる？」'],
      ['Heat', 'AIを相棒に、まず速く形にする（Claude、Copilot）。設計を決めるのは自分。AIは鎚を振る速さを上げてくれる。'],
      ['Strike', '試して、壊して、直す。空手の型を動画で見直したのと同じように、自分のプレイを録って直す。'],
      ['Temper', '仕上げて公開する。リンク1つで誰でも触れるところまで。'],
    ],
  },
  arsenal: {
    label: '06 / TOOLS', title: 'Arsenal', levels: ['学習中', '作品で使用', '日常的に使用'],
    groups: [
      ['言語', [['JavaScript', 2], ['Java', 2], ['C#', 1], ['C', 1], ['TypeScript', 1], ['Python', 0]]],
      ['Web・3D', [['React', 2], ['Three.js', 2], ['Vite', 1], ['Tailwind', 1], ['JavaFX', 1], ['Unreal Engine', 0]]],
      ['AI', [['Claude API', 2], ['AIを使った開発', 2], ['プロンプト設計', 1]]],
      ['ツール', [['Git / GitHub', 2], ['VS Code', 2], ['Google Apps Script', 1], ['Windows Forms', 1]]],
    ],
    certs: '計算技術検定 2級 ／ 基本情報技術者試験 — 挑戦中',
  },
  chronicle: {
    label: '07 / ORIGIN', title: 'Chronicle',
    items: [
      ['2022.04', '空手 黒帯（日本空手協会 初段）', '審査前の段稽古では、自分の動きを動画で撮って悪い所を探して直した。今のデバッグのやり方の原点。'],
      ['2026.03', '鶴岡工業高等学校 卒業', '情報通信科。C言語からプログラミングを始めた。'],
      ['2026.04', '山形県立産業技術短期大学校 庄内校 入校', '情報通信システム系。'],
      ['2026', '10作品以上を公開', 'ゲーム、AIアプリ、ツール。うち9本はここから遊べる。'],
      ['2028', '速く成長できるチームを探しています', '2028年春 卒業予定。'],
    ],
  },
  contact: { label: '08 / STRIKE THE ANVIL', title: '一緒に、つくりませんか。', body: 'コードや作品の詳細はGitHubで公開しています。ご連絡先は応募書類に記載しています。', main: 'メイン・作品はこちら', sub: 'サブアカウント', sheet: 'ポートフォリオ概要（A4・印刷用）', sheetNote: '応募書類に添えられる2枚のまとめ' },
  footer: { back: '鍛冶場へ戻る', built: 'React・Three.js と たくさんの好奇心で制作', secret: 'SECRET UNLOCKED — 鍛冶場の主を見つけた。' },
}
export default ja
