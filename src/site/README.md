# RYO LAB — サイト本体のソースコード

公開中：https://ryouriu159.github.io/ryo-lab/

| | |
| --- | --- |
| 構成 | Vite + React 19 + TypeScript + Tailwind CSS 3 |
| 動き | GSAP / ScrollTrigger（スクロール連動）、Three.js（宇宙工房の天球儀） |
| 多言語 | 日本語・英語（`src/content/ja.ts` `en.ts`） |
| 作品データ | `src/content/projects.ts`（作品の説明・技術・工夫した点をここに集約） |

## 宇宙工房の天球儀

トップの名前とナビは `src/sections/Hero.tsx`、レイアウトは `src/styles/orbit.css`、天球儀は `src/three/orrery.js` にまとめています。

- 工房、窓の外の惑星、展示台は固定の背景です。`public/orbit/plate.webp` を金属や結晶に映り込む環境のテクスチャとしても使います。
- 天球儀の輪は断面を回転させて作り、回転軸と材質ごとにパーツをまとめています。金属の細かな傷と目盛りは Canvas で生成します。
- 中心の結晶では、シェーダーで光線と18面の交点を計算し、屈折と内部反射を描きます。
- 横ドラッグか左右キーで回転し、Home キーまたはリセットボタンで元の向きに戻せます。縦スワイプはページの移動に使えます。
- 読み込み中や WebGL を利用できない環境では `public/orbit/poster.webp` が表示されます。動きを減らす設定や通信量節約が有効な場合は、ボタンから3Dを開始できます。
- 描画は画面外とバックグラウンドで休止します。小さな画面では解像度とフレームレートの上限を下げています。

## 開発

```bash
npm install
npm run dev     # http://localhost:5173/ryo-lab/
npm run build   # dist/ に出力 → リポジトリのルートに配置
```

`public/forge/` と `public/media/` は、リポジトリのルートの `forge/` `media/` と同じもの。


`public/orbit/` の画像はルートの `orbit/` と共通です。開発時はプロジェクトの Three.js を import します。公開済みの静的版では、`orbit/orrery.js` が同じフォルダの `three.min.js`（r149、MIT ライセンス）を読み込みます。通常の Vite ビルドではこの公開用のファイルを別途コピーする必要はありません。
