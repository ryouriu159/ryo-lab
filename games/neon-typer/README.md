# NEON//TYPER — ブラウザ版

[PCで試す](https://ryouriu159.github.io/ryo-lab/games/neon-typer/) · [スマホで試す](https://ryouriu159.github.io/ryo-lab/games/neon-typer/pocket/) · [開発ノート](https://ryouriu159.github.io/ryo-lab/#works/neon-typer)

PC では Enter から30秒練習を始められます。最初の打鍵から時間を計り、ミスした語だけを復習できます。練習は通常のスコアや経験値に影響しません。スマホでは「端末・かな」を選ぶと、端末の日本語キーボードを使えます。

[PC版のテスト](../../tests/neon-desktop.cjs) と [モバイル版のテスト](../../tests/typing.cjs) で入力と記録を検証しています。

## 実装

JavaFX 版 NEON//TYPER v1.1.0（`src/neon-typer`）を、ライブラリなしの JavaScript（ES Modules / Canvas / Web Audio）に移植したもの。

| Java | ブラウザ版 |
| --- | --- |
| `core/RomajiJudge` ほか | `js/judge.js`（ん・っ・拗音の規則まで同じ） |
| `core/ScoreManager` `Lottery` `Fever` | `js/score.js` `js/model.js`（得点・抽選確率・FEVER の数値は同じ） |
| `ui/SoundManager`（WAV を合成） | `js/sound.js`（同じレシピで AudioBuffer を合成） |
| `ui/NeonBackground` `EffectManager` | `js/ui.js`（Canvas とWeb Animations） |
| `ui/*Scene` | `js/scenes.js` `js/game.js` `js/result.js` |
| `%APPDATA%` の設定ファイル | `localStorage` |

テスト：`node test/judge.test.mjs`（ローマ字判定・単語リスト全件の打てるか確認・得点）

ブラウザ版で追加したこと：タブ切り替えで自動一時停止、IME オンの検出（`Process` キー）、スマホの画面キーボード入力。
