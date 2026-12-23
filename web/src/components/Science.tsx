import { motion, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { parseFen } from '../lib/chess'
import { Board } from './Board'
import { Section } from './Section'

// A typical middle-game position with recognizable chunks.
const FEN = 'r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1'
const CHUNKS: { name: string; squares: string[]; blurb: string }[] = [
  { name: 'Castled king', squares: ['g1', 'f1', 'f2', 'g2', 'h2'], blurb: 'King tucked behind three pawns with a rook beside it. A master stores this as one unit, not five pieces.' },
  { name: 'Pawn chain', squares: ['d4', 'e3', 'f2'], blurb: 'Pawns protecting each other diagonally. One familiar shape.' },
  { name: 'Developed knights', squares: ['c3', 'f3'], blurb: 'Knights on their natural squares. So common that you barely need to look.' },
  { name: 'Mirror: Black\'s castle', squares: ['g8', 'f8', 'f7', 'g7', 'h7'], blurb: 'The same chunk, mirrored. Experts recognize it instantly.' },
]
const sq = (n: string) => 'abcdefgh'.indexOf(n[0]) + (Number(n[1]) - 1) * 8

export function Science() {
  const reduce = useReducedMotion()
  const [active, setActive] = useState(0)
  const placement = useMemo(() => parseFen(FEN), [])
  useEffect(() => {
    if (reduce) return
    const t = setInterval(() => setActive((a) => (a + 1) % CHUNKS.length), 3200)
    return () => clearInterval(t)
  }, [reduce])
  const highlights = new Map<number, string>()
  for (const s of CHUNKS[active].squares) highlights.set(sq(s), ((sq(s) % 8) + Math.floor(sq(s) / 8)) % 2 === 0 ? '#d79a3c' : '#f2c56b')

  return (
    <Section id="science" eyebrow="The science" title="Experts don't remember more. They remember in chunks." intro="A chess master's short-term memory holds about as many items as yours, roughly seven. The difference is what counts as an item. Where a beginner sees twenty-five separate pieces, a master sees five or six familiar patterns: a castled king, a pawn chain, a knight outpost. Chase and Simon called these chunks.">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div className="mx-auto w-full max-w-[460px]">
          <Board placement={placement} highlights={highlights} label={`Example position with the chunk "${CHUNKS[active].name}" highlighted`} />
        </div>
        <div>
          <ul className="space-y-3" aria-label="Examples of chunks">
            {CHUNKS.map((c, i) => (
              <li key={c.name}>
                <button
                  onClick={() => setActive(i)}
                  aria-pressed={i === active}
                  className={`w-full rounded-xl border p-4 text-left transition ${i === active ? 'border-gold-400/70 bg-ink-700' : 'border-ivory-100/10 bg-ink-800/60 hover:border-ivory-100/30'}`}
                >
                  <span className="display text-lg text-ivory-50">{c.name}</span>
                  <span className="mt-1 block text-sm text-ivory-300">{c.blurb}</span>
                </button>
              </li>
            ))}
          </ul>
          <motion.div className="prose-ivory mt-8 space-y-4" initial={reduce ? false : { opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}>
            <p><strong className="text-ivory-50">Why random boards break the trick.</strong> Scramble the pieces and the chunks disappear. Now the master has to store pieces one at a time, like everyone else. That's why their advantage shrinks to almost nothing, and it's the strongest evidence that expert memory is built from learned patterns, not a bigger memory.</p>
            <p><strong className="text-ivory-50">The tell-tale error.</strong> People also “normalize” random boards: when they misplace a piece, they tend to put it where it usually belongs in real games. Their memory is filling gaps with expectations.</p>
            <p><strong className="text-ivory-50">Our question.</strong> Modern vision models learned from millions of images, chess diagrams included. If they have chunk-like priors, they should read real boards better than scrambled ones, especially when the image is too blurry to see every piece, and their mistakes should drift toward typical squares. If they don't, they're seeing the board very differently from a brain.</p>
          </motion.div>
        </div>
      </div>
    </Section>
  )
}
