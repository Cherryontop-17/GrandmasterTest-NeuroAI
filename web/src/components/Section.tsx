import { motion, useReducedMotion } from 'framer-motion'
import type { ReactNode } from 'react'

export function Section({ id, eyebrow, title, intro, children, wide = false }: { id: string; eyebrow?: string; title: string; intro?: string; children: ReactNode; wide?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <section id={id} className="scroll-mt-20 py-20 md:py-28" aria-labelledby={`${id}-title`}>
      <div className={`mx-auto px-6 ${wide ? 'max-w-7xl' : 'max-w-6xl'}`}>
        <motion.header
          className="mb-10 max-w-3xl"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
        >
          {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
          <h2 id={`${id}-title`} className="display text-4xl font-light text-ivory-50 md:text-5xl">{title}</h2>
          {intro && <p className="mt-4 text-lg leading-relaxed text-ivory-300">{intro}</p>}
        </motion.header>
        {children}
      </div>
    </section>
  )
}

export function DataTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-4 text-sm">
      <summary className="cursor-pointer text-ivory-500 hover:text-ivory-100">View as data table</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="data">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>{r.map((v, j) => <td key={j}>{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
