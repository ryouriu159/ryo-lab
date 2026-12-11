import { useEffect, useRef, useState } from 'react'
import { useLang } from '../content/i18n'

/* 文字をスクランブルさせながら切り替える */
function useScramble(text: string) {
  const [out, setOut] = useState(text)
  const raf = useRef(0)
  useEffect(() => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/—#'
    let f = 0
    const total = 22
    cancelAnimationFrame(raf.current)
    const step = () => {
      f++
      setOut(
        text
          .split('')
          .map((c, i) => (c === ' ' ? ' ' : i < (f / total) * text.length ? c : chars[(Math.random() * chars.length) | 0]))
          .join(''),
      )
      if (f < total) raf.current = requestAnimationFrame(step)
      else setOut(text)
    }
    step()
    return () => cancelAnimationFrame(raf.current)
  }, [text])
  return out
}

export default function HUD() {
  const { t } = useLang()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(scrollY > 20)
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])
  const [scene, setScene] = useState<string | null>(null)
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]'))
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setScene(e.target.getAttribute('data-scene')) }), { rootMargin: '-45% 0px -50% 0px' })
    els.forEach((e) => io.observe(e))
    const top = () => { if (scrollY < innerHeight * 0.6) setScene(null) }
    addEventListener('scroll', top, { passive: true })
    return () => { io.disconnect(); removeEventListener('scroll', top) }
  }, [])
  const label = useScramble(scene ?? t.hud.scene0)
  const num = scene ? scene.slice(0, 2) : '01'
  const corner = 'absolute h-5 w-5 border-bone/35'
  return (
    <div className="pointer-events-none fixed inset-0 z-40 text-ash" aria-hidden="true">
      {/* ファインダーの四隅 */}
      <span className={`${corner} left-4 top-4 border-l border-t md:left-6 md:top-6`} />
      <span className={`${corner} right-4 top-4 border-r border-t md:right-6 md:top-6`} />
      <span className={`${corner} bottom-4 left-4 border-b border-l md:bottom-6 md:left-6`} />
      <span className={`${corner} bottom-4 right-4 border-b border-r md:bottom-6 md:right-6`} />

      <div className="mono absolute right-10 top-9 hidden text-[10.5px] min-[1640px]:block">{t.hud.coords}</div>
      <div className="mono absolute bottom-9 left-10 hidden max-w-[46vw] truncate text-[10.5px] md:block">{label}</div>
      <div className="mono absolute bottom-9 right-10 hidden text-[10.5px] md:block" style={{ opacity: scrolled ? 1 : 0, transition: 'opacity 450ms var(--ease)' }}>{num} / 09</div>
      <div className="mono absolute bottom-9 right-10 hidden items-center gap-3 text-[10.5px] md:flex" style={{ opacity: scrolled ? 0 : 1, transition: 'opacity 450ms var(--ease)' }}>
        {t.hud.scroll}
        <svg width="10" height="14" viewBox="0 0 10 14" fill="none"><path d="M5 1v11M1 8l4 4 4-4" stroke="currentColor" /></svg>
      </div>
    </div>
  )
}
