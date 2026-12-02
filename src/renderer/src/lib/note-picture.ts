import { dayjs, num } from '../../../main/dates'
import type { Editor } from '@tiptap/core'
import { step } from './sound'
import { refuse, toast } from '@/components/haligtree/ui'
import { canvasesAsPictures, drawOffscreen, inItsPlace } from './offscreen-picture'
import { pictureName } from './picture-name'
import { currentTheme, isLight } from './theme'
import type { ExcalidrawElement, NonDeleted } from '@excalidraw/excalidraw/element/types'
import type { DiagramScene } from '@/extensions/excalidraw'

/**
 * A note, or a few of its blocks, drawn as a picture: for a code block, a
 * table or a list of lined-up numbers sent in a chat, where pasted words lose
 * their alignment.
 *
 * Drawn by the page itself, not copied out of a screenshot: the blocks are
 * cloned into a frame of their own, in their place in the editor's ancestry, so
 * every rule of the editor's own styling applies (its fonts, code colours,
 * lists, tables), on the note's own paper; the frame is measured out of sight
 * and drawn by a hidden window (lib/offscreen-picture.ts), so nothing shows on
 * the screen but the notice. Square, edge to edge. Being clones, they carry no
 * caret, selection, handles or spelling marks.
 */

const PAD = 32

/** Each of the editor's top-level blocks the selection touches, whole; inside one code block, that block. */
export function pickedBlocks(editor: Editor): HTMLElement[] {
  const { from, to } = editor.state.selection
  const blocks: HTMLElement[] = []
  editor.state.doc.nodesBetween(from, to, (_node, pos) => {
    const dom = editor.view.nodeDOM(pos)
    if (dom instanceof HTMLElement) blocks.push(dom)
    return false
  })
  return blocks
}

/** The page of a note open in this window ("capture-…" or "item-…"), if it is. */
export const notePage = (document: string): HTMLElement | null =>
  globalThis.document.querySelector<HTMLElement>(`[data-document="${CSS.escape(document)}"] .tiptap.ProseMirror`)

/** The first colour painted behind the page: the note's own background. */
function backgroundOf(element: HTMLElement): string {
  for (let at: HTMLElement | null = element; at; at = at.parentElement) {
    const colour = getComputedStyle(at).backgroundColor
    if (colour && colour !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(colour)) return colour
  }
  return getComputedStyle(document.body).backgroundColor
}

/** The note's paper (Settings › Paper: dots or squares), as its page wears it; none on plain paper. */
function paperOf(page: HTMLElement): string {
  const sheet = page.closest<HTMLElement>('.haligtree-editor-content')
  if (!sheet) return ''
  const style = getComputedStyle(sheet)
  return style.backgroundImage && style.backgroundImage !== 'none' ? `background-image:${style.backgroundImage};background-size:${style.backgroundSize};` : ''
}

/** Marks of editing that the clones must not carry into the picture: taken out whole. */
const EDITING = '.ProseMirror-widget, .ProseMirror-gapcursor, [data-drag-handle], .drag-handle, .vim-block-cursor'
/** And marks laid on the words themselves (the kept selection, focus, a picked block): the words stay, the mark goes. */
const MARKS = ['selection', 'ProseMirror-selectednode', 'has-focus', 'mf-in-focus', 'vim-block-cursor']

/** A block's clone with only its words and their own styling. */
function cleanClone(block: HTMLElement): HTMLElement {
  const clone = block.cloneNode(true) as HTMLElement
  for (const mark of clone.querySelectorAll(EDITING)) mark.remove()
  for (const one of [clone, ...clone.querySelectorAll<HTMLElement>(MARKS.map((name) => `.${name}`).join(','))]) one.classList.remove(...MARKS)
  // An empty line's hint ("Write, or type / for commands…") is the editor speaking, not the note.
  for (const one of [clone, ...clone.querySelectorAll<HTMLElement>('[data-placeholder], .is-empty')]) (one.removeAttribute('data-placeholder'), one.classList.remove('is-empty', 'is-editor-empty'))
  // A grammar or spelling finding (proofread.tsx): its underline is a class of its own, named by the finding.
  for (const one of clone.querySelectorAll<HTMLElement>('[data-grammar]')) (one.removeAttribute('class'), one.removeAttribute('data-grammar'))
  return clone
}

