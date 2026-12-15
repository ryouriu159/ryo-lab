# 配線ラボ

[ブラウザで開く](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html) ・ [最初の実習を始める](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=1) ・ [作品紹介](https://ryouriu159.github.io/ryo-lab/index.html#works/haisen-lab)

ブレッドボードに回路を組み、スイッチを押したときの電圧と電流を確かめるWebアプリです。ブラウザ内のPythonから仮想のRaspberry Piを操作できます。

![スイッチを押し、LEDの電流とGPIOの電圧を確認している画面](../../media/haisen-workbench.jpg)

## 最初に試すこと

1. 「サンプル」の「例題4 スイッチとLED」を開きます。初めて開いたときには、この回路が置かれています。
2. 「実行してスイッチを押す」を選びます。GPIO27が入力、GPIO25が出力です。LEDが点いたら、モニターの電流を確認します。
3. 「波形」を開き、スイッチを何度か押したり離したりします。2本の線が重なるときは、上部の各チャンネルの電圧も確認できます。「固定」で表示を止めて、表示範囲をCSVで保存できます。
4. 「診断」の「接続一覧」で端子を選ぶと、実際の配線位置を確認できます。3Dでは「寄る」を選ぶと、選択部品やブレッドボードを拡大できます。

## 実習

| 内容 | 確かめること |
| --- | --- |
| [1. LEDを点ける](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=1) | 押したときと離したときの電流の違い |
| [2. 配線を直す](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=2) | ジャンパー線を1本足すと通電する位置 |
| [3. 電流を調整する](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=3) | 抵抗値とLED電流の関係 |
| [4. 電圧を合わせる](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=4) | 可変抵抗とADCの入力電圧 |
| [5. 数字を切り替える](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=5) | スイッチの組み合わせと7セグメント表示 |

実習中は別の回路を使います。「実習を終了」で、実習直前の回路と編集履歴に戻ります。達成状況はこのブラウザに記録します。

## 操作と保存

- 部品はクリック、タップまたはドラッグで追加します。部品棚には検索、分類、お気に入りがあります。
- 配線は端子から端子へドラッグします。「タップ配線」では始点と終点を順に選べます。スマホではピンチで細部を拡大できます。
- `1` / `2` / `3` で実体図・回路図・3Dを切り替えます。`W` はタップ配線、`R` は回転、`Ctrl+Z` は元に戻す、`Ctrl+S` はファイルメニューです。
- 回路とコードはブラウザ内に自動保存されます。名前を付けて保存するには「ファイル」、スマホでは「その他」から開きます。端末を移る場合は回路をJSONで保存してください。コードだけをPythonファイルで取り出すこともできます。

## しくみ

| 実装 | 担当 |
| --- | --- |
| [engine.js](engine.js) | 部品の端子、ブレッドボードの内部接続、配線をまとめて接続関係を構築。各回路の基準電位を定めて電圧・電流を計算 |
| [python.js](python.js) | Skulptと仮想GPIOの橋渡し。Pythonからの入力読み取り、出力制御、イベント通知 |
| [illustrations.js](illustrations.js) ・ [view3d.js](view3d.js) | SVGの部品描画とThree.jsによる3D表示。回路データと計算結果を各表示で共有 |
| [diagnostics.js](diagnostics.js) | 未接続の端子、同じ接点につながった部品の両端、極性や電流に関する警告を整理 |
| [scope.js](scope.js) | シミュレーション時刻に合わせて2点の電圧を記録し、波形とCSVに変換 |
| [lessons.js](lessons.js) ・ [workbench.js](workbench.js) | 計算結果による実習の達成判定、操作パネル、検索、ファイルの入出力 |

学習用の簡略モデルで、数値は計算値です。実機との通信やArduinoスケッチの実行には対応していません。Pythonは実行環境の読み込みにインターネット接続を使います。gpiozeroなどの一部に対応しており、外部から入手したコードは実行前に確認してください。3D表示にはWebGLが必要です。

## テスト

リポジトリのルートで Node.js 22 を使い、`node --test tests/haisen.cjs` で回路の計算と編集履歴を検証できます。Chromeでの操作テストは [GitHub Actions](../../.github/workflows/check-haisen.yml) にあります。制作とテストには生成AIを活用しています。
