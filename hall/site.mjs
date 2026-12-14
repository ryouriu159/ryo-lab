import {projects,games} from './works.mjs'
const $=id=>document.getElementById(id)
const labels=[...document.querySelectorAll('[data-en]')].map(node=>[node,node.textContent])
const localized=[...document.querySelectorAll('a')].filter(a=>/^(profile\/|workshop\/|games\/chess-ai\/)/.test(a.getAttribute('href'))).map(a=>[a,a.getAttribute('href')])
const read=(key)=>{try{return localStorage.getItem(key)}catch{return null}}
const write=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
const params=new URLSearchParams(location.search)
let lang=(params.get('lang')||read('ryolab-lang'))==='en'?'en':'ja'
const t=(ja,en)=>lang==='ja'?ja:en
const arrow='<svg aria-hidden="true"><use href="#arrow"/></svg>'
const numbered=n=>String(n).padStart(2,'0')
const title=p=>p.id==='haisen-lab'?t('配線ラボ','Wiring Lab'):p.title
const link=href=>lang==='en'&&/^(profile\/|workshop\/|games\/chess-ai\/)/.test(href)?href+(href.includes('?')?'&':'?')+'lang=en':href
const notebook=$('notebook')
const featured=new Set(['chess-ai','neon-typer','haisen-lab'])
const gallery=projects.filter(p=>!featured.has(p.id))
const order=['chess','typer','haisen','mondblitz','planet','delve','katana','ashen','chess3d']
const gamesByOrder=games.slice().sort((a,b)=>order.indexOf(a.media)-order.indexOf(b.media))
let view=0,world=null,visible=true,paused=read('ryolab-pause')==='yes'
const hero=document.querySelector('.hero'),intro=document.querySelector('.intro'),tools=document.querySelector('.roomTools')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const pauseIcon='<path d="M8 5v14M16 5v14" stroke-width="3"/>'
const playIcon='<path d="M7 4v16l12-8Z" fill="currentColor"/>'
function translate(){
  document.documentElement.lang=lang
  document.title=t('永山 諒 | ゲーム・Web開発 ポートフォリオ — RYO LAB','Ryo Nagayama | Games & Web Development — RYO LAB')
  for(const [node,ja] of labels)node.textContent=t(ja,node.dataset.en)
  for(const [node,url] of localized)node.setAttribute('href',link(url))
  $('language').textContent=t('EN','JP')
  $('language').setAttribute('aria-label',t('Switch to English','日本語に切り替え'))
  $('dismiss').setAttribute('aria-label',t('閉じる','Close'))
  $('prev').setAttribute('aria-label',t('前の視点','Previous view'))
  $('next').setAttribute('aria-label',t('次の視点','Next view'))
  $('collection').innerHTML=gallery.map(p=>'<a class="entry" href="#works/'+p.id+'"><span><b>'+title(p)+'</b><small>'+p.one[lang]+'</small></span><span class="type">'+(p.play?t('体験・解説','Demo & notes'):t('制作記録','Case study'))+'</span>'+arrow+'</a>').join('')
  document.querySelector('.other').hidden=false
  $('catalog').innerHTML=gamesByOrder.map((game,i)=>{
    const input=game.media==='typer'?t('キー / フリック','Keys / Touch'):game.media==='chess'?t('タップ / キー','Touch / Keys'):game.keys
    return '<a class="entry" href="'+link(game.href)+'"><span class="mono">'+numbered(i+1)+'</span><span><b>'+(game.media==='haisen'?t('配線ラボ','Wiring Lab'):game.title)+'</b><small>'+game.kind[lang]+'</small></span><span class="mono type">'+input+'</span>'+arrow+'</a>'
  }).join('')
  if(view)focusRoom(view)
  syncMotion()
}
$('language').hidden=false
$('language').onclick=()=>{
  lang=t('en','ja')
  write('ryolab-lang',lang)
  const url=new URL(location.href)
  url.searchParams.set('lang',lang)
  history.replaceState(history.state,'',url)
  translate()
}
// All HTML below comes from the local project catalogue. The hash only selects a record.
function showNote(p){
  const lines=p.flow[lang],points=p.points[lang]
  const start=p.id==='chess-ai'?t('AIと対局','Play AI'):t('作品を開く','Try the project')
  const actions=[
    p.play?'<a class="demo" href="'+link(p.play)+'">'+start+' ↗</a>':'',
    p.id==='chess-ai'?'<a href="'+link(p.play+'?mode=puzzle&problem=back-rank')+'">'+t('1手詰を試す','Mate in one')+'</a>':'',
    p.id==='workshop'?'<a href="'+link('workshop/journal/')+'">'+t('制作記録','Journal')+'</a>':'',
    p.src?'<a href="'+p.src+'">'+t('コードを見る','View source')+' ↗</a>':''
  ].join('')
  $('detail').innerHTML='<h2 id="noteTitle">'+title(p)+'</h2><p class="medium">'+p.stack.join(' · ')+'</p><p>'+p.about[lang]+'</p>'+
    (actions?'<div class="cardlinks">'+actions+'</div>':'')+
    (lines.length?'<h3>'+t('処理の流れ','How it works')+'</h3><dl>'+lines.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>':'')+
    (points.length?'<h3>'+t('実装の工夫','Implementation')+'</h3><ul>'+points.map(v=>'<li>'+v+'</li>').join('')+'</ul>':'')+
    (p.learn?'<h3>'+t('制作を振り返って','What I learned')+'</h3><p>'+p.learn[lang]+'</p>':'')
  if(!notebook.open)notebook.showModal()
  notebook.scrollTop=0
  syncMotion()
}
function route(){
  const project=projects.find(p=>location.hash==='#works/'+p.id)
  if(project){showNote(project);return}
  if(notebook.open)notebook.close()
  if(location.hash==='#lab')enter()
  else if(view)leave()
  syncMotion()
}
function dismiss(){
  if(history.state?.note)history.back()
  else{
    history.replaceState(null,'','#works')
    route()
    $('works').scrollIntoView({behavior:'instant'})
  }
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#works/"]')
  if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return
  e.preventDefault()
  history.pushState({note:true},'',a.getAttribute('href'))
  route()
})
$('dismiss').onclick=dismiss
notebook.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
notebook.addEventListener('click',e=>{
  const r=notebook.getBoundingClientRect()
  if(e.target===notebook&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dismiss()
})
addEventListener('hashchange',route)

let settling=false
function syncMotion(){
  const stop=paused&&!view&&!settling
  world?.pause(stop||!visible||notebook.open)
  const label=paused?t('アニメーションを再生','Play animation'):t('アニメーションを停止','Pause animation')
  $('pause').setAttribute('aria-label',label)
  $('pause').title=label
  $('pause').querySelector('svg').innerHTML=paused?playIcon:pauseIcon
}
function focusRoom(n){
  const [place,action,url]=[
    [t('天球儀','Armillary sphere'),t('Chess AI の1手詰','Chess AI · Mate in one'),'games/chess-ai/?mode=puzzle&problem=back-rank'],
    [t('書架','Library'),t('工房の制作記録','Workshop journal'),'workshop/journal/'],
    [t('窓辺の机','Writing desk'),t('タイピングを試す','Play NEON//TYPER'),'games/neon-typer/']
  ][n-1]
  view=n
  world.focus(n)
  $('tourNum').textContent=numbered(n)+' / 03'
  $('destination').href=link(url)
  $('destination').innerHTML=place+'<small>'+action+' ↗</small>'
}
function enter(){
  if(!world||view)return
  hero.scrollIntoView({behavior:'instant'})
  hero.classList.add('explore')
  intro.hidden=tools.hidden=true
  $('guide').hidden=false
  focusRoom(1)
  syncMotion()
  $('leave').focus({preventScroll:true})
}
function leave(){
  if(!view)return
  view=0
  hero.classList.remove('explore')
  intro.hidden=tools.hidden=false
  $('guide').hidden=true
  world?.focus(0)
  $('tour').focus({preventScroll:true})
  if(location.hash==='#lab')history.replaceState(null,'',location.pathname+location.search)
  // Allow the camera to settle before pausing the panorama again.
  settling=true
  setTimeout(()=>{settling=false;syncMotion()},1700)
}
$('tour').onclick=enter
$('prev').onclick=()=>focusRoom(view===1?3:view-1)
$('next').onclick=()=>focusRoom(view%3+1)
$('leave').onclick=leave
$('pause').onclick=()=>{paused=!paused;write('ryolab-pause',paused?'yes':'no');syncMotion()}
addEventListener('keydown',e=>{
  if(!view||notebook.open||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape')leave()
  if(e.key==='ArrowLeft')$('prev').click()
  if(e.key==='ArrowRight')$('next').click()
})
hero.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!world)return
  const rect=hero.getBoundingClientRect()
  world.look((e.clientX-rect.left)/rect.width*2-1,(e.clientY-rect.top)/rect.height*2-1)
})
hero.addEventListener('pointerleave',()=>world?.look(0,0))
let requested=false
async function loadHall(){
  if(requested||!visible||notebook.open)return
  requested=true
  try{
    const [{createHall}]=await Promise.all([import('./observatory.mjs'),new Promise((resolve,reject)=>{
      if(window.THREE)return resolve()
      const s=document.createElement('script')
      s.src='workshop/three.min.js'
      s.onload=resolve;s.onerror=reject
      document.head.appendChild(s)
    })])
    if(!visible||notebook.open){requested=false;return}
    world=createHall($('scene'))
    $('scene').classList.add('live')
    $('tour').hidden=false
    $('pause').hidden=reduced.matches
    syncMotion()
    if(location.hash==='#lab')enter()
  }catch{
    $('scene').classList.remove('live')
    $('tour').hidden=$('pause').hidden=true
  }
}
translate()
route()
function onVisible(){
  syncMotion()
  if(!visible||requested||notebook.open||navigator.connection?.saveData&&location.hash!=='#lab')return
  if('requestIdleCallback' in window)requestIdleCallback(loadHall,{timeout:950})
  else setTimeout(loadHall,150)
}
notebook.addEventListener('close',onVisible)
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  onVisible()
}).observe(hero)
else onVisible()
