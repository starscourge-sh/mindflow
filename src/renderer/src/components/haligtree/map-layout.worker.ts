import { forceSimulation } from 'd3-force'
import { layMap, type Body, type Forces } from '@/lib/map-forces'

/**
 * A map's layout, worked out off the page: the Map's own forces (lib/map-forces.ts), stepped here so the page keeps
 * drawing every frame while the dots settle. Each step of a 10,000-dot map took most of a frame's time, and the Map ran
 * at a dozen frames a second for the ten seconds it took to settle. Where the dots are is sent back every few steps, as
 * x and y pairs in the order they came, and once more, `done`, when it rests.
 */
export type Ask = {
  /** x, y, size and how many links, for each dot. */
  dots: Float64Array
  links: Uint32Array
  heat: number
  look: Forces
  /** How long the first steps run before the first answer, in ms. */
  wait: number
}

let running: ReturnType<typeof setTimeout> | null = null
self.onmessage = ({ data }: MessageEvent<Ask>) => {
  if (running) clearTimeout(running)
  const { dots: flat, links: pairs, heat, look } = data
  const nodes: Body[] = []
  for (let at = 0; at < flat.length; at += 4) nodes.push({ x: flat[at], y: flat[at + 1], r: flat[at + 2], links: flat[at + 3] })
  const links: { source: Body; target: Body }[] = []
  for (let at = 0; at < pairs.length; at += 2) links.push({ source: nodes[pairs[at]], target: nodes[pairs[at + 1]] })
  const sim = forceSimulation(nodes).stop()
  layMap(sim, links, look)
  // The first answer after most of a blink of steps, so the map first seen is nearly in shape; then a frame or so at a time.
  let wait = data.wait
  sim.alpha(heat)
  const send = (done: boolean): void => {
    const at = new Float64Array(nodes.length * 2)
    nodes.forEach((dot, n) => ((at[n * 2] = dot.x!), (at[n * 2 + 1] = dot.y!)))
    self.postMessage({ at, done }, { transfer: [at.buffer] })
  }
  // A few steps, then sent, then the next few after a breath, so a new ask (the settings changed) is heard between.
  // A map stops refining a second and a half after it is first seen: by then it is in its shape, and the rest of the
  // cooling only nudged dots by less than a dot while every frame was drawn again for it.
  const started = performance.now() + wait
  const run = (): void => {
    const until = performance.now() + wait
    wait = 60
    while (sim.alpha() > sim.alphaMin() && performance.now() < until) sim.tick()
    const done = sim.alpha() <= sim.alphaMin() || performance.now() > started + 1500
    send(done)
    running = done ? null : setTimeout(run, 0)
  }
  run()
}
