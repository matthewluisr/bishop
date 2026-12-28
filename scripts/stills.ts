/**
 * Draws the still pictures of the board with the site's own renderer, for the first moment and for computers that can't draw it themselves: `npm run stills`.
 * It needs a Chrome or an Edge on this computer. Where it isn't found, `CHROME` says where it is. Names after the command limit it to those pictures.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'
import { views } from '../src/table/views'

const root = resolve(import.meta.dirname, '..'), to = join(root, 'src/table/stills')
const browsers = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']
export async function stills(only: string[]) {
  const chrome = process.env.CHROME ?? browsers.find(existsSync), home = mkdtempSync(join(tmpdir(), 'stills-')), names = ['print', 'piece', 'corner', ...Object.keys(views)].filter(n => !only.length || only.includes(n))
  if (!chrome) throw new Error('No browser found. Set CHROME to the path of one.')
  const server = await createServer({ root, configFile: false, logLevel: 'error', cacheDir: join(home, 'vite'), server: { host: '127.0.0.1', port: 0, ws: false }, plugins: [{ name: 'page', configureServer: s => { s.middlewares.use((q, r, next) => { if (q.url !== '/') { next(); return } r.setHeader('content-type', 'text/html'); r.end('<!doctype html><style>@font-face{font-family:"Hanken Grotesk";font-weight:100 900;src:url(/node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2)}</style><script type="module" src="/scripts/still-page.ts"></script>') }) } }] })
  await server.listen()
  const { port } = server.httpServer!.address() as { port: number }, run = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(home, 'browser')}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  try {
    const at = await new Promise<string>((done, fail) => { let said = ''; run.stderr.on('data', d => { said += d; const m = said.match(/listening on (ws:\S+)/); if (m) done(m[1]) }); run.on('exit', () => fail(new Error(said))) })
    const line = new WebSocket(at), waiting = new Map<number, (r: { result?: Record<string, never>; error?: { message: string } }) => void>()
    await new Promise(r => line.addEventListener('open', r, { once: true }))
    line.addEventListener('message', e => { const m = JSON.parse(e.data as string); if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id) } })
    let n = 0
    const ask = (method: string, params: object, sessionId?: string) => new Promise<never>((done, fail) => { waiting.set(++n, m => (m.error ? fail(new Error(m.error.message)) : done(m.result as never))); line.send(JSON.stringify({ id: n, method, params, sessionId })) })
    const { targetId } = await ask('Target.createTarget', { url: `http://127.0.0.1:${port}/` }) as { targetId: string }, { sessionId } = await ask('Target.attachToTarget', { targetId, flatten: true }) as { sessionId: string }
    const value = async (expression: string) => { const r = await ask('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId) as { result: { value?: string }; exceptionDetails?: { exception?: { description?: string } } }; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'failed'); return r.result.value }
    while (await value('typeof still') !== 'function') await new Promise(r => setTimeout(r, 100))
    mkdirSync(to, { recursive: true })
    for (const name of names) for (const mode of name === 'print' ? ['light'] : ['light', 'dark']) {
      const file = name === 'print' ? 'print.webp' : `${name}-${mode}.webp`, data = Buffer.from((await value(`still('${name}', ${mode === 'dark'})`))!, 'base64')
      writeFileSync(join(to, file), data); console.log(file, `${Math.round(data.length / 1024)} KB`)
    }
  } finally { const over = new Promise(r => run.once('exit', r)); if (run.exitCode === null && run.kill()) await over; await server.close(); rmSync(home, { recursive: true, force: true, maxRetries: 9, retryDelay: 200 }) }
}
