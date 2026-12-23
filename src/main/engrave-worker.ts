import { parentPort } from 'node:worker_threads'
import { engrave, faint, type EngravedShape, type Pixels } from './engrave'
import { hidden } from './loose-ink'
import type { Occlusion } from './occlusion'

export type Asked = { of: Pixels | string; shape: EngravedShape; light: boolean; /** Not cut when lines would show nothing of it. */ unlessFaint?: boolean } | { of: { data: Uint8Array; width: number; height: number }; occlusion: Occlusion; shown: boolean }

/** The system's pixels (blue first) as a canvas's (red first), and back: the same swap. */
const swap = (from: Uint8Array): Uint32Array => {
  const out = new Uint8Array(from.length)
  for (let q = 0; q < from.length; q += 4) out.set([from[q + 2], from[q + 1], from[q], 255], q)
  return new Uint32Array(out.buffer)
}

/** The thread a card's pictures are cut on (engraved.ts asks it), one at a time: some 40 ms each, never on main. */
parentPort?.on('message', ({ id, asked }: { id: number; asked: Asked }) => {
  try {
    if ('occlusion' in asked) {
      const pixels = swap(asked.of.data)
      hidden(pixels, asked.of.width, asked.of.height, asked.occlusion, asked.shown)
      parentPort?.postMessage({ id, bytes: new Uint8Array(swap(new Uint8Array(pixels.buffer)).buffer) })
    } else parentPort?.postMessage({ id, bytes: asked.unlessFaint && typeof asked.of !== 'string' && faint(asked.of) ? undefined : engrave(asked.of, asked.shape, asked.light) })
  } catch (error) {
    parentPort?.postMessage({ id, error: String(error) })
  }
})
