import { useState } from "react"
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react"
import { ImagePlusIcon } from "@/components/tiptap-icons/image-plus-icon"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/tiptap-ui-primitive/popover"
import { saveImage, saveLinkedImage } from "@/extensions/image-drop"
import { pickFiles } from "@/lib/pick-files"
import { Orb } from "@/components/haligtree/orb"
import { TabChips } from "@/components/haligtree/tab-chips"
import { goneSaid } from "../../../../main/embeds"

type Tab = "add" | "link"
const IMAGE_TABS = [{ value: "add", label: "Add" }, { value: "link", label: "Link" }] as const

/**
 * The empty image block: a row that opens a small panel.
 *
 * Two ways in, one ending. A file and a link are both copied into the app's own
 * store, and the block keeps a `haligtree://` URL, so the picture survives the
 * original being moved, deleted, or taken off the web.
 */
export function ImagePlaceholderView({ editor, node, getPos }: NodeViewProps) {
  const [open, setOpen] = useState<boolean>(node.attrs.open)
  const [tab, setTab] = useState<Tab>("add")
  const [href, setHref] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  /** Become the image. The placeholder is gone either way. */
  const fill = (src: string): void => {
    const pos = getPos()
    if (pos == null) return
    editor
      .chain()
      .focus()
      .insertContentAt(
        { from: pos, to: pos + node.nodeSize },
        { type: "image", attrs: { src, width: node.attrs.width ?? null } }
      )
      .run()
  }

  /** One way in for both tabs, so a link and a file end up equally kept. */
  const add = async (source: Promise<string> | undefined): Promise<void> => {
    if (!source) return
    setError("")
    setBusy(true)
    try {
      fill(await source)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add that")
      setBusy(false)
    }
  }

  const pick = (files: FileList | File[] | null): Promise<void> => {
    const file = [...(files ?? [])][0]
    return add(file && saveImage(file))
  }

  // A picture from Obsidian still being looked for: the orb, and nothing to click yet.
  const { embed, missing, tooBig } = node.attrs as { embed: string | null; missing: string | null; tooBig: number | null }
  if (embed && !missing)
    return (
      <NodeViewWrapper className="tiptap-image-placeholder" data-embed-waiting="">
        <div className="tiptap-image-placeholder-row" contentEditable={false}>
          <Orb state="connecting" label="Bringing the picture in…" />
        </div>
      </NodeViewWrapper>
    )

  return (
    <NodeViewWrapper className="tiptap-image-placeholder">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" className="tiptap-image-placeholder-row" title={missing ? "Choose the picture" : undefined}>
            <ImagePlusIcon />
            <span>{missing ? goneSaid(missing, tooBig) : "Add an image"}</span>
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          className="tiptap-image-panel outline-none"
          // Opens on the panel itself, not with a tab already ringed.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            ;(event.currentTarget as HTMLElement | null)?.focus?.()
          }}
          // Typing words straight after picking "Image" means writing after
          // all: the empty picture goes and the words go into the note where
          // it stood, as if the menu had not been used. Only on the "Add" tab;
          // the "Link" tab's field takes its own typing.
          onKeyDown={(event) => {
            if (tab !== "add" || busy || event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return
            const pos = getPos()
            if (pos == null) return
            event.preventDefault()
            setOpen(false)
            editor
              .chain()
              .focus()
              .insertContentAt({ from: pos, to: pos + node.nodeSize }, { type: "paragraph", content: [{ type: "text", text: event.key }] })
              .setTextSelection(pos + 2)
              .run()
          }}
          // A picture or its link pasted onto the panel is added, as dropped.
          onPaste={(event) => {
            const files = event.clipboardData.files
            const text = event.clipboardData.getData("text/plain").trim()
            if (files.length) {
              event.preventDefault()
              void pick(files)
            } else if (tab === "add" && /^https?:\/\/\S+$/.test(text)) {
              event.preventDefault()
              void add(saveLinkedImage(text))
            }
          }}
        >
          {/* The app's one switch (tab-chips.tsx), as every page and panel has it: underlined tabs here were a look of their own (13 Dec frames). */}
          <TabChips name="image-panel" tabs={IMAGE_TABS} value={tab} onChange={setTab} />

          {tab === "add" ? (
            <button
              type="button"
              className="tiptap-image-dropzone"
              onClick={() => void pickFiles({ title: "Choose a picture", accept: "image/*" }).then(pick)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                void pick(event.dataTransfer.files)
              }}
            >
              <span className="tiptap-image-dropzone-title">
                <ImagePlusIcon />
                {busy ? "Adding…" : "Upload image"}
              </span>
              <span className="tiptap-image-dropzone-hint">
                Or drag and drop here
              </span>
            </button>
          ) : (
            <form
              className="tiptap-image-link"
              onSubmit={(event) => {
                event.preventDefault()
                if (href.trim()) void add(saveLinkedImage(href.trim()))
              }}
            >
              <input
                type="url"
                value={href}
                placeholder="Paste an image link"
                onChange={(event) => setHref(event.target.value)}
              />
              <button type="submit" disabled={busy || !href.trim()}>
                {busy ? "Adding…" : "Embed image"}
              </button>
            </form>
          )}

          {error ? <p className="tiptap-image-error">{error}</p> : null}
        </PopoverContent>
      </Popover>
    </NodeViewWrapper>
  )
}
