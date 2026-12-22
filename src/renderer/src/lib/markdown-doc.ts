import type { Editor, JSONContent } from "@tiptap/core"

import { readCardLink } from "@/extensions/card-link"
import { absorbCaptions } from "@/extensions/caption"
import { placeFootnotes, pullFootnotes } from "@/extensions/footnotes"
import { liftBlocks } from "@/lib/lift-blocks"
import { placeMargins, pullMargins } from "../../../main/blocks"
import { AUDIO_ENDS, PICTURE_ENDS, anyOf } from "../../../main/media-words"

/**
 * Long Markdown, cut where a new block has to start anyway: at a heading, or
 * at a line of text against the left edge after a blank one. Never inside a
 * code block, a maths block, a comment or a folded section. Each piece reads
 * the same alone as it did in the whole.
 *
 * Why: several of the parser's own block readers look at all the text that is
 * left at every block, so one long note cost the square of its length. A
 * megabyte took over ten seconds; in pieces it takes well under one.
 */
const LINK_NAMES = /^ {0,3}\[[^\]^]+\]:\s.*$/gm
function markdownPieces(markdown: string, size = 16000, whole = true): string[] {
  // `[x][1]` needs its `[1]: address` in the same piece; rare enough to read whole (`whole`), unless the reader hands each piece the addresses itself.
  if (markdown.length <= size || (whole && /^ {0,3}\[[^\]^]+\]:\s/m.test(markdown))) return [markdown]
  const lines = markdown.split("\n")
  const pieces: string[] = []
  let start = 0
  let length = 0
  let fence: string | null = null
  let maths = false
  let comment = false
  let folded = 0
  for (let at = 0; at < lines.length; at += 1) {
    const line = lines[at]
    length += line.length + 1
    if (fence) {
      if (line.trim().startsWith(fence)) fence = null
      continue
    }
    const open = /^\s*(`{3,}|~{3,})/.exec(line)
    if (open) {
      fence = open[1]
      continue
    }
    if (line.trim() === "$$") maths = !maths
    if (line.includes("<!--") && !line.includes("-->")) comment = true
    else if (comment && line.includes("-->")) comment = false
    // Columns too: their marks only mean something read together.
    if (/^:::\w/.test(line) || /^<!-- columns( cards)? -->$/.test(line.trim())) folded += 1
    else if ((line.trim() === ":::" || line.trim() === "<!-- /columns -->") && folded) folded -= 1
    const next = lines[at + 1]
    if (next === undefined || maths || comment || folded || length < size) continue
    const starts = /^#{1,6}\s/.test(next) || (!line.trim() && /^[^\s>|\-*+\d:<[!$`~=]/.test(next))
    if (!starts) continue
    pieces.push(lines.slice(start, at + 1).join("\n"))
    start = at + 1
    length = 0
  }
  pieces.push(lines.slice(start).join("\n"))
  return pieces
}

/** Text that is only pictures, `![](...)` and nothing else. */
const PICTURES = /^(\s*!\[[^\]]*\]\([^)\s]+\)\s*)+$/
const plainText = (node: JSONContent): node is JSONContent & { text: string } =>
  node.type === "text" && !!node.text && !node.marks?.some((mark) => mark.type === "code")
const pictures = (text: string): JSONContent[] =>
  [...text.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)].map((match) => tidyDocument({ type: "image", attrs: { src: match[2], alt: match[1] } }))
/**
 * `==marked==` across a line of words, also when bold or code sits between
 * the marks and the reader split them into several runs. An opening mark has
 * words straight after it and a closing one straight before it, so `a == b`
 * and a row of equals signs stay as they are.
 */
const marked = (content: JSONContent[]): JSONContent[] => {
  const marks = content.flatMap((node, at) =>
    plainText(node) ? [...node.text.matchAll(/(?<!=)==(?!=)/g)].map((match) => ({ at, index: match.index, text: node.text })) : [])
  const used = new Set<string>()
  for (let open = 0; open < marks.length; open += 1) {
    const { text, index } = marks[open]
    if (/\s/.test(text[index + 2] ?? "")) continue
    const close = marks.findIndex((one, n) => n > open && (one.at > marks[open].at || one.index > index + 2) && !/\s/.test(one.text[one.index - 1] ?? ""))
    if (close < 0) break
    used.add(`${marks[open].at}:${index}`).add(`${marks[close].at}:${marks[close].index}`)
    open = close
  }
  if (!used.size) return content
  let on = false
  const lit = (node: JSONContent): JSONContent => (on ? { ...node, marks: [...(node.marks ?? []), { type: "highlight" }] } : node)
  return content.flatMap((node, at) => {
    if (!plainText(node)) return [node.type === "text" ? lit(node) : node]
    const parts: JSONContent[] = []
    let from = 0
    for (const { index } of marks.filter((one) => one.at === at && used.has(`${at}:${one.index}`))) {
      parts.push(lit({ ...node, text: node.text.slice(from, index) }))
      on = !on
      from = index + 2
    }
    parts.push(lit({ ...node, text: node.text.slice(from) }))
    return parts.filter((part) => part.text)
  })
}

