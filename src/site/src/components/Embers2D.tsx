import { useEffect, useRef } from 'react'

/* 動画の上に重ねる火の粉（2Dキャンバス）。マウスの近くの火の粉はそっと避ける */
export default function Embers2D({ count = 140, reduced = false }: { count?: number; reduced?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (reduced) return
    const c = ref.current!
    const g = c.getContext('2d')!
    let W = 0, H = 0, dpr = 1, raf = 0, visible = true
    const mouse = { x: -9999, y: -9999 }
    const P = Array.from({ length: count }, () => ({ x: 0, y: 0, vx: 0, vy: 0, s: 0, life: 0, max: 0, ph: 0 }))
    const spawn = (p: (typeof P)[number], init = false) => {
      // 左の炉と右のドラム缶のあたりから多めに湧く
      const r = Math.random()
      const src = r < 0.45 ? 0.3 : r < 0.75 ? 0.82 : Math.random()
      p.x = (src + (Math.random() - 0.5) * 0.18) * W
      p.y = init ? Math.random() * H : H * (0.55 + Math.random() * 0.4)
      p.vx = (Math.random() - 0.5) * 0.25
      p.vy = -(0.25 + Math.random() * 0.9)
      p.s = 0.6 + Math.random() * 1.8
      p.max = 260 + Math.random() * 380
      p.life = init ? Math.random() * p.max : 0
      p.ph = Math.random() * 6.28
    }
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2)
      W = c.clientWidth; H = c.clientHeight
      c.width = W * dpr; c.height = H * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    P.forEach((p) => spawn(p, true))
    const onMove = (e: PointerEvent) => { const r = c.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(c)
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (!visible || document.hidden) return
      g.clearRect(0, 0, W, H)
      g.globalCompositeOperation = 'lighter'
      for (const p of P) {
        p.life++
        if (p.life > p.max || p.y < -10) spawn(p)
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy
        if (d2 < 120 * 120) { const f = (1 - Math.sqrt(d2) / 120) * 0.35; p.vx += (dx / 120) * f; p.vy += (dy / 120) * f }
        p.vx = p.vx * 0.985 + Math.sin(t / 900 + p.ph) * 0.006
        p.x += p.vx; p.y += p.vy
        const k = p.life / p.max
        const a = Math.sin(Math.PI * k) * (0.55 + 0.45 * Math.sin(t / 120 + p.ph))
        const rad = p.s * 3
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad)
        gr.addColorStop(0, `rgba(255,236,190,${a})`)
        gr.addColorStop(0.35, `rgba(255,150,60,${a * 0.7})`)
        gr.addColorStop(1, 'rgba(255,90,31,0)')
        g.fillStyle = gr
        g.fillRect(p.x - rad, p.y - rad, rad * 2, rad * 2)
      }
    }
    raf = requestAnimationFrame(loop)
    addEventListener('resize', resize)
    addEventListener('pointermove', onMove)
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize', resize); removeEventListener('pointermove', onMove) }
  }, [count, reduced])
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />
}
