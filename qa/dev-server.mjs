// The dev check's server (qa/run-one.sh <probe>+dev): the app's windows served from source, React in development with
// StrictMode, as the owner's `npm run dev` serves them. Vite only, from the app's own renderer config.
//   QA_DEV_PORT=5199 node qa/dev-server.mjs
// Not `electron-vite dev --rendererOnly`: that still starts Electron itself, on the build left in out/ and on the
// owner's real data folder. On a port of its own, strict, so it never wanders onto 5173 (the owner's dev server, whose
// windows keep their localStorage under that address), and with a cache of its own, so it never rewrites
// node_modules/.vite under the owner's running server. Runs until it is stopped (run-one stops it after the probe).
import { resolve } from 'node:path'
import { createServer } from 'vite'
import config from '../electron.vite.config.ts'

const port = Number(process.env.QA_DEV_PORT) || 5199
const renderer = config.renderer
const server = await createServer({
  configFile: false,
  ...renderer,
  // What electron-vite gives a renderer by default (its renderer preset).
  root: resolve('src/renderer'),
  envDir: resolve('.'),
  envPrefix: ['RENDERER_VITE_', 'VITE_'],
  mode: 'development',
  cacheDir: resolve('qa/local.noindex/vite-dev'),
  server: { ...renderer.server, port, strictPort: true },
  clearScreen: false
})
await server.listen()
console.log(`dev check server at http://localhost:${port}/`)
// Gone at once when stopped, and with the run that started it, even one killed outright. Never a graceful close: one
// waited on the libraries it was still preparing and outlived its run (12 Dec). Its esbuild helpers end with it.
const parent = process.ppid
setInterval(() => process.ppid !== parent && process.exit(0), 1000).unref()
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(0))
