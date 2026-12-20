import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { FILLED, OUTLINE, pieceName, squareName, type Placement, type Sym } from '../lib/chess'

export const LIGHT = '#f0d9b5'
export const DARK = '#b58863'

export function Piece({ sym, x = 0, y = 0, size = 1, opacity = 1 }: { sym: Sym; x?: number; y?: number; size?: number; opacity?: number }) {
  const k = sym.toUpperCase()
  const white = sym === k
  return (
    <g transform={`translate(${x} ${y})`} opacity={opacity} aria-hidden="true">
      <text
        x={0.5 * size}
        y={0.53 * size}
        fontSize={0.86 * size}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-chess)"
        fill={white ? '#fdfcf8' : '#18140f'}
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        {FILLED[k]}
      </text>
      <text
        x={0.5 * size}
        y={0.53 * size}
        fontSize={0.86 * size}
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="var(--font-chess)"
        fill="#14110d"
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        {OUTLINE[k]}
      </text>
    </g>
  )
}

export interface BoardProps {
  placement: Placement
  showPieces?: boolean
  size?: number | string
  highlights?: Map<number, string> // square -> colour
  marks?: Map<number, 'correct' | 'wrong' | 'missing'>
  cursor?: number | null
  onSquare?: (sq: number, e: React.PointerEvent | React.MouseEvent) => void
  onSquarePointerDown?: (sq: number, e: React.PointerEvent) => void
  label?: string
  className?: string
  children?: ReactNode
  coords?: boolean
  animatePieces?: boolean
  flat?: boolean
}

export function Board({ placement, showPieces = true, size = '100%', highlights, marks, cursor, onSquare, onSquarePointerDown, label, className, children, coords = false, animatePieces = false, flat = false }: BoardProps) {
  const reduce = useReducedMotion()
  const squares = []
  for (let sq = 0; sq < 64; sq++) {
    const f = sq % 8
    const r = Math.floor(sq / 8)
    const x = f
    const y = 7 - r
    const dark = (f + r) % 2 === 0
    squares.push(
      <rect
        key={sq}
        x={x}
        y={y}
        width={1}
        height={1}
        fill={highlights?.get(sq) ?? (dark ? DARK : LIGHT)}
        onClick={onSquare ? (e) => onSquare(sq, e) : undefined}
        onPointerDown={onSquarePointerDown ? (e) => onSquarePointerDown(sq, e) : undefined}
        style={{ cursor: onSquare ? 'pointer' : 'default' }}
      />,
    )
  }
  const pieces = showPieces
    ? [...placement.entries()].map(([sq, s]) => {
        const f = sq % 8
        const r = Math.floor(sq / 8)
        const key = `${sq}-${s}`
        if (animatePieces && !reduce) {
          return (
            <motion.g key={key} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 24 }} style={{ transformOrigin: `${f + 0.5}px ${7 - r + 0.5}px` }}>
              <Piece sym={s} x={f} y={7 - r} />
            </motion.g>
          )
        }
        return <Piece key={key} sym={s} x={f} y={7 - r} />
      })
    : null

  const description = [...placement.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([sq, s]) => `${pieceName(s)} on ${squareName(sq)}`)
    .join(', ')

  return (
    <svg
      viewBox="-0.0 -0.0 8 8"
      width={size}
      height={size}
      role="img"
      aria-label={label ? `${label}. ${showPieces ? description : 'Pieces hidden.'}` : undefined}
      className={className}
      style={{ display: 'block', borderRadius: flat ? 0 : 10, boxShadow: flat ? 'none' : '0 20px 60px rgba(0,0,0,.45), 0 0 0 1px rgba(255,255,255,.06)' }}
    >
      {squares}
      {coords &&
        Array.from({ length: 8 }, (_, i) => (
          <g key={i} fontSize={0.2} fontFamily="var(--font-sans)" fontWeight={600} aria-hidden="true">
            <text x={0.06} y={7 - i + 0.26} fill={i % 2 === 0 ? LIGHT : DARK}>{i + 1}</text>
            <text x={i + 0.72} y={7.9} fill={i % 2 === 0 ? LIGHT : DARK}>{'abcdefgh'[i]}</text>
          </g>
        ))}
      {marks &&
        [...marks.entries()].map(([sq, m]) => {
          const f = sq % 8
          const y = 7 - Math.floor(sq / 8)
          const colour = m === 'correct' ? '#0aac23' : m === 'wrong' ? '#eb6263' : '#338ced'
          return <rect key={`m${sq}`} x={f + 0.06} y={y + 0.06} width={0.88} height={0.88} rx={0.12} fill="none" stroke={colour} strokeWidth={0.09} strokeDasharray={m === 'missing' ? '0.12 0.08' : undefined} pointerEvents="none" />
        })}
      {pieces}
      {cursor != null && <rect x={(cursor % 8) + 0.04} y={7 - Math.floor(cursor / 8) + 0.04} width={0.92} height={0.92} rx={0.1} fill="none" stroke="#e9b949" strokeWidth={0.1} pointerEvents="none" />}
      {children}
    </svg>
  )
}
