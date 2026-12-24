import type { LandAsk, LandMade } from './words-land'

/** Kept for the session: the same words are the same land, and a digest opened again has it at once. */
const known = new Map<string, Promise<LandMade>>()
window.addEventListener('haligtree:fresh', () => known.clear())
/**
 * The land for some words, worked out by a worker that ends with its answer. A module of its own, built into a chunk of
 * its own, as the Map's worker is (components/haligtree/map-layout-start.ts says why).
 */
export function landFor(ask: LandAsk): Promise<LandMade> {
  const key = JSON.stringify(ask)
  if (!known.has(key)) known.set(key, new Promise((done, fail) => {
    const worker = new Worker(new URL('./words-land.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<LandMade>) => (worker.terminate(), done(data))
    worker.onerror = (why) => (worker.terminate(), known.delete(key), fail(new Error(why.message)))
    worker.postMessage(ask)
  }))
  return known.get(key)!
}
