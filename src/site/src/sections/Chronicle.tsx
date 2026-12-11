import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
import SectionHead from '../components/SectionHead'
gsap.registerPlugin(ScrollTrigger)

/* 経歴。スクロールに合わせて、熱した鉄のように光る先端を持つ線が引かれていく */
export default function Chronicle() {
  const { t } = useLang()
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.fromTo('.cline', { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.clist', start: 'top 70%', end: 'bottom 60%', scrub: true } })
      el.querySelectorAll('.citem').forEach((c) => gsap.from(c, { opacity: 0, x: -24, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: c, start: 'top 78%' } }))
    }, el)
    return () => ctx.revert()
  }, [])
  const items = t.chronicle.items
  return (
    <section ref={root} id="about" data-scene="07 / ORIGIN — CHRONICLE" className="relative bg-ink px-[var(--pad)]" style={{ paddingBlock: 'clamp(120px, 18vh, 220px)' }}>
      <div className="mx-auto grid max-w-[1440px] gap-14 md:grid-cols-12">
        <div className="md:col-span-4">
          <div className="md:sticky md:top-[16vh]"><SectionHead label={t.chronicle.label} title={t.chronicle.title} /></div>
        </div>
        <ol className="clist relative md:col-span-7 md:col-start-6">
          <span className="absolute left-[7px] top-2 bottom-2 w-px bg-soot" aria-hidden="true" />
          <span className="cline absolute left-[7px] top-2 bottom-2 w-px origin-top" style={{ background: 'linear-gradient(to bottom, #B3122E, #FF5A1F 85%, #FFB347)', boxShadow: '0 0 10px rgba(255,90,31,.6)' }} aria-hidden="true" />
          {items.map(([y, h, b], i) => {
            const last = i === items.length - 1
            return (
              <li key={y} className="citem relative pb-14 pl-12 last:pb-0">
                <span className={`absolute left-0 top-1.5 h-[15px] w-[15px] rounded-full border ${last ? 'border-ember bg-ember/30' : 'border-crimson/70 bg-ink'}`} aria-hidden="true">
                  {last && <span className="absolute inset-0 animate-ping rounded-full bg-ember/40" />}
                </span>
                <span className="mono text-ember">{y}</span>
                <h3 className="mt-2 text-[22px] font-medium leading-snug text-bone md:text-[26px]">{h}</h3>
                <p className="mt-2 max-w-[52ch] text-ash">{b}</p>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
