import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
import { useIsMobile, useReducedMotion } from '../hooks/useReducedMotion'
import '../styles/workshop.css'
import Embers2D from '../components/Embers2D'

gsap.registerPlugin(ScrollTrigger)
const F = import.meta.env.BASE_URL + 'forge/'

const Arrow = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" /></svg>
)
const Diag = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3 11L11 3M5 3h6v6" stroke="currentColor" strokeWidth="1.5" /></svg>
)


export default function Hero({ ready }: { ready: boolean }) {
  const { t, lang } = useLang()
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const root = useRef<HTMLElement>(null)
  const poster = useRef<HTMLImageElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const [live, setLive] = useState(false)
  const saveData = typeof navigator !== 'undefined' && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  const [paused,setPaused]=useState(false)
  const [failed,setFailed]=useState(false)
  const [narrow,setNarrow]=useState(()=>innerWidth<=900||innerWidth/innerHeight<1.68)
  useEffect(()=>{
    const update=()=>setNarrow(innerWidth<=900||innerWidth/innerHeight<1.68)
    addEventListener('resize',update)
    return ()=>removeEventListener('resize',update)
  },[])
  const use3D = !reduced && !saveData && !failed && typeof WebGL2RenderingContext!=='undefined'

  // One persistent renderer, shown in the hero or promoted to a modal tour.
  const frame = useRef<HTMLIFrameElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const enter = useRef<HTMLAnchorElement>(null)
  const progress = useRef(0)
  const [walking,setWalking] = useState(false)
  const entering = useRef(false)
  const visibleAt = useRef(0)
  const roomURL = new URL('../workshop/', new URL(F, location.href)).pathname
  const tell = (type:string, value?:unknown) => frame.current?.contentWindow?.postMessage({src:'ryo-hero',type,value},location.origin)
  const restore = () => {
    const el = dialog.current
    if (!entering.current && !el?.open) return
    entering.current=false
    tell('hold',false)
    tell('tour',false)
    if (el?.open) el.close()
    setWalking(false)
    enter.current?.focus({preventScroll:true})
  }
  const leave = () => {
    restore()
    if(history.state?.ryoTour) history.back()
  }
  const showRoom = () => {
    const el=dialog.current
    if(!el || !el.showModal || el.dataset.ready!=='true') return false
    if(el.open || entering.current) return true
    entering.current=true
    // Keep the last displayed pose, including any scroll and pointer offsets.
    tell('hold',true)
    setWalking(true)
    return true
  }
  useEffect(() => {
    if (!use3D) return
    const receive = (e:MessageEvent) => {
      if(e.origin!==location.origin || e.source!==frame.current?.contentWindow || e.data?.src!=='ryo-workshop')return
      switch(e.data.type){
        case 'ready':
          visibleAt.current = performance.now()+750
          setLive(true)
          tell('scroll',progress.current)
          if(dialog.current?.open)tell('tour',true)
          break
        case 'exit': if(entering.current || dialog.current?.open)leave();break
        case 'failed':
          if(dialog.current?.open)leave()
          setLive(false);setFailed(true);break
      }
    }
    const pop=()=>{if(history.state?.ryoTour)showRoom();else restore()}
    addEventListener('message',receive)
    addEventListener('popstate',pop)
    return ()=>{removeEventListener('message',receive);removeEventListener('popstate',pop)}
  },[use3D])
  useEffect(()=>{
    if(!use3D){entering.current=false;setLive(false);setWalking(false);return}
    if(live){
      tell('lang',lang)
      if(history.state?.ryoTour)showRoom()
    }
  },[use3D,live,lang])
  useEffect(()=>{
    if(!ready || !use3D || live)return
    const id=window.setTimeout(()=>setFailed(true),18000)
    return ()=>clearTimeout(id)
  },[ready,use3D,live])

  useEffect(()=>{
    if(!walking)return
    const html=document.documentElement, overflow=html.style.overflow
    html.style.setProperty('--lab-gutter', (innerWidth-html.clientWidth)+'px')
    html.dataset.labTour='enter'
    html.style.overflow='hidden'
    // Let the portfolio lettering clear before promoting the unchanged canvas.
    const id=window.setTimeout(()=>{
      const el=dialog.current
      if(!entering.current || !el || el.open)return
      el.showModal()
      frame.current?.focus({preventScroll:true})
      tell('tour',true)
    },Math.max(235,visibleAt.current-performance.now()))
    const cancel=(e:KeyboardEvent)=>{
      if(e.key==='Escape' && !dialog.current?.open){e.preventDefault();leave()}
    }
    addEventListener('keydown',cancel)
    return ()=>{
      clearTimeout(id)
      removeEventListener('keydown',cancel)
      html.style.removeProperty('--lab-gutter')
      delete html.dataset.labTour
      html.style.overflow=overflow
    }
  },[walking])

  useEffect(() => {
    const section=root.current
    if(!live||!section)return
    const io=new IntersectionObserver(([entry])=>tell('run',entry.isIntersecting&&!paused))
    io.observe(section)
    const aim=(e:PointerEvent)=>{
      if(e.pointerType==='mouse'&&!entering.current&&!paused&&progress.current<1)
        tell('pointer',[e.clientX/innerWidth-.5,e.clientY/innerHeight-.5])
    }
    section.addEventListener('pointermove',aim,{passive:true})
    return ()=>{io.disconnect();section.removeEventListener('pointermove',aim)}
  },[live,paused])

  // 文字の登場
  useEffect(() => {
    if (!ready || !text.current) return
    const letters = text.current.querySelectorAll('.rise-mask > span')
    const fades = text.current.querySelectorAll('.fade-in')
    if (reduced) {
      gsap.set(letters, { y: 0 }); gsap.set(fades, { opacity: 1, y: 0 })
      return
    }
    const tl = gsap.timeline({ delay: 0.04 })
    tl.to(letters, { y: 0, duration: .79, ease: 'expo.out', stagger: .04 })
      .to(fades, { opacity: 1, y: 0, duration: .69, ease: 'expo.out', stagger: .065 }, '-=0.68')
    return () => { tl.kill() }
  }, [ready, reduced])

  // スクロール：画面を固定したまま、カメラが炉へ近づき、文字が消える
  useEffect(() => {
    if (reduced || !root.current) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: true,
          onUpdate: (s) => { if(!entering.current){progress.current=s.progress; tell('scroll',s.progress)} },
        },
      })
      tl.to('.forge-tools',{autoAlpha:0,y:10,duration:.2,ease:'none'},.54)
      tl.to(text.current, { autoAlpha: 0, y: -40, ease: 'none', duration: 0.5 }, .1)
        .to(shade.current, { opacity: 0.9, ease: 'power1.in', duration: 0.35 }, 0.65)

      ScrollTrigger.sort(); ScrollTrigger.refresh()
    }, root)
    return () => ctx.revert()
  }, [reduced])

  // 静止画のときだけ、マウスで背景を少し動かす（3Dのときは3D側が動く）
  useEffect(() => {
    if (reduced || mobile || live) return
    const on = (e: PointerEvent) => {
      const x = (e.clientX / innerWidth - 0.5) * -0.5
      const y = (e.clientY / innerHeight - 0.5) * -0.5
      if (poster.current) poster.current.style.translate = `${-x * 3}vw ${-y * 3}vh`
    }
    addEventListener('pointermove', on)
    return () => {removeEventListener('pointermove', on); if(poster.current)poster.current.style.translate=''}
  }, [reduced, mobile, live])

  const title = 'RYO LAB'
  return (
    <section id="top" ref={root} className="relative w-full bg-[#070505]" aria-label="RYO LAB" style={{height:reduced?'100svh':'200svh'}}>
      <div className="lab-sticky">
      <div className="absolute inset-0">
        {/* AIで描いた刀鍛冶の工房（3Dが動くまでの下地・スマホでの背景） */}
        <img ref={poster} src={F + (mobile ? 'poster_sm.jpg' : 'poster.jpg')} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: live ? 0 : 1, transition: 'opacity 750ms ease, translate 1200ms var(--ease)', objectPosition: narrow?'87% 50%':'50% 50%' }} />
        {use3D && ready && <dialog className="lab-room" ref={dialog} aria-label={lang==='ja'?'3D工房':'3D workshop'}
          aria-hidden={!walking} data-ready={live} onCancel={e=>{e.preventDefault();leave()}}>
          <iframe title={lang==='ja'?'工房を歩く':'Explore the workshop'} ref={frame} src={roomURL+'?hero=1&v=studio8'}
            tabIndex={walking?0:-1} allow="fullscreen" />
        </dialog>}
        {!live && <Embers2D count={mobile ? 50 : 110} reduced={reduced} />}
      </div>
      <div className="lab-chrome absolute inset-0">
      {/* 暗幕：左と下を濃く（文字を読みやすく） */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(7,5,5,.32), rgba(7,5,5,.06) 45%, transparent 70%), linear-gradient(to bottom, rgba(7,5,5,.25), transparent 30%, transparent 65%, rgba(7,5,5,.92))' }} />
      {narrow&&<div className="pointer-events-none absolute inset-0" style={{background:'linear-gradient(180deg, #03081266, #0706066e 38%, transparent 61%)'}}/>}
      <div ref={shade} className="pointer-events-none absolute inset-0 bg-ink opacity-0" />

      <div ref={text} className="relative z-10 flex h-full flex-col justify-start px-6 pt-[20vh] md:px-[8vw] md:pt-[17vh]" style={{paddingTop:mobile?'max(90px,15svh)':undefined}}>
        <h1
          className="display text-bone"
          style={{ fontSize: 'clamp(4.2rem, 11vw, 10rem)', lineHeight: 0.9, filter: 'drop-shadow(0 8px 40px rgba(0,0,0,.6))' }}
          aria-label={title}
        >
          <span className="ttl-measure inline-block">
            {title.split('').map((c, i) => (
              <span key={i} className="rise-mask" aria-hidden="true"><span>{c === ' ' ? '\u00a0' : c}</span></span>
            ))}
          </span>
        </h1>
        <p className="fade-in mono mt-6 text-[12px] text-bone md:text-[13px]" style={{ opacity: 0, transform: 'translateY(16px)', letterSpacing: '0.22em' }}>
          {t.hero.role}
        </p>
        <a className="fade-in lab-name" href={new URL('../profile/',new URL(roomURL,location.href)).pathname+(lang==='en'?'?lang=en':'')} style={{ opacity: 0, transform: 'translateY(16px)' }}>
          <strong>{lang==='ja'?'永山 諒':'Ryo Nagayama'}</strong>
          <span>{lang==='ja'?'2028年春卒業予定':'Class of 2028'}</span>
          <span className="lab-bio">{lang==='ja'?'プロフィール':'Profile'} <Diag /></span>
        </a>
        <div className="fade-in mt-10 flex flex-wrap items-center gap-4" style={{ gap:mobile?7:undefined,marginTop:mobile?'1.45rem':undefined,opacity: 0, transform: 'translateY(16px)' }}>
          <a href="#works" style={mobile?{padding:'0 clamp(9px,3.2vw,15px)',fontSize:13,minHeight:46}:undefined} className="glass refract pill btn-glass" onClick={(e) => { e.preventDefault(); document.getElementById('works')?.scrollIntoView({ behavior: 'smooth' }) }}>
            {t.hero.works} <Arrow />
          </a>
          <a href="#arcade" style={mobile?{padding:'0 clamp(9px,3.2vw,15px)',fontSize:13,minHeight:46}:undefined} className="glass refract pill btn-glass diag" onClick={(e) => { e.preventDefault(); document.getElementById('arcade')?.scrollIntoView({ behavior: 'smooth' }) }}>
            {t.hero.play} <Diag />
          </a>
        </div>
      </div>
      <div className="forge-tools" style={{display:ready?'flex':'none'}}>
        {use3D&&!live ? <span className="lab-loading" role="status">{lang==='ja'?'3D工房を準備中…':'Loading the workshop…'}</span> :
        <a className="lab-enter" href={roomURL+(lang==='en'?'?lang=en':'')} ref={enter} aria-haspopup={live?'dialog':undefined}
          onClick={e=>{
            if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0||!live)return
            if(!showRoom())return
            e.preventDefault()
            if(!history.state?.ryoTour)history.pushState({...history.state,ryoTour:true},'',location.href)
          }}>
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
            <path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>
          </svg>
          {lang==='ja'?'3D工房を歩く':'Explore in 3D'}
        </a>}
        {live && <><button type="button" className="glass pill btn-glass lab-fan" aria-label={lang==='ja'?'炉に風を送る':'Fan the flames'}
          onClick={()=>{setPaused(false);tell('fan')}}>
          <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 9h10a3 3 0 1 0-3-3M4 13h15a2.5 2.5 0 1 0-2.5-2.5M2 17h10a2.5 2.5 0 1 1-2.5 2.5"/></svg>
          <span>{lang==='ja'?'炉に風を送る':'Fan the flames'}</span>
        </button>
        <button type="button" aria-label={paused?(lang==='ja'?'工房の動きを再開':'Resume animation'):(lang==='ja'?'工房の動きを停止':'Pause animation')} className="glass pill btn-glass" style={{height:44,minHeight:44,width:44,padding:0,justifyContent:'center',backgroundColor:'#100d0a77'}} onClick={()=>setPaused(v=>!v)}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={paused?'M3 2l11 6-11 6z':'M3 2h3v12H3zm7 0h3v12h-3z'}/></svg>
        </button></>}
      </div>
      </div>
      </div>
    </section>
  )
}
