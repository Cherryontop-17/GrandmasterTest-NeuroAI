import { CONDS, COND_LABEL, CONFIG, PROVENANCE, RESULTS } from '../lib/data'
import { Section } from './Section'

export function Methods() {
  const log = RESULTS.run_log.models ?? []
  return (
    <Section id="methods" eyebrow="Methods & reproducibility" title="Everything here can be re-run with one command" intro="No numbers were typed in by hand. The pipeline downloads the data, builds the positions, renders the images, queries the models, scores, runs the statistics and exports what this page shows.">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Positions">
          <p>{RESULTS.n_positions} real middle-game positions from the Lichess open database (CC0), file <code className="break-all text-xs">{String(PROVENANCE.source).split('/').pop()}</code>, SHA-256 <code className="text-xs">{PROVENANCE.sha256.slice(0, 12)}…</code>. Both players rated ≥ {CONFIG.experiment.min_elo}, no bullet games, one position per game at a random ply between {CONFIG.experiment.ply_range[0]} and {CONFIG.experiment.ply_range[1]}, {CONFIG.experiment.min_pieces}–{CONFIG.experiment.max_pieces} pieces.</p>
          <p className="mt-2">Each real position gets a scrambled twin with the <em>same pieces</em>: kings not adjacent, no pawns on the first or last rank. Square-frequency statistics come from {PROVENANCE.frequency_games.toLocaleString()} <em>other</em> games ({PROVENANCE.frequency_positions.toLocaleString()} positions) in the same file.</p>
        </Card>
        <Card title="Glance conditions">
          <ul className="space-y-1">
            {CONDS.map((c) => {
              const s = RESULTS.condition_settings[c]
              return <li key={c}><strong className="text-ivory-50">{COND_LABEL[c]}:</strong> {s.downscale_to < 512 ? `downscaled to ${s.downscale_to}px then back to 512px, ` : ''}blur radius {s.blur}, contrast ×{s.contrast}</li>
            })}
          </ul>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {CONDS.map((c) => <img key={c} src={`samples/real_${c}.png`} alt={`Sample real position rendered in the ${COND_LABEL[c]} condition`} className="rounded-md" loading="lazy" />)}
          </div>
        </Card>
        <Card title="The prompt">
          <p>Every model saw every image with the same instruction, and only this instruction:</p>
          <blockquote className="mt-3 rounded-lg bg-ink-700/70 p-3 text-xs text-ivory-300">{RESULTS.prompt}</blockquote>
          <p className="mt-3 text-xs text-ivory-500">Models tested: {CONFIG.experiment.models.filter((m) => log.some((x) => x.id === m.id && x.status === 'ok')).map((m) => m.model).join(', ') || 'see Results'}.</p>
        </Card>
      </div>
      <div className="card mt-6 p-6">
        <h3 className="display text-xl text-ivory-50">Reproduce it</h3>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-ink-950 p-4 text-sm text-ivory-300"><code>{`git clone ${CONFIG.repo_url}
cd GrandmasterTest-NeuroAI/experiment
pip install -r requirements.txt
cp .env.example .env        # add your API key(s)
python run_all.py           # data → render → models → score → charts → web data
cd ../web && npm install && npm run dev`}</code></pre>
        <p className="mt-3 text-sm text-ivory-300">Scoring: a piece counts as recalled only if the same piece is on exactly the same square. Statistics: 95% bootstrap confidence intervals over positions (4,000 resamples); real-vs-scrambled differences are paired by position and tested with the Wilcoxon signed-rank test; normalization is tested against the scrambled boards' own typicality with a one-sample t-test. Unit tests cover FEN parsing and scoring. Source: <a className="underline decoration-wood-400 underline-offset-4 hover:text-ivory-50" href={CONFIG.repo_url}>{CONFIG.repo_url.replace('https://', '')}</a>.</p>
      </div>
    </Section>
  )
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="card p-6 text-sm text-ivory-300">
      <h3 className="display mb-3 text-xl text-ivory-50">{title}</h3>
      {children}
    </article>
  )
}
