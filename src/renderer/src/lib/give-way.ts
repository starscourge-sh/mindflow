import { useEffect } from 'react'
import type { Editor } from '@tiptap/react'
import { domOf } from './editor-dom'

/** What a note's bars open, each drawn at the foot of the page: their menus ("Aa", colours, a picture's sizes) and the link's box. */
const BAR_OPENS = '[role="menu"], [data-radix-popper-content-wrapper], [data-link-editor]'

/**
 * Whether the keys are with the note: in its words, on its bar (`bar`), in something a bar opened, or nowhere in
 * particular (a note locked for reading takes no focus of its own). Anywhere else (⌘K's box, a dialog's field, another
 * note) what floats over the note gives way, so two floating things are never up at once.
 */
export function keysHere(dom: HTMLElement, bar: HTMLElement | null): boolean {
  const at = document.activeElement
  return !at || at === document.body || dom.contains(at) || !!bar?.contains(at) || !!at.closest(BAR_OPENS)
}

/**
 * A bubble bar of the note's (tiptap's BubbleMenu, by its plugin key) put away the moment the keys go elsewhere.
 * tiptap hides one on the editor's blur, but skips that once after any press on the bar (its `preventHide` outlives a
 * press that moved no focus), and a shouldShow of our own never asks about focus: either way the bar stayed up over
 * ⌘K's preview (18 Dec sheets, week-walk-20).
 */
export function useGiveWay(editor: Editor | null, pluginKey: string, bar: () => HTMLElement | null, also?: () => void): void {
  useEffect(() => {
    if (!editor) return
    const away = (): void => {
      // Only while it is up: tiptap takes the bar out of the page as it hides it.
      const up = bar()
      const dom = editor.isDestroyed || !up?.isConnected ? null : domOf(editor)
      if (!dom || keysHere(dom, up)) return
      also?.()
      editor.view.dispatch(editor.state.tr.setMeta(pluginKey, 'hide'))
    }
    document.addEventListener('focusin', away)
    return () => document.removeEventListener('focusin', away)
  }, [editor, pluginKey, bar, also])
}
