import { Extension } from "@tiptap/core"
import { Plugin } from "@tiptap/pm/state"

/** The marks a line's start turns into a block, typed then a space: "# ", "- ", "1. ", "[] ", "> ", "``` ", "*** ". */
const MARK = /^(#{1,6}|[-*+]|\d+[.)]|\[ ?\]|>|```|\*\*\*|___)$/
/** "---", which needs no space: its third "-" after "--", or after the "—" the first two already became. */
const RULE = /^(--|—)$/

/**
 * A mark typed at the start of a line made with ⇧↵ turns that line alone, as "/" does there (slash-command.ts
 * `ownLine`): the line is split off its paragraph at its line break, then the mark's own rule makes it a heading,
 * a list or a quote. Left alone, "# " on the second line of a quote stayed words, as the rules only look at a
 * paragraph's start (editor-stress, 17 Dec; the owner, 13 Dec: "i wasnt on that line").
 */
export const LineMarks = Extension.create({
  name: "lineMarks",
  // Before the input rules, which read the paragraph from its start and never see a line inside it.
  priority: 1100,
  addProseMirrorPlugins() {
    let again = false
    return [
      new Plugin({
        props: {
          handleTextInput(view, from, to, text) {
            if (again || (text !== " " && text !== "-") || from !== to) return false
            const { state } = view
            const $at = state.doc.resolve(from)
            if ($at.parent.type.name !== "paragraph") return false
            let line = -1
            $at.parent.forEach((child, offset) => {
              const at = $at.start() + offset
              if (child.type.name === "hardBreak" && at < from) line = at
            })
            if (line < 0 || !(text === " " ? MARK : RULE).test(state.doc.textBetween(line + 1, from))) return false
            view.dispatch(state.tr.delete(line, line + 1).split(line))
            // The space typed again where the mark now starts its own paragraph, so its rule sees it.
            const at = view.state.selection.from
            again = true
            try {
              if (!view.someProp("handleTextInput", (f) => f(view, at, at, text, () => view.state.tr.insertText(text, at, at)))) view.dispatch(view.state.tr.insertText(text, at, at))
            } finally {
              again = false
            }
            return true
          },
        },
      }),
    ]
  },
})
