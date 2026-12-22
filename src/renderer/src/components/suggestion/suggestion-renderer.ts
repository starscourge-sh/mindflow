import type {
  ForwardRefExoticComponent,
  PropsWithoutRef,
  RefAttributes,
} from "react"
import { ReactRenderer } from "@tiptap/react"
import { shift, size } from "@floating-ui/react"
import { dockRoom } from "@/lib/dock-room"
import { FLOAT_ROOM } from "@/lib/traffic-lights"
import { chime, click } from "@/lib/sound"
import { listDirection } from "@/lib/menu-keys"
import { closeHistory } from "@tiptap/pm/history"
import type { PluginKey } from "@tiptap/pm/state"
import {
  SuggestionPluginKey,
  exitSuggestion,
  type SuggestionKeyDownProps,
  type SuggestionOptions,
  type SuggestionProps,
} from "@tiptap/suggestion"

/**
 * Every typed menu (/, @, [[, #) slides back inside the window rather than running off its edge: a narrow window, or a
 * mark typed near the right. And it is never taller than the room on its side of the line: typed low on the Journal's
 * page, the "/" menu ran 8px past the window's foot, its last rows out of reach; now it stops 8px short and its list
 * scrolls inside it. Quick capture's window (data-overhang) is left to grow round its menus instead (fit-box.ts).
 */
const edges = (): { top: number; right: number; bottom: number; left: number } => ({ ...FLOAT_ROOM, top: 8, bottom: dockRoom() })
export const IN_WINDOW: SuggestionOptions["floatingUi"] = {
  // The "Add a thought…" bar's top is the window's foot here (dock-room.ts): with no room under the line, the menu
  // goes above it. Each menu turns `flip: false` on the plugin, so this, which knows the bar, is the only turn.
  middleware: [
    {
      // Above the line when the list would not fit under it, measured by its whole height (scrollHeight), not the
      // height a cap left it last time: a plain flip saw the capped list fit and kept it squeezed under the line.
      name: "roomAbove",
      fn: ({ placement, elements }) => {
        if (!placement.startsWith("bottom") || document.documentElement.hasAttribute("data-overhang")) return {}
        const line = elements.reference.getBoundingClientRect()
        // The list scrolls inside the menu, so its own scrollHeight is the whole of it.
        const parts = [elements.floating, ...elements.floating.querySelectorAll<HTMLElement>(":scope > *, :scope > * > *")]
        const need = Math.min(Math.max(...parts.map((one) => one.scrollHeight)), 320)
        const below = window.innerHeight - dockRoom() - line.bottom
        const above = line.top - 8
        return below < need && above > below ? { reset: { placement: placement.replace("bottom", "top") as typeof placement } } : {}
      },
    },
    shift(() => ({ padding: edges() })),
    size(() => ({
      padding: edges(),
      apply: ({ availableHeight, elements }) => {
        const grows = document.documentElement.hasAttribute("data-overhang")
        elements.floating.style.maxHeight = grows ? "" : `${Math.max(160, Math.floor(availableHeight))}px`
      },
    })),
  ],
}

/** What a suggestion list hands back to the plugin. */
export interface SuggestionListHandle {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean
}

type SuggestionList<I> = ForwardRefExoticComponent<
  PropsWithoutRef<SuggestionProps<I>> & RefAttributes<SuggestionListHandle>
>

/**
 * What a row does is its own step for ⌘Z. Picked within half a second of the last letter, it was joined to the words just
 * typed: a title, then “/Heading 2” typed straight on, and one ⌘Z took the title away with the heading (slash-every, 22 Dec).
 */
const ownStep = <I>(props: SuggestionProps<I>): SuggestionProps<I> => ({
  ...props,
  command: (item) => {
    const { view } = props.editor
    view.dispatch(closeHistory(view.state.tr))
    props.command(item)
  },
})

/**
 * The popup half of a suggestion menu, shared by `/` and `:`.
 *
 * The plugin mounts the element and keeps it anchored to the caret, so all
 * this has to do is render the list and forward keys. Escape is the exception:
 * vim mode claims it before the plugin is offered it, so a capture listener
 * has to get there first and stop it going any further - otherwise one Escape
 * closes the popup *and* drops you into normal mode, leaving the trigger
 * character behind in the document.
 */
