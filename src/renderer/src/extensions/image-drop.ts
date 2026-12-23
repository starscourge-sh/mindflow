import { Extension, type Editor } from "@tiptap/core"
import { host, said } from "@/lib/host"
import { Fragment, Slice } from "@tiptap/pm/model"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { dropPoint } from "@tiptap/pm/transform"
import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import type { EditorView } from "@tiptap/pm/view"
import { sayNoPictures, takesPictures } from "@/extensions/only-blocks"
import { webWhy } from "@/lib/pictures"

interface ImageDropOptions {
  /** Told about anything that could not be added, so nothing fails in silence. */
  onError: (problems: string[]) => void
}

/** A picture on its way in, and the spot being kept for it. */
interface Pending {
  id: number
  from: number
  to: number
}

/** Where the images go: a point to insert at, or a range to stand in for. */
type Target = Pick<Pending, "from" | "to">

const key = new PluginKey<Pending[]>("imageDrop")
let nextId = 0

const reason = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause)

/** A picture copied in Finder, known by its name's ending. */
const PICTURE_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" }

/** Whether a file is a picture: by its type, or, copied in Finder, by its name's ending. */
const isPicture = (file: File): boolean => file.type.startsWith("image/") || !!PICTURE_TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""]

/** The images on a drop or a paste, and whatever else came with them. */
function sort(data: DataTransfer | null): { images: File[]; rest: File[] } {
  const files = [...(data?.files ?? [])]
  const images = files.filter((file) => file.type.startsWith("image/"))
  return { images, rest: files.filter((file) => !images.includes(file)) }
}

/** An image dragged or copied from a web page arrives as a link, not a file. */
function linked(data: DataTransfer | null): string {
  const html = data?.getData("text/html") ?? ""
  const src =
    /<img\b[^>]*?\ssrc="([^"]*)"/i.exec(html)?.[1] ||
    data?.getData("text/uri-list") ||
    ""
  return /^https?:\/\//i.test(src) ? src : ""
}

/**
 * The picture a paste or a drop brings as a link and not a file, ready to keep: a picture copied from a note is the
 * book's own stored picture (`haligtree://assets/…`) and is used as it is; one from a web page is fetched and stored.
 * Null where none came. Used by boxes that are not notes (a goal's log), which ProseMirror's own paste never reaches.
 */
export async function linkedPicture(data: DataTransfer | null): Promise<string | null> {
  const src = /<img\b[^>]*?\ssrc="([^"]*)"/i.exec(data?.getData("text/html") ?? "")?.[1] ?? ""
  if (/^(haligtree|mindflow):\/\//i.test(src)) return src
  const href = linked(data)
  return href ? saveLinkedImage(href) : null
}

/**
 * Said when a file on a drop or a paste is only a pointer that cannot be
 * followed: Apple Notes, Photos and Mail hand over a picture as a reference
 * into their own private folder, and reading it fails with the browser's long
 * "permission problems" message, which is no use to anyone.
 */
export class Unreadable extends Error {
  constructor(file: File) {
    super(`${file.name || "That file"} could not be read. Drag it in from Finder instead`)
  }
}

/** What a paste says when its picture could not be brought in by any route. */
export const PICTURE_LOST = "The picture could not be copied from the other app. Drag it in instead."

/** A file's bytes, or Unreadable: never the browser's own read error. */
export async function readBytes(file: File): Promise<Uint8Array> {
  try {
    return new Uint8Array(await file.arrayBuffer())
  } catch {
    throw new Unreadable(file)
  }
}

/** The picture on the system clipboard itself, stored, or null when there is none. */
export async function saveClipboardImage(): Promise<string | null> {
  try {
    const found = await host().clipboardImage?.()
    return found ? ((await host().saveImage?.(found.mime, found.bytes)) ?? null) : null
  } catch {
    return null
  }
}

/** Whether a pasted slice already holds a picture that will show: one with a link that loads. */
function sliceHasPicture(slice: Slice): boolean {
  let found = false
  slice.content.descendants((node) => {
    if (node.type.name === "image" && /^(https?|haligtree|data):/i.test(String(node.attrs.src ?? ""))) found = true
    return !found
  })
  return found
}

