import { useEffect, useLayoutEffect, useRef } from "react"
import { drawnCard, type CardFacts, type CardFailure } from "@/components/bookmark/bookmark-node-view"
import { askLinkPage } from "@/lib/link-card"

const FAILURES: CardFailure[] = ["offline", "unreachable", "missing", "none"]

/** A link note's properties as its card reads them (main/link-facts.ts). */
type LinkProps = { url?: unknown; title?: unknown; site?: unknown; _card?: { description?: unknown; image?: unknown; icon?: unknown; none?: unknown } }

/**
 * A link note's card, at the top of its page, drawn from its properties: its address (`url`), the page's name, and
 * what the page gave for its card (`_card`), or why it gave none. The address is stored once, there; the words under it
 * are the person's own (the owner, 19 Dec: "for links … should we be including the url in the properties?"). The same
 * card a note's words draw (bookmark-node-view.ts `drawnCard`), from the same facts.
 */
export function LinkHead({ id, fields }: { id: string; fields?: string | null }): React.JSX.Element | null {
  let facts: LinkProps = {}
  try { facts = (JSON.parse(fields ?? "null") as LinkProps | null) ?? {} } catch { /* none readable */ }
  const said = (value: unknown): string => (typeof value === "string" ? value : "")
  const href = said(facts.url)
  // Its site said on the card as its address names it: kept nowhere but the address.
  let host = ""
  try { host = new URL(href).hostname.replace(/^www\./, "") } catch { /* not an address */ }
  const none = facts._card?.none
  const card: CardFacts = {
    href, title: said(facts.title), site: said(facts.site) || host, description: said(facts._card?.description), image: said(facts._card?.image), icon: said(facts._card?.icon),
    ...(typeof none === "string" && FAILURES.includes(none as CardFailure) ? { failed: none as CardFailure } : {}),
  }
  const key = JSON.stringify(card)
  const box = useRef<HTMLDivElement>(null)
  // In place before the page is first drawn: the card is there in the first frame, never arriving under the words.
  useLayoutEffect(() => {
    if (!box.current || !href) return
    const view = drawnCard(JSON.parse(key) as CardFacts, { keeps: () => true })
    box.current.replaceChildren(view.dom)
    return view.destroy
  }, [key, href])
  // Its page asked once, the first time its card is drawn: what it gives, or why it gave nothing, is kept on the note,
  // so it is not asked again until its Address changes.
  const asked = !!facts._card
  useEffect(() => void (href && !asked && askLinkPage(id, href)), [id, href, asked])
  return href ? <div data-link-head={href} ref={box} contentEditable={false} className="mt-2" /> : null
}
