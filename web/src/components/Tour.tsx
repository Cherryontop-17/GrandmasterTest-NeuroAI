import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AI_MODELS, label, pct, pp } from '../lib/data'

/** A 60-second guided tour: scrolls section to section with captions. Esc exits, Space pauses, arrows step. */
const m = AI_MODELS[0]
const STOPS: { id: string; seconds: number; caption: string }[] = [
  { id: 'main', seconds: 7, caption: 'In 1973 Chase and Simon showed a chess board to masters and beginners for five seconds. Masters rebuilt it almost perfectly, but only when it came from a real game.' },
  { id: 'science', seconds: 8, caption: 'The explanation is chunking: experts do not remember more pieces, they remember familiar patterns as single units. Scramble the board and the advantage disappears.' },
  { id: 'brain', seconds: 7, caption: 'Brain imaging backs this up. Expert recognition borrows the face area and both hemispheres, and intuition runs through the basal ganglia.' },
  { id: 'test', seconds: 6, caption: 'You can try the original test yourself: five seconds, then rebuild the board. Your score is compared with published humans and with the AI.' },
  { id: 'results', seconds: 10, caption: m ? `We ran the same experiment on AI vision models. ${label(m.id)} recalled ${pct(m.accuracy.clear?.real.mean)} of a real board and ${pct(m.accuracy.clear?.random.mean)} of a scrambled one: a real gap of ${pp(m.gap.clear?.mean)}.` : 'We ran the same experiment on AI vision models.' },
  { id: 'glance', seconds: 8, caption: 'But unlike a master, the AI’s gap did not grow when the image blurred. Drag the glance slider on any board to see what the model actually answered.' },
  { id: 'compare', seconds: 7, caption: 'Its mistakes did drift toward typical squares on clear images, like a person’s, and chunk partners were forgotten together only weakly. Partly brain-like, mostly not.' },
  { id: 'methods', seconds: 7, caption: 'Everything is reproducible with one command: data, images, model answers, statistics, charts and this page. Thank you for watching.' },
]
const TOTAL = STOPS.reduce((a, s) => a + s.seconds, 0)

export function TourButton({ className = 'btn-ghost', compact = false }: { className?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog" title={`${TOTAL}-second tour`}>▶ {compact ? 'Tour' : `${TOTAL}-second tour`}</button>
      {open && createPortal(<Tour onClose={() => setOpen(false)} />, document.body)}
    </>
  )
}

const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'))
  const preferred = ['Google UK English Female', 'Microsoft Sonia', 'Microsoft Libby', 'Microsoft Aria', 'Samantha', 'Daniel']
  for (const name of preferred) { const v = voices.find((x) => x.name.includes(name)); if (v) return v }
  return voices.find((v) => v.localService) ?? voices[0] ?? null
}

export function Tour({ onClose }: { onClose: () => void }) {
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)
  const [sound, setSound] = useState(() => canSpeak && localStorage.getItem('tour-sound') !== 'off')
  const [spoken, setSpoken] = useState(false) // true while an utterance is running for the current stop
  const closeRef = useRef<HTMLButtonElement>(null)
  const stop = STOPS[i]

  // speak the caption; the stop advances when speech ends (or after its timer if speech is off/unavailable)
  useEffect(() => {
    if (!sound || !canSpeak || paused) return
    const u = new SpeechSynthesisUtterance(stop.caption)
    u.rate = 1.02
    u.pitch = 1
    const v = pickVoice()
    if (v) u.voice = v
    let ended = false
    u.onstart = () => setSpoken(true)
    u.onend = u.onerror = () => { ended = true; setSpoken(false) }
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
    return () => { if (!ended) window.speechSynthesis.cancel(); setSpoken(false) }
  }, [i, sound, paused, stop.caption])

  useEffect(() => () => { if (canSpeak) window.speechSynthesis.cancel() }, [])

  const go = useCallback((n: number) => {
    const next = Math.max(0, Math.min(STOPS.length - 1, n))
    setI(next)
    setProgress(0)
    setSpoken(false)
    const el = document.getElementById(STOPS[next].id)
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [reduce])

  useEffect(() => {
    closeRef.current?.focus()
    const el = document.getElementById(STOPS[0].id)
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [reduce])

  useEffect(() => {
    if (paused) return
    const started = Date.now()
    const t = setInterval(() => {
      const p = (Date.now() - started) / (stop.seconds * 1000)
      // with narration on, wait for the voice to finish before moving on
      if (p >= 1 && !(sound && spoken)) {
        if (i === STOPS.length - 1) onClose()
        else go(i + 1)
      } else setProgress(Math.min(p, 1))
    }, 100)
    return () => clearInterval(t)
  }, [i, paused, stop.seconds, go, onClose, sound, spoken])

  const toggleSound = () => {
    setSound((on) => {
      const next = !on
      localStorage.setItem('tour-sound', next ? 'on' : 'off')
      if (!next && canSpeak) window.speechSynthesis.cancel()
      return next
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(i + 1)
      else if (e.key === 'ArrowLeft') go(i - 1)
      else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); setPaused((p) => !p) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [i, go, onClose])

  return (
    <div role="dialog" aria-modal="false" aria-label="Guided tour" className="fixed inset-x-0 bottom-0 z-[60] p-4 md:p-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-gold-400/40 bg-ink-950/95 p-5 shadow-2xl backdrop-blur-md">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Tour · {i + 1} of {STOPS.length}</p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={i} className="mt-2 text-base leading-relaxed text-ivory-100 md:text-lg" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? undefined : { opacity: 0, y: -6 }} transition={{ duration: reduce ? 0 : 0.25 }} aria-live="polite">
                {stop.caption}
              </motion.p>
            </AnimatePresence>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="rounded-full border border-ivory-100/20 px-3 py-1 text-sm text-ivory-300 hover:text-ivory-50" aria-label="End tour (Escape)">✕</button>
        </div>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-ink-600" aria-hidden="true">
          <div className="h-full bg-gold-400" style={{ width: `${progress * 100}%`, transition: reduce ? 'none' : 'width 100ms linear' }} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="btn-ghost px-3 py-1 disabled:opacity-40">← Back</button>
          <button type="button" onClick={() => setPaused((p) => !p)} className="btn-primary px-3 py-1" aria-pressed={paused}>{paused ? 'Resume' : 'Pause'}</button>
          <button type="button" onClick={() => (i === STOPS.length - 1 ? onClose() : go(i + 1))} className="btn-ghost px-3 py-1">{i === STOPS.length - 1 ? 'Finish' : 'Next →'}</button>
          {canSpeak && <button type="button" onClick={toggleSound} className="btn-ghost px-3 py-1" aria-pressed={sound} aria-label={sound ? 'Turn narration off' : 'Turn narration on'}>{sound ? '🔊 Narration on' : '🔇 Narration off'}</button>}
          <span className="ml-auto text-xs text-ivory-500">Space pauses · arrows step · Esc exits</span>
        </div>
      </div>
    </div>
  )
}
