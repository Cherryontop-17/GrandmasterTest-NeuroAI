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