/** Store one file of any kind and get back the node that shows it. */
export async function saveAttachment(file: File): Promise<{
  src: string
  name: string
  size: number
}> {
  if (!file.size) throw new Error(`${file.name || "That file"} is empty`)

  const bytes = await readBytes(file)
  const src = await host().saveFile?.(file.name, bytes)
  if (!src) throw new Error(`Cannot store ${file.name || "that file"}`)
  return { src, name: file.name, size: file.size }
}

/** Store one image and get back the URL that reads it again. */
export async function saveImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error(`${file.name || "That file"} is not an image`)
  }
  if (!file.size) throw new Error(`${file.name || "That file"} is empty`)

  const bytes = await readBytes(file)
  const src = await host().saveImage?.(file.type, bytes)
  if (!src) throw new Error(`Cannot store ${file.type || "that file"}`)
  return src
}

/** Copy a linked image into the store so the note stops needing its host. */
export async function saveLinkedImage(href: string): Promise<string> {
  const found = await host().fetchImage?.(href)
  if (!found || "why" in found) throw new Error(webWhy(href, found?.why ?? null))

  const src = await host().saveImage?.(found.mime, found.bytes)
  if (!src) throw new Error(`Cannot store ${found.mime}`)
  return src
}

/** Whether a picture can be painted, cut out or copied: it is kept in the book, or stands at a web address and is kept first (`keptPicture`). */
export const canKeep = (src: string | null | undefined): boolean => /^(haligtree:\/\/assets\/|https?:\/\/)/i.test(src ?? "")

/**
 * A picture's address in the book: its own when it is kept there, else fetched by main and kept, as a pasted one is. The
 * window may show a picture from the web, but its page's rules let it read no byte of one (home.html), so whatever needs
 * the picture itself asks here first. Fails with why it could not be had.
 */
export const keptPicture = (src: string): Promise<string> => (/^https?:\/\//i.test(src) ? saveLinkedImage(src) : Promise.resolve(src))

/** The same for a picture in a note: every place the note shows it wears the kept copy from then on, no step of its own to undo. */
export async function keepPicture(editor: Editor, src: string): Promise<string> {
  const kept = await keptPicture(src)
  if (kept === src || editor.isDestroyed || !editor.isEditable) return kept
  const { tr } = editor.state
  editor.state.doc.descendants((node, pos) => void (node.type.name === "image" && node.attrs.src === src && tr.setNodeAttribute(pos, "src", kept)))
  if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false))
  return kept
}

/**
 * Keep the spot, then fill it once the bytes are stored.
 *
 * The position is held in plugin state rather than in a variable, so edits made
 * while the write is in flight carry it along. A position that is simply
 * remembered would be stale by the time it is used, and clamping a stale one
 * puts the picture at the end of the document, which is never what was meant.
 */
function hold(
  view: EditorView,
  sources: Array<Promise<ProseMirrorNode | null>>,
  target: Target,
  onError: ImageDropOptions["onError"]
): void {
  const id = nextId++
  // Not its own undo step: undo should take back the image, not a piece of
  // bookkeeping that was never visible.
  view.dispatch(
    view.state.tr
      .setMeta(key, { add: { id, ...target } })
      .setMeta("addToHistory", false)
  )
  void fill(view, sources, id, onError)
}

async function fill(
  view: EditorView,
  sources: Array<Promise<ProseMirrorNode | null>>,
  id: number,
  onError: ImageDropOptions["onError"]
): Promise<void> {
  const settled = await Promise.allSettled(sources)
  if (view.isDestroyed) return

  const problems = settled.flatMap((one) =>
    one.status === "rejected" ? [reason(one.reason)] : []
  )
  const nodes = settled.flatMap((one) =>
    one.status === "fulfilled" && one.value ? [one.value] : []
  )

  const spot = key.getState(view.state)?.find((one) => one.id === id)
  let tr = view.state.tr

  // No spot means what surrounded it was deleted while the write ran. Letting
  // the image go is right; putting it somewhere else is not.
  if (spot && nodes.length) {
    if (spot.to > spot.from) tr.deleteRange(spot.from, spot.to)

    // Snap to somewhere a block is actually allowed. The raw position can be
    // the middle of a paragraph or a code block, and inserting there cuts it
    // in half.
    const slice = new Slice(Fragment.from(nodes), 0, 0)
    const at = dropPoint(tr.doc, tr.mapping.map(spot.from), slice)

    if (at == null) {
      problems.push("There is nowhere to put an image here")
      tr = view.state.tr // Nothing was inserted, so nothing is deleted either.
    } else {
      tr.insert(at, nodes).scrollIntoView()
    }
  }

  view.dispatch(tr.setMeta(key, { drop: id }))
  if (problems.length) onError(problems)
}

