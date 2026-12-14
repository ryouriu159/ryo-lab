'use strict'
// Run from the repository root with node tests/lessons.cjs
const assert = require('node:assert/strict')
const {test} = require('node:test')

test('Every published solution covers every defence and every equivalent mate', async () => {
  const {lessons} = await import('../games/chess-ai/lessons.mjs')
  const {fromFEN, toFEN, legalUci, playUci} = await import('../games/chess-ai/core.mjs')
  assert.ok(lessons.length >= 12)
  assert.equal(new Set(lessons.map(p => p.id)).size, lessons.length)
  assert.ok(lessons.filter(p => p.fen.split(' ')[1] === 'b').length >= 3)

  // Branch from a fresh FEN so sibling variations cannot inherit changed
  // castling rights, en-passant targets, counters or game-over flags.
  function after(position, move) {
    const child = fromFEN(toFEN(position))
    assert.ok(playUci(child, move), move + ' failed in ' + toFEN(position))
    return child
  }
  function solve(root, inTwo) {
    const solutions = []
    for (const first of legalUci(root)) {
      const reply = after(root, first)
      if (reply.isCheckmate) {
        solutions.push([first])
        continue
      }
      if (!inTwo) continue
      const branches = []
      for (const defence of legalUci(reply)) {
        const last = after(reply, defence)
        const mates = legalUci(last).filter(m => after(last, m).isCheckmate)
        if (!mates.length) {
          branches.length = 0
          break
        }
        for (const mate of mates) branches.push([first, defence, mate])
      }
      solutions.push(...branches)
    }
    return solutions
  }

  const canonical = lines => lines.map(line => line.join(' ')).sort()
  for (const p of lessons) {
    for (const field of ['title', 'goal', 'hint', 'explain']) {
      for (const lang of ['ja', 'en']) assert.ok(p[field][lang].trim(), p.id + ' ' + field)
    }
    const root = fromFEN(p.fen)
    assert.equal(toFEN(root), p.fen, p.id)
    for (const color of ['w', 'b']) {
      assert.equal(root.board.flat().filter(x => x?.color === color && x.type === 'k').length, 1, p.id)
    }
    assert.ok(!root.isInCheck(root.currentPlayer === 'b' ? 'w' : 'b'), p.id + ' illegal position')
    assert.ok(!root.board[0].concat(root.board[7]).some(x => x?.type === 'p'), p.id)
    const plies = p.lines[0]?.length
    assert.ok([1,3].includes(plies) && p.lines.every(line => line.length === plies), p.id)
    assert.deepEqual(canonical(p.lines), canonical(solve(root, plies === 3)), p.id)
  }
})
