import { changed, database, quietly } from './captures'

/**
 * The web pages opened, in the browser or in the reader: what clears a link from Writing's "To read" (the owner, 19
 * Dec: a link is a note holding the link, and "To read" lists the links not yet opened). One row a page, by its
 * address without its #part or a last "/", so the page a link names is the page opened, however it was written.
 * Read by the list's `toRead` (book-words.ts TO_READ); made with the book's other tables (captures.ts).
 */
export const LINK_OPENS = 'create table if not exists link_opens (href text primary key, at text not null)'

/** A page's address as it is kept here: no #part, no "/" at its end. Nothing for what is not a web page. */
export function pageKey(href: string): string | null {
  const url = URL.parse(href.trim())
  if (!url || (url.protocol !== 'http:' && url.protocol !== 'https:')) return null
  url.hash = ''
  return url.href.replace(/\/+$/, '')
}

/**
 * A web page opened: kept, and the windows told when that was the first time and a link of yours names it, so it
 * leaves "To read" at once. Any other open (again, or a page no link names) is written quietly: no list is read again.
 */
export function linkOpened(href: string): void {
  const key = pageKey(href)
  if (!key) return
  const db = database()
  const first = !db.prepare('select 1 from link_opens where href = ?').get(key)
  // A link's address is its "url" property (link-facts.ts).
  const named = first && !!db.prepare(`select 1 from captures where kind = 'link' and status != 'discarded' and json_valid(fields)
    and ?1 in (json_extract(fields, '$.url'), rtrim(json_extract(fields, '$.url'), '/')) limit 1`).get(key)
  const keep = (): unknown => db.prepare('insert into link_opens (href, at) values (?, ?) on conflict(href) do update set at = excluded.at').run(key, new Date().toISOString())
  if (!named) return void quietly(keep)
  keep()
  changed()
}
