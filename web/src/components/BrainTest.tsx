import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CONFIG } from '../lib/data'
import { parseFen, pieceList, pieceName, score, squareName, type Placement, type Sym } from '../lib/chess'
import { AI_MODELS, HAS_AI, HUMAN_POINTS, POSITIONS, colorFor, label } from '../lib/data'
import { RATING_LABEL, STUDY_ENABLED, submitTrial, type Rating } from '../lib/study'
import { Board, Piece } from './Board'
import { Section } from './Section'

type BoardType = 'real' | 'random'
type Phase = 'idle' | 'countdown' | 'show' | 'rebuild' | 'scored'
const VIEW_SECONDS = 5

interface Drag { sym: Sym; from: number | null; x: number; y: number }

export function BrainTest() {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<Phase>('idle')
  const [boardType, setBoardType] = useState<BoardType>('real')
  const [revealType, setRevealType] = useState<BoardType>('real')
  const [posIdx, setPosIdx] = useState(() => Math.floor(Math.random() * POSITIONS.length))
  const [secondsLeft, setSecondsLeft] = useState(VIEW_SECONDS)
  const [guess, setGuess] = useState<Placement>(new Map())
  const [selected, setSelected] = useState<Sym | null>(null)
  const [cursor, setCursor] = useState<number>(60) // e8-ish
  const [drag, setDrag] = useState<Drag | null>(null)
  const [announce, setAnnounce] = useState('')
  const boardRef = useRef<HTMLDivElement>(null)

  const pos = POSITIONS[posIdx]
  const target = useMemo(() => parseFen(revealType === 'real' ? pos.real : pos.random), [pos, revealType])
  const allPieces = useMemo(() => pieceList(target), [target])

  // remaining tray pieces = all - placed
  const tray = useMemo(() => {
    const counts = new Map<Sym, number>()
    for (const s of allPieces) counts.set(s, (counts.get(s) ?? 0) + 1)
    for (const s of guess.values()) counts.set(s, (counts.get(s) ?? 0) - 1)
    return [...counts.entries()].filter(([, n]) => n > 0) as [Sym, number][]
  }, [allPieces, guess])

  const start = useCallback(
    (type: BoardType | 'surprise') => {
      const t: BoardType = type === 'surprise' ? (Math.random() < 0.5 ? 'real' : 'random') : type
      setBoardType(type === 'surprise' ? 'real' : t)
      setRevealType(t)
      setPosIdx(Math.floor(Math.random() * POSITIONS.length))
      setGuess(new Map())
      setSelected(null)
      setSecondsLeft(VIEW_SECONDS)
      setPhase('countdown')
      setAnnounce(`Get ready. The board will appear for ${VIEW_SECONDS} seconds.`)
      setTimeout(() => setPhase('show'), 900)
    },
    [],
  )

  useEffect(() => {
    if (phase !== 'show') return
    const a = setTimeout(() => setAnnounce(`Board shown: ${[...target.entries()].map(([sq, s]) => `${pieceName(s)} ${squareName(sq)}`).join(', ')}. Memorise it.`), 0)
    const i = setInterval(() => setSecondsLeft((s) => s - 1), 1000)
    const t = setTimeout(() => {
      setPhase('rebuild')
      setAnnounce(`Pieces hidden. Rebuild the position: ${allPieces.length} pieces. Use the tray or keyboard: Tab to a piece, Enter to pick it up, arrow keys on the board, Enter to drop.`)
    }, VIEW_SECONDS * 1000)
    return () => {
      clearTimeout(a)
      clearInterval(i)
      clearTimeout(t)
    }
  }, [phase, target, allPieces.length])

  const place = useCallback(
    (sq: number, sym: Sym, from: number | null) => {
      setGuess((g) => {
        const n = new Map(g)
        if (from != null) n.delete(from)
        n.set(sq, sym)
        return n
      })
      setAnnounce(`${pieceName(sym)} placed on ${squareName(sq)}.`)
    },
    [],
  )
  const remove = useCallback((sq: number) => {
    setGuess((g) => {
      const n = new Map(g)
      const s = n.get(sq)
      n.delete(sq)
      if (s) setAnnounce(`${pieceName(s)} returned to the tray.`)
      return n
    })
  }, [])

  // --- pointer drag ---
  const squareFromPoint = (x: number, y: number): number | null => {
    const el = boardRef.current
    if (!el) return null
    const r = el.getBoundingClientRect()
    const f = Math.floor(((x - r.left) / r.width) * 8)
    const rk = 7 - Math.floor(((y - r.top) / r.height) * 8)
    if (f < 0 || f > 7 || rk < 0 || rk > 7) return null
    return rk * 8 + f
  }
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => setDrag((d) => (d ? { ...d, x: e.clientX, y: e.clientY } : d))
    const up = (e: PointerEvent) => {
      const sq = squareFromPoint(e.clientX, e.clientY)
      if (sq != null) place(sq, drag.sym, drag.from)
      else if (drag.from != null) remove(drag.from)
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [drag, place, remove])

  const onTrayPointerDown = (sym: Sym, e: React.PointerEvent) => {
    if (phase !== 'rebuild') return
    e.preventDefault()
    setSelected(sym)
    setDrag({ sym, from: null, x: e.clientX, y: e.clientY })
  }
  const onSquarePointerDown = (sq: number, e: React.PointerEvent) => {
    if (phase !== 'rebuild') return
    const s = guess.get(sq)
    if (s) {
      e.preventDefault()
      setDrag({ sym: s, from: sq, x: e.clientX, y: e.clientY })
    }
  }
  const onSquareClick = (sq: number) => {
    if (phase !== 'rebuild' || drag) return
    if (selected && tray.some(([s]) => s === selected)) {
      place(sq, selected, null)
      if ((tray.find(([s]) => s === selected)?.[1] ?? 0) <= 1) setSelected(null)
    } else if (guess.has(sq)) remove(sq)
  }

  // --- keyboard on the board grid ---
  const onBoardKey = (e: React.KeyboardEvent) => {
    if (phase !== 'rebuild') return
    const f = cursor % 8
    const r = Math.floor(cursor / 8)
    let n = cursor
    if (e.key === 'ArrowLeft') n = r * 8 + Math.max(0, f - 1)
    else if (e.key === 'ArrowRight') n = r * 8 + Math.min(7, f + 1)
    else if (e.key === 'ArrowUp') n = Math.min(7, r + 1) * 8 + f
    else if (e.key === 'ArrowDown') n = Math.max(0, r - 1) * 8 + f
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (selected && tray.some(([s]) => s === selected)) place(cursor, selected, null)
      else if (guess.has(cursor)) {
        setSelected(guess.get(cursor)!)
        remove(cursor)
      }
      return
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      remove(cursor)
      return
    } else return
    e.preventDefault()
    setCursor(n)
    const s = guess.get(n)
    setAnnounce(`${squareName(n)}${s ? `, ${pieceName(s)}` : ', empty'}`)
  }

  const result = phase === 'scored' ? score(target, guess) : null
  const marks = useMemo(() => {
    if (phase !== 'scored') return undefined
    const m = new Map<number, 'correct' | 'wrong' | 'missing'>()
    for (const [sq, s] of guess) m.set(sq, target.get(sq) === s ? 'correct' : 'wrong')
    for (const [sq] of target) if (!m.has(sq)) m.set(sq, 'missing')
    return m
  }, [phase, guess, target])

  const finish = () => {
    setPhase('scored')
    const r = score(target, guess)
    setAnnounce(`You placed ${r.correct} of ${r.total} pieces correctly, ${r.pct.toFixed(0)} percent. This was a ${revealType} position.`)
  }

  return (
    <Section id="test" eyebrow="The wow moment" title="Test your brain vs. AI" intro="You get the same deal the chess masters got: five seconds, then rebuild the board from memory. Choose a real position, a scrambled one, or let us surprise you. Nothing is stored or sent unless you choose to add your score to the anonymous study afterwards.">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,520px)_1fr]">
        <div>
          <div ref={boardRef} className="relative select-none touch-none" tabIndex={phase === 'rebuild' ? 0 : -1} role="application" aria-roledescription="chess board" aria-label="Chess board. Use arrow keys to move, Enter to place or pick up, Backspace to remove." onKeyDown={onBoardKey} onFocus={() => phase === 'rebuild' && setAnnounce(`Board focused at ${squareName(cursor)}.`)}>
            <Board
              placement={phase === 'show' ? target : phase === 'scored' ? target : guess}
              showPieces={phase !== 'idle' && phase !== 'countdown'}
              marks={marks}
              cursor={phase === 'rebuild' ? cursor : null}
              onSquare={onSquareClick}
              onSquarePointerDown={onSquarePointerDown}
              label={phase === 'show' ? 'Memorise this board' : phase === 'scored' ? 'The correct board' : 'Your board'}
              animatePieces={phase === 'show'}
            />
            {phase === 'scored' && (
              <svg viewBox="0 0 8 8" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                {[...guess.entries()].filter(([sq, s]) => target.get(sq) !== s).map(([sq, s]) => (
                  <Piece key={sq} sym={s} x={sq % 8} y={7 - Math.floor(sq / 8)} opacity={0.35} />
                ))}
              </svg>
            )}
            <AnimatePresence>
              {(phase === 'idle' || phase === 'countdown') && (
                <motion.div key="overlay" className="absolute inset-0 flex items-center justify-center rounded-[10px] bg-ink-900/70 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className="display text-3xl text-ivory-50">{phase === 'countdown' ? 'Ready…' : 'Pick a board to begin'}</p>
                </motion.div>
              )}
            </AnimatePresence>
            {phase === 'show' && (
              <div className="absolute -right-3 -top-3 flex h-12 w-12 items-center justify-center rounded-full bg-gold-400 font-semibold text-ink-900 shadow-lg" aria-hidden="true">
                {secondsLeft}
              </div>
            )}
          </div>
          <p className="sr-only" aria-live="polite" role="status">{announce}</p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {phase === 'idle' || phase === 'scored' ? (
              <>
                <button className="btn-primary" onClick={() => start('real')}>Real game board</button>
                <button className="btn-ghost" onClick={() => start('random')}>Scrambled board</button>
                <button className="btn-ghost" onClick={() => start('surprise')}>Surprise me</button>
              </>
            ) : phase === 'rebuild' ? (
              <>
                <button className="btn-primary" onClick={finish}>Check my memory ({guess.size}/{allPieces.length} placed)</button>
                <button className="btn-ghost" onClick={() => setGuess(new Map())}>Clear</button>
              </>
            ) : null}
          </div>
        </div>

        <div className="space-y-6">
          {phase === 'rebuild' && (
            <div className="card p-5">
              <div className="mb-3 flex items-baseline justify-between">
                <h3 className="display text-xl text-ivory-50">Piece tray</h3>
                <span className="text-sm text-ivory-500">drag, or click a piece then a square</span>
              </div>
              <ul className="flex flex-wrap gap-2" aria-label="Pieces still to place">
                {tray.map(([s, n]) => (
                  <li key={s}>
                    <button
                      className={`relative flex h-16 w-16 items-center justify-center rounded-xl border transition ${selected === s ? 'border-gold-400 bg-ink-600' : 'border-ivory-100/10 bg-ink-700 hover:border-ivory-100/40'}`}
                      onPointerDown={(e) => onTrayPointerDown(s, e)}
                      onClick={(e) => {
                        // pointer path already selected it in onPointerDown; keyboard (detail 0) toggles
                        if (e.detail === 0) setSelected((cur) => (cur === s ? null : s))
                        else setSelected(s)
                      }}
                      onKeyDown={(e) => e.key === 'Escape' && setSelected(null)}
                      aria-pressed={selected === s}
                      aria-label={`${pieceName(s)}, ${n} left${selected === s ? ', selected' : ''}`}
                    >
                      <svg viewBox="0 0 1 1" width={44} height={44} aria-hidden="true"><Piece sym={s} /></svg>
                      <span className="absolute -right-1 -top-1 rounded-full bg-wood-400 px-1.5 text-xs font-semibold text-ink-900">{n}</span>
                    </button>
                  </li>
                ))}
                {tray.length === 0 && <li className="text-sm text-ivory-300">All pieces placed. Check your memory!</li>}
              </ul>
              <p className="mt-3 text-xs text-ivory-500">Keyboard: Tab to a piece, Enter to pick it up, Tab to the board, arrow keys to move, Enter to drop. Backspace removes.</p>
            </div>
          )}

          {phase === 'show' && (
            <div className="card p-5">
              <h3 className="display text-xl text-ivory-50">Memorise it</h3>
              <p className="mt-2 text-ivory-300">{allPieces.length} pieces. Masters don't look at pieces one by one; they see familiar shapes. Try it: a castled king, a pawn chain, a rook on an open file.</p>
            </div>
          )}

          {(phase === 'idle') && (
            <div className="card p-5 prose-ivory">
              <h3 className="display text-xl text-ivory-50">How it works</h3>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-ivory-300">
                <li>The board appears for exactly five seconds.</li>
                <li>The pieces vanish. Rebuild the position from the tray.</li>
                <li>We score you the way we scored the AI: the share of pieces on exactly the right square.</li>
                <li>See where you land against the AI models and the published human results.</li>
              </ol>
            </div>
          )}

          {result && (
            <motion.div className="card p-5" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <p className="eyebrow">{revealType === 'real' ? 'That was a real game position' : 'That was a scrambled position'}{boardType !== revealType ? ' (surprise!)' : ''}</p>
              <p className="display mt-1 text-5xl text-ivory-50">
                {result.pct.toFixed(0)}% <span className="text-2xl text-ivory-500">({result.correct} of {result.total} pieces)</span>
              </p>
              <Comparison yours={result.pct} boardType={revealType} />
              <ShareCard yours={result.pct} correct={result.correct} total={result.total} boardType={revealType} />
              {STUDY_ENABLED && <StudyConsent key={`${pos.id}-${revealType}-${result.correct}`} positionId={pos.id} board={revealType} correct={result.correct} total={result.total} />}
              <p className="mt-4 text-xs text-ivory-500">Human figures: 5-second exposure, from Gobet &amp; Simon (1996) and Simon &amp; Chase (1973). AI figures: our experiment, clear images. One trial isn't a measurement, so take your number as a taste, not a verdict.</p>
            </motion.div>
          )}
        </div>
      </div>

      {drag && (
        <div className="pointer-events-none fixed z-50" style={{ left: drag.x - 28, top: drag.y - 28 }} aria-hidden="true">
          <svg viewBox="0 0 1 1" width={56} height={56} className="drop-shadow-2xl"><Piece sym={drag.sym} /></svg>
        </div>
      )}
    </Section>
  )
}

