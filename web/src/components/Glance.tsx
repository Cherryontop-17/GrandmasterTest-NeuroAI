import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useId, useMemo, useState } from 'react'
import { chunks, parseFen, pieceName, squareName, type Placement, type Sym } from '../lib/chess'
import { AI_MODELS, CONDS, COND_LABEL, POSITIONS, RECON, TYPICALITY, label, type Cond } from '../lib/data'
import { Board, Piece } from './Board'
import { Section } from './Section'

type BoardType = 'real' | 'random'

interface Move { sym: Sym; from: number; to: number; towardTypical: boolean }

/** Pair each wrong AI placement with a missed true piece of the same kind (nearest first). */
function moves(target: Placement, pred: Placement): Move[] {
  const missed = [...target.entries()].filter(([sq, s]) => pred.get(sq) !== s)
  const extra = [...pred.entries()].filter(([sq, s]) => target.get(sq) !== s)
  const out: Move[] = []
  const used = new Set<number>()
  for (const [to, s] of extra) {
    let best: number | null = null
    let bestD = Infinity
    for (const [from, t] of missed) {
      if (t !== s || used.has(from)) continue
      const d = Math.max(Math.abs((from % 8) - (to % 8)), Math.abs(Math.floor(from / 8) - Math.floor(to / 8)))
      if (d < bestD) {
        bestD = d
        best = from
      }
    }
    if (best != null) {
      used.add(best)
      const typ = TYPICALITY[s]
      out.push({ sym: s, from: best, to, towardTypical: typ ? typ[to] > typ[best] : false })
    }
  }
  return out
}

const cx = (sq: number) => (sq % 8) + 0.5
const cy = (sq: number) => 7 - Math.floor(sq / 8) + 0.5

