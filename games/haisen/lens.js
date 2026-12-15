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
function focus(){
 if(!fixed||!box.length||UI.view==='3d'||GS)return
 const canvas=id('cv'), cam=UI.cam[UI.view]
 const x=box.map(p=>p[0]),y=box.map(p=>p[1])
 const left=Math.min(...x),top=Math.min(...y),right=Math.max(...x),bottom=Math.max(...y)
 const w=canvas.clientWidth,h=canvas.clientHeight
 cam.s=clamp(Math.min((w-72)/Math.max(70,right-left),(h-116)/Math.max(60,bottom-top)),.30,4)
 cam.x=(w-(left+right)*cam.s)/2;cam.y=(h-(top+bottom)*cam.s)/2
 paintCamera()
}
function display(el,text){if(el.textContent!==text)el.textContent=text}
function readout(){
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
 id('traceInk')?.remove()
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
  if(!i.board||!rings.has(key))rings.set(key,{x,y,b:i.board})
 }
 for(const w of DOC.wires){
  if(w.view!==UI.view||netOf(w.id+':0')!==root)continue
  box.push(...w.pts)
  paths.push('<path d="M'+w.pts.map(p=>p.join(' ')).join('L')+'"/>')
 }
 const marks=[...rings.values()].map(p=>'<circle class="'+(p.b?'busDot':'portDot')+'" cx="'+p.x+'" cy="'+p.y+'" r="'+(p.b?2.7:4)+'"/>').join('')
 world.insertAdjacentHTML('beforeend','<g id="traceInk" data-export-exclude="true" pointer-events="none" aria-hidden="true"><g class="traceEdge">'+paths.join('')+'</g><g class="traceLine">'+paths.join('')+'</g>'+marks+'</g>')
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
 if(UI.xray){probe=true;window.Workbench?.clearWire(true)}else clear()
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
 id('lensProbe').onclick=()=>{
  if(probing())edit()
  else {window.Workbench.clearWire(true);probe=true;view()}
 }
 id('lensPick').onclick=focus
 id('lensClose').onclick=toggle
 id('lensClear').onclick=clear
 strength();view()
 window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||GS||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
    e.target.closest('input,textarea,select,dialog,[role="dialog"]')||!id('modal').hidden||document.querySelector('dialog[open]'))return
  if(e.key.toLowerCase()==='x'){e.preventDefault();toggle()}
  else if(e.key==='Escape'&&fixed){e.preventDefault();clear()}
 },true)
}
return {init,view,toggle,highlight,pin,ref,probing,edit,clear,target,readout}
})()
