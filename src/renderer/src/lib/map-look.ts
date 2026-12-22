import type { MapEdge, MapNode, NoteMap } from './notes'
import { personKey } from '../../../main/names.ts'

/**
 * The Map's own settings, behind the gear in its corner (as Obsidian's graph
 * view has): what it shows, its colour groups, how it looks and how it lays
 * out. Kept per library in its settings, as `mapKept`: only what was changed from the defaults (`keptOf`).
 */
export type MapGroup = { query: string; colour: string }
export type MapLook = {
  /** Each tag as a dot of its own, joined to every note that has it. */
  tags: boolean
  /** PDFs and web pages a note links to, as dots. */
  files: boolean
  /** Each picture in a note as a dot, joined to its note. */
  pictures: boolean
  /** Each person and source a note is from or names (the Sources page's), as a dot joined to it. */
  sources: boolean
  /** Notes with no links left off (on), or shown as dots on their own (off). */
  hideLonely: boolean
  /** Only what is still in the Inbox, linked or not: the Inbox's own map (its toolbar's “See on the Map”). */
  inbox: boolean
  /** Only the notes whose name holds these words. */
  search: string
  /** Null until edited: then the automatic tag colours are used. */
  groups: MapGroup[] | null
  /** How far zoomed in the map must be before a plain note's name shows (a busier one's a little sooner). */
  names: number
  dotSize: number
  lineSize: number
  arrows: boolean
  centre: number
  push: number
  linkPull: number
  linkLength: number
  /** Which sections are open. */
  open: Record<string, boolean>
}

export const MAP_LOOK: MapLook = {
  tags: false, files: true, pictures: false, sources: true, hideLonely: true, inbox: false, search: '', groups: null,
  // Notes with no links wait behind “on their own”, so the Map is the shapes the links make, with no ring of loose dots
  // round it (the owner, 22 Dec); no names or arrows until asked for, as a graph of notes opens (the owner, 21 Dec).
  // Line thickness 31% and pull to the middle 15% of their sliders, the owner's picks (27 Nov).
  names: 1.5, dotSize: 1, lineSize: 1.3, arrows: false,
  centre: 0.09, push: 1, linkPull: 1, linkLength: 30,
  open: { filters: true, groups: true, look: true, layout: false }
}

/** The settings as saved, filled out with the defaults for anything not set. */
export const lookOf = (saved: Partial<MapLook> | null | undefined): MapLook => ({ ...MAP_LOOK, ...(saved ?? {}), open: { ...MAP_LOOK.open, ...(saved?.open ?? {}) } })

/** What to save of a look: only what differs from the defaults, so a default made better later reaches every map. */
export const keptOf = (look: MapLook): Partial<MapLook> =>
  Object.fromEntries(Object.entries(look).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(MAP_LOOK[key as keyof MapLook])))

/** The theme's colours a group can take, as named on the page's tokens. */
export const MAP_HUES = ['purple', 'green', 'blue', 'orange', 'pink', 'red', 'yellow', 'brown', 'gray'] as const
/** A hue, by its name on the page's tokens, as a dot wears it: a clear pastel on a dark page, a shade deeper on a light one. */
export const hueTint = (hue: string): string => `color-mix(in oklab, var(--tt-color-text-${hue}) 78%, var(--foreground))`

/** The groups the automatic colours make: one a tag, then one a folder (a note with no tag wears its folder's), the
 *  commonest first. What the panel starts from, so it lists the colours the map already wears. */
export const autoGroups = (nodes: MapNode[]): MapGroup[] => {
  const count = new Map<string, { n: number; colour: string }>()
  for (const node of nodes) {
    const query = node.tag ? `#${node.tag}` : node.folder ? `folder:${node.folder}` : null
    if (query && node.tint) count.set(query, { n: (count.get(query)?.n ?? 0) + 1, colour: node.tint })
  }
  return [...count].sort((a, b) => Number(a[0].startsWith('folder:')) - Number(b[0].startsWith('folder:')) || b[1].n - a[1].n).map(([query, { colour }]) => ({ query, colour }))
}

/** Whether a note is in a group: `#tag` by its tags, `folder:` by the folder it is kept in, `kind:quote` by its kind,
 *  otherwise by words in its name. */
export const inGroup = (node: MapNode, query: string): boolean => {
  const want = query.trim().toLowerCase()
  if (!want) return false
  if (want.startsWith('#')) return (node.tags ?? (node.tag ? [node.tag] : [])).some((tag) => tag.toLowerCase() === want.slice(1))
  if (want.startsWith('folder:')) return node.folder?.toLowerCase() === want.slice(7)
  if (want.startsWith('kind:')) return node.kind.toLowerCase() === want.slice(5).trim()
  return node.title.toLowerCase().includes(want)
}

const kindName = (kind: string): string => kind ? kind[0].toUpperCase() + kind.slice(1) : 'Note'
/** A group as the panel names it: a tag by its #, a folder by its name, a kind by its own word, words in quotes. */
export const groupName = (query: string): string => {
  const said = query.trim()
  if (said.startsWith('folder:')) return said.slice(7)
  if (said.startsWith('kind:')) return kindName(said.slice(5).trim())
  return said.startsWith('#') ? said : `“${said}”`
}

