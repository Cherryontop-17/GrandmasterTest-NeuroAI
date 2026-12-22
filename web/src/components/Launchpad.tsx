import { motion, useReducedMotion } from 'framer-motion'
import { CONFIG, HAS_AI, RESULTS } from '../lib/data'
import { Section } from './Section'
import { TourButton } from './Tour'

type Tile = { href: string; icon: string; title: string; blurb: string; tag: string; external?: boolean }

const MODELS = RESULTS.models.filter((m) => !m.id.startsWith('baseline')).length

export function Launchpad() {
  const reduce = useReducedMotion()
  const tiles: Tile[] = [
    { href: '#test', icon: '♟', title: 'Take the 5-second test', blurb: 'See a board for five seconds, rebuild it from memory, and get scored against the models and published humans.', tag: '2 min' },
    { href: '#results', icon: '◫', title: 'Read the results', blurb: HAS_AI ? `Accuracy on real vs. scrambled boards for ${MODELS} vision model${MODELS === 1 ? '' : 's'}, with every chart backed by a data table.` : 'Accuracy on real vs. scrambled boards, with every chart backed by a data table.', tag: 'Findings' },
    { href: '#glance', icon: '◐', title: 'Glance slider', blurb: 'Degrade a board step by step and watch where model recall collapses.', tag: 'Interactive' },
    { href: '#compare', icon: '⇄', title: 'Brain vs. AI', blurb: 'The chunking gap side by side: Chase & Simon’s 1973 humans against 2026 models.', tag: 'Comparison' },
    { href: '#methods', icon: '⚙', title: 'How it was run', blurb: 'Prompt, rendering, scoring and caching, verbatim. Enough to reproduce every number.', tag: 'Methods' },
    { href: CONFIG.repo_url, icon: '⌥', title: 'Source code', blurb: 'The full pipeline and this site, MIT licensed. Raw model answers are committed alongside.', tag: 'GitHub', external: true },
    { href: `${CONFIG.repo_url}/blob/main/FINDINGS.md`, icon: '✎', title: 'Written findings', blurb: 'A plain-language write-up of what the runs showed and what they did not.', tag: 'Markdown', external: true },
    { href: 'grandmaster_test_paper.pdf', icon: '▤', title: '4-page paper', blurb: 'The experiment, results and limitations in a short paper format.', tag: 'PDF', external: true },
  ]
  return (
    <Section id="launch" eyebrow="Launchpad" title="Pick a starting point" intro="Everything on this page in one place: try the experiment yourself, jump to the evidence, or open the code and run it.">
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <TourButton className="btn-primary" />
        <a href="#test" className="btn-ghost">Skip to the test</a>
        <a href="#results" className="btn-ghost">Skip to results</a>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Starting points">
        {tiles.map((t, i) => (
          <motion.li
            key={t.href}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.45, delay: reduce ? 0 : i * 0.05 }}
          >
            <a
              href={t.href}
              {...(t.external ? { target: '_blank', rel: 'noreferrer' } : {})}
              className="card group flex h-full flex-col p-5 transition hover:border-gold-400/60 hover:bg-ink-700/80 focus-visible:border-gold-400"
            >
              <div className="flex items-center justify-between">
                <span aria-hidden="true" className="font-chess text-2xl text-wood-300">{t.icon}</span>
                <span className="rounded-full border border-ivory-100/15 px-2 py-0.5 text-[11px] uppercase tracking-wider text-ivory-500">{t.tag}</span>
              </div>
              <h3 className="display mt-4 text-lg text-ivory-50 group-hover:text-gold-400">{t.title}{t.external && <span className="sr-only"> (opens in a new tab)</span>}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ivory-300">{t.blurb}</p>
              <span aria-hidden="true" className="mt-auto pt-4 text-sm text-ivory-500 transition group-hover:text-gold-400">{t.external ? 'Open ↗' : 'Go →'}</span>
            </a>
          </motion.li>
        ))}
      </ul>
      <div className="card mt-8 p-5 md:p-6">
        <p className="eyebrow">Run it yourself</p>
        <p className="mt-2 text-sm text-ivory-300">Clone the repository, add a model key to <code className="rounded bg-ink-950/60 px-1.5 py-0.5 text-ivory-100">experiment/.env</code>, then:</p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-ink-950/70 p-4 text-sm leading-relaxed text-ivory-100"><code>{`cd experiment && pip install -r requirements.txt
python run_all.py --pilot          # 10 positions first
python run_all.py                  # full run: data → render → models → score → charts
cd ../web && npm install && npm run dev   # site at http://localhost:5173`}</code></pre>
      </div>
    </Section>
  )
}
