import { AI_MODELS, BASELINES, HAS_AI, label, pct, pp } from '../lib/data'
import { Section } from './Section'

function aiSummary() {
  if (!HAS_AI) return null
  const m = AI_MODELS[0]
  const clearGap = m.gap.clear?.mean ?? 0
  const heavyGap = m.gap.heavy?.mean ?? 0
  const grows = m.gap_trend && (m.gap_trend.lo ?? 0) > 0
  const shrinks = m.gap_trend && (m.gap_trend.hi ?? 0) < 0
  const norm = m.normalization.heavy
  const normalizes = norm && norm.lo != null && norm.lo > norm.chance
  return { m, clearGap, heavyGap, grows, shrinks, norm, normalizes }
}

export function Compare() {
  const s = aiSummary()
  const freq = BASELINES.find((b) => b.id === 'baseline_frequency')
  return (
    <Section id="compare" eyebrow="Brain vs. AI" title="Side by side" intro="The same experiment, two very different kinds of system. Here is what each one did.">
      <div className="grid gap-6 md:grid-cols-2">
        <article className="card p-6">
          <p className="eyebrow">The human brain</p>
          <h3 className="display mt-1 text-2xl text-ivory-50">Chunks, built from years of play</h3>
          <ul className="mt-4 space-y-3 text-ivory-300">
            <Row k="Real boards" v="Masters ≈92%, experts ≈65%, novices ≈33% after 5 seconds." />
            <Row k="Random boards" v="Everyone collapses to roughly 3–5 pieces (≈12–21%). The expert advantage mostly vanishes." />
            <Row k="Why" v="Short-term memory holds ~7 items for everyone; experts pack several pieces into each item." />
            <Row k="Errors" v="Misplaced pieces drift toward squares they usually occupy: memory fills gaps with expectation." />
            <Row k="Degradation" v="Shorter viewing time hurts novices far more than masters." />
          </ul>
        </article>
        <article className="card p-6">
          <p className="eyebrow">AI vision models</p>
          <h3 className="display mt-1 text-2xl text-ivory-50">{s ? `What ${label(s.m.id)} did` : 'Awaiting the model runs'}</h3>
          <ul className="mt-4 space-y-3 text-ivory-300">
            {s ? (
              <>
                <Row k="Real boards" v={`${pct(s.m.accuracy.clear?.real.mean)} clear, ${pct(s.m.accuracy.heavy?.real.mean)} heavily blurred.`} />
                <Row k="Random boards" v={`${pct(s.m.accuracy.clear?.random.mean)} clear, ${pct(s.m.accuracy.heavy?.random.mean)} heavily blurred.`} />
                <Row k="Chunking gap" v={`${pp(s.clearGap)} on clear images, ${pp(s.heavyGap)} on heavy blur. ${s.grows ? 'The gap grows as the image degrades, the chunking signature.' : s.shrinks ? 'The gap shrinks as the image degrades, the opposite of the human pattern.' : 'The change in the gap is not statistically clear with 60 positions.'}`} />
                <Row k="Errors" v={s.norm ? `Mean typicality of wrong placements ${s.norm.mean?.toFixed(2)} vs. ${s.norm.chance.toFixed(2)} for the scrambled boards themselves. ${s.normalizes ? 'The model normalizes toward typical squares, like people do.' : 'No clear normalization bias.'}` : '—'} />
                <Row k="Reference" v={`A no-vision baseline that only knows the piece list scores ${pct(freq?.accuracy.clear?.real.mean)} on real boards and ${pct(freq?.accuracy.clear?.random.mean)} on scrambled ones: that is how much “chess prior” alone buys you.`} />
              </>
            ) : (
              <>
                <Row k="Status" v="Model runs in progress. This card fills itself in from the results." />
                <Row k="Prediction if AI chunks" v="Real-board accuracy stays high under blur while random-board accuracy falls, so the gap grows; errors drift toward typical squares." />
                <Row k="Prediction if AI doesn't" v="Real and random boards degrade together; errors scatter without regard to typical squares." />
                <Row k="Already known" v={`The no-vision baseline (piece list only, typical squares) scores ${pct(freq?.accuracy.clear?.real.mean)} on real boards vs. ${pct(freq?.accuracy.clear?.random.mean)} on scrambled: the ceiling for pure prior knowledge.`} />
              </>
            )}
          </ul>
        </article>
      </div>
    </Section>
  )
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <li className="grid grid-cols-[7.5rem_1fr] gap-3 border-b border-ivory-100/5 pb-3 last:border-0">
      <span className="text-sm font-medium text-ivory-50">{k}</span>
      <span className="text-sm">{v}</span>
    </li>
  )
}