/** A file link's title: its size in bytes, then a recording's length in seconds ("913800 56.2"). */
const sizeAndLength = (title: unknown): { size: number; duration: number | null } => {
  const [size, duration] = String(title ?? "").trim().split(/\s+/).map(Number)
  return { size: size || 0, duration: duration || null }
}
const FILE_LINK = new RegExp(`^haligtree://assets/[a-f0-9]{64}(?!${anyOf(PICTURE_ENDS)}$)\\.[a-z0-9]+$`)

/** A stored recording linked in a line of words, and where it is kept. */
const SOUND_LINK = new RegExp(`^haligtree://assets/[a-f0-9]{64}${anyOf(AUDIO_ENDS)}$`)
const soundOf = (part: JSONContent): string => String(part.marks?.find((mark) => mark.type === "link")?.attrs?.href ?? "")
const isSound = (part: JSONContent): boolean => part.type === "text" && SOUND_LINK.test(soundOf(part))

/** A paragraph the reader ran together from several lines, as one paragraph a line. */
function ownLines(paragraph: JSONContent): JSONContent[] {
  const lines: JSONContent[][] = [[]]
  for (const part of paragraph.content ?? []) {
    if (part.type !== "text" || !part.text?.includes("\n")) {
      lines[lines.length - 1].push(part)
      continue
    }
    part.text.split("\n").forEach((text, at) => {
      if (at) lines.push([])
      if (text) lines[lines.length - 1].push({ ...part, text })
    })
  }
  return lines.map((content) => (content.length ? { ...paragraph, content } : { type: "paragraph" }))
}

/**
 * What Obsidian writes that plain Markdown has no word for, put right once the
 * text is read: a `cardlink` block is the link card it describes, a picture's
 * `|300` is its width, and a paragraph that is only a link to a stored file is
 * that file's card.
 */
function tidyDocument(node: JSONContent, inText = false): JSONContent {
  if (node.type === "codeBlock" && node.attrs?.language === "cardlink") {
    const card = readCardLink((node.content ?? []).map((child) => child.text ?? "").join(""))
    if (card) return { type: "bookmark", attrs: { ...card, loading: false } }
  }
  // A video by its address plays where it is; inside a line (a table cell),
  // where a player cannot go, it is a link to it.
  if (node.type === "image" && /^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(String(node.attrs?.src ?? "")))
    return inText
      ? { type: "text", text: String(node.attrs?.alt || node.attrs?.src), marks: [{ type: "link", attrs: { href: node.attrs?.src } }] }
      : { type: "youtube", attrs: { src: node.attrs?.src } }
  // A callout's title is plain words: a picture in it goes to the top of its body.
  if (node.type === "callout" && /!\[[^\]]*\]\([^)\s]+\)/.test(String(node.attrs?.title ?? ""))) {
    const title = String(node.attrs?.title)
    return tidyDocument({
      ...node,
      attrs: { ...node.attrs, title: title.replace(/!\[[^\]]*\]\([^)\s]+\)/g, "").replace(/\s+/g, " ").trim() },
      content: [{ type: "paragraph", content: pictures(title) }, ...(node.content ?? [])],
    }, inText)
  }
  if (node.type === "image") {
    const sized = /^(.*?)\|(\d+)(?:x\d+)?$/.exec(String(node.attrs?.alt ?? ""))
    if (sized) return { ...node, attrs: { ...node.attrs, alt: sized[1].trim(), width: `${sized[2]}px` } }
  }
  // A heading too: a line of them over a "---" reads as one.
  if ((node.type === "paragraph" || node.type === "heading") && node.content?.length) {
    // Links to stored files, one a line and nothing else: each its card.
    const fileOf = (part: JSONContent): JSONContent | null => {
      const link = part.marks?.find((mark) => mark.type === "link")
      const href = String(link?.attrs?.href ?? "")
      return part.type === "text" && FILE_LINK.test(href) ? { type: "attachment", attrs: { src: href, name: part.text ?? "", ...sizeAndLength(link?.attrs?.title) } } : null
    }
    const parts = node.content.filter((part) => part.type !== "hardBreak" && !(part.type === "text" && !part.marks?.length && !part.text?.trim()))
    const files = parts.map(fileOf)
    if (files.every(Boolean)) return files.length === 1 ? files[0]! : { type: "files", content: files as JSONContent[] }
  }
  if (!node.content) return node
  // What the list reader leaves as words: a picture indented under an item,
  // and a highlight with an = inside it.
  const inline = node.type === "paragraph" || node.type === "heading"
  const content = node.content.flatMap((child, at): JSONContent[] => {
    const only = child.type === "paragraph" && child.content?.length === 1 ? child.content[0] : null
    // A list item starts with a line of words, even an empty one.
    const lead = at === 0 && /^(listItem|taskItem)$/.test(node.type ?? "") ? [{ type: "paragraph" }] : []
    if (only && plainText(only) && PICTURES.test(only.text)) return [...lead, ...pictures(only.text)]
    if (!inline && plainText(child) && PICTURES.test(child.text)) return [...lead, ...pictures(child.text)]
    // Lines one under the other stay lines, the way they read in the file and
    // the way the same words pasted without any Markdown in them land.
    if (!inline && child.type === "paragraph" && child.content?.some((part) => part.type === "text" && part.text?.includes("\n")))
      return [...ownLines(child).map((line) => tidyDocument(line, false))]
    const tidied = tidyDocument(child, inline)
    if (tidied.type === "files") return [...lead, ...(tidied.content ?? [])]
    // A sound beside words on its line (an Anki card's "Hund [sound:hund.mp3]"): the words stay, the sound plays in
    // its own player under them, never left as a link to a file.
    const sounds = !inline && tidied.type === "paragraph" ? (tidied.content ?? []).filter(isSound) : []
    if (sounds.length) {
      const words = (tidied.content ?? []).filter((part) => !isSound(part))
      const said = words.some((part) => part.type !== "text" || part.text?.trim()) ? [{ ...tidied, content: words }] : []
      return [...lead, ...said, ...sounds.map((part) => ({ type: "attachment", attrs: { src: soundOf(part), name: part.text ?? "" } }))]
    }
    // An item that opens on a list, a heading or anything but its words ("-" alone over an indented list): its empty
    // line first, or its bullet drew on its child's line beside the child's own (extensions/unwrap-bare-lists.ts).
    return lead.length && tidied.type !== "paragraph" ? [...lead, tidied] : [tidied]
  })
  return { ...node, content: inline ? marked(content) : absorbCaptions(content) }
}

