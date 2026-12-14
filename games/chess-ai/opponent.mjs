// A private UCI worker per board. On a slow or offline start, a second,
// lightweight module worker can answer the current move while Stockfish boots.
import {ChessEngine, fromFEN, toFEN, legalUci, playUci} from './core.mjs';

const mate = 30000;
const prices = {p:100,n:320,b:335,r:510,q:940,k:0};
const files = 'abcdefgh';
const moveTime = [115,155,220,300,410,540,690,860,1100,1500];
const skill = [0,1,2,4,6,8,11,14,17,20];
const fallbackTime = [52,76,106,150,210,270,355,490,660,880];
const now = () => performance.now();

function evaluate(e) {
    let balance=0, bishops=0;
    for (let r=0;r<8;r++) for (let c=0;c<8;c++) {
        const piece=e.board[r][c];
        if (!piece) continue;
        const side=piece.color==='w'?1:-1;
        const rank=side===1?r:7-r;
        const center=7-Math.abs(r-3.5)-Math.abs(c-3.5);
        let bonus=0;
        switch (piece.type) {
            case 'p':
                bonus=rank*5+center*3+(rank>=5?25*(rank-4):0);
                if (e.board[r+side]?.[c]?.type==='p' && e.board[r+side][c].color===piece.color) bonus-=18;
                break;
            case 'n': bonus=10*center-(rank===0?12:0); break;
            case 'b': bonus=5*center; bishops+=side; break;
            case 'r': bonus=rank===6?22:0; break;
            case 'q': bonus=center; break;
            case 'k': bonus=rank===0 && (c===2 || c===6)?35:-5*center; break;
        }
        balance+=side*(prices[piece.type]+bonus);
    }
    return (balance+12*bishops)*(e.currentPlayer==='w'?1:-1);
}

function order(board,list,principal) {
    return list.map(move=>{
        const attacker=board[move[1]-1][files.indexOf(move[0])];
        const victim=board[move[3]-1][files.indexOf(move[2])];
        const ep=attacker.type==='p' && move[0]!==move[2] && !victim;
        const take=victim ? prices[victim.type] : ep?100:0;
        const priority=move===principal?50000:
            (take?take*10-prices[attacker.type]:0)+(move[4]?prices[move[4]]*10:0);
        return {move,priority,tactical:!!(take||move[4])};
    }).sort((a,b)=>b.priority-a.priority);
}

// Iterative deepening with capture extensions. Keep the last *completed* root
// iteration. In a no-Worker environment yield to the event loop every few ms.
async function search({fen,root,moves,level}, cancelled=()=>false, cooperative=false) {
    const board=root?fromFEN(root):new ChessEngine();
    let e=board;
    if (!moves.every(m=>playUci(board,m)) || toFEN(board)!==fen) e=fromFEN(fen);
    const initial=legalUci(e);
    if (!initial.length) return null;
    const stopAt=now()+fallbackTime[level-1];
    const abort=Symbol();
    let slice=now(), nodes=0;
    let best=initial[0], scores=[];
    async function rate(depth,alpha,beta,ply) {
        if ((++nodes & 15)===0) {
            if (cancelled() || now()>=stopAt) throw abort;
            if (cooperative && now()-slice>=4) {
                await new Promise(resolve=>setTimeout(resolve,0));
                if (cancelled() || now()>=stopAt) throw abort;
                slice=now();
            }
        }
        if (e.isCheckmate) return -mate+ply;
        if (e.isDraw) return 0;
        if (depth<=-2) return evaluate(e);
        const quiet=depth<=0 && !e.isCheck;
        if (quiet) {
            const stand=evaluate(e);
            if (stand>=beta) return stand;
            alpha=Math.max(alpha,stand);
        }
        for (const {move,tactical} of order(e.board,legalUci(e))) {
            if (quiet && !tactical) continue;
            if (!playUci(e,move)) continue;
            const value=-await rate(depth-1,-beta,-alpha,ply+1);
            e.undoMove();
            if (value>=beta) return value;
            alpha=Math.max(alpha,value);
        }
        return alpha;
    }
    try {
        const maxDepth=[1,1,2,2,3,3,4,4,5,6][level-1];
        for (let depth=1;depth<=maxDepth;depth++) {
            const ranked=[];
            let alpha=-Infinity;
            for (const {move} of order(e.board,initial,best)) {
                if (cancelled() || now()>=stopAt) throw abort;
                if (!playUci(e,move)) continue;
                // Low levels compare complete root scores for a varied opening.
                const value=-await rate(depth-1,-Infinity,level<5?Infinity:-alpha,1);
                e.undoMove();
                ranked.push({move,value});
                if (value>=mate-1) return move;
                alpha=Math.max(alpha,value);
            }
            scores=ranked.sort((a,b)=>b.value-a.value);
            best=scores[0]?.move || best;
            if (Math.abs(alpha)>mate-100) break;
        }
    } catch(error) {
        if (error!==abort) throw error;
    }
    if (cancelled()) return null;
    if (level<5 && scores.length) {
        const spread=[210,135,78,35][level-1];
        const near=scores.filter(s=>s.value>=scores[0].value-spread);
        return near[Math.floor(Math.random()**1.75*near.length)].move;
    }
    return best;
}

