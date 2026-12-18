import type { DatabaseSync } from 'node:sqlite'
import { withoutStickers } from './first-pictures'
import { LABEL } from './book-words'
import { fileLink } from './find-files'
import { mentionsIn } from './links-in'
import { noteTags } from './book-tags'

/**
 * The Map, as a read of the book and nothing else (no Electron in it): every
 * note not private, the links between them either way, and each one's tags
 * and pictures. It reads every note, so it is asked of the reading thread
 * (reader.ts) and never holds main. Each ask carries the book's stamp
 * (captures.ts `bookStamp`): while it has not moved, the Map is not read again.
 */

type Node = { type: string; id: string; title: string; private: number }
/** A stored picture's address. */
const PICTURE = /haligtree:\/\/assets\/[a-f0-9]{64}\.(?:png|jpe?g|gif|webp|avif|bmp|heic|svg)/

export function bookMap(db: DatabaseSync) {
  // What a note's words work out to, kept per note and worked out again when they change.
  type Kept<T> = Map<string, { body: string; value: T }>
  const remember = <T>(kept: Kept<T>, key: string, body: string, make: () => T): T => {
    const was = kept.get(key)
    if (was?.body === body) return was.value
    const value = make()
    kept.set(key, { body, value })
    return value
  }
  const tagged: Kept<string[]> = new Map()
  const map = () => {
    const rows = [
      // A note saved as a gem is on the map once, as the gem; one that left the Inbox for Writing as a note of its own (an
      // old page, its `origin_id` this one) once, as that note.
      ...db.prepare(`select 'capture' as type, id, ${LABEL} as title, kind, body, fields, attribution, medium, captured_at as at from captures where status != 'discarded' and private = 0 and archived_at is null
        and not (status = 'promoted' and (exists (select 1 from nuggets n where n.capture_id = captures.id and n.private = 0 and n.tier not in ('card', 'deck'))
          or exists (select 1 from captures a where a.origin_id = captures.id and a.status = 'filed')))`).all(),
      ...db.prepare("select tier as type, id, coalesce(nullif(nullif(trim(title), 'Untitled'), ''), label('', body)) as title, kind, body, fields, attribution, medium, coalesce((select captured_at from captures c where c.id = nuggets.capture_id), created_at) as at from nuggets where private = 0 and archived_at is null and tier not in ('card', 'deck')").all()
    ] as (Node & { kind: string; body: string | null; fields?: string | null; attribution?: string | null; medium?: string | null; at: string })[]
    const known = new Set(rows.map((row) => row.id))
    // A PDF or a kept article linked from a note is on the map too, as a dot of its own, once.
    const files = new Map<string, ReturnType<typeof fileLink>>()
    const fileOf = (link: string, at: string): ReturnType<typeof fileLink> => {
      if (!files.has(link)) {
        const file = fileLink(db, link)
        files.set(link, file)
        if (file) (rows.push({ type: file.type, id: file.id, title: file.title, kind: file.type, body: null, at, private: 0 }), known.add(file.id))
      }
      return files.get(link)
    }
    // Each pair once, weighed by how often either one links to the other, and which way (1: the first to the
    // second, 2: back, 3: both), for the Map's arrows.
    const pairs = new Map<string, [string, string, number, number]>()
    // The people a note names as links (@ a person or a character), for "Sources and people" (map-look.ts).
    const named = new Map<string, string[]>()
    for (const row of [...rows])
      for (const [link, times] of mentionsIn(row.body)) {
        const person = /^(?:person|character):(.+)$/.exec(link)?.[1]?.trim()
        if (person) {
          ;(named.get(row.id) ?? named.set(row.id, []).get(row.id)!).push(person)
          continue
        }
        // A link names its note as `id` or `tier:id`; a file as `pdf:` or `web:` and its address.
        const to = /^(pdf|web):/.test(link) ? (fileOf(link, row.at)?.id ?? '') : link.includes(':') ? link.split(':')[1] : link
        if (to === row.id || !known.has(to)) continue
        const [a, b] = row.id < to ? [row.id, to] : [to, row.id]
        const way = row.id === a ? 1 : 2
        const pair = pairs.get(`${a} ${b}`)
        if (pair) ((pair[2] += times), (pair[3] |= way))
        else pairs.set(`${a} ${b}`, [a, b, times, way])
      }
    const links = new Map<string, number>()
    for (const [a, b] of pairs.values()) (links.set(a, (links.get(a) ?? 0) + 1), links.set(b, (links.get(b) ?? 0) + 1))
    const linked = rows.filter((row) => links.has(row.id))
    // A note's main tag, for its colour on the map: one given a colour on the
    // Tags page first, then the one most linked notes share.
    const colours = new Map((db.prepare('select tag, color from tag_meta').all() as { tag: string; color: string | null }[]).map((row) => [row.tag, row.color]))
    // Every note's tags, the ones with no links too (the Map can show them); counted over the linked ones, so the
    // colours stay the same whether or not those are shown.
    const tagsOf = new Map(rows.map((row) => [row.id, remember(tagged, row.id, `${row.title}\n${row.body}\n${row.fields ?? ''}`, () =>
      noteTags(row.title, row.body, row.fields))]))
    const used = new Map<string, number>()
    for (const row of linked) for (const tag of tagsOf.get(row.id)!) used.set(tag, (used.get(tag) ?? 0) + 1)
    const main = (tags: string[]): string | undefined => [...tags].sort((a, b) => Number(!!colours.get(b)) - Number(!!colours.get(a)) || used.get(b)! - used.get(a)!)[0]
    // Each main tag its own colour: one chosen on the Tags page kept, the rest
    // given the hues still free, the commonest first, so two tags rarely match.
    const mains = new Map(rows.map((row) => [row.id, main(tagsOf.get(row.id)!)]))
    const counted = new Map<string, number>()
    for (const row of linked) if (mains.get(row.id)) counted.set(mains.get(row.id)!, (counted.get(mains.get(row.id)!) ?? 0) + 1)
    // Tags found only on notes with no links come after, so they never take a hue from a linked one.
    for (const tag of mains.values()) if (tag && !counted.has(tag)) counted.set(tag, 0)
    const hue = new Map([...counted.keys()].filter((tag) => colours.get(tag)).map((tag) => [tag, colours.get(tag)!]))
    const HUES = ['purple', 'green', 'blue', 'orange', 'pink', 'red', 'yellow']
    const free = HUES.filter((one) => ![...hue.values()].includes(one))
    let next = 0
    for (const [tag] of [...counted].sort((a, b) => b[1] - a[1]))
      if (!hue.has(tag)) hue.set(tag, free.length ? free[next++ % free.length] : HUES[next++ % HUES.length])
    // A note with no tag wears its folder's colour, the top one it is in: a book kept in folders and never tagged was a
    // map of grey dots (the owner, 16 Dec: "why is there no color here?"). A colour picked for the folder is kept; the
    // rest take the hues the tags left, the fullest folder first.
    const folderOf = new Map((db.prepare("select id, folder_id from captures where folder_id is not null union all select id, folder_id from nuggets where folder_id is not null").all() as { id: string; folder_id: string }[]).map((row) => [row.id, row.folder_id]))
    const groups = new Map((db.prepare('select id, name, color, parent_id as parent from note_groups').all() as { id: string; name: string; color: string | null; parent: string | null }[]).map((one) => [one.id, one]))
    const topOf = (id: string | undefined): { id: string; name: string; color: string | null } | undefined => {
      let one = id ? groups.get(id) : undefined
      for (let step = 0; one?.parent && groups.has(one.parent) && step < 8; step++) one = groups.get(one.parent)
      return one
    }
    const shelf = new Map<string, { id: string; name: string; color: string | null }>()
    const filled = new Map<string, number>()
    for (const row of rows) {
      if (mains.get(row.id)) continue
      const top = topOf(folderOf.get(row.id))
      if (!top) continue
      shelf.set(row.id, top)
      if (links.has(row.id)) filled.set(top.id, (filled.get(top.id) ?? 0) + 1)
      else if (!filled.has(top.id)) filled.set(top.id, 0)
    }
    const folderHue = new Map<string, string>()
    const left = HUES.filter((one) => ![...hue.values()].includes(one))
    for (const [id] of [...filled].sort((a, b) => b[1] - a[1])) {
      const own = [...shelf.values()].find((one) => one.id === id)?.color
      folderHue.set(id, own && HUES.includes(own) ? own : left.length ? left[next++ % left.length] : HUES[next++ % HUES.length])
    }
    const PICTURES = new RegExp(PICTURE.source, 'g')
    const dotOf = ({ type, id, title, kind, body, at, attribution, medium }: (typeof rows)[number]) => {
      const tag = mains.get(id), tags = tagsOf.get(id)!
      // Every picture in it, for "Pictures as dots"; the first one for its own dot.
      const pictures = body?.includes('haligtree://assets/') ? [...new Set(withoutStickers(body).match(PICTURES))] : []
      // Who it is from and the people it names, and the work it is from: the Sources page's people and sources, as dots.
      const people = [...new Set([attribution?.trim() ?? '', ...(named.get(id) ?? [])].filter(Boolean))]
      const work = medium?.trim()
      const folder = shelf.get(id)
      return { type, id, title, kind, links: links.get(id) ?? 0, at, ...(tag ? { tag, tint: hue.get(tag)! } : folder ? { folder: folder.name, tint: folderHue.get(folder.id)! } : {}), ...(tags.length ? { tags } : {}), ...(pictures.length ? { picture: pictures[0], pictures } : {}),
        ...(people.length ? { people } : {}), ...(work ? { works: [work] } : {}) }
    }
    return {
      nodes: linked.map(dotOf),
      edges: [...pairs.values()],
      alone: rows.length - links.size,
      // The ones left off: listed in the map's corner, and shown as dots when "Hide notes with no links" is off.
      lonely: rows.filter((row) => !links.has(row.id)).map(dotOf)
    }
  }
  let drawn: { stamp: number; map: ReturnType<typeof map> } | null = null
  return (stamp: number): ReturnType<typeof map> => {
    if (drawn?.stamp !== stamp) drawn = { stamp, map: map() }
    return drawn.map
  }
}
