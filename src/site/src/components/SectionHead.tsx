import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
gsap.registerPlugin(ScrollTrigger)

/* セクションの見出し：小さな番号ラベル＋大きな見出し＋左から引かれる細い赤い線 */
export default function SectionHead({ label, title, sub, center = false }: { label: string; title: string; sub?: string; center?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      gsap.from(el.querySelectorAll('.rise-mask > span'), { yPercent: 105, duration: 1.1, ease: 'expo.out', stagger: 0.05, scrollTrigger: { trigger: el, start: 'top 82%' } })
      gsap.fromTo(el.querySelector('.head-line'), { scaleX: 0 }, { scaleX: 1, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 82%' } })
      gsap.from(el.querySelectorAll('.head-fade'), { opacity: 0, y: 14, duration: 1, ease: 'expo.out', delay: 0.2, scrollTrigger: { trigger: el, start: 'top 82%' } })
    }, el)
    return () => ctx.revert()
  }, [])
  return (
    <div ref={ref} className={center ? 'text-center' : ''}>
      <p className="mono head-fade text-ash">{label}</p>
      <h2 className="display mt-4 text-bone" style={{ fontSize: 'clamp(3.6rem, 9vw, 8.5rem)' }}>
        <span className="rise-mask"><span style={{ transform: 'none' }}>{title}</span></span>
      </h2>
      <div className={`head-line mt-5 h-px w-40 origin-left bg-crimson ${center ? 'mx-auto' : ''}`} style={{ boxShadow: '0 0 12px rgba(255,90,31,.5)' }} />
      {sub && <p className="head-fade mt-6 max-w-xl text-ash">{sub}</p>}
    </div>
  )
}
