import { useCallback, useEffect, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { LangProvider } from './content/i18n'
import GlassFilter from './components/GlassFilter'
import Navbar from './components/Navbar'
import HUD from './components/HUD'
import Preloader from './components/Preloader'
import Hero from './sections/Hero'
import Marquee from './sections/Marquee'
import Manifesto from './sections/Manifesto'
import Works from './sections/Works'
import Arcade from './sections/Arcade'
import Process from './sections/Process'
import Arsenal from './sections/Arsenal'
import Chronicle from './sections/Chronicle'
import Contact from './sections/Contact'
import Footer from './sections/Footer'

export default function App() {
  const [ready, setReady] = useState(false)
  const done = useCallback(() => setReady(true), [])
  // 画像やフォントが読み込まれて高さが変わったら、スクロール演出の位置を測り直す
  useEffect(() => {
    const r = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(r)
    addEventListener('load', r)
    const t = setTimeout(r, 2500)
    return () => { removeEventListener('load', r); clearTimeout(t) }
  }, [])
  return (
    <LangProvider>
      <GlassFilter />
      <Preloader onDone={done} />
      <Navbar />
      <HUD />
      <main>
        <Hero ready={ready} />
        <Marquee />
        <Manifesto />
        <Works />
        <Arcade />
        <Process />
        <Arsenal />
        <Chronicle />
        <Contact />
      </main>
      <Footer />
      <div className="grain" aria-hidden="true" />
    </LangProvider>
  )
}
