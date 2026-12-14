// Each line is a complete solution in UCI notation, including Black or White's reply.
// Exercises count the solver's moves only. See tests/lessons.cjs for exhaustive verification.
export const lessons = [
  {
    id: 'back-rank',
    fen: '6k1/5ppp/8/8/8/8/5K2/3R4 w - - 0 27',
    title: {ja: "ポーンの壁", en: "The back rank"},
    goal: {ja: "白のルークで1手詰", en: "White to mate in one with the rook"},
    hint: {ja: "黒のポーン3個が、キングの前をふさいでいる。横から狙える段はどこ？", en: "Three pawns bar the way forward. Which rank can your rook sweep?"},
    explain: {ja: "Rd8#。8段目をルークが押さえると、黒のキングは左右にも前にも逃げられない。", en: "Rd8# covers the eighth rank. The pawns on f7, g7 and h7 seal every exit."},
    lines: [["d1d8"]]
  },
  {
    id: 'escort',
    fen: '7k/8/5K2/8/6Q1/8/8/8 w - - 0 27',
    title: {ja: "キングの護衛", en: "An escort for the queen"},
    goal: {ja: "白のクイーンで1手詰", en: "White to mate in one with the queen"},
    hint: {ja: "相手のキングの隣で、白のキングも守っているマスを探そう。", en: "Find a square beside the black king that your own king protects."},
    explain: {ja: "Qg7#。f6のキングがクイーンを守り、クイーンがg8とh7の両方を押さえる。", en: "Qg7# is safe because the king on f6 guards g7. The queen covers g8 and h7."},
    lines: [["g4g7"]]
  },
  {
    id: 'sealed',
    fen: '4k3/8/8/8/8/3n4/6PP/6RK b - - 0 27',
    title: {ja: "隅のナイトメア", en: "No room to run"},
    goal: {ja: "黒のナイトで1手詰", en: "Black to mate in one with the knight"},
    hint: {ja: "h1の周囲はすべて白い駒。ナイトが跳べるチェック先を探そう。", en: "Every square beside h1 is occupied by White. Where can the knight give check?"},
    explain: {ja: "Nf2#。ナイトのチェックは途中で遮れない。自分の駒で逃げ場を失う形を「窒息メイト」と呼ぶ。", en: "Nf2# cannot be blocked. A king trapped by its own pieces is the hallmark of smothered mate."},
    lines: [["d3f2"]]
  },
  {
    id: 'one-step',
    fen: 'k1N5/2K5/1P6/7p/8/8/8/8 w - - 0 27',
    title: {ja: "小さな一歩", en: "One small step"},
    goal: {ja: "白のポーンで1手詰", en: "White to mate in one with a pawn"},
    hint: {ja: "c8のナイトがa7を押さえている。ポーンが斜めに利くことを思い出そう。", en: "The knight on c8 covers a7. Remember that pawns attack diagonally."},
    explain: {ja: "b7#。ポーンは前に進んでa8を攻撃する。c7のキングがb7とb8を守るので、取ることも逃げることもできない。", en: "b7# attacks a8 diagonally. The white king covers b7 and b8, so neither capture nor escape is possible."},
    lines: [["b6b7"]]
  },
  {
    id: 'open-diagonal',
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2',
    title: {ja: "序盤の落とし穴", en: "The exposed king"},
    goal: {ja: "黒番、1手でチェックメイト", en: "Black to mate in one"},
    hint: {ja: "白がfポーンとgポーンを動かした。e1から右上の斜めの道をたどろう。", en: "White pushed both the f- and g-pawns. Trace the diagonal from e1 toward the h-file."},
    explain: {ja: "Qh4#。g3とf2が空き、白には合駒も逃げ場もない。キングの近くでポーンを動かすときは斜めの利きに注意。", en: "Qh4# runs straight through g3 and f2. Before pushing pawns beside your king, check which diagonals they leave open."},
    lines: [["d8h4"]]
  },
  {
    id: 'double-pressure',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    title: {ja: "二枚の利き", en: "Two against one"},
    goal: {ja: "白番、1手でチェックメイト", en: "White to mate in one"},
    hint: {ja: "h5のクイーンとc4のビショップ。両方が狙っているポーンはどれ？", en: "Follow the queen on h5 and the bishop on c4. Which pawn do they both attack?"},
    explain: {ja: "Qxf7#。f7はキングしか守っていない。ビショップがクイーンを支えているので、キングでは取り返せない。", en: "Qxf7# wins at once. Only the king guards f7, and the bishop on c4 rules out Kxf7."},
    lines: [["h5f7"]]
  },
  {
    id: 'arabian',
    fen: '7k/R7/5N2/8/8/8/5K2/8 w - - 0 27',
    title: {ja: "二つの出口", en: "Arabian mate"},
    goal: {ja: "白番、1手でチェックメイト", en: "White to mate in one"},
    hint: {ja: "ナイトを動かさずに、f6から利いているg8とh7を活用しよう。", en: "Keep the knight on f6. Its two key squares are g8 and h7."},
    explain: {ja: "Rh7#。ナイトがh7のルークを守り、g8への脱出も防ぐ。最後のg7はルークの利きに入る。", en: "Rh7# uses both jobs of the knight. It guards the rook on h7 and denies g8. The rook takes care of g7."},
    lines: [["a7h7"]]
  },
  {
    id: 'promotion',
    fen: '6k1/P4ppp/8/8/8/8/5K2/8 w - - 0 27',
    title: {ja: "昇格の選択", en: "Choose a promotion"},
    goal: {ja: "白番、1手詰。昇格先は2通り", en: "White to mate in one. Two promotions work."},
    hint: {ja: "a8から横に利く駒を選ぼう。", en: "Choose a promotion that controls the entire eighth rank from a8."},
    explain: {ja: "a8=Q#とa8=R#が正解。必要なのは8段目を横切る利きだけなので、ルークでも十分だ。", en: "Both a8=Q# and a8=R# work. Control of one rank is all you need, so a rook is enough."},
    lines: [["a7a8q"],["a7a8r"]]
  },
  {
    id: 'crossfire',
    fen: '6k1/4b3/8/5b2/8/8/3B4/2KR4 b - - 0 27',
    title: {ja: "交差する斜線", en: "Crossing diagonals"},
    goal: {ja: "黒のビショップで1手詰", en: "Black to mate in one with a bishop"},
    hint: {ja: "f5のビショップがb1とc2を押さえている。もう一方の色のマスからチェックしよう。", en: "The bishop on f5 covers b1 and c2. Give check on the opposite colour."},
    explain: {ja: "Ba3#。a3からb2を通ってc1へ。d1とd2は白の駒がふさいでいる。二枚のビショップを使うボーデンのメイトだ。", en: "Ba3# reaches c1 through b2. White blocks d1 and d2, while the second bishop covers the remaining exits. This is Boden’s mate."},
    lines: [["e7a3"]]
  },
  {
    id: 'knight-promotion',
    fen: '6br/5P1k/5K1p/8/8/8/8/8 w - - 0 27',
    title: {ja: "昇格の意外な答え", en: "An unexpected promotion"},
    goal: {ja: "白番、昇格で1手詰", en: "White to mate in one by promoting"},
    hint: {ja: "f8に置いた駒でh7を直接攻撃したい。どんな動きが必要？", en: "You want to attack h7 from f8. Which piece makes that move?"},
    explain: {ja: "f8=N#。ナイトならh7にチェックがかかる。g8の黒ビショップは、味方のルークがf8へ進む道までふさいでいる。", en: "f8=N# checks h7. The black bishop on g8 blocks its own rook from taking the newly promoted knight."},
    lines: [["f7f8n"]]
  },
  {
    id: 'long-castle',
    fen: '8/8/8/8/2bpr3/2pkp3/8/R3K1N1 w Q - 0 27',
    title: {ja: "二枚が動く一手", en: "Two pieces, one turn"},
    goal: {ja: "白番、1手でチェックメイト", en: "White to mate in one"},
    hint: {ja: "白のキングとルークはまだ動いていない。d1からのチェックとc2の封鎖を同時に。", en: "White still has queenside castling rights. Check along the d-file and cover c2 in the same move."},
    explain: {ja: "O-O-O#。キングをe1からc1へ動かすとルークもd1へ移る。Rd1+だけだとc2へ逃げられてしまう。", en: "O-O-O# brings the king to c1 and the rook to d1. A simple Rd1+ would leave c2 open."},
    lines: [["e1c1"]]
  },
  {
    id: 'passing',
    fen: '8/4N3/7p/R4Ppk/8/7K/8/8 w - g6 0 27',
    title: {ja: "消える二つの壁", en: "Two blockers vanish"},
    goal: {ja: "白番、1手でチェックメイト", en: "White to mate in one"},
    hint: {ja: "直前の黒の手はg7からg5。a5のルークとh5のキングの間を一手で空けよう。", en: "Black just played g7–g5. Clear the line between the rook on a5 and the king on h5 in one move."},
    explain: {ja: "fxg6#。アンパッサンでf5とg5が同時に空く。ルークが横からチェックし、g6のポーンもe7のナイトが守る。", en: "fxg6# en passant empties both f5 and g5. The rook gives check along the fifth rank and the knight on e7 protects g6."},
    lines: [["f5g6"]]
  },
  {
    id: 'battery',
    fen: '4r3/5k2/8/4r3/8/8/5PPP/1R4K1 b - - 0 27',
    title: {ja: "後ろのルーク", en: "The second rook"},
    goal: {ja: "黒番、黒の2手で詰める", en: "Black to mate in two"},
    hint: {ja: "e列に並んだルークを順番に使う。最初の一枚を白が取ったら？", en: "Use the two rooks on the e-file in turn. What happens when White captures the first one?"},
    explain: {ja: "Re1+ Rxe1 Rxe1#。先頭のルークで白のルークをe1へ誘い、後ろの一枚で取り返せば防ぐ駒がなくなる。", en: "Re1+ Rxe1 Rxe1#. The first rook draws the defender to e1. The second captures it, leaving nothing to block the check."},
    lines: [["e5e1","b1e1","e8e1"]]
  },
  {
    id: 'decoy',
    fen: '5r1k/6pp/7N/3Q4/8/8/8/4K3 w - - 0 27',
    title: {ja: "最後の空きマス", en: "Fill the last square"},
    goal: {ja: "白番、白の2手で詰める", en: "White to mate in two"},
    hint: {ja: "ナイトでf7からチェックする前に、g8に黒の駒を呼び込もう。", en: "Before giving check from f7, draw a black piece onto g8."},
    explain: {ja: "Qg8+! Rxg8 Nf7#。ナイトがg8を守るのでキングはクイーンを取れない。代わりに動いた黒ルークが、最後の逃げ道をふさぐ。", en: "Qg8+! Rxg8 Nf7#. The knight protects g8, so the rook must take the queen. That rook now blocks the last escape square."},
    lines: [["d5g8","f8g8","h6f7"]]
  },
  {
    id: 'opposition',
    fen: '1r6/8/8/8/8/2k5/8/K7 b - - 0 27',
    title: {ja: "チェックを急がずに", en: "No need to check yet"},
    goal: {ja: "黒番、黒の2手で詰める", en: "Black to mate in two"},
    hint: {ja: "b列のルークをそのままにして、黒のキングでa2への移動を待とう。", en: "Leave the rook on the b-file. Move the black king so it can take over the rook’s duties when White reaches a2."},
    explain: {ja: "Kc2! Ka2 Ra8#。c2のキングがb1・b2・b3をすべて押さえる。これでルークは安心してa列に移れる。", en: "Kc2! Ka2 Ra8#. The king on c2 covers b1, b2 and b3. That frees the rook to move to the a-file."},
    lines: [["c3c2","a1a2","b8a8"]]
  },
  {
    id: 'mirror',
    fen: 'k7/8/2K5/8/8/8/8/7R w - - 0 27',
    title: {ja: "二つの対称な解", en: "Mirror solutions"},
    goal: {ja: "白番、2手詰。初手は2通り", en: "White to mate in two. Two first moves work."},
    hint: {ja: "黒のキングはa7かb8へ動ける。白のキングを一歩進めて片方だけを残そう。", en: "The black king can step to a7 or b8. Give it only one of those choices with a king move."},
    explain: {ja: "Kb6! Kb8 Rh8# と Kc7! Ka7 Ra1#。どちらもキングで出口を絞り、ルークが盤の端を押さえる。", en: "Kb6! Kb8 Rh8# and Kc7! Ka7 Ra1# are mirror images. Your king limits the escape, then the rook seals the edge."},
    lines: [["c6b6","a8b8","h1h8"],["c6c7","a8a7","h1a1"]]
  },
  {
    id: 'pinned-knight',
    fen: '8/kn6/2K5/8/2p2Q2/8/8/8 w - - 0 27',
    title: {ja: "動けないナイト", en: "The pinned knight"},
    goal: {ja: "白番、どの応手にも2手で詰める", en: "White to mate in two against every defence"},
    hint: {ja: "b7のナイトの真後ろに黒のキングがいる。クイーンを同じ段に置いてみよう。", en: "The black king is directly behind the knight on b7. Can your queen line them up?"},
    explain: {ja: "Qc7! でナイトをピンする。Ka6にはQb6#。Ka8やc3ならQxb7#。クイーンを支える白キングの位置が決め手。", en: "Qc7! pins the knight. Meet Ka6 with Qb6#, and Ka8 or c3 with Qxb7#. The white king protects either landing square."},
    lines: [["f4c7","c4c3","c7b7"],["f4c7","a7a6","c7b6"],["f4c7","a7a8","c7b7"]]
  },
  {
    id: 'long-diagonal',
    fen: '8/8/8/3P4/8/5q2/K3p3/3k4 b - - 0 27',
    title: {ja: "最長の斜線", en: "The long diagonal"},
    goal: {ja: "黒番、どの応手にも2手で詰める", en: "Black to mate in two against every defence"},
    hint: {ja: "黒のキングでb列の逃げ道を押さえよう。白がポーンを動かすと、どの斜線が開く？", en: "Seal the b-file exits with your king. Which diagonal opens if White pushes the pawn?"},
    explain: {ja: "Kc2! でb1・b2・b3を封鎖。Ka1にはQa3#。d6ならd5が空くので、クイーンがf3からa8へ一気に走って詰む。", en: "Kc2! controls b1, b2 and b3. After Ka1 play Qa3#. After d6, the pawn clears d5 and the queen can travel all the way from f3 to a8 for mate."},
    lines: [["d1c2","a2a1","f3a3"],["d1c2","d5d6","f3a8"]]
  }
]
