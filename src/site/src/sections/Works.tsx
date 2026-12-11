import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLang } from '../content/i18n'
import { projects, type Project } from '../content/projects'
import SectionHead from '../components/SectionHead'
gsap.registerPlugin(ScrollTrigger)

const B = import.meta.env.BASE_URL
const ROOT = B.replace(/new\/$/, '') // 本番ではルート、/new/ のプレビューではひとつ上（ゲームはリポジトリの games/ にある）
/** 日本語を含む題名は、英字用の見出し書体ではなく太字の日本語書体で出す */
const jpTitle = (s: string) => /[^\u0000-\u007f]/.test(s)
const SPANS = ['md:col-span-7', 'md:col-span-5', 'md:col-span-5', 'md:col-span-7', 'md:col-span-4', 'md:col-span-4', 'md:col-span-4']

function Media({ p, big }: { p: Project; big?: boolean }) {
  if (p.media) {
    return <img src={`${B}media/${p.media}.webp`} alt="" width={960} height={600} loading="lazy" className="h-full w-full object-cover transition-transform duration-[1200ms] ease-[var(--ease)] group-hover:scale-[1.04]" />
  }
  // スクリーンショットのない作品は、名前と技術で組んだパネルにする
  return (
    <div className="relative flex h-full w-full flex-col justify-end overflow-hidden p-6" style={{ background: 'radial-gradient(120% 90% at 85% 10%, rgba(179,18,46,.22), transparent 55%), linear-gradient(160deg, #1a1613, #0c0a09 70%)' }}>
      <span className="display absolute -right-2 -top-3 select-none leading-none" style={{ fontSize: big ? 'clamp(6rem, 14vw, 13rem)' : 'clamp(5rem, 10vw, 9rem)', color: 'transparent', WebkitTextStroke: '1px rgba(242,237,228,.12)' }}>{p.title.split(/[- ]/)[0]}</span>
      <div className="mono relative flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-ash/80">{p.stack.map((s) => <span key={s}>{s}</span>)}</div>
    </div>
  )
}

function Dialog({ p, onClose }: { p: Project | null; onClose: () => void }) {
  const { t, lang } = useLang()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (p && !d.open) { d.showModal(); d.scrollTop = 0 }
    if (!p && d.open) d.close()
  }, [p])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
      className="work-dialog m-0 h-[100dvh] max-h-none w-full max-w-none bg-transparent p-0 text-bone backdrop:bg-black/70 backdrop:backdrop-blur-sm md:m-auto md:h-auto md:max-h-[90vh] md:w-[min(980px,92vw)] md:rounded-[20px]"
      aria-labelledby="wd-title"
    >
      {p && (
        <div className="glass card relative min-h-full overflow-hidden md:min-h-0" style={{ background: 'linear-gradient(180deg, rgba(24,20,17,.96), rgba(12,10,9,.98))' }}>
          <div className="relative aspect-[16/8] w-full overflow-hidden">
            <Media p={p} big />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, transparent 40%, rgba(12,10,9,.95))' }} />
            <button onClick={onClose} className="glass pill absolute right-4 top-4 z-10 flex h-11 items-center gap-2 px-5 text-sm" aria-label={t.works.close}>
              {t.works.close} <span aria-hidden="true">✕</span>
            </button>
          </div>
          <div className="px-6 pb-10 md:px-12">
            <h3 id="wd-title" className={`${jpTitle(p.title) ? 'font-bold leading-[1.1] tracking-[0.04em]' : 'display'} -mt-10 text-bone`} style={{ fontSize: jpTitle(p.title) ? 'clamp(2.2rem, 5vw, 4rem)' : 'clamp(3rem, 7vw, 5.5rem)', position: 'relative' }}>{p.title}</h3>
            <div className="mt-3 flex flex-wrap gap-2">{p.stack.map((s) => <span key={s} className="mono pill border border-soot px-3 py-1 text-[10px] text-ash">{s}</span>)}</div>
            <div className="mt-6 flex flex-wrap gap-3">
              {p.play && <a href={ROOT + p.play} target="_blank" rel="noopener" className="glass refract pill btn-glass diag">{t.works.demo} <span aria-hidden="true">↗</span></a>}
              {p.src && <a href={p.src} target="_blank" rel="noopener" className="glass pill btn-glass diag">{t.works.source} <span aria-hidden="true">↗</span></a>}
            </div>
            <div className="mt-10 grid gap-10 md:grid-cols-12">
              <section className="md:col-span-5">
                <h4 className="mono text-ember">{t.works.question}</h4>
                <p className="mt-3 text-bone/85">{p.about[lang]}</p>
                <h4 className="mono mt-10 text-ember">{t.works.learned}</h4>
                <p className="mt-3 text-bone/85">{p.learn[lang]}</p>
              </section>
              <section className="md:col-span-7">
                <h4 className="mono text-ember">{t.works.build}</h4>
                <ol className="mt-4 grid gap-px overflow-hidden rounded-[20px] border border-soot bg-soot sm:grid-cols-2">
                  {p.flow[lang].map(([a, b], i) => (
                    <li key={i} className="bg-iron p-4">
                      <span className="mono text-[10px] text-ash">{String(i + 1).padStart(2, '0')} · {a}</span>
                      <p className="mt-1 text-[15px] text-bone/85">{b}</p>
                    </li>
                  ))}
                </ol>
                <h4 className="mono mt-10 text-ember">{t.works.points}</h4>
                <ul className="mt-3 space-y-4">
                  {p.points[lang].map((x, i) => <li key={i} className="work-point border-l border-crimson/50 pl-4 text-[15px] text-bone/80" dangerouslySetInnerHTML={{ __html: x }} />)}
                </ul>
              </section>
            </div>
          </div>
        </div>
      )}
    </dialog>
  )
}

