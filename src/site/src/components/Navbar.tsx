import { useEffect, useRef, useState } from 'react'
import Logo from './Logo'
import { useLang } from '../content/i18n'

const ITEMS = [
  { id: 'works', key: 'works' },
  { id: 'arcade', key: 'games' },
  { id: 'about', key: 'about' },
  { id: 'contact', key: 'contact' },
] as const

export default function Navbar() {
  const { t, lang, setLang } = useLang()
  const [hidden, setHidden] = useState(false)
  const [small, setSmall] = useState(false)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  const last = useRef(0)
  const listRef = useRef<HTMLUListElement>(null)
  const [bar, setBar] = useState({ x: 0, w: 0, o: 0 })

  // 下にスクロールで縮んで隠れる、上で戻る
  useEffect(() => {
    const on = () => {
      const y = scrollY
      setSmall(y > 40)
      setHidden(y > last.current && y > 240)
      last.current = y
    }
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  // 今いるセクション
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    ITEMS.forEach((i) => {
      const el = document.getElementById(i.id)
      if (el) io.observe(el)
    })
    const hero = document.getElementById('top')
    if (hero) io.observe(hero)
    return () => io.disconnect()
  }, [])

  // 下線を項目のあいだで滑らせる
  useEffect(() => {
    const a = listRef.current?.querySelector<HTMLElement>(`[data-id="${active}"]`)
    if (a && listRef.current) {
      const r = a.getBoundingClientRect(), p = listRef.current.getBoundingClientRect()
      setBar({ x: r.left - p.left, w: r.width, o: 1 })
    } else setBar((b) => ({ ...b, o: 0 }))
  }, [active, lang])

  const go = (id: string) => {
    setOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <header
        className="fixed left-1/2 top-6 z-50"
        style={{
          transform: `translate(-50%, ${hidden && !open ? '-140%' : '0'}) scale(${small ? 0.9 : 1})`,
          transformOrigin: 'top center',
          transition: 'transform 450ms var(--ease)',
        }}
      >
        <nav className="glass refract pill relative flex h-14 items-center gap-2 pl-5 pr-2" aria-label="メインナビゲーション">
          <a href="#top" onClick={(e) => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }) }} className="flex items-center gap-2.5 pr-4 text-bone" aria-label="RYO LAB トップへ">
            <Logo />
            <span className="display whitespace-nowrap pt-[2px] text-[22px] leading-none tracking-[0.02em]">RYO LAB</span>
          </a>
          <span className="hidden h-6 w-px bg-white/15 md:block" />
          <ul ref={listRef} className="relative hidden items-center md:flex">
            {ITEMS.map((it, i) => (
              <li key={it.id} className="flex items-center">
                {i > 0 && <span className="mx-1 h-[3px] w-[3px] rounded-full bg-ash/70" aria-hidden="true" />}
                <button
                  data-id={it.id}
                  onClick={() => go(it.id)}
                  className={`whitespace-nowrap px-3.5 py-2 text-[15px] transition-colors duration-200 ${active === it.id ? 'text-bone' : 'text-bone/70 hover:text-bone'}`}
                >
                  {t.nav[it.key]}
                </button>
              </li>
            ))}
            <li
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-[2px] h-px list-none bg-ember"
              style={{ left: bar.x + 14, width: Math.max(0, bar.w - 28), opacity: bar.o, transition: 'all 450ms var(--ease)', boxShadow: '0 0 8px var(--ember)' }}
            />
          </ul>
          <span className="hidden h-6 w-px bg-white/15 lg:block" />
          <span className="mono hidden items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-black/20 px-3 py-1.5 text-[10px] text-bone/85 lg:inline-flex">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ember opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-ember" />
            </span>
            {t.nav.status}
          </span>
          <div className="mono hidden items-center px-3 text-[11px] md:flex" role="group" aria-label="言語">
            <button onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={lang === 'en' ? 'text-bone' : 'text-ash hover:text-bone'}>EN</button>
            <span className="mx-1.5 text-ash/60">/</span>
            <button onClick={() => setLang('ja')} aria-pressed={lang === 'ja'} className={lang === 'ja' ? 'text-bone' : 'text-ash hover:text-bone'}>JP</button>
          </div>
          <button onClick={() => setOpen(true)} className="mono ml-1 rounded-full px-4 py-2 text-[11px] text-bone md:hidden" aria-expanded={open} aria-controls="mobile-menu">
            {t.nav.menu}
          </button>
        </nav>
      </header>

      {/* スマホ：全画面のガラスシート */}
      <div
        id="mobile-menu"
        className="glass fixed inset-0 z-[55] flex flex-col justify-between px-6 pb-10 pt-28 md:hidden"
        style={{ opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none', transition: 'opacity 450ms var(--ease)', background: 'rgba(10,10,10,.72)' }}
        aria-hidden={!open}
      >
        <button onClick={() => setOpen(false)} className="mono absolute right-6 top-8 text-[11px] text-bone">{t.nav.close}</button>
        <ul className="flex flex-col gap-2">
          {ITEMS.map((it, i) => (
            <li key={it.id} style={{ transform: open ? 'none' : 'translateY(30px)', opacity: open ? 1 : 0, transition: `all 600ms var(--ease) ${open ? 80 * i + 100 : 0}ms` }}>
              <button onClick={() => go(it.id)} className="display text-[18vw] text-bone">{t.nav[it.key]}</button>
            </li>
          ))}
        </ul>
        <div className="mono flex items-center justify-between text-[11px] text-ash">
          <span>{t.nav.status}</span>
          <span>
            <button onClick={() => setLang('en')} className={lang === 'en' ? 'text-bone' : ''}>EN</button> /{' '}
            <button onClick={() => setLang('ja')} className={lang === 'ja' ? 'text-bone' : ''}>JP</button>
          </span>
        </div>
      </div>
    </>
  )
}
