import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
gsap.registerPlugin(ScrollTrigger)

/* スクロールに合わせて、言葉が1つずつ灯っていく */
export default function Manifesto() {
  const { t, lang } = useLang()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const words = el.querySelectorAll('.mw')
    const nums = el.querySelectorAll<HTMLElement>('[data-count]')
    if (reduced) { gsap.set(words, { color: '#F2EDE4' }); return }
    const ctx = gsap.context(() => {
      gsap.to(words, { color: '#F2EDE4', stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el.querySelector('.mtext'), start: 'top 75%', end: 'bottom 45%', scrub: true } })
      nums.forEach((n) => {
        const end = Number(n.dataset.count); const suffix = n.dataset.suffix || ''
        const o = { v: end > 1000 ? end - 40 : 0 }
        gsap.to(o, { v: end, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: n, start: 'top 88%' }, onUpdate: () => { n.textContent = Math.round(o.v) + suffix } })
      })
    }, el)
    return () => ctx.revert()
  }, [lang])
  const parts = lang === 'ja' ? t.manifesto.text.match(/[^、。「」]+[、。「」]?|[「」]/g) ?? [t.manifesto.text] : t.manifesto.text.split(' ')
  return (
    <section ref={ref} id="manifesto" data-scene="02 / WHY I FORGE" className="relative bg-ink px-[var(--pad)]" style={{ paddingBlock: 'clamp(120px, 18vh, 220px)' }}>
      <div className="mx-auto grid max-w-[1440px] gap-16 md:grid-cols-12">
        <div className="md:col-span-8">
          <p className="mono text-ash">{t.manifesto.label}</p>
          <p className="mtext mt-8 font-medium leading-[1.25]" style={{ fontSize: lang === 'ja' ? 'clamp(1.6rem, 3.2vw, 2.8rem)' : 'clamp(1.8rem, 3.6vw, 3.2rem)', letterSpacing: lang === 'ja' ? '0.02em' : '-0.01em' }}>
            {parts.map((w, i) => (
              <span key={i} className="mw" style={{ color: '#3a332d' }}>{w}{lang === 'ja' ? '' : ' '}</span>
            ))}
          </p>
        </div>
        <ul className="flex flex-col justify-end gap-10 md:col-span-3 md:col-start-10">
          {t.manifesto.stats.map(([n, l]) => {
            const num = parseInt(n as string, 10)
            return (
              <li key={l as string} className="border-t border-soot pt-5">
                <span className="display block text-bone" style={{ fontSize: 'clamp(3rem, 5vw, 4.5rem)' }} data-count={num} data-suffix={(n as string).includes('+') ? '+' : ''}>{n}</span>
                <span className="mono mt-2 block text-ash">{l}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