/**
 * What a clone cannot carry, put back as pictures (owner, 28 Nov: drawings came out blank). A canvas is copied empty,
 * so each one's drawing goes in as an image of it (a graph, a PDF page) and a video as the frame it stands at
 * (offscreen-picture.ts); a drawing open to draw in is drawn as its block draws it when only looked at
 * (excalidraw-view.tsx: Excalidraw's own picture of its shapes, without its toolbars); and a player's frame (a YouTube
 * film) is left out, its still picture under it.
 */
async function stillsOf(page: HTMLElement, block: HTMLElement, clone: HTMLElement): Promise<void> {
  canvasesAsPictures(block, clone)
  for (const frame of clone.querySelectorAll('iframe')) frame.remove()
  // A drawing being drawn in: its shapes as the block's own picture, in place of the canvas and its bars.
  // The block itself may be the drawing.
  const drawings = (root: HTMLElement): HTMLElement[] => [root, ...root.querySelectorAll<HTMLElement>('.tiptap-excalidraw')].filter((one) => one.matches('.tiptap-excalidraw'))
  const originals = drawings(block)
  const copies = drawings(clone)
  if (!copies.some((one) => one.querySelector('.tiptap-excalidraw-canvas'))) return
  const editor = (page as HTMLElement & { editor?: Editor }).editor
  if (!editor) return
  const scenes: (DiagramScene | null)[] = []
  editor.state.doc.descendants((node) => void (node.type.name === 'excalidraw' && scenes.push(node.attrs.scene as DiagramScene | null)))
  const all = [...page.querySelectorAll<HTMLElement>('.tiptap-excalidraw')]
  const { exportToSvg } = await import('@excalidraw/excalidraw')
  for (const [at, copy] of copies.entries()) {
    const canvas = copy.querySelector<HTMLElement>('.tiptap-excalidraw-canvas')
    if (!canvas) continue
    const scene = scenes[all.indexOf(originals[at])]
    if (!scene?.elements?.length) {
      canvas.remove()
      continue
    }
    const svg = await exportToSvg({
      elements: scene.elements as NonDeleted<ExcalidrawElement>[],
      files: scene.files ?? null,
      appState: { exportBackground: false, exportWithDarkMode: !isLight(currentTheme()) }
    })
    svg.removeAttribute('width')
    svg.removeAttribute('height')
    const picture = document.createElement('div')
    picture.className = 'tiptap-excalidraw-preview'
    picture.append(svg)
    canvas.replaceWith(picture)
  }
}

