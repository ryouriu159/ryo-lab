// 作品と遊べるゲームのデータ（日本語・英語）
export type L = { ja: string; en: string }
export type Feature = {
  kind: L
  intro: L
  action: L
  alt: L
  // Positions are percentages of the uncropped 960 × 600 capture.
  notes: { x: number; y: number; title: L; body: L }[]
}
export type Project = {
  feature?: Feature
  id: string
  title: string
  cat: 'game' | 'web' | 'ai'
  stack: string[]
  media?: string
  play?: string
  src?: string
  one: L
  about: L
  flow: { ja: [string, string][]; en: [string, string][] }
  points: { ja: string[]; en: string[] }
  learn: L
}

export const projects: Project[] = [
  {
    id: 'chess-ai', title: 'Chess AI', cat: 'game', media: 'chess', play: 'games/chess-ai/',
    src: 'https://github.com/ryouriu159/ryo-lab/tree/main/games/chess-ai',
    feature: {
      kind: { ja: '3Dチェス', en: '3D chess' },
      intro: {
        ja: '盤を回して、次の一手を考える。ブラウザで動くStockfishと、10段階の強さで対局できます。',
        en: 'Turn the board and plan your next move. Play Stockfish in your browser at ten difficulty levels.',
      },
      action: { ja: '対局する', en: 'Play chess' },
      alt: { ja: '白の手番。中央の3D盤を挟んで、左にミニマップ、右に形勢バーが並ぶ。', en: 'White to move. A 3D board sits between the minimap and the evaluation bar.' },
      notes: [
        { x: 59, y: 49, title: { ja: 'AIが考えている間も、盤を回せる', en: 'A board that stays responsive' },
          body: { ja: '次の一手を探す処理はWeb Workerに任せました。Three.jsはその間もカメラの動きに合わせて盤面を描き続けます。', en: 'Stockfish searches in a Web Worker, leaving Three.js free to redraw the board as you move the camera.' } },
        { x: 14, y: 55, title: { ja: '駒が重なったら、真上から指す', en: 'A second way to move' },
          body: { ja: '斜めからだと手前の駒が奥のマスを隠します。左のミニマップでも駒を動かせるので、視点を戻さずに指せます。', en: 'Pieces can hide squares at a low angle. Move on the minimap to reach a hidden square without resetting the camera.' } },
        { x: 94, y: 35, title: { ja: '形勢の評価と、次の一手を分ける', en: 'Evaluation and play' },
          body: { ja: '形勢バーを更新するために読んだ手を、AIがそのまま指すことがありました。探索の目的を記録して、結果の渡し先を分けています。', en: 'The AI sometimes played a move meant for the evaluation bar. Each search now carries a purpose so the result reaches the right place.' } },
      ],
    },
    stack: ['JavaScript', 'Three.js', 'Stockfish (WASM)', 'Web Worker'],
    one: { ja: 'Stockfishをブラウザで動かした3DチェスAI。難易度10段階、棋譜の保存・リプレイ対応。', en: 'A 3D chess game against Stockfish running in the browser via WebAssembly. 10 levels, PGN save & replay.' },
    about: {
      ja: '3Dの盤面で、チェスエンジンStockfishと対戦できるブラウザゲーム。インストール不要で、URLを開くだけで遊べる。高校のころ、チームでLLMにチェスゲームを作らせて仮説検証を繰り返した経験が出発点になっている。',
      en: 'A browser game where you play Stockfish on a 3D board — no install, just open the URL. It grew out of a high-school team project where we kept testing hypotheses by having an LLM build a chess game.',
    },
    flow: {
      ja: [['入力', '3D盤面か2Dミニマップで駒を選んで動かす'], ['ルール判定', '合法手・チェック・昇格・ステイルメイトを判定'], ['AI思考', '局面をUCIコマンドでWeb Workerに送り、Stockfishが探索'], ['反映', '最善手を受け取って3Dの駒を動かし、評価バーを更新']],
      en: [['Input', 'Pick and move pieces on the 3D board or the 2D minimap'], ['Rules', 'Legal moves, check, promotion and stalemate'], ['Engine', 'The position goes to a Web Worker as UCI; Stockfish searches'], ['Update', 'The best move animates on the board and the eval bar updates']],
    },
    points: {
      ja: ['<b>重い計算を別スレッドへ。</b>StockfishをWeb Workerで動かしているので、AIが考えている間も画面が固まらない。', '<b>難易度は10段階。</b>Stockfish本来のスキルレベルと探索の深さに加えて、「一定の確率でランダムな手を指す」設定を足した。チェスを初めて触る人でも勝てるようにしている。', '<b>「指す手」と「評価」を分けて扱う。</b>形勢判断のための探索と、AIが指すための探索が混ざると、関係ない手を指してしまうことがある。フラグで区別して、その結果を無視するようにした。', '<b>対局を続けたくなる機能。</b>持ち時間の設定（ブレット〜クラシカル）、PGN/FENでの保存と読み込み、棋譜のリプレイ、勝率などの統計、日本語と英語の切り替えに対応。', '<b>見た目の調整。</b>盤面テーマ、背景、駒の材質を変えられる。光の強さ（ブルーム）やカメラの速度も設定で調整できる。'],
      en: ['<b>Heavy work off the main thread.</b> Stockfish runs in a Web Worker, so the UI never freezes while it thinks.', '<b>Ten difficulty levels.</b> On top of Stockfish’s skill level and search depth, I added a chance of random moves so beginners can win too.', '<b>Separating “play” from “evaluate”.</b> When evaluation searches mixed with move searches, the AI sometimes played unrelated moves. A flag now tells them apart.', '<b>Features that keep you playing.</b> Time controls from bullet to classical, PGN/FEN save and load, replay, stats, and JP/EN.', '<b>Look and feel.</b> Board themes, backgrounds, piece materials, bloom strength and camera speed are all adjustable.'],
    },
    learn: { ja: 'AIに「何をどう伝えれば狙った動きになるか」を試しては直す、を繰り返した作品。指示が合っているのか分からず行き詰まった時期もあって、そのときはAI活用の事例集を参考にしながら進め方を見直した。', en: 'I kept testing and fixing how to tell an AI what I wanted. When I got stuck not knowing whether my instructions were right, I studied case studies of AI-assisted development and changed my approach.' },
  },
  {
    id: 'neon-typer', title: 'NEON//TYPER', cat: 'game', media: 'typer', play: 'games/neon-typer/', src: 'https://github.com/ryouriu159/ryo-lab/tree/main/src/neon-typer',
    feature: {
      kind: { ja: '日本語タイピング', en: 'Japanese typing' },
      intro: {
        ja: '「し」は shi でも si でも打てます。Javaで作ったタイピングゲームをブラウザに移植し、スマホのフリック入力にも対応しました。',
        en: 'Type し as shi or si. I brought my Java game to the browser, including support for Japanese flick input on phones.',
      },
      action: { ja: 'プレイする', en: 'Play now' },
      alt: { ja: 'NEON//TYPERで「ホットドッグ」を入力しているところ。中央に読みとキーの列、上下に残り時間とコンボが表示される。', en: 'Typing ホットドッグ in NEON//TYPER with a timer, kana prompt and combo counter.' },
      notes: [
        { x: 55, y: 56, title: { ja: '打ち方を一つに決めない', en: 'Multiple spellings' },
          body: { ja: '入力のたびに、残った読みから次に打てる候補を絞ります。「ん」の直後に母音が来る場合は、次のキーを待って判定します。', en: 'The parser narrows down the possible spellings as you type. Before a vowel, it waits for the next key to resolve ん.' } },
        { x: 84, y: 18, title: { ja: '演出と実力の評価を分ける', en: 'Skill and bonuses' },
          body: { ja: 'ボーナス中は色や音を変えています。ランクは入力速度と正確さで決まり、抽選結果には左右されません。', en: 'Colors and sounds change during bonuses. Speed and accuracy determine the final rank independently of bonus draws.' } },
        { x: 40, y: 79, title: { ja: 'Java版と同じ判定をWebでも', en: 'Porting the rules' },
          body: { ja: '元のJava版で使った判定と得点計算をJavaScriptで再実装。入力パターンをテストに残し、移植後も同じ結果になるか確かめました。', en: 'I ported the Java scoring and input rules to JavaScript and carried over test cases to check the same inputs on both versions.' } },
      ],
    },
    stack: ['Java 17', 'JavaFX', 'Maven', 'JUnit', 'GitHub Actions', 'JS (web port)'],
    one: { ja: 'JavaFXで作り、ブラウザへ移植したタイピングゲーム。スマホ版は日本語フリック入力にも対応。', en: 'A JavaFX typing game ported to the web. The mobile version supports Japanese flick input.' },
    about: {
      ja: '「打つたびに光って、弾けて、揺れて、鳴る」気持ちよさを最優先にした、JavaFXのタイピングゲーム（v1.1.0）。日本語（ローマ字）と英語の2モード、60秒・ENDLESS・苦手キー練習の3ルール、難易度3段階。ソースは約8,000行、テストは35件。Javaが入っていないPCでも動くインストーラまで用意した。さらにブラウザ版へ移植し、判定・得点・抽選のロジックは元のJavaと同じ計算のまま、テストもNode.jsに移して44件が通ることを確認した。スマホ版では、端末の日本語キーボード、ローマ字、ゲーム内キーから入力方法を選べる。',
      en: 'A JavaFX typing game (v1.1.0) built around one feeling: every keystroke flashes, bursts, shakes and sings. Japanese (romaji) and English modes, three rule sets, three difficulties. About 8,000 lines and 35 tests, with installers that run without Java. I then ported it to the browser, keeping the judging, scoring and lottery math identical to the Java code and moving the tests to Node.js (44 passing).',
    },
    flow: {
      ja: [['入力', 'キー入力を1文字ずつ受け取る'], ['ローマ字判定', '読みの今の位置から打ち方の候補を作って、入力が候補の先頭と一致するかを見る'], ['抽選と演出', '単語ごとにボーナスを抽選して、期待度の色・保留・煽り・FEVERで見せる'], ['記録', 'WPM・キーごとのミス率・実績を保存して、苦手キー練習に使う']],
      en: [['Input', 'Receive keys one at a time'], ['Romaji', 'Build candidate spellings from the current reading and match prefixes'], ['Bonus', 'Draw a bonus per word and stage it with colors, holds and FEVER'], ['Records', 'Save WPM, per-key misses and achievements for weak-key practice']],
    },
    points: {
      ja: ['<b>ローマ字の打ち方をいくつでも受け付ける。</b>shi/si/ci、tsu/tu、n/nn/xn、kya/kixya、kka/xtu など。特に「ん」は、nだけで確定させるか次の文字を見るまで保留するかの判断が難しくて、一番苦労したところ。', '<b>パチンコの演出をタイピングに。</b>「いつ来るか分からないご褒美」の研究（報酬予測誤差）をもとに、ボーナス単語、期待度の色、保留表示、煽り、FEVERを入れた。それでもランクはWPMと正確率だけで決まる、腕のゲーム。', '<b>安全とアクセシビリティ。</b>WCAG 2.3.1にならって点滅は1秒に3回以下。点滅を減らす設定、色だけに頼らない表示、日英切り替えにも対応。', '<b>音は全部プログラムで合成。</b>打鍵音は1打ごとに音階が上がり、単語を打ち切ると和音で締める。BGMは3種類。', '<b>製品として仕上げた。</b>JUnitのテスト35件。20fpsを切ったら自動でパーティクルを減らす。タグをpushするとWindows・Mac・Linux用のインストーラが自動で作られる。'],
      en: ['<b>Every romaji spelling works.</b> shi/si/ci, tsu/tu, n/nn/xn, kya/kixya, kka/xtu… Deciding when a single “n” is final was the hardest part.', '<b>Pachinko-style staging for typing.</b> Based on reward-prediction-error research: bonus words, expectation colors, holds and FEVER — while rank still depends only on WPM and accuracy.', '<b>Safety and accessibility.</b> Flashes stay at or under 3 per second (WCAG 2.3.1), with a reduced-flash option and labels that don’t rely on color.', '<b>All sound is synthesized.</b> Keystrokes climb a scale and finished words resolve on a chord. Three BGM tracks.', '<b>Shipped like a product.</b> 35 JUnit tests, automatic particle reduction under 20 fps, and CI that builds installers for three OSes on every tag.'],
    },
    learn: { ja: '個人制作。開発にはGitHub Copilotを使った。日本語入力の「当たり前」を再現する難しさと、「気持ちいい」を数字やルールで設計するおもしろさを知った作品。', en: 'A solo project developed with help from GitHub Copilot. I learned how hard “obvious” Japanese input is, and how fun it is to design “feels good” with numbers and rules.' },
  },
  {
    id: 'katana', title: '玉鋼 刀鍛冶', cat: 'game', media: 'katana', play: 'games/katana/',
    src: 'https://github.com/ryouriu159/ryo-lab/tree/main/games/katana',
    feature: {
      kind: { ja: '3Dシミュレーション', en: '3D simulation' },
      intro: { ja: '10工程で一振りを仕上げるゲームです。操作のタイミングや選択によって、刀の形や模様が変わります。', en: 'Ten stages, one unique result. Your choices and timing shape the 3D model and its surface patterns.' },
      action: { ja: '遊んでみる', en: 'Play now' },
      alt: { ja: '3Dの作業台に素材が並び、右側に選択内容と説明が表示されたゲーム画面。', en: 'The first scene shows a 3D workbench and a panel summarising the current selection.' },
      notes: [
        { x: 48, y: 46, title: { ja: '決まった完成モデルを使わない', en: 'A model built for each run' },
          body: { ja: '操作の結果を数値として持ち、Three.jsで断面をつないで形を作ります。毎回違うシルエットをその場で描けます。', en: 'The game stores each choice as a value. Three.js joins a series of cross sections to draw a different silhouette on each run.' } },
        { x: 27, y: 11, title: { ja: '10工程をひとつの体験に', en: 'Keeping ten stages connected' },
          body: { ja: '上部の工程表で現在地を示します。前の場面で選んだ内容は次に引き継ぎ、最後に形や表面の模様として見返せます。', en: 'The strip at the top tracks progress. Choices carry across scenes and reappear as changes to the final shape and texture.' } },
        { x: 82, y: 51, title: { ja: '初めての人には画面内で案内', en: 'Guidance inside the scene' },
          body: { ja: '3Dの作業台の隣に、今できる操作をまとめました。「かんたん」では、短い説明を順に読んで進められます。', en: 'Controls sit alongside the 3D scene. In easy mode, short prompts explain each interaction as it comes up.' } },
      ],
    },
    stack: ['JavaScript', 'Three.js', 'Canvas', 'Web Audio'],
    one: { ja: '刀を打つ10の工程を3Dで再現した鍛冶シミュレーション。選んだ材料と腕で、一振りごとに違う刀ができる。', en: 'A 3D katana-forging sim covering all ten steps. Your materials and your hands make every blade different.' },
    about: {
      ja: '玉鋼を選ぶところから、積み沸かし・鍛錬・造込み・火造り・土置き・焼き入れ・研ぎ・拵え・銘と鑑定まで、日本刀ができるまでの10工程を順に体験するゲーム。刀身はその場で3Dモデルを組み立て、地鉄の肌や刃文のテクスチャも打ち方に合わせて描き出す。',
      en: 'A game that walks through all ten steps of making a Japanese sword — choosing the steel, folding, constructing, shaping, clay coating, quenching, polishing, mounting, signing and appraisal. The blade is built as a 3D model on the fly, and its grain and temper line are drawn from how you worked it.',
    },
    flow: {
      ja: [['材料', '玉鋼の性質（粘り・冴え・まれに隕鉄）と炭の種類を選ぶ'], ['鍛える', 'タイミングよく槌を打ち、折り返しの向きで地鉄の肌が決まる'], ['形にする', '造込み・切先・反りを決め、断面を掃引して刀身の3Dモデルを作る'], ['仕上げ', '焼き入れの水と研ぎで刃文と働きが現れ、最後に鑑定される']],
      en: [['Materials', 'Pick steel traits (tough, keen, rarely meteoric) and the charcoal'], ['Forge', 'Time your hammer strikes; the folding pattern sets the grain'], ['Shape', 'Choose construction, tip and curve; sweep cross-sections into a 3D blade'], ['Finish', 'Quench water and polishing reveal the temper line, then the blade is appraised']],
    },
    points: {
      ja: ['<b>選択が結果に効く。</b>炭3種、鍛え方4種（柾目・板目・杢目・綾杉）、造込み4種、切先5種、焼き入れの水3種。精度が足りないと「四方詰め」は剥がれ、雪解け水は硬いが割れやすい、といった本物の鍛冶に近い損得をつけた。', '<b>刀身を手続き的に作る。</b>64の断面に幅・厚み・反り・切先の形を持たせ、それを掃引して棟・鎬地・平地の面を作る。4096×256の地鉄・刃文テクスチャも工程の結果から描く。', '<b>運の要素。</b>金筋・稲妻・映りなど12種類の「働き」が確率で現れ、刃切れなどの傷も出る。何本打っても同じ刀にならない。'],
      en: ['<b>Choices that matter.</b> Three charcoals, four folding styles, four constructions, five tip shapes, three quench waters. The finest construction peels apart if your folding was sloppy; snow-melt water hardens the edge but cracks easily.', '<b>A procedural blade.</b> 64 cross-sections carry width, thickness, curve and tip shape, swept into the ridge, side and flat faces. A 4096×256 texture for the grain and temper line is painted from your results.', '<b>Luck on top of skill.</b> Twelve kinds of rare blade activity can appear, and so can flaws. No two swords come out the same.'],
    },
    learn: { ja: '最初に作った2D版は「刀っぽくないし自由度がない」と感じて、全工程を3Dで作り直した。見た目の説得力が、遊ぶ人の没入感を大きく左右すると分かった。', en: 'My first 2D version didn’t feel like a sword and left no freedom, so I rebuilt every step in 3D. I learned how much visual credibility drives immersion.' },
  },
  {
    id: 'haisen-lab', title: '配線ラボ', cat: 'web', media: 'haisen', play: 'games/haisen-lab.html',
    src: 'https://github.com/ryouriu159/ryo-lab/blob/main/games/haisen-lab.html',
    stack: ['JavaScript', 'SVG', 'Python', 'Skulpt'],
    one: { ja: '画面で回路を組み、PythonからLEDを動かせる実習用のWebアプリ。', en: 'A virtual breadboard where you can wire a circuit and run Python.' },
    feature: {
      kind: { ja: '回路シミュレータ', en: 'Circuit simulator' },
      intro: { ja: '授業の実習で使った回路シミュレータです。画面で配線を組み、Pythonを書いて、LEDの反応を確かめられます。', en: 'A circuit simulator I used in class. Wire a breadboard, write Python and watch an LED respond in the browser.' },
      action: { ja: '回路を試す', en: 'Try the lab' },
      alt: { ja: 'Raspberry Piとブレッドボードを接続した「スイッチとLED」の例題。左に部品、右に設定が並ぶ。', en: 'A Raspberry Pi wired to a switch and LED, with parts on the left and settings on the right.' },
      notes: [
        { x: 52, y: 50, title: { ja: '穴の下のつながりまで判定', en: 'Connections beneath the board' },
          body: { ja: 'ブレッドボードの内部でつながる穴と、線で結んだ端子を同じグループにまとめます。配線を変えるたびに接続を計算し直します。', en: 'Holes linked inside the breadboard belong to the same group as pins joined by a wire. The groups are rebuilt after each edit.' } },
        { x: 30, y: 39, title: { ja: '同じ回路を二つの視点で見る', en: 'Two views of one circuit' },
          body: { ja: '部品ごとに端子のIDを決め、ブレッドボードと回路図で共有しました。図を切り替えても同じ端子の接続を追えます。', en: 'Each pin keeps its ID in the breadboard and schematic views, so you can follow the same connection across both.' } },
        { x: 81, y: 12, title: { ja: 'Pythonの出力をLEDに反映', en: 'Python controls the LED' },
          body: { ja: 'SkulptでPythonをブラウザ内で実行。プログラムが仮想のGPIOピンに出した信号を、回路の計算に渡します。', en: 'Skulpt runs Python in the browser. Signals written to virtual GPIO pins feed into the circuit simulation.' } },
      ],
    },
    about: {
      ja: '授業の実習で使った、配線とプログラムを一緒に確認できるアプリです。サンプルの「例題4 スイッチとLED」を開くと、画面のスイッチとLEDを結ぶ回路を見ながらPythonを試せます。',
      en: 'I used this app during electronics labs. Open the switch and LED example to inspect a circuit and try its Python program in the same workspace.',
    },
    flow: {
      ja: [['配置', '部品を選び、ブレッドボード上で端子を合わせる。'], ['接続', '導線と内部配線をたどり、つながった端子をまとめる。'], ['実行', 'Pythonの入出力を仮想のGPIOピンとやり取りする。'], ['表示', '回路の計算結果をLEDの表示やGPIOモニターに反映する。']],
      en: [['Place', 'Choose parts and place their pins on the breadboard.'], ['Connect', 'Group pins linked by wires and internal connections.'], ['Run', 'Exchange signals between Python and virtual GPIO pins.'], ['Display', 'Update the LED and GPIO monitor from the simulation.']],
    },
    points: {
      ja: ['<b>端子をグループにまとめる。</b>Union-Findを使い、複数の線や穴を経由した接続もまとめて判定します。', '<b>入出力を追えるようにする。</b>GPIOモニターには、プログラムが使うピンの番号と入出力の状態が並びます。'],
      en: ['<b>Grouping pins.</b> Union-Find resolves connections through several wires and connected holes.', '<b>Inspecting signals.</b> The GPIO monitor shows the pin numbers and input or output state used by the program.'],
    },
    learn: {
      ja: '配線の位置と、電気的につながっている端子の情報を分けて管理すると、同じ回路を実体図と回路図の両方で表現できます。',
      en: 'Keeping visual positions separate from electrical connections lets the same circuit appear as a breadboard and a schematic.',
    },
  },
  {
    id: 'workshop', title: 'RYO LAB / 3D Workshop', cat: 'web', play: 'workshop/',
    src: 'https://github.com/ryouriu159/ryo-lab/tree/main/workshop',
    stack: ['Three.js', 'WebGL', 'GLSL', 'Web Audio'],
    one: { ja: 'このサイトの背景を、そのまま歩ける3D展示室に。', en: 'Explore the portfolio’s opening scene on foot.' },
    about: { ja: '最初に見た景色から、そのまま歩き出せる工房です。入口で見せたい構図と、歩いたときに自然に見える奥行きをどう両立するかが課題でした。', en: 'The opening view doubles as a room you can walk through. The challenge was to keep its carefully composed first frame while giving visitors natural depth as they move.' },
    flow: {
      ja: [['構図', '見本の画像から奥行きと視点を調整'], ['描画', 'Three.jsで床・梁・家具の形を作り、材質と光を計算'], ['入力', 'カメラの向きと倍率を保ったまま歩行に切り替え'], ['移動', '床の目的地と障害物から歩ける経路を計算']],
      en: [['Composition', 'Match the viewpoint to a reference'], ['Rendering', 'Model the floor, beams and furniture and shade their surfaces'], ['Input', 'Hand control to the visitor without changing the lens or pose'], ['Movement', 'Plan a route around obstacles to the chosen floor position']],
    },
    points: {
      ja: ['<b>カメラは一つ。</b>入室時に視点をリセットすると、スクロールで近づいた景色が入口に戻ってしまいます。そこで、工房を描画したまま文字と操作パネルを入れ替えています。', '<b>動くものだけを毎回計算。</b>柱や棚の影を先に計算し、炎や水面には時間と操作に応じた変化を加えます。', '<b>実装と素材。</b>工房の構図にはAI生成画像を使用し、コードの作成と検証にも生成AIを活用しています。'],
      en: ['<b>One camera.</b> Resetting the pose lost the distance covered by scrolling. The same renderer stays on screen while the controls change.', '<b>Precomputed shadows.</b> Static shadows are baked while water and fire respond to time and input.', '<b>Tools.</b> Generative AI contributed to the reference image, code and testing.'],
    },
    learn: { ja: '入口から動かした直後の違和感は、カメラの位置だけでなく画角とスクロールバーの幅にも原因がありました。縦画面と横画面、スクロールの途中で同じ構図になるか確認しています。', en: 'The field of view and scrollbar width both mattered. I checked the framing in portrait, landscape and partway down the page.' },
  },
  {
    id: 'talkrank', title: 'TalkRank', cat: 'ai',
    stack: ['React', 'Claude API'],
    one: { ja: '会話の内容をClaude APIが採点するゲーム。話し方で点数が変わる。', en: 'A conversation game scored by AI — how you talk changes your score.' },
    about: { ja: 'AIが演じる相手と会話して、そのやり取りを別のAIが審査員として採点するゲーム。デイリーチャレンジや面接練習のモードもある。', en: 'You talk with a character played by one AI while another AI judges the conversation. Includes daily challenges and an interview-practice mode.' },
    flow: { ja: [['会話', 'AIが役になりきった相手と話す'], ['審査', '審査役のAIが会話の中身を読んで採点'], ['結果', 'スコアと機嫌メーターで反応が見える']], en: [['Talk', 'Chat with an AI in character'], ['Judge', 'A second AI reads the conversation and scores it'], ['Result', 'Score and a mood meter show the reaction']] },
    points: {
      ja: ['<b>役割を2つに分けた。</b>「会話の相手」と「審査員」を別のAIとして動かし、ゲームとしてちゃんと点数が付くようにした。', '<b>何度も作り直した。</b>作りながら設計を大きく見直して、v1からv4以上まで構造を作り直してきた。', '<b>続けて遊べる仕掛け。</b>デイリーチャレンジ、機嫌メーター、就活にも使える面接練習モード。'],
      en: ['<b>Two separate roles.</b> The partner and the judge are different AIs, so the game produces real scores.', '<b>Rebuilt many times.</b> I reworked the architecture from v1 to v4 and beyond while building it.', '<b>Reasons to come back.</b> Daily challenges, a mood meter, and an interview-practice mode.'],
    },
    learn: { ja: 'AIの出力をそのまま見せるだけじゃなくて、ゲームのルールにどう組み込むか。そこを設計する大切さを学んだ。', en: 'Not just showing AI output, but designing how it fits into game rules.' },
  },
  {
    id: 'shonai-drift', title: 'SHONAI DRIFT', cat: 'game',
    stack: ['JavaScript', 'Three.js', 'Single HTML'],
    one: { ja: '地元・庄内を舞台にしたブラウザ3Dレースゲーム。画面分割で2人対戦。', en: 'A browser 3D racing game set in my hometown, Shonai — with split-screen versus.' },
    about: { ja: 'Three.jsで作ったブラウザの3Dレースゲーム。HTMLファイル1つだけで動く。', en: 'A 3D racing game in Three.js that runs from a single HTML file.' },
    flow: { ja: [['車を選ぶ', '特徴の違う車タイプから選ぶ'], ['走る', 'コースを走り、ブーストパッドで加速'], ['スコア', 'タイムボーナスで点数が決まる']], en: [['Pick', 'Choose from car types with different handling'], ['Drive', 'Race the track and hit boost pads'], ['Score', 'Time bonuses decide the score']] },
    points: {
      ja: ['<b>画面分割で2人対戦。</b>1台のPCで2人が同時に遊べるように、画面を分けて描画している。', '<b>複数のコース。</b>Jungle RuinsやNeon Circuitなど、雰囲気の違うコースを用意した。', '<b>車ごとの個性とスコアの仕組み。</b>車のタイプで走り方が変わり、タイムボーナスでスコアが決まる。'],
      en: ['<b>Split-screen versus.</b> Two players on one PC, rendered in two viewports.', '<b>Several tracks.</b> Jungle Ruins, Neon Circuit and more, each with its own mood.', '<b>Character and scoring.</b> Car types drive differently; time bonuses decide the score.'],
    },
    learn: { ja: '1ファイルに3D描画・入力処理・ゲームの進行をまとめる中で、コードをどう整理するかを考えるようになった。', en: 'Fitting rendering, input and game flow into one file taught me to think about how code is organized.' },
  },
  {
    id: 'kabu-scope', title: 'KABU-SCOPE', cat: 'ai',
    stack: ['React', 'Claude API', 'Web Search'],
    one: { ja: '銘柄を入れると、AIが最新ニュースを検索して分析レポートを作る株分析アプリ。', en: 'Enter a ticker and AI searches the latest news to write an analysis.' },
    about: { ja: '銘柄を入れると、AIがWebで最新の情報を検索して分析をまとめる株分析アプリ。', en: 'A stock analysis app: AI searches the web for the latest information and summarizes it.' },
    flow: { ja: [['入力', '銘柄を指定'], ['検索', 'Claude APIのWeb検索で最新情報を集める'], ['分析', '集めた情報をまとめて表示']], en: [['Input', 'Choose a ticker'], ['Search', 'Collect fresh info with Claude’s web search'], ['Analyze', 'Summarize and display']] },
    points: { ja: ['<b>最新の情報を使う。</b>AIが学習した時点の知識だけに頼らずに、Web検索を組み合わせた。'], en: ['<b>Fresh information.</b> Combines web search instead of relying only on what the model already knows.'] },
    learn: { ja: '外部APIを組み合わせてアプリを作る流れを、ひと通り経験できた。', en: 'Experienced the full flow of building an app around external APIs.' },
  },
  {
    id: 'weather-jukebox', title: 'WEATHER JUKEBOX', cat: 'web',
    stack: ['Google Apps Script', 'iTunes API', 'QR'],
    one: { ja: '天気に合う曲を提案するWebアプリ。iTunes API・YouTube検索・QRコードを連携。', en: 'A web app that picks songs for today’s weather — iTunes API, YouTube search and QR codes.' },
    about: { ja: '授業で配られたGASのサンプルを大きく作り変えた作品。天気に合わせて曲を選んで、ウェブアプリとして公開した。', en: 'A heavy rework of a class sample in Google Apps Script: it chooses music for the weather and is published as a web app.' },
    flow: { ja: [['天気', '今の天気をもとにする'], ['選曲', 'iTunes APIで曲を探す'], ['再生', 'YouTube検索へのリンクとQRコードを出す']], en: [['Weather', 'Start from the current weather'], ['Pick', 'Find songs with the iTunes API'], ['Play', 'Show a YouTube search link and a QR code']] },
    points: { ja: ['<b>サンプルを作り変えた。</b>スプレッドシートで動くサンプルを、テーマのあるウェブアプリにした。', '<b>見た目と面白さ。</b>課題を「面白くて見た目のいいもの」にすることを目標にした。'], en: ['<b>Rebuilt the sample.</b> Turned a spreadsheet script into a themed web app.', '<b>Fun and good-looking.</b> The goal was to make a class assignment something people enjoy.'] },
    learn: { ja: '配られたコードを読んで、自分のアイデアに合わせて組み替える力がついた。', en: 'Learned to read given code and reshape it around my own idea.' },
  },
]

