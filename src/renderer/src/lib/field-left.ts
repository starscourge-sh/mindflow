/**
 * A field that keeps its words as it is left (`onBlur`) is not always told it is left. Taken off the page with the caret
 * still in it (Back with ⌘[, a key that changes the page or shuts its panel) it gets no blur, and neither does the last
 * field of a window that closes or an app that quits: what was typed was gone. The week's board and the plain field had
 * each learnt this for themselves; every other field had not.
 */

/** The window going: the field with the caret in it is left first, so each keeps its words the way it always does. */
window.addEventListener('pagehide', () => void (document.activeElement instanceof HTMLElement && document.activeElement.blur()), { capture: true })

/**
 * The `ref` of a field that saves on leaving: `keep` is told when the field is taken off the page with the caret still in
 * it, as its `onBlur` is told when the caret goes. `also`: a ref of the field's own.
 */
export const whenTaken = <T extends HTMLElement>(keep: (field: T) => void, also?: React.RefObject<T | null>): React.RefCallback<T> => (field) => {
  if (!field) return
  if (also) also.current = field
  // Let go of on every draw too: only one no longer on the page once the draw is done was taken away.
  return () => {
    if (also) also.current = null
    if (field.contains(document.activeElement)) queueMicrotask(() => field.isConnected || keep(field))
  }
}
