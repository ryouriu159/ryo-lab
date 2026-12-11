import { useEffect, useState } from 'react'

/* IGNITE：細い線が左から熱せられて、100で火花が散る */
export default function Preloader({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(0)
  const [burst, setBurst] = useState(false)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    let skip = false
    try { skip = sessionStorage.getItem('ryolab-ignited') === '1' } catch { /* noop */ }
    if (skip || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setGone(true)
      onDone()
      return
    }
    const start = performance.now()
    const dur = 1500
    let raf = 0
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur)
      // 金属が温まるように、最初ゆっくり後半速く
      setN(Math.round((1 - Math.pow(1 - p, 2.2)) * 100))
      if (p < 1) raf = requestAnimationFrame(tick)
      else {
        setBurst(true)
        setTimeout(() => { setGone(true); onDone() }, 650)
        try { sessionStorage.setItem('ryolab-ignited', '1') } catch { /* noop */ }
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [onDone])

  if (gone) return null
  const p = n / 100
  const col = p < 0.5 ? `color-mix(in srgb, var(--crimson), var(--ember) ${p * 200}%)` : `color-mix(in srgb, var(--ember), var(--molten) ${(p - 0.5) * 200}%)`
  return (
    <div className="fixed inset-0 z-[100] bg-ink" style={{ opacity: burst ? 0 : 1, transition: 'opacity 600ms var(--ease) 150ms' }} aria-hidden="true">
      <div className="absolute left-1/2 top-1/2 h-px w-[min(520px,70vw)] -translate-x-1/2 bg-soot">
        <div className="h-full" style={{ width: `${n}%`, background: col, boxShadow: `0 0 ${6 + p * 14}px ${col}` }} />
        {burst && (
          <div className="absolute left-1/2 top-0">
            {Array.from({ length: 26 }).map((_, i) => {
              const a = (i / 26) * Math.PI * 2 + Math.random() * 0.3
              const d = 60 + Math.random() * 140
              return (
                <span
                  key={i}
                  className="absolute h-[2px] w-[2px] rounded-full bg-molten"
                  style={{ boxShadow: '0 0 6px var(--ember)', animation: 'spark 650ms var(--ease) forwards', ['--dx' as string]: `${Math.cos(a) * d}px`, ['--dy' as string]: `${Math.sin(a) * d}px` }}
                />
              )
            })}
          </div>
        )}
      </div>
      <div className="mono absolute bottom-10 right-10 text-[12px] text-ash">{String(n).padStart(3, '0')}</div>
      <div className="mono absolute bottom-10 left-10 text-[12px] text-ash">IGNITING THE FORGE</div>
      <style>{`@keyframes spark{to{transform:translate(var(--dx),var(--dy));opacity:0}}`}</style>
    </div>
  )
}
