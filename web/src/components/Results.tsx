import { useState } from 'react'
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, ErrorBar, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AI_MODELS, CONDS, COND_LABEL, HAS_AI, HEATMAPS, HUMAN, RESULTS, colorFor, label, modelName, pct, pp, type Cond } from '../lib/data'
import { DataTable, Section } from './Section'

const GRID = 'var(--grid-line)'
const TICK = { fill: 'var(--color-ivory-500)', fontSize: 12 }
const tooltipStyle = { background: 'var(--color-ink-800)', border: '1px solid var(--hair-line)', borderRadius: 10, color: 'var(--color-ivory-100)', fontSize: 13 }

export function Results() {
  return (
    <Section id="results" eyebrow="Results" title="What the AI remembered" intro={`Each of ${RESULTS.n_positions} real positions was paired with a scrambled twin built from the same pieces, rendered at three levels of degradation, and shown to every model with the same prompt at temperature 0. Score = share of pieces placed on exactly the right square. Error bars are 95% bootstrap confidence intervals over positions.`} wide>
      {!HAS_AI && <PendingBanner />}
      <div className="grid gap-8 xl:grid-cols-2">
        <AccuracyChart />
        <GapChart />
      </div>
      <div className="mt-8 grid gap-8 xl:grid-cols-[1.2fr_1fr]">
        <Normalization />
        <HumanPanel />
      </div>
      {HAS_AI && <div className="mt-8"><ChunkPanel /></div>}
    </Section>
  )
}

function PendingBanner() {
  return (
    <div className="card mb-8 border-gold-400/40 p-5" role="note">
      <p className="display text-xl text-gold-400">Model results coming soon</p>
      <p className="mt-1 text-ivory-300">The positions, images and baselines are complete; the AI bars appear here once the model runs finish.</p>
    </div>
  )
}

function AccuracyChart() {
  const [cond, setCond] = useState<Cond>('clear')
  const data = RESULTS.models
    .filter((m) => m.accuracy[cond])
    .map((m) => {
      const a = m.accuracy[cond]!
      return {
        name: label(m.id),
        real: (a.real.mean ?? 0) * 100,
        realErr: [((a.real.mean ?? 0) - (a.real.lo ?? 0)) * 100, ((a.real.hi ?? 0) - (a.real.mean ?? 0)) * 100],
        random: (a.random.mean ?? 0) * 100,
        randomErr: [((a.random.mean ?? 0) - (a.random.lo ?? 0)) * 100, ((a.random.hi ?? 0) - (a.random.mean ?? 0)) * 100],
      }
    })
  return (
    <figure className="card p-5">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="display text-xl text-ivory-50">Recall accuracy, real vs. scrambled</h3>
          <p className="text-sm text-ivory-500">Pieces on the correct square (%)</p>
        </div>
        <CondTabs cond={cond} setCond={setCond} />
      </figcaption>
      <div className="h-80" role="img" aria-label={`Bar chart of recall accuracy per model, ${COND_LABEL[cond]} condition. Data table below.`}>
        <ResponsiveContainer>
          <BarChart accessibilityLayer={false} data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} barGap={4}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="name" tick={TICK} axisLine={false} tickLine={false} interval={0} />
            <YAxis domain={[0, 100]} tick={TICK} axisLine={false} tickLine={false} unit="%" />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--cursor-fill)' }} formatter={(v) => `${Number(v).toFixed(1)}%`} />
            <Legend wrapperStyle={{ color: '#d9c8a6', fontSize: 13 }} />
            <Bar dataKey="real" name="Real game boards" fill="#338ced" radius={[4, 4, 0, 0]}>
              <ErrorBar dataKey="realErr" width={4} stroke="#f3e9d2" strokeWidth={1} />
            </Bar>
            <Bar dataKey="random" name="Scrambled boards" fill="#e76624" radius={[4, 4, 0, 0]}>
              <ErrorBar dataKey="randomErr" width={4} stroke="#f3e9d2" strokeWidth={1} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DataTable caption={`Recall accuracy by model, ${COND_LABEL[cond]} condition`} columns={['Model', 'Real (95% CI)', 'Scrambled (95% CI)']} rows={RESULTS.models.filter((m) => m.accuracy[cond]).map((m) => { const a = m.accuracy[cond]!; return [label(m.id), `${pct(a.real.mean, 1)} (${pct(a.real.lo, 1)}–${pct(a.real.hi, 1)})`, `${pct(a.random.mean, 1)} (${pct(a.random.lo, 1)}–${pct(a.random.hi, 1)})`] })} />
    </figure>
  )
}

