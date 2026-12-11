import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
gsap.registerPlugin(ScrollTrigger)

/* 技術名が流れ続ける帯。スクロールの速さで速くなり、上に戻ると逆に流れる */
export default function Marquee() {
  const { t } = useLang()
  const track = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = track.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const tw = gsap.to(el, { xPercent: -50, ease: 'none', duration: 38, repeat: -1 })
    let dir = 1
    const st = ScrollTrigger.create({
      onUpdate: (s) => {
        const v = s.getVelocity()
        dir = v < 0 ? -1 : v > 0 ? 1 : dir
        gsap.to(tw, { timeScale: dir * (1 + Math.min(4, Math.abs(v) / 400)), duration: 0.4, overwrite: true })
        gsap.to(tw, { timeScale: dir, duration: 1.2, delay: 0.4 })
      },
    })
    return () => { tw.kill(); st.kill() }
  }, [])
  const words = t.marquee
  const row = (k: string) => (
    <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 'b'}>
      {words.map((w, i) => (
        <span key={i} className="flex items-center">
          <span className="display px-6 md:px-10" style={i % 3 === 1 ? { color: 'var(--ember)', textShadow: '0 0 24px rgba(255,90,31,.35)' } : { color: 'transparent', WebkitTextStroke: '1px rgba(242,237,228,.22)' }}>{w}</span>
          <span className="text-crimson/80" style={{ fontSize: '1.4rem' }}>✦</span>
        </span>
      ))}
    </div>
  )
  return (
    <section className="relative overflow-hidden border-y border-soot bg-ink py-7 md:py-9" aria-label="Tech stack">
      <div ref={track} className="flex w-max" style={{ fontSize: 'clamp(3rem, 7vw, 6.5rem)' }}>
        {row('a')}{row('b')}
      </div>
    </section>
  )
}
