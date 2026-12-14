import {ChessEngine,PGNManager,fromFEN,toFEN,playUci,legalUci} from './core.mjs'
import {createOpponent} from './opponent.mjs'
import {lessons} from './lessons.mjs'
import {openStudy} from './study.js?v=chamber2'

const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const files='abcdefgh',names={k:['キング','King'],q:['クイーン','Queen'],r:['ルーク','Rook'],n:['ナイト','Knight'],b:['ビショップ','Bishop'],p:['ポーン','Pawn']}
const get=(key,def)=>{try{return JSON.parse(localStorage.getItem('chamber.2.'+key))??def}catch{return def}}
function set(key,value){try{localStorage.setItem('chamber.2.'+key,JSON.stringify(value))}catch{}}
let lang=(params.get('lang')||get('lang','ja'))==='en'?'en':'ja'
const t=(jp,en)=>lang==='en'?en:jp
const opposite=c=>c==='w'?'b':'w'
const who=c=>c==='w'?t('白','White'):t('黒','Black')
const notation=p=>files[p.col]+(p.row+1)
const square=(b,s)=>b[+s[1]-1][files.indexOf(s[0])]
const pnames=p=>who(p.color)+' '+t(...names[p.type])
const pg=new PGNManager()
const crown={
 p:'M15 33c2-3 4-4 4-9l-3-4 2-3a7 7 0 1 1 12 0l2 3-3 4q0 5 4 9ZM16 21h16',
 k:'M24 4v11m-5-6h10M16 33c-1-9-9-10-7-17s12-2 15 4c3-6 13-11 15-4s-6 8-7 17ZM24 20v10M14 27h20',
 q:'M15 33 7 12l10 9 1-13 6 12 6-12 1 13 10-9-8 21ZM14 28h20M7 9a1.5 1.5 0 1 0 .01 0M18 5a1.5 1.5 0 1 0 .01 0M30 5a1.5 1.5 0 1 0 .01 0M41 9a1.5 1.5 0 1 0 .01 0',
 b:'M14 33c7-5 5-7 2-11-5-6 1-11 8-16 7 5 13 10 8 16-3 4-5 6 2 11ZM18 25h12M28 10l-6 8m1-14h2',
 r:'M13 33c4-5 4-10 4-14l-5-5V7h6v5h3V7h6v5h3V7h6v7l-5 5c0 4 0 9 4 14ZM16 19h16M16 29h16',
 n:'M12 34c2-4 5-5 9-8l3-6-5 2-7 6-6-4 8-13 4-1-1-6 7 4c12 0 14 13 14 26ZM19 14l-2 1M27 12q6 2 6 15'
}
function piece(p){
 const white=p.color==='w'
 return '<svg viewBox="0 0 48 48" aria-hidden="true" style="fill:'+(white?'#fff9e7':'#142525')+';stroke:'+(white?'#1e302a':'#e6d9b6')+';stroke-width:'+(white?1.7:1.35)+'"><path d="'+crown[p.type]+'"/><path d="M14 33h20l2 4 3 2v4H9v-4l3-2ZM12 37h24"/></svg>'
}
let sound=false,audio
function chime(kind){
 if(!sound||!window.AudioContext)return
 try{audio??=new AudioContext();audio.resume().catch(()=>{})
 const f=kind==='ok'?[493,622,740]:kind==='take'?[290,204]:[369]
 f.forEach((hz,i)=>{
   const o=audio.createOscillator(),v=audio.createGain(),a=audio.currentTime+i*(kind==='ok'?.075:.034)
   o.type='sine';o.frequency.value=hz
   o.frequency.exponentialRampToValueAtTime(kind==='ok'?hz:hz*.43,a+.058)
   v.gain.setValueAtTime(.0001,a);v.gain.exponentialRampToValueAtTime(.1,a+.005)
   v.gain.exponentialRampToValueAtTime(.0001,a+(kind==='ok'?.3:.084))
   o.connect(v);v.connect(audio.destination);o.start(a);o.stop(a+.34)
 })}catch{}
}
const blank=(mode,side='w',level=3,mins=0,engine=new ChessEngine())=>({mode,side,level,mins,engine,flipped:side==='b',times:{w:mins*60000,b:mins*60000},timeout:'',usedLocal:false})
const games={}
for(const mode of ['ai','pair']){
  games[mode]=blank(mode)
  try{
    const s=get(mode,null)
    if(!s||!['w','b'].includes(s.side)||!(s.level>=1&&s.level<=10)||![0,3,5,10,15].includes(s.mins)||!Array.isArray(s.moves))continue
    const e=s.start?fromFEN(s.start):new ChessEngine()
    for(const u of s.moves)if(!playUci(e,u))throw Error('invalid move')
    const game=games[mode]=blank(mode,s.side,s.level,s.mins,e)
    if(s.times&&['w','b'].every(c=>Number.isFinite(s.times[c])&&s.times[c]>=0))game.times=s.times
    game.timeout=['w','b'].includes(s.timeout)?s.timeout:''
    game.flipped=!!s.flipped;game.usedLocal=!!s.usedLocal
  }catch{}
}
let solved=new Set([].concat(get('solved',[])).filter(id=>lessons.some(q=>q.id===id)))
let mode=['puzzle','pair'].includes(params.get('mode'))?params.get('mode'):'ai'
const firstOpen=()=>Math.max(0,lessons.findIndex(q=>!solved.has(q.id)))
let idx=params.has('problem')?Math.max(0,lessons.findIndex(q=>q.id===params.get('problem'))):firstOpen()
let round,route=[],won=false,feedback='',kind='',selected=null,hint=null,busy=false,helping=false,serial=0,engineState='loading',stamp=performance.now(),view3=get('view','3d')!=='2d',table=null,viewSeq=0
// A direct puzzle link shouldn't have to start the chess search engine.
let opponent
const getOpponent=()=>opponent??=createOpponent(status=>{engineState=status;displayEngine()})
if(mode==='ai')getOpponent()
const game=()=>mode==='puzzle'?round:games[mode]
const board=()=>game().engine
const problem=()=>lessons[idx]
const over=e=>e.isDraw||e.isStalemate||e.isCheckmate
const humanTurn=()=>mode==='pair'||board().currentPlayer===game().side
function save(){
 if(mode==='puzzle')return
 const {engine:e,...state}=game()
 set(mode,{...state,start:e.reviewFEN,moves:e.moveHistory.map(m=>m.uci)})
}
function cancel(){
 ++serial;opponent?.cancel();selected=null;hint=null;busy=helping=false;stamp=performance.now()
}
function puzzle(n){
 cancel();idx=(n+lessons.length)%lessons.length
 const url=new URL(location.href)
 url.searchParams.set('problem',problem().id)
 history.replaceState(null,'',url)
 const e=fromFEN(problem().fen);round=blank('puzzle',e.currentPlayer,0,0,e)
 route=[];won=false;feedback='';kind='';paint()
}
function updateLang(){
 document.documentElement.lang=lang
 for(const el of document.querySelectorAll('[data-en]')){
   if(!el.dataset.ja)el.dataset.ja=el.textContent
   el.textContent=el.dataset[lang]
 }
 $('lang').textContent=lang==='ja'?'EN':'JP'
 for(const [id,ja,en] of [['help','遊び方','How to play'],['audio','サウンド','Sound'],['close','閉じる','Close']]){
   $(id).title=t(ja,en);$(id).setAttribute('aria-label',t(ja,en))
 }
}
function choose(next){
 if(game()){tick();save()}
 cancel();mode=next
 if(mode==='ai')getOpponent()
 const url=new URL(location.href)
 url.searchParams.delete('problem')
 if(next==='ai')url.searchParams.delete('mode')
 else url.searchParams.set('mode',next)
 history.replaceState(null,'',url)
 if(mode==='puzzle'){if(!round||(!won&&!humanTurn()))puzzle(idx);else{url.searchParams.set('problem',problem().id);history.replaceState(null,'',url);paint()}}
 else{paint();reply()}
}
function displayEngine(){
 if(!$('engine'))return
 $('engine').textContent=mode==='pair'?t('1台の画面で交互に対局','Pass and play on one device'):
    engineState==='stockfish'?'Stockfish  ·  Web Worker':engineState==='local'?t('軽量AIで対局中','Built-in engine'):t('対局エンジンを準備中','Preparing the engine')
}
function message(){
 const e=board(),g=game(),next=e.currentPlayer,other=opposite(next)
 let title=mode==='ai'?(next===g.side?t('あなたの番です','Your move'):t('AIが考えています','Thinking…')):t(who(next)+'の番です',who(next)+' to move')
 let msg=next!==g.side&&mode==='ai'?t('待っている間も盤を回せます。','You can rotate the board while you wait.'):t('駒を選んで、光ったマスを押してください。','Choose a piece, then a highlighted square.')
 if(e.isCheck)title=t(who(next)+'にチェック',who(next)+' in check')
 if(selected)msg=pnames(square(e.board,selected))+' · '+selected+'  '+t('の移動先を選択','— pick a destination')
 if(helping)msg=t('ヒントを探しています…','Looking for a hint…')
 if(hint)msg=t('候補の一手','Suggested move')+'　'+hint.slice(0,2)+' → '+hint.slice(2)
 if(e.isCheckmate||g.timeout){const winner=g.timeout?opposite(g.timeout):other;title=t(who(winner)+'の勝ち',who(winner)+' wins');msg=g.timeout?t('時間切れ','Time expired'):t('チェックメイト。振り返りから棋譜を再生できます。','Checkmate. Open Review to replay the game.')}
 else if(e.isStalemate||e.isDraw){title=t('引き分け','Draw');msg=({stalemate:t('ステイルメイト','Stalemate'),insufficient:t('戦力不足','Insufficient material'),repetition:t('同一局面の反復','Repetition'),fifty:t('50手ルール','Fifty-move rule')})[e.drawReason]||title}
 $('turnTitle').textContent=title;$('instruction').textContent=msg
}
function moveLog(){
 const e=board(),list=$('moveList'),moves=e.moveHistory
 if(!moves.length){
   list.innerHTML='<span class="empty">'+t('指した手がここに並びます','Your moves will appear here')+'</span>'
   return
 }
 const start=e.reviewFEN?e.reviewFEN.split(' '):[],base=Number(start[5])||1,offset=start[1]==='b'?1:0
 let html=''
 moves.forEach((m,i)=>{
   const k=i+offset
   if(i===0||k%2===0)html+='<div class="moves"><i>'+(base+Math.floor(k/2))+'.</i>'+(i===0&&offset?'<span></span>':'')
   html+='<button data-ply="'+(i+1)+'" class="'+(i===moves.length-1?'latest':'')+'">'+m.notation+'</button>'
   if(k%2||i===moves.length-1)html+='</div>'
 })
 list.innerHTML=html;list.scrollTop=list.scrollHeight
}
const cost={k:0,q:9,r:5,n:3,b:3,p:1}
function players(){
 const e=board(),g=game(),sum=c=>e.capturedPieces[c].reduce((s,p)=>s+cost[p.type],0)
 for(const [id,c] of [['away',g.flipped?'w':'b'],['near',g.flipped?'b':'w']]){
   const diff=sum(c)-sum(opposite(c)),el=$(id)
   const title=mode==='pair'?who(c):mode==='puzzle'?(c===g.side?t('あなた','You'):t('相手','Opponent')):c===g.side?t('あなた','You'):'AI · Lv.'+g.level
   el.classList.toggle('turn',c===e.currentPlayer)
   el.innerHTML='<span class="stone '+c+'"></span><span class="people">'+title+'</span><span class="cap">'+e.capturedPieces[c].map(piece).join('')+(diff>0?'<b class="gain">+'+diff+'</b>':'')+'</span><span id="time-'+c+'" class="time"></span>'
 }
 clocks()
}
function clocks(){
 const g=game()
 for(const c of ['w','b']){
   const e=$('time-'+c);if(!e)continue
   const s=Math.ceil(g.times[c]/1000)
   const label=g.mins?String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'):who(c)
   if(e.textContent!==label)e.textContent=label
 }
}
function tick(){
 const now=performance.now(),dt=now-stamp;stamp=now
 if(mode==='puzzle'||!game().mins||!board().moveHistory.length||document.hidden||game().timeout||over(board()))return
 const c=board().currentPlayer,times=game().times
 times[c]=Math.max(0,times[c]-dt);clocks()
 if(!times[c]){game().timeout=c;cancel();if($('menu').open)$('menu').close();paint();save()}
}
function view(animate=false){
 const e=board(),last=e.moveHistory.at(-1)
 const targets=selected?[...new Set(legalUci(e).filter(s=>s.startsWith(selected)).map(s=>s.slice(2,4)))]:[]
 const v={board:e.board,selected,flipped:game().flipped,targets,check:e.isCheck?notation(e.findKing(e.currentPlayer)):null,last:last?[notation(last.from),notation(last.to)]:null,hint:hint?[hint.slice(0,2),hint.slice(2,4)]:null,animate:animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches}
 if(table&&view3){table.update(v);return}
 const flat=$('flat'),focused=flat.contains(document.activeElement)?document.activeElement.dataset.square:null
 let html=''
 for(let i=0;i<64;i++){
   const r=v.flipped?i>>3:7-(i>>3),c=v.flipped?7-i%8:i%8,s=files[c]+(r+1),p=e.board[r][c]
   const cls=[(r+c)%2?'':'tone',selected===s?'sel':'',v.last?.includes(s)?'last':'',v.hint?.includes(s)?'hint':'',targets.includes(s)?'target':'',p?'take':'',v.check===s?'danger':''].join(' ')
   html+='<button class="sq '+cls+'" data-square="'+s+'" aria-label="'+s+(p?' '+pnames(p):'')+'" aria-pressed="'+(s===selected)+'">'+(p?piece(p):'')+(i%8===0?'<span class="rank">'+(r+1)+'</span>':'')+(i>=56?'<span class="file">'+files[c]+'</span>':'')+'</button>'
 }
 flat.innerHTML=html
 if(focused)flat.querySelector('[data-square="'+focused+'"]')?.focus({preventScroll:true})
}
function paint(animate=false){
 const g=game(),e=g.engine,p=mode==='puzzle'
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
 $('match').hidden=p;$('exercise').hidden=!p
 if(p){
   $('progress').textContent=String(idx+1).padStart(2,'0')+' / '+lessons.length+'   ·   '+t('クリア ','Solved ')+solved.size
   $('meter').firstElementChild.style.width=(100*solved.size/lessons.length)+'%'
   $('question').textContent=problem().title[lang];$('goal').textContent=problem().goal[lang]
   $('response').dataset.kind=kind
   $('response').textContent=won?t('正解！ ','Correct! ')+problem().explain[lang]:kind==='hint'?problem().hint[lang]:feedback||t('詰みになる手を盤上で指してみよう。','Play the mating move on the board.')
   $('nextPuzzle').textContent=(won?(solved.size===lessons.length?t('全問クリア・一覧へ','All solved · See list'):t('次の問題','Next puzzle')):t('この問題をスキップ','Skip this puzzle'))+'  →'
   $('clue').disabled=won||busy
 }else{
   $('typeLabel').textContent=mode==='ai'?t('AI 対局','PLAY AI'):t('ふたり対局','LOCAL GAME')
   $('engineLevel').textContent=(mode==='ai'?'Lv. '+g.level+'  ·  ':'')+(g.mins?t(g.mins+'分',g.mins+' min'):t('時間無制限','Untimed'))+'  ▾'
   $('undo').disabled=!e.moveHistory.length||!!g.timeout
   $('suggest').disabled=!humanTurn()||over(e)||!!g.timeout||busy||helping
   message();moveLog();displayEngine()
 }
 players();view(animate)
}
function show(content){
 $('contents').innerHTML=content
 if(!$('menu').open)$('menu').showModal()
 $('menu').scrollTop=0
}
function hide(){$('menu').close()}
$('close').onclick=hide
$('menu').addEventListener('click',e=>{
 if(e.target!==$('menu'))return
 const r=e.target.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)hide()
})
function puzzleList(){
 show('<h2>'+t('詰め問題','Puzzles')+'</h2>'+lessons.map((q,i)=>'<button class="problem" data-n="'+i+'"><span>'+String(i+1).padStart(2,'0')+'</span>'+q.title[lang]+'<i>'+(solved.has(q.id)?'✓ ': '')+t(q.lines[0].length===1?'1手詰':'2手詰',q.lines[0].length===1?'Mate in 1':'Mate in 2')+'</i></button>').join(''))
 document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{hide();puzzle(+b.dataset.n)})
}
function afterMove(){
 const e=board()
 selected=null;hint=null;stamp=performance.now()
 chime(e.isCheckmate?'ok':e.moveHistory.at(-1).captured?'take':'move')
 paint(true);save()
}
function exerciseMove(code){
 const valid=problem().lines.filter(line=>line[route.length]===code&&route.every((m,i)=>m===line[i]))
 if(!valid.length){
   selected=null;kind='miss';hint=null
   feedback=t('その手では詰みません。相手の逃げ道を確かめてみよう。','Not mate yet. Look for the king’s escape squares.')
   paint();return
 }
 if(!playUci(board(),code))return
 route.push(code)
 if(board().isCheckmate){
   won=true;kind='win';solved.add(problem().id);set('solved',[...solved])
   afterMove();return
 }
 busy=true;feedback=t('相手の応手を確認中…','Waiting for a reply…');kind=''
 afterMove()
 const token=serial,move=valid[0][route.length]
 setTimeout(()=>{
   if(token!==serial||mode!=='puzzle')return
   busy=false
   if(!move||!playUci(board(),move)){puzzle(idx);return}
   route.push(move)
   feedback=t('あと一手。キングを追い詰めよう。','One move to go. Finish the mate.')
   afterMove()
 },620)
}
function commit(code){
 if(mode==='puzzle')return exerciseMove(code)
 tick()
 if(game().timeout||!humanTurn()||over(board()))return
 if(helping){serial++;opponent?.cancel();helping=false}
 if(!playUci(board(),code))return
 afterMove();reply()
}
function onSquare(s){
 const e=board()
 if(!/^[a-h][1-8]$/.test(s)||won&&mode==='puzzle'||busy||!humanTurn()||over(e)||game().timeout||$('menu').open)return
 const p=square(e.board,s)
 if(p?.color===e.currentPlayer){
   selected=s===selected?null:s;hint=null
   view();if(mode!=='puzzle')message();return
 }
 if(!selected)return
 const code=selected+s,moves=legalUci(e).filter(v=>v.startsWith(code))
 if(!moves.length){selected=null;view();if(mode!=='puzzle')message();return}
 if(moves.length>1){
   show('<h2>'+t('昇格先を選択','Choose promotion')+'</h2>'+moves.map(u=>'<button class="crown" aria-label="'+t(...names[u[4]])+'" data-up="'+u+'">'+piece({type:u[4],color:e.currentPlayer})+'</button>').join(''))
   for(const b of document.querySelectorAll('[data-up]'))b.onclick=()=>{hide();commit(b.dataset.up)}
 }else commit(moves[0])
}
$('flat').onclick=e=>{const sq=e.target.closest('[data-square]');if(sq)onSquare(sq.dataset.square)}
$('flat').onkeydown=e=>{
 const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key]
 if(!d)return
 e.preventDefault()
 const list=Array.from($('flat').children),i=list.indexOf(document.activeElement)
 if(d===1&&i%8===7||d===-1&&i%8===0)return
 list[i+d]?.focus()
}
async function reply(){
 if(mode!=='ai'||humanTurn()||over(board())||game().timeout||busy)return
 const token=++serial,e=board()
 busy=true;paint()
 const [u]=await Promise.all([getOpponent().think(e,game().level).catch(()=>null),new Promise(done=>setTimeout(done,300))])
 if(token!==serial)return
 tick()
 if(token!==serial||game().timeout)return
 busy=false
 if(engineState==='local')game().usedLocal=true
 if(playUci(e,u)||playUci(e,legalUci(e)[0]))afterMove()
 else paint()
}
$('undo').onclick=()=>{
 const g=game(),e=g.engine
 if(g.timeout||!e.moveHistory.length)return
 cancel()
 e.undoMove()
 if(mode==='ai'&&!humanTurn()&&e.moveHistory.length)e.undoMove()
 save();paint();reply()
}
$('suggest').onclick=async()=>{
 if(helping||busy||!humanTurn()||over(board()))return
 if(hint){hint=null;paint();return}
 const token=++serial
 helping=true;selected=null;paint()
 const h=await getOpponent().think(board(),7).catch(()=>null)
 if(token!==serial)return
 hint=h;helping=false;paint()
}
$('pickPuzzle').onclick=puzzleList
$('nextPuzzle').onclick=()=>{
 if(won&&solved.size===lessons.length)return puzzleList()
 let n=(idx+1)%lessons.length
 if(won)while(solved.has(lessons[n].id))n=(n+1)%lessons.length
 puzzle(n)
}
$('retry').onclick=()=>puzzle(idx)
$('clue').onclick=()=>{
 if(busy||won)return
 if(kind==='hint'){
  const u=problem().lines.find(line=>route.every((m,i)=>line[i]===m))[route.length]
  selected=u.slice(0,2);hint=u
 }
 kind='hint';feedback='';paint()
}
function review(index){
 const g=game()
 openStudy({chessEngine:g.engine,pgnManager:pg,ai:{settings:{enabled:mode==='ai'}},aiSelectedColor:g.side,
    opponentName:g.usedLocal?'Computer':'Stockfish',timeout:g.timeout,lang:{getLanguage:()=>lang},chessClock:{isRunning:!!g.mins&&!g.timeout&&!over(g.engine)&&!!g.engine.moveHistory.length},isFlipped:g.flipped},index)
}
$('review').onclick=()=>review()
$('moveList').onclick=e=>{const b=e.target.closest('[data-ply]');if(b)review(+b.dataset.ply)}
function options(list,v){return list.map(([key,text])=>'<option value="'+key+'" '+(String(v)===String(key)?'selected':'')+'>'+text+'</option>').join('')}
function setup(){
 const g=game(),ai=mode==='ai'
 show('<h2>'+t('新しい対局','New game')+'</h2><form id="setup">'+
 (ai?'<label>'+t('あなたの色','Your side')+'<select id="side">'+options([['w',t('白・先手','White · moves first')],['b',t('黒・後手','Black · moves second')],['r',t('ランダム','Random')]],g.side)+'</select></label><label>'+t('AIの強さ','AI strength')+'<select id="level">'+options(Array.from({length:10},(_,i)=>[i+1,'Lv. '+(i+1)+'  ·  '+(i<3?t('はじめて','Beginner'):i<7?t('標準','Intermediate'):t('上級','Advanced'))]),g.level)+'</select></label>':'')+
 '<label>'+t('持ち時間','Clock')+'<select id="minutes">'+options([0,3,5,10,15].map(m=>[m,m?t(m+'分',m+' min'):t('時間無制限','Untimed')]),g.mins)+'</select></label>'+
 '<details><summary>'+t('FENで局面を指定','Start from FEN')+'</summary><input id="fen" aria-label="FEN" autocomplete="off" maxlength="120" placeholder="FEN"></details>'+
 '<p id="warning" role="status">'+(g.engine.moveHistory.length&&!over(g.engine)?t('開始すると、現在の対局を置き換えます。','Starting replaces this game.'):'')+'</p><button class="primary" type="submit">'+t('対局を始める','Start game')+'<span>→</span></button></form>')
 $('setup').onsubmit=e=>{
   e.preventDefault()
   let side=ai?$('side').value:'w'
   if(side==='r')side=Math.random()<.5?'w':'b'
   let initial
   try{initial=$('fen').value.trim()?fromFEN($('fen').value.trim()):new ChessEngine()}
   catch{$('warning').textContent=t('FENが正しくありません。局面を確認してください。','Invalid FEN. Check the position.');return}
   cancel();games[mode]=blank(mode,side,ai?+$('level').value:1,+$('minutes').value,initial)
   hide();save();paint();reply()
 }
}
$('engineLevel').onclick=$('new').onclick=setup
$('help').onclick=()=>show('<h2>'+t('チェスの遊び方','Playing chess')+'</h2>'+
 '<h3>'+t('駒を動かす','Make a move')+'</h3><p>'+t('駒と移動先を順に押します。まずは白のキングの前のポーンを2マス進めてみてください。相手のキングに逃げ道のない王手をかけたら勝ちです。','Tap a piece, then a legal square. Try advancing the pawn in front of the white king two squares. Checkmate the opposing king to win.')+'</p>'+
 '<h3>'+t('盤面を見る','Board views')+'</h3><p>'+t('奥の駒を選びにくいときは2Dへ。2Dでは矢印キーで移動し、Enterで駒を選べます。棋譜の手を押すとその局面を振り返れます。','Switch to 2D for a top view, keyboard arrows and Enter. Select a move in the scoresheet to replay it.')+'</p>'+
 '<h3>'+t('練習と保存','Practice & saves')+'</h3><p>'+t('詰め問題でヒントを2回押すと候補を表示します。対局はこの端末に自動保存。時計は初手から進み、タブを隠すと一時停止します。戻しても消費時間は戻りません。','Ask twice for a puzzle hint to highlight a move. Games save in this browser. Clocks start on the first move, pause in hidden tabs and are not rewound on undo.')+'</p>'+
 '<p>'+t('対局AIはStockfish。起動できないときは軽量AIに切り替わります。','Stockfish plays by default. A local engine takes over if needed.')+'</p><a href="classic.html">'+t('従来版の追加設定・PGN読込','More settings and PGN import in Classic')+' ↗</a>')
