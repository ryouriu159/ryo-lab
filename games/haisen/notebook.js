/* Workbook state is local to each experiment. Printing never sends student notes to a server. */
window.LabBook=(()=>{
'use strict'
const {chapters,figure}=LabCourse
const id=n=>document.getElementById(n)
const memory=new Map()
const storageKey=i=>'haisen-lab:notebook:2:'+chapters[i].key
const screen=matchMedia('(max-width:860px)')
const num=i=>String(i+1).padStart(2,'0')
let book,idx=-1,page=0,opened=false,lastButton,observation=''
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
function data(i){
 if(!memory.has(i)){
  const rec={rows:{},note:'',answers:{},saved:true}
  try{
    const obj=JSON.parse(localStorage.getItem(storageKey(i))||'{}')
    for(const key of chapters[i].rows){
      const row=obj.rows?.[key]
      if(Array.isArray(row)&&row.length===3&&row.every(c=>typeof c==='string'&&c.length<42))rec.rows[key]=row
    }
    for(const key of ['predict','check'])if(Number.isInteger(obj.answers?.[key])&&chapters[i][key][1][obj.answers[key]])rec.answers[key]=obj.answers[key]
    if(typeof obj.note==='string')rec.note=obj.note.slice(0,360)
  }catch{rec.saved=false}
  memory.set(i,rec)
 }
 return memory.get(i)
}
function save(i){
 const d=data(i)
 try{localStorage.setItem(storageKey(i),JSON.stringify({rows:d.rows,note:d.note,answers:d.answers}));d.saved=true}catch{d.saved=false}
 if(idx===i&&id('eduSaved'))id('eduSaved').textContent=d.saved?'このブラウザに保存済み':'保存できません。印刷して記録を残してください。'
}
function observe(key,values){
 if(idx<0||!chapters[idx].rows.includes(key))return
 const d=data(idx),row=values.map(String)
 const next=[key,...values].join('|');if(observation===next)return
 observation=next
 if(d.rows[key]?.every((v,j)=>v===row[j]))return
 d.rows[key]=row
 save(idx)
 if(id('eduRows'))id('eduRows').innerHTML=rows(idx)
}
function rows(i,empty=false){
 const d=data(i)
 return chapters[i].rows.map(k=>{
  const row=empty?null:d.rows[k]
  return '<tr>'+ (row||[k,'','']).map((v,j)=>'<td>'+esc(v||(!empty&&j?'—':''))+'</td>').join('')+'</tr>'
 }).join('')
}
const table=(i,empty=false,live=false)=>'<table><thead><tr>'+chapters[i].headers.map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody'+(live?' id="eduRows"':'')+'>'+rows(i,empty)+'</tbody></table>'
const drawing=i=>'<figure>'+figure(i)+'<figcaption>図 '+(i+1)+'　'+chapters[i].figure+'</figcaption></figure>'
const steps=i=>'<ol>'+chapters[i].steps.map(t=>'<li>'+t+'</li>').join('')+'</ol>'
function quiz(i,key){
 const [question,choices,answer,why]=chapters[i][key]
 const a=data(i).answers[key]
 return '<section class="eduQuiz" data-quiz="'+key+'"><h3>'+(key==='predict'?'予想':'確認問題')+'</h3><p>'+question+'</p><div>'+choices.map((c,j)=>'<button data-answer="'+j+'" aria-pressed="'+(a===j)+'">'+c+'</button>').join('')+'</div>'+
 '<p class="eduResult" role="status">'+(a===undefined?'':a===answer?'正解。'+why:'選択を見直してみよう。'+why)+'</p></section>'
}
function content(){
 const i=idx,c=chapters[i],d=data(i)
 if(page===0)return '<h2>'+c.title+'</h2><p class="eduLead">'+c.intro+'</p>'+drawing(i)+'<p>'+c.theory+'</p><div class="eduEq">'+c.equation+'</div><p>'+c.example+'</p>'+
 '<button class="eduProceed" data-page="1">予想と実験手順へ →</button>'+(idx===3?'<button data-book="pi" class="eduProceed">SPI 端子を基板で見る</button>':'')
 if(page===1)return '<h2>'+c.title+'</h2>'+quiz(i,'predict')+'<h3>実験手順</h3>'+steps(i)+'<p class="eduNote">画面の回路を操作すると、測定結果を自動で記録します。</p>'+
 '<button class="eduProceed" data-book="try">'+(screen.matches?'実験画面に戻る':'操作する場所を表示')+'</button>'
 return '<h2>'+c.title+'</h2><h3>測定記録</h3>'+table(i,false,true)+
 '<p class="eduNote">各条件で最後に得たシミュレーション値です。未測定は「—」で示します。</p>'+
 quiz(i,'check')+'<h3><label for="eduNote">'+c.prompt+'</label></h3><textarea id="eduNote" maxlength="360" rows="5" placeholder="結果から考えたことを書く">'+esc(d.note)+'</textarea>'+
 '<div id="eduSaved" class="eduNote">'+(d.saved?'記録と考察はこの端末のブラウザに保存します。':'保存できません。印刷して記録を残してください。')+'</div>'+
 '<div class="eduFiles"><button data-book="print">記入済みを印刷</button><button data-book="blank">空欄で印刷</button><button data-book="csv">測定表 CSV</button></div>'+
 '<button data-book="clear" class="eduClear">この章の記録を消す</button>'
}
function render(){
 if(idx<0)return
 const c=chapters[idx]
 book.innerHTML='<div class="eduSpine"><button data-book="index">目次</button><span>電子回路実習　／　第 '+(idx+1)+' 章</span><button data-book="close">'+(screen.matches?'閉じる':'部品・編集')+'</button></div>'+
 '<nav aria-label="実習書のページ">'+['解説','予想と手順','記録と考察'].map((title,k)=>'<button data-page="'+k+'" '+(k===page?'aria-current="page"':'')+'>'+title+'</button>').join('')+'</nav>'+
 '<article tabindex="0" aria-label="'+c.title+'">'+content()+'</article>'
}
function printSheet(i,empty){
 if(i<0)return
 const c=chapters[i],d=data(i)
 let p=id('eduPrint')
 if(!p){p=document.createElement('section');p.id='eduPrint';document.body.append(p)}
 const q=k=>'<p><b>'+(k==='predict'?'予想':'確認')+'</b>　'+c[k][0]+'　'+c[k][1].map((v,j)=>(!empty&&d.answers[k]===j?'● ':'○ ')+v).join('　')+'</p>'
 p.innerHTML='<header>配線ラボ　電子回路実習　／　第 '+(i+1)+' 章<span>実習日　　　年　　　月　　　日</span></header><h1>'+c.title+'</h1><p>クラス　　　　　　　　　　出席番号　　　　　　氏名　　　　　　　　　　　　　　</p><div class="eduPair">'+drawing(i)+'<div><p>'+c.theory+'</p><b>'+c.equation+'</b></div></div>'+
 q('predict')+'<h2>実験手順</h2>'+steps(i)+'<h2>測定記録　<small>回路シミュレーターの計算値</small></h2>'+table(i,empty)+q('check')+
 '<h2>考察</h2><p>'+c.prompt+'</p><div class="eduWriting">'+esc(empty?'':d.note)+'</div>'
 window.print()
}
function csv(){
 const d=data(idx),c=chapters[idx]
 const cell=x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"'
 const raw=[c.headers,...c.rows.map(k=>d.rows[k]||[k,'',''])].map(a=>a.map(cell).join(',')).join('\r\n')
 const url=URL.createObjectURL(new Blob(['\ufeff',raw],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download='配線ラボ-'+num(idx)+'-'+c.title+'.csv';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),5000)
}
function layout(){
 if(!book)return
 const rail=opened&&!screen.matches&&idx>=0
 document.body.classList.toggle('eduReading',rail)
 if(book.open)book.close()
 if(idx>=0&&opened){
  if(screen.matches)book.showModal()
  else book.show()
 }
 const b=document.querySelector('[data-hl="read"]')
 if(b)b.setAttribute('aria-expanded',String(opened))
}
function show(n=0){
 if(idx<0)return
 if(!opened)lastButton=document.activeElement
 const moved=!opened&&!screen.matches
 opened=true;page=+n;render();layout()
 if(moved)requestAnimationFrame(()=>{if(idx>=0&&!GS)fitView()})
 book.querySelector('article').focus({preventScroll:true})
}
function hide(){
 const rail=opened&&!screen.matches
 opened=false;layout()
 if(lastButton?.isConnected)lastButton.focus({preventScroll:true})
 if(rail)requestAnimationFrame(()=>{if(idx>=0&&!GS)fitView()})
}
function setup(){
 if(book)return
 book=document.createElement('dialog');book.id='labBook';book.setAttribute('aria-label','電子回路実習書')
 id('app').append(book)
 book.addEventListener('cancel',e=>{e.preventDefault();hide()})
 book.addEventListener('input',e=>{if(e.target.id==='eduNote'&&idx>=0){data(idx).note=e.target.value;save(idx)}})
 book.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||idx<0)return
  if(b.dataset.page!==undefined){
    page=+b.dataset.page;render();book.querySelector('article').focus({preventScroll:true});return
  }
  if(b.dataset.answer!==undefined){
   const el=b.closest('[data-quiz]'),key=el.dataset.quiz
   data(idx).answers[key]=+b.dataset.answer;save(idx)
   const next=document.createElement('div');next.innerHTML=quiz(idx,key)
   const node=next.firstElementChild;el.replaceWith(node)
   node.querySelector('[data-answer="'+b.dataset.answer+'"]').focus({preventScroll:true});return
  }
  switch(b.dataset.book){
   case 'pi':PiAtlas.open(19);break
   case 'close':hide();break
   case 'index':if(screen.matches)hide();LabLessons.open();break
   case 'try':if(screen.matches)hide();LabLessons.locate();break
   case 'print':case 'blank':printSheet(idx,b.dataset.book==='blank');break
   case 'csv':csv();break
   case 'clear':b.textContent='記録と考察を消去しますか？ もう一度押して確定';b.dataset.book='confirm';break
   case 'confirm':memory.delete(idx);try{localStorage.removeItem(storageKey(idx))}catch{};render();break
  }
 })
 screen.addEventListener('change',()=>{if(idx>=0){opened=!screen.matches;render();layout()}})
}
function start(i){
 id('eduPrint')?.remove()
 setup();idx=i;page=0;observation='';opened=!screen.matches;lastButton=null
 render();layout()
}
function finish(){
 idx=-1;opened=false;layout()
 if(book)book.replaceChildren()
 id('eduPrint')?.remove()
}
return {start,finish,observe,show,hide,printSheet}
})()
