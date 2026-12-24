import type { DatabaseSync } from 'node:sqlite'
import { transcriptLines, type MeetingLine } from './meeting-doc'
import { emojiReady } from './lazy/emoji'
import { fileNamed, firstLine } from './import'
import { clip } from './clip'
import { AUDIO_END } from './media-words'
import { soundName } from './sound-words'
import { startOf } from './kept-words'
import { tagLine } from './tags-off-name'
import { unfinished } from './card-words'
import { tagsKept } from './property-tags'

/**
 * How a book's notes are read out of its database: the two SQL functions
 * every list and search is written with (`label`, a note's name; `words`, what
 * search reads of it) and the columns a list shows. No Electron in it: main
 * puts the functions on its connection (captures.ts), and the reading thread
 * (reader.ts) on its own read-only one, so both read a note the same way.
 */

/** Text matched literally by `like … escape '\\'`: its own % and _ escaped. */
export const like = (text: string): string => text.replace(/[\\%_]/g, '\\$&')

/**
 * The name a capture is shown by: the first line of what it says, worked out
 * on reading so an edit never leaves a stale name behind. The stored title is
 * only the fallback, for an import or a bookmark whose body is plain text.
 */
// `named` is 1 for a note that came with a name of its own (a vault note is
// called by its file name): that name wins over whatever its first line says.
export const LABEL = 'label(title, body, named)'
/** The name a gem (any row of `nuggets`) is shown by: its title, or its first line when it has none or "Untitled". */
export const GEM_NAME = 'gem_name(title, body)'
// A capture taken out of the Inbox and kept as a page made from it says so: `keptIn` names that page. (Since kept
// things, 19 Dec, a note marked to remember stays where it is, and a question's clues are links: nothing else leaves.)
export const KEPT_IN = `case when status = 'promoted' then
  (select 'writing:' || label(a.title, a.body, a.named) from captures a where a.origin_id = captures.id and a.status = 'filed' limit 1)
end`
/** A term's "Meaning or answer" property, where its meaning lives (the owner, 19 Dec: a kind's facts in its properties). */
const DEFINITION = `case when json_valid(fields) then trim(coalesce(json_extract(fields, '$.definition'), '')) else '' end`
/** A term to look up: asked until its meaning is written in its "Meaning or answer", answered after. */
export const LOOKUP = `case when kind = 'word' then case when ${DEFINITION} != '' then 'answered' else 'asked' end end`
/** A term's meaning, for its row to show beside the term. Null for other kinds, or none yet. */
export const MEANING = `case when kind = 'word' and ${DEFINITION} != '' then substr(${DEFINITION}, 1, 400) end`
/** A link's address, its "url" property (link-facts.ts). */
const LINK_URL = `case when json_valid(fields) then json_extract(fields, '$.url') end`
/** A link not yet opened, in the browser or in the reader (link-opens.ts, the address kept without its #part or last
 *  "/"): Writing's "To read" (the owner, 19 Dec). Null for other kinds. */
const TO_READ = `case when kind = 'link' then not exists (select 1 from link_opens o where o.href in (${LINK_URL}, rtrim(${LINK_URL}, '/'))) end`
export const LIST = `id, number, title, ${LABEL} as label, kind, status, source, private, pinned_at as pinnedAt, remind_at as remindAt, captured_at as capturedAt, edited_at as editedAt, attribution, medium, exited_at as closedAt, device, elapsed_ms as elapsedMs, weather, window_title as windowTitle, page_url as pageUrl, picked_text as pickedText, archived_at as archivedAt, imported_at as importedAt, snoozed_until as snoozedUntil, (select folder from put_away where put_away.id = captures.id and captures.archived_at is not null) as folder, ${KEPT_IN} as keptIn, fields, ${LOOKUP} as lookup, ${MEANING} as meaning, ${TO_READ} as toRead, tag_line(body) as tagLine, instr(body, '"type":"blockquote"') > 0 as quoted, named,
  remembered_at as rememberedAt, mode, origin_id as originId, passage, closed_how as closedHow, answer, gem_group_id as gemGroupId`

/**
 * `label` and `words`, put on a connection. `pictureWords` gives a picture's
 * own words (picture-lines.ts). What comes back empties the memory of every
 * note's words, for when a picture's words were read since.
 */
