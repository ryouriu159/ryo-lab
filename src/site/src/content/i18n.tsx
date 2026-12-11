import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import en from './en'
import ja from './ja'

export type Lang = 'en' | 'ja'
const dict = { en, ja }
type Ctx = { lang: Lang; t: typeof en; setLang: (l: Lang) => void }
const LangCtx = createContext<Ctx>(null!)

function initial(): Lang {
  try {
    const s = localStorage.getItem('ryolab-lang')
    if (s === 'en' || s === 'ja') return s
  } catch { /* 保存できない環境 */ }
  return navigator.language?.startsWith('ja') ? 'ja' : 'en'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial)
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const setLang = (l: Lang) => {
    setLangState(l)
    try { localStorage.setItem('ryolab-lang', l) } catch { /* noop */ }
  }
  return <LangCtx.Provider value={{ lang, t: dict[lang], setLang }}>{children}</LangCtx.Provider>
}
export const useLang = () => useContext(LangCtx)
