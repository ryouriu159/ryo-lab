# NEON//TYPER

サイバーパンク／ネオン系の爽快タイピングゲーム（JavaFX）。バージョン 1.1.0。
打つたびに光って弾けて揺れて鳴る、「気持ちよさ」最優先のタイピングゲームです。

- 起動時の注意書き → タイトル →（初回だけ遊び方）→ モード・ルール・難易度選択 → プレイ → リザルト
- 日本語（ローマ字入力）と英単語の2モード、60秒 / ENDLESS / 苦手キー練習の3ルール、EASY / NORMAL / HARD の3難易度
- ローマ字は `shi/si/ci`、`tsu/tu`、`n/nn/xn`、`kya/kixya`、`kka/xtu`、`tcha`（っちゃ）、`kwa`（くぁ）など複数の打ち方に対応
- パチンコ・パチスロの演出手法を参考にした「ボーナス単語・保留・煽り・FEVER」で、何度も遊びたくなる
- 記録（WPMの推移・キー別のミス率・実績16種）、レベルと打鍵音の解放
- 日本語 / English 切り替え、音量、点滅の軽減、全画面などの設定

## 動作環境

- **遊ぶだけなら：** 配布用のインストーラ（またはフォルダ版）に Java が同梱されているので、何も入れなくてよい（→「配布用パッケージの作り方」）
- **開発するなら：** Java 17 以上（JDK）。Maven はインストール不要（同梱の Maven Wrapper `mvnw` を使用）
- 効果音・BGM はプログラムで合成しているので、音声素材ファイルは不要

## 実行方法（開発用）

**いちばん簡単な方法：** Windows ならプロジェクトフォルダの `run.bat` をダブルクリック。macOS / Linux なら `sh run.sh`。
（初回は Maven と JavaFX を自動ダウンロードするので、少し時間がかかります）

```bash
mvnw.cmd javafx:run      # Windows
./mvnw javafx:run        # macOS / Linux
```

IDE から実行する場合は `com.neontyper.Launcher` の `main` を実行してください。

## 配布用パッケージの作り方

Java が入っていない PC でも動く形にまとめます。**作りたい OS の上で**実行してください（Windows 用は Windows で作る）。

| OS | コマンド | できるもの（`target/installer/`） |
|---|---|---|
| Windows | `packaging\build-installer.bat` をダブルクリック | WiX Toolset 3 があれば `.msi` インストーラ、なければフォルダ版（中の `NEON-TYPER.exe` で起動） |
| macOS | `sh packaging/build-installer.sh` | `.dmg` |
| Linux | `sh packaging/build-installer.sh` | フォルダ版（`bin/NEON-TYPER` で起動） |

- 必要な部品だけを入れた Java を同梱するので、サイズは約 90MB です
- GitHub に `v1.1.0` のようなタグを push すると、GitHub Actions が3つの OS 用のパッケージを自動で作ります（`.github/workflows/ci.yml`）
- **一般に配るときの注意：** 署名がないと、Windows では「発行元不明」、macOS では「開発元を確認できない」という警告が出ます。
  消すには Windows はコード署名証明書、macOS は Apple Developer Program（年額）での署名と公証が必要です

## 操作方法

| 画面 | キー | 動作 |
|---|---|---|
| 共通 | F11 | 全画面切り替え（設定に保存される） |
| 起動時の注意 | 何かのキー | タイトルへ（8秒で自動的に進む） |
| タイトル | Enter / H / R / S / Esc | スタート / 遊び方 / 記録 / 設定 / 終了 |
| 選択画面 | ← → | 難易度 |
| 選択画面 | ↑ ↓ / Tab | モード（日本語 / 英語） |
| 選択画面 | R | ルール（60 SEC / ENDLESS / WEAK KEYS） |
| 選択画面 | K | 打鍵音（未解放のものは解放レベルを表示） |
| プレイ | 文字キー | タイピング |
| プレイ | Esc | 一時停止（再開 / やり直し / やめる） |
| リザルト | Enter | 演出を早送り → もう一度プレイ |
| リザルト | Esc | 選択画面へ |

