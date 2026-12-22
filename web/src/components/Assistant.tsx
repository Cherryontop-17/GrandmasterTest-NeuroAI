import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CONFIG } from '../lib/data'
import { CONTEXT, SUGGESTIONS, localAnswer } from '../lib/knowledge'

/**
 * Side-panel assistant. Works with no key at all: a built-in answerer retrieves facts from the
 * page's own data. Paste a Gemini API key (kept in this browser only) and the same facts are
 * handed to the model as context for free-form answers. Nothing is sent anywhere otherwise.
 */
type Msg = { role: 'user' | 'bot'; text: string; via?: 'local' | 'gemini' }
const KEY_STORE = 'gm-gemini-key'
const GEMINI_MODEL = (CONFIG.experiment.models as { provider: string; model: string }[]).find((m) => m.provider === 'gemini')?.model ?? 'gemini-2.5-flash'
const SYSTEM = `You are the assistant for "${CONFIG.title}", a website that re-runs the Chase & Simon chess-memory experiment on AI vision models. Answer visitors' questions using ONLY the facts below. If the facts do not cover the question, say so briefly and suggest a nearby topic. Be concise: two to four sentences, plain language, no markdown headers. Quote numbers exactly as given.\n\nFACTS:\n${CONTEXT}`

async function askGemini(key: string, history: Msg[]): Promise<string> {
  const contents = history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] }))
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents, generationConfig: { temperature: 0.2, maxOutputTokens: 400 } }),
  })
  if (!res.ok) throw new Error(res.status === 400 || res.status === 403 ? 'Gemini rejected the key.' : res.status === 429 ? 'Gemini rate limit reached. Try again in a minute.' : `Gemini error ${res.status}.`)
  const data = await res.json()
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? ''
  if (!text.trim()) throw new Error('Gemini returned an empty answer.')
  return text.trim()
}

export function Assistant() {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([{ role: 'bot', text: `Hi! Ask me anything about this project: the science, the numbers, the methods. I answer from the page's own data.`, via: 'local' }])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [key, setKey] = useState(() => { try { return localStorage.getItem(KEY_STORE) ?? '' } catch { return '' } })
  const [showSettings, setShowSettings] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: reduce ? 'auto' : 'smooth' }) }, [msgs, busy, reduce])
  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); openerRef.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  function saveKey(v: string) {
    setKey(v)
    try { if (v) localStorage.setItem(KEY_STORE, v); else localStorage.removeItem(KEY_STORE) } catch { /* private mode */ }
  }

  async function send(text: string) {
    const q = text.trim()
    if (!q || busy) return
    setInput('')
    const next: Msg[] = [...msgs, { role: 'user', text: q }]
    setMsgs(next)
    setBusy(true)
    try {
      if (key) {
        const a = await askGemini(key, next.filter((m) => m.role === 'user' || m.via === 'gemini').slice(-8))
        setMsgs((m) => [...m, { role: 'bot', text: a, via: 'gemini' }])
      } else {
        await new Promise((r) => setTimeout(r, reduce ? 0 : 350))
        setMsgs((m) => [...m, { role: 'bot', text: localAnswer(q), via: 'local' }])
      }
    } catch (e) {
      setMsgs((m) => [...m, { role: 'bot', text: `${(e as Error).message} Falling back to the built-in answer:\n\n${localAnswer(q)}`, via: 'local' }])
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <>
      <button
        ref={openerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="fixed right-5 bottom-5 z-50 inline-flex items-center gap-2 rounded-full border border-gold-400/50 bg-ink-800/90 px-4 py-2.5 text-sm font-medium text-ivory-50 shadow-lg backdrop-blur transition hover:border-gold-400 hover:text-gold-400"
        aria-expanded={open}
        aria-controls="assistant-panel"
      >
        <span aria-hidden="true">✦</span> Ask about this
      </button>
      <AnimatePresence>
        {open && (
          <motion.aside
            id="assistant-panel"
            key="panel"
            role="dialog"
            aria-label="Ask about this project"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-ivory-100/10 bg-ink-900/95 shadow-2xl backdrop-blur-md"
            initial={reduce ? false : { x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { x: 40, opacity: 0, transition: { duration: 0.2 } }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="flex items-center justify-between border-b border-ivory-100/10 px-5 py-4">
              <div>
                <p className="display text-lg text-ivory-50">✦ Ask about this</p>
                <p className="text-xs text-ivory-500">{key ? `Answers by Gemini (${GEMINI_MODEL}), grounded in this page` : 'Built-in answers from this page\u2019s data. No key needed.'}</p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" className="rounded-full px-2 py-1 text-sm text-ivory-500 hover:text-ivory-50" onClick={() => setShowSettings((s) => !s)} aria-expanded={showSettings} aria-controls="assistant-settings" title="Connect a model">⚙<span className="sr-only"> Settings</span></button>
                <button type="button" className="rounded-full px-2 py-1 text-sm text-ivory-500 hover:text-ivory-50" onClick={() => { setOpen(false); openerRef.current?.focus() }} aria-label="Close">✕</button>
              </div>
            </header>
            {showSettings && (
              <div id="assistant-settings" className="border-b border-ivory-100/10 bg-ink-800/60 px-5 py-4 text-sm">
                <label htmlFor="gemini-key" className="font-medium text-ivory-50">Gemini API key <span className="font-normal text-ivory-500">(optional, free tier works)</span></label>
                <p className="mt-1 text-xs text-ivory-500">Kept only in this browser\u2019s storage and sent only to Google when you ask a question. Without it, the assistant answers from a built-in fact list.</p>
                <div className="mt-2 flex gap-2">
                  <input id="gemini-key" type="password" autoComplete="off" value={key} onChange={(e) => saveKey(e.target.value)} placeholder="AIza…" className="min-w-0 flex-1 rounded-lg border border-ivory-100/15 bg-ink-950/60 px-3 py-2 text-ivory-50 placeholder:text-ivory-500" />
                  {key && <button type="button" className="btn-ghost px-3 py-2" onClick={() => saveKey('')}>Clear</button>}
                </div>
                <a className="mt-2 inline-block text-xs text-gold-400 hover:underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Get a free key ↗</a>
              </div>
            )}
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === 'user' ? 'rounded-br-md bg-gold-400/90 text-ink-950' : 'rounded-bl-md border border-ivory-100/10 bg-ink-800/80 text-ivory-100'}`}>
                    {m.text}
                    {m.role === 'bot' && i > 0 && <span className="mt-1.5 block text-[10px] uppercase tracking-wider text-ivory-500">{m.via === 'gemini' ? 'Gemini · grounded' : 'from page data'}</span>}
                  </div>
                </div>
              ))}
              {busy && <p className="text-xs text-ivory-500" role="status">Thinking…</p>}
            </div>
            <div className="border-t border-ivory-100/10 px-5 py-3">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {SUGGESTIONS.map((s) => <button key={s} type="button" className="rounded-full border border-ivory-100/15 px-2.5 py-1 text-xs text-ivory-300 transition hover:border-gold-400 hover:text-gold-400" onClick={() => send(s)}>{s}</button>)}
              </div>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input) }}>
                <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" aria-label="Your question" className="min-w-0 flex-1 rounded-full border border-ivory-100/15 bg-ink-950/60 px-4 py-2 text-sm text-ivory-50 placeholder:text-ivory-500" />
                <button type="submit" className="btn-primary px-4 py-2" disabled={busy || !input.trim()}>Send</button>
              </form>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>,
    document.body,
  )
}
