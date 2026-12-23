import { AI_MODELS, CONFIG, CONDS, COND_LABEL, HUMAN, RESULTS, label, modelName, pct, pp } from './data'

/** Facts the assistant may answer from. Built from the same data the page renders, plus the written sections. */
export interface Fact { id: string; q: string; a: string; keys: string[] }

function modelFacts(): Fact[] {
  return AI_MODELS.flatMap((m) => {
    const name = label(m.id)
    const rows = CONDS.filter((c) => m.accuracy[c]).map((c) => {
      const a = m.accuracy[c]!
      const g = m.gap[c]
      return `${COND_LABEL[c]}: ${pct(a.real.mean)} on real boards vs ${pct(a.random.mean)} on scrambled boards (gap ${pp(g?.mean)}${g?.wilcoxon_p != null ? `, Wilcoxon p=${g.wilcoxon_p < 0.001 ? '<0.001' : g.wilcoxon_p.toFixed(3)}` : ''}).`
    })
    const trend = m.gap_trend?.mean != null ? ` As images degrade, the gap changes by ${pp(m.gap_trend.slope_per_level?.mean)} per blur level, which is ${m.gap_trend.slope_per_level?.mean != null && m.gap_trend.slope_per_level.mean > 0.02 ? 'a human-like widening' : 'not the widening a human expert shows'}.` : ''
    return [{
      id: `model-${m.id}`,
      q: `How did ${name} do?`,
      a: `${name} (API model ${modelName(m.id)}) was asked to reconstruct ${m.accuracy.clear?.real.n ?? RESULTS.n_positions} positions in each condition. ${rows.join(' ')}${trend}`,
      keys: ['model', 'models', 'accuracy', 'score', 'result', 'results', 'gap', 'gemini', 'claude', 'gpt', 'llama', m.id, ...name.toLowerCase().split(/\W+/).filter((w) => w.length > 2 && !/^\d+$/.test(w))],
    }]
  })
}

function humanFacts(): Fact[] {
  return HUMAN.sources.filter((s) => s.figures.length).map((s) => ({
    id: `human-${s.key}`,
    q: `What did ${s.citation.split('(')[0].trim()} find?`,
    a: `${s.citation}: ${s.figures.map((f) => `${f.group} recalled ${f.pct}% of a ${f.board} board${f.basis ? ` (${f.basis})` : ''}`).join('; ')}.`,
    keys: ['human', 'master', 'beginner', 'novice', 'chase', 'simon', 'gobet', '1973', '1996', 'paper', 'published', 'baseline', s.key],
  }))
}

function verdictFact(): Fact[] {
  const m = AI_MODELS.find((x) => (x.accuracy.clear?.real.n ?? 0) >= RESULTS.n_positions) ?? AI_MODELS[0]
  if (!m) return []
  const name = label(m.id)
  const gap = m.gap.clear?.mean ?? 0
  const trend = m.gap_trend?.mean
  const trendLo = m.gap_trend?.lo
  const grows = trend != null && trendLo != null && trendLo > 0
  const coh = m.chunks?.clear?.real?.coherence.mean
  const a = `Partly, but mostly not. A master has a big real-board advantage that grows when the glimpse gets shorter, and remembers a chunk as one unit. ${name} does show a real chunking gap: ${pct(m.accuracy.clear?.real.mean)} on real boards against ${pct(m.accuracy.clear?.random.mean)} on scrambled ones, a gap of ${pp(gap)}. But ${grows ? 'the gap grew with blur, which is the human direction' : `the gap did not grow as the image blurred (change of ${pp(trend)} from clear to heavy, a null result), which is not what a master does`}. Chunk partners were forgotten together only weakly (coherence ${pp(coh)}), so the model mostly reads pieces one at a time. Its mistakes did drift toward typical squares on clear images, which is a human-like bias. So: a chess prior is in there, but not the expert-style chunking a master shows.`
  return [{
    id: 'verdict',
    q: 'Did the AI chunk like a master?',
    a,
    keys: ['verdict', 'conclusion', 'answer', 'finding', 'findings', 'did', 'does', 'ai', 'like', 'master', 'grandmaster', 'human', 'brain', 'same', 'similar', 'compare', 'comparison', 'match', 'different', 'remember', 'overall', 'summary', 'takeaway'],
  }]
}

