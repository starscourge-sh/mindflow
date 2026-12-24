// What a note's row and its page say of it, asked in one place: its title, and where it came from.

/**
 * A note with a title of its own: shown over its words, as a page of Writing always was, and in the Inbox too, where one
 * brought in (or sent back) keeps the name its row says; its page there opened on its words with the name nowhere.
 */
export const isTitled = (note: { status: string; named?: number | null; title: string }): boolean =>
  (note.status === 'filed' || note.status === 'open') && !!note.named && !!note.title.trim() && note.title.trim() !== 'Untitled'

/**
 * An import with no folder path has an address instead (main apple-notes.ts, doc-imports.ts): a note from Apple Notes
 * says the app, a Word file or a book its own name. Null for a path. Read as paths, they said “ICNote” and “p1204”.
 */
const addressed = (source: string): string | null =>
  source.startsWith('apple-notes:') ? 'Apple Notes'
    : /^(word|epub):/.test(source) ? source.replace(/^\w+:|#\d+$/g, '').split('/').at(-1)!.replace(/\.\w+$/, '')
      : null

/**
 * Where a capture came from, short: an imported note's folder ("c++", not
 * "Unisa/old-modules/…/c++/Header Files.md", and without a Notion export's
 * id), the app or the book it came from, or the file its jottings came from. Nothing for a note at a vault's
 * top, whose name already says it, or one typed here.
 */
export function whereFrom(source: string, label = ''): string {
  const named = addressed(source)
  if (named !== null) return named === label ? '' : named
  const strip = (name: string): string => name.replace(/\.(md|html?|csv|json|txt)$/i, '').replace(/\s+[0-9a-f]{32}$/i, '')
  // A folder named for the note in it ("S3/S3.md") says nothing new: the one above it does.
  const folders = source.split('/').slice(0, -1).map(strip).filter((name) => name !== label)
  if (source.includes('/')) return folders.at(-1) ?? ''
  return strip(source) === label ? '' : strip(source)
}

/** The same, whole: a vault note's path as it was, for its details. */
export const cameFrom = (source: string): string => addressed(source) ?? source.replace(/\.md$/, '')

/** Whether a note's words already open with this name (its first line, or that line cut short), so its name is not said over them again. */
export const opensWith = (body: unknown, name: string): boolean => {
  type Part = { text?: string; content?: Part[] }
  const words = (part: Part | undefined): string => (part?.text ?? '') + (part?.content ?? []).map(words).join('')
  const opens = (typeof body === 'string' ? body.split('\n')[0] : words((body as Part | null)?.content?.[0])).trim()
  const said = name.replace(/…$/, '').trim()
  return !!opens && !!said && (opens.startsWith(said) || said.startsWith(opens))
}
