/**
 * The Map's layout worker (map-layout.worker.ts), started. A module of its own, built into a chunk of its own
 * (electron.vite.config.ts `manualChunks`): Vite writes the worker's address into whichever chunk holds this line,
 * and with source maps on it maps that whole chunk again, finely, to do it. In a page's main chunk of many megabytes
 * that took the build past 4 GB and out of memory; in a chunk of a few lines it costs nothing.
 */
export const startLayout = (): Worker => new Worker(new URL('./map-layout.worker.ts', import.meta.url), { type: 'module' })