/** The blocks as a PNG; `blocks` are the page's own children, never moved or changed. */
async function drawBlocks(page: HTMLElement, blocks: HTMLElement[]): Promise<Uint8Array> {
  const pageStyle = getComputedStyle(page)
  const column = page.clientWidth - parseFloat(pageStyle.paddingLeft) - parseFloat(pageStyle.paddingRight)

  // The page's own ancestry, empty, so every rule written for the editor
  // where it lives ("…wrapper .tiptap pre") still finds the clones.
  const inner = page.cloneNode(false) as HTMLElement
  inner.removeAttribute('contenteditable')
  inner.setAttribute('spellcheck', 'false')
  inner.style.cssText = `display:flow-root;width:${column}px;max-width:none;min-height:0;margin:0;padding:0;outline:none`
  // The focus band dims every block but the one being written in.
  inner.removeAttribute('data-focus-band')
  for (const block of blocks) {
    const clone = cleanClone(block)
    await stillsOf(page, block, clone)
    inner.append(clone)
  }

  const frame = document.createElement('div')
  frame.setAttribute('aria-hidden', 'true')
  frame.dataset.pictureFrame = ''
  // Laid out to be measured, out of sight and out of the window: it is drawn by the hidden window, never here.
  frame.style.cssText = `position:fixed;left:-100000px;top:0;margin:0;border:0;height:auto;max-width:none;max-height:none;pointer-events:none;visibility:hidden;box-sizing:content-box;width:${column}px;padding:${PAD}px;overflow:hidden;background-color:${backgroundOf(page)};${paperOf(page)}color:${pageStyle.color}`
  frame.append(inItsPlace(page, inner))
  document.body.append(frame)
  try {
    await document.fonts.ready
    // The frame's padding is the only space around the blocks, even on every side: the first one's
    // space above and the last one's below (however deep in it they sit) are taken back.
    const words = document.createRange()
    words.selectNodeContents(inner)
    const drawn = words.getBoundingClientRect()
    const box = inner.getBoundingClientRect()
    inner.style.marginTop = `${-(drawn.top - box.top)}px`
    inner.style.marginBottom = `${-(box.bottom - drawn.bottom)}px`
    const size = frame.getBoundingClientRect()
    // Put in place and shown in a copy for the hidden window only: the frame here never comes into the window.
    const copy = frame.cloneNode(true) as HTMLElement
    copy.style.position = 'absolute'
    copy.style.left = '0'
    copy.style.visibility = 'visible'
    return await drawOffscreen(copy.outerHTML, Math.ceil(size.width), Math.ceil(size.height))
  } finally {
    frame.remove()
  }
}

/** The whole note: its blocks, without what the editor lays among them (the Properties block) or the empty line it keeps at the end. */
function wholeBlocks(page: HTMLElement): HTMLElement[] {
  const picked = ([...page.children] as HTMLElement[]).filter((one) => !one.classList.contains('ProseMirror-widget'))
  // Nor the empty lines at either end: an empty first line showed its "Write, or type / for commands…" in the picture.
  const empty = (one: HTMLElement): boolean => !one.textContent!.trim() && !one.querySelector('img, video, iframe, canvas, svg, hr')
  while (picked.length && empty(picked.at(-1)!)) picked.pop()
  while (picked.length && empty(picked[0])) picked.shift()
  return picked
}

/** Copy the picture, or save it to a file, and say so. */
export async function sharePicture(page: HTMLElement | null, blocks: HTMLElement[] | null, { save, name = 'Note' }: { save?: boolean; name?: string } = {}): Promise<void> {
  if (!page) return refuse('Open the note to make a picture of it')
  const picked = blocks ?? wholeBlocks(page)
  if (!picked.length) return refuse('Nothing to make a picture of')
  try {
    const png = await drawBlocks(page, picked)
    if (save) {
      if (await window.api.savePicture(pictureName(name.slice(0, 80) || 'Note', dayjs().format('D MMM YYYY')), png)) (step(2), toast('Saved as a picture'))
      return
    }
    if (!(await window.api.copyPicture(png))) return refuse('Could not put the picture on the clipboard', 'error')
    step(2)
    toast(blocks ? (blocks.length === 1 ? 'Copied the block as a picture' : `Copied ${num(blocks.length)} blocks as a picture`) : 'Copied the note as a picture')
  } catch (error) {
    refuse(`Could not make the picture: ${(error as Error).message}`, 'error')
  }
}

/**
 * The whole note as a PNG, as "Share as picture…" shows it under “Whole note” (share-card.tsx): the one picture of a
 * note, copied or saved from that sheet (owner, 27 Nov: three picture lines in Export for one act).
 */
export async function wholeNote(page: HTMLElement): Promise<Uint8Array | null> {
  const picked = wholeBlocks(page)
  return picked.length ? drawBlocks(page, picked) : null
}
