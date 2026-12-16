import { Extension } from "@tiptap/core"
import { Plugin, PluginKey } from "@tiptap/pm/state"
import { Decoration, DecorationSet } from "@tiptap/pm/view"

import { chime } from "@/lib/sound"
import { plural } from "../../../main/dates"

type Place = { type: string; id: string; title: string }
type Places = Record<string, Place[]>

const key = new PluginKey<Places>("syncedLines")

/** "Synced to Field notes", "Synced to Field notes and Tides", "Synced to 3 notes": each name opens its note. */
function label(places: Place[]): HTMLElement {
  const out = document.createElement("span")
  out.className = "mf-synced-label"
  out.contentEditable = "false"
  out.dataset.syncedTo = String(places.length)
  out.append(places.length > 2 ? `Synced to ${plural(places.length, "note")}: ` : "Synced to ")
  places.forEach((place, at) => {
    if (at) out.append(at === places.length - 1 && places.length === 2 ? " and " : ", ")
    const name = document.createElement("button")
    name.type = "button"
    name.textContent = place.title
    name.addEventListener("mousedown", (event) => event.preventDefault())
    name.addEventListener("click", () => (chime("open"), window.api.openInHome(place.type, place.id)))
    out.append(name)
  })
  return out
}

/**
 * A line of this note shown live in other notes ("Copy as synced" in its block menu) wears the synced block's quiet
 * panel here too, with the notes it is in named after it, each a click away. Asked once as the note opens: a copy
 * pasted elsewhere is seen the next time this note is.
 */
export const SyncedLines = Extension.create<{ note: () => string | null }>({
  name: "syncedLines",
  addOptions: () => ({ note: () => null }),
  addProseMirrorPlugins() {
    const note = this.options.note
    return [
      new Plugin<Places>({
        key,
        state: { init: () => ({}), apply: (tr, was) => tr.getMeta(key) ?? was },
        props: {
          decorations: (state) => {
            const places = key.getState(state) ?? {}
            if (!Object.keys(places).length) return null
            const out: Decoration[] = []
            state.doc.descendants((node, pos) => {
              const shown = places[node.attrs?.blockId as string]
              if (shown) {
                out.push(Decoration.node(pos, pos + node.nodeSize, { class: "mf-synced" }))
                out.push(Decoration.widget(pos + node.nodeSize - 1, () => label(shown), { side: 1, ignoreSelection: true, key: `${node.attrs.blockId}:${shown.map((one) => one.id).join()}` }))
              }
              return !node.isTextblock
            })
            return DecorationSet.create(state.doc, out)
          },
        },
        view: (view) => {
          const id = note()
          let live = true
          // Only a note with a named line can have one synced: most have none, and are not asked about.
          let named = false
          view.state.doc.descendants((node) => !named && !(named = !!node.attrs?.blockId) && !node.isTextblock)
          if (id && named)
            void (window.api.haligtree("synced:in", id) as Promise<Places>).then((places) => {
              if (live && !view.isDestroyed && Object.keys(places ?? {}).length) view.dispatch(view.state.tr.setMeta(key, places).setMeta("addToHistory", false))
            }, () => {})
          return { destroy: () => void (live = false) }
        },
      }),
    ]
  },
})
