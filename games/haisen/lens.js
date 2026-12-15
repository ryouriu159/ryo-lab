// Linked inspection of a single electrical net in physical, schematic and 3D views.
window.LabLens=(()=>{
'use strict'
const id=k=>document.getElementById(k)
let fixed=null, probe=true, ready=false, box=[], lastView=null
const pref=(k,f)=>{try{return localStorage.getItem('haisen-lab:'+k)??f}catch{return f}}
const remember=(k,v)=>{try{localStorage.setItem('haisen-lab:'+k,String(v))}catch{}}
const valid=r=>!!(r&&NET&&Object.hasOwn(NET.all.p,r))
const ref=()=>UI.xray&&valid(fixed)?fixed:null
const probing=()=>UI.xray&&probe&&!UI.guide&&!window.Workbench?.isTap()
function locate(){
 if(GS)return
 const candidates=[]
 for(const p of DOC.parts){
  const type=TYPES[p.type]
  const pins=partWorldPins(p,'bb')
  const value=type.isBoard?pins.length+' 穴':p.type==='resistor'?fmtVal(p.props.r,'Ω'):pins.length+' 端子'
  candidates.push({p,title:p.label,sub:type.name,detail:value})
 }
 for(const r of Object.keys(NET.info)){
  const i=NET.info[r],p=i.part
  const title=i.board?(holeName(i.x,i.y)||i.pin):i.name||i.pin
  const v=SIM.on&&!SIM.dirty?netVolt(r):null
  candidates.push({r,p,title,sub:p.label+' ・ '+(i.board?'ブレッドボード':TYPES[p.type].name+' #'+i.pin),
   detail:Number.isFinite(v)?v.toFixed(2)+' V':'端子',board:i.board})
 }
 const clean=s=>String(s).normalize('NFKC').replace(/[\s・#-]/g,'').toLowerCase()
 modal('回路内を検索','<div id="partFinder"><input type="search" id="locateQ" placeholder="部品名・端子・穴番号　例 GPIO25、R1、a14" aria-label="回路内の部品や端子" autocomplete="off">'+
 '<div class="findMeta"><span id="locateCount" role="status"></span><button id="locateFit">全体を表示</button></div><div id="locations"></div>'+
 '<p>部品を選ぶとその位置に移動します。端子を選ぶと、透視でつながりを確認できます。</p></div>',()=>{
  const field=id('locateQ'),out=id('locations')
  function fill(){
    const q=clean(field.value)
    const list=[]
    candidates.forEach((it,k)=>{
     if(!q&&it.board)return
     const name=clean(it.title),text=clean(it.sub+' '+it.detail)
     const rank=!q?(it.r?2:1):name===q?0:name.startsWith(q)?1:name.includes(q)?2:text.includes(q)?3:-1
     if(rank!==-1)list.push({it,k,rank})
    })
    list.sort((a,b)=>a.rank-b.rank)
    id('locateCount').textContent=!q?DOC.parts.length+' 部品　/　'+DOC.wires.length+' 配線':list.length+' 件'+(list.length>80?'（先頭80件）':'')
    out.innerHTML=list.slice(0,80).map(({it,k})=>'<button data-locate="'+k+'"><span class="findType">'+(it.board?'穴':it.r?'端子':'部品')+'</span><span class="findText"><b>'+esc(String(it.title))+'</b><small>'+esc(it.sub)+'</small></span><span>'+esc(it.detail)+'</span></button>').join('')||'<p>一致する部品や端子がありません。</p>'
    out.scrollTop=0
  }
  field.oninput=fill
  field.onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'){e.preventDefault();out.querySelector('button')?.click()}}
  id('locateFit').onclick=()=>{closeModal();clear();fitView()}
  out.onclick=e=>{
   const n=e.target.closest('[data-locate]');if(!n)return
   const {p,r}=candidates[+n.dataset.locate]
   closeModal()
   if(UI.guide)guideGo('close')
   if(UI.view==='3d'||UI.view==='sch'&&(!TYPES[p.type].sch||r&&NET.info[r]?.sx==null))setView('bb')
   if(r)jump(r)
   else center(p)
  }
  fill()
 })
}
function position(x,y,width,height,limit){
 const cv=id('cv'),cam=UI.cam[UI.view]
 const cx=cv.clientWidth, cy=cv.clientHeight
 cam.s=clamp(Math.min((cx-44)/Math.max(width,40),(cy-112)/Math.max(height,40)),.3,limit)
 cam.x=cx/2-x*cam.s;cam.y=cy/2-y*cam.s
 render()
}
function center(p){
 clear()
 const b=worldBox(p,UI.view)
 UI.sel=p.id;UI.hover=null
 position(b[0]+b[2]/2,b[1]+b[3]/2,b[2],b[3],4)
 refreshInspector()
}
function jump(r,whole=false){
 if(!valid(r)||GS)return
 if(!UI.xray)toggle()
 window.Workbench.clearWire(true);probe=true
 if(UI.guide)guideGo('close')
 clear();pin(r)
 if(UI.view!=='3d'){
  const i=NET.info[r],sch=UI.view==='sch'
  if(!whole&&i&&(sch?i.sx!=null:true))position(sch?i.sx:i.x,sch?i.sy:i.y,112,80,4)
  else focus()
 }
}
function focus(){
 if(!fixed||!box.length||UI.view==='3d'||GS)return
 const canvas=id('cv'), cam=UI.cam[UI.view]
 const x=box.map(p=>p[0]),y=box.map(p=>p[1])
 const left=Math.min(...x),top=Math.min(...y),right=Math.max(...x),bottom=Math.max(...y)
 const w=canvas.clientWidth,h=canvas.clientHeight
 cam.s=clamp(Math.min((w-72)/Math.max(70,right-left+45),(h-116)/Math.max(60,bottom-top+56)),.30,3)
 cam.x=(w-(left+right)*cam.s)/2;cam.y=(h-(top+bottom)*cam.s)/2
 paintCamera()
}
function display(el,text){if(el.textContent!==text)el.textContent=text}
function quickZoom(){
 const b=DOC?.parts.find(p=>TYPES[p.type].isBoard)
 const available=!!b&&UI.view==='bb'&&!UI.guide&&!UI.sig&&!id('cv').classList.contains('sc-probe')&&
  !document.querySelector('#hlLesson:not([hidden]),#labScope:not([hidden]),.chips .chip:not([hidden]):not(:empty)')
 const el=id('focusBoard')
 el.hidden=!available
 if(!available)return
 const bounds=worldBox(b,'bb'),cam=UI.cam.bb
 const close=cam.s*bounds[2]>id('cv').clientWidth*.88||cam.s*bounds[3]>id('cv').clientHeight*.81
 display(el.querySelector('span'),close?'全体を表示':'基板を拡大')
 el.onclick=()=>{
  if(GS)return
  if(close)fitView()
  else position(bounds[0]+bounds[2]/2,bounds[1]+bounds[3]/2,bounds[2]*.91,bounds[3]*.93,4)
  quickZoom()
 }
}
function readout(){
 if(ready&&window.innerWidth<=860&&(!quickZoom.last||performance.now()-quickZoom.last>220)){quickZoom.last=performance.now();quickZoom()}
 if(!ready||!UI.xray)return
 if(!valid(fixed))fixed=null
 const r=ref(), hidden=!r
 id('lensHint').hidden=!hidden
 for(const n of ['lensPick','lensVolt','lensClear'])id(n).hidden=hidden
 if(!r){
  display(id('lensHint'),UI.guide?'手順に沿って内部のつながりを確認':window.Workbench?.isTap()?'配線中 ・ 2つの端子を順に選択':UI.view==='3d'?'端子・配線をタップして接続を固定':probe?'端子・配線をタップして接続を固定':'透視しながら配置や配線を編集できます')
  return
 }
 const v=SIM.on&&!SIM.dirty?netVolt(r):null
 display(id('lensVolt'),Number.isFinite(v)?(Math.abs(v)<.005?0:v).toFixed(2)+' V':'— V')
}
function describe(refs){
 const parts=[], holes=[]
 for(const r of refs){
  const i=NET.info[r];if(!i)continue
  if(i.board){holes.push(i.name||i.pin);continue}
  const name=i.part.type==='rpi'?PI_PINS[i.pin]:shortPin(i)
  parts.push((i.part.type==='rpi'?'':i.part.label+' ')+name)
 }
 if(parts.length)return parts.join('  ·  ')
 if(holes.length)return holes[0]+(holes.length>1?' 〜 '+holes[holes.length-1]:'')
 return '配線のみ'
}
function highlight(hover){
 if(!ready)return
 const cv=id('cv'),world=id('world')
 const r=ref()||(UI.xray&&!UI.guide&&valid(hover)?hover:null)
 if(UI.view==='3d')return
 const live=id('traceInk')
 if(live&&r&&live.dataset.ref===r&&cv.classList.contains('hasProbe')===!!fixed)return
 live?.remove()
 cv.classList.toggle('hasProbe',!!(r&&fixed))
 if(!r)return
 const root=netOf(r),refs=NET.nets[root]||[], rings=new Map(), paths=[]
 box=[]
 const sch=UI.view==='sch'
 for(const k of refs){
  const i=NET.info[k]; if(!i)continue
  const x=sch?i.sx:i.x,y=sch?i.sy:i.y
  if(x==null||y==null)continue
  box.push([x,y])
  const key=x+','+y
  if(!i.board||!rings.has(key))rings.set(key,{x,y,b:i.board,no:!sch&&i.part.type==="rpi"?i.pin:null})
 }
 for(const w of DOC.wires){
  if(w.view!==UI.view||netOf(w.id+':0')!==root)continue
  box.push(...w.pts)
  paths.push('<path d="M'+w.pts.map(p=>p.join(' ')).join('L')+'"/>')
 }
 const bridges=ratsnest(UI.view).filter(t=>t.net===root).map(t=>'<path d="M'+t.x1+' '+t.y1+' L'+t.x2+' '+t.y2+'"/>').join('')
 const marks=[...rings.values()].map(p=>'<circle class="'+(p.b?'busDot':'portDot')+'" cx="'+p.x+'" cy="'+p.y+'" r="'+(p.b?2.7:4)+'"/>'+(p.no?'<text x="'+p.x+'" y="'+(p.y+1.45)+'" text-anchor="middle" style="font:bold 4px monospace;fill:#24303b">'+esc(p.no)+'</text>':'')).join('')
 world.insertAdjacentHTML('beforeend','<g id="traceInk" data-export-exclude="true" pointer-events="none" aria-hidden="true"><g class="traceEdge">'+paths.join('')+'</g><g class="traceLine">'+paths.join('')+'</g><g class="traceMissing">'+bridges+'</g>'+marks+'</g>')
 const ink=id('traceInk'), firstLabel=world.querySelector('.pitag')
 ink.dataset.ref=r
 if(firstLabel?.parentNode===world)world.insertBefore(ink,firstLabel)
 if(fixed){
  const label=describe(refs)
  display(id('lensName'),label)
  id('lensPick').title=label+(box.length?'　クリックで全体を表示':'　実体図で確認できます')
  id('lensPick').disabled=!box.length
 }
}
function clear(){
 fixed=null;box=[]
 if(!ready)return
 id('traceInk')?.remove()
 id('cv').classList.remove('hasProbe')
 readout()
}
function pin(r){
 if(!UI.xray||!valid(r)||r===fixed){clear();return}
 fixed=r
 UI.hover=null;id('tip').hidden=true
 if(UI.view==='3d'){
  const label=describe(NET.nets[netOf(r)]||[])
  display(id('lensName'),label);id('lensPick').title=label;id('lensPick').disabled=true
 }else highlight()
 readout()
}
function target(e,w){
 if(!probing()||e.target.closest('[data-act]')||id('cv').classList.contains('sc-probe'))return null
 const wid=e.target.closest('[data-wid]')?.dataset.wid
 // During inspection a drag pans the board. It never moves a component.
 return (wid?wid+':0':connAt(w,UI.view)?.c.ref)||'background'
}
function view(){
 if(!ready)return
 id('lensBar').hidden=!UI.xray
 id('xrBtn').setAttribute('aria-pressed',!!UI.xray)
 id('lensBus').setAttribute('aria-pressed',UI.xrayBuses)
 id('lensDim').setAttribute('aria-pressed',!!UI.xrayDim)
 id('cv').classList.toggle('dimWires',!!(UI.xray&&UI.xrayDim))
 id('lensEdit').setAttribute('aria-pressed',!probing()&&!UI.guide)
 id('lensEdit').disabled=!!UI.guide
 id('lensProbe').setAttribute('aria-pressed',probing())
 id('lensProbe').disabled=!!UI.guide
 id('lensBar').dataset.mode=UI.view
 id('cv').classList.toggle('probing',!!probing())
 if(lastView!==UI.view&&UI.view==='3d'){
  id('lensPick').disabled=true
  if(ref())id('lensPick').title=id('lensName').textContent
 }
 lastView=UI.view
 readout()
}
function strength(){
 const n=clamp(+id('lensLevel').value,20,95)
 UI.xrayOpacity=(100-n)/100
 id('lensPercent').value=n+'%'
 id('lensLevel').setAttribute('aria-valuetext',n+'%')
 id('cv').style.setProperty('--xr-body',UI.xrayOpacity)
}
function toggle(){
 if(GS)return
 UI.xray=!UI.xray
 if(!UI.xray)UI.xrayDim=false
 if(UI.xray){probe=!window.Workbench?.isTap()}else clear()
 remember('xray',UI.xray?'1':'')
 const h=id('cv').clientHeight
 view()
 const delta=(id('cv').clientHeight-h)/2
 for(const cam of Object.values(UI.cam))cam.y+=delta
 render()
 if(UI.view==='3d')View3D.resize()
}
function edit(){
 if(!UI.xray)return
 probe=false;clear();view()
}
function init(){
 ready=true
 const prefN=Number(pref('lensAmount','78'))
 id('lensLevel').value=Number.isFinite(prefN)?clamp(prefN,20,95):78
 UI.xrayBuses=pref('lensBuses','1')!=='0'
 id('lensLevel').oninput=strength
 id('lensLevel').onchange=()=>remember('lensAmount',id('lensLevel').value)
 id('lensBus').onclick=()=>{UI.xrayBuses=!UI.xrayBuses;remember('lensBuses',+UI.xrayBuses);render()}
 id('lensDim').onclick=()=>{UI.xrayDim=!UI.xrayDim;view()}
 id('lensEdit').onclick=()=>{window.Workbench.clearWire(true);edit(); if(UI.view==='bb')toast('端子からドラッグで配線できます')}
 id('lensProbe').onclick=()=>{
  window.Workbench.clearWire(true);probe=true;view()
 }
 id('locatorBtn').onclick=id('mobileSearch').onclick=locate
 id('lensPick').onclick=focus
 id('lensClose').onclick=toggle
 id('lensClear').onclick=clear
 strength();view()
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||GS||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
    e.target.closest('input,textarea,select,dialog,[role="dialog"]')||!id('modal').hidden||document.querySelector('dialog[open]:not(#labBook),#labBook:modal'))return
  if(e.key.toLowerCase()==='f'){e.preventDefault();locate()}
  else if(e.key.toLowerCase()==='x'){e.preventDefault();toggle()}
  else if(e.key==='Escape'&&fixed){e.preventDefault();clear()}
 },true)
}
return {init,view,toggle,locate,jump,highlight,pin,ref,probing,edit,clear,target,readout}
})()