function drawCard(yours: number, correct: number, total: number, boardType: BoardType): HTMLCanvasElement {
  const W = 1200, H = 630
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#120f0c'; g.fillRect(0, 0, W, H)
  const grad = g.createRadialGradient(W * 0.85, -50, 50, W * 0.85, -50, 700)
  grad.addColorStop(0, 'rgba(197,139,76,.35)'); grad.addColorStop(1, 'rgba(197,139,76,0)')
  g.fillStyle = grad; g.fillRect(0, 0, W, H)
  g.fillStyle = '#e0b98a'; g.font = '600 22px Inter, system-ui, sans-serif'; g.fillText('THE GRANDMASTER TEST  ·  5 SECONDS, THEN REBUILD THE BOARD', 60, 70)
  g.fillStyle = '#fbf6ea'; g.font = '300 64px Fraunces, Georgia, serif'; g.fillText(boardType === 'real' ? 'Real game board' : 'Scrambled board', 60, 150)
  const rows: { name: string; pct: number | null; colour: string }[] = [
    { name: 'Me', pct: yours, colour: '#e9b949' },
    ...AI_MODELS.map((m) => ({ name: label(m.id), pct: (m.accuracy.clear?.[boardType].mean ?? 0) * 100, colour: colorFor(m.id) })),
    ...HUMAN_POINTS[boardType].slice(0, 3).map((h) => ({ name: `${h.group} (human)`, pct: h.pct, colour: '#9887ef' })),
  ].filter((r) => r.pct != null).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
  let y = 215
  for (const r of rows) {
    g.fillStyle = r.name === 'Me' ? '#e9b949' : '#d9c8a6'; g.font = `${r.name === 'Me' ? '600' : '400'} 26px Inter, system-ui, sans-serif`
    g.fillText(r.name, 60, y + 22)
    g.fillStyle = '#3a2f26'; g.fillRect(420, y, 600, 28)
    g.fillStyle = r.colour; g.fillRect(420, y, 6 * (r.pct ?? 0), 28)
    g.fillStyle = '#fbf6ea'; g.font = '600 26px Inter, system-ui, sans-serif'; g.textAlign = 'right'; g.fillText(`${(r.pct ?? 0).toFixed(0)}%`, 1130, y + 22); g.textAlign = 'left'
    y += 52
    if (y > 520) break
  }
  g.fillStyle = '#a99a7c'; g.font = '400 20px Inter, system-ui, sans-serif'
  g.fillText(`${correct} of ${total} pieces on the right square  ·  ${CONFIG.repo_url.replace('https://github.com/', 'github.com/')}`, 60, 590)
  return c
}