function CondTabs({ cond, setCond }: { cond: Cond; setCond: (c: Cond) => void }) {
  return (
    <div role="tablist" aria-label="Image degradation level" className="flex rounded-full border border-ivory-100/15 p-1 text-sm">
      {CONDS.map((c) => (
        <button key={c} role="tab" aria-selected={cond === c} onClick={() => setCond(c)} className={`rounded-full px-3 py-1 transition ${cond === c ? 'bg-ivory-100 text-ink-900' : 'text-ivory-300 hover:text-ivory-50'}`}>
          {COND_LABEL[c]}
        </button>
      ))}
    </div>
  )
}

function GapChart() {
  const models = RESULTS.models.filter((m) => Object.keys(m.gap).length)
  const data = CONDS.map((c) => {
    const row: Record<string, unknown> = { cond: COND_LABEL[c] }
    for (const m of models) {
      const g = m.gap[c]
      if (g) {
        row[m.id] = (g.mean ?? 0) * 100
        row[`${m.id}_ci`] = [(g.lo ?? 0) * 100, (g.hi ?? 0) * 100]
      }
    }
    return row
  })
  return (
    <figure className="card p-5">
      <figcaption className="mb-3">
        <h3 className="display text-xl text-ivory-50">The chunking gap as the image degrades</h3>
        <p className="text-sm text-ivory-500">Real minus scrambled accuracy, percentage points. Shaded bands: 95% CI of the paired difference.</p>
      </figcaption>
      <div className="h-80" role="img" aria-label="Line chart of the chunking gap per model across clear, medium and heavy blur. Data table below.">
        <ResponsiveContainer>
          <ComposedChart accessibilityLayer={false} data={data} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="cond" tick={TICK} axisLine={false} tickLine={false} />
            <YAxis tick={TICK} axisLine={false} tickLine={false} unit=" pp" />
            <Tooltip contentStyle={tooltipStyle} formatter={(v, name) => (Array.isArray(v) ? [`${v[0].toFixed(1)} to ${v[1].toFixed(1)} pp`, `${name} 95% CI`] : [`${Number(v).toFixed(1)} pp`, name])} />
            <Legend wrapperStyle={{ color: '#d9c8a6', fontSize: 13 }} />
            {models.map((m) => (
              <Area key={`${m.id}a`} dataKey={`${m.id}_ci`} name={`${label(m.id)} CI`} stroke="none" fill={colorFor(m.id)} fillOpacity={0.15} legendType="none" tooltipType="none" />
            ))}
            {models.map((m) => (
              <Line key={m.id} dataKey={m.id} name={label(m.id)} stroke={colorFor(m.id)} strokeWidth={2.5} dot={{ r: 5, strokeWidth: 2, fill: '#1b1612' }} />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 space-y-1 text-sm text-ivory-300">
        {AI_MODELS.map((m) => (
          <li key={m.id}>
            <span className="font-medium text-ivory-50">{label(m.id)}:</span> gap {pp(m.gap.clear?.mean)} clear → {pp(m.gap.heavy?.mean)} heavy
            {m.gap_trend && <> (change {pp(m.gap_trend.mean)}, 95% CI {pp(m.gap_trend.lo)} to {pp(m.gap_trend.hi)}{m.gap_trend.wilcoxon_p != null && `, Wilcoxon p = ${m.gap_trend.wilcoxon_p < 0.001 ? '< 0.001' : m.gap_trend.wilcoxon_p.toFixed(3)}`})</>}
          </li>
        ))}
      </ul>
      <DataTable caption="Chunking gap by condition" columns={['Model', ...CONDS.map((c) => `${COND_LABEL[c]} gap (95% CI)`)]} rows={models.map((m) => [label(m.id), ...CONDS.map((c) => { const g = m.gap[c]; return g ? `${pp(g.mean)} (${pp(g.lo)} to ${pp(g.hi)})${g.wilcoxon_p != null ? `, p=${g.wilcoxon_p < 0.001 ? '<0.001' : g.wilcoxon_p.toFixed(3)}` : ''}` : '—' })])} />
    </figure>
  )
}

const PIECES: [string, string][] = [['K', 'White king'], ['Q', 'White queen'], ['R', 'White rook'], ['B', 'White bishop'], ['N', 'White knight'], ['P', 'White pawn'], ['k', 'Black king'], ['q', 'Black queen'], ['r', 'Black rook'], ['b', 'Black bishop'], ['n', 'Black knight'], ['p', 'Black pawn']]

function Normalization() {
  const [piece, setPiece] = useState('K')
  const [model, setModel] = useState(AI_MODELS[0]?.id ?? '')
  const [cond, setCond] = useState<Cond>('heavy')
  const freq = HEATMAPS.frequency[piece]
  const wrong = HEATMAPS.models[model]?.[piece]
  const m = RESULTS.models.find((x) => x.id === model)
  const n = m?.normalization[cond]
  return (
    <figure className="card p-5">
      <figcaption className="mb-3">
        <h3 className="display text-xl text-ivory-50">Normalization: where do the mistakes land?</h3>
        <p className="text-sm text-ivory-500">Left: where this piece usually stands in real games (Lichess, {RESULTS.n_positions > 0 ? 'middle-game positions' : ''}). Right: where the AI wrongly put it when the board was scrambled. Darker = more often.</p>
      </figcaption>
      <div className="mb-4 flex flex-wrap gap-2">
        <select aria-label="Piece" value={piece} onChange={(e) => setPiece(e.target.value)} className="rounded-full border border-ivory-100/15 bg-ink-700 px-3 py-1 text-sm text-ivory-100">
          {PIECES.map(([s, nm]) => <option key={s} value={s}>{nm}</option>)}
        </select>
        {AI_MODELS.length > 1 && (
          <select aria-label="Model" value={model} onChange={(e) => setModel(e.target.value)} className="rounded-full border border-ivory-100/15 bg-ink-700 px-3 py-1 text-sm text-ivory-100">
            {AI_MODELS.map((x) => <option key={x.id} value={x.id}>{label(x.id)}</option>)}
          </select>
        )}
        <CondTabs cond={cond} setCond={setCond} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Heat grid={freq} title="Typical squares in real games" />
        {wrong ? <Heat grid={wrong} title={`${label(model)}: wrong placements on scrambled boards`} /> : <div className="flex items-center justify-center rounded-xl border border-dashed border-ivory-100/15 p-6 text-center text-sm text-ivory-500">AI heatmap appears after the model runs</div>}
      </div>
      {n ? (
        <p className="mt-4 text-sm text-ivory-300">
          On scrambled boards ({COND_LABEL[cond].toLowerCase()}), {label(model)}'s wrong placements landed on squares with a mean “typicality” of <strong className="text-ivory-50">{n.mean != null ? n.mean.toFixed(2) : '—'}</strong> (95% CI {n.lo?.toFixed(2)}–{n.hi?.toFixed(2)}), where 1.0 is the most typical square for that piece and the scrambled boards themselves average {n.chance.toFixed(2)}. {n.t_p != null && <>One-sample t-test vs. chance: p {n.t_p < 0.001 ? '< 0.001' : `= ${n.t_p.toFixed(3)}`}.</>} {n.top_quartile_share != null && <>{(n.top_quartile_share * 100).toFixed(0)}% of errors fell in the top quarter of typical squares (chance 25%), n = {n.n_wrong_placements} wrong placements.</>}
        </p>
      ) : (
        <p className="mt-4 text-sm text-ivory-500">Humans normalize random boards toward typical squares. This panel tests whether the AI does the same.</p>
      )}
      <DataTable caption={`Normalization statistics on scrambled boards (${COND_LABEL[cond]})`} columns={['Model', 'Mean typicality of errors (95% CI)', 'Chance', 'p', 'Top-quartile share']} rows={RESULTS.models.filter((x) => x.normalization[cond]).map((x) => { const v = x.normalization[cond]!; return [label(x.id), `${v.mean?.toFixed(3)} (${v.lo?.toFixed(3)}–${v.hi?.toFixed(3)})`, v.chance.toFixed(3), v.t_p == null ? '—' : v.t_p < 0.001 ? '<0.001' : v.t_p.toFixed(3), v.top_quartile_share == null ? '—' : `${(v.top_quartile_share * 100).toFixed(0)}%`] })} />
    </figure>
  )
}

function ChunkPanel() {
  const [cond, setCond] = useState<Cond>('clear')
  const models = RESULTS.models.filter((m) => m.id !== 'baseline_random' && m.chunks?.[cond]?.real)
  const data = models.map((m) => {
    const c = m.chunks![cond]!.real!
    return {
      name: label(m.id),
      chunked: (c.chunked.mean ?? 0) * 100,
      chunkedErr: [((c.chunked.mean ?? 0) - (c.chunked.lo ?? 0)) * 100, ((c.chunked.hi ?? 0) - (c.chunked.mean ?? 0)) * 100],
      isolated: (c.isolated.mean ?? 0) * 100,
      isolatedErr: [((c.isolated.mean ?? 0) - (c.isolated.lo ?? 0)) * 100, ((c.isolated.hi ?? 0) - (c.isolated.mean ?? 0)) * 100],
    }
  })
  const share = models[0]?.chunks?.[cond]?.real?.share_chunked
  const fmtP = (p: number | null | undefined) => (p == null ? '' : p < 0.001 ? ', p < 0.001' : `, p = ${p.toFixed(3)}`)
  return (
    <figure className="card p-5">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="display text-xl text-ivory-50">Inside the chunks: which pieces get remembered?</h3>
          <p className="text-sm text-ivory-500">Chase &amp; Simon found that the pieces people recall together are bound by chess relations, above all defense: one piece guards the other. On real boards, {share != null ? `${(share * 100).toFixed(0)}%` : 'most'} of pieces have such a partner (“chunked”); the rest stand alone (“isolated”).</p>
        </div>
        <CondTabs cond={cond} setCond={setCond} />
      </figcaption>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="h-72" role="img" aria-label={`Bar chart of recall for chunked versus isolated pieces on real boards, ${COND_LABEL[cond]} condition. Data table below.`}>
          <ResponsiveContainer>
            <BarChart accessibilityLayer={false} data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }} barGap={4}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="name" tick={TICK} axisLine={false} tickLine={false} interval={0} />
              <YAxis domain={[0, 100]} tick={TICK} axisLine={false} tickLine={false} unit="%" />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--cursor-fill)' }} formatter={(v) => `${Number(v).toFixed(1)}%`} />
              <Legend wrapperStyle={{ color: '#d9c8a6', fontSize: 13 }} />
              <Bar dataKey="chunked" name="Pieces in a chunk (guarded or guarding)" fill="#00a888" radius={[4, 4, 0, 0]}>
                <ErrorBar dataKey="chunkedErr" width={4} stroke="#f3e9d2" strokeWidth={1} />
              </Bar>
              <Bar dataKey="isolated" name="Isolated pieces" fill="#d28e05" radius={[4, 4, 0, 0]}>
                <ErrorBar dataKey="isolatedErr" width={4} stroke="#f3e9d2" strokeWidth={1} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="text-sm text-ivory-300">
          <p className="font-medium text-ivory-50">Do chunks live or die together?</p>
          <p className="mt-1 text-ivory-500">If a piece is recalled, how much more likely is its chunk partner to be recalled too? Human chunks are recalled or forgotten as a unit, so for people this “coherence” is large. Zero means each piece is read independently.</p>
          <ul className="mt-3 space-y-2">
            {models.filter((m) => !m.id.startsWith('baseline')).map((m) => {
              const r = m.chunks![cond]!.real!
              const d = r.diff
              return (
                <li key={m.id} className="rounded-xl bg-ink-700/70 p-3">
                  <span className="font-medium text-ivory-50">{label(m.id)}:</span> chunked pieces recalled {pp(d?.mean)} more than isolated ones (95% CI {pp(d?.lo)} to {pp(d?.hi)}{fmtP(d?.wilcoxon_p)}). Coherence <strong className="text-ivory-50">{r.coherence.mean == null ? '—' : pp(r.coherence.mean)}</strong>{r.coherence.lo != null && <> (95% CI {pp(r.coherence.lo)} to {pp(r.coherence.hi)})</>} over {r.coherence.n_pairs.toLocaleString()} related pairs.
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      <DataTable caption={`Recall by chunk membership on real boards (${COND_LABEL[cond]})`} columns={['Model', 'Chunked (95% CI)', 'Isolated (95% CI)', 'Difference (95% CI)', 'Coherence (95% CI)']} rows={models.map((m) => { const r = m.chunks![cond]!.real!; return [label(m.id), `${pct(r.chunked.mean, 1)} (${pct(r.chunked.lo, 1)}–${pct(r.chunked.hi, 1)})`, `${pct(r.isolated.mean, 1)} (${pct(r.isolated.lo, 1)}–${pct(r.isolated.hi, 1)})`, r.diff ? `${pp(r.diff.mean)} (${pp(r.diff.lo)} to ${pp(r.diff.hi)})` : '—', r.coherence.mean == null ? '—' : `${pp(r.coherence.mean)} (${pp(r.coherence.lo)} to ${pp(r.coherence.hi)})`] })} />
    </figure>
  )
}

function Heat({ grid, title }: { grid: number[]; title: string }) {
  const max = Math.max(1, ...grid)
  const cells = []
  for (let sq = 0; sq < 64; sq++) {
    const f = sq % 8
    const y = 7 - Math.floor(sq / 8)
    const v = grid[sq] / max
    cells.push(<rect key={sq} x={f} y={y} width={1} height={1} fill={`rgba(51,140,237,${0.06 + 0.94 * v})`} stroke="#120f0c" strokeWidth={0.04} />)
  }
  const top = [...grid.keys()].sort((a, b) => grid[b] - grid[a]).slice(0, 3).map((sq) => `${'abcdefgh'[sq % 8]}${Math.floor(sq / 8) + 1}`)
  return (
    <div>
      <svg viewBox="0 0 8 8" className="w-full rounded-lg" role="img" aria-label={`${title}. Most frequent squares: ${top.join(', ')}.`}>{cells}</svg>
      <p className="mt-1 text-xs text-ivory-500">{title}. Top squares: {top.join(', ')}</p>
    </div>
  )
}

function HumanPanel() {
  const t = HUMAN.sources.find((s) => s.key === 'gobet_simon_1996_templates')!
  const sc = HUMAN.sources.find((s) => s.key === 'simon_chase_1973')!
  return (
    <aside className="card p-5" aria-labelledby="human-title">
      <p className="eyebrow">Human comparison</p>
      <h3 id="human-title" className="display mt-1 text-xl text-ivory-50">What the published studies found</h3>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <Stat k="Master, real board" v="92.3%" />
        <Stat k="Master, random board" v="21.1%" />
        <Stat k="Expert, real board" v="64.5%" />
        <Stat k="Expert, random board" v="17.7%" />
        <Stat k="Novice, real board" v="≈33%" />
        <Stat k="Everyone, random board" v="≈3–4 pieces" />
      </dl>
      <blockquote className="mt-5 border-l-2 border-wood-400 pl-4 text-sm italic text-ivory-300">“{sc.quotes[1].text}”<footer className="mt-2 not-italic text-ivory-500">{sc.citation}, p. {sc.quotes[1].page}</footer></blockquote>
      <blockquote className="mt-4 border-l-2 border-wood-400 pl-4 text-sm italic text-ivory-300">“{t.quotes[1].text}”<footer className="mt-2 not-italic text-ivory-500">{t.citation}, {t.quotes[1].page}</footer></blockquote>
      <p className="mt-4 text-xs text-ivory-500">Later work (Gobet &amp; Simon, 1996, Psychonomic Bulletin &amp; Review) found that strong players keep a small advantage on random boards. The 1973 Cognitive Psychology figures are quoted from the companion American Scientist article, which is the version we could read in full.</p>
      {AI_MODELS.length > 0 && (
        <p className="mt-3 text-sm text-ivory-300">
          For comparison, on clear images {AI_MODELS.map((m, i) => <span key={m.id}>{i > 0 && '; '}{label(m.id)} ({modelName(m.id)}) scored {pct(m.accuracy.clear?.real.mean)} real / {pct(m.accuracy.clear?.random.mean)} scrambled</span>)}.
        </p>
      )}
    </aside>
  )
}
function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-ink-700/70 p-3">
      <dt className="text-xs text-ivory-500">{k}</dt>
      <dd className="display text-2xl text-ivory-50">{v}</dd>
    </div>
  )
}
