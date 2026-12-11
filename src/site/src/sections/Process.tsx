import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
import SectionHead from '../components/SectionHead'
gsap.registerPlugin(ScrollTrigger)

const B = import.meta.env.BASE_URL
const IMG = ['spark', 'heat', 'strike', 'temper']

/* 左に工房の一場面を固定し、右の4つの工程が流れる。今の工程の番号が灯る */
export default function Process() {
  const { t } = useLang()
  const [active, setActive] = useState(0)
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const steps = el.querySelectorAll<HTMLElement>('.pstep')
    const sts = Array.from(steps).map((s, i) => ScrollTrigger.create({ trigger: s, start: 'top 60%', end: 'bottom 60%', onToggle: (x) => { if (x.isActive) setActive(i) } }))
    return () => sts.forEach((s) => s.kill())
  }, [])
  return (
    <section ref={root} id="process" data-scene="05 / HOW I BUILD" className="relative bg-ink px-[var(--pad)]" style={{ paddingBlock: 'clamp(120px, 18vh, 220px)' }}>
      <div className="mx-auto max-w-[1440px]">
        <SectionHead label={t.process.label} title={t.process.title} />
        <div className="mt-16 grid gap-12 md:grid-cols-12">
          <div className="hidden md:col-span-5 md:block">
            <div className="sticky top-[14vh] aspect-[4/5] overflow-hidden rounded-[20px] border border-soot">
              {IMG.map((k, i) => (
                <img key={k} src={`${B}media/process-${k}.webp`} alt="" width={640} height={800} loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={{ opacity: active === i ? 1 : 0, transform: active === i ? 'scale(1)' : 'scale(1.06)', transition: 'opacity 900ms var(--ease), transform 1600ms var(--ease)' }} />
              ))}
              <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(10,10,10,.7), transparent 45%)' }} />
              <span className="display absolute bottom-5 left-6 text-bone" style={{ fontSize: '3.2rem' }}>{t.process.steps[active][0]}</span>
              <span className="mono absolute bottom-7 right-6 text-ash">{String(active + 1).padStart(2, '0')} / 04</span>
            </div>
          </div>
          <ol className="md:col-span-6 md:col-start-7">
            {t.process.steps.map(([h, b], i) => (
              <li key={h} className="pstep flex gap-6 border-t border-soot py-12 md:min-h-[46vh] md:py-16">
                <span className="display shrink-0 transition-[color,text-shadow] duration-700" style={{ fontSize: 'clamp(3rem, 5vw, 4.5rem)', color: active === i ? 'var(--ember)' : '#3a332d', textShadow: active === i ? '0 0 30px rgba(255,90,31,.45)' : 'none' }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="display text-bone" style={{ fontSize: 'clamp(2.4rem, 4vw, 3.6rem)' }}>{h}</h3>
                  <p className="mt-3 max-w-[44ch] text-[17px] text-bone/75">{b}</p>
                  <img src={`${B}media/process-${IMG[i]}.webp`} alt="" width={640} height={800} loading="lazy" className="mt-6 aspect-[16/10] w-full rounded-[20px] border border-soot object-cover md:hidden" />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
