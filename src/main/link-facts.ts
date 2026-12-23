import type { DatabaseSync } from 'node:sqlite'
import { siteSaid } from './site-hosts.ts'

/**
 * A link note's facts live in its properties, and only there (the owner, 19 Dec: "for links … should we be including
 * the url in the properties?", "so that each type indicates all its info in the properties"): its address (`url`), the
 * page's own name (`title`), and what its card shows besides (`_card`, the app's own: the page's summary, picture and
 * icon). Its site is where it is from, as every note's is (`medium`), never a second time here. Its words are the
 * person's own, empty until they write some. The page draws the card at its top from these (link-head.tsx): shown
 * there, stored once.
 */
export type LinkFacts = { url: string; title?: string; site?: string; card?: { description?: string; image?: string; icon?: string } }

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: { type?: string; attrs?: Record<string, unknown> }[]; content?: Node[] }

const ADDRESS = /https?:\/\/[^\s<>"')\]]+/
/** A line with nothing in it: no words, no picture or other thing. */
const blank = (block: Node): boolean => block.type === 'paragraph' && !(block.content ?? []).some((part) => part.type !== 'text' || !!part.text?.trim())
const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** A `cardlink` block's lines (`url: …`, `title: "…"`), as Obsidian writes a card. */
const cardLink = (block: Node): LinkFacts | null => {
  const lines = (block.content ?? []).map((one) => one.text ?? '').join('')
  const read = (key: string): string => text(new RegExp(`^${key}:\\s*(.*)$`, 'm').exec(lines)?.[1]?.replace(/^"(.*)"$/, '$1'))
  const url = read('url')
  return /^https?:\/\//i.test(url) ? { url, title: read('title'), site: read('host'), card: { description: read('description'), image: read('image'), icon: read('favicon') } } : null
}

/**
 * The link's address taken out of its words: the first card, `cardlink` block, or address written in them, with what
 * the card knew. What is left is the person's own words (null when nothing is). Words with no address come back as
 * they were, with no facts.
 */
export function linkOut(body: unknown): { body: unknown; link: LinkFacts | null } {
  if (typeof body === 'string') {
    const url = ADDRESS.exec(body)?.[0]
    if (!url) return { body, link: null }
    const left = body.replace(url, '').replace(/[ \t]{2,}/g, ' ').trim()
    return { body: left || null, link: { url } }
  }
  const doc = body as Node | null
  if (!doc || !Array.isArray(doc.content)) return { body, link: null }
  let link: LinkFacts | null = null
  const content: Node[] = []
  for (const block of doc.content) {
    if (link) { content.push(block); continue }
    if (block.type === 'bookmark' && /^https?:\/\//i.test(text(block.attrs?.href))) {
      const attrs = block.attrs ?? {}
      link = { url: text(attrs.href), title: text(attrs.title), site: text(attrs.site), card: { description: text(attrs.description), image: text(attrs.image), icon: text(attrs.icon) } }
      continue
    }
    if (block.type === 'codeBlock' && block.attrs?.language === 'cardlink' && (link = cardLink(block))) continue
    if (block.type === 'paragraph' && block.content?.length) {
      // An address in a line of words: taken out of them, the rest of the line kept. A link's own words (its label) are
      // the page's name.
      const isLink = (mark: { type?: string; attrs?: Record<string, unknown> }): boolean => mark.type === 'link' && /^https?:\/\//i.test(text(mark.attrs?.href))
      const at = block.content.findIndex((one) => typeof one.text === 'string' && (one.marks?.some(isLink) || ADDRESS.test(one.text)))
      if (at >= 0) {
        const one = block.content[at]
        const said = one.text ?? ''
        const mark = one.marks?.find(isLink)
        const url = mark ? text(mark.attrs?.href) : ADDRESS.exec(said)![0]
        const label = mark && said.trim() !== url ? said.trim() : ''
        link = { url, ...(label ? { title: label } : {}) }
        const rest = mark ? '' : said.replace(url, '').replace(/[ \t]{2,}/g, ' ')
        const inline = [...block.content.slice(0, at), ...(rest.trim() ? [{ ...one, text: rest }] : []), ...block.content.slice(at + 1)]
        if (!blank({ ...block, content: inline })) content.push({ ...block, content: inline })
        continue
      }
    }
    content.push(block)
  }
  if (!link) return { body, link: null }
  // Its site by the one name the app has for it: a card saved years ago still says "X (formerly Twitter)".
  if (link.site) link.site = siteSaid(link.site)
  // Nothing of their own left: no words at all, ready for theirs.
  return { body: content.every(blank) ? null : { ...doc, content }, link }
}

/** The link's facts put into its properties: the address always, the rest only where nothing is written yet. */
export function withLinkFacts(fields: string | null | undefined, link: LinkFacts): string {
  let had: Record<string, unknown> = {}
  try { had = (JSON.parse(fields ?? 'null') as Record<string, unknown> | null) ?? {} } catch { /* none readable */ }
  const card = Object.fromEntries(Object.entries(link.card ?? {}).filter(([, value]) => !!value))
  return JSON.stringify({
    ...had,
    url: link.url,
    ...(!text(had.title) && link.title && link.title !== link.url ? { title: link.title } : {}),
    ...(Object.keys(card).length ? { _card: { ...(had._card as object | undefined), ...card } } : {})
  })
}

/** A link note's address in SQL, for what reads the page a note is from (`page_url`): a link's is its property. */
export const LINK_ADDRESS = `case when kind = 'link' and json_valid(fields) then json_extract(fields, '$.url') end`

/**
 * The page a link note was kept over, when it is the page the link names, is not kept a second time beside its address:
 * its address and name are its properties (`url`, `title`), and what reads the page reads them (LINK_ADDRESS).
 */
export function oneAddress(db: DatabaseSync, id: string): void {
  db.prepare(`update captures set page_url = null, window_title = null where id = ? and kind = 'link' and page_url is not null
    and rtrim(page_url, '/') = rtrim(${LINK_ADDRESS}, '/')`).run(id)
}

/** A link's address as its properties keep it, or ''. */
export function urlOf(fields: string | null | undefined): string {
  try { return text((JSON.parse(fields ?? 'null') as { url?: unknown } | null)?.url) } catch { return '' }
}

/**
 * A link note with no address in its properties yet has it taken out of its words and kept there (made a link, or
 * moved into the kept-things book). Gives back its words as they now are, or undefined when nothing changed.
 */
export function keepLinkFacts(db: DatabaseSync, id: string): { body: unknown } | undefined {
  const row = db.prepare("select body, fields from captures where id = ? and kind = 'link'").get(id) as { body: string | null; fields: string | null } | undefined
  if (!row) return undefined
  if (urlOf(row.fields)) return void oneAddress(db, id)
  let body: unknown = null
  try { body = JSON.parse(row.body ?? 'null') } catch { body = row.body }
  const out = linkOut(body)
  if (!out.link) return undefined
  // The card's site, where nothing says where it is from yet.
  db.prepare("update captures set body = ?, fields = ?, medium = coalesce(nullif(trim(medium), ''), ?) where id = ?").run(JSON.stringify(out.body ?? null), withLinkFacts(row.fields, out.link), out.link.site || null, id)
  oneAddress(db, id)
  return { body: out.body }
}
