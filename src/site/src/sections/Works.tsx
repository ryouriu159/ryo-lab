import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type TouchEvent } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang, type Lang } from '../content/i18n'
import { projects, type Project, type Feature } from '../content/projects'
import '../styles/works.css'

const base = import.meta.env.BASE_URL
const root = base.replace(/new\/$/, '')
const number = (i: number) => String(i + 1).padStart(2, '0')
const imageFor = (p: Project) => base + 'media/' + p.media + '.webp'
const nameOf = (p: Project, lang: Lang) => {
  if (lang === 'en' && p.id === 'haisen-lab') return 'Wiring Lab'
  if (lang === 'en' && p.id === 'katana') return 'Tamahagane'
  return p.title
}
type Picked = Project & { feature: Feature; media: string; play: string }
const picks = projects.filter((p): p is Picked => !!(p.feature && p.media && p.play))
const others = projects.filter(p => !picks.some(pick => pick.id === p.id))
type Filter = 'all' | Project['cat']
const filters: Filter[] = ['all', 'game', 'web', 'ai']
const icons = {
  launch: 'M5 19 19 5M6 5h13v13',
  next: 'M3 12h18M14 5l7 7-7 7',
  close: 'M5 5l14 14M5 19 19 5',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  'neon-typer': 'M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 15h10',
  talkrank: 'M3 4h18v13H10l-5 4v-4H3zM7 10v2m3-5v7m4-6v5m3-3v1',
  'shonai-drift': 'M3 20 10 4m11 16L14 4M12 7v2m0 3v2m0 3v4',
  'kabu-scope': 'M3 4v16h18M6 15l5-6 4 3 6-8M16 4h5v5',
  'weather-jukebox': 'M10 16H6a4 4 0 0 1 0-8 6 6 0 0 1 11-2m-2 12V9l6-1v4m-6 6a3 2 0 1 1-6 0 3 2 0 0 1 6 0',
}
function Icon({ id }: { id: string }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={icons[id as keyof typeof icons] ?? icons.next} />
  </svg>
}

