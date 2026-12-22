import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'

/**
 * A big map's layout, worked out off the page: the same forces the Map uses (graph-canvas.tsx), stepped here so the
 * page keeps drawing every frame while thousands of dots settle. Each step of a 10,000-dot map took most of a frame's
 * time, and the Map ran at a dozen frames a second for the ten seconds it took to settle. Where the dots are is sent
 * back every few steps, as x and y pairs in the order they came, and once more, `done`, when it rests.
 */
type Ask = {
  /** x, y, r, ring reach, and whether it has links, for each dot. */
  dots: Float64Array
  links: Uint32Array
  heat: number
  big: boolean
  look: { linkLength: number; linkPull: number; push: number; centre: number }
  hold: number
  /** How long the first steps run before the first answer, in ms. */
  wait: number
}
type Dot = SimulationNodeDatum & { r: number; reach: number; linked: boolean }

let running: ReturnType<typeof setTimeout> | null = null
self.onmessage = ({ data }: MessageEvent<Ask>) => {
  if (running) clearTimeout(running)
  const { dots: flat, links: pairs, heat, big, look: t, hold } = data
  const nodes: Dot[] = []
  for (let at = 0; at < flat.length; at += 5) nodes.push({ x: flat[at], y: flat[at + 1], r: flat[at + 2], reach: flat[at + 3], linked: !!flat[at + 4] })
  const links: { source: number; target: number }[] = []
  for (let at = 0; at < pairs.length; at += 2) links.push({ source: pairs[at], target: pairs[at + 1] })
  const pull = (dot: Dot): number => (dot.linked ? t.centre : Math.max(t.centre, hold))
  const sim = forceSimulation(nodes).stop()
    .force('link', forceLink<Dot, { source: number; target: number }>(links).distance((line) => t.linkLength + (line.source as unknown as Dot).r + (line.target as unknown as Dot).r).strength(t.linkPull))
    .force('charge', forceManyBody<Dot>().strength((dot) => (-40 - dot.r * 6) * t.push).distanceMax(320))
    .force('collide', forceCollide<Dot>((dot) => dot.reach))
    .force('x', forceX<Dot>(0).strength(pull))
    .force('y', forceY<Dot>(0).strength(pull))
    .force('center', forceCenter(0, 0))
  // A big map settles in about 90 steps, not 135: still and quiet a second or so sooner, nearly the same shape.
  if (big) sim.alphaDecay(0.075)
  // The first answer after most of a blink of steps, so the map first seen is nearly in shape; then a frame or so at a time.
  let wait = data.wait
  sim.alpha(heat)
  const send = (done: boolean): void => {
    const at = new Float64Array(nodes.length * 2)
    nodes.forEach((dot, n) => ((at[n * 2] = dot.x!), (at[n * 2 + 1] = dot.y!)))
    self.postMessage({ at, done }, { transfer: [at.buffer] })
  }
  // A few steps, then sent, then the next few after a breath, so a new ask (the settings changed) is heard between.
  // A big map stops refining a second and a half after it is first seen: by then it is in its shape, and the rest
  // of the cooling only nudged dots by less than a dot while every frame was drawn again for it.
  const started = performance.now() + wait
  const run = (): void => {
    const until = performance.now() + wait
    wait = 60
    while (sim.alpha() > sim.alphaMin() && performance.now() < until) sim.tick()
    const done = sim.alpha() <= sim.alphaMin() || (big && performance.now() > started + 1500)
    send(done)
    running = done ? null : setTimeout(run, 0)
  }
  run()
}