export type Game = { title: string; media?: string; href?: string; kind: L; keys: string; wip?: boolean }
export const games: Game[] = [
  { title: '玉鋼 刀鍛冶', media: 'katana', href: 'games/katana/', kind: { ja: '刀鍛冶シミュレーション', en: 'Katana forging sim' }, keys: 'MOUSE' },
  { title: 'Chess AI', media: 'chess', href: 'games/chess-ai/', kind: { ja: 'Stockfish 3Dチェス', en: 'Stockfish 3D chess' }, keys: 'MOUSE' },
  { title: 'MONDBLITZ', media: 'mondblitz', href: 'games/mondblitz.html', kind: { ja: '2Dアクション', en: '2D action' }, keys: 'WASD / J K L' },
  { title: 'PLANET FORGE', media: 'planet', href: 'games/planet-forge.html', kind: { ja: '3D惑星開拓', en: '3D planet automation' }, keys: 'WASD / MOUSE' },
  { title: '灰鉄の鍛冶屋', media: 'ashen', href: 'games/ashen-anvil.html', kind: { ja: '鍛冶シミュレーション', en: 'Blacksmith sim' }, keys: 'MOUSE' },
  { title: 'NEON//TYPER', media: 'typer', href: 'games/neon-typer/', kind: { ja: 'タイピング（JavaFX版をブラウザへ移植）', en: 'Typing (JavaFX → web port)' }, keys: 'KEYBOARD' },
  { title: 'DELVE', media: 'delve', href: 'games/delve.html', kind: { ja: 'ダンジョン探索', en: 'Dungeon crawler' }, keys: 'WASD' },
  { title: '3D Chess', media: 'chess3d', href: 'games/chess3d.html', kind: { ja: '3Dチェス', en: '3D chess' }, keys: 'MOUSE' },
  { title: '配線ラボ', media: 'haisen', href: 'games/haisen-lab.html', kind: { ja: '回路シミュレータ', en: 'Circuit simulator' }, keys: 'MOUSE' },
  { title: 'PIXEL//TYPER', kind: { ja: 'タイピング — 制作中', en: 'Typing — in progress' }, keys: '—', wip: true },
]