プレイ中に別のウィンドウに切り替えたときや、IME（日本語入力）がオンのまま打っているのを検出したときも、自動で一時停止します。

## ルール

| ルール | 内容 |
|---|---|
| 60 SEC | 60秒でどこまで稼げるか（基本） |
| ENDLESS | 持ち時間30秒。単語を打ち切るたびに +1.4秒（PERFECT なら +1.8秒）、ボーナスで +3秒。0になったら終わり |
| WEAK KEYS | 60秒。記録から自分の苦手なキーを調べて、そのキーを含む単語を多めに出す |

ハイスコアと自己ベストのペースは、モード × 難易度 × ルールごとに記録されます。

## ハマる仕組み

脳のドーパミンは「決まって出るご褒美」より「いつ来るかわからないご褒美」と「来るかも、という合図」で強く出る、
という研究（Schultz らの報酬予測誤差）をもとに、パチンコの演出の組み立てをタイピングに持ち込んでいます。
ただし中身はあくまで腕のゲーム：コンボが高いほどボーナスが出やすく、ランク（S〜C）は WPM と正確率だけで決まります。
お金や課金とは一切つながっていません。

| 仕組み | 内容 | 担当クラス |
|---|---|---|
| ボーナス単語 | 単語ごとに約 1/14 でボーナス。コンボ段階1つごとに +1.2%、FEVER 中は 1/5 | `core/Lottery` |
| 期待度の色 | 白 → 青(CHANCE) → 緑(CHANCE+) → 赤(BIG CHANCE) → 金(BONUS LOCKED) → 虹(SUPER BONUS)。赤は約7割ボーナス、金・虹は必ずボーナス | `core/Tier` |
| 保留（NEXT） | 次の3語を期待度の色の枠と「★数字」で表示。キューが進むと色が「ポコッ」と上がることがある | `GameScene.renderHold` |
| 台枠ランプ | 画面の縁が期待度の色で点滅。期待度が高いほど速い（上限は1秒に3回） | `GameScene.updateLamp` |
| 煽り | 赤以上の単語は残り3打で周りが暗くなり、音がせり上がる | `GameScene.checkAori` |
| ボーナス演出 | キュイン → 画面の縁のフラッシュ → 判定の枠に「BONUS!! +点数」→ カードの後ろを「FEVER!!」が横切る。**入力も時間も止めない**（次の単語がすぐ出る） | `GameScene.celebrate` |
| スーパーボーナス | 虹の単語。背景が虹色になり紙吹雪が上がる。約 1/175 語 | `GameScene.celebrate` |
| FEVER | 10秒間（虹は15秒、PERFECT で +2秒）スコア ×2・専用BGM・背景が金色。FEVER 中にボーナスが出ると延長 | `core/Fever` |
| スコアロール | 点数はリールのように回って増える。単語ごとに「+基本点 ×倍率」→「= +合計」 | `GameScene.showScoreDelta` |
| 惜しい表示 | 「PERFECT まで あと 0.21 秒」（0.6秒以内のときだけ）、リザルトで「S まで あと +3.8 WPM」「BEST まで あと 1,240」 | `ScoreManager` / `Difficulty.nextRankGap` |
| ゴースト | 自己ベストのときの経過秒ごとのスコアと比べて「BEST +320」を表示 | `HighScoreStore.getTrace` |
| 育成 | 打った文字数＋ボーナス×50 が経験値。レベルで打鍵音が解放（LV3 CHIME / LV5 8-BIT / LV8 CRYSTAL / LV12 PACHI） | `core/PlayerProfile` / `core/KeySound` |
| 実績 | 16種類。リザルトで解放を通知、記録画面で一覧 | `core/Achievement` / `core/PlayStats` |

## 安全とアクセシビリティ

