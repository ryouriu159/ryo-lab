// The live chess engine keeps running. Build every position in an independent engine.
const values = {p:1, n:3, b:3, r:5, q:9, k:0};
const glyph = {p:'♟', n:'♞', b:'♝', r:'♜', q:'♛', k:'♚'};
const files = 'abcdefgh';
const square = p => files[p.col] + (p.row + 1);
const demo = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6 e1g1 e8g8 c4b3 c8e6 b3e6 f7e6';
const point = (file, rank) => ({row:Number(rank)-1,col:files.indexOf(file)});

function snapshot(engine, manager, move, label) {
    const { board, currentPlayer, castlingRights, enPassantTarget, halfMoveClock, fullMoveNumber } = engine;
    const material = board.flat().reduce((n, p) => p ? n + values[p.type] * (p.color === 'w' ? 1 : -1) : n, 0);
    return {
        board: board.map(row => row.slice()),
        fen: manager.generateFEN(board,currentPlayer,castlingRights,enPassantTarget,halfMoveClock,fullMoveNumber),
        material, move, label, turn:currentPlayer, number:fullMoveNumber
    };
}

// SAN disambiguation must look at the legal moves before moving the piece.
function disambiguate(engine, from, to) {
    const p = engine.board[from.row][from.col];
    if (p.type === 'p' || p.type === 'k') return '';
    const others = [];
    engine.board.forEach((row,r) => row.forEach((piece,c) => {
        if (!piece || piece === p || piece.type !== p.type || piece.color !== p.color) return;
        if (engine.getLegalMoves(r,c).some(m => m.row === to.row && m.col === to.col)) others.push({row:r,col:c});
    }));
    if (!others.length) return '';
    if (!others.some(p => p.col === from.col)) return files[from.col];
    if (!others.some(p => p.row === from.row)) return String(from.row + 1);
    return square(from);
}

export function buildStudy(game) {
    const live = game.chessEngine;
    const board = new live.constructor();
    const sample = !live.moveHistory.length && !live.reviewFEN;
    if (live.reviewFEN) Object.assign(board,game.pgnManager.parseFEN(live.reviewFEN));
    const source = sample ? demo.split(' ').map(s => ({from:point(s[0],s[1]),to:point(s[2],s[3])})) : live.moveHistory;
    const frames = [snapshot(board, game.pgnManager, null, '')];
    const text = [];
    for (const {from,to,promotedTo} of source) {
        const prev = frames[frames.length-1];
        const extra = disambiguate(board,from,to);
        const move = board.makeMove(from.row,from.col,to.row,to.col,promotedTo || 'q');
        if (!move) throw Error('Invalid scoresheet position.');
        if (extra) move.notation = move.notation[0] + extra + (move.captured ? 'x' : '') + square(to) +
            (move.isCheckmate ? '#' : move.isCheck ? '+' : '');
        if (prev.turn === 'w') text.push(prev.number + '.');
        else if (frames.length === 1) text.push(prev.number + '...');
        text.push(move.notation);
        frames.push(snapshot(board, game.pgnManager, move, move.notation));
    }
    const result = game.timeout ? (game.timeout==='w'?'0-1':'1-0') : board.isCheckmate ? (board.currentPlayer === 'w' ? '0-1' : '1-0')
        : board.isStalemate || board.isDraw ? '1/2-1/2' : '*';
    const opponent = !sample && game.ai.settings.enabled;
    const tags = {
        Event: sample ? 'Opening study' : 'Casual game',
        Site: "RYO LAB",
        Date: new Date().toISOString().slice(0,10).replaceAll('-', '.'),
        Round: '-',
        White: opponent && game.aiSelectedColor === 'b' ? (game.opponentName || 'Stockfish') : 'White',
        Black: opponent && game.aiSelectedColor === 'w' ? (game.opponentName || 'Stockfish') : 'Black',
        Result: result
    };
    if (live.reviewFEN) {tags.SetUp = '1';tags.FEN = frames[0].fen}
    const pgn = Object.entries(tags).map(([k,v]) => '['+k+' "' + v + '"]').join('\n') + '\n\n' +
        text.concat(result).reduce((lines,token) => {
            const i = lines.length-1;
            if (lines[i].length + token.length >= 80) lines.push(token);
            else lines[i] += (lines[i] ? ' ' : '') + token;
            return lines;
        },['']).join('\n') + '\n';
    return {frames, sample, pgn};
}

