import { AUDIO_ENDS, anyOf } from './media-words.ts'

/**
 * A recording's name and its words, as a note's stored document holds them: read and changed here, with no editor and no
 * Electron, so the window (lib/transcribe.ts, lib/sound-names.ts) and main (sounds.ts) say and write them one way.
 */

/** One paragraph of a recording's words, as written under it, and when in the recording it starts. */
export type Spoken = { at: number; text: string }

const END = new RegExp(`${anyOf(AUDIO_ENDS)}$`, 'i')
/**
 * The name the recorder gives a voice note (voice-note.tsx): “Voice note 24 Dec 15.28.m4a”, its day written the Mac's own
 * way (“Dec 24”, “24.12.”), its clock last. Only this, or no name at all, is a recording with no name of its own:
 * “Voice note for Sam” is a name someone typed.
 */
const GIVEN = /^voice note(?: (\d\S*(?: \S+){0,2}|\S+ \d\S*) \d{1,2}[.:]\d{2}(?:\s?[ap]\.?m\.?)?)?$/i

const bare = (name: string): string => name.replace(END, '').trim()
/** Still under the name it was recorded with: the only kind the app may name by itself. */
export const unnamedSound = (name: string | null | undefined): boolean => !bare(name ?? '') || GIVEN.test(bare(name ?? ''))
/** What a recording is called wherever it shows: its own name without the file's ending, else “Voice note, 24 Dec”. */
export function soundName(name: string | null | undefined): string {
  const own = bare(name ?? '')
  if (own && !GIVEN.test(own)) return own
  const day = GIVEN.exec(own)?.[1]
  return day ? `Voice note, ${day}` : 'Voice note'
}
/** The name as the note keeps it, the file's ending on it, so a copy saved out or handed to Finder is that file. */
export function soundFile(title: string, was: string, src: string): string {
  const end = (END.exec(was) ?? END.exec(src))?.[0] ?? ''
  const own = bare(title.replace(/\s+/g, ' ').trim()).slice(0, 200).trim()
  return own ? own + end : was
}

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Node[] }

const holds = (node: Node, src: string): boolean => node.type === 'attachment' && node.attrs?.src === src
/** The document with each list of blocks holding the recording made again by `change`, or null when nothing changed. */
function remade(doc: Node, src: string, change: (blocks: Node[]) => Node[] | null): Node | null {
  if (!doc.content) return null
  let content = doc.content
  if (content.some((one) => holds(one, src))) content = change(content) ?? content
  content.forEach((one, at) => {
    const inside = one && typeof one === 'object' ? remade(one, src, change) : null
    if (inside) content = content.with(at, inside)
  })
  return content === doc.content ? null : { ...doc, content }
}

/** The names a stored document gives the recording. */
export function namesIn(doc: unknown, src: string): string[] {
  if (typeof doc === 'string') return [...doc.matchAll(/\[([^\]]*)\]\(([^)\s]+)/g)].filter((one) => one[2] === src).map((one) => one[1])
  const node = doc as Node | null
  return !node ? [] : holds(node, src) ? [String(node.attrs?.name ?? '')] : (node.content ?? []).flatMap((one) => namesIn(one, src))
}

/** The document with the recording called `name` in it (kept as Markdown, an import never opened: its link's words), or null when it is already. */
export function renamedIn(doc: unknown, src: string, name: string): unknown | null {
  if (typeof doc === 'string') {
    const next = doc.split(/(\[[^\]]*\]\([^)]*\))/).map((part, at) => (at % 2 && part.slice(part.indexOf('](') + 2).startsWith(src) ? `[${name.replace(/[[\]]/g, '')}${part.slice(part.indexOf(']('))}` : part)).join('')
    return next === doc ? null : next
  }
  return doc ? remade(doc as Node, src, (blocks) => blocks.some((one) => holds(one, src) && one.attrs?.name !== name)
    ? blocks.map((one) => (holds(one, src) ? { ...one, attrs: { ...one.attrs, name } } : one)) : null) : null
}

const wordsOf = (node: Node): string => node.text ?? (node.content ?? []).map(wordsOf).join('')
const TIMED = /^\[(?:\d{1,2}:)?\d{1,2}:[0-5]\d\]/
/** How many of the blocks after a recording are its words: as many as it kept, or, written before 5 Dec, its run of timed lines. */
function linesAfter(blocks: Node[], at: number): number {
  const kept = Array.isArray(blocks[at].attrs?.transcript) ? (blocks[at].attrs.transcript as unknown[]).length : 0
  let n = 0
  for (let next = blocks[at + 1]; next?.type === 'paragraph' && (kept ? n < kept && !!wordsOf(next).trim() : TIMED.test(wordsOf(next))); next = blocks[at + 1 + n]) n++
  return n
}
/** A recording with no words yet. A spoken entry's quiet one has none to come: the entry is its words. */
export const wordless = (blocks: Node[], at: number): boolean => !blocks[at].attrs?.quiet && !linesAfter(blocks, at)

/**
 * The document with the recording's words under it, in place of any it had, or null when it wants none: words go where
 * they were asked for (`transcribe`, which a note keeps until they come), or, with `bare`, under every use with none yet.
 * No words (null) only takes the asking away.
 */
export function wordedIn(doc: unknown, src: string, spoken: Spoken[] | null, bare = false): unknown | null {
  if (!doc || typeof doc !== 'object') return null
  return remade(doc as Node, src, (blocks) => {
    let changed = false
    const out: Node[] = []
    for (let at = 0; at < blocks.length; at++) {
      const one = blocks[at]
      out.push(one)
      if (!holds(one, src) || !(one.attrs?.transcribe || (bare && spoken && wordless(blocks, at)))) continue
      changed = true
      out[out.length - 1] = { ...one, attrs: { ...one.attrs, transcribe: false, ...(spoken ? { transcript: spoken } : {}) } }
      if (!spoken) continue
      out.push(...spoken.map((each) => ({ type: 'paragraph', content: [{ type: 'text', text: each.text }] })))
      at += linesAfter(blocks, at)
    }
    return changed ? out : null
  })
}