/**
 * Drop or paste an image and keep it.
 *
 * A file dragged from Finder and an image put on the clipboard by "Copy Image"
 * both arrive as a `File`; the pasted one simply has no useful name, which is
 * why the store addresses images by the hash of their bytes instead. An image
 * dragged off a web page arrives as a link, and is fetched and stored too, so
 * the note holds a copy rather than a dependency on someone else's server.
 *
 * The bytes go to the main process, which writes them and returns a
 * `haligtree://` URL. That is what the document stores, so it survives the app
 * moving and never carries a filesystem path.
 */
export const ImageDrop = Extension.create<ImageDropOptions>({
  name: "imageDrop",

  addOptions() {
    return {
      // Said where you are looking, not only to the developer console: the picture did not just vanish.
      onError: (problems) => {
        console.error(problems.join("\n"))
        const first = problems[0] ?? "it could not be saved"
        // Already a whole sentence, and the words around it went in anyway.
        if (first === PICTURE_LOST) return said(PICTURE_LOST, false)
        said(`Not added: ${first[0].toLowerCase()}${first.slice(1)}${problems.length > 1 ? `, and ${problems.length - 1} more` : ""}`, false)
      },
    }
  },

  addProseMirrorPlugins() {
    // Captured, not read through `this`: plugin props are called detached.
    const { onError } = this.options
    const { editor } = this

    return [
      new Plugin({
        key,

        state: {
          init: (): Pending[] => [],
          apply(tr, spots) {
            const change = tr.getMeta(key)
            // Bias 1: an edit exactly at the spot pushes it along rather than
            // swallowing it.
            const moved = spots.map((spot) => ({
              ...spot,
              from: tr.mapping.map(spot.from, 1),
              to: tr.mapping.map(spot.to, 1),
            }))

            if (change?.add) return [...moved, change.add]
            if (change?.drop != null)
              return moved.filter((spot) => spot.id !== change.drop)
            return moved
          },
        },

        props: {
          handleDrop(view, event) {
            // A block of this note being moved or copied (a picture dragged
            // out and back in included): ProseMirror's own drop, not a new file.
            if (view.dragging) return false
            // An Anki deck is cards to import, wherever it is dropped.
            const decks = [...(event.dataTransfer?.files ?? [])].filter((file) => /\.(apkg|colpkg)$/i.test(file.name))
            if (decks.length) {
              event.preventDefault()
              void window.api.importDecks(decks)
              return true
            }
            // A .csv or .tsv is a card list, read in where it lands (extensions/line-cards.ts).
            if ([...(event.dataTransfer?.files ?? [])].some((file) => /\.(csv|tsv)$/i.test(file.name))) return false
            let { images, rest } = sort(event.dataTransfer)
            let href = images.length ? "" : linked(event.dataTransfer)
            // A box that takes no pictures (a journal's page): its pictures turned away before a byte is stored, said
            // once, and only the files that are not pictures come in. Nothing at all when that was all there was.
            if (!takesPictures(editor) && (images.length || href || rest.some(isPicture))) {
              sayNoPictures(editor)
              images = []
              href = ""
              rest = rest.filter((file) => !isPicture(file))
              if (!rest.length) {
                event.preventDefault()
                return true
              }
            }
            if (!images.length && !href && !rest.length) return false

            // Where it was dropped, not the end of the document.
            const found = view.posAtCoords({
              left: event.clientX,
              top: event.clientY,
            })
            const at = found?.pos ?? view.state.selection.from

            // Dropping onto an empty image block fills it in. Landing beside it
            // would leave the empty one behind to be tidied up by hand.
            const inside = found?.inside ?? -1
            const empty = inside < 0 ? null : view.state.doc.nodeAt(inside)
            const target =
              empty?.type.name === "imagePlaceholder"
                ? { from: inside, to: inside + empty.nodeSize }
                : { from: at, to: at }

            const { schema } = view.state
            const picture = (src: string): ProseMirrorNode =>
              schema.nodes.image.create({ src })

            event.preventDefault()
            hold(
              view,
              [
                // Anything that is not a picture becomes a card rather than a
                // complaint: the store does not care what the bytes are.
                ...rest.map((file) =>
                  saveAttachment(file).then((attrs) =>
                    schema.nodes.attachment.create(attrs)
                  )
                ),
                ...(href
                  ? [saveLinkedImage(href).then(picture)]
                  : images.map((file) => saveImage(file).then(picture))),
              ],
              target,
              onError
            )
            return true
          },

          handlePaste(view, event, slice) {
            // A box that takes no pictures (a journal's page): a picture on the clipboard, or a picture file copied in
            // Finder, is turned away and said once; the words that came with it go in (their pictures were taken out
            // of them already, extensions/only-blocks.ts), and any file that is not a picture comes in as its card.
            const all = [...(event.clipboardData?.files ?? [])]
            if (!takesPictures(editor) && all.some(isPicture)) {
              event.preventDefault()
              sayNoPictures(editor)
              const lies = host().pathOf
              const onDisk = lies ? all.filter((file) => lies(file)) : []
              // Copied in Finder, the words beside the files are only their names: not pasted.
              if (!onDisk.length && slice.content.size) view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView())
              const others = (onDisk.length ? onDisk : all).filter((file) => !isPicture(file))
              const { schema } = view.state
              const { from, to } = view.state.selection
              if (others.length) hold(view, others.map((file) => saveAttachment(file).then((attrs) => schema.nodes.attachment.create(attrs))), { from, to }, onError)
              return true
            }
            const { images, rest } = sort(event.clipboardData)
            // Files copied in Finder come in as dropping them does: a PDF its
            // block, a picture a picture, anything else a card. Not the icon
            // or the file's name, which the clipboard holds as well: only what
            // lies on disk, and the paste itself says which files do (each
            // with its place there). Their names were asked of main before,
            // with a call that waits on it, on every paste of anything.
            const lies = host().pathOf
            const copied = lies ? [...(event.clipboardData?.files ?? [])].filter((file) => lies(file)) : []
            if (rest.length || copied.length) {
              event.preventDefault()
              const { schema } = view.state
              const { from, to } = view.state.selection
              const picture = (file: File): Promise<ProseMirrorNode> => saveImage(file).then((src) => schema.nodes.image.create({ src }))
              const card = (file: File): Promise<ProseMirrorNode> => saveAttachment(file).then((attrs) => schema.nodes.attachment.create(attrs))
              // A file on disk is a picture by its name's ending; one that is only on the clipboard, by its type.
              const onDisk = (file: File): Promise<ProseMirrorNode> => (PICTURE_TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""] ? picture(file) : card(file))
              const save = (file: File): Promise<ProseMirrorNode> => (file.type.startsWith("image/") ? picture(file) : card(file))
              hold(view, copied.length ? copied.map(onDisk) : [...images, ...rest].map(save), { from, to }, onError)
              return true
            }
            if (!images.length) return false
            event.preventDefault()

            // A clipboard can carry text and a picture at once. ProseMirror has
            // already parsed the text half by now, so taking the event without
            // applying it would throw that half away. A slice that is only the
            // image adds nothing the file does not.
            const rich =
              slice.content.size > 0 &&
              !(
                slice.content.childCount === 1 &&
                slice.content.firstChild?.type.name === "image"
              )
            if (rich) view.dispatch(view.state.tr.replaceSelection(slice))

            // Read after that dispatch, and collapsed if it happened: the text
            // has already taken the selection's place.
            const { from, to } = view.state.selection
            const { schema } = view.state

            // A picture whose file cannot be read (Apple Notes puts a pointer
            // into its own folder on the clipboard) is looked for elsewhere:
            // in the words already pasted, then the clipboard's own picture,
            // then a link to it in the HTML. Once, however many files failed,
            // so one picture never comes in twice.
            let tried = false
            const carried = rich && sliceHasPicture(slice)
            // Read now: the clipboard is shut once this handler returns.
            const href = linked(event.clipboardData)
            const instead = async (cause: unknown): Promise<ProseMirrorNode | null> => {
              if (!(cause instanceof Unreadable)) throw cause
              if (tried || carried) return null
              tried = true
              const src = (await saveClipboardImage()) ?? (href ? await saveLinkedImage(href).catch(() => null) : null)
              if (!src) throw new Error(PICTURE_LOST)
              return schema.nodes.image.create({ src })
            }
            hold(
              view,
              images.map((file) =>
                saveImage(file).then((src) => schema.nodes.image.create({ src }), instead)
              ),
              { from, to: rich ? from : to },
              onError
            )
            return true
          },
        },
      }),
    ]
  },
})