const STATIC: Fact[] = [
  { id: 'what', q: 'What is this project?', a: `${CONFIG.title} re-runs the 1973 Chase & Simon chess-memory experiment on AI vision models. A model sees a chess board image and must reconstruct it. Real game positions are compared with scrambled ones: experts recall real boards far better because they "chunk" familiar patterns, and the question is whether AI shows the same gap. Built by ${CONFIG.author} for the ${CONFIG.hackathon}.`, keys: ['project', 'about', 'what', 'this', 'site', 'grandmaster', 'test', 'purpose', 'idea', 'hackathon'] },
  { id: 'chunking', q: 'What is chunking?', a: 'Chunking is how experts remember: instead of storing pieces one by one, they recognise familiar patterns (a castled king, a pawn chain) as single units. Short-term memory holds only about 7 items, but if each item is a chunk of several pieces, an expert recalls a whole real board. Scramble the pieces and the chunks disappear, so the expert advantage collapses. That gap between real and scrambled boards is the "chunking gap".', keys: ['chunk', 'chunks', 'chunking', 'pattern', 'patterns', 'memory', 'expert', 'explain', 'definition', 'mean', 'means', 'gap', 'short-term', 'seven'] },
  { id: 'chase', q: 'What was the Chase & Simon experiment?', a: 'In 1973 William Chase and Herbert Simon showed chess players a board for about five seconds, then asked them to rebuild it. Masters placed roughly 16 of 24-25 pieces correctly on real positions, beginners about 4. On random positions everyone fell to beginner level. The result became the foundation of the chunking theory of expertise.', keys: ['chase', 'simon', '1973', 'experiment', 'original', 'history', 'five', 'seconds'] },
  { id: 'brain', q: 'What does the brain do?', a: 'Brain imaging shows expert chess recognition recruits the fusiform area normally used for faces, engages both hemispheres more evenly than in novices, and routes fast intuitive moves through the basal ganglia (caudate). Experts see a board the way the rest of us see a face: as a whole.', keys: ['brain', 'neuro', 'fusiform', 'fmri', 'imaging', 'basal', 'ganglia', 'caudate', 'hemisphere', 'neuroscience'] },
  { id: 'method', q: 'How was the experiment run?', a: `${RESULTS.n_positions} positions from the Lichess open database (CC0) were rendered as board images, each paired with a scrambled version of the same pieces. Three image conditions: ${CONDS.map((c) => COND_LABEL[c].toLowerCase()).join(', ')}. Every model got the identical prompt at temperature 0 and had to reply with a FEN piece-placement string. Accuracy is the share of the 64 squares reconstructed correctly. Every raw response is cached and published.`, keys: ['method', 'methods', 'how', 'ran', 'pipeline', 'fen', 'lichess', 'positions', 'scoring', 'scored', 'blur', 'condition', 'temperature'] },
  { id: 'prompt', q: 'What was the prompt?', a: `The exact prompt sent to every model: "${RESULTS.prompt}"`, keys: ['prompt', 'instruction', 'asked', 'exact', 'verbatim'] },
  { id: 'normalization', q: 'What is normalization?', a: 'Normalization is when a wrong answer drifts toward what is typical: a model (or a person) that misplaces a piece tends to put it on a square where that piece usually sits in real games. The page measures how often wrong placements land on high-frequency squares compared with chance. Drift toward typical squares on clear images is a human-like signature of relying on expectation.', keys: ['normalization', 'normalisation', 'typical', 'drift', 'prior', 'expectation', 'heatmap', 'wrong', 'mistake', 'error'] },
  { id: 'glance', q: 'What is the glance slider?', a: 'The glance slider degrades a board image step by step (downscaling, blur, lower contrast) as an analogue of a shorter human glimpse, and shows what the model actually answered at each level. A human expert\'s advantage grows under pressure; the slider lets you see whether the model\'s does.', keys: ['glance', 'slider', 'degrade', 'blur', 'interactive', 'x-ray', 'overlay'] },
  { id: 'test', q: 'How does the brain test work?', a: 'The "Test your brain" section shows you a board for five seconds, hides it, and lets you rebuild it by drag-and-drop or keyboard. You are scored the same way the models are and compared with the models and with published human groups. Nothing is stored unless you opt in to the anonymous study, which keeps only board id, board type, score, optional rating bracket and time.', keys: ['test', 'try', 'play', 'myself', 'yourself', 'brain test', 'drag', 'keyboard', 'score', 'study', 'opt', 'privacy', 'stored', 'data'] },
  { id: 'limits', q: 'What are the limitations?', a: 'Small sample (60 position pairs, a handful of models) so confidence intervals are wide. One prompt and output format. Hosted models change silently, so numbers are dated. A matching pattern of results does not prove the same mechanism: humans get a 5-second glimpse and a 7-item memory bottleneck, a model sees the whole image at once. One rendering style. Human figures come from other studies with their own stimuli.', keys: ['limit', 'limitation', 'caveat', 'weakness', 'problem', 'sample', 'small', 'confidence', 'honest', 'ethics'] },
  { id: 'run', q: 'How do I run it myself?', a: 'Clone the repository, add a model API key to experiment/.env, then in experiment/: pip install -r requirements.txt, python run_all.py --pilot (10 positions), python run_all.py (full run). For the site: cd web, npm install, npm run dev. Every response is cached by content hash so re-runs are free.', keys: ['run', 'reproduce', 'install', 'clone', 'code', 'github', 'repo', 'source', 'command', 'python', 'npm', 'key', 'env'] },
  { id: 'licence', q: 'What are the licences?', a: 'Code: MIT. Positions: Lichess open database, CC0. Font: DejaVu Sans. Recharts, Framer Motion and Tailwind are MIT. Human figures are quoted from the published papers with page references.', keys: ['licence', 'license', 'mit', 'cc0', 'copyright', 'legal'] },
  { id: 'author', q: 'Who built this?', a: `${CONFIG.title} was built by ${CONFIG.author} for the ${CONFIG.hackathon}. The code, data and this site are open at ${CONFIG.repo_url}.`, keys: ['who', 'built', 'made', 'author', 'creator', 'team', 'credit', 'cherryontop'] },
  { id: 'paper', q: 'Is there a paper?', a: `Yes: a 4-page paper (PDF) is linked in the Start here section and the footer, along with FINDINGS.md and the raw results folder at ${CONFIG.repo_url}.`, keys: ['paper', 'pdf', 'findings', 'write-up', 'read', 'report', 'devpost'] },
]

