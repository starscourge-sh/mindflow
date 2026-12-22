/**
 * A line's lasting name (`blockId` on a paragraph or heading), read without
 * an editor: by the main process, which names a line a link was made to, and
 * by the editor (extensions/block-ids.ts). Plain data in, plain data out.
 */

import { chipLabel } from './cite-ids.ts'

type JSONContent = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: JSONContent[]; marks?: { type: string; attrs?: Record<string, unknown> }[]; [key: string]: unknown }

/** The kinds of line a link can land on. */
export const BLOCK_TYPES = ['paragraph', 'heading']

/** A short name, unlikely to meet another in one note: six letters and digits. */
export const newBlockId = (): string => Math.random().toString(36).slice(2, 8).padEnd(6, '0')

/**
 * A body kept as plain words (a gem, an import never opened) as the editor's
 * document, a paragraph a line, so one of its lines can be named. Only words
 * with no Markdown in them: anything marked up is left for the editor to read.
 */
function plainDoc(body: unknown): JSONContent | null {
  if (typeof body !== 'string') return (body as JSONContent | null) ?? null
  if (/[*_`#>|~=![\]<\\]|^\s*([-+]|\d+\.)\s/m.test(body)) return null
  const lines = body.split(/\n+/).map((one) => one.trim()).filter(Boolean)
  return { type: 'doc', content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) }
}

/** The line named `id` in a stored body, as JSON, for a link's card or an embed. */
export function blockIn(body: unknown, id: string): JSONContent | null {
  let found: JSONContent | null = null
  const walk = (node: JSONContent | undefined): void => {
    if (found || !node || typeof node !== 'object') return
    if (node.attrs?.blockId === id) return void (found = node)
    node.content?.forEach(walk)
  }
  walk(body as JSONContent)
  return found
}

const SIGNS: Record<string, string> = {
  cdot: '·', times: '×', div: '÷', pm: '±', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', propto: '∝', infty: '∞',
  to: '→', rightarrow: '→', sum: '∑', int: '∫', partial: '∂', nabla: '∇', sqrt: '√', in: '∈', ldots: '…', dots: '…', quad: ' ', left: '', right: '',
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', hbar: 'ħ'
}
/** A formula said on one line of words, where it cannot be drawn: `\\frac{1}{d}` is 1/d, `e^{i\\pi} + 1` is e^iπ + 1. */
export const formulaWords = (latex: string): string => {
  const whole = (part: string): string => (/^\\?[\p{L}\p{N}.]+$/u.test(part.trim()) ? part.trim() : `(${part.trim()})`)
  return latex
    .replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, over: string, under: string) => `${whole(over)}/${whole(under)}`)
    .replace(/\\([a-zA-Z]+)/g, (_, name: string) => SIGNS[name] ?? name)
    .replace(/\\[,;:!]?/g, '').replace(/[{}]/g, '').replace(/\s+/g, ' ').trim()
}

/**
 * The words of a piece of a line that holds none as text: a link's name, a formula said in signs, a cited source, a line
 * break as a space. Null for anything else. Every place that says a line in words asks here: a tag's page read "the size
 * of a thing falls as , its distance from the eye" (22 Dec), its formula left out, and its links too.
 */
export const pieceWords = (node: { type?: string; attrs?: Record<string, unknown> }): string | null =>
  node.type === 'noteLink' ? String(node.attrs?.text || node.attrs?.label || '')
    : node.type === 'inlineMath' ? formulaWords(String(node.attrs?.latex ?? ''))
      : node.type === 'citation' ? chipLabel((node.attrs ?? {}) as Record<string, string>)
        : node.type === 'hardBreak' ? ' ' : null

/** The words of a stored line, plainly. */
export const wordsOf = (node: JSONContent | null | undefined): string =>
  !node ? '' : pieceWords(node) ?? node.text ?? (node.content ?? []).map(wordsOf).join('')

/**
 * Every line of a stored body that a link could land on, in order, with its
 * name if it has one: what `[[Note#` offers beside the headings.
 */
export function linesIn(stored: unknown): { index: number; text: string; id: string | null; heading: boolean }[] {
  const body = plainDoc(stored)
  const out: { index: number; text: string; id: string | null; heading: boolean }[] = []
  let index = 0
  const walk = (node: JSONContent | undefined): void => {
    if (!node || typeof node !== 'object') return
    if (node.type && BLOCK_TYPES.includes(node.type)) {
      const text = wordsOf(node).trim()
      if (text) out.push({ index, text, id: typeof node.attrs?.blockId === 'string' ? node.attrs.blockId : null, heading: node.type === 'heading' })
      index++
      return
    }
    node.content?.forEach(walk)
  }
  walk(body as JSONContent)
  return out
}

/**
 * The body with each named line ending in its `^id`, as Obsidian writes a
 * block it can link to: what Markdown is made from, so a link into a line
 * still finds it there.
 */
export function withBlockMarks(doc: JSONContent): JSONContent {
  const walk = (node: JSONContent): JSONContent => {
    const id = node.attrs?.blockId
    const kids = node.content?.map(walk)
    if (id && node.type && BLOCK_TYPES.includes(node.type)) return { ...node, content: [...(kids ?? []), { type: 'text', text: ` ^${id}` }] }
    return kids ? { ...node, content: kids } : node
  }
  return walk(doc)
}

/**
 * The line at `index` (as linesIn counts them) given a lasting name, if it
 * still says `text`; else the first line that does. The body is copied, never
 * changed. Null when no such line is there.
 */
export function nameLineIn(stored: unknown, index: number, text: string): { body: unknown; id: string } | null {
  const body = plainDoc(stored)
  if (!body) return null
  let at = 0
  let hit: JSONContent | null = null
  let byWords: JSONContent | null = null
  const wanted = text.trim().slice(0, 60)
  const look = (node: JSONContent | undefined): void => {
    if (!node || typeof node !== 'object') return
    if (node.type && BLOCK_TYPES.includes(node.type)) {
      const words = wordsOf(node).trim()
      if (at === index && (!wanted || words.startsWith(wanted))) hit = node
      if (!byWords && wanted && words.startsWith(wanted)) byWords = node
      at++
      return
    }
    node.content?.forEach(look)
  }
  look(body as JSONContent)
  const target = (hit ?? byWords) as JSONContent | null
  if (!target) return null
  if (typeof target.attrs?.blockId === 'string') return { body: stored, id: target.attrs.blockId }
  const id = newBlockId()
  const copy = (node: JSONContent): JSONContent =>
    node === target ? { ...node, attrs: { ...node.attrs, blockId: id } } : node.content ? { ...node, content: node.content.map(copy) } : node
  return { body: copy(body as JSONContent), id }
}

// --- Margin notes in Markdown -------------------------------------------------

/** What ends a margin note in Markdown, so it is read back as one and never as a footnote of the writer's own. */
const MARGIN_END = '<!--margin-->'
const TEXT_BLOCKS = ['paragraph', 'heading']

/**
 * A margin note as Markdown: a note on the line it stands beside, written as an inline footnote, which Obsidian and
 * Pandoc both read (and many set in the margin), then a comment neither shows, by which Haligtree knows its own.
 * One line: the note's own line breaks are `<br>`.
 */
export const marginMark = (note: string): string =>
  `^[${note.trim().replace(/[\\[\]]/g, '\\$&').replace(/\s*\n\s*/g, '<br>')}]${MARGIN_END}`

/**
 * The body with each margin note written at the end of the first line of the block it stands beside (`mark` says
 * how: Markdown by default). What Markdown is made from, in main and in the editor, so an export, a book kept as a
 * folder, or lines moved to another note never drop what was written in the margin (16 Dec: every one did).
 */
export function withMarginNotes(doc: JSONContent, mark: (note: string) => string = marginMark): JSONContent {
  if (!doc || typeof doc !== 'object') return doc
  // The first line of words inside a block: itself, or a list's first item's, or a quote's first paragraph.
  const intoFirstLine = (node: JSONContent, text: string): JSONContent | null => {
    if (node.type && TEXT_BLOCKS.includes(node.type)) return { ...node, content: [...(node.content ?? []), { type: 'text', text }] }
    const kids = node.content ?? []
    for (const [at, kid] of kids.entries()) {
      const done = intoFirstLine(kid, text)
      if (done) return { ...node, content: [...kids.slice(0, at), done, ...kids.slice(at + 1)] }
    }
    return null
  }
  const walk = (node: JSONContent): JSONContent => {
    const walked = node.content ? { ...node, content: wordNotes(node.content.map(walk), mark) } : node
    const note = typeof node.attrs?.margin === 'string' ? node.attrs.margin.trim() : ''
    return note ? intoFirstLine(walked, mark(note)) ?? walked : walked
  }
  return walk(doc)
}

/** The name of the mark a note tied to words is (renderer lib/margin-words.ts `WORD_MARK`). */
const WORD_MARK = 'marginNote'

/**
 * A line's words with each note tied to them written straight after its words (`mark` says how), the tie itself taken
 * off: what is written out knows no such mark.
 */
function wordNotes(kids: JSONContent[], mark: (note: string) => string): JSONContent[] {
  if (!kids.some((kid) => kid.marks?.some((one) => one.type === WORD_MARK))) return kids
  const out: JSONContent[] = []
  for (const [at, kid] of kids.entries()) {
    const notes = (kid.marks ?? []).filter((one) => one.type === WORD_MARK)
    const rest = (kid.marks ?? []).filter((one) => one.type !== WORD_MARK)
    if (!notes.length) out.push(kid)
    else {
      const plain = { ...kid }
      delete plain.marks
      out.push(rest.length ? { ...plain, marks: rest } : plain)
    }
    // After the last piece of its words.
    const next = kids[at + 1]
    for (const one of notes) {
      const goesOn = next?.marks?.some((m) => m.type === WORD_MARK && m.attrs?.id === one.attrs?.id)
      const note = String(one.attrs?.margin ?? '').trim()
      if (!goesOn && note) out.push({ type: 'text', text: mark(note) })
    }
  }
  return out
}

/**
 * A line's words with each held note back on the word just before its place, its place taken out. A place with no
 * word before it in the line is `loose`: its note goes on the block, as before notes were tied to words.
 */
function tieBack(kids: JSONContent[], notes: string[]): { content: JSONContent[]; loose: string[] } {
  if (!kids.some((kid) => typeof kid.text === 'string' && new RegExp(HELD).test(kid.text))) return { content: kids, loose: [] }
  const out: JSONContent[] = []
  const loose: string[] = []
  const id = (): string => Math.random().toString(36).slice(2, 10)
  for (const kid of kids) {
    if (typeof kid.text !== 'string' || !new RegExp(HELD).test(kid.text)) {
      out.push(kid)
      continue
    }
    const parts = kid.text.split(new RegExp(HELD))
    // parts: words, note number, words, note number, … words
    for (let at = 0; at < parts.length; at += 2) {
      const words = parts[at]
      const note = at + 1 < parts.length ? notes[Number(parts[at + 1])] ?? '' : ''
      if (!note) {
        if (words) out.push({ ...kid, text: words })
        continue
      }
      const word = /\S+$/.exec(words)
      if (word) {
        if (word.index) out.push({ ...kid, text: words.slice(0, word.index) })
        out.push({ ...kid, text: word[0], marks: [...(kid.marks ?? []), { type: WORD_MARK, attrs: { id: id(), margin: note } }] })
        continue
      }
      if (words) out.push({ ...kid, text: words })
      // Straight after other marked words (**bold**^[note]): the last word of the piece before.
      const before = out[out.length - 1]
      const last = typeof before?.text === 'string' ? /\S+$/.exec(before.text) : null
      if (before && last) {
        out.pop()
        if (last.index) out.push({ ...before, text: before.text!.slice(0, last.index) })
        out.push({ ...before, text: last[0], marks: [...(before.marks ?? []), { type: WORD_MARK, attrs: { id: id(), margin: note } }] })
      } else loose.push(note)
    }
  }
  return { content: out.filter((kid) => kid.text !== ''), loose }
}

/** A margin note's place, held in the words while Markdown is read: a number between two letters no one types. */
const HELD = /(\d+)/

/**
 * Markdown with its margin notes taken out and their places held, before it is read: read as written, each would
 * come in as a footnote. `placeMargins` puts them back beside their blocks once the document is made.
 */
export function pullMargins(markdown: string): { rest: string; notes: string[] } {
  const notes: string[] = []
  if (!markdown.includes(MARGIN_END)) return { rest: markdown, notes }
  const rest = markdown.replace(/\^\[((?:\\.|[^\]\\\n])*)\]<!--margin-->/g, (_, words: string) =>
    `${notes.push(words.replace(/<br>/g, '\n').replace(/\\([\\[\]])/g, '$1')) - 1}`)
  return { rest, notes }
}

/**
 * The document with each held margin note back on the block it stood beside: the nearest block around its place
 * that carries notes (`takes` says which kinds do, from the editor's own schema), its place taken out of the words.
 */
export function placeMargins(doc: JSONContent, notes: string[], takes: (type: string) => boolean): JSONContent {
  if (!notes.length) return doc
  // Returns the node without the held places, and the notes found in it that no block inside it took.
  const walk = (node: JSONContent): { node: JSONContent; loose: string[] } => {
    if (typeof node.text === 'string') {
      const found: string[] = []
      const text = node.text.replace(new RegExp(HELD, 'g'), (_, n: string) => (found.push(notes[Number(n)] ?? ''), ''))
      return { node: found.length ? { ...node, text } : node, loose: found.filter(Boolean) }
    }
    if (!node.content) return { node, loose: [] }
    // In a line: each note goes back on the word written just before its place, as it was tied (`withMarginNotes`).
    const tied = node.content.some((kid) => typeof kid.text === 'string') ? tieBack(node.content, notes) : null
    if (tied) {
      const next = tied.content === node.content ? node : { ...node, content: tied.content }
      if (!tied.loose.length || !node.type || !takes(node.type)) return { node: next, loose: tied.loose }
      const had = typeof node.attrs?.margin === 'string' && node.attrs.margin ? [node.attrs.margin] : []
      return { node: { ...next, attrs: { ...next.attrs, margin: [...had, ...tied.loose].join('\n') } }, loose: [] }
    }
    const kids = node.content.map(walk)
    const loose = kids.flatMap((kid) => kid.loose)
    // A line of words left empty by its note's place being taken out keeps no empty text.
    const content = kids.map((kid) => kid.node).filter((kid) => kid.text !== '')
    const next = kids.some((kid, at) => kid.node !== node.content![at]) ? { ...node, content } : node
    if (!loose.length || !node.type || !takes(node.type)) return { node: next, loose }
    const had = typeof node.attrs?.margin === 'string' && node.attrs.margin ? [node.attrs.margin] : []
    return { node: { ...next, attrs: { ...next.attrs, margin: [...had, ...loose].join('\n') } }, loose: [] }
  }
  return walk(doc).node
}
