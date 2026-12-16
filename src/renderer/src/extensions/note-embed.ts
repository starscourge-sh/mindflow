import { Node, mergeAttributes } from "@tiptap/core"
import { ReactNodeViewRenderer } from "@tiptap/react"
import { Plugin } from "@tiptap/pm/state"

import { NoteEmbedView } from "@/components/note-link/note-embed-view"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    noteEmbed: {
      /** Another note shown here whole, live and editable where it lives. */
      insertNoteEmbed: (attrs: { id: string; label?: string }) => ReturnType
    }
  }
}

/**
 * One note shown inside another without a copy (transclusion): the block
 * holds only the note's id, and draws that note's own words, editable in
 * place and saved to it, so every place it is shown is the same note. Made
 * with "Sync a note here" in the / menu; an Obsidian `![[Name]]` pasted or imported
 * becomes one, never a file: `![[cat.png]]` stays a picture. With a `block`,
 * one line of it, synced ("Copy as synced" on the line's block menu).
 */
export const NoteEmbed = Node.create({
  name: "noteEmbed",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      id: { default: "", rendered: false, parseHTML: (el) => el.getAttribute("data-note-embed") ?? "" },
      // The name it had when it was shown here: what the block says while the note is out of reach.
      label: { default: "", rendered: false, parseHTML: (el) => el.getAttribute("data-label") ?? "" },
      // One line of it only, by its lasting name (block-ids.ts): a block reference.
      block: { default: "", rendered: false, parseHTML: (el) => el.getAttribute("data-block") ?? "" },
    }
  },

  parseHTML() {
    return [{ tag: "div[data-note-embed]" }]
  },

  renderHTML({ HTMLAttributes, node }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-note-embed": node.attrs.id, "data-label": node.attrs.label || null, "data-block": node.attrs.block || null, class: "note-embed" }), `![[${node.attrs.label || node.attrs.id}${node.attrs.block ? `#^${node.attrs.block}` : ""}]]`]
  },

  renderMarkdown(node): string {
    const { label, id, block } = (node.attrs ?? {}) as Record<string, string | undefined>
    return `![[${label || id || ""}${block ? `#^${block}` : ""}]]\n\n`
  },

  /**
   * Obsidian's `![[Name]]` alone on its line, pasted or read from Markdown: the note shown here, found by its name as
   * the block opens (note-embed-view.tsx). A name with a file's ending (`![[cat.png]]`, `![[paper.pdf]]`) is a file
   * and is left to the pictures' own reading (obsidian-embeds.ts); so is an address.
   */
  markdownTokenizer: {
    name: "noteEmbed",
    level: "block",
    start: (src: string) => src.search(/^!\[\[/m),
    tokenize: (src: string) => {
      const match = /^!\[\[([^\]|#^]+)(?:#\^([\w-]+))?(?:\|[^\]]*)?\]\][ \t]*(?:\n|$)/.exec(src)
      if (!match || /\.[a-z0-9]{2,5}$/i.test(match[1].trim()) || /^https?:/i.test(match[1])) return undefined
      return { type: "noteEmbed", raw: match[0], label: match[1].trim(), block: match[2] ?? "" }
    },
  },
  parseMarkdown: (token) => ({ type: "noteEmbed", attrs: { id: "", label: String(token.label ?? ""), block: String(token.block ?? "") } }),

  addCommands() {
    return {
      insertNoteEmbed:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    }
  },

  // A line copied with "Copy as synced" (`![[@id#^line|Name]]`),
  // pasted on its own: the line shown here, live, not the text.
  addProseMirrorPlugins() {
    const type = this.type
    return [
      new Plugin({
        props: {
          handlePaste: (view, event) => {
            const text = event.clipboardData?.getData("text/plain")?.trim() ?? ""
            const found = /^!\[\[@([^#|\]]+)#\^([A-Za-z0-9-]+)(?:\|([^\]]*))?\]\]$/.exec(text)
            if (!found) return false
            const node = type.create({ id: found[1], block: found[2], label: found[3] ?? "" })
            const { $from } = view.state.selection
            // On an empty line, in its place; else after the line the caret is in.
            const tr = $from.parent.type.name === "paragraph" && !$from.parent.content.size && $from.depth > 0
              ? view.state.tr.replaceWith($from.before(), $from.after(), node)
              : view.state.tr.insert($from.depth > 0 ? $from.after(1) : $from.pos, node)
            view.dispatch(tr.scrollIntoView())
            return true
          },
        },
      }),
    ]
  },

  addNodeView() {
    return ReactNodeViewRenderer(NoteEmbedView, {
      // The note inside owns its keys and clicks: typing there is typing in that note.
      stopEvent: ({ event }) => (event.target as HTMLElement | null)?.closest(".note-embed-body") != null,
    })
  },
})