$('lang').onclick=()=>{lang=lang==='ja'?'en':'ja';set('lang',lang);const url=new URL(location.href);url.searchParams.set('lang',lang);history.replaceState(null,'',url);feedback='';updateLang();paint()}
$('audio').onclick=()=>{sound=!sound;$('audio').setAttribute('aria-pressed',String(sound));chime('move')}
$('flip').onclick=()=>{game().flipped=!game().flipped;save();paint()}
$('resetCam').onclick=()=>table?.reset()
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{if(b.dataset.mode!==mode)choose(b.dataset.mode)})
function showView(){
 $('view3d').setAttribute('aria-pressed',String(view3))
 $('view2d').setAttribute('aria-pressed',String(!view3))
 $('resetCam').hidden=!view3
 $('flat').hidden=view3&&!!table
 $('three').hidden=!view3
}
let threeScript
async function switchView(active,remember=true){
 const seq=++viewSeq
 view3=active
 if(remember)set('view',active?'3d':'2d')
 showView()
 if(!active){if(table){table.destroy();table=null;$('three').replaceChildren()}view();return}
 if(!table){
   try{
     if(!window.THREE){
       threeScript??=new Promise((ok,err)=>{const s=document.createElement('script');s.src='../../workshop/three.min.js';s.onload=ok;s.onerror=err;document.head.append(s)})
       await threeScript
     }
     const {createTable}=await import('./table.mjs')
     if(seq!==viewSeq)return
     table=createTable($('three'),onSquare);showView()
     $('three').querySelector('canvas')?.addEventListener('webglcontextlost',()=>switchView(false,false),{once:true})
   }catch(err){
     if(seq!==viewSeq)return
     view3=false;showView();$('view3d').disabled=true
     $('view3d').title=t('この環境では2D表示を使用します','2D view on this device')
   }
 }
 view()
}
$('view3d').onclick=()=>{if(!view3)switchView(true)}
$('view2d').onclick=()=>{if(view3)switchView(false)}
document.addEventListener('visibilitychange',()=>{stamp=performance.now();if(document.hidden)save()})
window.addEventListener('pagehide',()=>{save();cancel()})
window.addEventListener('pageshow',e=>{if(e.persisted){stamp=performance.now();if(mode==='puzzle'&&!humanTurn()&&!won)puzzle(idx);else{paint();reply()}}})
updateLang()
if(mode==='puzzle')puzzle(idx)
else{paint();reply()}
switchView(view3,false)
setInterval(tick,200)
