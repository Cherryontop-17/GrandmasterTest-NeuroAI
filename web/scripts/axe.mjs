// Accessibility scan of the built site with axe-core (WCAG 2.1 AA). Usage: npm run build && node scripts/axe.mjs
import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
import { resolve } from 'node:path'
import { readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'

const root = resolve(process.env.LOCALAPPDATA, 'ms-playwright')
const shell = readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop()
const executablePath = resolve(root, shell, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe')
const PORT = 4173
const server = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', shell: true })
await new Promise((r) => setTimeout(r, 2500))
let code = 1
try {
  const browser = await chromium.launch({ executablePath })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  const sections = await page.locator('main section').count()
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  for (const v of results.violations) {
    console.log(`${v.impact}: ${v.id} — ${v.help} (${v.nodes.length} nodes)`)
    for (const n of v.nodes.slice(0, 3)) console.log('   ', n.target.join(' '), '|', n.failureSummary?.split('\n')[1])
  }
  console.log(`axe: ${results.violations.length} violations, ${results.passes.length} rules passed, ${sections} sections rendered`)
  code = results.violations.length || sections < 5 ? 1 : 0
  await browser.close()
} finally {
  spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore', shell: true })
}
process.exit(code)
