// Bilingual project descriptions shared by the index and the case studies.
export const projects = [
  {
    "id": "chess-ai",
    "title": "Chess AI",
    "cat": "game",
    "media": "chess",
    "play": "games/chess-ai/",
    "src": "https://github.com/ryouriu159/ryo-lab/tree/main/games/chess-ai",
    "stack": [
      "JavaScript",
      "Three.js",
      "Web Worker",
      "Stockfish"
    ],
    "one": {
      "ja": "駒を選ぶと、指せる場所が光ります。1手詰から始めて、10段階のAIとの対局へ。",
      "en": "Pick a piece to see legal moves. Try a mate in one, then play against ten AI levels."
    },
    "about": {
      "ja": "高校でチームを組み、生成AIにチェスゲームを作らせて仮説検証を繰り返した経験が出発点です。3Dの見栄えと、奥の駒まで正確に選べる操作性の両立に取り組みました。",
      "en": "The project started with a high-school team experiment in generating chess games with AI. The challenge was to keep depth and character in the pieces while making every square easy to select."
    },
    "flow": {
      "ja": [
        [
          "入力",
          "3Dのクリックと2Dのキー操作を同じ座標へ"
        ],
        [
          "判定",
          "自分のキングが危険になる手を除外"
        ],
        [
          "探索",
          "Web Workerに局面と手順を渡す"
        ],
        [
          "再生",
          "着手の履歴から各局面を再構築"
        ]
      ],
      "en": [
        [
          "Input",
          "Map 3D picks and 2D keyboard input to squares"
        ],
        [
          "Rules",
          "Remove moves that expose the king"
        ],
        [
          "Search",
          "Send the position and history to a worker"
        ],
        [
          "Review",
          "Reconstruct positions from recorded moves"
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>盤面をひとつの状態で管理。</b>3Dと2Dで指し手の判定を共有し、局面を保ったまま表示を切り替えられます。",
        "<b>計算中も操作できるように。</b>Stockfishの手の探索を別スレッドで実行します。起動できない場合はブラウザ内の軽量AIに切り替えます。",
        "<b>指し手を数えてルールを検証。</b>初期局面から4手先までの197,281通りを照合。18問の詰め問題でも、正解の手と相手の全応手を検査します。",
        "<b>対局を壊さず振り返る。</b>棋譜の再生には別の局面を使います。グラフは駒の点数差を示し、棋譜はPGNで保存できます。"
      ],
      "en": [
        "<b>Shared position.</b> Both boards use the same rules, so switching views preserves every move.",
        "<b>Responsive play.</b> Stockfish searches in a worker. A smaller local engine takes over if it cannot start.",
        "<b>Rule checks.</b> Tests count all 197,281 positions at depth four from the start. Each of the 18 puzzles is checked against every legal reply.",
        "<b>Independent review.</b> Rebuild moves on a separate position, inspect material balance and export PGN."
      ]
    },
    "learn": {
      "ja": "AIに「何をどう伝えれば狙った動きになるか」を試しては直す、を繰り返した作品。指示が合っているのか分からず行き詰まった時期もあって、そのときはAI活用の事例集を参考にしながら進め方を見直した。",
      "en": "I kept testing and fixing how to tell an AI what I wanted. When I got stuck not knowing whether my instructions were right, I studied case studies of AI-assisted development and changed my approach."
    }
  },
  {
    "id": "neon-typer",
    "title": "NEON//TYPER",
    "cat": "game",
    "media": "typer",
    "play": "games/neon-typer/",
    "src": "https://github.com/ryouriu159/ryo-lab/tree/main/games/neon-typer",
    "stack": [
      "JavaFX",
      "JavaScript",
      "Web Audio",
      "JUnit"
    ],
    "one": {
      "ja": "「し」は shi でも si でも正解。PCなら30秒で試せて、スマホでは使い慣れたフリックで入力できます。",
      "en": "Accepts both shi and si for し. Try 30 seconds on desktop, or play with a mobile keyboard."
    },
    "about": {
      "ja": "「打つたびに光って、弾けて、揺れて、鳴る」気持ちよさを最優先にした、JavaFXのタイピングゲーム（v1.1.0）。日本語（ローマ字）と英語の2モード、60秒・ENDLESS・苦手キー練習の3ルール、難易度3段階。ソースは約8,000行、テストは35件。Javaが入っていないPCでも動くインストーラまで用意した。さらにブラウザ版へ移植し、判定・得点・抽選のロジックは元のJavaと同じ計算のまま、テストもNode.jsに移して44件が通ることを確認した。スマホ版では、端末の日本語キーボード、ローマ字、ゲーム内キーから入力方法を選べる。",
      "en": "A JavaFX typing game (v1.1.0) built around one feeling: every keystroke flashes, bursts, shakes and sings. Japanese (romaji) and English modes, three rule sets, three difficulties. About 8,000 lines and 35 tests, with installers that run without Java. I then ported it to the browser, keeping the judging, scoring and lottery math identical to the Java code and moving the tests to Node.js (44 passing)."
    },
    "flow": {
      "ja": [
        [
          "入力",
          "キー入力を1文字ずつ受け取る"
        ],
        [
          "ローマ字判定",
          "読みの今の位置から打ち方の候補を作って、入力が候補の先頭と一致するかを見る"
        ],
        [
          "抽選と演出",
          "単語ごとにボーナスを抽選して、期待度の色・保留・煽り・FEVERで見せる"
        ],
        [
          "記録",
          "WPM・キーごとのミス率・実績を保存して、苦手キー練習に使う"
        ]
      ],
      "en": [
        [
          "Input",
          "Receive keys one at a time"
        ],
        [
          "Romaji",
          "Build candidate spellings from the current reading and match prefixes"
        ],
        [
          "Bonus",
          "Draw a bonus per word and stage it with colors, holds and FEVER"
        ],
        [
          "Records",
          "Save WPM, per-key misses and achievements for weak-key practice"
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>ローマ字の打ち方をいくつでも受け付ける。</b>shi/si/ci、tsu/tu、n/nn/xn、kya/kixya、kka/xtu など。特に「ん」は、nだけで確定させるか次の文字を見るまで保留するかの判断が難しくて、一番苦労したところ。",
        "<b>入力の途中で誤判定しない。</b>確定前のかなと変換済みの文字列を分け、削除や濁点の入力を扱います。",
        "<b>苦手な単語をもう一度。</b>ミスした語を取り出して個別に練習できます。練習の結果と本番のスコアは分けて記録します。"
      ],
      "en": [
        "<b>Every romaji spelling works.</b> shi/si/ci, tsu/tu, n/nn/xn, kya/kixya, kka/xtu… Deciding when a single “n” is final was the hardest part.",
        "<b>Respect composition.</b> Distinguish composing text from committed kana and handle edits and combining marks.",
        "<b>Practice mistakes.</b> Retry missed words without inflating scores or experience."
      ]
    },
    "learn": {
      "ja": "個人制作。開発にはGitHub Copilotを使った。日本語入力の「当たり前」を再現する難しさと、「気持ちいい」を数字やルールで設計するおもしろさを知った作品。",
      "en": "A solo project developed with help from GitHub Copilot. I learned how hard “obvious” Japanese input is, and how fun it is to design “feels good” with numbers and rules."
    }
  },
  {
    "id": "katana",
    "title": "玉鋼 刀鍛冶",
    "cat": "game",
    "play": "games/katana/",
    "src": "https://github.com/ryouriu159/ryo-lab/tree/main/games/katana",
    "stack": [
      "JavaScript",
      "Three.js",
      "Canvas",
      "Web Audio"
    ],
    "media": "katana",
    "one": {
      "ja": "音と光で操作の手応えを表現した3Dシミュレーション。",
      "en": "A 3D simulation with visual and audio feedback."
    },
    "about": {
      "ja": "工房の雰囲気や画面の演出にこだわったブラウザゲームです。",
      "en": "A browser game focused on atmosphere, light and sound."
    },
    "flow": {
      "ja": [],
      "en": []
    },
    "points": {
      "ja": [],
      "en": []
    }
  },
  {
    "id": "haisen-lab",
    "title": "配線ラボ",
    "cat": "web",
    "media": "haisen",
    "play": "games/haisen-lab.html",
    "src": "https://github.com/ryouriu159/ryo-lab/tree/main/games/haisen",
    "stack": [
      "JavaScript",
      "SVG",
      "Python",
      "Skulpt"
    ],
    "one": {
      "ja": "PythonでLEDを制御し、入力と出力の波形を比較できます。全7章の実習書から、測定結果と考察を印刷できます。",
      "en": "Control an LED with Python, compare two signals and work through seven experiments with printable worksheets."
    },
    "about": {
      "ja": "基板図鑑で端子の位置を調べ、実習回路で配線とプログラムを一緒に確認できます。サンプルの「例題4 スイッチとLED」を開くと、画面のスイッチとLEDを結ぶ回路を見ながらPythonを試せます。",
      "en": "Find a pin on the 3D board and trace it in the circuit. Open the switch and LED example to inspect a circuit and try its Python program in the same workspace."
    },
    "flow": {
      "ja": [
        [
          "配置",
          "部品を選び、ブレッドボード上で端子を合わせる。"
        ],
        [
          "接続",
          "導線と内部配線をたどり、つながった端子をまとめる。"
        ],
        [
          "実行",
          "Pythonの入出力を仮想のGPIOピンとやり取りする。"
        ],
        [
          "表示",
          "回路の計算結果をLEDの表示やGPIOモニターに反映する。"
        ]
      ],
      "en": [
        [
          "Place",
          "Choose parts and place their pins on the breadboard."
        ],
        [
          "Connect",
          "Group pins linked by wires and internal connections."
        ],
        [
          "Run",
          "Exchange signals between Python and virtual GPIO pins."
        ],
        [
          "Display",
          "Update the LED and GPIO monitor from the simulation."
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>信号を2点で比べる。</b>スイッチの入力とLEDへの出力を同じ時間軸で描き、波形のデータをCSVに保存できます。",
        "<b>配線をたどる。</b>診断結果から該当する部品に移動できます。実体図、回路図、3D表示は同じ回路データを使います。",
        "<b>端子をグループにまとめる。</b>Union-Findを使い、複数の線や穴を経由した接続もまとめて判定します。",
        "<b>入出力を追えるようにする。</b>GPIOモニターには、プログラムが使うピンの番号と入出力の状態が並びます。"
      ],
      "en": [
        "<b>Comparing signals.</b> Switch input and LED output share a time axis. The recorded data can be exported to CSV.",
        "<b>Tracing a connection.</b> Jump to a component from diagnostics. The breadboard, schematic and 3D views share one circuit model.",
        "<b>Grouping pins.</b> Union-Find resolves connections through several wires and connected holes.",
        "<b>Inspecting signals.</b> The GPIO monitor shows the pin numbers and input or output state used by the program."
      ]
    },
    "learn": {
      "ja": "配線の位置と、電気的につながっている端子の情報を分けて管理すると、同じ回路を実体図と回路図の両方で表現できます。",
      "en": "Keeping visual positions separate from electrical connections lets the same circuit appear as a breadboard and a schematic."
    }
  },
  {
    "id": "workshop",
    "title": "3D Workshop",
    "cat": "web",
    "play": "workshop/",
    "src": "https://github.com/ryouriu159/ryo-lab/tree/main/workshop",
    "stack": [
      "Three.js",
      "WebGL",
      "GLSL",
      "Web Audio"
    ],
    "one": {
      "ja": "木の梁と青い炎のある工房。机に近づくと、そこからゲームを開けます。",
      "en": "An interactive 3D gallery with a glowing hearth. Approach each exhibit to open its project."
    },
    "about": {
      "ja": "最初に見た景色から、そのまま歩き出せる工房です。入口で見せたい構図と、歩いたときに自然に見える奥行きをどう両立するかが課題でした。",
      "en": "The opening view doubles as a room you can walk through. The challenge was to keep its carefully composed first frame while giving visitors natural depth as they move."
    },
    "flow": {
      "ja": [
        [
          "構図",
          "見本の画像から奥行きと視点を調整"
        ],
        [
          "描画",
          "Three.jsで床・梁・家具の形を作り、材質と光を計算"
        ],
        [
          "入力",
          "カメラの向きと倍率を保ったまま歩行に切り替え"
        ],
        [
          "移動",
          "床の目的地と障害物から歩ける経路を計算"
        ]
      ],
      "en": [
        [
          "Composition",
          "Match the viewpoint to a reference"
        ],
        [
          "Rendering",
          "Model the floor, beams and furniture and shade their surfaces"
        ],
        [
          "Input",
          "Hand control to the visitor without changing the lens or pose"
        ],
        [
          "Movement",
          "Plan a route around obstacles to the chosen floor position"
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>カメラは一つ。</b>入室時に視点をリセットすると、スクロールで近づいた景色が入口に戻ってしまいます。そこで、工房を描画したまま文字と操作パネルを入れ替えています。",
        "<b>動くものだけを毎回計算。</b>柱や棚の影を先に計算し、炎や水面には時間と操作に応じた変化を加えます。",
        "<b>実装と素材。</b>工房の構図にはAI生成画像を使用し、コードの作成と検証にも生成AIを活用しています。"
      ],
      "en": [
        "<b>One camera.</b> Resetting the pose lost the distance covered by scrolling. The same renderer stays on screen while the controls change.",
        "<b>Precomputed shadows.</b> Static shadows are baked while water and fire respond to time and input.",
        "<b>Tools.</b> Generative AI contributed to the reference image, code and testing."
      ]
    },
    "learn": {
      "ja": "入口から動かした直後の違和感は、カメラの位置だけでなく画角とスクロールバーの幅にも原因がありました。縦画面と横画面、スクロールの途中で同じ構図になるか確認しています。",
      "en": "The field of view and scrollbar width both mattered. I checked the framing in portrait, landscape and partway down the page."
    }
  },
  {
    "id": "talkrank",
    "title": "TalkRank",
    "cat": "ai",
    "stack": [
      "React",
      "Claude API"
    ],
    "one": {
      "ja": "会話の内容をClaude APIが採点するゲーム。話し方で点数が変わる。",
      "en": "A conversation game scored by AI — how you talk changes your score."
    },
    "about": {
      "ja": "AIが演じる相手と会話して、そのやり取りを別のAIが審査員として採点するゲーム。デイリーチャレンジや面接練習のモードもある。",
      "en": "You talk with a character played by one AI while another AI judges the conversation. Includes daily challenges and an interview-practice mode."
    },
    "flow": {
      "ja": [
        [
          "会話",
          "AIが役になりきった相手と話す"
        ],
        [
          "審査",
          "審査役のAIが会話の中身を読んで採点"
        ],
        [
          "結果",
          "スコアと機嫌メーターで反応が見える"
        ]
      ],
      "en": [
        [
          "Talk",
          "Chat with an AI in character"
        ],
        [
          "Judge",
          "A second AI reads the conversation and scores it"
        ],
        [
          "Result",
          "Score and a mood meter show the reaction"
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>役割を2つに分けた。</b>「会話の相手」と「審査員」を別のAIとして動かし、ゲームとしてちゃんと点数が付くようにした。",
        "<b>何度も作り直した。</b>作りながら設計を大きく見直して、v1からv4以上まで構造を作り直してきた。",
        "<b>続けて遊べる仕掛け。</b>デイリーチャレンジ、機嫌メーター、就活にも使える面接練習モード。"
      ],
      "en": [
        "<b>Two separate roles.</b> The partner and the judge are different AIs, so the game produces real scores.",
        "<b>Rebuilt many times.</b> I reworked the architecture from v1 to v4 and beyond while building it.",
        "<b>Reasons to come back.</b> Daily challenges, a mood meter, and an interview-practice mode."
      ]
    },
    "learn": {
      "ja": "AIの出力をそのまま見せるだけじゃなくて、ゲームのルールにどう組み込むか。そこを設計する大切さを学んだ。",
      "en": "Not just showing AI output, but designing how it fits into game rules."
    }
  },
  {
    "id": "shonai-drift",
    "title": "SHONAI DRIFT",
    "cat": "game",
    "stack": [
      "JavaScript",
      "Three.js",
      "Single HTML"
    ],
    "one": {
      "ja": "地元・庄内を舞台にしたブラウザ3Dレースゲーム。画面分割で2人対戦。",
      "en": "A browser 3D racing game set in my hometown, Shonai — with split-screen versus."
    },
    "about": {
      "ja": "Three.jsで作ったブラウザの3Dレースゲーム。HTMLファイル1つだけで動く。",
      "en": "A 3D racing game in Three.js that runs from a single HTML file."
    },
    "flow": {
      "ja": [
        [
          "車を選ぶ",
          "特徴の違う車タイプから選ぶ"
        ],
        [
          "走る",
          "コースを走り、ブーストパッドで加速"
        ],
        [
          "スコア",
          "タイムボーナスで点数が決まる"
        ]
      ],
      "en": [
        [
          "Pick",
          "Choose from car types with different handling"
        ],
        [
          "Drive",
          "Race the track and hit boost pads"
        ],
        [
          "Score",
          "Time bonuses decide the score"
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>画面分割で2人対戦。</b>1台のPCで2人が同時に遊べるように、画面を分けて描画している。",
        "<b>複数のコース。</b>Jungle RuinsやNeon Circuitなど、雰囲気の違うコースを用意した。",
        "<b>車ごとの個性とスコアの仕組み。</b>車のタイプで走り方が変わり、タイムボーナスでスコアが決まる。"
      ],
      "en": [
        "<b>Split-screen versus.</b> Two players on one PC, rendered in two viewports.",
        "<b>Several tracks.</b> Jungle Ruins, Neon Circuit and more, each with its own mood.",
        "<b>Character and scoring.</b> Car types drive differently; time bonuses decide the score."
      ]
    },
    "learn": {
      "ja": "1ファイルに3D描画・入力処理・ゲームの進行をまとめる中で、コードをどう整理するかを考えるようになった。",
      "en": "Fitting rendering, input and game flow into one file taught me to think about how code is organized."
    }
  },
  {
    "id": "kabu-scope",
    "title": "KABU-SCOPE",
    "cat": "ai",
    "stack": [
      "React",
      "Claude API",
      "Web Search"
    ],
    "one": {
      "ja": "銘柄を入れると、AIが最新ニュースを検索して分析レポートを作る株分析アプリ。",
      "en": "Enter a ticker and AI searches the latest news to write an analysis."
    },
    "about": {
      "ja": "銘柄を入れると、AIがWebで最新の情報を検索して分析をまとめる株分析アプリ。",
      "en": "A stock analysis app: AI searches the web for the latest information and summarizes it."
    },
    "flow": {
      "ja": [
        [
          "入力",
          "銘柄を指定"
        ],
        [
          "検索",
          "Claude APIのWeb検索で最新情報を集める"
        ],
        [
          "分析",
          "集めた情報をまとめて表示"
        ]
      ],
      "en": [
        [
          "Input",
          "Choose a ticker"
        ],
        [
          "Search",
          "Collect fresh info with Claude’s web search"
        ],
        [
          "Analyze",
          "Summarize and display"
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>最新の情報を使う。</b>AIが学習した時点の知識だけに頼らずに、Web検索を組み合わせた。"
      ],
      "en": [
        "<b>Fresh information.</b> Combines web search instead of relying only on what the model already knows."
      ]
    },
    "learn": {
      "ja": "外部APIを組み合わせてアプリを作る流れを、ひと通り経験できた。",
      "en": "Experienced the full flow of building an app around external APIs."
    }
  },
  {
    "id": "weather-jukebox",
    "title": "WEATHER JUKEBOX",
    "cat": "web",
    "stack": [
      "Google Apps Script",
      "iTunes API",
      "QR"
    ],
    "one": {
      "ja": "天気に合う曲を提案するWebアプリ。iTunes API・YouTube検索・QRコードを連携。",
      "en": "A web app that picks songs for today’s weather — iTunes API, YouTube search and QR codes."
    },
    "about": {
      "ja": "授業で配られたGASのサンプルを大きく作り変えた作品。天気に合わせて曲を選んで、ウェブアプリとして公開した。",
      "en": "A heavy rework of a class sample in Google Apps Script: it chooses music for the weather and is published as a web app."
    },
    "flow": {
      "ja": [
        [
          "天気",
          "今の天気をもとにする"
        ],
        [
          "選曲",
          "iTunes APIで曲を探す"
        ],
        [
          "再生",
          "YouTube検索へのリンクとQRコードを出す"
        ]
      ],
      "en": [
        [
          "Weather",
          "Start from the current weather"
        ],
        [
          "Pick",
          "Find songs with the iTunes API"
        ],
        [
          "Play",
          "Show a YouTube search link and a QR code"
        ]
      ]
    },
    "points": {
      "ja": [
        "<b>サンプルを作り変えた。</b>スプレッドシートで動くサンプルを、テーマのあるウェブアプリにした。",
        "<b>見た目と面白さ。</b>課題を「面白くて見た目のいいもの」にすることを目標にした。"
      ],
      "en": [
        "<b>Rebuilt the sample.</b> Turned a spreadsheet script into a themed web app.",
        "<b>Fun and good-looking.</b> The goal was to make a class assignment something people enjoy."
      ]
    },
    "learn": {
      "ja": "配られたコードを読んで、自分のアイデアに合わせて組み替える力がついた。",
      "en": "Learned to read given code and reshape it around my own idea."
    }
  }
]
export const games = [
  {
    "title": "玉鋼 刀鍛冶",
    "media": "katana",
    "href": "games/katana/",
    "kind": {
      "ja": "刀鍛冶シミュレーション",
      "en": "Katana forging sim"
    },
    "keys": "MOUSE"
  },
  {
    "title": "Chess AI",
    "media": "chess",
    "href": "games/chess-ai/",
    "kind": {
      "ja": "Stockfish 3Dチェス",
      "en": "Stockfish 3D chess"
    },
    "keys": "MOUSE"
  },
  {
    "title": "MONDBLITZ",
    "media": "mondblitz",
    "href": "games/mondblitz.html",
    "kind": {
      "ja": "2Dアクション",
      "en": "2D action"
    },
    "keys": "WASD / J K L"
  },
  {
    "title": "PLANET FORGE",
    "media": "planet",
    "href": "games/planet-forge.html",
    "kind": {
      "ja": "3D惑星開拓",
      "en": "3D planet automation"
    },
    "keys": "WASD / MOUSE"
  },
  {
    "title": "灰鉄の鍛冶屋",
    "media": "ashen",
    "href": "games/ashen-anvil.html",
    "kind": {
      "ja": "鍛冶シミュレーション",
      "en": "Blacksmith sim"
    },
    "keys": "MOUSE"
  },
  {
    "title": "NEON//TYPER",
    "media": "typer",
    "href": "games/neon-typer/",
    "kind": {
      "ja": "タイピング（JavaFX版をブラウザへ移植）",
      "en": "Typing (JavaFX → web port)"
    },
    "keys": "KEYBOARD"
  },
  {
    "title": "DELVE",
    "media": "delve",
    "href": "games/delve.html",
    "kind": {
      "ja": "ダンジョン探索",
      "en": "Dungeon crawler"
    },
    "keys": "WASD"
  },
  {
    "title": "3D Chess",
    "media": "chess3d",
    "href": "games/chess3d.html",
    "kind": {
      "ja": "3Dチェス",
      "en": "3D chess"
    },
    "keys": "MOUSE"
  },
  {
    "title": "配線ラボ",
    "media": "haisen",
    "href": "games/haisen-lab.html",
    "kind": {
      "ja": "回路シミュレータ",
      "en": "Circuit simulator"
    },
    "keys": "MOUSE"
  }
]