| 項目 | 内容 |
|---|---|
| 光の点滅 | 光過敏性発作を防ぐガイドライン（WCAG 2.3.1：1秒に3回を超える点滅を避ける）にならい、画面の縁のランプ・背景の脈打ち・フラッシュを **1秒に3回以下** に制限。速く打っても背景の明るさが大きく上下しないよう、打鍵ごとの脈打ちに上限を設けている |
| 点滅を減らす | 設定でオンにすると、フラッシュ・揺れ・脈打ちを大きく弱め、ランプも点滅させない |
| 起動時の注意書き | 毎回起動時に、光の点滅についての注意を表示する |
| 色だけに頼らない | 期待度は色に加えて「★数字」と文字（CHANCE / BIG CHANCE など）でも表示。記録画面のキーの色にはミス率の％も添える |
| 言語 | 日本語 / English |
| 低スペック PC | 描画が重い（20fps を切る）と、自動でパーティクルを減らす |

> **注意：** 実際の点滅の強さは画面の明るさや大きさでも変わります。一般に販売・配布する前には、点滅の検査ツールで確認することをすすめます。

## 効果音・BGM

すべてプログラムで合成しています（`SoundManager`）。

- **キュイン（ボーナス音）はボーナスのときにしか鳴らさない。** チャンスの場面で似た音を使うと、音の意味がブレて気持ちよさが落ちる
- 一番大きい音はキュインとスーパーボーナス。鳴っている間は他の音を小さくする（ダッキング）
- 打鍵音は1打ごとにペンタトニック（ドレミソラ）で上がっていき、単語を打ち切るとドミソの和音で締める
- ミスの音は短く小さめ（罰が大きすぎるとリズムが崩れる）
- BGM はメニュー（100BPM）・プレイ（128BPM）・FEVER（140BPM）の3種類。音量は設定で変えられる

**自分たちの声を入れる：** 実行時の作業フォルダに `sounds/bonus.wav`（ボーナス時）・`sounds/superbonus.wav`（虹のとき）を置くと、
効果音と一緒に再生されます（`src/main/resources/sounds/` に置けば同梱もできる）。

**音を作り込むとき：** `SoundManager.exportAll(Path)` を呼ぶと、全部の効果音と BGM を WAV で書き出せます。

## セーブデータとログ

| OS | 場所 |
|---|---|
| Windows | `%APPDATA%\NEON-TYPER\` |
| macOS / Linux | `ユーザーフォルダ/.neontyper/` |

| ファイル | 中身 |
|---|---|
| `settings.properties` | 設定（音量・点滅・全画面・言語・チュートリアル既読） |
| `highscore.properties` | ハイスコアと自己ベストのペース |
| `profile.properties` | 経験値・レベル・打鍵音 |
| `stats.properties` | プレイ履歴（最新50件）・キー別の回数・実績 |
| `neontyper.log` | ログ。予期しないエラーもここに記録される。不具合の報告ではこのファイルを送ってもらう |

保存は「一時ファイルに書いてから置き換える」方式なので、保存中に落ちてもファイルが壊れにくく、
読めなかったときは直前のバックアップ（`.bak`）から自動で復元します。

## 単語リスト

- `src/main/resources/words/japanese.txt` … `表示|よみ` 形式（例：`寿司|すし`、よみがカタカナならカタカナのまま表示）
- `src/main/resources/words/english.txt` … 1行1単語
- `#` で始まる行はコメント。難易度は文字数で自動的に振り分けられる
- 実行時の作業フォルダに `words/japanese.txt` などを置くと、そちらが優先される（ビルドし直さずに差し替え可能）
- 読み込むときに、形式がおかしい行や最後まで打てない単語は自動で飛ばす。外部ファイルが壊れていたら同梱のリストに戻す（どちらもログに記録）

| モード | 合計 | EASY | NORMAL | HARD |
|---|---|---|---|---|
| 日本語 | 4,119 | 1,587 | 2,172 | 1,163 |
| 英語 | 4,612 | 1,512 | 2,815 | 1,361 |

※ 文字数の範囲が境目で重なっているので、各難易度の数を足すと合計より多くなります。

前半はオリジナルのネオン系単語、後半は辞書データ（JMdict・wordfreq）から自動生成しました。
病名・政党・宗教団体・実際の戦争や兵器・犯罪・大災害・悪口・飲酒・商標などは、自動の絞り込みと目視の確認で除いています。
それでも一般に配る前には、人の目でもう一度ひと通り確認することをすすめます。

## テスト