export function bookFunctions(db: DatabaseSync, pictureWords: (src: unknown) => string): () => void {
  // Worked out once per wording and remembered: every list asks for every
  // name, and reading each body again on every change made a big inbox slow.
  // Capped, since a name is a line in a list, not the whole of a long one.
  // A long note is remembered by its start and its length, not its whole
  // wording: keyed by every word, each autosave of a 1 MB note kept another
  // megabyte. Its name is a first line, so the start decides it, and a name
  // found further in than that is worked out each time instead.
  const names = new Map<string, string>()
  let kept = 0
  const HEAD = 8192
  // The tags on a note's last line, where a name's tags go (tags-off-name.ts): shown on its row beside the name's.
  db.function('tag_line', (body) => tagLine(typeof body === 'string' ? body : ''))
  // 1 when a note is an importer's placeholder still to be written (card-words.ts `unfinished`): never resurfaced.
  db.function('unfinished', (body) => (unfinished(typeof body === 'string' ? body : '') ? 1 : 0))
  // The tags kept in a note's Properties, said as #tags: search finds "#ideas" there as it does in the words.
  db.function('kept_tags_said', (fields) => tagsKept(fields).map((tag) => `#${tag}`).join(' '))
  const label = (title: unknown, body: unknown, named?: unknown): string => {
    if (named && title) return String(title)
    const raw = String(body ?? '')
    const long = raw.length > HEAD
    const key = long ? `${title}\u0000${raw.length}\u0000${raw.slice(0, HEAD)}` : `${title}\u0000${raw}`
    let name = names.get(key)
    if (name === undefined) {
      try {
        // A long note's first line is looked for in its first blocks alone: each save of one changes its length,
        // so its name was worked out again every time by reading all of it (16 ms of main's thread for 4 MB).
        const line = (long && firstLine(startOf(raw, HEAD), true)) || firstLine(JSON.parse(raw || 'null'))
        // A bare address with a name of its own (an imported bookmark) goes by the name.
        const bare = !!title && /^https?:\/\/\S+$/.test(line)
        // With no words at all, named for what it holds rather than "Untitled".
        name = (bare ? '' : line) || String(title ?? '') || fileNamed(raw) ||
          (/"type":"image"/.test(raw) ? 'Picture' : /"type":"excalidraw"/.test(raw) ? 'Drawing' : /"type":"graph"/.test(raw) ? 'Graph' : /"type":"attachment"/.test(raw) ? 'File' : /"type":"codeBlock"/.test(raw) ? 'Code' : '')
      } catch {
        name = String(title ?? '')
      }
      name = clip(name, 300)
      const near = (at: number): boolean => at >= 0 && at < HEAD / 2
      if (long && !(name && near(raw.indexOf(JSON.stringify(name.split(/\s/)[0].slice(0, 12)).slice(1, -1))))) return name
      if (names.size > 20000 || kept > 8_000_000) (names.clear(), (kept = 0))
      // Read before the emoji table has loaded (lazy/emoji.ts), its emoji is missing: worked out again next time.
      if (!emojiReady() && raw.includes('"type":"emoji"')) return name
      names.set(key, name)
      kept += key.length
    }
    return name
  }
  db.function('label', { varargs: true }, label)
  // The one name a gem, a piece of writing or any other kept thing is shown by (GEM_NAME): its own title, unless it
  // has none or only "Untitled", else its first line, as a capture's.
  db.function('gem_name', (title, body) => {
    const own = typeof title === 'string' ? title.trim() : ''
    return own && own !== 'Untitled' ? own : label('', body)
  })
  // What search reads of a note: its words, and the addresses and names its
  // links and cards hold; never the editor's own JSON ("paragraph", "type",
  // "content"), which every note has. Remembered per note until it changes.
  const read = new Map<string, { body: string; words: string }>()
  // `margin`: what was written beside a line (extensions/margin-notes.ts) is the person's own words, found as a caption is.
  const SAID = ['href', 'url', 'title', 'description', 'label', 'latex', 'alt', 'caption', 'margin', 'language']
  type Part = { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: Part[]; content?: Part[] }
  const wordsIn = (node: Part): string => node.type === 'meeting'
    // A meeting's lines are its own data: found by what was said, a line each, never its stored JSON.
    ? transcriptLines((node.attrs?.lines ?? []) as MeetingLine[], (node.attrs?.names ?? {}) as Record<string, string>).join('\n')
    : [
    node.text,
    // A picture's own words, read by the Mac (picture-words.ts): a screenshot or a notebook page is found by what it says.
    node.type === 'image' ? pictureWords(node.attrs?.src) : '',
    // A recording is found by the name it was given.
    node.type === 'attachment' && AUDIO_END.test(String(node.attrs?.name ?? '')) ? soundName(String(node.attrs?.name)) : '',
    ...[node, ...(node.marks ?? [])].flatMap((one) => SAID.map((key) => one.attrs?.[key]).filter((value) => typeof value === 'string')),
    (node.content ?? []).map(wordsIn).join(node.type === 'paragraph' || node.type === 'heading' ? '' : '\n')
  ].filter(Boolean).join(' ')
  db.function('words', (id, body) => {
    const raw = String(body ?? '')
    const was = read.get(String(id))
    if (was?.body === raw) return was.words
    let words: string
    try {
      const doc = JSON.parse(raw || 'null') as unknown
      words = typeof doc === 'string' ? doc : doc && typeof doc === 'object' ? wordsIn(doc as Part) : ''
    } catch {
      words = raw
    }
    read.set(String(id), { body: raw, words })
    return words
  })
  return () => read.clear()
}
