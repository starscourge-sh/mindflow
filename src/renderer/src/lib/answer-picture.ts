/**
 * A picture put under a card's answer: a map, a slide, a diagram pasted while
 * the answer shows, so the card is learnt as the idea and not as its wording
 * ("do not paint by pixels", Ali Abdaal). The answer is a note's words: a
 * TipTap document gets an image block at its end; words kept as text (Markdown)
 * get the picture written as Markdown on a line of its own.
 */
export function withPicture(body: unknown, src: string): unknown {
  const image = { type: 'image', attrs: { src } }
  if (body && typeof body === 'object' && (body as { type?: string }).type === 'doc') {
    const doc = body as { type: 'doc'; content?: unknown[] }
    return { ...doc, content: [...(doc.content ?? []), image] }
  }
  const text = typeof body === 'string' ? body.trimEnd() : ''
  return text ? `${text}\n\n![](${src})` : `![](${src})`
}

/** The first picture on a paste or a drop, if it holds one. */
export function pictureIn(data: DataTransfer | null): File | null {
  return [...(data?.files ?? [])].find((file) => file.type.startsWith('image/')) ?? null
}

/** A picture written into a line of text (a card's Context), where the caret is, on a line of its own. */
export function pictureInText(text: string, at: number, src: string): { text: string; caret: number } {
  const before = text.slice(0, at).replace(/[ \t]+$/, '')
  const after = text.slice(at).replace(/^[ \t]+/, '')
  const mark = `${before && !before.endsWith('\n') ? '\n' : ''}![](${src})${after && !after.startsWith('\n') ? '\n' : ''}`
  return { text: before + mark + after, caret: before.length + mark.length }
}

/** A picture kept in text: `![](haligtree://assets/...)`, as a card's Context keeps one. */
const PICTURE_MARK = /!\[[^\]]*\]\((haligtree:\/\/assets\/[^)\s]+)\)/g

/** The pictures kept in a line of text (a card's Context), in order. */
export const picturesIn = (text: string | null | undefined): string[] => [...(text ?? '').matchAll(PICTURE_MARK)].map((match) => match[1])

/** The words of a line of text with its pictures left out, for where only words fit (a one-line summary, a field). */
export const wordsOf = (text: string | null | undefined): string => (text ?? '').replace(PICTURE_MARK, '').replace(/\n{3,}/g, '\n\n').trim()

/** Words and pictures put back together as a Context keeps them: the words, then each picture on a line of its own. */
export const withPictures = (words: string, pictures: string[]): string => [words.trim(), ...pictures.map((src) => `![](${src})`)].filter(Boolean).join('\n')

/**
 * A card's "Behind the answer": the picture, the bigger story, why it is so.
 * Kept in `context`; a card from before the two were one may still hold a
 * line in `why`, shown after it with a blank line between until it is saved.
 */
export const behindOf = (item: { context?: string | null; why?: string | null }): string =>
  [item.context?.trim(), item.why?.trim()].filter(Boolean).join('\n\n')

/**
 * An answer's words without its first picture, for where that picture is shown on its own (a study card's panel): never
 * the same picture twice on one card. What is kept is not touched.
 */
export function withoutFirstPicture(body: unknown, src: string): unknown {
  if (typeof body === 'string') return body.replace(new RegExp(`!\\[[^\\]]*\\]\\(${src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^)]*\\)`), '').trim()
  let taken = false
  type Part = { type?: string; attrs?: { src?: string; painted?: string }; content?: Part[] }
  const without = (part: Part): Part => !part.content ? part : {
    ...part,
    content: part.content.filter((one) => {
      if (taken || one.type !== 'image' || (one.attrs?.src !== src && one.attrs?.painted !== src)) return true
      taken = true
      return false
    }).map(without)
  }
  return body && typeof body === 'object' ? without(body as Part) : body
}
