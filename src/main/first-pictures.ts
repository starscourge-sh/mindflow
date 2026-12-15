import type { DatabaseSync } from 'node:sqlite'

/** A stored picture's address: the first one in a body is its thumbnail. */
const PICTURE = /haligtree:\/\/assets\/[a-f0-9]{64}\.(?:png|jpe?g|gif|webp|avif|bmp|heic|svg)/
/** A stored video: a note with no picture shows its first frame instead. */
const VIDEO = /haligtree:\/\/assets\/[a-f0-9]{64}\.(?:mp4|m4v|mov|webm)/

/**
 * A note's text without its stickers (a line's `stickers`, extensions/stickers.tsx): a sticker is stuck over the
 * writing, never the note's own picture, so it is never its thumbnail or its dot (the owner, 15 Dec: "i dont like
 * that notes/pages etc are taking the sticker image as their thumbnail"). Each sticker is a flat object, so the list
 * ends at the first "]".
 */
export const withoutStickers = (body: string): string => (body.includes('"stickers":[{') ? body.replace(/"stickers":\[[^\]]*\]/g, '"stickers":[]') : body)

/**
 * The first picture, or its painted copy while that is the one shown (the image's `painted` and `paintedOn`, from
 * the picture toolbar's “Painted”). The two sit in the same image's attributes, which hold no braces of their own.
 */
export function firstPicture(text: string): string | undefined {
  const body = withoutStickers(text)
  const found = PICTURE.exec(body)
  if (!found) return undefined
  const attrs = body.slice(found.index, body.indexOf('}', found.index))
  return (/"paintedOn":true/.test(attrs) && /"painted":"(haligtree:\/\/assets\/[^"]+)"/.exec(attrs)?.[1]) || found[0]
}

/**
 * The first stored picture in each note, for the pictures in lists, worked out once per wording. Every note that
 * holds a stored file is read for it, a long one's 4 MB among them, and lists ask again after every change: so it
 * is asked of the reading thread (reader-jobs.ts `thumbs`), where it held main 12 to 14 ms after each save of a
 * long note. No Electron in it.
 */
export function firstPictures(db: DatabaseSync): () => Record<string, string> {
  const firsts = new Map<string, { body: string; value: string }>()
  return () => {
    const rows = db.prepare(`select id, body from captures where body like '%haligtree://assets/%' union all select id, body from nuggets where body like '%haligtree://assets/%'`).all() as { id: string; body: string }[]
    return Object.fromEntries(rows.map((row) => {
      const was = firsts.get(row.id)
      const value = was?.body === row.body ? was.value : (firstPicture(row.body) ?? VIDEO.exec(row.body)?.[0] ?? '')
      if (was?.body !== row.body) firsts.set(row.id, { body: row.body, value })
      return [row.id, value]
    }).filter(([, src]) => src))
  }
}