function ShareCard({ yours, correct, total, boardType }: { yours: number; correct: number; total: number; boardType: BoardType }) {
  const [msg, setMsg] = useState('')
  const download = () => {
    const c = drawCard(yours, correct, total, boardType)
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png'); a.download = `grandmaster-test-${yours.toFixed(0)}pct.png`; a.click()
    setMsg('Image downloaded.')
  }
  const share = async () => {
    const c = drawCard(yours, correct, total, boardType)
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/png'))
    const file = blob ? new File([blob], 'grandmaster-test.png', { type: 'image/png' }) : null
    const text = `I scored ${yours.toFixed(0)}% on the Grandmaster Test (${boardType === 'real' ? 'real' : 'scrambled'} board). Can you beat the AI?`
    try {
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text, title: CONFIG.title })
      else if (navigator.share) await navigator.share({ text, url: location.href, title: CONFIG.title })
      else { await navigator.clipboard.writeText(`${text} ${location.href}`); setMsg('Text copied to clipboard.') }
    } catch { /* user cancelled */ }
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
      <button type="button" className="btn-ghost px-4 py-1.5" onClick={download}>Download “me vs. AI” image</button>
      <button type="button" className="btn-ghost px-4 py-1.5" onClick={share}>Share</button>
      <span className="text-xs text-ivory-500" role="status">{msg}</span>
    </div>
  )
}

