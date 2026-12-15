/* The atlas is a view, never a new document. It can only select existing nets. */
window.PiAtlas=(()=>{
'use strict'
const parts=[
 ['40ピンヘッダー',[-10,9.7,-24.5],'配線をつなぐ端子。基板の外側が偶数、内側が奇数です。GPIO番号は、端子の位置を表す物理番号とは別に決まっています。'],
 ['プロセッサー',[-15.6,3,-4.3],'銀色のカバーの下にある BCM2711 がプログラムの命令を処理します。LEDの点灯を指示するPythonも、実機ではここで動きます。'],
 ['メモリ',[1,2.1,-4.5],'実行中のプログラムやデータを一時的に置く LPDDR4 です。電源を切っても残したいファイルは、microSDなどに保存します。'],
 ['有線LAN',[34,14.6,-17.25],'ネットワークケーブルを挿す RJ45 端子。ここでは端子の形と、隣のUSB端子との違いを見てください。'],
 ['USB 3.0',[36,16.75,-.1],'青い差し込み口が2段あります。外付けストレージなど、転送速度が必要な機器を接続します。'],
 ['USB 2.0',[36,16.75,17.9],'黒い差し込み口が2段あります。マウスやキーボードをつなぐときに使います。'],
 ['電源 USB-C',[-31.3,4.25,26.3],'基板に電力を供給する端子です。隣の2個の映像端子との形の違いを確認しましょう。'],
 ['映像出力',[-16.5,4.25,26.3],'2個の micro-HDMI 端子から映像を出力します。電源入力に近い方が HDMI0 です。'],
 ['microSD スロット',[-37,-2.85,0],'基板の裏側にあります。OSやプログラムを書き込んだmicroSDカードを装着する場所です。'],
 ['無線モジュール',[-30,3.15,-9],'金属の覆いの内側に、Wi-FiとBluetoothによる無線通信のための回路があります。'],
 ['音声・映像出力',[11.5,7,24.5],'3.5 mm の丸いジャックです。アナログ音声やコンポジット映像の出力に使います。'],
 ['USB制御用IC',[17,2.2,7],'USB機器との通信を管理する VL805 です。USB端子とプロセッサーの間にあります。'],
 ['LAN用IC',[16,2.2,-8],'BCM54213 が基板上のデジタル信号とケーブルを伝わる信号の間を取り持ちます。'],
 ['電源回路',[-30,2.4,10],'基板の上では部品によって必要な電圧が異なります。電源入力の近くに電圧を調整する回路が集まっています。'],
 ['ディスプレイ端子',[-39.8,6.4,0],'薄いフラットケーブルで表示器をつなぐ DSI 端子。基板の左端にあります。'],
 ['カメラ端子',[3.3,6.4,17.6],'カメラ用の CSI 端子です。外見の似た DSI 端子との位置の違いに注目しましょう。']
].map(([name,pos,text])=>({name,pos,text}))
const header=n=>[-10+(Math.floor((n-1)/2)-9.5)*2.54,-24.5+(n%2?1.27:-1.27)]
const legend={3:'I²C · SDA',5:'I²C · SCL',8:'UART · TXD',10:'UART · RXD',13:'例題4のスイッチ入力',19:'SPI0 · MOSI',21:'SPI0 · MISO',22:'例題4のLED出力',23:'SPI0 · SCLK',24:'SPI0 · CE0',26:'SPI0 · CE1',27:'ID_SD · HAT用',28:'ID_SC · HAT用'}
const quiz=[
 [1,'Pythonの命令を処理するICを選んでください。','銀色の正方形が目印です。'],
 [6,'基板へ給電するUSB-C端子はどこですか。','基板の手前、映像端子の隣です。'],
 [8,'OSを保存したmicroSDカードを挿す場所はどこですか。','「裏面」で左端を見てください。'],
 [0,'ジャンパー線でLEDやスイッチにつなぐ端子列はどれですか。','金色の端子が2列に並んでいます。'],
 [22,'例題4でLEDを制御する GPIO25 の物理ピンを選んでください。','偶数の列、左から11番目です。'],
 [13,'例題4のスイッチにつながる GPIO27 の物理ピンを選んでください。','奇数の列、左から7番目です。']
]
const num=i=>String(i).padStart(2,'0')
const el=k=>document.getElementById(k)
const btn=(key,label,attrs='')=>'<button type="button" data-atlas="'+key+'" '+attrs+'>'+label+'</button>'
const active=on=>'aria-pressed="'+!!on+'"'
let dialog,host,scene,loading,markers,labels=true,spinning=false,view='angle',page='parts',part=-1,pin=0
let q=0,miss=false,correct=false,score=0,feedback='',hint=false,fromMenu=false
const pi=()=>DOC.parts.find(p=>p.type==='rpi')
const title='Raspberry Pi 4 <span>Model B</span>'
function mount(){
 dialog=document.createElement('dialog');dialog.id='piAtlas';dialog.setAttribute('aria-label','Raspberry Pi 4 基板図鑑')
 dialog.innerHTML='<header>'+btn('close','<i aria-hidden="true">‹</i> 配線ラボ')+'<b>基板図鑑</b>'+btn('course','実習書')+btn('close','回路へ戻る')+'</header>'+
 '<section id="piViewer"><div id="piWorld"><p id="piWait" role="status">基板を準備中…</p></div><div id="piMarks"></div>'+
 '<div id="piAngles" aria-label="視点">'+btn('angle','斜め')+btn('top','上面')+btn('back','裏面')+btn('front','正面')+
 btn('spin','回転')+btn('labels','番号')+'</div><div id="piScale">'+btn('plus','＋','aria-label="拡大"')+btn('minus','−','aria-label="縮小"')+'</div>'+
 '<div id="piCaption">ドラッグで回転　／　ホイール・ピンチで拡大</div></section>'+
 '<section id="piRead"><h1>'+title+'</h1><nav>'+btn('parts','部品の役割')+btn('pins','ピン配置')+btn('quiz','確認問題')+'</nav>'+
 '<div id="piPage"></div></section>'
 document.body.append(dialog)
 host=el('piWorld')
 el('piMarks').innerHTML=parts.map((p,k)=>btn('p'+k,'<span>'+num(k+1)+'</span>','aria-label="'+(k+1)+' '+p.name+'" hidden')).join('')+'<div id="piFlag" hidden></div>'
 markers=[...el('piMarks').querySelectorAll('button')]
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
 dialog.addEventListener('click',e=>{
  const button=e.target.closest('[data-atlas]');if(button)act(button.dataset.atlas)
 })
 dialog.addEventListener('keydown',e=>e.stopPropagation())
}
function load(src){
 return new Promise((ok,fail)=>{
  const s=document.createElement('script');s.onload=ok;s.onerror=fail;s.src=src;document.head.appendChild(s)
 })
}
async function open(n=0){
 if(!dialog)mount()
 if(dialog.open)return
 fromMenu=!!el('hlMenu')&&!el('hlMenu').open&&new URLSearchParams(location.search).has('course')
 dialog.showModal();el('piRead').setAttribute('tabindex','-1');el('piRead').focus({preventScroll:true});dialog.classList.remove('piStatic')
 page=n?'pins':'parts';part=-1;pin=n;labels=true;spinning=false;view='angle'
 render();pose()
 if(!loading)loading=Promise.all([window.THREE||load('../workshop/three.min.js'),window.PiScene||load('haisen/pi-model.js?v=1')])
 try{
  await loading
  if(!dialog.open)return
  if(!scene)scene=PiScene(THREE,host,parts,header,select,annotate)
  el('piWait').hidden=true;scene.show();pose()
 }catch(e){
  console.warn("Pi atlas unavailable",e);loading=null
  el('piWait').textContent='3Dを表示できません。部品一覧とピン配置はそのまま使えます。'
  el('piWait').hidden=false;dialog.classList.add('piStatic')
 }
}
function close(){
 scene?.hide();dialog.close()
 const url=new URL(location.href)
 if(url.searchParams.get('board')==='rpi4'||url.hash==='#rpi4'){
  url.searchParams.delete('board')
  if(url.hash==='#rpi4')url.hash=''
  try{history.replaceState(history.state,'',url)}catch{}
 }
 if(fromMenu){url.searchParams.delete('course');try{history.replaceState(history.state,'',url)}catch{}}
}
function annotate(project,back,w,h){
 const used=[]
 markers.forEach((b,k)=>{
  b.hidden=true
  if((w<570&&k>=9&&part<0)||!labels||page==='quiz'&&q>=4&&q<quiz.length||(k===8)!==back||pin||part>=0&&k!==part)return
  const [x,y]=project(...parts[k].pos)
  if(x<14||x>w-14||y<15||y>h-12)return
  let dy=-32
  for(const n of [-32,32,-58,58,-80]){
   if(y+n<17||y+n>h-17||y+n<(w<600?60:115)&&x>w-80||y+n>h-(w<600?62:107)&&Math.abs(x-w/2)<208||used.some(([u,v])=>Math.hypot(u-x,v-y-n)<(w<600?34:31)))continue
   dy=n;b.hidden=false;break
  }
  if(b.hidden)return
  used.push([x,y+dy])
  b.style.transform='translate('+Math.round(x-15)+'px,'+Math.round(y+dy-15)+'px)'
  b.style.setProperty('--lead',Math.abs(dy)+'px');b.classList.toggle('below',dy>0)
  b.setAttribute('aria-label',page==='quiz'?'部品 '+num(k+1):num(k+1)+' '+parts[k].name)
 })
 const flag=el('piFlag');flag.hidden=!pin||back
 if(!flag.hidden){
  const [x,z]=header(pin),[u,v]=project(x,9.8,z)
  flag.style.left=u+'px';flag.style.top=v+'px'
  flag.textContent=pin+'番  '+pinName(pin)
 }
}
function pose(){
 for(const b of el('piAngles').children){
  const cmd=b.dataset.atlas
  b.setAttribute('aria-pressed',String(cmd==='spin'?spinning:cmd==='labels'?labels:cmd===view&&part<0&&!pin))
 }
 scene?.spin(spinning);scene?.pose(view,page==='quiz'&&q>=4&&q<quiz.length&&!correct&&view==='top'?0:part,pin)
}
function pinName(n){return n===27?'ID_SD':n===28?'ID_SC':PI_PINS[n]}
function pinInfo(n){
 const name=pinName(n)
 return legend[n]||(name==='GND'?'電圧の基準点':name==='5V'||name==='3V3'?'電源端子':'汎用デジタル入出力')
}
function pins(test){
 let list='<div class="piPinGrid'+(test?' piBlind':'')+'">'
 for(let n=1;n<=40;n++){
  const name=pinName(n)
  const type=name==='GND'?'gnd':/V/.test(name)?'power':n===27||n===28?'reserved':'io'
  list+=btn('n'+n,'<span>'+num(n)+'</span><b>'+(test?'':name)+'</b>',active(pin===n)+' class="'+(test?'test':type)+'"')
 }
 return list+'</div>'
}
function render(){
 const container=el('piPage')
 dialog.querySelectorAll('#piRead nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.atlas===page)))
 let h=''
 if(page==='parts'){
  if(part<0){
   h='<p>基板の番号か、下の部品名を選ぶと、その位置を拡大して役割を確認できます。</p>'+
   '<div class="piList">'+parts.map((p,k)=>btn('p'+k,'<span>'+num(k+1)+'</span>'+p.name+'<i>›</i>')).join('')+'</div>'+
   '<small>配置を学ぶための模式模型です。配線パターンや細部は簡略化しています。</small>'
  }else{
   const p=parts[part]
   h=btn('parts','‹　部品一覧へ','class="piBack"')+'<small>部品　'+num(part+1)+' / '+parts.length+'</small><h2>'+p.name+'</h2><p>'+p.text+'</p>'+
   (part===0?btn('pins','40本のピン配置を見る','class="piGo"'):'')+
   '<div class="piStep">'+btn('prev','← 前の部品')+btn('next','次の部品 →')+'</div>'
  }
 }else if(page==='pins'){
  h='<div class="piDetail"><small>物理 '+pin+' 番ピン</small><h2>'+pinName(pin)+'</h2><p>'+pinInfo(pin)+'</p>'+
  (pi()?btn('trace','今の回路でこの端子を追う →','class="piGo"'):'<small>現在の回路に Raspberry Pi はありません。</small>')+'</div>'+
  '<p>上面から見て、奥が偶数、手前が奇数です。表では左列が奇数、右列が偶数です。</p>'+
  '<div class="piShort">'+[22,13,6,19].map(n=>btn('n'+n,pinName(n),active(pin===n))).join('')+'</div>'+pins(false)+
  '<p>第4章では外付けのA/D変換器からSPIで値を読み取る配線を使います。</p>'+btn('adc','第4章　分圧とA/D変換へ','class="piGo"')
 }else if(q>=quiz.length){
  h='<small>基板の確認問題</small><h2>初回正解　'+score+' / '+quiz.length+' 問</h2><p>ヒントを使わず、最初の選択で正解した問題を数えています。</p>'+
  btn('quiz','もう一度解く','class="piGo"')+btn('course','電子回路の実習書へ','class="piBack"')
 }else{
  const question=quiz[q]
  h='<small>確認問題　'+num(q+1)+' / '+quiz.length+'</small><h2>'+question[1]+'</h2>'+
  '<p role="status">'+(feedback||(q<4?'模型か番号を選びます。裏面にある部品もあります。':'端子か、下の表の番号を選びます。'))+'</p>'+
  (correct?btn('advance',q===quiz.length-1?'結果を見る':'次の問題へ →','class="piGo"'):
   (hint?'<p>ヒント　'+question[2]+'</p>':btn('hint','ヒントを見る','class="piBack"'))+btn('answer','解答を見る','class="piBack"')+
   (q>=4?pins(true):'<div class="piShort">'+parts.map((p,k)=>btn('p'+k,num(k+1),'aria-label="部品番号 '+num(k+1)+'"')).join('')+'</div>'))
 }
 const updateFocus=container.contains(document.activeElement)
 container.innerHTML=h;container.scrollTop=0
 if(updateFocus){container.tabIndex=-1;container.focus({preventScroll:true})}
}
function select(k,n=0){
 if(page==='quiz'){
  if(correct||q>=quiz.length)return
  const value=q>=4?n:k
  if(value!==quiz[q][0]){
   miss=true;feedback=q>=4&&n?'物理'+n+'番は '+pinName(n)+' です。もう一度選んでみよう。':'もう一度、位置と形を確かめてみよう。'
   render();return
  }
  if(!miss)score++
  correct=true
  if(q<4)n=0
  feedback=(hint&&miss?'解説　':'正解。')+(n?'物理'+n+'番は '+pinName(n)+'。'+pinInfo(n)+'です。':parts[k].name+'。'+parts[k].text)
 }else page=n?'pins':'parts'
 part=n?-1:k;pin=n;view=k===8?'back':'angle'
 spinning=false;labels=true;render();pose()
}
function ask(){
 miss=correct=hint=false;feedback='';labels=true;part=-1;pin=0;view=q>=4?'top':'angle';spinning=false
 render();pose()
}
function act(key){
 if(key==='close'){close();return}
 if(key==='course'||key==='adc'){
  close()
  if(el('labBook')?.matches(':modal'))LabBook.hide()
  if(key!=='adc'||!location.search.includes('lesson=4'))LabLessons.open(key==='adc'?3:undefined)
  return
 }
 if(key==='trace'){
  const r=pi();if(!r)return
  close()
  if(el('labBook')?.matches(':modal'))LabBook.hide()
  if(UI.view!=='bb')setView('bb')
  requestAnimationFrame(()=>LabLens.jump(r.id+':'+pin,true))
  return
 }
 if(key==='plus'||key==='minus'){scene?.zoom(key==='plus'?1.27:1/1.27);return}
 if(key==='spin'||key==='labels'){
  if(key==='spin'){spinning=!spinning;scene?.spin(spinning)}else{labels=!labels;scene?.update()}
  el('piAngles').querySelector('[data-atlas="'+key+'"]').setAttribute('aria-pressed',key==='spin'?spinning:labels)
  return
 }
 if(['angle','front','back','top'].includes(key)){
  view=key;spinning=false;part=-1;pin=0
  if(page!=='quiz')page='parts'
  render();pose();return
 }
 if(key==='pins'){page='pins';select(0,22);return}
 if(key==='parts'){page=key;part=-1;pin=0;view='angle';spinning=false;labels=true;render();pose();return}
 if(key==='prev'||key==='next')return select((part+(key==='prev'?-1:1)+parts.length)%parts.length)
 if(/^p\d+$/.test(key))return select(+key.slice(1))
 if(/^n\d+$/.test(key))return select(0,+key.slice(1))
 if(key==='quiz'){page='quiz';q=score=0;ask();return}
 if(key==='hint'){hint=miss=true;render();return}
 if(key==='answer'){hint=miss=true;const ans=quiz[q][0];return q<4?select(ans):select(0,ans)}
 if(key==='advance'){q++;ask()}
}
return {open}
})()
