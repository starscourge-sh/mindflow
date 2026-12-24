import type { PageProps, PageWords } from './welcome-page'

/** Page 5 of the welcome. Stub: replaced by the page itself. */
export const WORDS: PageWords = { kicker: '', title: '', line: '' }
export function LookPage(_props: PageProps): React.JSX.Element {
  return <div data-welcome-page="look" />
}