export const FACTS: Fact[] = [...verdictFact(), ...STATIC, ...modelFacts(), ...humanFacts()]
export const SUGGESTIONS = ['Did the AI chunk like a master?', 'What is chunking?', 'How did the models do?', 'What was the prompt?', 'What are the limitations?', 'How do I run it myself?']

const STOP = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'of', 'to', 'in', 'on', 'and', 'or', 'it', 'do', 'does', 'did', 'what', 'how', 'why', 'can', 'i', 'you', 'me', 'this', 'that', 'tell', 'about', 'please'])
const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9.]+/).filter((t) => t.length > 1 && !STOP.has(t))

/** Keyword retrieval. Returns the best facts and a confidence 0-1. */
export function retrieve(question: string, k = 2): { facts: Fact[]; confidence: number } {
  const q = tokens(question)
  if (!q.length) return { facts: [], confidence: 0 }
  const scored = FACTS.map((f) => {
    const hay = new Set([...f.keys.map((x) => x.toLowerCase()), ...tokens(f.q), ...tokens(f.a)])
    const keyHits = q.filter((t) => f.keys.some((kk) => {
      const k = kk.toLowerCase()
      if (k.length < 3) return k === t
      return k === t || (t.length >= 4 && k.startsWith(t)) || (k.length >= 4 && t.startsWith(k))
    })).length
    const bodyHits = q.filter((t) => hay.has(t)).length
    return { f, s: keyHits * 3 + bodyHits }
  }).sort((a, b) => b.s - a.s)
  const best = scored[0]
  return { facts: scored.slice(0, k).filter((x) => x.s > 0).map((x) => x.f), confidence: Math.min(1, best.s / (q.length * 3)) }
}

const SMALL_TALK: [RegExp, string][] = [
  [/^(hi|hello|hey|hiya|yo|good (morning|afternoon|evening)|greetings)\b/i, 'Hello! I can explain the science, walk you through the numbers, or tell you how the experiment was run. What would you like to know?'],
  [/^(thanks|thank you|thx|cheers|ty)\b/i, 'You\u2019re welcome! Ask anything else about the project whenever you like.'],
  [/\b(who|what) are you\b|\bare you (a |an )?(bot|ai|human)\b/i, `I\u2019m the assistant for ${CONFIG.title}. I answer from the facts on this page: the Chase & Simon experiment, how the AI models did, the methods and the limitations.`],
  [/\b(bye|goodbye|see you|later)\b/i, 'Bye! Thanks for visiting. The 5-second test is waiting if you want to try it before you go.'],
  [/\bhow are you\b/i, 'Doing well, thanks! Ready to talk chess memory, chunking and AI vision models. What are you curious about?'],
  [/^(ok|okay|cool|nice|great|sure|yes|no)\W*$/i, 'Great. Try one of the suggested questions below, or ask me anything about the results or methods.'],
]

export function localAnswer(question: string): string {
  const q = question.trim()
  for (const [re, reply] of SMALL_TALK) if (re.test(q)) return reply
  const { facts, confidence } = retrieve(q)
  if (!facts.length || confidence < 0.34) {
    return `I\u2019m not sure that is covered on this page. I can help with: ${SUGGESTIONS.slice(0, 4).join(' · ')}`
  }
  return facts.map((f) => f.a).join('\n\n')
}

export const CONTEXT = FACTS.map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n')
