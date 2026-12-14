# Chess AI

[AIと対局](https://ryouriu159.github.io/ryo-lab/games/chess-ai/) · [1手詰から試す](https://ryouriu159.github.io/ryo-lab/games/chess-ai/?mode=puzzle&problem=back-rank) · [開発ノート](https://ryouriu159.github.io/ryo-lab/#works/chess-ai)

高校のチーム制作から始まったブラウザチェスです。今回の改修では、立体表示の見やすさと、対局を中断せずに盤面を確かめられる操作を重視しました。

## 操作

駒を選ぶと合法手が光ります。移動先を押すと着手できます。対局中でも2Dと3Dを切り替えられます。AI対局とふたり対局の棋譜、詰め問題のクリア状況はこのブラウザ内に保存されます。

「振り返り」で棋譜を再生し、PGN を保存できます。グラフは駒の点数差です。AIの勝率や評価値とは異なります。新規対局の画面から FEN で局面を指定できます。従来版のPGN読み込みは [classic.html](https://ryouriu159.github.io/ryo-lab/games/chess-ai/classic.html) に残しています。

## 実装の読みどころ

| ファイル | 役割 |
| --- | --- |
| [core.mjs](core.mjs) | 合法手、チェック、引き分け、局面の巻き戻し、FEN と PGN 形式の処理をまとめたルール部分です。 |
| [opponent.mjs](opponent.mjs) | 対局の探索は既存の Stockfish を Web Worker で実行します。強さはスキル値と持ち時間で10段階に調整します。起動に時間がかかるときや応答しないときは軽量探索に切り替えます。 |
| [table.mjs](table.mjs) | Three.js で盤と駒を描き、画面上で選んだ位置をマスに変換します。 |
| [chamber.mjs](chamber.mjs) | 2Dと3Dの入力を共通のルールに渡します。取り消しやモード変更があると、古いAIの返答を破棄します。 |
| [study.js](study.js) | 対局とは別の盤面に棋譜を再現するため、振り返りで現在の局面は変わりません。 |
| [lessons.mjs](lessons.mjs) | 1手詰・2手詰の計18問を、初期局面、正解手順、ヒント、解説で定義しています。 |

## 確認方法

リポジトリのルートで実行します。

```sh
node --test tests/chess-core.cjs tests/chess.cjs tests/lessons.cjs
```

- [ルールと探索のテスト](../../tests/chess-core.cjs) で初期局面から4手先までの合法手順197,281通りを数え、手を戻すたびに元の局面と照合します。
- [詰め問題のテスト](../../tests/lessons.cjs) で相手の全応手を調べ、別解も含めた正解手順を検査します。
- [Chromeの操作テスト](../../tests/in-browser.js) で実際に駒を動かし、Stockfishの応手と詰め問題のタッチ操作を確認します。

ルール、画面の改修、テストには生成AIを活用しています。対局に使用する Stockfish は外部のオープンソースエンジンです。
