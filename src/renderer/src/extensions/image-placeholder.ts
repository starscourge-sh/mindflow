import { Node, mergeAttributes } from "@tiptap/core"
import { imagePlaceholderNodeView } from "@/components/image/image-placeholder-node-view"

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    imagePlaceholder: {
      /** Insert an empty image block, with its panel already open. */
      insertImagePlaceholder: () => ReturnType
    }
  }
}

/**
 * An image block with no image in it yet.
 *
 * It holds a spot in the document while you go and find the picture, which is
 * what makes "insert an image" one gesture instead of two: the block is already
 * where you wanted it, so nothing has to be moved afterwards.
 *
 * It carries no attributes worth saving. Filling it in replaces it with a real
 * `image` node, so a stored document only ever holds images that exist.
 */
export const ImagePlaceholder = Node.create({
  name: "imagePlaceholder",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    // Not rendered: reopening a document should not pop every unfilled panel
    // open at once. Only the block you just inserted starts open.
    return {
      open: { default: false, rendered: false },
      // A picture a note from Obsidian points at: `embed` while it is being
      // looked for, and `missing` (its file name) once it was not found.
      embed: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-embed"),
        renderHTML: ({ embed }) => (embed ? { "data-embed": embed } : {}),
      },
      missing: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-missing"),
        renderHTML: ({ missing }) => (missing ? { "data-missing": missing } : {}),
      },
      // Found, but too big to keep in a note: its size, so the row says that and not “not found”.
      tooBig: {
        default: null,
        parseHTML: (element) => Number(element.getAttribute("data-too-big")) || null,
        renderHTML: ({ tooBig }) => (tooBig ? { "data-too-big": tooBig } : {}),
      },
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-width"),
        renderHTML: ({ width }) => (width ? { "data-width": width } : {}),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="image-placeholder"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-type": "image-placeholder" }),
    ]
  },

  // One not found keeps pointing at its file, the way Obsidian wrote it; an empty one writes nothing.
  renderMarkdown: (node) => (node.attrs?.embed ? `![[${node.attrs.embed}]]` : ""),

  // Plain elements until pointed at (image-placeholder-node-view.ts): a note can hold hundreds.
  addNodeView() {
    return imagePlaceholderNodeView
  },

  addCommands() {
    return {
      insertImagePlaceholder:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { open: true } }),
    }
  },
})
