import { useEffect, useLayoutEffect, useRef } from "react"
import { linkCardView } from "@/components/bookmark/bookmark-node-view"
import { cardUp } from "@/lib/link-card"

/**
 * A link note's card, at the top of its page, drawn from its properties: its address (`url`), the page's name and site,
 * and what the card knew of it (`_card`). The address is stored once, there (main/link-facts.ts); the words under it
 * are the person's own (the owner, 19 Dec: "for links … should we be including the url in the properties?").
 */
export function LinkHead({ id, fields }: { id: string; fields?: string | null }): React.JSX.Element | null {
  let facts: { url?: unknown; title?: unknown; site?: unknown; _card?: { description?: unknown; image?: unknown; icon?: unknown } } = {}
  try { facts = (JSON.parse(fields ?? "null") as typeof facts | null) ?? {} } catch { /* none readable */ }
  const said = (value: unknown): string => (typeof value === "string" ? value : "")
  const href = said(facts.url)
  // Its site said on the card as its address names it: kept nowhere but the address.
  let host = ""
  try { host = new URL(href).hostname.replace(/^www\./, "") } catch { /* not an address */ }
  const attrs = { href, title: said(facts.title), site: said(facts.site) || host, description: said(facts._card?.description), image: said(facts._card?.image), icon: said(facts._card?.icon) }
  const key = JSON.stringify(attrs)
  const box = useRef<HTMLDivElement>(null)
  // In place before the page is first drawn: the card is there in the first frame, never arriving under the words.
  useLayoutEffect(() => {
    if (!box.current || !href) return
    const view = linkCardView(JSON.parse(key))
    box.current.replaceChildren(view.dom)
    return view.destroy
  }, [key, href])
  // An address whose page has not answered yet (new, or just changed in Properties) is asked now, its card filled in.
  const asked = !!facts._card
  useEffect(() => void (href && !asked && cardUp({ id, kind: "link", body: null, fields: fields ?? null })), [id, href, asked]) // eslint-disable-line react-hooks/exhaustive-deps
  return href ? <div data-link-head={href} ref={box} contentEditable={false} className="mt-2" /> : null
}
