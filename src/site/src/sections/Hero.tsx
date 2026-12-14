import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useLang } from '../content/i18n'
import { useReducedMotion } from '../hooks/useReducedMotion'
import type { OrreryApi } from '../three/orrery'
import '../styles/orbit.css'

const base = import.meta.env.BASE_URL + 'orbit/'

// Geometric wordmark. Paths keep the same kerning even without a font download.
function Signature() {
  const a = 'M0 64 38 0H62L101 64H78L71 52H29L22 64ZM38 37H62L50 16Z'
  const y = 'M0 0H25L45 24 65 0H90L55 40V64H35V40Z'
  return <svg viewBox="0 0 709 144" fill="currentColor" fillRule="evenodd" aria-hidden="true">
    <path d="M0 0H61Q81 0 81 19V26Q81 43 63 44L85 64H58L39 45H19V64H0ZM19 16V30H56Q62 30 62 24V22Q62 16 56 16Z"/>
    <path transform="translate(80)" d={y}/>
    <path transform="translate(167)" d="M18 0H65Q83 0 83 18V46Q83 64 65 64H18Q0 64 0 46V18Q0 0 18 0ZM26 16Q20 16 20 23V41Q20 48 26 48H57Q63 48 63 41V23Q63 16 57 16Z"/>
    <g transform="translate(0 80)">
      <path d="M0 64V0H22L63 40V0H82V64H60L19 23V64Z"/>
      <path transform="translate(83)" d={a}/>
      <path transform="translate(181)" d="M78 21H59Q59 16 53 16H25Q19 16 19 23V42Q19 48 25 48H58V39H37V26H78V48Q78 64 60 64H17Q0 64 0 46V18Q0 0 17 0H60Q78 0 78 17Z"/>
      <path transform="translate(260)" d={a}/>
      <path transform="translate(337)" d={y}/>
      <path transform="translate(405)" d={a}/>
      <path transform="translate(507)" d="M0 64V0H22L49 32 76 0H98V64H79V25L50 59H47L19 25V64Z"/>
      <path transform="translate(608)" d={a}/>
    </g>
  </svg>
}
function Monogram() {
  return <svg width="60" height="24" viewBox="0 0 60 24" fill="currentColor" aria-hidden="true">
    <path d="M1 22 5 8h17l1-3H6L7 1h20l2 3-2 8H15l10 10h-7L8 12l-3 10H1Zm23 0 6-21h5l14 14 4-14h5l-6 21h-5L33 8l-4 14z"/>
  </svg>
}
function Arrow({ diag=false }: {diag?:boolean}) {
  return <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true"><path d={diag?'M4 16 16 4M5 4h11v11':'M10 2v16m-7-7 7 7 7-7'}/></svg>
}