```bash
mvnw.cmd test        # Windows
./mvnw test          # macOS / Linux
xvfb-run -a ./mvnw test   # 画面のない Linux で、画面のテストも動かす場合
```

| テスト | 内容 |
|---|---|
| `RomajiJudgeTest` | いろいろな打ち方で最後まで打てるか |
| `ScoreManagerTest` | スコア・判定・単語リストの全単語が打てるか |
| `HookSystemTest` | ボーナス抽選の色ごとの当たり率・FEVER・経験値・ペースの保存 |
| `ProductTest` | 安全な保存とバックアップ復元・設定・統計と苦手キー・実績・ルール・壊れた単語ファイルの扱い |
| `SmokeTest` | 実際にウィンドウを開いて全画面を巡り、一時停止・ボーナス演出を含めて1ゲーム最後まで遊ぶ（画面がない環境ではスキップ） |

GitHub に push すると、Windows / macOS / Linux の3つで自動的にテストが走ります（GitHub Actions）。

## クラス構成と役割

```
src/main/java/com/neontyper/
├─ App.java              起動・画面切り替え・設定の反映・エラーのログ記録・ウィンドウの拡大縮小
├─ Launcher.java         IDE・配布版から起動するためのクラス
├─ core/                 ★ゲームロジック（JavaFX に依存しない）
│  ├─ Difficulty.java    難易度ごとの設定（単語の長さ・スコア係数・ランク基準・次のランクまでの差）
│  ├─ GameMode.java      日本語 / 英語モードと単語ファイルの場所
│  ├─ Rule.java          60秒 / ENDLESS / 苦手キー練習
│  ├─ Word.java          出題する1単語（表示文字と読み）
│  ├─ WordProvider.java  単語ファイルの読み込み・検証・ランダム出題（重み付きも）
│  ├─ TypingJudge.java   入力判定のインターフェース
│  ├─ RomajiJudge.java   ローマ字入力の判定（複数の打ち方を許容）
│  ├─ EnglishJudge.java  英単語の入力判定
│  ├─ ScoreManager.java  スコア・コンボ・倍率・WPM・正確率・判定
│  ├─ GameResult.java    リザルト画面へ渡す結果データ（キー別の回数も）
│  ├─ Tier.java          期待度の段階（白・青・緑・赤・金・虹）
│  ├─ Lottery.java       単語ごとのボーナス抽選と保留変化
│  ├─ Fever.java         FEVER の時間・延長回数
│  ├─ PlayerProfile.java 経験値・レベル・打鍵音
│  ├─ KeySound.java      打鍵音のセットと解放レベル
│  ├─ PlayStats.java     プレイ履歴・キー別のミス率・苦手キー・実績の判定
│  ├─ Achievement.java   実績の一覧と条件
│  ├─ HighScoreStore.java ハイスコア・ベスト時のペース
│  ├─ Settings.java      設定
│  ├─ SaveFile.java      壊れにくい保存・バックアップからの復元・保存場所
│  └─ Log.java           ログファイル
└─ ui/                   ★画面と演出（JavaFX）
   ├─ Screen.java          画面の共通インターフェース
   ├─ BaseScreen.java      メニュー系の画面の共通部分
   ├─ WarningScene.java    起動時の光の点滅の注意
   ├─ TitleScene.java      タイトル画面（グリッチロゴ・メニュー）
   ├─ HowToScene.java      遊び方（4ページ）
   ├─ DifficultyScene.java モード・ルール・難易度・打鍵音の選択
   ├─ GameScene.java       プレイ画面（判定・得点・演出・一時停止・IME 検出）
   ├─ ResultScene.java     リザルト画面（カウントアップ・ランク・経験値・実績）
   ├─ StatsScene.java      記録（WPM の推移・キー別のミス率・実績）
   ├─ SettingsScene.java   設定
   ├─ CreditsScene.java    クレジット（ライセンス表記）
   ├─ EffectManager.java   パーティクル・衝撃波・揺れ・フラッシュ・カットイン・役物
   ├─ NeonBackground.java  流れるネオングリッド背景（色変化・脈打ち・赤点滅）
   ├─ SoundManager.java    効果音・BGM の合成と再生
   ├─ NeonStyle.java       色・フォント・発光エフェクト・点滅の上限の共通定義
   └─ T.java               日本語 / English の切り替え
```