export function createSuggestionRenderer<I>(
  List: SuggestionList<I>,
  pluginKey: PluginKey = SuggestionPluginKey,
  /** Escape takes what was typed with it too: "Sync a note here"'s `[[name` is an unfinished block, not words. */
  { dropOnEscape = false }: { dropOnEscape?: boolean } = {}
): NonNullable<SuggestionOptions<I>["render"]> {
  return () => {
    let renderer: ReactRenderer<SuggestionListHandle> | null = null
    let unmount: (() => void) | null = null
    let caret: (() => DOMRect | null) | null | undefined = null

    // The line it was opened on scrolled out of sight: the menu goes, as Notion's does, rather than
    // hang on at the box's edge pointing at nothing. Typing there again brings it back. Scrolling the
    // menu's own list, or the page while its line is still in view, keeps it: a menu taller than a
    // short box (the Journal's) always reaches past that box's edge, so that was never a reason to go.
    // The page following the caret as you type (Enter at the foot of a long note glides it down) is not you
    // scrolling away: the menu typed during that glide saw its line "off screen" for a moment and closed before it
    // ever showed (10 Nov). Only a scroll with no key just before it counts.
    let keyed = 0
    const onKey = (): void => void (keyed = performance.now())
    const onScroll = (event: Event) => {
      if (!renderer || performance.now() - keyed < 700) return
      if (event.target instanceof Node && renderer.element.contains(event.target)) return
      let clip: HTMLElement | null = renderer.editor.view.dom.parentElement
      while (clip && !/(auto|scroll)/.test(getComputedStyle(clip).overflowY)) clip = clip.parentElement
      // What of the scroller is on screen: a scroller can itself ride off with the page.
      const box = clip?.getBoundingClientRect()
      const top = Math.max(0, box?.top ?? 0)
      const bottom = Math.min(window.innerHeight, box?.bottom ?? window.innerHeight)
      const rect = caret?.()
      if (!rect || (rect.bottom > top && rect.top < bottom)) return
      exitSuggestion(renderer.editor.view, pluginKey)
    }

    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !renderer) return
      // Only ours while the editor still holds focus: a popup that has handed
      // focus to its own input handles its own Escape. When nothing matched the
      // list draws nothing, but the plugin is still running the query behind it
      // and still has to be told to stand down.
      if (!renderer.editor.view.hasFocus()) return
      event.preventDefault()
      event.stopPropagation()

      // A lone `/` or `@` goes with it: backing out of a menu should not leave
      // the character to delete by hand. Anything typed after it stays, since
      // "#proj" or "@hey" is your words and Escape only closes the menu.
      const { editor } = renderer
      const { view } = editor
      const state = pluginKey.getState(view.state)
      if (state?.range && (!state.query || dropOnEscape)) editor.chain().focus().deleteRange(state.range).run()

      // Tells the plugin to stand down, so it stops matching the query behind
      // the popup; that in turn fires `onExit` and tears this down.
      exitSuggestion(view, pluginKey)
    }

    // The keys gone elsewhere (⌘K's box, a dialog): the menu stands down, as the bars over the words do
    // (lib/give-way.ts). A list that hands the keys to its own box keeps them.
    const onFocus = (event: FocusEvent): void => {
      if (!renderer) return
      const at = event.target
      if (at instanceof Node && (renderer.editor.view.dom.contains(at) || renderer.element.contains(at))) return
      exitSuggestion(renderer.editor.view, pluginKey)
    }

    return {
      onStart: (props) => {
        renderer = new ReactRenderer(List, {
          props: ownStep(props),
          editor: props.editor,
          className: "tiptap-suggestion-popup",
        })
        // A click on a row keeps the caret in the words: the editor is never left
        // for the menu, so a line that keeps its words on leaving (Today's) is still being written.
        renderer.element.addEventListener("mousedown", (event) => {
          if (!(event.target as Element | null)?.closest?.("input, textarea")) event.preventDefault()
        })
        // Kept on its line through every move of the page, asked each frame while it is up: a #tag taken into the note's
        // Properties makes that strip taller, the line goes down with no scroll and no change of size to hear of, and
        // the list stood where the line had been, over the words (22 Dec).
        unmount = props.mount(renderer.element, { autoUpdate: { animationFrame: true } })
        caret = props.clientRect
        // Opened by a key (the "/" itself): the glide that follows it is the page following the caret.
        keyed = performance.now()
        window.addEventListener("keydown", onKey, true)
        window.addEventListener("keydown", onEscape, true)
        window.addEventListener("scroll", onScroll, true)
        window.addEventListener("focusin", onFocus, true)
        chime("open")
      },
      onUpdate: (props) => ((caret = props.clientRect), renderer?.updateProps(ownStep(props))),
      // Moving through the menu ticks; choosing lands with the pickers' chord.
      onKeyDown: (props) => {
        const handled = renderer?.ref?.onKeyDown(props) ?? false
        if (handled) {
          const key = props.event.key
          if (key === "Enter" || key === "Tab") chime("settled")
          else if (listDirection(props.event)) click("soft")
        }
        return handled
      },
      onExit: () => {
        window.removeEventListener("keydown", onKey, true)
        window.removeEventListener("keydown", onEscape, true)
        window.removeEventListener("scroll", onScroll, true)
        window.removeEventListener("focusin", onFocus, true)
        unmount?.()
        renderer?.destroy()
        unmount = null
        renderer = null
      },
    }
  }
}