export type GroupChoice = { query: string; label: string; count: number }
/** What a group can be, picked from what is on the map: its tags, its folders, its kinds, each with how many dots. */
export const groupChoices = (nodes: MapNode[]): { tags: GroupChoice[]; folders: GroupChoice[]; kinds: GroupChoice[] } => {
  const tally = (pairs: [string, string][]): GroupChoice[] => {
    const seen = new Map<string, GroupChoice>()
    for (const [query, label] of pairs) seen.set(query, { query, label, count: (seen.get(query)?.count ?? 0) + 1 })
    return [...seen.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
  }
  const notes = nodes.filter((node) => !node.from)
  return {
    tags: tally(notes.flatMap((node) => (node.tags ?? (node.tag ? [node.tag] : [])).map((tag): [string, string] => [`#${tag}`, `#${tag}`]))),
    folders: tally(notes.flatMap((node): [string, string][] => (node.folder ? [[`folder:${node.folder}`, node.folder]] : []))),
    kinds: tally(notes.map((node): [string, string] => [`kind:${node.kind}`, kindName(node.kind)])),
  }
}

/**
 * The hue a note takes from the groups, or undefined for none. The group for
 * its own colour tag first, so the groups the panel starts from colour every
 * dot just as the automatic colours do; then the first group it is in.
 */
export const groupHue = (node: MapNode, groups: MapGroup[]): string | undefined =>
  (node.tag ? groups.find((group) => group.query.trim().toLowerCase() === `#${node.tag!.toLowerCase()}`) : undefined)?.colour ??
  (node.folder ? groups.find((group) => group.query.trim().toLowerCase() === `folder:${node.folder!.toLowerCase()}`) : undefined)?.colour ??
  groups.find((group) => inGroup(node, group.query))?.colour

const fileName = (url: string): string => url.slice(url.lastIndexOf('/') + 1)

/**
 * The map as the settings show it: tags and pictures added as dots, files and lonely notes left off or on, narrowed by
 * the search. With "Inbox only", only the notes `caught` (the Inbox's ids), with or without links.
 */
export function shownMap(map: NoteMap, look: MapLook, caught?: ReadonlySet<string>): NoteMap {
  // A note with no link to another but from someone or something (a quote and who said it) is joined to them, so it is
  // on the map with them even while notes with no links are left off.
  const sourced = (node: MapNode): boolean => !!(node.people?.length || node.works?.length)
  const words = look.search.trim().toLowerCase()
  const inbox = look.inbox ? caught : undefined
  // The notes this map is of, whether or not each is drawn.
  const all = [...map.nodes, ...(map.lonely ?? [])].filter((node) => (!inbox || inbox.has(node.id)) &&
    (look.files || (node.type !== 'pdf' && node.type !== 'web')) && (!words || node.title.toLowerCase().includes(words)))
  const has = new Set(all.map((node) => node.id))
  const loose = new Set(look.hideLonely && !inbox ? map.lonely?.filter((node) => !look.sources || !sourced(node)).map((node) => node.id) : [])
  let nodes: MapNode[] = all.filter((node) => !loose.has(node.id))
  const edges: MapEdge[] = map.edges.filter(([a, b]) => has.has(a) && has.has(b))
  const extra: MapNode[] = []
  if (look.tags) {
    const tints = new Map(map.nodes.filter((node) => node.tag).map((node) => [node.tag!, node.tint]))
    const seen = new Map<string, MapNode>()
    for (const node of nodes)
      for (const tag of node.tags ?? []) {
        const id = `tag:${tag}`
        if (!seen.has(id)) seen.set(id, { type: 'tag', id, title: `#${tag}`, kind: 'tag', links: 0, tag, tint: tints.get(tag), at: node.at })
        edges.push([node.id, id, 1, 1])
      }
    extra.push(...seen.values())
  }
  if (look.sources) {
    // As the Sources map draws them (main/sources.ts `sources:graph`): `who:` a person, `where:` a work, one dot each
    // however it is written, a person joined to the work they said it in.
    const seen = new Map<string, MapNode>()
    const dot = (field: 'who' | 'where', name: string, node: MapNode): string => {
      const id = `${field}:${personKey(name)}`
      if (!seen.has(id)) seen.set(id, { type: 'source', id, title: name, kind: field === 'who' ? 'person' : 'source', links: 0, at: node.at })
      edges.push([node.id, id, 1, 1])
      return id
    }
    const pairs = new Set<string>()
    for (const node of nodes) {
      const who = (node.people ?? []).map((name) => dot('who', name, node))
      const where = (node.works ?? []).map((name) => dot('where', name, node))
      for (const a of who.slice(0, 1)) for (const b of where) if (!pairs.has(`${a} ${b}`)) (pairs.add(`${a} ${b}`), edges.push([a, b, 1, 1]))
    }
    extra.push(...seen.values())
  }
  if (look.pictures) {
    const seen = new Map<string, MapNode>()
    for (const node of nodes)
      for (const url of node.pictures ?? []) {
        if (!seen.has(url)) seen.set(url, { type: 'picture', id: url, title: fileName(url), kind: 'picture', links: 0, picture: url, at: node.at, from: node.id })
        edges.push([node.id, url, 1, 1])
      }
    extra.push(...seen.values())
  }
  nodes = [...nodes, ...extra]
  // Each dot's links counted again, so its size says what is shown.
  const links = new Map<string, number>()
  for (const [a, b] of edges) (links.set(a, (links.get(a) ?? 0) + 1), links.set(b, (links.get(b) ?? 0) + 1))
  // On their own: joined to nothing here. Counted off the whole book, a note drawn on its source's line was among them,
  // and a map read "274 notes" beside "274 on their own" with a third of them joined (22 Dec).
  const lonely = all.filter((node) => !links.has(node.id))
  return { nodes: nodes.map((node) => (node.links === (links.get(node.id) ?? 0) ? node : { ...node, links: links.get(node.id) ?? 0 })), edges, alone: lonely.length, lonely }
}
