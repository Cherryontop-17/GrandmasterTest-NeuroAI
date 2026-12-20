export type Sym = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K' | 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type Placement = Map<number, Sym> // square index a1=0 .. h8=63

export const FILES = 'abcdefgh'
export const FILLED: Record<string, string> = { K: '\u265a', Q: '\u265b', R: '\u265c', B: '\u265d', N: '\u265e', P: '\u265f' }
export const OUTLINE: Record<string, string> = { K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658', P: '\u2659' }
export const NAMES: Record<string, string> = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' }

export function squareName(sq: number): string {
  return FILES[sq % 8] + (Math.floor(sq / 8) + 1)
}
export function pieceName(s: Sym): string {
  return `${s === s.toUpperCase() ? 'white' : 'black'} ${NAMES[s.toUpperCase()]}`
}

export function parseFen(fen: string): Placement {
  const out: Placement = new Map()
  const ranks = fen.trim().split(' ')[0].split('/')
  ranks.slice(0, 8).forEach((row, i) => {
    const rank = 7 - i
    let file = 0
    for (const ch of row) {
      if (/\d/.test(ch)) file += Number(ch)
      else {
        if (file < 8) out.set(rank * 8 + file, ch as Sym)
        file += 1
      }
    }
  })
  return out
}

export function pieceList(p: Placement): Sym[] {
  return [...p.values()].sort((a, b) => order(a) - order(b))
}
const ORDER = 'KQRBNPkqrbnp'
function order(s: string) {
  return ORDER.indexOf(s)
}

export function score(target: Placement, guess: Placement) {
  let correct = 0
  for (const [sq, s] of target) if (guess.get(sq) === s) correct++
  return { correct, total: target.size, pct: target.size ? (100 * correct) / target.size : 0 }
}

export function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296
    const j = s % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Squares attacked by the piece on `sq` given the full placement (used for the defence relation). */
export function attacks(p: Placement, sq: number): number[] {
  const s = p.get(sq)
  if (!s) return []
  const f = sq % 8
  const r = Math.floor(sq / 8)
  const white = s === s.toUpperCase()
  const out: number[] = []
  const push = (ff: number, rr: number) => { if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) out.push(rr * 8 + ff) }
  const slide = (dirs: [number, number][]) => {
    for (const [df, dr] of dirs) {
      let ff = f + df, rr = r + dr
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        out.push(rr * 8 + ff)
        if (p.has(rr * 8 + ff)) break
        ff += df; rr += dr
      }
    }
  }
  switch (s.toUpperCase()) {
    case 'P': { const dr = white ? 1 : -1; push(f - 1, r + dr); push(f + 1, r + dr); break }
    case 'N': for (const [df, dr] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] as [number, number][]) push(f + df, r + dr); break
    case 'K': for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as [number, number][]) push(f + df, r + dr); break
    case 'B': slide([[1, 1], [1, -1], [-1, 1], [-1, -1]]); break
    case 'R': slide([[1, 0], [-1, 0], [0, 1], [0, -1]]); break
    case 'Q': slide([[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]); break
  }
  return out
}

/** Chunks = connected groups of same-colour pieces linked by defence (mirrors experiment/src/grandmaster/chunks.py). */
export function chunks(p: Placement): number[][] {
  const adj = new Map<number, Set<number>>()
  for (const sq of p.keys()) adj.set(sq, new Set())
  for (const [sq, s] of p) {
    const white = s === s.toUpperCase()
    for (const t of attacks(p, sq)) {
      const o = p.get(t)
      if (o && (o === o.toUpperCase()) === white) { adj.get(sq)!.add(t); adj.get(t)!.add(sq) }
    }
  }
  const seen = new Set<number>()
  const groups: number[][] = []
  for (const sq of p.keys()) {
    if (seen.has(sq) || adj.get(sq)!.size === 0) continue
    const g: number[] = []
    const stack = [sq]
    while (stack.length) {
      const x = stack.pop()!
      if (seen.has(x)) continue
      seen.add(x); g.push(x)
      for (const y of adj.get(x)!) if (!seen.has(y)) stack.push(y)
    }
    groups.push(g.sort((a, b) => a - b))
  }
  return groups.sort((a, b) => b.length - a.length)
}