export default function Works() {
  const { t, lang } = useLang()
  const [filter, setFilter] = useState<'all' | Project['cat']>('all')
  const [open, setOpen] = useState<Project | null>(null)
  const grid = useRef<HTMLDivElement>(null)

  // #works/chess-ai のようなURLで、その作品の詳細を直接開ける
  useEffect(() => {
    const fromHash = () => {
      const m = location.hash.match(/^#works\/(.+)$/)
      setOpen(m ? projects.find((p) => p.id === m[1]) ?? null : null)
    }
    fromHash()
    addEventListener('hashchange', fromHash)
    return () => removeEventListener('hashchange', fromHash)
  }, [])
  const show = (p: Project) => { history.pushState(null, '', `#works/${p.id}`); setOpen(p) }
  const close = () => { if (location.hash.startsWith('#works/')) history.pushState(null, '', '#works'); setOpen(null) }

  useEffect(() => {
    const el = grid.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = gsap.context(() => {
      el.querySelectorAll('.wcard').forEach((c) => gsap.from(c, { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: c, start: 'top 90%' } }))
    }, el)
    return () => ctx.revert()
  }, [])

  const tabs: ['all' | Project['cat'], string][] = [['all', t.works.all], ['game', t.works.game], ['web', t.works.web], ['ai', t.works.ai]]
  const list = projects.filter((p) => filter === 'all' || p.cat === filter)
  return (
    <section id="works" data-scene="03 / FORGED — WORKS" className="relative bg-ink px-[var(--pad)]" style={{ paddingBlock: 'clamp(120px, 18vh, 220px)' }}>
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <SectionHead label={t.works.label} title={t.works.title} />
          <div className="glass pill relative flex w-max max-w-full gap-1 overflow-x-auto p-1" role="tablist" aria-label="Filter">
            {tabs.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`pill relative z-[2] h-10 whitespace-nowrap px-5 text-sm transition-colors duration-300 ${filter === k ? 'bg-bone text-ink' : 'text-bone/75 hover:text-bone'}`}>{l}</button>
            ))}
          </div>
        </div>
        <div ref={grid} className="mt-16 grid gap-5 md:grid-cols-12 md:gap-6">
          {list.map((p, i) => (
            <button
              key={p.id}
              onClick={() => show(p)}
              className={`wcard group relative flex flex-col overflow-hidden rounded-[20px] border border-soot bg-iron text-left transition-[transform,box-shadow,border-color] duration-500 ease-[var(--ease)] hover:-translate-y-1.5 hover:border-crimson/50 hover:shadow-[0_0_0_1px_rgba(179,18,46,.35),0_24px_60px_rgba(0,0,0,.5),0_0_50px_rgba(255,90,31,.08)] ${filter === 'all' ? SPANS[i] : 'md:col-span-6'}`}
              data-cursor={t.works.view}
              aria-label={`${p.title} — ${t.works.view}`}
            >
              <div className="aspect-[16/10] w-full overflow-hidden md:aspect-auto md:min-h-[240px] md:flex-1">
                <Media p={p} />
              </div>
              <div className="flex w-full items-start justify-between gap-6 p-6 md:p-7">
                <div>
                  <span className="mono text-[10px] text-ash">{String(projects.indexOf(p) + 1).padStart(2, '0')} / {p.cat === 'game' ? t.works.game : p.cat === 'ai' ? t.works.ai : t.works.web}</span>
                  <h3 className={`${jpTitle(p.title) ? 'font-bold leading-[1.15] tracking-[0.04em]' : 'display'} mt-2 text-bone`} style={{ fontSize: jpTitle(p.title) ? 'clamp(1.8rem, 2.6vw, 2.5rem)' : 'clamp(2.4rem, 3.6vw, 3.4rem)' }}>{p.title}</h3>
                  <p className={`mt-2 max-w-[46ch] text-ash ${lang === 'ja' ? 'text-[15px]' : 'text-[15px]'}`}>{p.one[lang]}</p>
                  <div className="mt-4 flex flex-wrap gap-2">{p.stack.slice(0, 3).map((s) => <span key={s} className="mono pill border border-soot px-3 py-1 text-[10px] text-ash">{s}</span>)}</div>
                </div>
                <span className="glass pill mt-1 flex h-11 w-11 shrink-0 items-center justify-center transition-transform duration-500 ease-[var(--ease)] group-hover:rotate-[-45deg]" aria-hidden="true">→</span>
              </div>
            </button>
          ))}
        </div>
      </div>
      <Dialog p={open} onClose={close} />
    </section>
  )
}