export function Glance() {
  const reduce = useReducedMotion()
  const uid = useId()
  const [idx, setIdx] = useState(0)
  const [boardType, setBoardType] = useState<BoardType>('real')
  const [model, setModel] = useState(AI_MODELS[0]?.id ?? '')
  const [level, setLevel] = useState(0)
  const [xray, setXray] = useState(false)
  const cond: Cond = CONDS[level]
  const pos = POSITIONS[idx]
  const target = useMemo(() => parseFen(boardType === 'real' ? pos.real : pos.random), [pos, boardType])
  const fen = RECON[model]?.[`${pos.id}|${boardType}|${cond}`] ?? null
  const pred = useMemo(() => (fen ? parseFen(fen) : new Map<number, Sym>()), [fen])

  const correct = [...target.entries()].filter(([sq, s]) => pred.get(sq) === s).length
  const mv = useMemo(() => moves(target, pred), [target, pred])
  const toward = mv.filter((m) => m.towardTypical)
  const unmatched = [...pred.entries()].filter(([sq, s]) => target.get(sq) !== s && !mv.some((m) => m.to === sq))

  const trueMarks = new Map<number, 'correct' | 'missing'>()
  for (const [sq, s] of target) trueMarks.set(sq, pred.get(sq) === s ? 'correct' : 'missing')
  // chunk X-ray: groups of same-colour pieces linked by defence; a group is "recalled as a unit" if every piece is right, "lost as a unit" if none is
  const groups = useMemo(() => chunks(target), [target])
  const CHUNK_COLOURS = ['#00a888', '#d28e05', '#9887ef', '#e24d8b', '#338ced', '#0aac23', '#eb6263', '#e76624']
  const xrayHighlights = new Map<number, string>()
  const groupStatus = groups.map((g) => {
    const ok = g.filter((sq) => pred.get(sq) === target.get(sq)).length
    return ok === g.length ? 'unit' : ok === 0 ? 'lost' : 'partial'
  })
  if (xray) groups.forEach((g, i) => g.forEach((sq) => xrayHighlights.set(sq, CHUNK_COLOURS[i % CHUNK_COLOURS.length] + (((sq % 8) + Math.floor(sq / 8)) % 2 === 0 ? 'cc' : '99'))))
  const units = groupStatus.filter((x) => x === 'unit').length
  const lost = groupStatus.filter((x) => x === 'lost').length
  const partial = groupStatus.filter((x) => x === 'partial').length
  const aiMarks = new Map<number, 'correct' | 'wrong'>()
  for (const [sq, s] of pred) aiMarks.set(sq, target.get(sq) === s ? 'correct' : 'wrong')

  const summary = fen
    ? `${label(model)} on ${COND_LABEL[cond].toLowerCase()} image of ${pos.id} (${boardType === 'real' ? 'real game' : 'scrambled'} board): ${correct} of ${target.size} pieces on the right square. ${mv.length} pieces moved, ${toward.length} of them toward a more typical square${unmatched.length ? `, ${unmatched.length} invented` : ''}.`
    : `${label(model)} gave no readable answer for this image.`
  const moveText = mv.map((m) => `${pieceName(m.sym)} from ${squareName(m.from)} to ${squareName(m.to)}${m.towardTypical ? ' (more typical)' : ''}`).join('; ')

  const img = `boards/${cond}/${pos.id}_${boardType}.png`
  const transition = reduce ? { duration: 0 } : { duration: 0.35 }

  return (
    <Section id="glance" eyebrow="Glance slider" title="Watch one board blur, and watch the AI's memory bend" intro="Pick any board, drag the slider from a clear image to a heavy blur, and see what the model actually answered for that exact image. Nothing here is generated live: every reconstruction is the cached answer from the experiment." wide>
      <div className="card p-5 md:p-6">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor={`${uid}-pos`} className="eyebrow block">Position</label>
            <select id={`${uid}-pos`} value={idx} onChange={(e) => setIdx(Number(e.target.value))} className="mt-1 rounded-full border border-ivory-100/15 bg-ink-700 px-3 py-1.5 text-sm text-ivory-100">
              {POSITIONS.map((p, i) => <option key={p.id} value={i}>{p.id} · {p.n} pieces</option>)}
            </select>
          </div>
          <div role="radiogroup" aria-label="Board type" className="flex rounded-full border border-ivory-100/15 p-1 text-sm">
            {(['real', 'random'] as BoardType[]).map((t) => (
              <button key={t} role="radio" aria-checked={boardType === t} onClick={() => setBoardType(t)} className={`rounded-full px-3 py-1 transition ${boardType === t ? 'bg-ivory-100 text-ink-900' : 'text-ivory-300 hover:text-ivory-50'}`}>{t === 'real' ? 'Real game' : 'Scrambled'}</button>
            ))}
          </div>
          {AI_MODELS.length > 1 && (
            <div>
              <label htmlFor={`${uid}-model`} className="eyebrow block">Model</label>
              <select id={`${uid}-model`} value={model} onChange={(e) => setModel(e.target.value)} className="mt-1 rounded-full border border-ivory-100/15 bg-ink-700 px-3 py-1.5 text-sm text-ivory-100">
                {AI_MODELS.map((m) => <option key={m.id} value={m.id}>{label(m.id)}</option>)}
              </select>
            </div>
          )}
          <div className="min-w-56 flex-1">
            <label htmlFor={`${uid}-level`} className="eyebrow block">Glance quality: <span className="text-ivory-100 normal-case tracking-normal">{COND_LABEL[cond]}</span></label>
            <input id={`${uid}-level`} type="range" min={0} max={2} step={1} value={level} onChange={(e) => setLevel(Number(e.target.value))} aria-valuetext={COND_LABEL[cond]} className="mt-2 w-full accent-gold-400" list={`${uid}-ticks`} />
            <datalist id={`${uid}-ticks`}>{CONDS.map((c, i) => <option key={c} value={i} label={COND_LABEL[c]} />)}</datalist>
            <div className="flex justify-between text-xs text-ivory-500" aria-hidden="true">{CONDS.map((c) => <span key={c}>{COND_LABEL[c]}</span>)}</div>
          </div>
          <button type="button" onClick={() => setXray((x) => !x)} aria-pressed={xray} className={`rounded-full border px-4 py-1.5 text-sm transition ${xray ? 'border-gold-400 bg-gold-400 text-ink-900' : 'border-ivory-100/20 text-ivory-100 hover:border-gold-400'}`}>Chunk X-ray</button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-3">
          <figure>
            <figcaption className="mb-2 text-sm text-ivory-300">What the model was shown</figcaption>
            <div className="relative aspect-square overflow-hidden rounded-xl bg-ink-950">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.img key={img} src={img} alt={`${COND_LABEL[cond]} rendering of ${pos.id}, ${boardType === 'real' ? 'real game' : 'scrambled'} board, as sent to the model`} className="absolute inset-0 h-full w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={transition} loading="lazy" />
              </AnimatePresence>
            </div>
          </figure>
          <figure>
            <figcaption className="mb-2 text-sm text-ivory-300">The true board <span className="text-ivory-500">· {xray ? 'colour = chunk (pieces that guard each other)' : 'green = recalled, dashed blue = missed'}</span></figcaption>
            <Board placement={target} marks={trueMarks} highlights={xray ? xrayHighlights : undefined} label={xray ? `True board with ${groups.length} chunks highlighted` : 'True board'} coords />
            {xray && (
              <p className="mt-2 text-xs text-ivory-300" aria-live="polite">
                {groups.length} chunks of guarded pieces: <strong className="text-ivory-50">{units}</strong> recalled whole, <strong className="text-ivory-50">{partial}</strong> partly, <strong className="text-ivory-50">{lost}</strong> lost whole. A brain tends to keep or lose a chunk as one unit.
                <span className="sr-only"> {groups.map((g, i) => `Chunk ${i + 1}: ${g.map((sq) => `${pieceName(target.get(sq)!)} ${squareName(sq)}`).join(', ')}, ${groupStatus[i] === 'unit' ? 'all recalled' : groupStatus[i] === 'lost' ? 'none recalled' : 'partly recalled'}.`).join(' ')}</span>
              </p>
            )}
          </figure>
          <figure>
            <figcaption className="mb-2 text-sm text-ivory-300">What the model answered <span className="text-ivory-500">· red = wrong square, gold arrow = moved to a more typical square</span></figcaption>
            {fen ? (
              <Board placement={pred} marks={aiMarks} label={`${label(model)} reconstruction`} coords animatePieces={!reduce}>
                <defs>
                  <marker id={`${uid}-gold`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#e9b949" /></marker>
                  <marker id={`${uid}-grey`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#d9c8a6" /></marker>
                </defs>
                {mv.map((m) => (
                  <g key={`${m.from}-${m.to}`} pointerEvents="none">
                    <Piece sym={m.sym} x={m.from % 8} y={7 - Math.floor(m.from / 8)} opacity={0.3} />
                    <motion.line x1={cx(m.from)} y1={cy(m.from)} x2={cx(m.to)} y2={cy(m.to)} stroke={m.towardTypical ? '#e9b949' : '#d9c8a6'} strokeWidth={0.08} strokeDasharray={m.towardTypical ? undefined : '0.15 0.1'} markerEnd={`url(#${uid}-${m.towardTypical ? 'gold' : 'grey'})`} initial={reduce ? false : { pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={reduce ? { duration: 0 } : { duration: 0.5, delay: 0.15 }} />
                  </g>
                ))}
              </Board>
            ) : (
              <div className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-ivory-100/15 p-6 text-center text-sm text-ivory-500">No readable answer for this image</div>
            )}
          </figure>
        </div>

        <p className="mt-5 text-sm text-ivory-300" aria-live="polite" aria-atomic="true">
          <strong className="text-ivory-50">{correct} / {target.size}</strong> pieces recalled · {mv.length} moved{mv.length > 0 && <>, <strong className="text-gold-400">{toward.length}</strong> toward a more typical square</>}{unmatched.length > 0 && <>, {unmatched.length} invented</>}.
          <span className="sr-only"> {summary} {moveText && `Moves: ${moveText}.`}</span>
        </p>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-ivory-500 hover:text-ivory-100">Raw answer and move list</summary>
          <p className="mt-2 break-all font-mono text-xs text-ivory-300">{fen ?? '—'}</p>
          {mv.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-ivory-300">{mv.map((m) => <li key={`${m.from}-${m.to}`}>{pieceName(m.sym)}: {squareName(m.from)} → {squareName(m.to)}{m.towardTypical && <span className="text-gold-400"> (more typical square)</span>}</li>)}</ul>}
        </details>
      </div>
    </Section>
  )
}
