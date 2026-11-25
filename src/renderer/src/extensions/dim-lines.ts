import { Extension } from '@tiptap/core'
import { Plugin, type EditorState } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

/**
 * Dim every block but the one the caret is in. The editor asks for it, and
 * the switch is on. A selection that covers more than one block dims nothing:
 * you are reading a stretch, not writing a line.
 */
export const DimLines = Extension.create<{ on: () => boolean }>({
  name: 'dimLines',

  addOptions() {
    return { on: () => false }
  },

  addProseMirrorPlugins() {
    const { on } = this.options
    const dimming = (state: EditorState): boolean => on() && state.selection.empty && state.selection.$from.depth >= 1
    return [new Plugin({
      props: {
        // The editor says it is dimming, so the rule needs no :has() over every block (haligtree-editor.scss).
        attributes: (state): Record<string, string> => (dimming(state) ? { 'data-dimming': '' } : {}),
        decorations(state) {
          if (!dimming(state)) return null
          const pos = state.selection.$from.before(1)
          const node = state.selection.$from.node(1)
          return DecorationSet.create(state.doc, [Decoration.node(pos, pos + node.nodeSize, { class: 'is-dim-current' })])
        }
      }
    })]
  }
})
