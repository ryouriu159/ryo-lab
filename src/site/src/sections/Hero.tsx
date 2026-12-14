import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
import { useIsMobile, useReducedMotion } from '../hooks/useReducedMotion'
import Embers2D from '../components/Embers2D'
import type { ForgeApi } from '../three/forge2'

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
  const stage = useRef<HTMLDivElement>(null)
  const canvasHost = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const shade = useRef<HTMLDivElement>(null)
  const api = useRef<ForgeApi | null>(null)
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
  // On narrow displays crop around the furnace, leaving the title in HTML.
  const use3D = !reduced && !saveData && !failed && typeof WebGL2RenderingContext!=='undefined'

  // 3Dの工房を読み込む
  useEffect(() => {
    if (!use3D || !canvasHost.current) return
    let dead = false
    let cleanup = () => {}
    ;(async () => {
      try {
        await document.fonts.load('400 120px "Bebas Neue"')
        const { mountForge } = await import('../three/forge2')
        if (dead || !canvasHost.current) return
        const a = await mountForge(canvasHost.current, { base:F, small:mobile, title:!narrow, titleFont: '"Bebas Neue", Impact, sans-serif' })
        if (dead) { a.dispose(); return }
        api.current = a; (window as unknown as { __forgeApi?: ForgeApi }).__forgeApi = a
        // タイトルの「RYO」と「LAB」の間の空白が、手前の柱にちょうど重なるように文字ごとずらす
        const place = () => {
          const box = text.current, el = box?.querySelector('h1 .ttl-measure') as HTMLElement | null
          if (!box || !el) return
          box.style.marginLeft = '0px'
          const sp = el.querySelectorAll('.rise-mask')[3] as HTMLElement | undefined
          if (sp && !narrow) {
            const r = sp.getBoundingClientRect(), gap = r.left + r.width / 2
            const shift = a.pillarX() - gap
            box.style.marginLeft = Math.max(34-innerWidth*.08,Math.min(shift,220)) + 'px'
          }
          a.placeTitle(el.getBoundingClientRect())
        }
        const lost=()=>setFailed(true)
        const canvas=canvasHost.current?.querySelector('canvas')
        canvas?.addEventListener('webglcontextlost',lost)
        place(); addEventListener('resize', place)
        cleanup=()=>{
          removeEventListener('resize',place)
          canvas?.removeEventListener('webglcontextlost',lost)
          if(text.current)text.current.style.marginLeft='0px'
        }
        setLive(true)
      } catch (e) { if(!dead)setFailed(true); console.warn('forge 3D fallback', e) }
    })()
    return () => { dead = true; cleanup(); api.current?.dispose(); api.current = null; delete (window as unknown as {__forgeApi?:ForgeApi}).__forgeApi; setLive(false); setPaused(false) }
  }, [use3D,mobile,narrow])

  // 画面外では描画を止める
  useEffect(() => {
    if (!live || !root.current) return
    const io = new IntersectionObserver(([e]) => api.current?.setRunning(e.isIntersecting&&!paused))
    io.observe(root.current)
    return () => io.disconnect()
  }, [live,paused])

  // 文字の登場
  useEffect(() => {
    if (!ready || !text.current) return
    const letters = text.current.querySelectorAll('.rise-mask > span')
    const fades = text.current.querySelectorAll('.fade-in')
    if (reduced) {
      gsap.set(letters, { y: 0 }); gsap.set(fades, { opacity: 1, y: 0 })
      api.current?.setTitleIn(1)
      return
    }
    const tl = gsap.timeline({ delay: 0.15 })
    const o = { v: 0 }
    tl.to(letters, { y: 0, duration: 1.2, ease: 'expo.out', stagger: 0.06 })
      .to(o, { v: 1, duration: 1.6, ease: 'expo.out', onUpdate: () => api.current?.setTitleIn(o.v) }, 0)
      .to(fades, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, '-=0.8')
    return () => { tl.kill() }
  }, [ready, reduced, live])

  // スクロール：画面を固定したまま、カメラが炉へ近づき、文字が消える
  useEffect(() => {
    if (reduced || !root.current) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: root.current, start: 'top top', end: '+=100%', scrub: true, pin: true, pinSpacing: true,
          onUpdate: (s) => api.current?.setScroll(s.progress),
        },
      })
      tl.to('.forge-tools',{autoAlpha:0,y:15,duration:.19,ease:'none'},0)
      tl.to(text.current, { opacity: 0, y: -40, ease: 'none', duration: 0.5 }, 0)
        .to(shade.current, { opacity: 0.9, ease: 'power1.in', duration: 0.35 }, 0.65)
        .to(stage.current, { scale: 1.04, ease: 'none', duration: 1 }, 0)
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
      if (stage.current) stage.current.style.translate = `${-x * 3}vw ${-y * 3}vh`
    }
    addEventListener('pointermove', on)
    return () => {removeEventListener('pointermove', on); if(stage.current)stage.current.style.translate=''}
  }, [reduced, mobile, live])

  const title = 'RYO LAB'
  return (
    <section id="top" ref={root} className="relative h-[100svh] w-full overflow-hidden bg-[#070505]" aria-label="RYO LAB">
      <div ref={stage} className="absolute inset-0" style={{ transition: 'translate 1200ms var(--ease)' }}>
        {/* AIで描いた刀鍛冶の工房（3Dが動くまでの下地・スマホでの背景） */}
        <img src={F + (mobile ? 'poster_sm.jpg' : 'poster.jpg')} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: live ? 0 : 1, transition: 'opacity 1200ms var(--ease)', objectPosition: narrow?'87% 50%':'50% 50%' }} />
        <div ref={canvasHost} className="absolute inset-0" style={{ opacity: live ? 1 : 0, transition: 'opacity 1200ms var(--ease)' }} aria-hidden="true" />
        {!live && <Embers2D count={mobile ? 50 : 110} reduced={reduced} />}
      </div>
      {/* 暗幕：左と下を濃く（文字を読みやすく） */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(90deg, rgba(7,5,5,.32), rgba(7,5,5,.06) 45%, transparent 70%), linear-gradient(to bottom, rgba(7,5,5,.25), transparent 30%, transparent 65%, rgba(7,5,5,.92))' }} />
      {narrow&&<div className="pointer-events-none absolute inset-0" style={{background:'linear-gradient(180deg, #03081266, #0706066e 38%, transparent 61%)'}}/>}
      <div ref={shade} className="pointer-events-none absolute inset-0 bg-ink opacity-0" />

      <div ref={text} className="relative z-10 flex h-full flex-col justify-start px-6 pt-[20vh] md:px-[8vw] md:pt-[17vh]" style={{paddingTop:mobile?'max(90px,15svh)':undefined}}>
        {/* 3Dのときは、タイトルは3D空間の中（吊るした縄の後ろ）に描くので、ここは読み上げ用に残すだけ */}
        <h1
          className={`display text-bone ${live && !narrow ? 'opacity-0' : ''}`}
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
        <p className={`fade-in mt-3 text-bone/80 ${lang === 'ja' ? 'text-[17px] md:text-[20px]' : 'text-[18px] md:text-[22px]'}`} style={{ opacity: 0, transform: 'translateY(16px)' }}>
          {t.hero.tagline}
        </p>
        <div className="fade-in mt-10 flex flex-wrap items-center gap-4" style={{ gap:mobile?7:undefined,marginTop:mobile?'1.45rem':undefined,opacity: 0, transform: 'translateY(16px)' }}>
          <a href="#works" style={mobile?{padding:'0 clamp(9px,3.2vw,15px)',fontSize:13,minHeight:46}:undefined} className="glass refract pill btn-glass" onClick={(e) => { e.preventDefault(); document.getElementById('works')?.scrollIntoView({ behavior: 'smooth' }) }}>
            {t.hero.works} <Arrow />
          </a>
          <a href="#arcade" style={mobile?{padding:'0 clamp(9px,3.2vw,15px)',fontSize:13,minHeight:46}:undefined} className="glass refract pill btn-glass diag" onClick={(e) => { e.preventDefault(); document.getElementById('arcade')?.scrollIntoView({ behavior: 'smooth' }) }}>
            {t.hero.play} <Diag />
          </a>
        </div>
      </div>
      <div className="forge-tools" style={{display:live&&ready?'flex':'none',position:'absolute',zIndex:15,right:mobile?'7vw':'6vw',bottom:mobile?'max(6svh,36px)':'13%',gap:10,alignItems:'center'}}>
        <button type="button" className="glass pill btn-glass" style={{height:44,minHeight:44,fontSize:13,padding:'0 18px',gap:9,color:'#ffe3c2',backgroundColor:'#130f0c85'}}
          onClick={()=>{if(paused)setPaused(false);api.current?.fan()}}>
          <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M2 9h10a3 3 0 1 0-3-3M4 13h15a2.5 2.5 0 1 0-2.5-2.5M2 17h10a2.5 2.5 0 1 1-2.5 2.5"/></svg>
          {lang==='ja'?'炉に風を送る':'Fan the flames'}
        </button>
        <button type="button" aria-label={paused?(lang==='ja'?'工房の動きを再開':'Resume animation'):(lang==='ja'?'工房の動きを停止':'Pause animation')} className="glass pill btn-glass" style={{height:44,minHeight:44,width:44,padding:0,justifyContent:'center',backgroundColor:'#100d0a77'}} onClick={()=>setPaused(v=>!v)}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={paused?'M3 2l11 6-11 6z':'M3 2h3v12H3zm7 0h3v12h-3z'}/></svg>
        </button>
      </div>
    </section>
  )
}