function download(text) {
    const url = URL.createObjectURL(new Blob([text], {type:'application/x-chess-pgn;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ryo-chess-' + new Date().toISOString().slice(0,10) + '.pgn';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url),10000);
}

export function openStudy(game, selected) {
    if (document.getElementById('chess-study')) return;
    const {frames, sample, pgn} = buildStudy(game);
    const end = frames.length - 1;
    const t = (ja,en) => game.lang.getLanguage() === 'ja' ? ja : en;
    const d = document.createElement('dialog');
    d.id = 'chess-study';
    d.setAttribute('aria-labelledby','cs-heading');
    d.lang = game.lang.getLanguage();
    const white=t('白','White'), black=t('黒','Black');
    const buttons = [
        ['start','|‹',t('最初の局面','Start')],
        ['prev','‹',t('前の手','Previous')],
        ['play',t('再生','Play'),t('再生','Play')],
        ['next','›',t('次の手','Next')],
        ['end','›|',t('最後の局面','End')]
    ];
    const action = ([key,label,title]) => '<button type="button" data-cs="'+key+'" aria-label="'+title+'">'+label+'</button>';
    const title = t('棋譜の振り返り','Game review');
    const liveNotice = game.chessClock.isRunning ? t('対局時計は進みます。','The game clock continues.') : '';
    d.innerHTML = '<header><div><h2 id="cs-heading">'+title+'</h2><small>'+
        (sample ? t('サンプル棋譜 · イタリアンゲーム','Example · Italian Game') : t('開いた時点の棋譜','Snapshot of this game'))+
        ' '+liveNotice+'</small></div>'+action(['close','×',t('閉じる','Close')])+'</header>'+
        '<div class="cs-body"><section class="cs-main"><div class="cs-board" role="img"></div>'+
        '<input type="range" min="0" max="'+end+'" step="1" aria-label="'+t('手数','Move number')+'">'+
        '<div class="cs-controls cs-row">'+buttons.map(action).join('')+'</div></section>'+
        '<section class="cs-info"><div class="cs-row"><strong aria-live="polite" class="cs-number"></strong><small class="cs-count"></small></div>'+
        '<div><div class="cs-label cs-row"><span>'+t('駒の点数差','Material balance')+'</span><strong></strong></div>'+
        '<svg viewBox="0 0 240 50" preserveAspectRatio="none" class="cs-chart" aria-hidden="true"></svg>'+
        '<small>'+t('ポーン 1 · ナイト / ビショップ 3 · ルーク 5 · クイーン 9','Pawn 1 · Knight / Bishop 3 · Rook 5 · Queen 9')+'</small></div>'+
        '<div class="cs-list"></div><div class="cs-row cs-file-actions">'+
        action(['flip',t('盤を反転','Flip'),t('盤を反転','Flip')])+
        action(['fen',t('FEN 表示','FEN'),t('この局面のFEN','Position FEN')])+
        action(['save',t('PGN 保存','Save PGN'),t('棋譜をPGNで保存','Save PGN')])+
        '</div><textarea readonly aria-label="FEN" rows="3" hidden></textarea></section></div>';
    const q = s => d.querySelector(s);
    const control = name => q('[data-cs="'+name+'"]');
    const list = q('.cs-list'), slider = q('input'), output = q('textarea');
    let index = 0, flipped = game.isFlipped && !sample, timer;
    const moves = frames.map((frame,i) => {
        if (!i) return null;
        const prev = frames[i-1];
        if (prev.turn === 'w' || i === 1) {
            const number = document.createElement('small');
            number.textContent = prev.number + '.';
            list.append(number);
            if (prev.turn === 'b') list.append(document.createElement('span'));
        }
        const button = document.createElement('button');
        button.textContent = frame.label;
        button.addEventListener('click', () => seek(i));
        list.append(button);
        return button;
    });
    if (!end) { list.hidden = true; control('play').disabled = true; slider.disabled = true; }
    const max = Math.max(1,...frames.map(f=>Math.abs(f.material)));
    const x = i => end ? 2 + 236*i/end : 120;
    const y = i => 25 - 21*frames[i].material/max;
    const path = frames.map((_,i) => (i?'L':'M')+x(i)+' '+y(i)).join(' ');
    q('.cs-chart').innerHTML = '<path d="M0 25H240" stroke="#ffffff36"/><path d="'+path+
        '" fill="none" stroke="#e6be70" stroke-width="1.7"/><line y2="50" stroke="#fff9"/><circle r="3.5" fill="#fff0be"/>';
    function draw(n) {
        const old = moves[index];
        if (old) old.removeAttribute('aria-current');
        index = Math.max(0,Math.min(end,n));
        const {board,material,turn,label,move,fen} = frames[index];
        const current = moves[index];
        if (current) {
            current.setAttribute('aria-current','true');
            const item = current.getBoundingClientRect(), box = list.getBoundingClientRect();
            if (item.top < box.top || item.bottom > box.bottom) list.scrollTop += item.top - box.top - box.height/2 + item.height/2;
        } else list.scrollTop = 0;
        const turnName = turn === 'w' ? white : black;
        const cells = document.createDocumentFragment();
        for (let pos=0; pos<64; ++pos) {
            const line = Math.floor(pos/8), file = pos%8;
            const row = flipped ? line : 7-line, col = flipped ? 7-file : file;
            const piece = board[row][col];
            const cell = document.createElement('span');
            if ((row+col)%2 === 0) cell.classList.add('cs-dark');
            if (move && move.from.row===row && move.from.col===col) cell.classList.add('cs-from');
            if (move && move.to.row===row && move.to.col===col) cell.classList.add('cs-to');
            if (piece) {
                cell.textContent = glyph[piece.type]+'\uFE0E';
                if (piece.color === 'w') cell.classList.add('cs-white');
            }
            if (!file) cell.append(Object.assign(document.createElement('i'),{textContent:row+1}));
            if (line===7) cell.append(Object.assign(document.createElement('i'),{className:'cs-file',textContent:files[col]}));
            cells.append(cell);
        }
        q('.cs-board').replaceChildren(cells);
        const description = move ? frames[index-1].number + (turn === 'w'?'… ':'. ') + label : t('開始局面','Start');
        q('.cs-board').setAttribute('aria-label',description+' · '+fen);
        q('.cs-number').textContent=description;
        q('.cs-count').textContent=index+' / '+end+' · '+(move?.isCheckmate ? t('詰み','Mate') : (move?.isDraw || move?.isStalemate) ? t('引き分け','Draw') : turnName+t('番',' to move'));
        q('.cs-label strong').textContent = material ? (material>0?white:black)+' +'+Math.abs(material) : t('互角','Equal');
        q('.cs-chart line').setAttribute('x1',x(index));
        q('.cs-chart line').setAttribute('x2',x(index));
        q('.cs-chart circle').setAttribute('cx',x(index));
        q('.cs-chart circle').setAttribute('cy',y(index));
        slider.value = index;
        slider.setAttribute('aria-valuetext',description);
        output.value = fen;
        control('start').disabled = control('prev').disabled = index===0;
        control('end').disabled = control('next').disabled = index===end;
        if (index === end) stop();
    }
    function stop(){
        clearInterval(timer);
        timer = null;
        control('play').textContent = t('再生','Play');
        control('play').setAttribute('aria-label',control('play').textContent);
    }
    function seek(n){ stop(); draw(n); }
    control('start').onclick = () => seek(0);
    control('end').onclick = () => seek(end);
    control('prev').onclick = () => seek(index-1);
    control('next').onclick = () => seek(index+1);
    slider.oninput = () => seek(Number(slider.value));
    control('play').onclick = () => {
        if (timer) return stop();
        if (index===end) draw(0);
        control('play').textContent = t('停止','Pause');
        control('play').setAttribute('aria-label',control('play').textContent);
        timer = setInterval(()=>draw(index+1),975);
    };
    control('flip').onclick = () => { flipped = !flipped; draw(index); };
    control('save').onclick = () => download(pgn);
    control('fen').onclick = () => {
        stop();
        output.hidden = !output.hidden;
        if (!output.hidden) {output.focus();output.select()}
    };
    d.addEventListener('keydown',e => {
        e.stopPropagation();
        if (e.target === slider || e.target === output || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            seek(index + (e.key==='ArrowRight'?1:-1));
        }
    });
    control('close').onclick = () => d.close();
    d.addEventListener('close',()=>{stop();d.remove()}, {once:true});
    document.body.append(d);
    d.showModal();
    draw(selected ?? (sample ? 0 : end));
}
