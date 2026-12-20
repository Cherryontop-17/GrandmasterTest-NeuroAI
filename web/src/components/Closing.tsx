import { CONFIG } from '../lib/data'
import { Section } from './Section'

export function Impact() {
  const items = [
    { t: 'Memorizing or understanding?', d: 'The chunking gap is a clean behavioural probe for whether a model relies on learned priors or on what is actually in the image. A model that reads real boards far better than scrambled ones is leaning on expectation, exactly like an expert, and exactly the failure mode you must know about before trusting it on unusual inputs.' },
    { t: 'Medicine and safety', d: 'A radiology model that “normalizes” an unusual scan toward typical anatomy would make the same error a tired expert makes. Chase & Simon style tests, real vs. scrambled, clear vs. degraded, can quantify that bias before deployment.' },
    { t: 'Education', d: 'If AI tutors chunk the way experts do, they can show students which patterns experts actually see. If they don’t, we learn what human expertise has that pattern-matching at scale still lacks.' },
    { t: 'A method, not just a result', d: 'Fifty years of cognitive-science experiments come with human baselines already published. Running them on AI, unchanged, gives neuroscience and AI a shared yardstick, and this project is a template for doing it reproducibly.' },
  ]
  return (
    <Section id="impact" eyebrow="Why it matters" title="A 1973 experiment is a 2026 evaluation tool">
      <div className="grid gap-5 md:grid-cols-2">
        {items.map((i) => (
          <article key={i.t} className="card p-6">
            <h3 className="display text-xl text-ivory-50">{i.t}</h3>
            <p className="mt-2 text-ivory-300">{i.d}</p>
          </article>
        ))}
      </div>
    </Section>
  )
}

export function Limitations() {
  const items = [
    ['Small sample', '60 position pairs and a handful of models. Confidence intervals are wide; treat trends as hypotheses to replicate, not settled facts.'],
    ['Prompt sensitivity', 'One prompt, one output format (FEN). A different prompt or a step-by-step format could change absolute accuracy. We kept it identical across models and report the prompt verbatim.'],
    ['Models change', 'Hosted models are updated silently. We record the model name, date and every raw response so the run can be audited, but tomorrow’s numbers may differ.'],
    ['AI vision ≠ brain mechanism', 'A matching pattern of results does not mean the same mechanism. Humans have a 5-second glimpse and a 7-item memory bottleneck; a model gets the whole image at once. Degradation is our analogue of a glance, not the same thing.'],
    ['Rendering style', 'One board style, one piece font, no coordinates. Models may do better or worse on photographs of real boards.'],
    ['Human data are from other studies', 'The human numbers come from published papers with their own stimuli and scoring; we quote them exactly and do not claim a head-to-head trial.'],
  ]
  const ethics = [
    ['Data licence', 'Lichess open database is CC0. Font: DejaVu Sans (free licence). Recharts, Framer Motion and Tailwind are MIT.'],
    ['No personal data', 'The brain test runs entirely in your browser. Nothing is stored, sent or tracked. The site has no analytics.'],
    ['Nothing hidden', 'Every raw model answer is saved and published with the code, so each number on this page can be traced back to the response that produced it.'],
    ['Honest reporting', 'Null results are reported as null results. Human figures are quoted from the published papers with page references.'],
  ]
  return (
    <Section id="limits" eyebrow="Limitations & ethics" title="What this does not show">
      <div className="grid gap-8 lg:grid-cols-2">
        <ul className="space-y-4">
          {items.map(([t, d]) => <li key={t} className="border-l-2 border-wood-700 pl-4"><p className="font-medium text-ivory-50">{t}</p><p className="text-sm text-ivory-300">{d}</p></li>)}
        </ul>
        <ul className="space-y-4">
          {ethics.map(([t, d]) => <li key={t} className="border-l-2 border-series-real pl-4"><p className="font-medium text-ivory-50">{t}</p><p className="text-sm text-ivory-300">{d}</p></li>)}
        </ul>
      </div>
    </Section>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-ivory-100/10 py-10 text-sm text-ivory-500">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
        <p><span className="display text-ivory-100">{CONFIG.title}</span> · {CONFIG.subtitle}</p>
        <p>Built for the {CONFIG.hackathon}. Sources: Simon &amp; Chase (1973); Gobet &amp; Simon (1996); Lichess open database (CC0).</p>
      </div>
    </footer>
  )
}

export function Nav() {
  const links = [['#test', 'Try it'], ['#science', 'Science'], ['#results', 'Results'], ['#compare', 'Brain vs AI'], ['#methods', 'Methods'], ['#impact', 'Impact'], ['#limits', 'Limits']]
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-ivory-100/5 bg-ink-900/70 backdrop-blur-md">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:rounded focus:bg-gold-400 focus:px-3 focus:py-1 focus:text-ink-900">Skip to content</a>
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3" aria-label="Sections">
        <a href="#" className="display text-lg text-ivory-50">♞ {CONFIG.title}</a>
        <ul className="hidden gap-5 text-sm text-ivory-300 md:flex">
          {links.map(([h, t]) => <li key={h}><a href={h} className="hover:text-ivory-50">{t}</a></li>)}
        </ul>
      </nav>
    </header>
  )
}
