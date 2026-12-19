import { host } from "@/lib/host"
import { keptOf, remember } from "@/lib/card-pictures"
import type { Editor } from "@tiptap/core"
import { fadeFilled, noteOffline, offline, whenOnline } from "@/lib/offline"

/**
 * A card for any link, filled in from whatever the page publishes.
 *
 * The card goes in straight away and fills itself in, so the fetch does not
 * leave the menu sitting there with nothing happening.
 */
export const linkCard = async (editor: Editor, href: string): Promise<void> => {
  const id = crypto.randomUUID()
  const placeholder = {
    href,
    title: href,
    description: '',
    image: '',
    icon: '',
    site: '',
    id,
    loading: true
  }
  editor.chain().focus().setBookmark(placeholder).run()

  // A failed fetch still has to clear the card, or it sits on its orb
  // for the life of the document. A host with no fetcher - a browser, which
  // cannot read another origin's page - is the same case: the card settles as
  // the bare link it was made from.
  await fillCard(editor, id, href, placeholder, false)
}

/** The card filled in from the page; offline, it says so once and fills in when the connection is back. */
async function fillCard(editor: Editor, id: string, href: string, placeholder: Record<string, unknown>, late: boolean): Promise<void> {
  const look = host().fetchLinkMetadata
  // The card's own orb says it is on its way; a preview that never comes is
  // no failure worth a red light, the card just stays the plain link.
  const metadata = look ? await look(href).catch(() => null) : null
  if (editor.isDestroyed) return
  const away = !metadata?.href && offline()
  if (away) {
    noteOffline()
    whenOnline(() => void fillCard(editor, id, href, placeholder, true))
  }
  if (late && !metadata?.href) return

  let at = -1
  editor.state.doc.descendants((node, pos) => {
    if (at >= 0) return false
    if (node.type.name === 'bookmark' && node.attrs.id === id) at = pos
    return at < 0
  })
  if (at < 0) return

  // Filling the card in is not its own undo step - one undo should remove
  // the whole thing.
  editor.view.dispatch(
    editor.state.tr
      .setNodeMarkup(at, undefined, {
        ...placeholder,
        ...(metadata?.href ? metadata : {}),
        loading: false
      })
      .setMeta('addToHistory', false)
  )
  if (late) fadeFilled(editor, at)
}

type Node = { type?: string; text?: string; attrs?: Record<string, unknown>; content?: Node[] }
const words = (node: Node): string => node.text ?? (node.content ?? []).map(words).join(' ')
const remote = (src: unknown): boolean => typeof src === 'string' && /^https?:/.test(src)

/**
 * A link note's card, and every card's own picture.
 *
 * A link note keeps its address and its card in its properties (main/link-facts.ts), drawn at the top of its page
 * (link-head.tsx): one whose page was never asked about is asked once, and what the page publishes is kept there
 * (its title where none is written, the rest as the card's own), named after the page if it has no name of
 * its own. A card anywhere in a note's words whose picture or icon still lives on the site has both kept with the
 * book, so the card survives going offline and the site changing: where each copy is, is written beside the notes
 * (lib/card-pictures.ts), and the note itself is left as it was. Offline now, nothing changes and the card keeps
 * them when it is next shown.
 */
export async function cardUp(capture: { id: string; kind: string; body: unknown; fields?: string | null }): Promise<void> {
  const look = host().fetchLinkMetadata
  const { id } = capture
  if (!look) return
  if (capture.kind === 'link') {
    const note = capture.fields === undefined ? await window.api.captures.get(id) : null
    let facts: { url?: string; title?: string; _card?: unknown } = {}
    try { facts = JSON.parse(String((capture.fields === undefined ? note?.fields : capture.fields) ?? '{}')) ?? {} } catch { /* none readable */ }
    if (facts.url && !facts._card) {
      const card = await look(facts.url).catch(() => null)
      if (card?.href) {
        const set = (key: string, value: unknown): Promise<unknown> => window.api.haligtree('notes:fields:set', 'captures', id, key, value)
        const named = !!card.title && card.title !== card.href
        if (named && !facts.title) await set('title', card.title)
        await set('_card', Object.fromEntries(Object.entries({ description: card.description, image: card.image, icon: card.icon }).filter(([, value]) => !!value)))
        // Named after its page while it has no name but its address.
        const title = String((note ?? (await window.api.captures.get(id)))?.title ?? '').trim()
        if (named && (!title || title === facts.url)) await window.api.captures.save(id, { title: card.title, fetched: true })
      }
    }
  }
  if (!capture.body) return
  const body = capture.body as Node | string
  if (typeof body === 'string') return
  const visit = async (node: Node): Promise<void> => {
    if (node.type === 'bookmark' && node.attrs && (remote(node.attrs.image) || remote(node.attrs.icon))) {
      // The pictures the card shows, from the addresses it already holds: the
      // page is not asked again, so a site that has since changed its picture
      // does not swap the one you saw. Only those with no copy kept yet.
      const was = { image: String(node.attrs.image ?? ''), icon: String(node.attrs.icon ?? '') }
      const ask = { image: remote(was.image) && keptOf(was.image) === was.image ? was.image : '', icon: remote(was.icon) && keptOf(was.icon) === was.icon ? was.icon : '' }
      if (ask.image || ask.icon) {
        const now = await window.api.keepCardPictures(ask.image, ask.icon).catch(() => ({ image: '', icon: '' }))
        // Only a picture that is now stored is written down: offline, or with nothing to store, nothing changes.
        remember(ask.image, now.image)
        remember(ask.icon, now.icon)
      }
    }
    for (const child of node.content ?? []) await visit(child)
  }
  await visit(body)
}

/**
 * Every link and card once, one at a time, in the background: at launch, and
 * after an import, whose cards arrive holding the site's addresses.
 */
export async function cardsUp(): Promise<void> {
  for (const capture of await window.api.captures.cards()) await cardUp(capture)
}
