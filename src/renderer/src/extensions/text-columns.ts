import { Node, mergeAttributes } from "@tiptap/core"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    textColumns: {
      /** The lines picked (or the one the caret is on) flow in this many columns; again with the same count, back to one. */
      setTextColumns: (count: 2 | 3) => ReturnType
    }
  }
}

/**
 * Text in columns, as a newsletter is set (owner 29 Nov, three justified columns under one title): a section of a note
 * whose words flow down one column and on into the next. One flow, not the side-by-side Columns block (columns.ts),
 * where each column is a box of its own: here a paragraph runs on from one column into the next as print does. Drawn
 * with CSS columns (haligtree-editor.scss); a narrow page reads it as one column again. Headings and labels inside stay
 * with what follows them.
 */
export const TextColumns = Node.create({
  name: "textColumns",
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      count: {
        default: 2,
        parseHTML: (element) => (element.getAttribute("data-count") === "3" ? 3 : 2),
        renderHTML: ({ count }) => ({ "data-count": String(count) }),
      },
    }
  },

  parseHTML() {
    return [{ tag: "div[data-text-columns]" }]
  },

  // In Markdown the section reads as the lines it holds, one after another.
  renderMarkdown(node, { renderChildren }) {
    return renderChildren(node, "\n\n")
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-text-columns": "", class: "mf-text-columns" }, HTMLAttributes), 0]
  },

  addCommands() {
    return {
      setTextColumns:
        (count) =>
        ({ editor, commands }) => {
          if (editor.isActive(this.name)) {
            if (editor.isActive(this.name, { count })) return commands.lift(this.name)
            return commands.updateAttributes(this.name, { count })
          }
          return commands.wrapIn(this.name, { count })
        },
    }
  },
})