function StudyConsent({ positionId, board, correct, total }: { positionId: string; board: BoardType; correct: number; total: number }) {
  const [agree, setAgree] = useState(false)
  const [rating, setRating] = useState<Rating | ''>('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const send = async () => {
    setState('sending')
    try {
      await submitTrial({ position_id: positionId, board, correct, total, rating: rating || null })
      setState('done')
    } catch {
      setState('error')
    }
  }
  if (state === 'done') return <p className="mt-4 rounded-xl bg-ink-700/70 p-3 text-sm text-ivory-300" role="status">Thank you. Your score joined the anonymous pool; see the live comparison in the <a className="underline" href="#study">human study</a> section.</p>
  return (
    <fieldset className="mt-4 rounded-xl border border-ivory-100/10 p-4 text-sm">
      <legend className="px-1 text-ivory-300">Add this result to the anonymous study?</legend>
      <p className="text-xs text-ivory-500">Opt-in only. We would store exactly: board <strong className="text-ivory-300">{positionId}</strong>, type <strong className="text-ivory-300">{board === 'real' ? 'real' : 'scrambled'}</strong>, score <strong className="text-ivory-300">{correct}/{total}</strong>, the rating bracket you pick, and the time. No name, email, IP address or device details, and nothing you can be identified by. It cannot be withdrawn later because nothing links it to you.</p>
      <label className="mt-3 flex items-start gap-2 text-ivory-100">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 accent-gold-400" />
        <span>I understand and want to add my anonymous score.</span>
      </label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="text-ivory-300">Chess level <span className="text-ivory-500">(optional)</span>
          <select value={rating} onChange={(e) => setRating(e.target.value as Rating | '')} className="ml-2 rounded-full border border-ivory-100/15 bg-ink-700 px-3 py-1 text-ivory-100">
            <option value="">Prefer not to say</option>
            {(Object.keys(RATING_LABEL) as Rating[]).map((r) => <option key={r} value={r}>{RATING_LABEL[r]}</option>)}
          </select>
        </label>
        <button type="button" className="btn-primary px-4 py-1.5" disabled={!agree || state === 'sending'} onClick={send}>{state === 'sending' ? 'Sending…' : 'Add my score'}</button>
        {state === 'error' && <span role="alert" className="text-xs text-series-random">Could not send. Nothing was stored.</span>}
      </div>
    </fieldset>
  )
}

