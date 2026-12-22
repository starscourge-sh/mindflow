import { forceCollide, forceLink, forceManyBody, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force'
import type { MapLook } from './map-look'

/** A dot as the layout sees it: its size, and how many links it has. */
export type Body = SimulationNodeDatum & { r: number; links: number }
/** The Map's "Layout" settings. */
export type Forces = Pick<MapLook, 'centre' | 'push' | 'linkPull' | 'linkLength'>
/** The size of a dot with few links, in the map's own units. */
export const DOT = 4
/** How hard one plain dot pushes the others away. */
const PUSH = 40

/**
 * The Map's layout, for the page (graph-canvas.tsx) and its worker (map-layout.worker.ts) alike: one round cloud, evenly
 * spaced, as Obsidian's graph (the owner, 21 Dec: "can we make ours closer?"). Every dot pushes every other, however far
 * (a push that stopped at a distance let the cloud clump), and all are drawn to the middle: together those settle to a
 * disc of one density. Links pull only a little on top, so what is linked leans together and a hub's notes fan out
 * round it, while a note with no links is left to drift to the rim. A hub pushes harder, so hubs stand apart.
 */
export function layMap<B extends Body, L extends SimulationLinkDatum<B>>(sim: Simulation<B, L>, links: L[], look: Forces): void {
  // In a small book there is room to spare, and the links hold closer, or two linked notes read as strangers.
  const near = Math.max(1, Math.min(5, 300 / Math.max(1, sim.nodes().length)))
  const ends = (link: L): [B, B] => [link.source as B, link.target as B]
  sim
    .force('link', forceLink<B, L>(links)
      .distance((link) => look.linkLength + ends(link)[0].r + ends(link)[1].r)
      .strength((link) => (0.06 * near * look.linkPull) / Math.max(1, Math.min(ends(link)[0].links, ends(link)[1].links))))
    .force('charge', forceManyBody<B>().strength((dot) => -(PUSH + Math.max(0, dot.r - DOT) * 60) * look.push))
    .force('collide', forceCollide<B>((dot) => dot.r + 2))
    .force('x', forceX<B>(0).strength(look.centre))
    .force('y', forceY<B>(0).strength(look.centre))
    .alphaDecay(sim.nodes().length > 2000 ? 0.075 : 0.05)
}

/**
 * Where the dots start: wound out from the middle at the very spacing they settle to, so the map opens nearly in its
 * shape and never flies apart. In the order given: what comes last starts, and mostly stays, at the rim.
 */
export function windOut(dots: SimulationNodeDatum[], look: Forces): void {
  const step = Math.sqrt((PUSH * look.push) / Math.max(0.02, look.centre))
  dots.forEach((dot, n) => {
    const out = step * Math.sqrt(n + 0.5), turn = n * 2.39996
    dot.x = Math.cos(turn) * out
    dot.y = Math.sin(turn) * out
  })
}
