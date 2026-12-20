import brain from '../data/brain_sources.json'
import { CONFIG } from '../lib/data'
import { Section } from './Section'

type Src = { key: string; citation: string; doi: string; bibliographic_verified: boolean; finding: string; finding_verified: boolean; quote: string | null }
const SOURCES = (brain as { sources: Src[] }).sources
const byKey = (k: string) => SOURCES.find((s) => s.key === k)!

const BRAIN: { t: string; d: string; keys: string[] }[] = [
  { t: 'Seven slots, bigger items', d: 'A master’s short-term memory holds about as many chunks as anyone’s, roughly seven. Years of play make each chunk larger, so seven chunks can cover a whole board. On a random board the chunks do not fit and the advantage mostly vanishes.', keys: ['chase_simon_1973', 'gobet_simon_1996_templates', 'gobet_simon_1996_random'] },
  { t: 'Expert eyes borrow the face system', d: 'In fMRI, the fusiform face area, the patch of visual cortex tuned to faces, responds more strongly in chess experts than novices when they look at positions. Expertise seems to recruit the brain’s holistic, at-a-glance recognition machinery for chess patterns.', keys: ['bilalic_2011_ffa'] },
  { t: 'Both hemispheres join in', d: 'Experts recognise chess objects with lateral areas in both hemispheres; novices rely mostly on the left. Practice does not just sharpen one region, it widens the network.', keys: ['bilalic_2011_two'] },
  { t: 'Intuition lives in the basal ganglia', d: 'In professional shogi players, the first good move comes with activity in the caudate nucleus, a habit-learning hub, while board-pattern perception lights up the precuneus. Pattern memory and fast intuition have separate homes.', keys: ['wan_2011_caudate'] },
  { t: 'Chunking is general', d: 'The same mechanism appears in language, perception and motor learning. Chess is just where it was first measured precisely, which is why it is the right place to measure it in a machine.', keys: ['gobet_2001_chunking'] },
]

const AI: { t: string; d: string }[] = [
  { t: 'Pixels become patches', d: 'The board image is cut into small patches and each becomes a token, roughly a thousand per image here. There is no eye to move and no five-second limit: every patch arrives at once.' },
  { t: 'Attention replaces chunks?', d: 'Transformer layers let every patch look at every other patch. A castled king could be recognised as a unit, as in a brain, or read square by square. Nothing in the architecture forces either.' },
  { t: 'Priors from training', d: 'The model has seen many chess diagrams. That is where a “chunk-like” prior would come from, and where a human-style normalization error would come from too: filling a blurry square with what usually stands there.' },
  { t: 'Our glance', d: 'We cannot shorten the model’s exposure, so we degrade the image: downscale, blur, lower contrast. Less information should hurt scrambled boards more than real ones if the model relies on patterns.' },
  { t: 'What we measure', d: 'Recall per square, the real-minus-scrambled gap and how it changes with blur, where errors land, and whether chunk partners are recalled together. The same yardstick Chase and Simon used, applied unchanged.' },
]

export function BrainSide() {
  const shown = SOURCES.filter((s) => s.finding_verified)
  return (
    <Section id="brain" eyebrow="Brain side · AI side" title="What a grandmaster’s brain does, and what the model does" intro="Fifty years of cognitive science and a decade of brain imaging describe how chess expertise is built. Here is that account, source by source, next to what happens inside the vision model in our pipeline.">
      <div className="grid gap-8 lg:grid-cols-2">
        <article className="card p-6" aria-labelledby="brain-h">
          <p className="eyebrow">In the brain</p>
          <h3 id="brain-h" className="display mt-1 text-2xl text-ivory-50">Chunks, templates, and a borrowed face area</h3>
          <ol className="mt-5 space-y-5">
            {BRAIN.map((b, i) => (
              <li key={b.t} className="grid grid-cols-[2rem_1fr] gap-3">
                <span className="display text-2xl text-wood-300" aria-hidden="true">{i + 1}</span>
                <div>
                  <p className="font-medium text-ivory-50">{b.t}</p>
                  <p className="mt-1 text-sm text-ivory-300">{b.d}</p>
                  <p className="mt-1 text-xs text-ivory-500">{b.keys.map((k, j) => { const s = byKey(k); const short = s.citation.split('(')[0].trim().replace(/,\s*$/, '') + ' (' + s.citation.match(/\((\d{4})\)/)![1] + ')'; return <span key={k}>{j > 0 && '; '}<a className="underline decoration-wood-700 underline-offset-2 hover:text-ivory-100" href={`https://doi.org/${s.doi}`}>{short}</a></span> })}</p>
                </div>
              </li>
            ))}
          </ol>
        </article>
        <article className="card p-6" aria-labelledby="ai-h">
          <p className="eyebrow">In the model</p>
          <h3 id="ai-h" className="display mt-1 text-2xl text-ivory-50">Patches, attention, and priors from training</h3>
          <ol className="mt-5 space-y-5">
            {AI.map((a, i) => (
              <li key={a.t} className="grid grid-cols-[2rem_1fr] gap-3">
                <span className="display text-2xl text-series-real" aria-hidden="true">{i + 1}</span>
                <div>
                  <p className="font-medium text-ivory-50">{a.t}</p>
                  <p className="mt-1 text-sm text-ivory-300">{a.d}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-xs text-ivory-500">Models tested: {CONFIG.experiment.models.filter((m) => m.provider === 'gemini').map((m) => m.model).join(' and ')}. Architecture details of hosted models are not public; the description above is the standard vision-language design.</p>
        </article>
      </div>
      <details className="card mt-6 p-5 text-sm">
        <summary className="cursor-pointer text-ivory-300 hover:text-ivory-50">References ({shown.length} shown, with verbatim abstract fragments where available)</summary>
        <ol className="mt-3 space-y-3 text-ivory-300">
          {shown.map((s) => (
            <li key={s.key}>
              {s.citation} <a className="underline decoration-wood-700 underline-offset-2 hover:text-ivory-100" href={`https://doi.org/${s.doi}`}>doi:{s.doi}</a>
              {s.quote && <blockquote className="mt-1 border-l-2 border-wood-700 pl-3 text-xs italic text-ivory-500">“{s.quote}”</blockquote>}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-ivory-500">Two further imaging papers (Krawczyk et al., 2011; Campitelli et al., 2007) are catalogued in the data file but not summarised here because their specific findings could not be checked against the abstracts.</p>
      </details>
    </Section>
  )
}
