'use strict'
// Run from any directory with Node.js 18+ and no installed dependencies.
// node tests/chess.cjs
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')

const read = file => readFileSync(join(__dirname, '..', 'games', 'chess-ai', file), 'utf8')
const main = read('main.js')
// Load the real game classes without executing the Three.js imports or WebGL boot.
function section(start, end) {
  const first = main.indexOf(start)
  const last = main.indexOf(end, first)
  assert(first >= 0 && last > first, 'Missing source boundary for ' + start)
  return main.slice(first, last)
}
const {PGNManager, ChessEngine, GameManager} = Function('document',
  section('class PGNManager {', 'class MaterialFactory {') +
  section('class GameManager {', "window.addEventListener('DOMContentLoaded'") +
  '\nreturn {PGNManager, ChessEngine, GameManager}'
)({getElementById: () => ({})})
const studySource = read('study.js').replace(/^export function /gm, 'function ')
const buildStudy = Function(studySource + '\nreturn buildStudy')()

function create(fen) {
  const game = {
    chessEngine: new ChessEngine(), pgnManager: new PGNManager(),
    ai: {settings: {enabled: false}}, lang: {t: key => key},
    recreatePiecesFromBoard() {}, updateUI() {}, hideExportDialog() {},
    showToast(key) { this.message = key }
  }
  if (fen) {
    GameManager.prototype.importFEN.call(game, fen)
    assert.equal(game.message, 'gameLoaded')
    assert.equal(game.chessEngine.reviewFEN, fen)
  }
  return game
}

function play(game, sequence) {
  const file = char => 'abcdefgh'.indexOf(char)
  for (const m of sequence.split(' ')) {
    const result = game.chessEngine.makeMove(
      Number(m[1])-1, file(m[0]), Number(m[3])-1, file(m[2]), m[4])
    assert.ok(result, 'Rejected test move ' + m)
  }
}

function review(game) {
  const before = JSON.stringify(game)
  const study = buildStudy(game)
  assert.equal(JSON.stringify(game), before, 'Review modified the live game')
  if (!study.sample) {
    assert.equal(study.frames.length, game.chessEngine.moveHistory.length + 1)
    assert.deepEqual(study.frames.at(-1).board, game.chessEngine.board)
    assert.equal(study.frames.at(-1).turn, game.chessEngine.currentPlayer)
  }
  for (const frame of study.frames) {
    const decoded = game.pgnManager.parseFEN(frame.fen)
    assert.deepEqual(decoded.board, frame.board)
    assert.equal(decoded.currentPlayer, frame.turn)
    assert.equal(decoded.fullMoveNumber, frame.number)
  }
  return study
}

test('opening example shows both castles and a temporary bishop advantage', () => {
  const {sample, frames, pgn} = review(create())
  assert.equal(sample, true)
  assert.equal(frames.length, 17)
  assert.equal(frames[11].board[0][5].type, 'r')
  assert.equal(frames[12].board[7][6].type, 'k')
  assert.equal(frames[12].fen.split(' ')[2], '-')
  assert.equal(frames[15].material, 3)
  assert.equal(frames[16].material, 0)
  assert.match(pgn, /6\. O-O O-O/)
  assert.ok(pgn.trim().split('\n').every(line => line.length <= 80))
})

test('en passant, its target square and undo are reflected in fresh reviews', () => {
  const game = create()
  play(game, 'e2e4 a7a6 e4e5 d7d5 e5d6')
  const {frames, pgn} = review(game)
  assert.equal(frames[4].fen.split(' ')[3], 'd6')
  assert.equal(frames[5].board[4][3], null)
  assert.equal(frames[5].material, 1)
  assert.match(pgn, /exd6/)
  game.chessEngine.undoMove()
  assert.equal(review(game).frames.at(-1).material, 0)
  assert.equal(frames[5].material, 1)
})

test('review and live game are independent when play continues', () => {
  const game = create()
  play(game, 'e2e4')
  const study = review(game)
  const snapshot = JSON.stringify(study)
  play(game, 'e7e5 g1f3')
  assert.equal(JSON.stringify(study), snapshot)
  assert.equal(review(game).frames.length, 4)
  assert.equal(study.frames[1].fen, 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1')
})

test('checkmate has consistent PGN header and movetext', () => {
  const game = create()
  play(game, 'f2f3 e7e5 g2g4 d8h4')
  const {pgn} = review(game)
  assert.ok(pgn.includes('[Result "0-1"]'))
  assert.ok(pgn.trim().endsWith('Qh4# 0-1'))
})

test('custom start, underpromotion and reset', () => {
  const fen = '4k3/P7/8/8/8/8/8/4K3 w - - 0 16'
  const game = create(fen)
  assert.equal(review(game).frames.length, 1)
  play(game, 'a7a8n')
  const {frames, pgn} = review(game)
  assert.ok(pgn.includes('[SetUp "1"]'))
  assert.ok(pgn.includes('[FEN "' + fen + '"]'))
  assert.ok(pgn.includes('16. a8=N'))
  assert.deepEqual(frames[1].board[7][0], {type: 'n', color: 'w'})
  game.chessEngine.reset()
  assert.equal(review(game).sample, true)
})

test('custom FEN with Black starting on move 14 preserves turn numbering', () => {
  const game = create('4k3/8/8/8/8/8/p7/4K3 b - - 0 14')
  play(game, 'a2a1q')
  const {frames, pgn} = review(game)
  assert.ok(pgn.includes('14... a1=Q+'))
  assert.equal(frames[1].number, 15)
  assert.equal(frames[1].material, -9)
})

test('notation distinguishes legal knights by file or rank', () => {
  const byFile = create('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1')
  play(byFile, 'b1d2')
  assert.equal(review(byFile).frames[1].label, 'Nbd2')
  const byRank = create('4k3/8/8/8/8/1N6/8/1N2K3 w - - 0 1')
  play(byRank, 'b3d2')
  assert.equal(review(byRank).frames[1].label, 'N3d2')
})

test('only the AI side is named Stockfish in the PGN', () => {
  const game = create()
  game.ai.settings.enabled = true
  play(game, 'e2e4')
  for (const [color, side] of [['w', 'Black'], ['b', 'White']]) {
    game.aiSelectedColor = color
    const {pgn} = review(game)
    assert.ok(pgn.includes('[' + side + ' "Stockfish"]'))
    assert.equal(pgn.match(/Stockfish/g).length, 1)
  }
})