function Overlay({ label, onClose, children, zoom = false }: {
  label: string; onClose: () => void; children: ReactNode; zoom?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return <dialog ref={ref} className={'rw-overlay' + (zoom ? ' rw-viewer' : '')} aria-label={label}
    onCancel={e => { e.preventDefault(); onClose() }}
    onClick={e => { if (e.target === ref.current) onClose() }}>
    {children}
  </dialog>
}

function Viewer({ p, close }: { p: Picked; close: () => void }) {
  const { lang, t } = useLang()
  const [large, setLarge] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const label = large ? (lang === 'ja' ? '全体表示' : 'Fit') : (lang === 'ja' ? 'さらに拡大' : 'Zoom in')
  function toggle() {
    const el = scroller.current!
    const x = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth
    const y = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight
    setLarge(!large)
    requestAnimationFrame(() => {
      el.scrollLeft = el.scrollWidth * x - el.clientWidth / 2
      el.scrollTop = el.scrollHeight * y - el.clientHeight / 2
    })
  }
  return <Overlay label={p.feature.alt[lang]} onClose={close} zoom>
    <div className="rw-view-inner">
      <div className="rw-tools">
        <b>{nameOf(p, lang)}</b>
        <button onClick={toggle} aria-label={label}><Icon id={large ? 'minus' : 'plus'} />{label}</button>
        <button onClick={close} aria-label={t.works.close}><Icon id="close" /></button>
      </div>
      <div className="rw-pan" tabIndex={0} ref={scroller}>
        <img className={large ? 'is-large' : ''} src={imageFor(p)} width={960} height={600} alt={p.feature.alt[lang]} />
      </div>
    </div>
  </Overlay>
}

function Detail({ p, close }: { p: Project; close: () => void }) {
  const { lang, t } = useLang()
  const name = nameOf(p, lang)
  return <Overlay label={name} onClose={close}>
    <article>
      <div className="rw-tools">
        <span className="rw-micro">RYO LAB &nbsp; / &nbsp; {lang === 'ja' ? '開発ノート' : 'Project notes'}</span>
        <button onClick={close} aria-label={t.works.close}>{t.works.close} <Icon id="close" /></button>
      </div>
      <div className="rw-notes">
        <h2 className="rw-title" lang={name === p.title && /[ぁ-龠]/.test(name) ? 'ja' : 'en'}>{name}</h2>
        <p className="rw-stack">{p.stack.join('  /  ')}</p>
        <p className="rw-about">{p.about[lang]}</p>
        {(p.play || p.src) && <div className="rw-actions">
          {p.play && <a className="rw-launch" href={root + p.play} target="_blank" rel="noopener">{p.feature?.action[lang] ?? t.works.demo} <Icon id="launch" /></a>}
          {p.src && <a className="rw-more" href={p.src} target="_blank" rel="noopener">GitHub <Icon id="launch" /></a>}
        </div>}
        {p.media && <img className="rw-note-img" src={imageFor(p)} width={960} height={600} alt={p.feature?.alt[lang] ?? name} />}
        <h3>{t.works.build}</h3>
        <ol className="rw-flow">{p.flow[lang].map(([key, body], i) =>
          <li key={i}><span className="rw-micro">{number(i)}</span><strong>{key}</strong><p>{body}</p></li>
        )}</ol>
        <h3>{t.works.points}</h3>
        <ul>{p.points[lang].map((str, i) =>
          <li key={i}>{str.split(/<\/?b>/).map((piece, k) => k % 2 ? <strong key={k}>{piece}</strong> : piece)}</li>
        )}</ul>
        <h3>{t.works.learned}</h3>
        <p>{p.learn[lang]}</p>
      </div>
    </article>
  </Overlay>
}

function Showcase({ p, select, show }: { p: Picked; select: (i: number) => void; show: (p: Project) => void }) {
  const { lang } = useLang()
  const ja = lang === 'ja'
  const [point, setPoint] = useState(0)
  const [zoom, setZoom] = useState(false)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const name = nameOf(p, lang)
  const i = picks.indexOf(p)
  const { feature } = p

  function highlight(j: number) {
    setPoint(j)
    if (matchMedia('(max-width: 860px)').matches) {
      requestAnimationFrame(() => document.getElementById('rw-note-' + j)?.scrollIntoView({
        block: 'nearest',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      }))
    }
  }

  function swipe(e: TouchEvent) {
    const t = e.changedTouches[0]
    const start = drag.current
    drag.current = null
    if (!t || !start || e.touches.length) return
    const dx = t.clientX - start.x
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(t.clientY - start.y) * 2) {
      select((i + (dx < 0 ? 1 : -1) + picks.length) % picks.length)
    }
  }
  return <div className="rw-case" role="tabpanel" aria-labelledby={'rw-tab-' + p.id} id="rw-case">
    <figure>
      <div className="rw-screen"
        onTouchStart={e => { drag.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null }}
        onTouchEnd={swipe} onTouchCancel={() => { drag.current = null }}>
        <button className="rw-capture" aria-label={ja ? 'スクリーンショットを開く' : 'Open screenshot'} onClick={() => setZoom(true)}>
          <img src={imageFor(p)} width={960} height={600} loading="lazy" alt={feature.alt[lang]} />
        </button>
        {feature.notes.map((n, j) =>
          <button key={j} type="button" className="rw-pin" style={{ left: n.x + '%', top: n.y + '%' }}
            aria-label={number(j) + ' ' + n.title[lang]} aria-pressed={point === j}
            aria-controls={'rw-note-' + j} onClick={() => highlight(j)}>
            <span>{number(j)}</span>
          </button>
        )}
      </div>
      <figcaption>
        <span className="rw-stack">{p.stack.join('  /  ')}</span>
        <button onClick={() => setZoom(true)}><Icon id="full" />{ja ? '拡大' : 'Expand'}</button>
      </figcaption>
    </figure>
    <div className="rw-copy">
      <div className="rw-micro rw-kind"><span>{number(i)} / {number(picks.length - 1)}</span>{feature.kind[lang]}</div>
      <h3 className="rw-title" lang={ja && p.id !== 'chess-ai' ? 'ja' : 'en'} aria-live="polite">{name}</h3>
      <p className="rw-intro">{feature.intro[lang]}</p>
      <div className="rw-inspect">
        {feature.notes.map((n, j) =>
          <div className="rw-item" key={j}>
            <button onClick={() => setPoint(point === j ? -1 : j)} aria-expanded={point === j} aria-controls={'rw-note-' + j}>
              <span className="rw-micro">{number(j)}</span>{n.title[lang]}<Icon id={point === j ? 'minus' : 'plus'} />
            </button>
            <p id={'rw-note-' + j} hidden={point !== j}>{n.body[lang]}</p>
          </div>
        )}
      </div>
      <div className="rw-actions">
        <a className="rw-launch" href={root + p.play} target="_blank" rel="noopener">{feature.action[lang]}<Icon id="launch" /></a>
        <button className="rw-more" onClick={() => show(p)}>{ja ? '開発ノート' : 'Build notes'}<Icon id="next" /></button>
      </div>
    </div>
    {zoom && <Viewer p={p} close={() => setZoom(false)} />}
  </div>
}

