import { Extension } from '@tiptap/core'
import { Plugin } from '@tiptap/pm/state'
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
    return [new Plugin({
      props: {
        decorations(state) {
          if (!on() || !state.selection.empty || state.selection.$from.depth < 1) return null
          const pos = state.selection.$from.before(1)
          const node = state.selection.$from.node(1)
          return DecorationSet.create(state.doc, [Decoration.node(pos, pos + node.nodeSize, { class: 'is-dim-current' })])
        }
      }
    })]
  }
})
