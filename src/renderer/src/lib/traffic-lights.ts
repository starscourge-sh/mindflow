/**
 * Whether this window has traffic lights in its top-left corner (the main
 * window, a note's own, a drawing's): floating things keep its top 52px clear
 * for them, as its menus and popovers do. The small windows (the box, the
 * focus pill, nudges, stickies) have none.
 */
const LIGHTS = /(home|note|drawing)\.html$/.test(location.pathname) || /[?&](view=home|note=|drawing=)/.test(location.search)

/** Room kept from the window's edges by a floating thing: the traffic lights' 52px at the top where there are any. */
export const roomFrom = (edge: number): number | { top: number; right: number; bottom: number; left: number } =>
  LIGHTS ? { top: 52, right: edge, bottom: edge, left: edge } : edge

/**
 * Room every menu, panel and sheet keeps: clear of the title bar's own buttons at the top, and off the edges. The page
 * stands 8px in from the window's right, so 12px from the window left a panel 4px from the page's edge, all but
 * touching it (22 Dec, “Cite a source” at the end of a line). The small windows have no such frame. One value: nine
 * copies had come to say 8, 10 and 12.
 */
export const FLOAT_ROOM = { top: 52, right: LIGHTS ? 20 : 12, bottom: 12, left: 12 }
