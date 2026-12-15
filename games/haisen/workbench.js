// Project storage and controls for the circuit editor. All document data stays on this device.
window.Workbench=(()=>{
'use strict'
const id=n=>document.getElementById(n), all=s=>[...document.querySelectorAll(s)]
const read=(k,def='')=>{try{return localStorage.getItem(k)??def}catch{return def}}
const store=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}}
const mobile=()=>matchMedia('(max-width:860px)').matches
const restoreKey='haisen-lab:previous',mainKey='haisen-lab:autosave'
let filters='',starred=false,favorites=[],tap=false,pending=null,pythonState='idle'
const icons={"parts":"M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z","study":"m2 8 10-5 10 5-10 5L2 8m4 3v6q6 5 12 0v-6m4-2v7","wave":"M2 12h5l2-8 5 16 3-8h5","check":"M9 3h6v3H9zM7 5H4v16h16V5h-3m-9 9 3 3 5-6","more":"M4 5h16M4 12h16M4 19h16","play":"M6 3.5 20 12 6 20.5Z","sun":"M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5","bolt":"M13 2 4 14h7l-1 8 10-13h-8z","wire":"M3 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M7 6h6v12h4","help":"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 3h.02","search":"M16.5 10a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M15 15l6 6","back":"M14 5l-7 7 7 7","panel":"M3 4h18v16H3zM9 4v16","expand":"M9 4H4v5m16 0V4h-5M4 15v5h5m6 0h5v-5","save":"M7 18H6a4 4 0 0 1-1-7 7 7 0 0 1 14-1 4 4 0 0 1-1 8h-1M8 14l3 3 5-6","arrow":"M5 12h14m-6-6 6 6-6 6","code":"m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"}
const icon=k=>'<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="'+icons[k]+'"/></svg>'
const saveFile=(name,content,mime)=>{
 const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a')
 a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'_');document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),4000)
}
function validate(d){
 const bad=()=>{throw Error('回路の形式が正しくありません')}
 if(!d||!Array.isArray(d.parts)||!Array.isArray(d.wires)||d.parts.length>1000||d.wires.length>4000)bad()
 if(d.code!=null&&typeof d.code!=='string'||d.name!=null&&typeof d.name!=='string')bad()
 const seen=new Set()
 let counter=1
 const coord=n=>{if(!Number.isFinite(n)||Math.abs(n)>1e6)bad();return n}
 function identifier(s,prefix){
  if(typeof s!=='string'||s[0]!==prefix||!/^\w{1,40}$/.test(s)||seen.has(s))bad()
  seen.add(s);const num=Number(s.slice(1))
  if(Number.isSafeInteger(num)&&num>0)counter=Math.max(counter,num+1)
  return s
 }
 const parts=d.parts.map(p=>{
  if(!p||!Object.hasOwn(TYPES,p.type)||typeof p.type!=='string')bad()
  const t=TYPES[p.type], props=clone(t.props||{})
  for(const [key,base] of Object.entries(props)){
   const v=p.props?.[key]??base
   if(Array.isArray(base)){
    if(!Array.isArray(v)||v.length!==base.length||v.some(x=>![0,1,true,false].includes(x)))bad()
    props[key]=v.map(Number)
   }else if(typeof base==='number'){
    if(!Number.isFinite(v)||Math.abs(v)>1e15||(['r','c','beta'].includes(key)&&v<=0))bad()
    props[key]=v
   }else{
    if(typeof v!=='string'||!/^[\w-]{1,48}$/.test(v))bad()
    props[key]=v
   }
  }
  return {id:identifier(p.id,'p'),type:p.type,label:String(p.label||t.prefix||'').slice(0,64),
   x:coord(p.x),y:coord(p.y),r:coord(p.r??0),sx:coord(p.sx??p.x),sy:coord(p.sy??p.y),sr:coord(p.sr??0),props}
 })
 const wires=d.wires.map(w=>{
  if(!w||!['sch','bb'].includes(w.view)||!Array.isArray(w.pts)||w.pts.length<2||w.pts.length>2048)bad()
  return {...(typeof w.note==='string'?{note:w.note.slice(0,500)}:{}),id:identifier(w.id,'w'),view:w.view,color:/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(w.color)?w.color:'#2e6fd6',
   pts:w.pts.map(q=>{if(!Array.isArray(q)||q.length!==2)bad();return q.map(coord)})}
 })
 const next=Number.isSafeInteger(d.next)&&d.next<1e10?Math.max(counter,d.next):counter
 return {v:1,name:String(d.name||'無題の回路').slice(0,100),code:d.code||'',next,parts,wires}
}
function recover(){
 try{const raw=localStorage.getItem(mainKey); if(raw&&!store(mainKey+':recovery',raw))STORE_KEY=mainKey+':new'}catch{}
 setTimeout(()=>toast('前回のデータを開けませんでした。ファイルから元データを取得できます。'),800)
}
const historyKey='haisen-lab:versions'
function versions(){
 try{const a=JSON.parse(read(historyKey,'[]'));return Array.isArray(a)?a.filter(x=>x&&typeof x.raw==='string'&&typeof x.name==='string').slice(0,6):[]}catch{return []}
}
function archive(raw,other=false){
 try{
  const d=JSON.parse(raw), entry={name:String(d.name||'無題の回路'),t:Date.now(),raw,other}
  const arr=[entry,...versions().filter(v=>v.raw!==raw)].slice(0,6)
  while(arr.length){
   if(store(historyKey,JSON.stringify(arr)))return true
   arr.pop()
  }
 }catch{}
 return false
}
function beforeLoad(next){
 clearWire(true)
 window.LabScope?.close()
 if(STORE_KEY===mainKey&&DOC&&DOC!==next){
  const raw=snapshot()
  if(!store(restoreKey,raw))toast('直前の回路を保存できませんでした。端末の容量を確認してください。')
  archive(raw)
 }
}
function afterLoad(){
 title();tick()
 if(UI.view==='3d')setTimeout(()=>View3D.fit(),110)
}
function title(){
 id('renameLab').textContent=DOC.name
 id('docMobile').textContent=DOC.name
 id('countDoc').textContent='部品 '+DOC.parts.length+'　配線 '+DOC.wires.length
 document.title=DOC.name+' ｜ 配線ラボ · RYO LAB'
}
function saved(value){
 const n=id('savedLab')
 n.dataset.status=value===false?'error':'ok'
 n.textContent=value===false?'保存できません':STORE_KEY.endsWith(':practice')?'実習中':value===null?'保存中…':'保存済み'
 n.title='このブラウザ内に自動保存'
}
function openProject(d,message){
 const clean=validate(d)
 closeModal();closeSheets();loadDoc(clean,message)
}
function files(){
 const saves=loadSaves()
 const rows=Object.keys(saves).filter(k=>saves[k]?.doc).sort((a,b)=>saves[b].t-saves[a].t)
 const restore=read(restoreKey), backups=versions()
 const timeline=backups.length?'<details class="historyLab"><summary>最近の回路を復元（'+backups.length+'件）</summary>'+backups.map((r,i)=>'<button data-history="'+i+'"><b>'+esc((r.other?'別タブ ・ ':'')+r.name)+'</b><time>'+new Date(r.t).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</time></button>').join('')+'<button id="forgetLab">復元履歴を消去</button></details>':''
 modal('ファイル',
  '<div class="fileLab"><label for="saveName">このブラウザに名前をつけて保存</label><div class="row"><input id="saveName" maxlength="40" value="'+esc(DOC.name)+'"><button class="btn primary" id="saveDo">保存</button></div>'+
  (rows.length?'<div class="savelist">'+rows.map((name,i)=>'<div class="saverow"><button class="linkish" data-open="'+i+'"><b>'+esc(name)+'</b><span>'+new Date(saves[name].t).toLocaleString('ja-JP')+'</span></button><button class="btn ghost danger sm" data-remove="'+i+'">削除</button></div>').join('')+'</div>':'')+
  timeline+'<h3>ファイルで持ち運ぶ</h3><div class="fileBtns"><button class="btn" id="jsonLab">回路を保存 (.json)</button><button class="btn" id="readLab">回路を開く (.json)</button><button class="btn" id="pyLab">Pythonを保存 (.py)</button><button class="btn" id="pasteLab">文字列で入出力</button><button class="btn" id="pngLab">'+(UI.view==='sch'?'回路図':UI.view==='3d'?'実体図に切り替えて回路':'実体図')+'を画像で保存（PNG）</button></div>'+
  '<input type="file" accept="application/json,.json,.txt" id="loadLab" hidden><p id="ioError" role="alert"></p>'+
  '<div class="row">'+(restore?'<button class="btn" id="restoreLab">直前の回路に戻る</button>':'')+
  (read(mainKey+':recovery')?'<button class="btn" id="rescueLab">元データを取得</button>':'')+
  '<button class="btn ghost" id="newDo">新規作成</button></div><p class="muted">回路とコードは端末内に自動保存します。別の端末へ移す場合は JSON 形式で保存してください。</p></div>',b=>{
   const err=()=>{id('ioError').textContent='開けませんでした。配線ラボで保存した回路ファイルを指定してください。'}
   const open=d=>{try{openProject(d,'回路を開きました')}catch{err()}}
   id('saveName').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)id('saveDo').click()}
   id('saveName').oninput=()=>{id('saveDo').textContent='保存'}
   id('saveDo').onclick=()=>{
    const name=id('saveName').value.trim()
    if(!name){id('saveName').focus();return}
    const records=Object.assign(Object.create(null),loadSaves())
    if(Object.hasOwn(records,name)&&id('saveDo').textContent!=='上書き'){id('saveDo').textContent='上書き';return}
    records[name]={t:Date.now(),doc:{...DOC,name}}
    if(!writeSaves(records)){id('ioError').textContent='保存領域が不足しています。JSONで保存してください。';return}
    DOC.name=name;saveNow();title();refreshInspector();closeModal();toast('「'+name+'」を保存しました')
   }
   b.onclick=e=>{
    const target=e.target.closest('button')
    if(!target)return
    if(target.dataset.history!=null){
     try{open(JSON.parse(backups[+target.dataset.history].raw))}catch{err()}
     return
    }
    if(target.dataset.open!=null)open(saves[rows[+target.dataset.open]].doc)
    if(target.dataset.remove!=null){
     if(target.textContent!=='削除する'){target.textContent='削除する';return}
     const updated=loadSaves();delete updated[rows[+target.dataset.remove]]
     if(writeSaves(updated))files()
    }
   }
   id('newDo').onclick=e=>{
    if(e.target.textContent!=='空の回路を開く'){e.target.textContent='空の回路を開く';return}
    open({...newDoc(),code:CODE_SAMPLES.empty.code})
   }
   if(id('forgetLab'))id('forgetLab').onclick=e=>{
    const confirmText='履歴と直前の回路を消去する'
    if(e.currentTarget.textContent!==confirmText){e.currentTarget.textContent=confirmText;return}
    try{
     localStorage.removeItem(historyKey)
     localStorage.removeItem(restoreKey)
     files();toast('復元履歴を消去しました。編集中の回路と名前を付けた保存は残ります。')
    }catch{err()}
   }
   if(id('restoreLab'))id('restoreLab').onclick=()=>{try{open(JSON.parse(restore))}catch{err()}}
   if(id('rescueLab'))id('rescueLab').onclick=()=>saveFile('recovery.json',read(mainKey+':recovery'),'application/json')
   id('pngLab').onclick=async()=>{
    closeModal()
    if(UI.view==='3d')setView('bb')
    await LabExport.png(UI.view)
   }
   id('jsonLab').onclick=()=>saveFile(DOC.name+'.json',JSON.stringify(DOC,null,2),'application/json')
   id('pyLab').onclick=()=>saveFile(DOC.name+'.py',id('code').value,'text/plain;charset=utf-8')
   id('readLab').onclick=()=>id('loadLab').click()
   id('loadLab').onchange=async e=>{
    const f=e.target.files[0];if(!f)return
    try{if(f.size>4*1024*1024)throw Error();const d=JSON.parse(await f.text());if(b.contains(e.target))open(d)}catch{err()}
   }
   id('pasteLab').onclick=()=>modal('回路データの入出力','<p>回路データをコピーするか、データを貼り付けて開きます。</p><textarea id="impText" aria-label="回路データ" rows="10">'+esc(snapshot())+'</textarea><div class="row"><button class="btn" id="copyDo">コピー</button><button class="btn primary" id="impGo">貼り付けた回路を開く</button></div><p id="ioError" role="alert"></p>',()=>{
    id('copyDo').onclick=async()=>{const t=id('impText');try{await navigator.clipboard.writeText(t.value);toast('コピーしました')}catch{t.select();toast('選択中のテキストをコピーしてください')}}
    id('impGo').onclick=()=>{try{open(JSON.parse(id('impText').value))}catch{err()}}
   })
  })
}
function samples(){
 const groups=[['基本',['ex4','led','t555']],['センサー',['ex5','ex61','ex62','ex63','k61']],['I²C・LCD',['ex71','ex72','ex73','k71','k72','k73']],['論理回路',['renshu1','renshu2','kadai1','kadai2','kadai3']]]
 const catalog=groups.map(([label,keys])=>'<section><h3>'+label+'</h3><div class="samples">'+keys.map(k=>'<button class="sample" data-s="'+k+'"><b>'+esc(SAMPLES[k].name)+'</b><span>'+esc(SAMPLES[k].desc)+'</span></button>').join('')+'</div></section>').join('')
 modal('サンプル回路','<div id="modelsLab"><input type="search" id="findLab" placeholder="名前・キーワードで検索" aria-label="サンプルを検索"><p class="muted">直前の回路は「ファイル」から復元できます。</p>'+catalog+'<p hidden id="noModel">該当するサンプルがありません。</p></div>',b=>{
  id('findLab').oninput=e=>{
   const q=normalize(e.target.value)
   for(const el of b.querySelectorAll('.sample'))el.hidden=!normalize(el.textContent+' '+el.dataset.s).includes(q)
   for(const el of b.querySelectorAll('section'))el.hidden=!el.querySelector('.sample:not([hidden])')
   id('noModel').hidden=!!b.querySelector('.sample:not([hidden])')
  }
  b.onclick=e=>{
   const key=e.target.closest('[data-s]')?.dataset.s
   if(!key)return
   closeModal();closeSheets()
   if(UI.view==='3d')setView('bb')
   loadDoc(SAMPLES[key].make(),SAMPLES[key].name)
   setTab('prop')
  }
 })
}
// Load the Python runtime separately so that editing never waits on a CDN.
function script(url){
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=url
  const fail=()=>{clearTimeout(timeout);s.remove();reject(Error('unavailable'))}
  const timeout=setTimeout(fail,14000)
  s.onload=()=>{clearTimeout(timeout);resolve()};s.onerror=fail
  document.head.appendChild(s)
 })
}
async function python(){
 if(pythonState==='loading'||pythonState==='ready')return
 pythonState='loading'
 id('pyStatus').textContent='Pythonを準備中…'
 const urls=['https://cdn.jsdelivr.net/npm/skulpt@1.2.0/dist/','https://unpkg.com/skulpt@1.2.0/dist/']
 for(const prefix of urls){
  try{
   if(!window.Sk)await script(prefix+'skulpt.min.js')
   if(!window.Sk?.builtinFiles)await script(prefix+'skulpt-stdlib.js')
   if(!window.Sk?.builtinFiles)continue
   pythonState='ready';id('pyStatus').hidden=true;id('runBtn').disabled=false;running(PyEngine.isRunning());return
  }catch{}
 }
 pythonState='failed'
 id('pyStatus').innerHTML='Pythonを準備できませんでした。<button class="btn" id="retryPython">再読み込み</button>'
 id('retryPython').onclick=python
 running(false)
}
function running(r){
 const el=id('mainRun')
 el.classList.toggle('stopLab',r)
 const stateLabel=r?'停止':pythonState==='failed'?'再読込':pythonState==='ready'?'Python 実行':'準備中'
 el.innerHTML=(r?'<span class="stopIcon"></span>':icon('play'))+'<span>'+stateLabel+'</span>'
 el.disabled=pythonState==='loading'
 el.title=r?'Pythonを停止':'Pythonのコードを実行'
}
function play(){
 if(PyEngine.isRunning()){stopCode();return}
 if(pythonState!=='ready'){python();running(false);return}
 if(!DOC.code?.trim()||!DOC.code.split('\n').some(l=>l.trim()&&!l.trim().startsWith('#'))){setTab('py');if(mobile())document.body.classList.add('m-side');toast('Pythonコードを入力してください');return}
 runCode()
}
function onPress(on){
 if(!DOC)return
 const p=DOC.parts.find(p=>p.type==='tact')
 if(!p)return
 if(on)UI.pressed[p.id]=true
 else delete UI.pressed[p.id]
 SIM.dirty=true;rafRender();tick()
}
function demo(e){
 if(!PyEngine.isRunning()&&DOC.parts.some(p=>p.type==='rpi')){
  if(pythonState==='failed'){python();toast('Pythonを再読み込みします');return}
  if(pythonState!=='ready'){toast('Pythonを準備中です。しばらくお待ちください');return}
  if(!DOC.code?.trim()){play();return}
  runCode()
 }
 onPress(!UI.pressed[DOC.parts.find(p=>p.type==='tact')?.id])
}
function inspect(part,wire){
 title()
 const area=id('boardLab')
 area.hidden=!!(part||wire)
 id('paneProp').classList.toggle('overviewLab',!part&&!wire)
 if(part||wire){
  area.replaceChildren()
  const ret=document.createElement('button')
  ret.className='returnLab';ret.innerHTML=icon('back')+' 回路の概要'
  ret.onclick=()=>{UI.sel=null;render();refreshInspector()}
  id('inspector').prepend(ret);return
 }
 const led=DOC.parts.find(p=>p.type==='led'),pi=DOC.parts.find(p=>p.type==='rpi'),hasButton=DOC.parts.some(p=>p.type==='tact')
 area.innerHTML='<div class="overviewTitle"><span>回路の概要</span><button id="editDoc" title="名前を変更">名前を変更</button></div>'+
 '<h2>'+esc(DOC.name)+'</h2><div class="totals"><span>部品 <b>'+DOC.parts.length+'</b></span><span>配線 <b>'+DOC.wires.length+'</b></span></div>'+
 '<section class="instrument"><div class="readingHead"><b>測定値</b><span id="ledState"></span></div>'+
 '<div id="ledInfo"><span class="unitlab">'+(led?esc(led.label)+' の電流':'部品どうしをつなぐ接点')+'</span><strong id="mainValue">—</strong><span id="meterDigits" aria-hidden="true" hidden></span></div>'+
 '<div id="pinList"></div><button id="scopeLink">波形を表示 '+icon('arrow')+'</button></section>'+
 '<div class="tryLab">'+(hasButton?'<button id="simulateLab"></button>':'')+'<p id="demoNote"></p></div>'+
 '<div class="panelCommands"><button id="netLab">'+icon('check')+' 接続一覧</button><button id="openPractice">'+icon('study')+' 実習書の目次</button></div>'+
 '<button id="firstLesson"><span>電子回路実習</span><span>第1章　スイッチと電流　→</span>'+LabCourse.figure(0)+'</button>'
 id('editDoc').onclick=rename
 id('scopeLink').onclick=scope
 id('pinList').onclick=e=>{
  const btn=e.target.closest('[data-track]')
  if(!btn)return
  closeSheets()
  LabLens.jump(btn.dataset.track,true)
 }
 if(hasButton)id('simulateLab').onclick=demo
 id('firstLesson').onclick=()=>{closeSheets();LabScope.close();clearWire(true);LabLessons.open(0)}
 id('openPractice').onclick=lessons
 id('netLab').onclick=()=>{closeSheets();LabCheck.open('nets')}
 const opts=document.querySelector('#inspector .opts')
 if(opts){
  const details=document.createElement('details')
  details.innerHTML='<summary>シミュレーション設定</summary>'
  opts.before(details);details.append(opts)
 }
 const help=document.querySelector('#inspector .help')
 if(help)help.remove()
}
const content=(el,v)=>{if(el&&el.textContent!==v)el.textContent=v}
const voltage=val=>Number.isFinite(val)&&SIM.on?(Math.abs(val)<.005?0:val).toFixed(2)+' V':'—'
// Render the same value as the text readout, without downloading a display font.
const numeral=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg']
const segments={
 a:'M2 1h18l-3 3H5Z', b:'M21 2v16l-2 2-2-2V6Z', c:'M21 39V23l-2-2-2 2v12Z',
 d:'M2 40h18l-3-3H5Z', e:'M1 39V23l2-2 2 2v12Z', f:'M1 2v16l2 2 2-2V6Z',
 g:'M4 20.5 6 19h10l2 1.5-2 1.5H6Z'
}
function readMeter(value,isCurrent){
 const el=id('mainValue'), lcd=id('meterDigits')
 if(el.textContent===value&&lcd.dataset.value===value)return
 content(el,value)
 lcd.dataset.value=value
 const digits=value.split(' ')[0]
 const usable=isCurrent&&/^\d{1,3}\.\d\d$/.test(digits)
 lcd.hidden=!usable;el.classList.toggle('meterText',usable)
 if(!usable){lcd.replaceChildren();return}
 let pos=0, marks=''
 for(const char of digits){
  if(char==='.'){marks+='<circle cx="'+(pos+1)+'" cy="38" r="2.2"/>';pos+=7;continue}
  marks+='<g transform="translate('+pos+',0)">'+Object.entries(segments).map(([s,d])=>'<path d="'+d+'" opacity="'+(numeral[+char].includes(s)?1:.065)+'"/>').join('')+'</g>'
  pos+=26
 }
 lcd.innerHTML='<svg viewBox="0 0 '+(pos+5)+' 42" xmlns="http://www.w3.org/2000/svg" fill="currentColor"><g transform="translate(4 0) skewX(-5)">'+marks+'</g></svg><span>mA</span>'
}
function tick(){
 if(!DOC||!id('pocketMeter'))return
 window.LabLens?.readout()
 const pi=DOC.parts.find(p=>p.type==='rpi'),led=DOC.parts.find(p=>p.type==='led'),button=DOC.parts.find(p=>p.type==='tact')
 const pressed=!!(button&&UI.pressed[button.id]),run=PyEngine.isRunning()
 const current=led?(SIM.I?.[led.id+'|D']||0)*1000:0
 const lit=!!(SIM.on&&led&&current>.3)
 const call=pressed?'スイッチを離す':pi&&!run?'実行してスイッチを押す':'スイッチを押す'
 const state=!SIM.on?'停止中':led?(lit?'点灯':'消灯'):'動作中'
 const meter=id('pocketMeter')
 if(mobile()&&led&&SIM.on&&!tap){
  if(!meter.firstChild)meter.innerHTML='LED 電流 <b></b>'
  content(meter.lastChild,Math.max(0,current).toFixed(2)+' mA')
 }else if(meter.firstChild)meter.replaceChildren()
 const label=run?'Python 実行中':SIM.on?'シミュレーション中':'シミュレーション停止'
 content(id('simState'),label)
 id('simState').parentNode.classList.toggle('mutedLab',!SIM.on)
 const selectedView=UI.view==='3d'?'3D':UI.view==='bb'?'実体図':'回路図'
 id('labCanvasTop').hidden=UI.view==='3d'||!!UI.guide||UI.sig||UI.xray||tap
 content(id('viewLab'),selectedView+'　'+label)
 content(id('scaleLab'),UI.view==='3d'?'3D':Math.round(UI.cam[UI.view].s*100)+'%')
 content(id('hintLab'),UI.view==='3d'?'ドラッグで回転　·　ホイールでズーム':tap?'配線の始点と終点を順に選択':LabLens.probing()?'接続を追跡中　·　配置や配線は「編集」から':'端子をドラッグして配線　·　X で透視')
 for(const [name,on] of [['xrBtn',UI.xray],['sigBtn',UI.sig],['guideBtn',UI.guide],['wireLab',tap]]){
  const el=id(name);if(el.getAttribute('aria-pressed')!==String(!!on))el.setAttribute('aria-pressed',!!on)
 }
 const quick=id('labQuick')
 const scopeOpen=!!id('labScope')&&!id('labScope').hidden
 const enableQuick=!!button&&!UI.guide&&!UI.sig&&!tap&&(mobile()||(!scopeOpen&&UI.view==='bb'))&&!(UI.view==='sch'&&LabLens.ref())&&!document.querySelector('#hlLesson:not([hidden]),#warnings .warn,#envwin:not([hidden])')
 quick.classList.toggle('monitorSwitch',scopeOpen)
 quick.hidden=!enableQuick
 if(enableQuick){
  if(!id('quickBtn')){
   quick.innerHTML='<button id="quickBtn"><b id="switchTag"></b><span id="switchAct"></span></button><span id="quickStatus"></span>'
   id('quickBtn').onclick=demo
  }
  id('quickBtn').setAttribute('aria-pressed',pressed)
  content(id('switchTag'),button.label)
  content(id('switchAct'),call)
  content(id('quickStatus'),led?'LED '+state:'')
  quick.classList.toggle('lit',lit)
 }
 if(!id('mainValue')||id('boardLab').hidden)return
 readMeter(!SIM.on?'—':led?Math.max(0,current).toFixed(2)+' mA':String(Object.values(NET.nets).filter(a=>a.filter(ref=>!NET.info[ref]?.board&&NET.info[ref]?.part).length>1).length),!!led)
 content(id('ledState'),led?'LED '+state:state)
 id('ledState').classList.toggle('lit',lit)
 let pins=[]
 if(pi){
  const active=Object.keys(BCM_TO_PHYS).filter(n=>{
    const wires=NET.nets[netOf(pi.id+':'+BCM_TO_PHYS[n])]||[]
    return wires.some(r=>NET.info[r]?.part?.id!==pi.id)
  }).slice(0,5)
  pins=active.map(n=>['GPIO '+n,HW.gpio[n]?.mode?.toUpperCase()||'',pi.id+':'+BCM_TO_PHYS[n]])
 }else if(led)pins=[['アノード','A',led.id+':a'],['カソード','K',led.id+':k']]
 const list=id('pinList'), labels=pins.map(p=>p[2]).join(',')
 if(labels!==list._rows){
  list._rows=labels
  list.innerHTML=pins.map(([pin,kind,r])=>'<button title="接続を追う" data-track="'+esc(r)+'"><span>'+esc(pin)+'</span><i></i><b></b>'+icon('arrow')+'</button>').join('')
 }
 pins.forEach(([,kind,r],i)=>{
  const row=list.children[i], v=netVolt(r)
  content(row.querySelector('i'),kind)
  content(row.querySelector('b'),voltage(v))
  row.classList.toggle('highPin',SIM.on&&v>2.5)
  row.classList.toggle('trackedPin',!!LabLens.ref()&&netOf(LabLens.ref())===netOf(r))
 })
 if(id('simulateLab')){
  // Keep the control in the inspector when the scope or view hides the canvas switch.
  id('simulateLab').hidden=enableQuick&&!mobile()&&innerHeight>570
  id('simulateLab').setAttribute('aria-pressed',pressed)
  content(id('simulateLab'),call)
 }
 content(id('demoNote'),pi&&pins.length?'GPIOを選ぶと、接続先を表示します。':led?'端子の行を選ぶと、接続先を確認できます。':button?'スイッチをもう一度押すと元に戻ります。':'')
}
function stopDemo(){
 if(DOC)for(const p of DOC.parts)if(p.type==='tact')delete UI.pressed[p.id]
 SIM.dirty=true
}
function closeSheets(){document.body.classList.remove('m-lib','m-side')}
function scope(){
 closeSheets();clearWire(true)
 if(id('labScope')&&!id('labScope').hidden){LabScope.close();return}
 if(id('hlLesson')&&!id('hlLesson').hidden){toast('実習を終了してから波形を表示してください');return}
 LabScope.open();tick()
}
function lessons(){closeSheets();LabScope.close();clearWire(true);LabLessons.open()}
function rename(){
 modal('回路の名前','<div class="row"><input aria-label="回路の名前" maxlength="40" id="renameInput" value="'+esc(DOC.name)+'"><button class="btn primary" id="renameOK">変更</button></div>',()=>{
  id('renameOK').onclick=()=>{const v=id('renameInput').value.trim();if(!v)return;begin();DOC.name=v;commit();closeModal()}
  id('renameInput').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)id('renameOK').click()}
 })
}
function normalize(q){return String(q).normalize('NFKC').toLowerCase().replace(/\s/g,'')}
function filter(){
 const q=normalize(id('libSearch').value)
 let n=0
 for(const it of all('.libitem')){
  const type=it.dataset.type,t=TYPES[type]
  const match=normalize([type,t.cat,t.desc,t.name,t.prefix,type==='rpi'?'ラズパイ':type==='led'?'発光ダイオード':type==='resistor'?'ていこう':''].join(' ')).includes(q)
  const show=match&&(!filters||filters===t.cat)&&(!starred||favorites.includes(type))
  it.hidden=it.parentElement.hidden=!show
  const star=it.nextElementSibling,marked=favorites.includes(type)
  star.textContent=marked?'★':'☆';star.setAttribute('aria-pressed',marked)
  n+=+show
 }
 all('.libcat').forEach(c=>c.hidden=!c.querySelector('.libitem:not([hidden])'))
 content(id('countLab'),n)
 id('noneLab').hidden=!!n
 content(id('noneLab'),starred?'☆で部品を登録できます':'一致する部品がありません')
 id('libList').scrollTop=0
}
function library(){
 try{const a=JSON.parse(read('haisen-lab:stars','[]'));if(Array.isArray(a))favorites=a}catch{}
 const list=id('libList')
 for(const item of all('.libitem')){
  const wrap=document.createElement('div');wrap.className='tileLab'
  item.before(wrap);wrap.append(item)
  const star=document.createElement('button'),k=item.dataset.type
  star.setAttribute('aria-label',TYPES[k].name+'をお気に入りに登録・解除');star.className='favTile'
  star.onclick=()=>{
   const y=list.scrollTop
   if(favorites.includes(k))favorites=favorites.filter(n=>n!==k)
   else favorites.push(k)
   store('haisen-lab:stars',JSON.stringify(favorites));filter();list.scrollTop=y
  }
  wrap.append(star)
  item.onclick=e=>{if(e.detail===0||e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents){if(addPart(k))closeSheets()}}
 }
 list.insertAdjacentHTML('beforeend','<p id="noneLab" hidden></p>')
 id('catLab').innerHTML='<select aria-label="部品の種類"><option value="">すべての種類</option>'+CATS.map(t=>'<option>'+esc(t)+'</option>').join('')+'</select>'
 id('catLab').firstChild.onchange=e=>{filters=e.target.value;filter()}
 id('favLab').onclick=e=>{starred=!starred;e.currentTarget.setAttribute('aria-pressed',starred);e.currentTarget.textContent=starred?'★':'☆';filter()}
 filter()
}
function clearWire(exit=false){
 pending=null
 id('wireMarker')?.remove()
 if(exit)tap=false
 id('wireLab').setAttribute('aria-pressed',tap)
 id('wireNote').hidden=!tap
 id('wireNote').textContent='始点を選択　×'
}
function tapWire(){
 if(UI.view==='3d')setView('bb')
 tap=!tap;clearWire()
 if(tap)LabLens.edit()
 LabLens.view();tick()
}
function wireMarker(){
 if(!pending||!tap||id('wireMarker'))return
 id('world').insertAdjacentHTML('beforeend','<g id="wireMarker" pointer-events="none"><circle fill="#07d7b733" stroke="#073e40" stroke-width="3.1" cx="'+pending.x+'" cy="'+pending.y+'" r="6"/><circle fill="none" stroke="#55ffde" stroke-width="1.8" cx="'+pending.x+'" cy="'+pending.y+'" r="6"/></g>')
}
function pick(e){
 if(!tap||UI.view==='3d'||e.altKey||e.button!==0)return false
 const hit=connAt(toWorld(e),UI.view)
 if(!hit){toast('穴か端子の中心をタップしてください。ピンチで拡大できます。');return true}
 e.preventDefault()
 if(pending){
  const a=pending;clearWire()
  if(a.x===hit.x&&a.y===hit.y)return true
  const eq=(pt,q)=>pt[0]===q.x&&pt[1]===q.y
  if(DOC.wires.some(w=>w.view===UI.view&&((eq(w.pts[0],a)&&eq(w.pts.at(-1),hit))||(eq(w.pts[0],hit)&&eq(w.pts.at(-1),a))))){
   toast('すでに同じ端子間に配線があります');return true
  }
  begin()
  const wire={id:nid('w'),view:UI.view,pts:[[a.x,a.y],[hit.x,hit.y]],color:autoColor(a)}
  DOC.wires.push(wire);UI.sel=wire.id;commit();toast('配線しました')
 }else{
  pending=hit
  id('wireNote').textContent=connName(hit.c)+' → 終点を選択　×'
  wireMarker()
 }
 return true
}
function theme(){
 const dark=document.documentElement.dataset.theme!=='dark'
 document.documentElement.dataset.theme=dark?'dark':'light'
 store('haisen-lab:theme',document.documentElement.dataset.theme)
}
function help(){
 modal('配線ラボの使い方','<div class="howLab"><h3>最初の30秒</h3><p>「実習書」から各章を開けます。予想と手順を読み、回路を操作した後に「記録と考察」で測定値を確認できます。終了すると、編集中の回路に戻ります。</p><button class="btn primary" id="startLab">最初の実習へ</button><h3>回路を作る</h3><p>部品をタップして追加し、ドラッグで配置します。端子から端子までドラッグするか、「タップ配線」で始点と終点を順に選択します。背景をドラッグして移動、ピンチやホイールで拡大できます。</p><h3>配置した部品を探す</h3><p>「回路内検索」にGPIO25、R1、a14などを入力すると、該当する端子や穴へ移動できます。測定値の電圧を選ぶと、その接続を強調します。</p><h3>透視して接続を追う</h3><p>「透視」で部品の下の穴や基板内部のつながりが見えます。配線や端子を選ぶと同じ接続が黄色で表示されます。上の端子名を押すと接続全体を拡大できます。線が重なるときは「配線を薄く」、部品を動かすときは「編集」を選びます。</p><h3>動かして調べる</h3><p>回路の計算は自動です。Pythonが必要な例題は「Python 実行」で開始します。スイッチは盤上で長押し、または画面のボタンで切り替えます。「診断」では配線の状態を、「波形」では2点の電圧を比較できます。</p><p><kbd>1</kbd> 実体図　<kbd>2</kbd> 回路図　<kbd>3</kbd> 3D　<kbd>R</kbd> 回転　<kbd>F</kbd> 回路内を検索　<kbd>X</kbd> 透視　<kbd>W</kbd> タップ配線　<kbd>Ctrl Z</kbd> 元に戻す　<kbd>Ctrl S</kbd> 保存</p><h3>シミュレーションの範囲</h3><p>数値は学習用の簡略モデルによる計算値です。Pythonはブラウザ内で動き、実機への接続は行いません。対応する機能はgpiozeroなどの一部です。外部から入手したコードは実行前に確認してください。</p><a href="../index.html#works/haisen-lab">制作ノート ↗</a></div>',()=>{
  id('startLab').onclick=()=>{closeModal();closeSheets();LabScope.close();LabLessons.open(0)}
 })
}
function more(){
 closeSheets()
 const buttons=['lessonBtn','piBtn','sampleBtn','fileBtn','locatorBtn','checkBtn','scopeBtn','wireLab','undoBtn','redoBtn','rotBtn','delBtn','xrBtn','sigBtn','guideBtn','themeLab','helpLab']
 modal('操作一覧','<div class="moreGrid">'+buttons.map(k=>{
   const b=id(k)
   return '<button data-more="'+k+'" class="btn" '+(b.disabled?'disabled':'')+'>'+b.querySelector('svg').outerHTML+esc(({sampleBtn:'サンプル',fileBtn:'ファイル',xrBtn:'透視',themeLab:'配色を変更',guideBtn:'配線手順',sigBtn:'信号表示'})[k]||b.getAttribute('aria-label')||b.title)+'</button>'
 }).join('')+'</div>',b=>{
  b.onclick=e=>{const cmd=e.target.closest('[data-more]');if(cmd){closeModal();id(cmd.dataset.more).click()}}
 })
}
function start(){
 const meter=document.createElement('span')
 meter.id='pocketMeter';id('labCanvasTop').append(meter)
 library();title();tick()
 const events={piBtn:()=>{closeSheets();clearWire(true);PiAtlas.open()},labInfo:help,helpLab:help,themeLab:theme,moreLab:more,wireLab:tapWire,wireNote:()=>clearWire(true),scopeBtn:scope,checkBtn:()=>{closeSheets();clearWire(true);LabCheck.open()},lessonBtn:lessons,renameLab:rename,docMobile:rename,mainRun:play,sheetShade:closeSheets,scaleLab:()=>fitView(),
 expandLab:()=>{const focus=document.body.classList.toggle('focusLab');id('expandLab').setAttribute('aria-pressed',focus);id('expandLab').title=focus?'パネルを戻す':'作業面を広げる';fitView()}}
 for(const [key,fn] of Object.entries(events))id(key).onclick=fn
 const shade=()=>{
  const active=mobile()&&document.body.matches('.m-side,.m-lib')
  id('sheetShade').hidden=!active
  document.querySelector('.lib').inert=mobile()&&!document.body.classList.contains('m-lib')
  document.querySelector('.side').inert=mobile()&&!document.body.classList.contains('m-side')
 }
 new MutationObserver(shade).observe(document.body,{attributes:true,attributeFilter:['class']});shade()
 document.querySelector('[data-m=extra]').onclick=more
 document.querySelector('.mobnav [data-m=lib]').title='部品'
 const act=e=>{
  if(e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]:not(#labBook),#labBook:modal')||GS)return
  if(!id('modal').hidden){
   if(e.key==='Escape'){e.preventDefault();closeModal()}
   if(e.key==='Tab'){
    const nodes=all('#modal button,#modal input,#modal textarea,#modal a,#modal select').filter(n=>n.offsetWidth&&!n.disabled)
    const last=nodes.at(-1),first=nodes[0]
    if(e.shiftKey&&e.target===first||!e.shiftKey&&e.target===last){e.preventDefault();(e.shiftKey?last:first)?.focus()}
   }
   return
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();closeSheets();files();return}
  if(e.target.closest('input,textarea,select,[role=dialog]'))return
  if(e.key==='Escape'){
   if(tap)clearWire(true)
   else if(document.body.matches('.m-side,.m-lib'))closeSheets()
   else if(id('labScope')&&!id('labScope').hidden)LabScope.close()
   else if(document.body.classList.contains('focusLab'))id('expandLab').click()
   else return
   e.preventDefault();return
  }
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.toLowerCase()==='w'){e.preventDefault();tapWire()}
 }
 window.addEventListener('keydown',act,true)
 window.addEventListener('pagehide',()=>{if(!GS&&DOC)saveNow()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!GS)saveNow()})
 let debounce
 window.addEventListener('resize',()=>{
  shade();clearTimeout(debounce)
  debounce=setTimeout(()=>{if(!GS&&UI.view!=='3d'&&!document.activeElement.matches('input,textarea'))fitView()},120)
 })
 id('stopBtn').addEventListener('click',stopDemo)
 id('mainRun').addEventListener('click',()=>{if(PyEngine.isRunning())stopDemo()},true)
 id('paneProp').addEventListener('change',()=>setTimeout(tick,10))
 const params=new URLSearchParams(location.search)
 const lesson=params.get('lesson')
 // Share an inspection view without replacing the visitor's saved circuit.
 if(!lesson&&params.get('inspect')==='1'&&!UI.xray){
  UI.xray=true
  LabLens.view();render()
 }
 if(/^[1-7]$/.test(lesson||''))setTimeout(()=>LabLessons.open(Number(lesson)-1),160)
 else if(params.get('course')==='1')setTimeout(lessons,140)
 else if(params.get('board')==='rpi4'||location.hash==='#rpi4')setTimeout(()=>PiAtlas.open(),100)
}
return {start,filter,saved,validate,recover,beforeLoad,afterLoad,python,running,inspect,files,samples,tick,pick,clearWire,wireMarker,archive,isTap:()=>tap}
})()
