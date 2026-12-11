import type { ReactNode } from 'react'

/**
 * "Open in a new window" and "Open in a small window" were one move in two modes (the owner, 11 Dec: "is this not
 * technically the same thing? with different modes"), so a menu offers one row and, beside it, “Small” for the pages
 * that can be one (lib/apart.tsx `smallHolds`). The chip does not close the menu or run anything itself: its click
 * only says which mode, then bubbles to the row, whose own select runs the right one, so every menu closes as it
 * always did. Pressing Return on the row opens the full window.
 */
let small = false

/** What a row's `trail` holds to choose the small window. */
const chip: ReactNode = (
  <span
    role="button" data-open-small
    onClick={() => { small = true }}
    className="ml-2 shrink-0 cursor-pointer rounded-sm bg-foreground/10 px-1.5 py-0.5 text-xs text-muted-foreground transition-colors duration-150 hover:bg-foreground/20 hover:text-foreground"
  >Small</span>
)

/** The one row. `smaller` is what "Small" opens: absent, the row has no chip. */
export function windowRow<T extends object>(bigger: () => void, smaller: (() => void) | null, rest: T): T & { label: string; run: () => void; trail?: ReactNode } {
  return {
    label: 'Open in a new window',
    ...rest,
    ...(smaller ? { trail: chip } : {}),
    run: () => { const was = small; small = false; was && smaller ? smaller() : bigger() }
  }
}
