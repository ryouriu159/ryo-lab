import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
import { games } from '../content/projects'
import SectionHead from '../components/SectionHead'
gsap.registerPlugin(ScrollTrigger)

const B = import.meta.env.BASE_URL
const ROOT = B.replace(/new\/$/, '')

/* 縦スクロールで横に流れる、ゲーム筐体のようなパネル（スマホでは縦に並ぶ） */
export default function Arcade() {
  const { t, lang } = useLang()
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(1)
  useEffect(() => {
    const el = root.current, tr = track.current
    if (!el || !tr) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || innerWidth < 900) return
    const ctx = gsap.context(() => {
      const dist = () => tr.scrollWidth - innerWidth + parseFloat(getComputedStyle(el).paddingLeft)
      gsap.to(tr, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: el, start: 'top top', end: () => '+=' + dist(), scrub: 0.6, pin: true, invalidateOnRefresh: true,
          onUpdate: (s) => setIdx(Math.min(games.length, 1 + Math.floor(s.progress * games.length * 0.999))),
        },
      })
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <section ref={root} id="arcade" data-scene="04 / PLAY — ARCADE" className="relative overflow-hidden bg-[#070606] px-[var(--pad)] py-[clamp(110px,14vh,180px)] min-[900px]:flex min-[900px]:h-[100svh] min-[900px]:flex-col min-[900px]:justify-center min-[900px]:py-0">
      {/* 天井からの一本の明かり */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(40% 60% at 50% -10%, rgba(242,237,228,.09), transparent 70%)' }} aria-hidden="true" />
      <div className="relative mx-auto flex w-full max-w-[1440px] items-end justify-between gap-8">
        <SectionHead label={t.arcade.label} title={t.arcade.title} sub={t.arcade.sub} />
        <p className="mono hidden text-ash min-[900px]:block" aria-live="polite">{t.arcade.count} {String(idx).padStart(2, '0')} / {String(games.length).padStart(2, '0')}</p>
      </div>
      <div ref={track} className="relative mt-12 grid gap-5 sm:grid-cols-2 min-[900px]:mt-14 min-[900px]:flex min-[900px]:w-max min-[900px]:gap-6">
        {games.map((g, i) => {
          const inner = (
            <>
              <div className="relative aspect-[16/10] overflow-hidden rounded-t-[20px] bg-iron">
                {g.media ? <img src={`${B}media/${g.media}.webp`} alt="" width={960} height={600} loading="lazy" className="h-full w-full object-cover opacity-85 transition-[transform,opacity] duration-700 ease-[var(--ease)] group-hover:scale-[1.04] group-hover:opacity-100" />
                  : <div className="flex h-full items-center justify-center"><span className="display text-[4rem] text-transparent" style={{ WebkitTextStroke: '1px #3a332d' }}>{g.title}</span></div>}
                <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 60px rgba(0,0,0,.65)' }} />
                <span className="mono absolute left-4 top-4 text-[10px] text-bone/70">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <div className="flex items-end justify-between gap-4 p-5">
                <div>
                  <h3 className={`${/[^\u0000-\u007f]/.test(g.title) ? 'font-bold leading-[1.2] tracking-[0.04em]' : 'display'} text-bone`} style={{ fontSize: /[^\u0000-\u007f]/.test(g.title) ? 'clamp(1.5rem, 2vw, 1.9rem)' : 'clamp(2rem, 2.6vw, 2.6rem)' }}>{g.title}</h3>
                  <p className="mt-1 text-[14px] text-ash">{g.kind[lang]}</p>
                  <p className="mono mt-3 text-[10px] text-ash">{g.keys}</p>
                </div>
                <span className={`pill flex h-10 shrink-0 items-center gap-2 px-4 text-sm ${g.wip ? 'border border-soot text-ash' : 'glass text-bone transition-colors duration-300 group-hover:text-ember'}`}>
                  {g.wip ? t.arcade.soon : <>{t.arcade.play} <span aria-hidden="true">↗</span></>}
                </span>
              </div>
            </>
          )
          const cls = 'group relative block shrink-0 overflow-hidden rounded-[20px] border border-soot bg-[#0e0c0b] min-[900px]:w-[min(30vw,440px)] transition-[transform,border-color,box-shadow] duration-500 ease-[var(--ease)]'
          return g.href
            ? <a key={g.title} href={ROOT + g.href} target="_blank" rel="noopener" className={`${cls} hover:-translate-y-1.5 hover:border-crimson/50 hover:shadow-[0_24px_60px_rgba(0,0,0,.5),0_0_40px_rgba(255,90,31,.08)]`} data-cursor={t.arcade.play}>{inner}</a>
            : <div key={g.title} className={`${cls} opacity-80 saturate-50`}>{inner}</div>
        })}
      </div>
    </section>
  )
}
