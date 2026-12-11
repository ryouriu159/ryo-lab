# NEON//TYPER — ブラウザ版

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
