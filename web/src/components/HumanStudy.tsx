import { useEffect, useState } from 'react'
import { CartesianGrid, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts'
import { AI_MODELS, POSITIONS, label, pct } from '../lib/data'
import { STUDY_ENABLED, fetchStats, type BoardStat, type OverallStat } from '../lib/study'
import { DataTable, Section } from './Section'

const MIN_N = 5
const REFRESH_MS = 30_000

export function HumanStudy() {
  const [boards, setBoards] = useState<BoardStat[]>([])
  const [overall, setOverall] = useState<OverallStat[]>([])
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [updated, setUpdated] = useState<Date | null>(null)

  useEffect(() => {
    if (!STUDY_ENABLED) return
    let alive = true
    const load = () =>
      fetchStats()
        .then((s) => { if (!alive) return; setBoards(s.boards); setOverall(s.overall); setState('ok'); setUpdated(new Date()) })
        .catch(() => alive && setState('error'))
    load()
    const t = setInterval(load, REFRESH_MS)
    return () => { alive = false; clearInterval(t) }
  }, [])

  if (!STUDY_ENABLED) return null
  const m = AI_MODELS[0]
  const total = overall.reduce((a, o) => a + o.n, 0)
  const ov = (b: 'real' | 'random') => overall.find((o) => o.board === b)
  const points = boards
    .filter((b) => b.n >= MIN_N)
    .map((b) => ({ ...b, idx: POSITIONS.findIndex((p) => p.id === b.position_id), label: `${b.position_id} ${b.board === 'real' ? 'real' : 'scrambled'}`, fill: b.board === 'real' ? '#338ced' : '#e76624' }))

  return (
    <Section id="study" eyebrow="Live human study" title="Visitors vs. AI, board by board" intro="Everyone who takes the brain test above can add their score to an anonymous pool: just the board, the board type, the score and an optional rating bracket. Nothing else is stored. The chart updates as results arrive." wide>
      <div className="card p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-sm text-ivory-300">
            <strong className="display text-2xl text-ivory-50">{total}</strong> trials so far
            {ov('real') && <> · real boards: humans {ov('real')!.mean_pct.toFixed(0)}% (n = {ov('real')!.n}){m && <> vs. {label(m.id)} {pct(m.accuracy.clear?.real.mean)}</>}</>}
            {ov('random') && <> · scrambled: humans {ov('random')!.mean_pct.toFixed(0)}% (n = {ov('random')!.n}){m && <> vs. {label(m.id)} {pct(m.accuracy.clear?.random.mean)}</>}</>}
          </p>
          <p className="text-xs text-ivory-500" aria-live="polite">{state === 'error' ? 'Could not reach the study database.' : updated ? `Updated ${updated.toLocaleTimeString()}` : 'Loading…'}</p>
        </div>
        {points.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-ivory-100/15 p-6 text-center text-sm text-ivory-500">Per-board comparisons appear once a board has at least {MIN_N} human trials. Take the test above to add yours.</p>
        ) : (
          <>
            <div className="mt-4 h-72" role="img" aria-label="Scatter chart: mean human score per board against position number, blue for real boards and orange for scrambled; the dashed lines are the AI's averages. Data table below.">
              <ResponsiveContainer>
                <ScatterChart margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="var(--grid-line)" />
                  <XAxis dataKey="idx" type="number" name="Position" domain={[0, POSITIONS.length - 1]} tick={{ fill: 'var(--color-ivory-500)', fontSize: 12 }} tickFormatter={(v) => POSITIONS[v]?.id ?? ''} axisLine={false} tickLine={false} />
                  <YAxis dataKey="mean_pct" type="number" domain={[0, 100]} unit="%" tick={{ fill: 'var(--color-ivory-500)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <ZAxis dataKey="n" range={[40, 200]} name="trials" />
                  <Tooltip contentStyle={{ background: 'var(--color-ink-800)', border: '1px solid var(--hair-line)', borderRadius: 10, color: 'var(--color-ivory-100)', fontSize: 13 }} formatter={(v, name) => (name === 'Position' ? POSITIONS[Number(v)]?.id : v)} />
                  {m && <ReferenceLine y={(m.accuracy.clear?.real.mean ?? 0) * 100} stroke="#338ced" strokeDasharray="4 4" label={{ value: `${label(m.id)} real`, fill: '#338ced', fontSize: 11, position: 'insideTopRight' }} />}
                  {m && <ReferenceLine y={(m.accuracy.clear?.random.mean ?? 0) * 100} stroke="#e76624" strokeDasharray="4 4" label={{ value: `${label(m.id)} scrambled`, fill: '#e76624', fontSize: 11, position: 'insideBottomRight' }} />}
                  <Scatter data={points} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <DataTable caption="Mean human score per board (boards with at least five trials)" columns={['Board', 'Type', 'Human trials', 'Human mean', m ? `${label(m.id)} (clear)` : 'AI']} rows={points.map((p) => [p.position_id, p.board === 'real' ? 'Real' : 'Scrambled', p.n, `${p.mean_pct.toFixed(0)}%`, m ? pct(m.accuracy.clear?.[p.board].mean) : '—'])} />
          </>
        )}
        <p className="mt-4 text-xs text-ivory-500">Human trials are single attempts by anonymous visitors on screens of every size, so treat them as a crowd-sourced sketch, not a controlled study. The AI numbers are the per-board means from the experiment, clear images.</p>
      </div>
    </Section>
  )
}
