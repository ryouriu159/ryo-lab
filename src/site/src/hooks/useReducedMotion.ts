import { useEffect, useState } from 'react'
export function useReducedMotion() {
  const q = '(prefers-reduced-motion: reduce)'
  const [r, set] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q)
    const on = () => set(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return r
}
export function useIsMobile() {
  const [m, set] = useState(() => typeof innerWidth !== 'undefined' && innerWidth < 768)
  useEffect(() => {
    const on = () => set(innerWidth < 768)
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  return m
}
