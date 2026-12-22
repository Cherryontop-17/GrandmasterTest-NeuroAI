import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'
const KEY = 'gm-theme'

export function getTheme(): Theme {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('light') ? 'light' : 'dark'
}

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle('light', t === 'light')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f7f0e1' : '#120f0c')
  try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('gm-theme', { detail: t }))
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const [t, setT] = useState<Theme>(getTheme)
  useEffect(() => {
    const on = (e: Event) => setT((e as CustomEvent<Theme>).detail)
    window.addEventListener('gm-theme', on)
    return () => window.removeEventListener('gm-theme', on)
  }, [])
  return [t, applyTheme]
}
