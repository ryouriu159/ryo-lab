import { useEffect, useState } from 'react'
import { useLang } from '../content/i18n'

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']

/* 火が落ちて、冷えた鋼の色へ。隠しコマンド（↑↑↓↓←→←→BA か "forge"）付き */
export default function Footer() {
  const { t } = useLang()
  const [secret, setSecret] = useState(false)
  useEffect(() => {
    let k = 0, typed = ''
    const on = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
      k = key === KONAMI[k] ? k + 1 : key === KONAMI[0] ? 1 : 0
      typed = (typed + (e.key.length === 1 ? e.key.toLowerCase() : '')).slice(-5)
      if (k === KONAMI.length || typed === 'forge') {
        k = 0; typed = ''
        setSecret(true)
        try { localStorage.setItem('ryolab-secret', '1') } catch { /* noop */ }
        document.documentElement.classList.add('molten')
        setTimeout(() => document.documentElement.classList.remove('molten'), 3000)
        setTimeout(() => setSecret(false), 4200)
      }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [])
  return (
    <footer className="relative overflow-hidden px-[var(--pad)] pt-24" style={{ background: 'linear-gradient(to bottom, #0a0a0a, #121416 60%, #16191b)' }} data-scene="09 / COOLDOWN">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <span className="text-ash">© 2026 Ryo Nagayama</span>
        <span className="mono text-[10px] text-ash/70">{t.footer.built}</span>
        <button onClick={() => scrollTo({ top: 0, behavior: 'smooth' })} className="glass pill btn-glass w-max">
          {t.footer.back} <span aria-hidden="true">↑</span>
        </button>
      </div>
      <p className="mono mx-auto mt-10 max-w-[1440px] text-[10px] text-ash/50">HINT: ↑↑↓↓←→←→BA</p>
      <div className="display pointer-events-none mt-6 select-none whitespace-nowrap text-center leading-[0.75]" style={{ fontSize: 'clamp(7rem, 27vw, 26rem)', color: 'transparent', WebkitTextStroke: '1px rgba(160,170,178,.22)', marginBottom: '-0.12em' }} aria-hidden="true">
        RYO LAB
      </div>
      {secret && (
        <div className="fixed bottom-10 left-1/2 z-[70] -translate-x-1/2" role="status">
          <div className="glass pill mono whitespace-nowrap px-6 py-3 text-molten">{t.footer.secret}</div>
        </div>
      )}
    </footer>
  )
}
