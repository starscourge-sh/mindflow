// Run with: node --test test/map-forces.test.ts
// The Map's shapes: what is linked gathers, a hub's notes round their hub, and two groups stand apart.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { forceSimulation } from 'd3-force'
import { layMap, windOut, type Body } from '../src/renderer/src/lib/map-forces.ts'

test('two hubs, each with its own notes, settle as two shapes and not one even disc', () => {
  const group = (n: number): Body[] => Array.from({ length: n }, (_, i): Body => ({ r: i ? 4 : 10, links: i ? 1 : n - 1 }))
  const [one, two] = [group(60), group(60)]
  const links = [one, two].flatMap((all) => all.slice(1).map((dot) => ({ source: all[0], target: dot })))
  links.push({ source: one[1], target: two[1] })
  windOut([one, two])
  const sim = forceSimulation([...one, ...two]).stop()
  layMap(sim, links, { centre: 0.09, push: 1, linkPull: 1, linkLength: 30 })
  sim.tick(300)
  const middle = (all: Body[]): [number, number] => [all.reduce((sum, dot) => sum + dot.x!, 0) / all.length, all.reduce((sum, dot) => sum + dot.y!, 0) / all.length]
  const [a, b] = [middle(one), middle(two)]
  const spread = (all: Body[], at: [number, number]): number => all.reduce((sum, dot) => sum + Math.hypot(dot.x! - at[0], dot.y! - at[1]), 0) / all.length
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > spread(one, a) + spread(two, b), 'the two groups overlap')
})
