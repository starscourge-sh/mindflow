import { Node, mergeAttributes } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"
import { AttachmentView } from "@/components/attachment/attachment-view"
import { captioned } from "@/extensions/caption"
import { redrawOnRange } from "@/extensions/selected-nodes"

interface AttachmentAttributes {
  /** A `haligtree://` URL into the asset store. */
  src: string
  /** The name it was dropped under. The store addresses by hash, not by name. */
  name: string
  /** Bytes, kept as a number so the card can format it however it likes. */
  size: number
  /** A recording to turn into words once it shows (lib/transcribe.ts). */
  transcribe?: boolean
  /** A recording's or a video's length in seconds, when known before it plays. */
  duration?: number | null
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    attachment: {
      setAttachment: (attributes: AttachmentAttributes) => ReturnType
    }
  }
}

/**
 * A file the note carries: a card with its name and size, which opens on click.
 *
 * The bytes live in the same store as images, addressed by their hash, so the
 * same document dropped twice costs one copy. That store has no room for the
 * filename, which is why the name and size ride on the node instead.
 */
export const Attachment = Node.create({
  name: "attachment",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      // `rendered: false` on all three: the tag below writes them itself, and
      // without this the default renderer emits each one a second time under
      // its bare name, so a copied card carried `name=` beside `data-name=`.
      src: {
        default: "",
        rendered: false,
        parseHTML: (element) => element.getAttribute("href") ?? "",
      },
      // Read back as a string on purpose: the default parser runs values
      // through `fromString`, so a file called `2024.pdf` would come back a
      // number and ProseMirror throws on a numeric text child.
      name: {
        default: "",
        rendered: false,
        parseHTML: (element) => element.getAttribute("data-name") ?? "",
      },
      size: {
        default: 0,
        rendered: false,
        parseHTML: (element) => Number(element.getAttribute("data-size")) || 0,
      },
      // Seconds, for a recording or a video. A recorder writes no length into
      // its file, so the player would only learn it by playing to the end.
      duration: {
        default: null,
        rendered: false,
        parseHTML: (element) => Number(element.getAttribute("data-duration")) || null,
      },
      align: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-align"),
        renderHTML: ({ align }) => (align ? { "data-align": align } : {}),
      },
      // A video's picture's shape (its width over its height), kept once its
      // player has read it, so its room is that shape from the first frame
      // after, an upright film's too.
      shape: {
        default: null,
        parseHTML: (element) => Number(element.getAttribute("data-shape")) || null,
        renderHTML: ({ shape }) => (shape ? { "data-shape": String(shape) } : {}),
      },
      // A video's width, as a picture's: "60%", or none for the whole column.
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-width"),
        renderHTML: ({ width }) => (width ? { "data-width": width } : {}),
      },
      // A recording just kept, to be turned into words as soon as its block is
      // on the page (Settings' "Transcribe voice notes as you record them"),
      // in whatever window opens it. Cleared as it starts.
      transcribe: {
        default: false,
        rendered: false,
        parseHTML: () => false,
      },
      // A recording's words, as the paragraphs written under it and when each starts (lib/transcribe.ts): what marks
      // those paragraphs as its transcript, and the times “Show with times” shows beside them.
      transcript: {
        default: null,
        parseHTML: (element) => {
          try {
            return JSON.parse(element.getAttribute("data-transcript") ?? "null")
          } catch {
            return null
          }
        },
        renderHTML: ({ transcript }) => (Array.isArray(transcript) && transcript.length ? { "data-transcript": JSON.stringify(transcript) } : {}),
      },
      // “Show with times” in the note's menu: its paragraphs each led by the time they start, which plays it from there.
      times: {
        default: false,
        parseHTML: (element) => element.hasAttribute("data-times"),
        renderHTML: ({ times }) => (times ? { "data-times": "" } : {}),
      },
      // A spoken entry's recording kept after its words (spoken-entry.tsx): one quiet line, "Recording · 2:14",
      // never a player in the page.
      quiet: {
        default: false,
        parseHTML: (element) => element.hasAttribute("data-quiet"),
        renderHTML: ({ quiet }) => (quiet ? { "data-quiet": "" } : {}),
      },
    }
  },

  parseHTML() {
    // Link's `a[href]` rule would otherwise win and the card would paste back
    // as an ordinary link: marks are tried before nodes at equal priority.
    return [{ tag: "a[data-attachment]", priority: 100 }]
  },

  renderHTML({ HTMLAttributes, node }) {
    // Not the UI. This is what lands on the clipboard and in exported HTML;
    // the node view below is what you actually see.
    return [
      "a",
      mergeAttributes(HTMLAttributes, {
        "data-attachment": "",
        "data-name": node.attrs.name,
        "data-size": String(node.attrs.size),
        ...(node.attrs.duration ? { "data-duration": String(node.attrs.duration) } : {}),
        href: node.attrs.src,
      }),
      node.attrs.name,
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(AttachmentView, { update: redrawOnRange })
  },

  /** A link to the stored file, under the name it arrived with. */
  renderMarkdown(node): string {
    const { name, src, size, duration } = (node.attrs ?? {}) as Partial<AttachmentAttributes>
    // The size rides as the link's title, where the reader looks for it, and a
    // recording's length after it: "913800 56.2".
    const title = [size || (duration ? 0 : ""), duration || ""].filter((part) => part !== "").join(" ")
    return captioned(`[${name || "Attachment"}](${src}${title ? ` "${title}"` : ""})`, node)
  },

  addCommands() {
    return {
      setAttachment:
        (attributes) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: attributes }),
    }
  },
})