if (typeof self!=='undefined' && typeof document==='undefined' &&
    new URL(import.meta.url).searchParams.has('local')) {
    self.onmessage=async event=>{
        const answer=await search(event.data);
        self.postMessage(answer);
    };
}

export function createOpponent(onStatus=()=>{}) {
    let engine=null,ready=false,disabled=false,dead=false,job=null,startup,reported;
    function status(value) {
        if (!dead && value!==reported) {reported=value;onStatus(value);}
    }
    function releaseEngine() {
        clearTimeout(startup);
        if (engine) engine.terminate();
        engine=null;
        ready=false;
    }
    function finish(request,answer) {
        if (!request || request!==job) return;
        clearTimeout(request.timer);
        request.worker?.terminate();
        job=null;
        request.resolve(answer);
    }
    function cancel() {
        if (!job) return;
        // Stockfish has no request IDs. Terminating avoids stale bestmove
        // messages after undo, setup changes or starting another game.
        if (job.mode==='stockfish') releaseEngine();
        finish(job,null);
    }
    function local(request) {
        if (job!==request || request.mode==='local') return;
        clearTimeout(request.timer);
        request.mode='local';
        status('local');
        const {data,legal}=request;
        const done=m=>finish(request,legal.includes(m)?m:legal[0]);
        const cooperate=()=>{
            if (request!==job || request.cooperative) return;
            request.cooperative=true;
            clearTimeout(request.timer);
            request.worker?.terminate();
            request.worker=null;
            request.timer=setTimeout(()=>{
                if (request===job) search(data,()=>job!==request,true).then(done,()=>done(null));
            },0);
        };
        if (typeof Worker==='undefined') return cooperate();
        try {
            const worker=new Worker(new URL('./opponent.mjs?local=1',import.meta.url),{type:'module'});
            request.worker=worker;
            worker.onmessage=event=>{
                if (request.worker===worker && request===job) done(event.data);
            };
            worker.onerror=event=>{event.preventDefault?.();cooperate();};
            worker.onmessageerror=cooperate;
            request.timer=setTimeout(cooperate,1800+fallbackTime[data.level-1]);
            worker.postMessage(data);
        } catch { cooperate(); }
    }
    function failed() {
        releaseEngine();
        disabled=true;
        if (job) local(job);
        else status('local');
    }
    function send(request) {
        if (job!==request || !ready) return;
        clearTimeout(request.timer);
        request.mode='stockfish';
        status('stockfish');
        const {root,moves,level}=request.data;
        const ms=moveTime[level-1];
        try {
            engine.postMessage('setoption name Skill Level value '+skill[level-1]);
            engine.postMessage('position '+(root?'fen '+root:'startpos')+
                (moves.length?' moves '+moves.join(' '):''));
            request.timer=setTimeout(failed,ms+1500);
            engine.postMessage('go movetime '+ms);
        } catch { failed(); }
    }
    function boot() {
        if (dead || disabled || engine) return;
        if (typeof Worker==='undefined') return failed();
        status('loading');
        try {
            const w=new Worker(new URL('./stockfish.js',import.meta.url));
            engine=w;
            startup=setTimeout(failed,12000);
            w.onerror=event=>{event.preventDefault?.();if(engine===w) failed();};
            w.onmessageerror=()=>{if(engine===w) failed();};
            w.onmessage=event=>{
                if (w!==engine || typeof event.data!=='string') return;
                for (const text of event.data.split(/\r?\n/)) {
                    const message=text.trim();
                    if (message==='uciok') {
                        w.postMessage('setoption name Threads value 1');
                        w.postMessage('setoption name Hash value 16');
                        w.postMessage('isready');
                    } else if (message==='readyok') {
                        clearTimeout(startup);
                        ready=true;
                        if (job?.mode==='loading') send(job);
                        else if (!job) status('stockfish');
                    } else if (message.startsWith('bestmove ') && job?.mode==='stockfish') {
                        const move=message.split(/\s+/)[1];
                        if (job.legal.includes(move)) finish(job,move);
                        else failed();
                    }
                }
            };
            w.postMessage('uci');
        } catch { failed(); }
    }
    function think(e,level) {
        cancel();
        if (dead) return Promise.resolve(null);
        const legal=legalUci(e);
        if (!legal.length) return Promise.resolve(null);
        level=Math.max(1,Math.min(10,Math.round(Number(level)||1)));
        const data={level,fen:toFEN(e),root:e.reviewFEN || null,moves:e.moveHistory.map(m=>m.uci)};
        boot();
        return new Promise(resolve=>{
            const request={resolve,legal,data,mode:'loading'};
            job=request;
            if (ready) send(request);
            else if (disabled) local(request);
            else request.timer=setTimeout(()=>local(request),650);
        });
    }
    boot();
    return {think,cancel,destroy(){dead=true;cancel();releaseEngine();}};
}
