// Pure chess logic extracted from Grandmaster's Arena. Rank 1 is row 0.
// Read-only piece objects can be shared between the history and the board.
const files = 'abcdefgh';
const promotions = ['q','r','b','n'];
const valid = x => Number.isInteger(x) && x >= 0 && x < 8;
const enemy = color => color === 'w' ? 'b' : 'w';
const name = (r,c) => files[c] + (r+1);
const rightsCopy = r => ({w:{...r.w},b:{...r.b}});
const uciPattern = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const cleanTag = text => String(text).replace(/[\r\n]/g,' ').replace(/["\\]/g,'\\$&');

export class PGNManager {
    generatePGN(history, result = '*', metadata = {}) {
        const tags = {
            Event:metadata.event || 'Grandmaster’s Arena', Site:metadata.site || 'RYO LAB',
            Date:new Date().toISOString().slice(0,10).replaceAll('-','.'),
            Round:metadata.round || '-', White:metadata.white || 'White',
            Black:metadata.black || 'Black', Result:result
        };
        let turn = 'w', number = 1;
        if (metadata.fen) {
            const start = this.parseFEN(metadata.fen);
            turn = start.currentPlayer;
            number = start.fullMoveNumber;
            tags.SetUp = '1';
            tags.FEN = metadata.fen;
        }
        const lines = Object.entries(tags).map(([key,value])=>'['+key+' "' + cleanTag(value) + '"]');
        let row = '';
        function token(value) {
            if (row.length + value.length >= 80) { lines.push(row); row = ''; }
            row += (row ? ' ' : '') + value;
        }
        lines.push('');
        history.forEach((m,i) => {
            if (turn === 'w') token(number + '.');
            else if (!i) token(number + '...');
            token(m.notation);
            if (turn === 'b') ++number;
            turn = enemy(turn);
        });
        token(result);
        lines.push(row);
        return lines.join('\n') + '\n';
    }

    // Main line only. An annotation or variation must never silently add moves.
    parsePGNMoves(pgn) {
        if (typeof pgn !== 'string' || pgn.length > 1000000) throw Error('Invalid PGN');
        const text = pgn.replace(/^\s*\[[^\n]*\]\s*$/gm,' ')
            .replace(/;[^\n]*|\{[^}]*\}/g,' ').replace(/\$\d+/g,' ');
        let main = '', level = 0;
        for (const ch of text) {
            if (ch === '(') { ++level; main += ' '; }
            else if (ch === ')') { if (--level < 0) throw Error('Invalid PGN'); }
            else if (!level) main += ch;
        }
        if (level) throw Error('Invalid PGN');
        return main.replace(/\d+\.(?:\.\.)?/g,' ').trim().split(/\s+/)
            .filter(s => s && !/^(1-0|0-1|1\/2-1\/2|\*|e\.p\.)$/.test(s));
    }

    generateFEN(board, currentPlayer, castlingRights, enPassantTarget, halfMoveClock, fullMoveNumber) {
        let fen = '';

        // Board position
        for (let row = 7; row >= 0; row--) {
            let emptyCount = 0;
            for (let col = 0; col < 8; col++) {
                const piece = board[row][col];
                if (piece) {
                    if (emptyCount > 0) {
                        fen += emptyCount;
                        emptyCount = 0;
                    }
                    let symbol = piece.type;
                    if (piece.color === 'w') {
                        symbol = symbol.toUpperCase();
                    }
                    fen += symbol;
                } else {
                    emptyCount++;
                }
            }
            if (emptyCount > 0) {
                fen += emptyCount;
            }
            if (row > 0) fen += '/';
        }

        // Active color
        fen += ' ' + currentPlayer;

        // Castling rights
        let castling = '';
        if (castlingRights.w.kingSide) castling += 'K';
        if (castlingRights.w.queenSide) castling += 'Q';
        if (castlingRights.b.kingSide) castling += 'k';
        if (castlingRights.b.queenSide) castling += 'q';
        fen += ' ' + (castling || '-');

        // En passant
        if (enPassantTarget) {
            const file = String.fromCharCode(97 + enPassantTarget.col);
            const rank = enPassantTarget.row + 1;
            fen += ' ' + file + rank;
        } else {
            fen += ' -';
        }

        // Halfmove clock and fullmove number
        fen += ' ' + halfMoveClock;
        fen += ' ' + fullMoveNumber;

        return fen;
    }


    parseFEN(fen) {
        if (typeof fen !== 'string' || fen.length > 160) throw Error('Invalid FEN');
        const parts = fen.trim().split(/\s+/);
        if (parts.length !== 4 && parts.length !== 6) throw Error('FEN needs 4 or 6 fields');
        const [layout,currentPlayer,castling,ep,half='0',full='1'] = parts;
        if (!/^[wb]$/.test(currentPlayer)) throw Error('Invalid side to move');
        if (!/^(?:-|K?Q?k?q?)$/.test(castling)) throw Error('Invalid castling field');
        if (!/^\d{1,9}$/.test(half) || !/^[1-9]\d{0,8}$/.test(full)) throw Error('Invalid move clocks');
        const ranks = layout.split('/');
        if (ranks.length !== 8) throw Error('Expected eight ranks');
        const counts = {w:{k:0,p:0,n:0},b:{k:0,p:0,n:0}};
        const board = ranks.reverse().map((rank,r)=>{
            if (!rank || rank.length>8 || /\d\d/.test(rank)) throw Error('Invalid FEN rank');
            const row = [];
            for (const c of rank) {
                if (/^[1-8]$/.test(c)) {
                    for (let i=0;i<Number(c);i++) row.push(null);
                } else {
                    if (!/^[prnbqkPRNBQK]$/.test(c)) throw Error('Invalid FEN piece');
                    const type = c.toLowerCase(), color = c===type ? 'b' : 'w';
                    if (type === 'p' && (r===0 || r===7)) throw Error('Pawn on back rank');
                    counts[color].n++;
                    if (type === 'k' || type === 'p') counts[color][type]++;
                    row.push({type,color});
                }
            }
            if (row.length!==8) throw Error('Expected eight files');
            return row;
        });
        for (const {k,p,n} of Object.values(counts)) {
            if (k!==1 || p>8 || n>16) throw Error('Invalid FEN piece count');
        }
        const at = (r,c,type,color) => board[r][c]?.type===type && board[r][c].color===color;
        const castlingRights = {};
        for (const color of ['w','b']) {
            const r = color==='w'?0:7;
            const kingSide = castling.includes(r?'k':'K');
            const queenSide = castling.includes(r?'q':'Q');
            if (((kingSide || queenSide) && !at(r,4,'k',color)) ||
                (kingSide && !at(r,7,'r',color)) || (queenSide && !at(r,0,'r',color))) {
                throw Error('Castling rights do not match the board');
            }
            castlingRights[color] = {kingSide,queenSide};
        }
        let enPassantTarget = null;
        if (ep !== '-') {
            const row = currentPlayer==='w'?5:2, col = files.indexOf(ep[0]);
            const dir = currentPlayer==='w'?1:-1;
            if (col<0 || ep!==name(row,col) || board[row][col] || board[row+dir][col] ||
                !at(row-dir,col,'p',enemy(currentPlayer)) || Number(half)!==0) {
                throw Error('Invalid en passant square');
            }
            enPassantTarget = {row,col};
        }
        const state = {board,currentPlayer,castlingRights,enPassantTarget,
                       halfMoveClock:Number(half),fullMoveNumber:Number(full)};
        const probe = Object.assign(Object.create(ChessEngine.prototype),state);
        if (probe.isInCheck(enemy(currentPlayer))) throw Error('Inactive king is in check');
        return state;
    }
}

export class ChessEngine {
    constructor() {
        this.reset();
    }

    /**
     * Reset the game to initial state
     */
    reset() {
        // Board representation: 8x8 array, null = empty
        // Piece format: { type: 'k', color: 'w' }
        this.board = this._createInitialBoard();
        this.currentPlayer = 'w';
        this.moveHistory = [];
        this.reviewFEN = null;
        this.capturedPieces = { w: [], b: [] };

        // Castling rights
        this.castlingRights = {
            w: { kingSide: true, queenSide: true },
            b: { kingSide: true, queenSide: true }
        };

        // En passant target square
        this.enPassantTarget = null;

        // Game state
        this.isCheck = false;
        this.isCheckmate = false;
        this.isStalemate = false;
        this.isDraw = false;
        this.drawReason = null;
        this._stack = [];

        // Half-move clock for 50-move rule
        this.halfMoveClock = 0;

        // Full move number
        this.fullMoveNumber = 1;
    }

    /**
     * Create the initial chess board setup
     */
    _createInitialBoard() {
        const board = Array(8).fill(null).map(() => Array(8).fill(null));

        // Set up pawns
        for (let i = 0; i < 8; i++) {
            board[1][i] = { type: 'p', color: 'w' };
            board[6][i] = { type: 'p', color: 'b' };
        }

        // Set up back rank pieces
        const backRank = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
        for (let i = 0; i < 8; i++) {
            board[0][i] = { type: backRank[i], color: 'w' };
            board[7][i] = { type: backRank[i], color: 'b' };
        }

        return board;
    }

    /**
     * Get piece at position
     */
    getPiece(row, col) {
        if (!valid(row) || !valid(col)) return null;
        return this.board[row][col];
    }

    /**
     * Set piece at position
     */
    setPiece(row, col, piece) {
        this.board[row][col] = piece;
    }

    /**
     * Find king position for a color
     */
    findKing(color) {
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = this.board[row][col];
                if (piece && piece.type === 'k' && piece.color === color) {
                    return { row, col };
                }
            }
        }
        return null;
    }

    /**
     * Check if a square is attacked by enemy pieces
     */
    isSquareAttacked(row, col, byColor) {
        // Check pawn attacks
        const pawnDir = byColor === 'w' ? -1 : 1;
        const pawnRow = row + pawnDir;
        if (pawnRow >= 0 && pawnRow <= 7) {
            for (const dc of [-1, 1]) {
                const c = col + dc;
                if (c >= 0 && c <= 7) {
                    const piece = this.board[pawnRow][c];
                    if (piece && piece.type === 'p' && piece.color === byColor) {
                        return true;
                    }
                }
            }
        }

        // Check knight attacks
        const knightMoves = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        for (const [dr, dc] of knightMoves) {
            const r = row + dr, c = col + dc;
            if (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
                const piece = this.board[r][c];
                if (piece && piece.type === 'n' && piece.color === byColor) {
                    return true;
                }
            }
        }

        // Check king attacks
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const r = row + dr, c = col + dc;
                if (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
                    const piece = this.board[r][c];
                    if (piece && piece.type === 'k' && piece.color === byColor) {
                        return true;
                    }
                }
            }
        }

        // Check sliding pieces (rook, bishop, queen)
        const directions = [
            // Rook/Queen directions
            [-1, 0], [1, 0], [0, -1], [0, 1],
            // Bishop/Queen directions
            [-1, -1], [-1, 1], [1, -1], [1, 1]
        ];

        for (let i = 0; i < directions.length; i++) {
            const [dr, dc] = directions[i];
            const isRookDir = i < 4;

            let r = row + dr, c = col + dc;
            while (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
                const piece = this.board[r][c];
                if (piece) {
                    if (piece.color === byColor) {
                        if (piece.type === 'q') return true;
                        if (isRookDir && piece.type === 'r') return true;
                        if (!isRookDir && piece.type === 'b') return true;
                    }
                    break;
                }
                r += dr;
                c += dc;
            }
        }

        return false;
    }

    /**
     * Check if current player is in check
     */
    isInCheck(color = this.currentPlayer) {
        const king = this.findKing(color);
        if (!king) return false;
        const enemyColor = color === 'w' ? 'b' : 'w';
        return this.isSquareAttacked(king.row, king.col, enemyColor);
    }

    /**
     * Get all legal moves for a piece
     */
    getLegalMoves(row, col) {
        if (this.isDraw || this.isCheckmate) return [];
        const piece = this.getPiece(row, col);
        if (!piece || piece.color !== this.currentPlayer) return [];

        const pseudoMoves = this._getPseudoLegalMoves(row, col);
        const legalMoves = [];

        // Filter moves that don't leave king in check
        for (const move of pseudoMoves) {
            if (this.board[move.row][move.col]?.type !== 'k' && this._isMoveLegal(row, col, move.row, move.col, move.special)) {
                legalMoves.push(move);
            }
        }

        return legalMoves;
    }

    /**
     * Get pseudo-legal moves (before checking for check)
     */
    _getPseudoLegalMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];

        const moves = [];
        const color = piece.color;
        const enemyColor = color === 'w' ? 'b' : 'w';

        switch (piece.type) {
            case 'p': {
                const dir = color === 'w' ? 1 : -1;
                const startRow = color === 'w' ? 1 : 6;
                const promotionRow = color === 'w' ? 7 : 0;

                // Forward move
                const r1 = row + dir;
                if (r1 >= 0 && r1 <= 7 && !this.board[r1][col]) {
                    if (r1 === promotionRow) {
                        moves.push({ row: r1, col, special: 'promotion' });
                    } else {
                        moves.push({ row: r1, col });
                    }

                    // Double move from start
                    if (row === startRow) {
                        const r2 = row + 2 * dir;
                        if (!this.board[r2][col]) {
                            moves.push({ row: r2, col, special: 'doublePush' });
                        }
                    }
                }

                // Captures
                for (const dc of [-1, 1]) {
                    const c = col + dc;
                    if (c >= 0 && c <= 7 && r1 >= 0 && r1 <= 7) {
                        const target = this.board[r1][c];
                        if (target && target.color === enemyColor) {
                            if (r1 === promotionRow) {
                                moves.push({ row: r1, col: c, special: 'promotion' });
                            } else {
                                moves.push({ row: r1, col: c });
                            }
                        }
                        // En passant
                        if (!target && this.board[row][c]?.type === 'p' &&
                            this.board[row][c].color === enemyColor && this.enPassantTarget &&
                            this.enPassantTarget.row === r1 &&
                            this.enPassantTarget.col === c) {
                            moves.push({ row: r1, col: c, special: 'enPassant' });
                        }
                    }
                }
                break;
            }

            case 'n': {
                const knightMoves = [
                    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
                    [1, -2], [1, 2], [2, -1], [2, 1]
                ];
                for (const [dr, dc] of knightMoves) {
                    const r = row + dr, c = col + dc;
                    if (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
                        const target = this.board[r][c];
                        if (!target || target.color === enemyColor) {
                            moves.push({ row: r, col: c });
                        }
                    }
                }
                break;
            }

            case 'b': {
                const bishopDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
                this._addSlidingMoves(moves, row, col, bishopDirs, enemyColor);
                break;
            }

            case 'r': {
                const rookDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
                this._addSlidingMoves(moves, row, col, rookDirs, enemyColor);
                break;
            }

            case 'q': {
                const queenDirs = [
                    [-1, 0], [1, 0], [0, -1], [0, 1],
                    [-1, -1], [-1, 1], [1, -1], [1, 1]
                ];
                this._addSlidingMoves(moves, row, col, queenDirs, enemyColor);
                break;
            }

            case 'k': {
                // Normal king moves
                for (let dr = -1; dr <= 1; dr++) {
                    for (let dc = -1; dc <= 1; dc++) {
                        if (dr === 0 && dc === 0) continue;
                        const r = row + dr, c = col + dc;
                        if (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
                            const target = this.board[r][c];
                            if (!target || target.color === enemyColor) {
                                moves.push({ row: r, col: c });
                            }
                        }
                    }
                }

                // Castling
                if (col === 4 && row === (color === 'w' ? 0 : 7) && !this.isInCheck(color)) {
                    const baseRow = color === 'w' ? 0 : 7;

                    // King side
                    if (this.castlingRights[color].kingSide && this.board[row][7]?.type === 'r' && this.board[row][7].color === color) {
                        if (!this.board[baseRow][5] && !this.board[baseRow][6]) {
                            if (!this.isSquareAttacked(baseRow, 5, enemyColor) &&
                                !this.isSquareAttacked(baseRow, 6, enemyColor)) {
                                moves.push({ row: baseRow, col: 6, special: 'castleKing' });
                            }
                        }
                    }

                    // Queen side
                    if (this.castlingRights[color].queenSide && this.board[row][0]?.type === 'r' && this.board[row][0].color === color) {
                        if (!this.board[baseRow][1] && !this.board[baseRow][2] && !this.board[baseRow][3]) {
                            if (!this.isSquareAttacked(baseRow, 2, enemyColor) &&
                                !this.isSquareAttacked(baseRow, 3, enemyColor)) {
                                moves.push({ row: baseRow, col: 2, special: 'castleQueen' });
                            }
                        }
                    }
                }
                break;
            }
        }

        return moves;
    }

    /**
     * Add sliding piece moves (bishop, rook, queen)
     */
    _addSlidingMoves(moves, row, col, directions, enemyColor) {
        for (const [dr, dc] of directions) {
            let r = row + dr, c = col + dc;
            while (r >= 0 && r <= 7 && c >= 0 && c <= 7) {
                const target = this.board[r][c];
                if (!target) {
                    moves.push({ row: r, col: c });
                } else {
                    if (target.color === enemyColor) {
                        moves.push({ row: r, col: c });
                    }
                    break;
                }
                r += dr;
                c += dc;
            }
        }
    }

    /**
     * Check if a move is legal (doesn't leave king in check)
     */
    _isMoveLegal(fromRow, fromCol, toRow, toCol, special) {
        // Make temporary move
        const piece = this.board[fromRow][fromCol];
        const captured = this.board[toRow][toCol];
        let enPassantCapture = null;

        this.board[toRow][toCol] = piece;
        this.board[fromRow][fromCol] = null;

        // Handle en passant capture
        if (special === 'enPassant') {
            const captureRow = piece.color === 'w' ? toRow - 1 : toRow + 1;
            enPassantCapture = this.board[captureRow][toCol];
            this.board[captureRow][toCol] = null;
        }

        // Handle castling
        if (special === 'castleKing') {
            const row = piece.color === 'w' ? 0 : 7;
            this.board[row][5] = this.board[row][7];
            this.board[row][7] = null;
        } else if (special === 'castleQueen') {
            const row = piece.color === 'w' ? 0 : 7;
            this.board[row][3] = this.board[row][0];
            this.board[row][0] = null;
        }

        // Check if king is in check
        const isLegal = !this.isInCheck(piece.color);

        // Undo move
        this.board[fromRow][fromCol] = piece;
        this.board[toRow][toCol] = captured;

        if (special === 'enPassant') {
            const captureRow = piece.color === 'w' ? toRow - 1 : toRow + 1;
            this.board[captureRow][toCol] = enPassantCapture;
        }

        if (special === 'castleKing') {
            const row = piece.color === 'w' ? 0 : 7;
            this.board[row][7] = this.board[row][5];
            this.board[row][5] = null;
        } else if (special === 'castleQueen') {
            const row = piece.color === 'w' ? 0 : 7;
            this.board[row][0] = this.board[row][3];
            this.board[row][3] = null;
        }

        return isLegal;
    }


    _materialDraw() {
        let knights=0, bishops=0, tint;
        for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
            const p=this.board[r][c];
            if (!p || p.type==='k') continue;
            if (p.type==='n') { knights++; continue; }
            if (p.type!=='b') return false;
            if (bishops && tint!==((r+c)&1)) return false;
            tint=(r+c)&1;
            bishops++;
        }
        // Two knights cannot force mate but mate remains possible.
        return !knights || (knights===1 && !bishops);
    }

    _positionKey() {
        // FEN always includes the double push. Repetition counts its target
        // only if a legal capture is possible, including discovered checks.
        const fields=toFEN(this).split(' ');
        const ep=this.enPassantTarget;
        if (ep) {
            const row=ep.row+(this.currentPlayer==='w'?-1:1);
            if (![ep.col-1,ep.col+1].some(col => this.getLegalMoves(row,col).some(m=>m.special==='enPassant'))) {
                fields[3]='-';
            }
        }
        return fields.slice(0,4).join(' ');
    }

    _status() {
        this.isCheck=this.isInCheck();
        this.isCheckmate=this.isStalemate=this.isDraw=false;
        this.drawReason=null;
        const canMove=this.board.some((rank,r) => rank.some((piece,c) =>
            piece && piece.color===this.currentPlayer && this.getLegalMoves(r,c).length));
        if (!canMove && this.isCheck) { this.isCheckmate=true; return; }
        if (!canMove) {
            this.isStalemate=true;
            this.drawReason='stalemate';
        } else if (this._materialDraw()) this.drawReason='insufficient';
        else if (this.halfMoveClock>=100) this.drawReason='fifty';
        else if (this.halfMoveClock>=8 && this._stack.length>=8) {
            const key=this._positionKey();
            let seen=1;
            const earliest=Math.max(0,this._stack.length-this.halfMoveClock);
            for (let i=this._stack.length-2;i>=earliest;i-=2) {
                if (this._stack[i].key===key && ++seen>=3) {
                    this.drawReason='repetition';
                    break;
                }
            }
        }
        this.isDraw=!!this.drawReason;
    }

    _san(fr,fc,m,promotion) {
        if (m.special==='castleKing') return 'O-O';
        if (m.special==='castleQueen') return 'O-O-O';
        const p=this.board[fr][fc];
        const capture=!!this.board[m.row][m.col] || m.special==='enPassant';
        const target=name(m.row,m.col);
        if (p.type==='p') return (capture?files[fc]+'x':'')+target+
            (m.special==='promotion'?'='+promotion.toUpperCase():'');
        let extra='';
        // Resolve ambiguity in the *previous* position, excluding pinned pieces.
        if (p.type!=='k') {
            let ambiguous=false, sameFile=false, sameRank=false;
            for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
                const other=this.board[r][c];
                if (!other || other===p || other.type!==p.type || other.color!==p.color) continue;
                if (!this.getLegalMoves(r,c).some(d=>d.row===m.row && d.col===m.col)) continue;
                ambiguous=true;
                if (fc===c) sameFile=true;
                if (fr===r) sameRank=true;
            }
            if (ambiguous) extra=!sameFile?files[fc]:!sameRank?String(fr+1):name(fr,fc);
        }
        return p.type.toUpperCase()+extra+(capture?'x':'')+target;
    }

    makeMove(fr,fc,tr,tc,promotion='q') {
        if (![fr,fc,tr,tc].every(valid)) return null;
        const m=this.getLegalMoves(fr,fc).find(v=>v.row===tr && v.col===tc);
        if (!m || (m.special==='promotion' && !promotions.includes(promotion))) return null;
        const piece=this.board[fr][fc];
        const captureRow=m.special==='enPassant'?fr:tr;
        const captured=this.board[captureRow][tc];
        const result={
            from:{row:fr,col:fc},to:{row:tr,col:tc},piece,captured,special:m.special,
            notation:this._san(fr,fc,m,promotion),
            uci:name(fr,fc)+name(tr,tc)+(m.special==='promotion'?promotion:'')
        };
        const {castlingRights,enPassantTarget,halfMoveClock,fullMoveNumber,
               currentPlayer,isCheck,isCheckmate,isStalemate,isDraw,drawReason}=this;
        this._stack.push({
            key:this._positionKey(),
            state:{castlingRights,enPassantTarget,halfMoveClock,fullMoveNumber,
                   currentPlayer,isCheck,isCheckmate,isStalemate,isDraw,drawReason}
        });
        if (captured) this.capturedPieces[piece.color].push(captured);
        this.board[captureRow][tc]=null;
        this.board[fr][fc]=null;
        this.board[tr][tc]=piece;
        if (m.special==='promotion') {
            result.promotedTo=promotion;
            this.board[tr][tc]={type:promotion,color:piece.color};
        }
        if (m.special==='castleKing' || m.special==='castleQueen') {
            const col=tc===6?7:0;
            this.board[fr][tc===6?5:3]=this.board[fr][col];
            this.board[fr][col]=null;
        }
        this.castlingRights=rightsCopy(castlingRights);
        const revoke=(p,r,c)=>{
            if (p?.type!=='r' || r!==(p.color==='w'?0:7)) return;
            if (c===0) this.castlingRights[p.color].queenSide=false;
            if (c===7) this.castlingRights[p.color].kingSide=false;
        };
        if (piece.type==='k') this.castlingRights[piece.color]={kingSide:false,queenSide:false};
        revoke(piece,fr,fc);
        revoke(captured,captureRow,tc);
        this.enPassantTarget=m.special==='doublePush'?{row:(fr+tr)/2,col:fc}:null;
        this.halfMoveClock=piece.type==='p'||captured?0:halfMoveClock+1;
        if (currentPlayer==='b') this.fullMoveNumber++;
        this.currentPlayer=enemy(currentPlayer);
        this._status();
        result.isCheck=this.isCheck;
        result.isCheckmate=this.isCheckmate;
        result.isStalemate=this.isStalemate;
        result.isDraw=this.isDraw;
        result.drawReason=this.drawReason;
        result.notation += this.isCheckmate?'#':this.isCheck?'+':'';
        this.moveHistory.push(result);
        return result;
    }

    undoMove() {
        if (!this.moveHistory.length) return null;
        const move=this.moveHistory.pop();
        const {from,to,special,piece,captured}=move;
        this.board[from.row][from.col]=piece;
        this.board[to.row][to.col]=null;
        if (captured) {
            this.board[special==='enPassant'?from.row:to.row][to.col]=captured;
            this.capturedPieces[piece.color].pop();
        }
        if (special==='castleKing' || special==='castleQueen') {
            const r=from.row,c=to.col===6?5:3;
            this.board[r][to.col===6?7:0]=this.board[r][c];
            this.board[r][c]=null;
        }
        Object.assign(this,this._stack.pop().state);
        return move;
    }

    parseMoveNotation(value) {
        if (typeof value!=='string' || value.length>20) return null;
        const san=value.trim().replace(/[+#!?]+$/,'').replaceAll('0','O');
        for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
            for (const m of this.getLegalMoves(r,c)) {
                for (const p of m.special==='promotion'?promotions:[null]) {
                    if (this._san(r,c,m,p)===san) return {
                        from:{row:r,col:c},to:{row:m.row,col:m.col},promotion:p
                    };
                }
            }
        }
        return null;
    }
}

