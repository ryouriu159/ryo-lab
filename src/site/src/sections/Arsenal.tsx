import { useLang } from '../content/i18n'
import SectionHead from '../components/SectionHead'

/* スキル。熱の棒で、正直なレベル（学習中／作品で使用／日常的に使用）を見せる */
export default function Arsenal() {
  const { t } = useLang()
  const lv = t.arsenal.levels
  return (
    <section id="skills" data-scene="06 / TOOLS — ARSENAL" className="relative bg-iron px-[var(--pad)]" style={{ paddingBlock: 'clamp(120px, 18vh, 220px)' }}>
      <div className="mx-auto max-w-[1440px]">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <SectionHead label={t.arsenal.label} title={t.arsenal.title} />
          <ul className="mono flex flex-wrap gap-5 text-[10px] text-ash" aria-label="Legend">
            {lv.map((l, i) => (
              <li key={l} className="flex items-center gap-2"><Heat n={i} />{l}</li>
            ))}
          </ul>
        </div>
        <div className="mt-16 grid gap-x-10 gap-y-12 md:grid-cols-2 xl:grid-cols-4">
          {t.arsenal.groups.map(([g, items]) => (
            <div key={g as string}>
              <h3 className="mono border-b border-soot pb-3 text-ash">{g as string}</h3>
              <ul className="mt-5 flex flex-wrap gap-2.5">
                {(items as [string, number][]).map(([name, n]) => (
                  <li key={name} className="chip glass pill flex h-11 items-center gap-3 px-4 text-[15px]" title={lv[n]}>
                    {name}<Heat n={n} />
                    <span className="sr-only">（{lv[n]}）</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mono mt-16 border-t border-soot pt-6 text-ash">{t.arsenal.certs}</p>
      </div>
    </section>
  )
}

function Heat({ n }: { n: number }) {
  return (
    <span className="heat flex gap-[3px]" aria-hidden="true">
      {[0, 1, 2].map((i) => <span key={i} className="block h-[10px] w-[3px] rounded-full" style={{ background: i <= n ? ['#B3122E', '#FF5A1F', '#FFB347'][i] : '#2c2723' }} />)}
    </span>
  )
}
