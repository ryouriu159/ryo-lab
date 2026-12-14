'use strict'
// node --test tests/chess-core.cjs  (Node >=18, no network)
const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
let ChessEngine, PGNManager, fromFEN, toFEN, legalUci, playUci, createOpponent, buildStudy
const start='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const kiwipete='r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'
test.before(async () => {
    ;({ChessEngine, PGNManager, fromFEN, toFEN, legalUci, playUci} = await import('../games/chess-ai/core.mjs'))
    ;({createOpponent} = await import('../games/chess-ai/opponent.mjs'))
    // This browser module uses ESM syntax in a .js file. Load in either package mode.
    const study = readFileSync(join(__dirname,'../games/chess-ai/study.js'))
    ;({buildStudy} = await import('data:text/javascript;base64,' + study.toString('base64')))
})

function moves(e,list) {
    for (const u of list.split(' ')) assert.ok(playUci(e,u), u+' from '+toFEN(e))
    return e
}
function perft(e,depth) {
    const options=legalUci(e)
    if (depth===1) return options.length
    let count=0
    for (const u of options) {
        assert.ok(playUci(e,u),u)
        count+=perft(e,depth-1)
        assert.equal(e.undoMove().uci,u)
    }
    return count
}
for (const [name,fen,counts] of [
    ['start',start,[20,400,8902,197281]],
    ['Kiwipete',kiwipete,[48,2039,97862]],
    ['rook ending','8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',[14,191,2812]]
]) test('legal moves and exact undo, perft '+name,()=>{
    const e=fromFEN(fen)
    const snapshot=JSON.stringify(e)
    assert.deepEqual(counts.map((_,i)=>perft(e,i+1)),counts)
    assert.equal(JSON.stringify(e),snapshot)
})

test('bad FEN and illegal moves leave live board intact',()=>{
    const e=new ChessEngine()
    const snapshot=JSON.stringify(e)
    for (const u of [null,12,'a9a5','a2a4q','a2a2','e2e5','e7e5','e1g1','g1f3 ','0000','d2d4\n']) {
        assert.equal(playUci(e,u),false)
    }
    assert.equal(e.makeMove(8,0,7,0),null)
    assert.deepEqual(e.getLegalMoves(0,-1),[])
    assert.equal(JSON.stringify(e),snapshot)
    for (const fen of [
        '',null,'8/8/8/8/8/8/8/8 w - - 0 1','4k3/8/8/8/8/8/8/4K3 w K - 0 1',
        '4k3/8/8/8/8/8/8/4K3 w - a6 0 1','8/8/8/8/8/8/4k3/4K3 w - - 0 1',
        '4k3/8/8/8/8/8/8/4R1K1 w - - 0 1',start.replace('w','x'),
        start.replace('0 1','-1 1'), start.replace('0 1','0 0'),start.replace('8/','7/'),
        start.replace('8/','17/'),start.replace('KQkq','KK'),start.replace('rnb','pnb')
    ]) assert.throws(()=>fromFEN(fen))
})

test('castling through check is rejected and a captured rook loses rights',()=>{
    const e=fromFEN('4kr2/8/8/8/8/8/8/R3K2R w KQ - 7 16')
    assert.equal(playUci(e,'e1g1'),false)
    assert.ok(playUci(e,'e1c1'))
    assert.equal(e.board[0][3].type,'r')
    assert.equal(e.moveHistory[0].notation,'O-O-O')
    const f='r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 4 5'
    const a=moves(fromFEN(f),'a1a8')
    assert.equal(toFEN(a).split(' ')[2],'Kk')
    a.undoMove()
    assert.equal(toFEN(a),f)
})

test('en passant cannot uncover a check on the moving king',()=>{
    const e=fromFEN('4k3/8/8/r4pPK/8/8/8/8 w - f6 0 9')
    assert.equal(playUci(e,'g5f6'),false)
    const normal=moves(new ChessEngine(),'e2e4 a7a6 e4e5 d7d5')
    const before=toFEN(normal)
    moves(normal,'e5d6')
    assert.equal(normal.moveHistory.at(-1).notation,'exd6')
    assert.equal(normal.board[4][3],null)
    assert.equal(normal.capturedPieces.w.length,1)
    normal.undoMove()
    assert.equal(normal.capturedPieces.w.length,0)
    assert.equal(toFEN(normal),before)
})

test('all promotions are distinct and reversible',()=>{
    const fen='4k3/P7/8/8/8/8/8/4K3 w - - 0 16'
    const e=fromFEN(fen)
    assert.equal(playUci(e,'a7a8'),false)
    assert.equal(playUci(e,'a7a8k'),false)
    for (const p of 'qrbn') {
        const move='a7a8'+p
        assert.ok(legalUci(e).includes(move))
        assert.ok(playUci(e,move))
        assert.equal(e.board[7][0].type,p)
        assert.equal(e.undoMove().promotedTo,p)
        assert.equal(toFEN(e),fen)
    }
})

test('mate, stalemate, dead position and fifty-move rule are distinct',()=>{
    const e=moves(new ChessEngine(),'f2f3 e7e5 g2g4 d8h4')
    assert.ok(e.isCheckmate && e.isCheck && !e.isDraw)
    assert.deepEqual(legalUci(e),[])
    assert.equal(e.undoMove().notation,'Qh4#')
    assert.ok(!e.isCheckmate && legalUci(e).length)
    const stalemate=fromFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    assert.ok(stalemate.isStalemate && !stalemate.isCheck && stalemate.isDraw)
    assert.equal(stalemate.drawReason,'stalemate')
    assert.equal(fromFEN('7k/8/8/8/8/8/7B/4K3 w - - 0 1').drawReason,'insufficient')
    const near=fromFEN('4k3/8/8/8/8/8/8/R3K3 w - - 99 54')
    moves(near,'a1a2')
    assert.equal(near.drawReason,'fifty')
    near.undoMove()
    assert.equal(near.halfMoveClock,99)
    assert.ok(!near.isDraw)
})