const manager=new PGNManager();
export function toFEN(e) {
    return manager.generateFEN(e.board,e.currentPlayer,e.castlingRights,
        e.enPassantTarget,e.halfMoveClock,e.fullMoveNumber);
}

export function fromFEN(fen) {
    const engine=Object.assign(new ChessEngine(),manager.parseFEN(fen));
    engine.reviewFEN=toFEN(engine);
    engine._status();
    return engine;
}

export function legalUci(e) {
    const moves=[];
    for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
        if (e.board[r][c]?.color!==e.currentPlayer) continue;
        for (const m of e.getLegalMoves(r,c)) {
            const uci=name(r,c)+name(m.row,m.col);
            if (m.special==='promotion') for (const p of promotions) moves.push(uci+p);
            else moves.push(uci);
        }
    }
    return moves;
}

export function playUci(e,uci) {
    if (typeof uci!=='string' || !uciPattern.test(uci)) return false;
    const [a,b,c,d,p]=uci;
    const fr=Number(b)-1, fc=files.indexOf(a), tr=Number(d)-1,tc=files.indexOf(c);
    const promotes=e.board[fr][fc]?.type==='p' && (tr===0 || tr===7);
    if (promotes!==!!p) return false;
    return !!e.makeMove(fr,fc,tr,tc,p);
}
