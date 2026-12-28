import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

/** Runs `src/first-paint.js` before the page is drawn. The Bishop server allows no scripts inside a page, so there it's a file of its own. */
function firstPaint(server: boolean): Plugin {
  const code = readFileSync(`${import.meta.dirname}/src/first-paint.js`, 'utf8')
  return {
    name: 'first-paint',
    transformIndexHtml: (_, { bundle }) => [bundle && server ? { tag: 'script', attrs: { src: '/first-paint.js' }, injectTo: 'head-prepend' } : { tag: 'script', children: code, injectTo: 'head-prepend' }],
    generateBundle() { if (server) this.emitFile({ type: 'asset', fileName: 'first-paint.js', source: code }) },
  }
}

/**
 * Demo build (default): one self-contained HTML file on sample data.
 * Server build (--mode server): normal files for the Bishop server, with the sample data left out.
 */
export default defineConfig(({ mode }) => {
  const server = mode === 'server'
  return {
    plugins: [react(), tailwindcss(), firstPaint(server), ...(server ? [] : [viteSingleFile()])],
    build: { outDir: server ? 'dist-server' : 'dist', chunkSizeWarningLimit: 800 },
    resolve: { alias: server ? [{ find: /^.*\/(mock\/(mockApi|demo|faces)|features\/(design|DemoPanel))$/, replacement: `${import.meta.dirname}/src/api/mock/off.ts` }] : [] },
    server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  }
})
