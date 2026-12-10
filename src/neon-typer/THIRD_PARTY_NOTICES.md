# Third-party notices / 使用している素材とライセンス

NEON//TYPER は次の素材・ライブラリを使っています。ゲーム内の「設定 → クレジット」にも同じ内容を表示しています。

| 名前 | 作者 | ライセンス | 使っている場所 |
|---|---|---|---|
| Chakra Petch | Cadson Demak | SIL Open Font License 1.1 | `src/main/resources/fonts/`（`OFL-ChakraPetch.txt`） |
| Share Tech Mono | Carrois Apostrophe | SIL Open Font License 1.1 | `src/main/resources/fonts/`（`OFL-ShareTechMono.txt`） |
| JMdict | Electronic Dictionary Research and Development Group | CC BY-SA 4.0 | 日本語の単語と読み、英単語の実在チェック |
| wordfreq | Robyn Speer | CC BY-SA 4.0（データ） | 単語を使用頻度順に並べるのに使用 |
| OpenJFX (JavaFX) | OpenJFX contributors | GPL v2 + Classpath Exception | 画面・音（インストーラに同梱） |
| OpenJDK | OpenJDK contributors | GPL v2 + Classpath Exception | 実行環境（インストーラに同梱） |

## 単語リストについて

`src/main/resources/words/japanese.txt` と `english.txt` の後半は、JMdict と wordfreq のデータから作ったものです。
そのため、**この2つのファイルは CC BY-SA 4.0 で配布します**（改変して配るときも同じライセンスで、出典を残してください）。
詳しくは `src/main/resources/words/LICENSE-words.txt` を見てください。

- JMdict: https://www.edrdg.org/edrdg/licence.html
- wordfreq: https://github.com/rspeer/wordfreq
- CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/

## 効果音・BGM

すべてプログラム（`SoundManager`）で合成しています。外部の音声素材は使っていません。