export default function Hero() {
  const {lang,setLang}=useLang()
  const ja=lang==='ja'
  const reduced=useReducedMotion()
  const root=useRef<HTMLElement>(null)
  const host=useRef<HTMLDivElement>(null)
  const api=useRef<OrreryApi|null>(null)
  const [front,setFront]=useState(true)
  const [live,setLive]=useState(false)
  const [paused,setPaused]=useState(false)
  const [changed,setChanged]=useState(false)
  const [optIn,setOptIn]=useState(false)
  const dataSaver=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData
  const enabled=optIn||(!reduced&&!dataSaver)
  const [failed,setFailed]=useState(false)
  const [moving,setMoving]=useState(false)

  useEffect(()=>{
    let dead=false
    const target=host.current
    if(!target||!enabled||failed)return
    let started=false
    const fail=()=>{
      if(dead)return
      setLive(false)
      api.current?.dispose()
      api.current=null
      setFailed(true)
    }
    async function start(){
      if(started||dead||!target)return
      started=true
      try{
        const {mountOrrery}=await import('../three/orrery')
        if(dead)return
        const instance=await mountOrrery(target,base+'plate.webp',fail)
        if(dead){instance.dispose();return}
        api.current=instance
        setLive(true)
      }catch{fail()}
    }
    const trigger=new IntersectionObserver(([e])=>{if(e.isIntersecting)void start()},{rootMargin:'120px'})
    trigger.observe(target)
    return ()=>{
      dead=true
      trigger.disconnect()
      api.current?.dispose()
      api.current=null
      setLive(false)
    }
  },[enabled,failed])

  useEffect(()=>{api.current?.setMotion(!paused)},[live,paused])
  useEffect(()=>{
    const el=root.current!
    let frame=0
    const measure=()=>{
      frame=0
      const h=Math.max(1,el.offsetHeight)
      const progress=Math.min(1,Math.max(0,-el.getBoundingClientRect().top/h))
      setFront(progress<.66)
      const t=paused||reduced?0:progress
      el.style.setProperty('--dolly',String(t))
      api.current?.setScroll(t)
    }
    const read=()=>{if(!frame)frame=requestAnimationFrame(measure)}
    measure()
    window.addEventListener('scroll',read,{passive:true})
    window.addEventListener('resize',read)
    return ()=>{
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll',read)
      window.removeEventListener('resize',read)
    }
  },[paused,reduced,live])
  function down(e:PointerEvent<HTMLDivElement>){
    if(!api.current||!e.isPrimary||e.button!==0)return
    e.currentTarget.setPointerCapture(e.pointerId)
    api.current.begin(e.clientX,e.clientY)
    setMoving(true)
  }
  function move(e:PointerEvent<HTMLDivElement>){
    if(!api.current||!e.isPrimary)return
    if(e.currentTarget.hasPointerCapture(e.pointerId)){
      api.current.move(e.clientX,e.clientY)
      setChanged(true)
    }else{
      const r=e.currentTarget.getBoundingClientRect()
      api.current.look(2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1)
    }
  }
  function stop(){
    api.current?.end()
    setMoving(false)
  }
  const dragLabel=ja?'天球儀をドラッグで回転。左右の矢印キーでも操作できます':'Drag to rotate the armillary or use the left and right arrow keys'
  return <section id="top" className={'oh'+(live?' live':'')+(paused?' paused':'')} ref={root}
    aria-label="Ryo Nagayama" data-front={front}>
    <div className="oh-image">
      <img className="oh-poster" src={base+'poster.webp'} width="1672" height="941" alt="" fetchPriority="high" />
      <div className="oh-live" aria-hidden="true" style={{backgroundImage:live?'url("'+base+'plate.webp")':undefined}}>
        <div className="oh-gl" ref={host}/>
      </div>
      <div className="oh-sun" aria-hidden="true" />
    </div>
    <div className="oh-shade" aria-hidden="true"/>
    <nav className="oh-nav" aria-label={ja?'トップナビゲーション':'Portfolio'}>
      <a href="#top" className="oh-logo"><Monogram/><b>RYO LAB</b></a>
      <span/>
      <a href="#works">Works</a>
      <a href="#about">About</a>
      <a href="https://github.com/ryouriu159" rel="noopener" target="_blank">GitHub <Arrow diag/></a>
    </nav>
    <div className="oh-intro">
      <h1 aria-label="Ryo Nagayama"><Signature/></h1>
      <p lang="ja" className="oh-name">永山 諒</p>
      <p className="oh-role">GAME &amp; WEB DEVELOPER <span>/</span> 2028 GRADUATE</p>
      <a href="#works" className="oh-link">{ja?'作品を見る':'View works'}<Arrow/></a>
    </div>
    {live&&<div className={'oh-drag'+(moving?' active':'')} role="group" tabIndex={0}
      aria-label={dragLabel}
      onKeyDown={e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
          e.preventDefault()
          api.current?.step(e.key==='ArrowLeft'?-1:1)
          setChanged(true)
        }else if(e.key==='Home'){e.preventDefault();api.current?.reset();setChanged(false)}
      }}
      onPointerDown={down} onPointerMove={move} onPointerUp={stop} onLostPointerCapture={stop} onPointerCancel={stop} />}
    <div className="oh-controls">
      {live&&<span className="oh-drag-hint" aria-hidden="true">{ja?'ドラッグで回転':'Drag to rotate'}</span>}
      {live&&changed&&<button aria-label={ja?'初期位置に戻す':'Reset view'} onClick={()=>{api.current?.reset();setChanged(false)}}>↺</button>}
      {live&&<button aria-label={paused?(ja?'再生':'Play'):(ja?'一時停止':'Pause')} onClick={()=>setPaused(!paused)}>
        <svg width="14" height="14" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true"><path d={paused?'M3 2l11 6-11 6z':'M3 2h3v12H3zm7 0h3v12h-3z'}/></svg>
      </button>}
      {!enabled&&!failed&&<button onClick={()=>setOptIn(true)}>{ja?'3Dを表示':'Enable 3D'}</button>}
      <button lang={ja?'en':'ja'} aria-label={ja?'Switch to English':'日本語に切り替え'} onClick={()=>setLang(ja?'en':'ja')}>{ja?'EN':'JP'}</button>
    </div>
    <a className="oh-scroll" href="#works" aria-label={ja?'作品へスクロール':'Scroll to works'}/>
  </section>
}
