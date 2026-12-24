import { makeLand, type LandAsk } from './words-land'

/** The land of the words used most, worked out off the page (words-land.ts), and handed over whole. */
self.onmessage = ({ data }: MessageEvent<LandAsk>) => {
  const made = makeLand(data)
  self.postMessage(made, { transfer: [made.points.buffer] })
}
