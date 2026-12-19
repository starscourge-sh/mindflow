import { said } from '@/lib/host'

/**
 * “Keep the link”: a web address kept as a link note in the Inbox, its card fetched after. One for every link's menu
 * (a note's words, turn-into/clicked.tsx; the reader's, pdf/web-reader.tsx), so the two say and do the same.
 * The card's module loads only when asked: it is not needed to draw either menu.
 */
export const keepLink = (href: string): void =>
  void window.api.captures.create({ kind: 'link', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }] }] }, markdown: href } as never)
    .then((id: string) => (said('Kept in the Inbox', true, { type: 'capture', id, title: href }, { cue: 'noted' }), void import('@/lib/link-card').then(({ cardUp }) => window.api.captures.get(id).then((one) => one && cardUp(one as never)))), () => said('Could not keep it', false))
