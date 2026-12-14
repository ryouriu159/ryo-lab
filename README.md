# RYO LAB

**永山 諒（2028年卒）のポートフォリオ** — ゲーム・Webアプリ・AIの作品集。
ほとんどの作品はブラウザでそのまま遊べます。

🔗 **サイト**：https://ryouriu159.github.io/ryo-lab/
📄 **A4の概要（印刷・PDF用）**：https://ryouriu159.github.io/ryo-lab/profile/

## 遊べる作品

| 作品 | 内容 | 技術 |
| --- | --- | --- |
| [NEON//TYPER](https://ryouriu159.github.io/ryo-lab/games/neon-typer/) | 打つたびに光って鳴るタイピングゲーム。JavaFX版をブラウザへ全面移植 | Java 17 / JavaFX / JUnit → JavaScript |
| [Chess AI](https://ryouriu159.github.io/ryo-lab/games/chess-ai/) | Stockfish を WebAssembly で動かす3DチェスAI | Three.js / WASM / Web Worker |
| [玉鋼 刀鍛冶](https://ryouriu159.github.io/ryo-lab/games/katana/) | 刀を打つ工程を再現した鍛冶シミュレーション | Three.js |
| [MONDBLITZ](https://ryouriu159.github.io/ryo-lab/games/mondblitz.html) | 2Dアクション | Canvas / pixelfx |
| [PLANET FORGE](https://ryouriu159.github.io/ryo-lab/games/planet-forge.html) | 3D惑星開拓オートメーション | Three.js |
| [灰鉄の鍛冶屋](https://ryouriu159.github.io/ryo-lab/games/ashen-anvil.html) | 武器を作って売る鍛冶シミュレーション | Three.js |
| [DELVE](https://ryouriu159.github.io/ryo-lab/games/delve.html) | ダンジョン探索 | Three.js |
| [3D Chess](https://ryouriu159.github.io/ryo-lab/games/chess3d.html) | 3Dチェス | Three.js |
| [配線ラボ](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html) | ブレッドボード＋回路図のシミュレータ（授業の実習で使用） | JavaScript / Canvas |

## スマホで遊ぶ

[NEON//TYPER Pocket](https://ryouriu159.github.io/ryo-lab/games/neon-typer/pocket/) で「端末・かな」を選び、日本語キーボードで入力してください。端末のローマ字入力とゲーム内キーにも対応しています。

## リポジトリの中身

```
/               公開中のサイト（ビルド済み）
src/site/       サイト本体のソースコード（React + Three.js）→ README あり
src/neon-typer/ NEON//TYPER の JavaFX 版ソース（約8,000行・テスト35件）
games/          ブラウザで遊べる作品
profile/        A4 2枚のポートフォリオ概要
old/            以前のサイト
```

---

**RYO LAB** — Portfolio of Ryo Nagayama (graduating 2028): games, web apps and AI projects, most playable right in the browser.