export default function Works() {
  const { t, lang } = useLang()
  const ja = lang === 'ja'
  const [index, setIndex] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<Project | null>(null)
  const section = useRef<HTMLElement>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const list = others.filter(p => filter === 'all' || p.cat === filter)
  const current = picks[index]!

  // Keep direct work links and back/forward navigation in sync with the dialog.
  useEffect(() => {
    function readHash() {
      const id = location.hash.match(/^#works\/([^/]+)$/)?.[1]
      const project = projects.find(p => p.id === id)
      const selected = picks.findIndex(p => p.id === id)
      if (selected >= 0) setIndex(selected)
      setOpen(project ?? null)
    }
    readHash()
    const frame = requestAnimationFrame(() => {
      if (/^#works(?:\/|$)/.test(location.hash)) section.current?.scrollIntoView()
    })
    addEventListener('hashchange', readHash)
    return () => { cancelAnimationFrame(frame); removeEventListener('hashchange', readHash) }
  }, [])

  useEffect(() => {
    if (!section.current) return
    let frame = 0
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => ScrollTrigger.refresh())
    })
    ro.observe(section.current)
    return () => { ro.disconnect(); cancelAnimationFrame(frame) }
  }, [])

  function show(p: Project) {
    history.pushState({ fromWorks: true }, '', '#works/' + p.id)
    setOpen(p)
  }
  function close() {
    if (history.state?.fromWorks) history.back()
    else history.replaceState(null, '', '#works')
    setOpen(null)
  }
  function onArrow(e: KeyboardEvent<HTMLDivElement>) {
    const last = picks.length - 1
    const keys: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0, End: last,
    }
    const next = keys[e.key]
    if (typeof next !== 'number') return
    e.preventDefault()
    setIndex(next)
    tabs.current?.querySelectorAll('button')[next]?.focus()
  }

  return <section ref={section} id="works" aria-labelledby="rw-heading" data-scene="03 / FORGED — WORKS">
    <div className="rw-shell">
      <div className="rw-head">
        <div>
          <p className="rw-micro rw-label">{t.works.label}</p>
          <h2 className="display" id="rw-heading">{t.works.title}</h2>
        </div>
        <div className="rw-tabs" role="tablist" aria-label={ja ? 'ピックアップ作品' : 'Selected works'} ref={tabs} onKeyDown={onArrow}>
          {picks.map((p, i) =>
            <button key={p.id} role="tab" id={'rw-tab-' + p.id} aria-controls="rw-case"
              aria-selected={index === i} tabIndex={index === i ? 0 : -1} onClick={() => setIndex(i)}>
              <img src={imageFor(p)} alt="" width={96} height={60} loading="lazy" />
              <span><small className="rw-micro">{number(i)}</small>{nameOf(p, lang)}</span>
            </button>
          )}
        </div>
      </div>
      <Showcase key={current.id} p={current} select={setIndex} show={show} />
      <div className="rw-archive">
        <div className="rw-browse">
          <h3 className="display">Other works <sup className="rw-micro">({list.length})</sup></h3>
          <div role="group" aria-label={ja ? 'ほかの作品を絞り込む' : 'Filter other works'}>
            {filters.map(k => <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{t.works[k]}</button>)}
          </div>
        </div>
        <ul>{list.map(p =>
          <li key={p.id}><button className="rw-row" onClick={() => show(p)}>
            <span className="rw-mark"><Icon id={p.id} /></span>
            <strong>{p.title}</strong><span className="rw-summary">{p.one[lang]}</span>
            <span className="rw-micro">{t.works[p.cat]}</span><Icon id="next" />
          </button></li>
        )}</ul>
      </div>
    </div>
    {open && <Detail p={open} close={close} />}
  </section>
}