/**
 * Tabs that indent a line as four spaces each. The list reader nests by
 * spaces only, and Obsidian indents with tabs: its sub-tasks came in as
 * "[ ] words". Not inside a code block at the margin, whose tabs are its own.
 * Also gives an empty task the space after its box that the reader needs.
 */
function untab(markdown: string): string {
  let fenced = false
  let listed: string | null = null
  // The quote marks of a plain line that came straight under a list.
  let left: string | null = null
  return markdown.split("\n").flatMap((line, at, lines) => {
    if (/^(```|~~~)/.test(line)) fenced = !fenced
    if (fenced) return line
    // A plain line at the margin straight under a list is a line of its own, as it stands in the text and as one under
    // a checklist was: the reader took it, and every plain line after it, into the last bullet. Not one a line break
    // was written before (two spaces, a backslash): that is the bullet's own second line. A quote's lines the same,
    // each by the marks before it.
    const quote = /^(?: {0,3}> ?)*/.exec(line)![0]
    const words = line.slice(quote.length)
    const under = listed === quote.trim()
    // And a numbered line under such a plain line opens a list again: a list can start straight under a paragraph only
    // at 1, so "2. Two" stayed as plain words.
    const again = left === quote.trim() && /^\d+[.)]\s/.test(words)
    const out = again || (under && NEW_LINE.test(words) && !/( {2}|\\)$/.test(lines[at - 1]))
    listed = again || /^\s*([-+*]|\d+[.)])\s/.test(words) || (under && !out && words.trim()) ? quote.trim() : null
    left = listed === null && words.trim() && (out || left === quote.trim()) ? quote.trim() : null
    return out ? [quote.trimEnd(), tidyLine(line)] : tidyLine(line)
  }).join("\n")
}

/** Words at the margin that open no block of their own (a list, a heading, a rule, a fence, a table, a comment). */
const NEW_LINE = /^(?![-+*]\s|\d+[.)]\s|#{1,6}\s|```|~~~|\$\$|===|---|:::|\||<(?!https?:)|\[\^)\S/
/** One line of it: its tabs as spaces, an empty task given the space its box needs, web embeds as links. */
const tidyLine = (line: string): string =>
  // An empty task, `- [ ]` with nothing after it: the task reader wants a
  // space after the box, which editors trim, and it came in as a bullet
  // reading "[ ]".
  webEmbeds(line.replace(/^[ \t]+/, (lead) => lead.replace(/\t/g, "    ")).replace(/^((?:\s*>)*\s*[-+*]\s+\[[ xX]\])$/, "$1 "))

/**
 * Obsidian's `![[https://…]]` (a video or page shown in the note) and `[[https://…|words]]`, as a plain link. Read
 * as they were, the brackets stayed as words and the address was made a link with the "]" in it: "![][https://…]]".
 * Never a bracket written as a word (`\[`, as the note's own copy writes one): a note holding the words "![][" before a
 * link was copied as `!\[\]\[[https://…\]](https://…)`, read here as `[[https://…]]`, and pasted back changed.
 */
function webEmbeds(line: string): string {
  return line.replace(/(?<!\\)!?\[\[(https?:\/\/[^\]|\s\\]+)(?:\|([^\]]*))?\]\](?!\])/g, (_, url: string, words?: string) => (words?.trim() ? `[${words.trim()}](${url})` : `<${url}>`))
}

/** Markdown as the editor's document, read in pieces and tidied. */
export function markdownToDocument(editor: Editor, markdown: string): JSONContent {
  const manager = editor.markdown
  // Footnotes' `[^1]: words` lines first: a piece read alone would part a mark from its note.
  const footed = !!editor.schema.nodes.footnoteReference
  // Margin notes first (main/blocks.ts): written as inline footnotes of a marked kind, they are held out of the
  // words while the rest is read, and put back beside their blocks at the end.
  const margins = pullMargins(untab(markdown))
  const { rest, notes } = footed ? pullFootnotes(margins.rest) : { rest: margins.rest, notes: new Map<string, string>() }
  const content = manager ? markdownPieces(rest).flatMap((piece) => manager.parse(piece).content ?? []) : []
  const doc = tidyDocument({ type: "doc", content: content.length ? content : [{ type: "paragraph" }] })
  // The reader leaves a picture written on its own line (`![[cat.png]]` under a line of words) inside that line's
  // paragraph: it becomes a block of its own (lib/lift-blocks.ts), or the first edit beside it throws.
  return withMargins(editor, liftBlocks(manager && footed ? placeFootnotes(doc, notes, (words) => manager.parse(words).content ?? []) : doc, editor.schema), margins.notes)
}

/** The held margin notes back on their blocks: the kinds that carry one are the editor's own (its schema says). */
const withMargins = (editor: Editor, doc: JSONContent, notes: string[]): JSONContent =>
  placeMargins(doc, notes, (type) => !!(editor.schema.nodes[type]?.spec.attrs as Record<string, unknown> | undefined)?.margin) as JSONContent

/** Lets the window draw and take a key before going on. */
export const breath = (): Promise<void> => new Promise((done) => {
  const channel = new MessageChannel()
  channel.port1.onmessage = () => done()
  channel.port2.postMessage(0)
})

/**
 * The same document, read without holding the window: a breath whenever the
 * reading has taken a frame's worth of time, so a megabyte of Markdown (a
 * whole note dropped into quick capture) is read while the box still answers
 * every key. `markdownToDocument` reads it in one go, a second or more for
 * that much.
 */
export async function markdownToDocumentGently(editor: Editor, markdown: string): Promise<JSONContent> {
  const manager = editor.markdown
  const footed = !!editor.schema.nodes.footnoteReference
  // Each pass over the whole of it is a step of its own, with a breath before the next.
  await breath()
  const margins = pullMargins(untab(markdown))
  const tabbed = margins.rest
  await breath()
  const { rest, notes } = footed ? pullFootnotes(tabbed) : { rest: tabbed, notes: new Map<string, string>() }
  await breath()
  const content: JSONContent[] = []
  let since = performance.now()
  // Smaller pieces than a note read at once: each has to fit in a frame. Read whole, a note with `[1]: address`
  // lines held the window for seconds: here every piece is given those lines, so its `[x][1]` links still find them.
  const names = rest.match(LINK_NAMES)
  const named = names ? `\n\n${names.join("\n")}\n` : ""
  const pieces = manager ? markdownPieces(rest, 4000, false) : []
  await breath()
  for (const piece of pieces) {
    content.push(...(tidyDocument({ type: "doc", content: manager!.parse(piece + named).content ?? [] }).content ?? []))
    if (performance.now() - since < 8) continue
    await breath()
    since = performance.now()
  }
  const doc: JSONContent = { type: "doc", content: content.length ? content : [{ type: "paragraph" }] }
  await breath()
  return withMargins(editor, liftBlocks(manager && footed ? placeFootnotes(doc, notes, (words) => manager.parse(words).content ?? []) : doc, editor.schema), margins.notes)
}
