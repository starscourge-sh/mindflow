/**
 * A note renamed: every link to it written again with its new name. Links
 * are text in the note's words, so they read right here, in a backup and in
 * any other tool. Pure, so the tests can run it without a database.
 *
 * A link holds the note's id and the name it had (`noteLink`, `noteEmbed`),
 * or, typed and never followed, only the name (`[[Old name]]`). Both kinds
 * are rewritten; a link with words of its own (`[[Note|these words]]`) keeps
 * them, and a heading or a line it lands on stays as it was.
 */

type Doc = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Doc[]; [key: string]: unknown }

export interface Renamed {
  /** Every way a link names the note: `id` for a note (a gem and a question too), `goal:id` and the like for the rest. */
  ids: string[]
  from: string
  to: string
  /** The note's other names (its aliases): a link that calls it by one of them, picked from @ by it, keeps saying it. */
  keep?: string[]
}

const same = (a: unknown, b: string): boolean => typeof a === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase()
const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The body with its links to the note renamed, and how many changed. The body given is never changed. */
export function renameLinks(body: unknown, { ids, from, to, keep = [] }: Renamed): { body: unknown; count: number } {
  const name = to.trim()
  if (!name || !from.trim() || same(from, name) && from.trim() === name) return { body, count: 0 }
  let count = 0
  if (typeof body === 'string') {
    // Markdown, as an import left it: `[[@id|name]]` and `[[@id#Heading|name]]` carry the id.
    let text = body.replace(/\[\[@([^|#\]]+)(#[^|\]]+)?\|([^\]]+)\]\]/g, (whole, id: string, heading = '', label: string) => {
      if (!ids.includes(id) || label === name || keep.some((other) => same(label, other))) return whole
      count++
      return `[[@${id}${heading}|${name}]]`
    })
    // And by name alone: `[[Old]]`, `[[Old#Heading]]`, `[[Old|words]]`, `![[Old]]`.
    text = text.replace(new RegExp(`(!?)\\[\\[${escape(from.trim())}((?:#[^|\\]]+)?(?:\\|[^\\]]+)?)\\]\\]`, 'gi'), (_, bang: string, rest: string) => {
      count++
      return `${bang}[[${name}${rest}]]`
    })
    return { body: count ? text : body, count }
  }
  const walk = (node: Doc): Doc => {
    if (!node || typeof node !== 'object') return node
    let next = node
    if ((node.type === 'noteLink' || node.type === 'noteEmbed') && node.attrs) {
      const id = typeof node.attrs.id === 'string' ? node.attrs.id : ''
      const mine = id ? ids.includes(id) : same(node.attrs.label, from)
      if (mine && node.attrs.label !== name && !keep.some((other) => same(node.attrs!.label, other))) {
        count++
        next = { ...node, attrs: { ...node.attrs, id: id || ids[0], label: name } }
      }
    }
    if (!next.content) return next
    const kids = next.content.map(walk)
    return kids.some((kid, at) => kid !== next.content![at]) ? { ...next, content: kids } : next
  }
  const out = body ? walk(body as Doc) : body
  return { body: count ? out : body, count }
}

/**
 * A person renamed: every @mention of them (a link to `person:Name`) written
 * with the new name, its words too where they were the old name. Names are
 * compared as everywhere (no accents, capitals or doubled spaces). Pure.
 */
export function renamePerson(body: unknown, from: string, to: string, personKey: (name: string) => string): { body: unknown; count: number } {
  const key = personKey(from)
  const name = to.trim()
  if (!key || !name) return { body, count: 0 }
  let count = 0
  if (typeof body === 'string') {
    // A character's link (`[[@character:Name|Name]]`) is renamed as a person's is.
    const text = body.replace(/\[\[@(person|character):([^|\]]+)\|([^\]]+)\]\]/g, (whole, link: string, who: string, label: string) => {
      if (personKey(who) !== key) return whole
      count++
      return `[[@${link}:${name}|${personKey(label) === key ? name : label}]]`
    })
    return { body: count ? text : body, count }
  }
  const walk = (node: Doc): Doc => {
    if (!node || typeof node !== 'object') return node
    let next = node
    const id = typeof node.attrs?.id === 'string' ? node.attrs.id : ''
    if ((node.type === 'noteLink' || node.type === 'noteEmbed') && /^(person|character):/.test(id) && personKey(id.slice(id.indexOf(':') + 1)) === key) {
      count++
      next = { ...node, attrs: { ...node.attrs, id: `${id.slice(0, id.indexOf(':'))}:${name}`, label: personKey(String(node.attrs?.label ?? '')) === key ? name : node.attrs?.label } }
    }
    if (!next.content) return next
    const kids = next.content.map(walk)
    return kids.some((kid, at) => kid !== next.content![at]) ? { ...next, content: kids } : next
  }
  const out = body ? walk(body as Doc) : body
  return { body: count ? out : body, count }
}

/**
 * A note has come (made, renamed, or brought in by a later import) under a
 * name that links were already waiting for: a `noteLink` or `noteEmbed` with
 * no id and that name, or `[[That name]]` in Markdown an import left. Each
 * is given the note's id (`byName`: each name, in small letters, to its link), so it is drawn solid and opens it. Names are
 * compared without capitals; a link that already points somewhere is left. Pure.
 */
/** `as`: the attributes a link pointed at `link` takes; by default its id alone. */
export function resolveLinks(body: unknown, byName: Map<string, string>, as: (link: string) => Record<string, string> = (link) => ({ id: link })): { body: unknown; count: number } {
  const find = (name: string): string | undefined => byName.get(name.trim().toLowerCase())
  if (!byName.size) return { body, count: 0 }
  let count = 0
  if (typeof body === 'string') {
    // `[[Name]]`, `[[Name#Heading]]`, `[[Name|words]]`, embedded or not, as linkImported writes a found one.
    const text = body.replace(/!?\[\[([^@\]|#][^\]|#]*)(#[^\]|]+)?(\\?\|[^\]]+)?\]\]/g, (whole, page: string, heading = '', shown?: string) => {
      const link = find(page)
      if (!link) return whole
      count++
      return `[[@${link}${heading}${shown ?? `|${page.trim()}`}]]`
    })
    return { body: count ? text : body, count }
  }
  const walk = (node: Doc): Doc => {
    if (!node || typeof node !== 'object') return node
    let next = node
    const link = (node.type === 'noteLink' || node.type === 'noteEmbed') && node.attrs && !node.attrs.id && typeof node.attrs.label === 'string' ? find(node.attrs.label) : undefined
    if (link) {
      count++
      next = { ...node, attrs: { ...node.attrs, ...as(link) } }
    }
    if (!next.content) return next
    const kids = next.content.map(walk)
    return kids.some((kid, at) => kid !== next.content![at]) ? { ...next, content: kids } : next
  }
  const out = body ? walk(body as Doc) : body
  return { body: count ? out : body, count }
}

/**
 * The other way round from resolveLinks: a note gone (a page a link made, left
 * with only its name) and the links that were pointed at it waiting again for
 * a note by their name, drawn faintly, so a click makes the page afresh.
 * Markdown's `[[@id|Name]]` goes back to `[[Name]]`.
 */
export function unresolveLinks(body: unknown, link: string): { body: unknown; count: number } {
  let count = 0
  if (typeof body === 'string') {
    const text = body.replace(new RegExp(`(!?)\\[\\[@${escape(link)}((?:#[^\\]|]+)?)(?:\\\\?\\|([^\\]]+))?\\]\\]`, 'g'), (whole, bang: string, heading: string, name?: string) => {
      if (!name) return whole
      count++
      return `${bang}[[${name}${heading}]]`
    })
    return { body: count ? text : body, count }
  }
  const walk = (node: Doc): Doc => {
    if (!node || typeof node !== 'object') return node
    let next = node
    if ((node.type === 'noteLink' || node.type === 'noteEmbed') && node.attrs?.id === link && typeof node.attrs.label === 'string' && node.attrs.label) {
      count++
      next = { ...node, attrs: { ...node.attrs, id: '', key: '', kind: '' } }
    }
    if (!next.content) return next
    const kids = next.content.map(walk)
    return kids.some((kid, at) => kid !== next.content![at]) ? { ...next, content: kids } : next
  }
  const out = body ? walk(body as Doc) : body
  return { body: count ? out : body, count }
}

/**
 * What every note's words are looked through for (renames.ts): links waiting for one of these names, links to a note
 * called something else now, links to a note that is gone.
 */
export type LinkLook = { waiting: [name: string, link: string][] } | { renamed: Renamed } | { gone: string }

/** The texts one of which a note's words, as they are stored, must hold to have such a link: a name as Markdown or JSON writes it; for many names, as an import brings, any link. */
export function linkTexts(look: LinkLook): string[] {
  if ('gone' in look) return [look.gone]
  const written = (name: string): string[] => [name, JSON.stringify(name).slice(1, -1)]
  if ('renamed' in look) return [...new Set([...look.renamed.ids, ...written(look.renamed.from)])]
  const names = [...new Set(look.waiting.flatMap(([name]) => written(name)))]
  return names.length <= 20 ? names : ['[[', '"noteLink"', '"noteEmbed"']
}

/** A note's words as they are stored, read, with such links changed, and how many there were. */
export function changeLinks(stored: string, look: LinkLook, as?: (link: string) => Record<string, string>): { body: unknown; count: number } {
  let body: unknown
  try {
    body = JSON.parse(stored)
  } catch {
    body = stored
  }
  return 'gone' in look ? unresolveLinks(body, look.gone) : 'renamed' in look ? renameLinks(body, look.renamed) : resolveLinks(body, new Map(look.waiting), as)
}
