import type { ReactNode, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { autoUpdate, offset, useFloating } from '@floating-ui/react'
import { IN_WINDOW } from './suggestion-renderer'

/**
 * The list a field offers as you type (a task's #tags and >projects, the people and works of a name): hung from the
 * field by the editor's own rules for its lists (IN_WINDOW: inside the window, above the field when there is no room
 * under it), and drawn over the page, not inside the card the field stands in. Inside, the card cut it: half of the
 * first name in “Cite a source”, one tag of six in the Calendar's quick box (22 Dec).
 */
export function FieldOffers({ field, along = 0, up = false, children, ...rest }: {
  field: RefObject<HTMLElement | null>
  /** How far along the field it starts: under the # being typed. */
  along?: number
  /** Over the field from the start (quick capture, whose window grows with its lists). */
  up?: boolean
  children: ReactNode
} & Record<`data-${string}`, string>): React.JSX.Element {
  const { refs, floatingStyles } = useFloating({
    strategy: 'fixed',
    placement: up ? 'top-start' : 'bottom-start',
    elements: { reference: field.current },
    middleware: [offset({ mainAxis: 6, crossAxis: along }), ...(IN_WINDOW?.middleware ?? [])],
    // Asked each frame while it is up, as the editor's lists are: the card may travel (a new event's, to its day).
    whileElementsMounted: (line, list, update) => autoUpdate(line, list, update, { animationFrame: true })
  })
  return createPortal(
    // Over every card a field can stand in (the ask card is at 80), and pressed without taking the keys from the field.
    <div {...rest} ref={refs.setFloating} className="tiptap-suggestion-popup" style={{ ...floatingStyles, zIndex: 90, pointerEvents: 'auto' }}
      onMouseDown={(event) => event.preventDefault()}>
      {children}
    </div>,
    document.body
  )
}
