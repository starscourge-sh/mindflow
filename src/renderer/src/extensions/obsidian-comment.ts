import { Mark, markInputRule, markPasteRule, mergeAttributes } from "@tiptap/core"

/**
 * Obsidian's `%%a comment%%`: words kept in the note for yourself, which Obsidian hides when the note is read. Here
 * they stay in the line, set apart in faint ink, so they are never mistaken for the note's own words and never lost.
 * Written back to Markdown as `%%…%%`, so a note goes back to a vault as it came. Typed, the closing `%%` makes one.
 */
export const ObsidianComment = Mark.create({
  name: "obsidianComment",
  // Typing on at its end stays outside it, as after a closing `%%`.
  inclusive: false,
  excludes: "",

  parseHTML() {
    return [{ tag: "span[data-obsidian-comment]" }]
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-obsidian-comment": "", class: "mf-obsidian-comment", title: "A comment, kept for you" }), 0]
  },

  renderMarkdown: (node, h) => `%%${h.renderChildren(node)}%%`,

  parseMarkdown: (token, h) => h.applyMark("obsidianComment", h.parseInline(token.tokens || [])),

  markdownTokenizer: {
    name: "obsidianComment",
    level: "inline",
    start: (src: string) => src.indexOf("%%"),
    tokenize(src, _tokens, h) {
      const match = /^%%([^%\n]+)%%/.exec(src)
      if (!match) return undefined
      return { type: "obsidianComment", raw: match[0], text: match[1], tokens: h.inlineTokens(match[1]) }
    },
  },

  addInputRules() {
    return [markInputRule({ find: /(?:^|\s)(%%(?!\s)([^%]+)%%)$/, type: this.type })]
  },

  addPasteRules() {
    return [markPasteRule({ find: /(?:^|\s)(%%(?!\s)([^%]+)%%)/g, type: this.type })]
  },
})
