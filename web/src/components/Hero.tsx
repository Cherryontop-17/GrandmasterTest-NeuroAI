import { motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { parseFen, seededShuffle } from '../lib/chess'
import { CONFIG, POSITIONS } from '../lib/data'
import { Board, Piece } from './Board'

const SHOW_MS = 5000
const HIDE_MS = 2600

export function Hero() {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const [p, setP] = useState(0)
  useMotionValueEvent(scrollYProgress, 'change', (v) => setP(reduce ? 0 : v))

  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<'show' | 'hide'>('show')
  const [tick, setTick] = useState(0)
  const pos = POSITIONS[idx % POSITIONS.length]
  const placement = useMemo(() => parseFen(pos.real), [pos])

  useEffect(() => {
    if (reduce) return
    const t = setTimeout(() => {
      if (phase === 'show') setPhase('hide')
      else {
        setIdx((i) => i + 7)
        setPhase('show')
        setTick((t) => t + 1)
      }
    }, phase === 'show' ? SHOW_MS : HIDE_MS)
    return () => clearTimeout(t)
  }, [phase, reduce])

  // scattered offsets for the "shatter" as you scroll
  const scatter = useMemo(() => {
    const entries = [...placement.entries()]
    const dirs = seededShuffle(entries.map((_, i) => i), 11 + tick)
    return new Map(
      entries.map(([sq], i) => {
        const a = (dirs[i] / entries.length) * Math.PI * 2
        const r = 3 + (dirs[i] % 5)
        return [sq, { dx: Math.cos(a) * r, dy: Math.sin(a) * r + 2 * p, rot: (dirs[i] % 2 ? 1 : -1) * 60 }]
      }),
    )
  }, [placement, tick, p])

  const shattered = p > 0.02

  return (
    <section ref={ref} className="relative min-h-[100svh] overflow-hidden" aria-labelledby="hero-title">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 pb-24 pt-28 md:grid-cols-[1.1fr_1fr] md:pt-36">
        <div>
          <motion.p className="eyebrow mb-5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            {CONFIG.hackathon} · Cognitive science × AI vision
          </motion.p>
          <motion.h1 id="hero-title" className="display text-5xl font-light leading-[1.02] text-ivory-50 md:text-7xl" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.1 }}>
            Does AI remember <em className="font-light italic text-wood-300">like a grandmaster?</em>
          </motion.h1>
          <motion.p className="mt-6 max-w-xl text-lg leading-relaxed text-ivory-300" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.35 }}>
            In 1973, Chase &amp; Simon showed a position to chess masters for five seconds. They rebuilt it almost perfectly, but only when it came from a real game. Scramble the same pieces and their memory collapsed to a beginner's. We ran that experiment on AI vision models.
          </motion.p>
          <motion.div className="mt-8 flex flex-wrap gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.5 }}>
            <a href="#test" className="btn-primary">Test your brain vs. AI</a>
            <a href="#results" className="btn-ghost">See the results</a>
          </motion.div>
        </div>

        <div className="relative mx-auto w-full max-w-[460px]">
          <div className="relative" style={{ transform: `translateY(${p * 60}px)` }}>
            <Board placement={placement} showPieces={false} label="Demonstration board" />
            <svg viewBox="0 0 8 8" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
              {[...placement.entries()].map(([sq, s]) => {
                const f = sq % 8
                const y = 7 - Math.floor(sq / 8)
                const sc = scatter.get(sq)!
                const visible = phase === 'show' || shattered
                return (
                  <motion.g
                    key={`${tick}-${sq}`}
                    initial={reduce ? false : { opacity: 0, scale: 0.5 }}
                    animate={{
                      opacity: visible ? 1 : 0,
                      scale: visible ? 1 : 0.6,
                      x: sc.dx * p,
                      y: sc.dy * p,
                      rotate: sc.rot * p,
                    }}
                    transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 26, opacity: { duration: phase === 'show' ? 0.35 : 0.6 } }}
                    style={{ transformOrigin: `${f + 0.5}px ${y + 0.5}px` }}
                  >
                    <Piece sym={s} x={f} y={y} />
                  </motion.g>
                )
              })}
            </svg>
            {!reduce && (
              <div className="pointer-events-none absolute -right-3 -top-3 md:-right-6 md:-top-6" aria-hidden="true">
                <CountdownRing key={`${tick}-${phase}`} running={phase === 'show'} />
              </div>
            )}
          </div>
          <p className="mt-5 text-center text-sm text-ivory-500" aria-live="polite">
            {reduce ? 'A real middle-game position from Lichess.' : phase === 'show' ? 'Look carefully. Five seconds.' : 'Now rebuild it from memory…'}
          </p>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink-900" />
    </section>
  )
}

function CountdownRing({ running }: { running: boolean }) {
  const r = 18
  const c = 2 * Math.PI * r
  return (
    <svg width={56} height={56} viewBox="0 0 48 48" className="drop-shadow-lg">
      <circle cx={24} cy={24} r={r} fill="var(--color-ink-800)" stroke="var(--hair-line)" strokeWidth={4} />
      <motion.circle
        cx={24}
        cy={24}
        r={r}
        fill="none"
        stroke="#e9b949"
        strokeWidth={4}
        strokeLinecap="round"
        strokeDasharray={c}
        initial={{ strokeDashoffset: 0 }}
        animate={{ strokeDashoffset: running ? c : 0 }}
        transition={{ duration: running ? SHOW_MS / 1000 : 0.3, ease: 'linear' }}
        transform="rotate(-90 24 24)"
      />
      <text x={24} y={28} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--color-ivory-100)" fontFamily="var(--font-sans)">
        {running ? '5s' : '?'}
      </text>
    </svg>
  )
}
