# 配線ラボ

[ブラウザで開く](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html) ・ [透視で開く](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?inspect=1) ・ [基板図鑑](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?board=rpi4) ・ [実習書の目次](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?course=1) ・ [作品紹介](https://ryouriu159.github.io/ryo-lab/index.html#works/haisen-lab)

ブレッドボードに回路を組み、スイッチを押したときの電圧と電流を確かめるWebアプリです。ブラウザ内のPythonから仮想のRaspberry Piを操作できます。

![実習書の第3章と、330 Ω の抵抗を使った回路の電流](../../media/haisen-workbench.jpg)

## 最初に試すこと

1. 「サンプル」の「例題4 スイッチとLED」を開きます。初めて開いたときには、この回路が置かれています。
2. 「実行してスイッチを押す」を選びます。GPIO27が入力、GPIO25が出力です。LEDが点いたら、PCでは右側の「測定値」、スマホでは作業面の電流表示を確認します。
3. 「波形」を開き、スイッチを何度か押したり離したりします。PCでは波形を開くとスイッチの操作ボタンが右側に移ります。2本の線が重なるときは、上部の各チャンネルの電圧も確認できます。「固定」で表示を止めて、表示範囲をCSVで保存できます。
4. 「診断」の「接続一覧」で端子を選ぶと、実際の配線位置を確認できます。3Dでは「寄る」を選ぶと、選択部品やブレッドボードを拡大できます。

## [基板図鑑](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?board=rpi4)

![基板の部品と実習回路のGPIOを調べる画面](../../media/haisen-atlas.jpg)

Raspberry Pi 4 Model B の部品を16項目に分けました。画面の番号と部品一覧は同じ位置を指します。基板をドラッグして回し、ホイールかピンチで拡大します。キーボードは矢印キーと ＋ / − を使えます。裏面には microSD スロットがあります。

「ピン配置」で、例題4の GPIO25 と物理22番ピンの対応を確かめましょう。Raspberry Pi がある回路では「今の回路でこの端子を追う」で実体図へ戻り、選んだ端子からの接続を透視できます。複数の Raspberry Pi があるときは最初の1台を使います。部品と端子の確認問題は全6問です。初めの選択でヒントなしで正解した問題を数えます。

模型は位置関係を学ぶための模式図です。基板の配線パターンや細部は簡略化しています。回路を編集する場合は「回路へ戻る」を選びます。

## [電子回路実習](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?course=1)

| 章 | 確かめること | 操作の目安 |
| --- | --- | --- |
| [1. スイッチと電流](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=1) | 閉回路と開回路 | 5分 |
| [2. ブレッドボードの導通](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=2) | 内部配線とジャンパー線 | 7分 |
| [3. 抵抗とLEDの電流](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=3) | オームの法則と順方向電圧 | 10分 |
| [4. 分圧とA/D変換](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=4) | 可変抵抗と12ビットADC | 10分 |
| [5. 7セグメントと真理値表](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=5) | スイッチ入力と論理回路 | 10分 |
| [6. 抵抗の直列接続](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=6) | 合成抵抗と電圧降下 | 8分 |
| [7. 抵抗の並列接続](https://ryouriu159.github.io/ryo-lab/games/haisen-lab.html?lesson=7) | 分流とキルヒホッフの電流則 | 8分 |

### 授業の進め方

1. 目次か章のリンクを開きます。「解説」で回路図と式を読み、「予想と手順」で結果を予想します。スマホでは「教科書」で開き、「実験画面に戻る」で操作に移ります。PCでは「部品・編集」で部品棚に戻ります。
2. 課題の下に並ぶ操作ボタンや基板上の部品を使って条件を変えます。「ヒント」は2段階です。目標に到達した後も別の条件を試せます。
3. 「測定記録・考察」で条件ごとの最後の計算値を見比べ、確認問題に答えて考察を書きます。「記入済みを印刷」でレポートを作成し、「測定表 CSV」で表を取り出せます。紙を先に配る場合は「空欄で印刷」を選びます。用紙はA4縦を想定しています。
4. 「終了」で実習前の回路と編集履歴に戻ります。実習回路は章を開くたびに初期状態に戻ります。達成状況、記録表、解答、考察は同じブラウザに残ります。自動提出や学校アカウントとの同期はありません。共有PCでは、提出用の記録を取り出した後、各章の「この章の記録を消す」で記録表・解答・考察を消せます。実験の完了印は残ります。

50分授業なら、第1〜3章を使って導入5分、予想5分、回路の操作20分、記録と考察15分、振り返り5分が一例です。第3章では順方向電圧を固定した概算と、内部抵抗を含めた計算値を区別して比較します。

## 透視と検索

1. 「透視」または `X` で透視を切り替えます。「透け具合」を20～95%の間で調整でき、「内部配線」でブレッドボードの内部でつながる穴を表示できます。
2. 「接続を追う」がオンのとき、配線や端子を選ぶと、同じ接点につながる穴と配線を黄色で表示します。「測定値」のGPIOの行からも追跡できます。ピン留めは実体図・回路図・3Dで共有します。
3. 実体図と回路図では、上部の端子名を押すと接続全体を拡大します。「解除」で固定を外します。透視を保ったまま部品を移動するには「編集」を選びます。
4. 「回路内検索」または `F` で配置済みの部品名・ピン名・穴番号を検索できます。スマホではズーム操作の虫眼鏡からも開けます。縦向き画面では「基板を拡大」でブレッドボードへ寄れます。たとえば最初の回路で `GPIO25`、`R1`、`a14` を入力し、選んだ対象の位置と配線を比べてください。

## 操作と保存

- 部品はクリック、タップまたはドラッグで追加します。部品棚には検索、分類、お気に入りがあります。
- 配線は端子から端子へドラッグします。「タップ配線」では始点と終点を順に選べます。スマホではピンチで細部を拡大できます。
- `1` / `2` / `3` で実体図・回路図・3Dを切り替えます。`W` はタップ配線、`R` は回転、`Ctrl+Z` は元に戻す、`Ctrl+S` はファイルメニューです。
- 回路とコードはブラウザ内に自動保存されます。名前を付けて保存するには「ファイル」、スマホでは「その他」から開きます。端末を移る場合は回路をJSONで保存してください。コードだけをPythonファイルで取り出すこともできます。
- 「最近の回路を復元」に切り替え前の回路を最大6件保存します。保存件数はブラウザの空き容量によって変わります。履歴と自動保存は同じ端末・同じブラウザに限られます。「復元履歴を消去」で、編集中の回路と名前を付けた保存を残して履歴を消せます。
- 「ファイル」から実体図または回路図をPNGで書き出せます。現在の拡大率にかかわらず、画面外を含む回路全体が入ります。手順モードではその段階の部品と配線を書き出します。

## しくみ

| 実装 | 担当 |
| --- | --- |
| [engine.js](engine.js) | 部品の端子、ブレッドボードの内部接続、配線をまとめて接続関係を構築。各回路の基準電位を定めて電圧・電流を計算 |
| [python.js](python.js) | Skulptと仮想GPIOの橋渡し。Pythonからの入力読み取り、出力制御、イベント通知 |
| [illustrations.js](illustrations.js) ・ [view3d.js](view3d.js) | SVGの部品描画とThree.jsによる3D表示。回路データと計算結果を各表示で共有 |
| [lens.js](lens.js) ・ [export.js](export.js) | 回路内検索、端子の追跡、透視の表示設定、PNG書き出し |
| [diagnostics.js](diagnostics.js) | 未接続の端子、同じ接点につながった部品の両端、極性や電流に関する警告を整理 |
| [scope.js](scope.js) | シミュレーション時刻に合わせて2点の電圧を記録し、波形とCSVに変換 |
| [atlas.js](atlas.js) ・ [pi-model.js](pi-model.js) | 基板の観察と確認問題、物理ピンから実体図への接続追跡 |
| [course.js](course.js) ・ [notebook.js](notebook.js) ・ [classroom.css](classroom.css) | 章ごとの回路・解説図・問題、記録表と考察、A4実習プリント |
| [lessons.js](lessons.js) ・ [workbench.js](workbench.js) | 計算結果による実習の達成判定、操作パネル、検索、ファイルの入出力 |

学習用の簡略モデルで、数値は計算値です。実機との通信やArduinoスケッチの実行には対応していません。Pythonは実行環境の読み込みにインターネット接続を使います。gpiozeroなどの一部に対応しており、外部から入手したコードは実行前に確認してください。3D表示にはWebGLが必要です。

## 参考資料

- [Raspberry Pi 公式 GPIO 端子表](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html#gpio) ・ [Pi 4 B 外形図](https://pip-assets.raspberrypi.com/categories/545-raspberry-pi-4-model-b/documents/RP-008343-DS-1-raspberry-pi-4-mechanical-drawing.pdf)
- [Microchip MCP3208](https://www.microchip.com/en-us/product/MCP3208) ・ [All About Circuits 分圧回路](https://www.allaboutcircuits.com/textbook/direct-current/chpt-6/voltage-divider-circuits/)
- 基板を回して部品を探す学習形式は [Robotics Lab](https://robotics-lab-app.vercel.app/#rpi4) を参考にしました。模型と教材はこのアプリ用に作成しています。

## テスト

リポジトリのルートで Node.js 22 を使い、`node --test tests/haisen.cjs` で回路の計算と編集履歴を検証できます。Chromeでの操作テストは [GitHub Actions](../../.github/workflows/check-haisen.yml) にあります。制作とテストには生成AIを活用しています。
