import results from '../data/results.json'
import heatmaps from '../data/heatmaps.json'
import positions from '../data/positions.json'
import human from '../data/human_reference.json'
import provenance from '../data/provenance.json'
import renderSettings from '../data/render_settings.json'
import reconstructions from '../data/reconstructions.json'
import config from '../../../project_config.json'

export type Cond = 'clear' | 'medium' | 'heavy'
export const CONDS: Cond[] = ['clear', 'medium', 'heavy']
export const COND_LABEL: Record<Cond, string> = { clear: 'Clear', medium: 'Medium blur', heavy: 'Heavy blur' }

export interface CI { mean: number | null; lo: number | null; hi: number | null; n: number }
export interface ModelResult {
  id: string
  accuracy: Partial<Record<Cond, { real: CI; random: CI }>>
  gap: Partial<Record<Cond, CI & { wilcoxon_p?: number | null }>>
  normalization: Partial<Record<Cond, CI & { chance: number; t_p: number | null; top_quartile_share: number | null; n_wrong_placements: number }>>
  validity: Partial<Record<Cond, { real: number; random: number }>>
  gap_trend?: { mean: number | null; lo: number | null; hi: number | null; wilcoxon_p?: number | null; slope_per_level?: CI }
  chunks?: Partial<Record<Cond, Partial<Record<'real' | 'random', ChunkStats>>>>
}
export interface ChunkStats {
  chunked: CI
  isolated: CI
  diff: (CI & { wilcoxon_p?: number | null }) | null
  coherence: { mean: number | null; lo: number | null; hi: number | null; n_pairs: number }
  share_chunked: number
}

export const RESULTS = results as unknown as {
  conditions: Cond[]
  condition_settings: Record<Cond, { downscale_to: number; blur: number; contrast: number }>
  models: ModelResult[]
  n_positions: number
  run_log: { models?: { id: string; model: string; status: string; responses?: number }[]; pilot?: boolean }
  prompt: string
}
export const RECON = reconstructions as Record<string, Record<string, string | null>>
export const HEATMAPS = heatmaps as { frequency: Record<string, number[]>; models: Record<string, Record<string, number[]>> }
export const POSITIONS = positions as { id: string; real: string; random: string; n: number }[]
export const HUMAN = human as {
  sources: { key: string; citation: string; verified: boolean; quotes: { page: string; text: string }[]; figures: { group: string; board: string; pct: number; basis?: string }[]; todo?: string }[]
}
export const PROVENANCE = provenance as Record<string, unknown> & { source: string; sha256: string; games_scanned: number; frequency_games: number; frequency_positions: number }
export const RENDER = renderSettings as Record<string, unknown>
export const CONFIG = config

export const MODEL_LABEL: Record<string, string> = {
  baseline_frequency: 'No-vision baseline',
  baseline_random: 'Random placement',
  gemini: 'Gemini 3.5 Flash-Lite',
  gemini_31: 'Gemini 3.1 Flash-Lite',
  gemini_flash: 'Gemini 3 Flash',
  claude: 'Claude',
  openai: 'GPT',
  groq: 'Llama (Groq)',
}
export function label(id: string) {
  const spec = CONFIG.experiment.models.find((m) => m.id === id) as { model: string; label?: string } | undefined
  const base = spec?.label ?? MODEL_LABEL[id] ?? spec?.model ?? id
  const n = RESULTS.models.find((m) => m.id === id)?.accuracy.clear?.real.n
  return n && n < RESULTS.n_positions ? `${base} (pilot, ${n} boards)` : base
}
export function modelName(id: string) {
  const ran = RESULTS.run_log.models?.find((m) => m.id === id)
  return ran?.model ?? CONFIG.experiment.models.find((m) => m.id === id)?.model ?? ''
}

export const AI_MODELS = RESULTS.models.filter((m) => !m.id.startsWith('baseline'))
export const BASELINES = RESULTS.models.filter((m) => m.id.startsWith('baseline'))
export const HAS_AI = AI_MODELS.length > 0

export const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
export function colorFor(id: string) {
  const all = RESULTS.models.map((m) => m.id)
  return SERIES[all.indexOf(id) % SERIES.length]
}
export const pct = (x: number | null | undefined, d = 0) => (x == null ? '—' : `${(x * 100).toFixed(d)}%`)
export const pp = (x: number | null | undefined, d = 1) => (x == null ? '—' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(d)} pp`)

/** Human reference points used in the "test yourself" comparison. */
export const HUMAN_POINTS = (() => {
  const t = HUMAN.sources.find((s) => s.key === 'gobet_simon_1996_templates')!
  const sc = HUMAN.sources.find((s) => s.key === 'simon_chase_1973')!
  const get = (src: typeof t, g: string, b: string) => src.figures.find((f) => f.group === g && f.board === b)?.pct ?? null
  return {
    real: [
      { group: 'Master', pct: get(t, 'Master', 'real'), src: 'Gobet & Simon 1996' },
      { group: 'Expert', pct: get(t, 'Expert', 'real'), src: 'Gobet & Simon 1996' },
      { group: 'Class A', pct: get(sc, 'Class A', 'real'), src: 'Simon & Chase 1973' },
      { group: 'Novice', pct: get(sc, 'Novice', 'real'), src: 'Simon & Chase 1973' },
    ],
    random: [
      { group: 'Master', pct: get(t, 'Master', 'random'), src: 'Gobet & Simon 1996' },
      { group: 'Expert', pct: get(t, 'Expert', 'random'), src: 'Gobet & Simon 1996' },
      { group: 'Class A', pct: get(t, 'Class A', 'random'), src: 'Gobet & Simon 1996' },
      { group: 'All levels', pct: get(sc, 'All levels', 'random'), src: 'Simon & Chase 1973 (≈3–4 of ~25 pieces)' },
    ],
  }
})()

/** Percentile rank (0..1) of each square for each piece symbol, from real-game frequency counts: 1 = most typical. */
export const TYPICALITY: Record<string, number[]> = Object.fromEntries(
  Object.entries(HEATMAPS.frequency).map(([sym, counts]) => {
    const order = [...counts.keys()].sort((a, b) => counts[a] - counts[b])
    const pct = new Array<number>(64).fill(0)
    order.forEach((sq, rank) => { pct[sq] = rank / 63 })
    return [sym, pct]
  }),
)
