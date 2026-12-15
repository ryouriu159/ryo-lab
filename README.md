# RYO LAB — 永山 諒

2028年春卒業予定 ｜ 山形県立産業技術短期大学校 庄内校 情報通信システム系

[ポートフォリオ](https://ryouriu159.github.io/ryo-lab/) · [プロフィールと代表作（A4印刷対応）](https://ryouriu159.github.io/ryo-lab/profile/) · [ゲーム一覧](https://ryouriu159.github.io/ryo-lab/#games)

## 代表作

| ブラウザで試す | 見てほしいところ | 実装 |
| --- | --- | --- |
| [Chess AI の1手詰](https://ryouriu159.github.io/ryo-lab/games/chess-ai/?mode=puzzle&problem=back-rank) | 3Dと2Dを切り替えても盤面は同じです。対局ではAIが考えている間も盤を回せます。 | [ルールと探索の分離](games/chess-ai/) · [テスト](tests/chess-core.cjs) |
| [NEON//TYPER](https://ryouriu159.github.io/ryo-lab/games/neon-typer/) | PCでは Enter で30秒の練習へ。「し」は shi と si の両方を受け付けます。[スマホ版](https://ryouriu159.github.io/ryo-lab/games/neon-typer/pocket/)では端末の日本語キーボードも使えます。 | [JavaFX版からの移植](games/neon-typer/) · [入力テスト](tests/typing.cjs) |
| [配線ラボ](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html) | [LED実習](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=1) で回路を操作。Python と GPIO の信号を2チャンネルの波形で比較できます。 | [回路計算と3D表示](games/haisen/) · [テスト](tests/haisen.cjs) |

## 3Dの展示空間

[天文書斎](https://ryouriu159.github.io/ryo-lab/index.html#lab) と [歩ける工房](https://ryouriu159.github.io/ryo-lab/workshop/) を Three.js で描画しています。プロフィールと代表作のリンクは3Dの読み込み前から開けます。

- [天文書斎の描画](hall/observatory.mjs) と [カメラの操作](hall/site.mjs)
- [工房の経路探索・入室の記録](https://ryouriu159.github.io/ryo-lab/workshop/journal/) と [移動テスト](tests/workshop-walk.cjs)
- [旧トップの工房入口](https://ryouriu159.github.io/ryo-lab/atelier.html) と [更新手順](src/portfolio/)

## ほかの作品

| 作品 | 内容 | 技術 |
| --- | --- | --- |
| [玉鋼 刀鍛冶](https://ryouriu159.github.io/ryo-lab/games/katana/) | 3Dシミュレーション | Three.js |
| [MONDBLITZ](https://ryouriu159.github.io/ryo-lab/games/mondblitz.html) | 2Dアクション | Canvas / pixelfx |
| [PLANET FORGE](https://ryouriu159.github.io/ryo-lab/games/planet-forge.html) | 3D惑星開拓オートメーション | Three.js |
| [灰鉄の鍛冶屋](https://ryouriu159.github.io/ryo-lab/games/ashen-anvil.html) | 経営シミュレーション | Three.js |
| [DELVE](https://ryouriu159.github.io/ryo-lab/games/delve.html) | ダンジョン探索 | Three.js |
| [3D Chess](https://ryouriu159.github.io/ryo-lab/games/chess3d.html) | 3Dチェス | Three.js |

## 開発と確認

Node.js 22 でリポジトリのルートから `node --test tests/*.cjs` を実行できます。[GitHub Actions](.github/workflows/check-portfolio.yml) では、Chrome での画面操作も検査します。作品の改修やテストには生成AIを活用しています。

[JavaFX版のソース](src/neon-typer/) · [ブラウザ版のソース](games/) · [開発ノートの本文](hall/works.mjs)
