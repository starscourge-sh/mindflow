import type { PageProps, PageWords } from './welcome-page'

/** Page 3 of the welcome. Stub: replaced by the page itself. */
export const WORDS: PageWords = { kicker: '', title: '', line: '' }
export function BackPage(_props: PageProps): React.JSX.Element {
  return <div data-welcome-page="back" />
}
