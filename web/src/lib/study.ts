/** Anonymous human study: opt-in submission of brain-test scores to a Supabase table, aggregates read back. */
const URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? ''

export const STUDY_ENABLED = Boolean(URL && KEY)

export type Rating = 'none' | 'casual' | 'club_u1600' | 'club_1600_2000' | 'expert_2000_plus'
export const RATING_LABEL: Record<Rating, string> = {
  none: 'Never really played',
  casual: 'Casual player',
  club_u1600: 'Club player, under 1600',
  club_1600_2000: 'Club player, 1600–2000',
  expert_2000_plus: 'Expert, 2000+',
}

export interface Trial { position_id: string; board: 'real' | 'random'; correct: number; total: number; rating: Rating | null }
export interface BoardStat { position_id: string; board: 'real' | 'random'; n: number; mean_pct: number }
export interface OverallStat { board: 'real' | 'random'; n: number; mean_pct: number; sd_pct: number | null }

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }

export async function submitTrial(t: Trial): Promise<void> {
  const r = await fetch(`${URL}/rest/v1/trials`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(t) })
  if (!r.ok) throw new Error(`submit failed (${r.status})`)
}

export async function fetchStats(): Promise<{ boards: BoardStat[]; overall: OverallStat[] }> {
  const [a, b] = await Promise.all([
    fetch(`${URL}/rest/v1/trial_stats?select=*`, { headers }),
    fetch(`${URL}/rest/v1/trial_overall?select=*`, { headers }),
  ])
  if (!a.ok || !b.ok) throw new Error('stats failed')
  return { boards: await a.json(), overall: await b.json() }
}
