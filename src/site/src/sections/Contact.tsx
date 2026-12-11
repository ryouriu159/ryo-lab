import { useLang } from '../content/i18n'

const GH = () => (
  <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8a8 8 0 0 0 5.47 7.59c.4.07.55-.17.55-.38v-1.34c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8z" /></svg>
)

/* 連絡先。電話番号や住所は載せない（今のサイトと同じく、連絡先は応募書類に） */
export default function Contact() {
  const { t, lang } = useLang()
  return (
    <section id="contact" data-scene="08 / STRIKE THE ANVIL — CONTACT" className="relative overflow-hidden bg-ink px-[var(--pad)]" style={{ paddingBlock: 'clamp(140px, 22vh, 260px)' }}>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[70%]" style={{ background: 'radial-gradient(60% 70% at 50% 100%, rgba(255,90,31,.16), rgba(179,18,46,.08) 40%, transparent 70%)' }} aria-hidden="true" />
      <div className="relative mx-auto max-w-[1440px] text-center">
        <p className="mono text-ash">{t.contact.label}</p>
        <h2 className={`${lang === 'ja' ? 'font-bold tracking-[0.02em]' : 'display'} mx-auto mt-8 max-w-[14ch] text-bone`} style={{ fontSize: lang === 'ja' ? 'clamp(2.6rem, 7vw, 6.4rem)' : 'clamp(4rem, 12vw, 11rem)', lineHeight: lang === 'ja' ? 1.15 : 0.88 }}>
          {t.contact.title}
        </h2>
        <p className="mx-auto mt-8 max-w-[46ch] text-ash">{t.contact.body}</p>
        <div className="mt-12 flex flex-wrap justify-center gap-4">
          <a href="https://github.com/ryouriu159" target="_blank" rel="noopener" className="glass refract pill btn-glass diag">
            <GH /> ryouriu159 <span className="mono text-[10px] text-ash">{t.contact.main}</span>
          </a>
          <a href="https://github.com/s26naga" target="_blank" rel="noopener" className="glass pill btn-glass diag">
            <GH /> s26naga <span className="mono text-[10px] text-ash">{t.contact.sub}</span>
          </a>
        </div>
        <a href={import.meta.env.BASE_URL.replace(/new\/$/, '') + 'profile/'} className="group mx-auto mt-10 inline-flex items-center gap-3 border-b border-bone/30 pb-1 text-bone transition-colors hover:border-ember hover:text-ember">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="1.5" width="10" height="13" stroke="currentColor" strokeWidth="1.3" /><path d="M5.5 5h5M5.5 8h5M5.5 11h3" stroke="currentColor" strokeWidth="1.3" /></svg>
          {t.contact.sheet}
          <span className="mono hidden text-[10px] text-ash sm:inline">{t.contact.sheetNote}</span>
        </a>
      </div>
    </section>
  )
}
