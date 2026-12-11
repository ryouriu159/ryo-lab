# RYO LAB — サイト本体のソースコード

公開中：https://ryouriu159.github.io/ryo-lab/

| | |
| --- | --- |
| 構成 | Vite + React 19 + TypeScript + Tailwind CSS 3 |
| 動き | GSAP / ScrollTrigger（スクロール連動）、Three.js（ヒーローの3D工房） |
| 多言語 | 日本語・英語（`src/content/ja.ts` `en.ts`） |
| 作品データ | `src/content/projects.ts`（作品の説明・技術・工夫した点をここに集約） |

## ヒーローの「刀鍛冶の工房」（`src/three/forge2.js`）

1枚の生成画像を3Dにして、マウスで覗き込めるようにしている。

1. 画像を3層に分ける：奥（空の部屋）・中（手前の柱なし）・手前（全体を切り抜き）。
2. 深度マップ（R=手前 / G=中 / B=奥 を1枚の PNG に詰めたもの）で各層のメッシュを押し出す。
3. 奥行きが急に変わる三角形は切り落とし、空いた穴は奥の層で埋める。
4. 形から法線を計算し、炉の青白い光・刀の光・カーソルの「手元の光」の3つの点光源で照らし直す。
5. 炎のゆらぎと刀の脈動は発光マップで、火の粉は点群で表現。仕上げにブルーム。
6. タイトルの「RYO」と「LAB」の間に手前の柱が来るよう、文字の位置を実測して合わせている。

スマホ・データ節約モード・「視差効果を減らす」設定では静止画に切り替える。画面外では描画を止める。

## 開発

```bash
npm install
npm run dev     # http://localhost:5173/ryo-lab/
npm run build   # dist/ に出力 → リポジトリのルートに配置
```

`public/forge/` と `public/media/` は、リポジトリのルートの `forge/` `media/` と同じもの。
