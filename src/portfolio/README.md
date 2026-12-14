# RYO LAB の更新手順

このリポジトリは GitHub Pages 用の静的な公開ファイルを含みます。工房、プロフィール、チェス、タイピングはそれぞれのディレクトリで直接編集できます。確認のための追加ビルドは不要です。

## トップページ

トップページはルートの `index.html` と `hall/` 内にあります。ビルドは不要です。冒頭の紹介と代表作はHTML、詳細と一覧の翻訳は `works.mjs`、操作と表示の切り替えは `site.mjs`、天文書斎の描画は `observatory.mjs` で編集します。3Dを読み込まなくてもプロフィール・作品のリンクは使えます。

## 工房の入口（atelier.html）

このディレクトリは旧トップの工房と作品欄の編集用ソースです。ビルドの出力先は `atelier.html` です。サイト全体の開発プロジェクトの一部です。既存の配信ファイル `assets/index-923a0271c6.js` に含まれる React と他のセクションを再利用します。ここで import しているフックと翻訳モジュールは既存のバンドルのものを使います。元のバンドルと `assets/works-e7ac25d0af.css` は残してください。

- `sections/Hero.tsx` で工房の表示切り替えを編集します。入室するときは同じ iframe とカメラを保ちます。
- `content/projects.ts` の projects で作品データを編集します。feature、media、play の3つが揃った作品は冒頭のタブに表示されます。ゲーム一覧は既存バンドル側です。
- `sections/Works.tsx` で作品紹介と開発ノートへの導線を編集します。
- `styles/workshop.css` は工房の追加スタイル、`styles/works.css` は既存の作品欄のスタイルです。
- `loader.js.txt` は既存のローダーの中で実行する処理です。

リポジトリのルートで Node.js を使います。再ビルドだけに Playwright 1.57.0 同梱の Babel 変換を使います。ブラウザの追加インストールは不要です。バージョンを変える場合は、生成した JS の形式と実際の表示を確認してください。

```sh
npm install --no-save --no-package-lock --ignore-scripts playwright@1.57.0
node src/portfolio/build.cjs
node src/portfolio/build.cjs --check
```

ビルドは出力したファイル名を表示します。これらと変更したソースを同じコミットに含めます。工房の JS を更新したら、workshop/index.html の room.js と Hero.tsx の iframe の読み込みURLにある版番号も更新してください。

## 動作確認

テストは Node.js 22 の標準機能だけで実行できます。

```sh
node --test tests/*.cjs
```

- 工房では入口とスクロール途中から入室し、展示、歩行、Esc による復帰を確認します。設定で「描画情報」をオンにすると、障害物、経路、現在位置、描画負荷が表示されます。
- 作品は `workshop/?exhibit=chess-ai` などのURLでも確認できます。
- Chrome と Playwright がある環境では `node tests/in-browser.js` で画面遷移と対局を検査します。実機キーボードを再現しないため、縦長画面とPCの両方で文字の折り返し、タップ、入力変換を確認します。
- 一つ前の公開状態へ戻すときは、公開時の変更をまとめたコミットを新しいコミットで revert します。後の変更がある場合は競合を確認し、テスト後に Pages の配信結果を確認します。