function Comparison({ yours, boardType }: { yours: number; boardType: BoardType }) {
  const rows: { name: string; pct: number | null; colour: string; kind: string }[] = [
    { name: 'You', pct: yours, colour: '#e9b949', kind: 'you' },
    ...AI_MODELS.map((m) => ({ name: `${label(m.id)} (AI)`, pct: (m.accuracy.clear?.[boardType].mean ?? 0) * 100, colour: colorFor(m.id), kind: 'ai' })),
    ...HUMAN_POINTS[boardType].map((h) => ({ name: `${h.group} (human)`, pct: h.pct, colour: '#9887ef', kind: 'human' })),
  ].filter((r) => r.pct != null)
  rows.sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))
  return (
    <div className="mt-5">
      <ul className="space-y-2" aria-label="Your score compared with AI models and published human results">
        {rows.map((r) => (
          <li key={r.name} className="grid grid-cols-[9rem_1fr_3.5rem] items-center gap-3 text-sm">
            <span className={r.kind === 'you' ? 'font-semibold text-gold-400' : 'text-ivory-300'}>{r.name}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-ink-600">
              <motion.span className="block h-full rounded-full" style={{ background: r.colour }} initial={{ width: 0 }} animate={{ width: `${r.pct}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
            </span>
            <span className="tabular-nums text-right text-ivory-100">{r.pct!.toFixed(0)}%</span>
          </li>
        ))}
      </ul>
      {!HAS_AI && <p className="mt-3 text-xs text-wood-300">AI rows appear once the model runs are complete.</p>}
    </div>
  )
}
