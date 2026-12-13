/**
 * Every colour Wrapped's pages are made of, in one place, so no part of it carries a colour of its own: the paper and
 * its inks (cream in a light room, a dark laid paper in a dark one), the one wash each page's drawing is painted with,
 * and the dimmed window the page lies over.
 */

/** Cream laid paper and iron-gall ink: Files' sleeves (files-records.tsx) are drawn on it too. */
export const PAPER = { page: '#f4eee1', edge: '#e6dcc6', ink: '#2b2622', quiet: '#6a6158', rule: '#b9ad97', red: '#9c3a2a' } as const

/**
 * A page's paper by the app's light or dark: `blend` is how a wash sits in it (watercolour darkens cream; on dark
 * paper it is laid on as body colour, or it would vanish).
 */
export const PAGES = {
  light: { desk: '#e6dfd1', page: '#f7f2e7', tray: '#ebe4d5', ink: PAPER.ink, quiet: PAPER.quiet, rule: PAPER.rule, red: PAPER.red, blend: 'multiply', grain: 'var(--wrap-paper-grain)', grainBlend: 'multiply', grainOpacity: 0.55, crumple: 0.9 },
  dark: { desk: '#1a1815', page: '#27231e', tray: '#1f1c18', ink: '#efe7d8', quiet: '#b0a595', rule: '#5a5248', red: '#e08a70', blend: 'normal', grain: 'var(--frame-grain)', grainBlend: 'normal', grainOpacity: 0.7, crumple: 0.5 }
} as const
export type PageInk = (typeof PAGES)[keyof typeof PAGES]

/** The window behind the slider: frosted (wrap-story.tsx) and dimmed, soft and dark round it. */
export const STAGE = {
  dim: 'rgba(0, 0, 0, 0.6)',
  shadow: '0 40px 120px -20px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.06)'
} as const

/** One wash per page, watercolour over ink, each fitted to what its drawing shows: a flame is ochre, a sprig sap green. */
export const WASH = { ochre: '#e0a24e', madder: '#c2573f', sap: '#86a06a', indigo: '#5f84ab', rose: '#c98390', sienna: '#b9744a' } as const

/**
 * The four faces pages are set in, one to a job (wrap-story.tsx's ROLE says the sizes): a display serif for the heroes,
 * a text serif for everything read, the Mac's own sans for the small labels, and the pen's hand for the person's words (the one Settings picks).
 */
export const TYPE = {
  serif: "'Fraunces Variable', Georgia, serif",
  display: "'Instrument Serif', 'Fraunces Variable', Georgia, serif",
  label: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif",
  // The person's own hand from Settings › Appearance › “Handwriting” (main.css, --mf-hand), Caveat to start.
  hand: "var(--mf-hand, 'Caveat', 'Fraunces Variable', Georgia, serif)"
} as const

/**
 * A postcard to future you (postcard.tsx): Wrapped's cream laid paper a shade lighter than the page it lies on, its dashed
 * edge, the typed ink, and one stamp blue. In a dark room the same card is the dark laid paper, lifted.
 */
export const CARD = {
  light: { paper: '#fcf9f1', back: '#ebe4d4', edge: '#d9cfb9', ink: PAPER.ink, quiet: PAPER.quiet, stamp: '#3b63c4' },
  // Lifted clear of the dark page (#2b2925 or so), as a light card lies on the cream one: the 13 Dec walk read it as dim.
  dark: { paper: '#463e33', back: '#2b2620', edge: '#6b604f', ink: '#f4ecdd', quiet: '#c4b9a8', stamp: '#7b9cf0' }
} as const
