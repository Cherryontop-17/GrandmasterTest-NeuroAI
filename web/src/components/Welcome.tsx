import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CONFIG } from '../lib/data'
import { Tour } from './Tour'

/**
 * One-time welcome screen. Shows on a visitor's first visit, dismisses itself after a few
 * seconds (or on any click / Esc), and is never shown again (localStorage). Add ?welcome to
 * the URL to force it, e.g. for a demo.
 */
const KEY = 'gm-welcomed'
const AUTO_MS = 9000

function shouldShow() {
  if (typeof window === 'undefined') return false
  if (new URLSearchParams(window.location.search).has('welcome')) return true
  try { return localStorage.getItem(KEY) == null } catch { return false }
}

export function Welcome() {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<'splash' | 'tour' | 'done'>(() => (shouldShow() ? 'splash' : 'done'))
  const [paused, setPaused] = useState(false)
  const startBtn = useRef<HTMLButtonElement>(null)

  const finish = useCallback((next: 'tour' | 'done' = 'done', target?: string) => {
    try { localStorage.setItem(KEY, new Date().toISOString()) } catch { /* private mode */ }
    setPhase(next)
    if (target) requestAnimationFrame(() => document.querySelector(target)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }))
  }, [reduce])

  // lock scroll, focus the primary button, Esc dismisses
  useEffect(() => {
    if (phase !== 'splash') return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    startBtn.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') finish() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [phase, finish])

  // auto-dismiss unless the visitor is hovering or has focus inside
  useEffect(() => {
    if (phase !== 'splash' || paused) return
    const t = setTimeout(() => finish(), AUTO_MS)
    return () => clearTimeout(t)
  }, [phase, paused, finish])

  if (phase === 'tour') return createPortal(<Tour onClose={() => setPhase('done')} />, document.body)

  return createPortal(
    <AnimatePresence>
      {phase === 'splash' && (
        <motion.div
          key="welcome"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-title"
          aria-describedby="welcome-desc"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-ink-950/90 p-6 backdrop-blur-md"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: { duration: 0.5 } }}
          onClick={() => finish()}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
        >
          <motion.div
            className="card relative w-full max-w-2xl overflow-hidden p-8 text-center md:p-12"
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              aria-hidden="true"
              className="font-chess text-6xl text-wood-300 md:text-7xl"
              initial={reduce ? false : { rotate: -8, scale: 0.8 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            >♞</motion.div>
            <p className="eyebrow mt-4">Welcome · {CONFIG.hackathon}</p>
            <h1 id="welcome-title" className="display mt-3 text-4xl font-light text-ivory-50 md:text-5xl">{CONFIG.title}</h1>
            <p id="welcome-desc" className="mx-auto mt-4 max-w-lg text-lg leading-relaxed text-ivory-300">
              In 1973, chess masters saw a board for five seconds and rebuilt it almost perfectly. We gave AI vision models the same test. {CONFIG.subtitle}
            </p>
            <ul className="mx-auto mt-6 grid max-w-md grid-cols-3 gap-3 text-sm text-ivory-300" aria-label="What you can do here">
              {[['5 s', 'take the test yourself'], ['60 s', 'guided tour'], ['100%', 'open data and code']].map(([n, t]) => (
                <li key={t} className="rounded-xl border border-ivory-100/10 bg-ink-900/60 p-3">
                  <span className="display block text-2xl text-gold-400">{n}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button ref={startBtn} type="button" className="btn-primary" onClick={() => finish('tour')}>▶ Start the tour</button>
              <button type="button" className="btn-ghost" onClick={() => finish('done', '#test')}>Take the 5-second test</button>
              <button type="button" className="rounded-full px-4 py-2.5 text-sm text-ivory-500 transition hover:text-ivory-50" onClick={() => finish()}>Just explore</button>
            </div>
            <p className="mt-5 text-xs text-ivory-500">Shown once. Press Esc or click outside to skip.</p>
            {!reduce && (
              <div
                key={paused ? 'paused' : 'running'}
                aria-hidden="true"
                className="welcome-bar absolute inset-x-0 bottom-0 h-0.5 bg-gold-400/70"
                style={{ animationDuration: `${AUTO_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }}
              />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