### 処理の流れ（プレイ中）

```
単語がキューに入る → Lottery.draw …… ボーナスか・本当の色・見せる色を決める
キー入力 → GameScene.onKeyTyped
          → TypingJudge.input(c)  …… CORRECT / MISS / COMPLETE（キー別の回数も数える）
          → ScoreManager           …… 得点・コンボ・判定
          → EffectManager / SoundManager / NeonBackground …… 演出
単語を打ち切る → Lottery.reveal → ボーナスなら celebrate（Fever.hit・ScoreManager.onJackpot）
時間切れ → GameResult → ResultScene（HighScoreStore・PlayerProfile・PlayStats に記録）
```

## 2人での分担例

`core`（ロジック）と `ui`（画面・演出）に分かれていて、つなぎ目は `TypingJudge` と `ScoreManager` などの公開メソッドだけです。

| 担当 | 担当クラス | 主な作業 |
|---|---|---|
| **A：ロジック担当** | `core/` 全部、テスト | ローマ字判定、スコア計算、単語リスト、保存、統計、JUnit テスト |
| **B：演出・画面担当** | `ui/` 全部、`App` | 画面レイアウト、パーティクル、効果音、アニメーション |

- `core` は JavaFX に依存しないので、A は画面がなくても `mvnw test` だけで開発・確認できます。
- 例：`feature/romaji-judge`、`feature/result-effects` のように機能ごとにブランチを切り、Pull Request でお互いにレビューする。

## デザインのルール

- **文字を演出で隠さない、手を止めさせない。** 画面は「背景 → 背面エフェクト → UI → 前面エフェクト」の順に重なっている。
  プレイ中は、単語カードにかぶる演出や入力を止める演出は使わない
- **要素ごとに場所が決まっている。** プレイ画面は HUD → 時間ゲージ → 判定の枠 → 単語カード → 保留 → コンボ → メーターの順に、高さ固定の枠に置いている
- 色・フォント・フレームなどの共通部品は `NeonStyle` にまとまっている。画面の文字は `T.t("日本語", "English")` で両方書く

## ライセンス

使っている素材・ライブラリの一覧は `THIRD_PARTY_NOTICES.md` と、ゲーム内の「設定 → クレジット」にあります。

- フォント：SIL Open Font License 1.1
- 単語リスト（`words/*.txt`）：JMdict・wordfreq から作ったので **CC BY-SA 4.0**（`words/LICENSE-words.txt`）
- JavaFX・同梱の Java：GPL v2 + Classpath Exception

**自分たちのコードのライセンスはまだ決めていません。** 公開・配布するなら、`LICENSE` ファイル（MIT など）をプロジェクトの一番上に置いてください。

## 製品化でまだ残っていること

- オンラインランキング（サーバーとズル対策が必要）
- コード署名（Windows）と、署名・公証（macOS）
- 「NEON//TYPER」という名前の商標の確認
- 単語リストの最終的な目視確認、点滅の検査ツールでの確認

## 改造のヒント

- 打鍵音や完成音を変える → `SoundManager` の `synth(...)` の周波数や波形を調整
- 演出の派手さを変える → `GameScene.onCorrect / onWordComplete / onMilestone` のパーティクル数・揺れの強さ
- コンボの節目や倍率を変える → `ScoreManager.COMBO_MILESTONES` と `multiplier()`
- ランク基準を変える → `Difficulty` の WPM 基準
- ボーナスの出やすさ・色の振り分けを変える → `Lottery` の `BASE_CHANCE`・`JACKPOT_TIERS`・`MISS_TIERS`
- FEVER の長さ → `Fever` の `GOLD_SECONDS` など
- ENDLESS の時間の増え方 → `Rule.ENDLESS` の数字
- 実績を足す → `Achievement` に1行足す（条件はラムダ式で書く）
- キュイン音を変える → `SoundManager.kyuin()`（駆け上がる速さ・高さ・震え・エコー）
