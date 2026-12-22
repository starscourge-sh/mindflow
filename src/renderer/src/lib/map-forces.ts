import { forceCenter, forceCollide, forceLink, forceManyBody, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force'
import type { MapLook } from './map-look'

/** A dot as the layout sees it: its size, and how many links it has. */
export type Body = SimulationNodeDatum & { r: number; links: number }
/** The Map's "Layout" settings. */
export type Forces = Pick<MapLook, 'centre' | 'push' | 'linkPull' | 'linkLength'>
/** The size of a dot with few links, in the map's own units. */
export const DOT = 4

/**
 * The Map's layout, for the page (graph-canvas.tsx) and its worker (map-layout.worker.ts) alike: what is linked gathers
 * into shapes of its own, a much-linked note's fan out round it as a star, and groups stand apart (the owner, 22 Dec: "i
 * actually prefer the shapes of the old version"). Two things make them: every link pulls as hard as the next, however
 * many its ends have, and a dot pushes only those near it. With a push that reached everywhere and a pull shared out
 * among a hub's links, the whole book settled into one even disc.
 */
export function layMap<B extends Body, L extends SimulationLinkDatum<B>>(sim: Simulation<B, L>, links: L[], look: Forces): void {
  const ends = (link: L): [B, B] => [link.source as B, link.target as B]
  sim
    .force('link', forceLink<B, L>(links).distance((link) => look.linkLength + ends(link)[0].r + ends(link)[1].r).strength(0.3 * look.linkPull))
    .force('charge', forceManyBody<B>().strength((dot) => -(28 + dot.r * 6.5) * look.push).distanceMax(320))
    .force('collide', forceCollide<B>((dot) => dot.r + 2))
    .force('x', forceX<B>(0).strength(look.centre))
    .force('y', forceY<B>(0).strength(look.centre))
    .force('center', forceCenter(0, 0))
    // A big map settles in about 90 steps: still and quiet a second or so sooner, nearly the same shape.
    .alphaDecay(sim.nodes().length > 2000 ? 0.075 : 0.0228)
}

/**
 * Where the dots start: each group of notes that link among themselves gathered round its own middle, the groups wound
 * out from the biggest, so the map opens nearly in its shapes and no group has to untangle itself from the next.
 */
export function windOut(groups: SimulationNodeDatum[][]): void {
  const step = 10
  let before = 0
  ;[...groups].sort((a, b) => b.length - a.length).forEach((group, g) => {
    const out = g ? step * Math.sqrt(before + group.length / 2) * 1.15 : 0, turn = g * 2.39996
    group.forEach((dot, i) => {
      if (dot.fx != null) return
      const r = step * Math.sqrt(0.5 + i), a = i * 2.39996
      dot.x = Math.cos(turn) * out + Math.cos(a) * r
      dot.y = Math.sin(turn) * out + Math.sin(a) * r
    })
    before += group.length
  })
}
