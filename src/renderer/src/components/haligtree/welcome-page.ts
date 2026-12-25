/**
 * What every page of the welcome is given and says back. The frame (welcome.tsx) draws the grain, the header (kicker,
 * title, line) and the footer (Back, “Continue”, “Skip the welcome”, eight page marks); a page draws only what sits
 * between them.
 */
export type PageProps = {
  /** Motion off (the app's own switch or the Mac's Reduce motion): every demo rests on its finished frame. */
  still: boolean
  /** A page that needs something before you go on (the book's name) says whether it has it; the rest never call it. */
  onReady?: (ready: boolean) => void
}
/** Each page's own words for the header. */
export type PageWords = { kicker: string; title: string; line: string }