test('threefold repetition includes side and legal en passant only',()=>{
    const cycle='g8f6 g1f3 f6g8 f3g1'
    const e=moves(new ChessEngine(),'e2e4 '+cycle+' '+cycle)
    assert.equal(e.drawReason,'repetition')
    e.undoMove()
    assert.equal(e.drawReason,null)
    moves(e,'f3g1')
    assert.equal(e.drawReason,'repetition')
    const f=fromFEN('4k1n1/8/8/8/3pP3/8/8/4K1N1 b - e3 0 1')
    moves(f,cycle+' '+cycle)
    assert.equal(f.drawReason,null)
})

test('PGN main line, disambiguated SAN, FEN and original study module',()=>{
    const p=new PGNManager()
    const e=fromFEN('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1')
    assert.equal(e.parseMoveNotation('Nd2'),null)
    assert.equal(e.parseMoveNotation('Nbd2').from.col,1)
    moves(e,'b1d2')
    assert.equal(e.moveHistory[0].notation,'Nbd2')
    const imported=p.parsePGNMoves('[Event "Variation"]\n[Result "*"]\n\n1.e4 {comment} e5 (1... c5 (2. f4)) 2.Nf3 $1 *')
    assert.deepEqual(imported,['e4','e5','Nf3'])
    const s=moves(fromFEN('4k3/8/8/8/8/8/p7/4K3 b - - 0 14'),'a2a1q')
    const old=JSON.stringify(s)
    const review=buildStudy({chessEngine:s,pgnManager:p,ai:{settings:{enabled:false}}})
    assert.equal(review.frames.at(-1).fen,toFEN(s))
    assert.ok(review.pgn.includes('14... a1=Q+'))
    assert.ok(p.generatePGN(s.moveHistory,'*',{fen:s.reviewFEN}).includes('14... a1=Q+'))
    assert.equal(JSON.stringify(s),old)
})

test('offline opponent finishes asynchronously, cancels, and never edits the live board',async()=>{
    const history=[]
    const opponent=createOpponent(s=>history.push(s))
    const e=new ChessEngine()
    const old=JSON.stringify(e)
    const pending=opponent.think(e,10)
    opponent.cancel()
    assert.equal(await pending,null)
    assert.ok(legalUci(e).includes(await opponent.think(e,2)))
    assert.equal(JSON.stringify(e),old)
    const one=moves(new ChessEngine(),'f2f3 e7e5 g2g4')
    assert.equal(await opponent.think(one,7),'d8h4')
    moves(one,'d8h4')
    assert.equal(await opponent.think(one,4),null)
    assert.equal(history.at(-1),'local')
    opponent.destroy()
    assert.equal(await opponent.think(e,5),null)
})

test('Stockfish UCI lifecycle and late result isolation without an external worker',async t=>{
    const original=globalThis.Worker
    const workers=[]
    globalThis.Worker=class {
        constructor(){this.messages=[];workers.push(this)}
        postMessage(m){this.messages.push(m)}
        reply(data){this.onmessage({data})}
        terminate(){this.closed=true}
    }
    t.after(()=>{if(original)globalThis.Worker=original;else delete globalThis.Worker})
    const status=[]
    const opponent=createOpponent(s=>status.push(s))
    t.after(()=>opponent.destroy())
    const e=new ChessEngine()
    const first=opponent.think(e,6)
    workers[0].reply('uciok')
    workers[0].reply('readyok')
    assert.ok(workers[0].messages.includes('position startpos'))
    assert.ok(workers[0].messages.at(-1).startsWith('go movetime '))
    opponent.cancel()
    assert.equal(await first,null)
    assert.ok(workers[0].closed)
    const next=opponent.think(e,8)
    workers[0].reply('bestmove e2e4')
    workers[1].reply('uciok\nreadyok')
    workers[1].reply('bestmove d2d4 ponder e7e5')
    assert.equal(await next,'d2d4')
    assert.deepEqual(status,['loading','stockfish','loading','stockfish'])
})

test('invalid UCI reply falls back to a fresh, cancellable local worker',async t=>{
    const original=globalThis.Worker
    const workers=[]
    globalThis.Worker=class {
        constructor(url,options){this.options=options;workers.push(this)}
        postMessage(m){this.last=m}
        reply(data){this.onmessage({data})}
        terminate(){this.closed=true}
    }
    t.after(()=>{if(original)globalThis.Worker=original;else delete globalThis.Worker})
    const statuses=[]
    const opponent=createOpponent(s=>statuses.push(s))
    t.after(()=>opponent.destroy())
    const e=moves(new ChessEngine(),'e2e4')
    const first=opponent.think(e,10)
    workers[0].reply('uciok\nreadyok')
    workers[0].reply('bestmove e2e4')
    assert.ok(workers[0].closed)
    assert.equal(workers[1].options.type,'module')
    assert.equal(workers[1].last.fen,toFEN(e))
    assert.deepEqual(workers[1].last.moves,['e2e4'])
    const second=opponent.think(e,2)
    assert.equal(await first,null)
    assert.ok(workers[1].closed)
    workers[1].reply('c7c5')
    workers[2].reply('e7e5')
    assert.equal(await second,'e7e5')
    assert.ok(workers[2].closed)
    assert.deepEqual(statuses,['loading','stockfish','local'])
})
