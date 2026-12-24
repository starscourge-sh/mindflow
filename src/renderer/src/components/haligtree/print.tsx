import { useEffect, useRef, useState } from 'react'
import type { BlockColor } from '@/extensions/block-color'
import type { EngravedShape } from '../../../../main/engrave'
import { small } from '@/lib/small-picture'
import { EASING, still } from '@/lib/motion'
import { useStock } from '@/lib/stock'
import { tagHue } from '@/extensions/tokens'
import './print.css'

/**
 * Printed things, the shared parts (docs/DESIGN-LANGUAGE.md, “Printed things”): the bordered card in one worn ink, the
 * paper of its other side, the engraved picture, the stamp. Study cards are made of them, and tickets, digests and the
 * daily gem can be. Their look is print.css; their colours are the theme's (lib/stock.ts).
 */

/** The stock of a deck, a tag or a source: its colour's name. */
export const stockOf = (name: string): BlockColor => tagHue(name.replace(/^#/, '').split('-')[0] || name)

/** What a print shows: a stored picture's address (`or`: the name whose crest stands in when lines would show nothing of it), or a name, whose crest is drawn. */
export type Print = { src: string; or?: string } | { name: string }
const ASSET = /^(?:haligtree|mindflow):\/\/assets\/([a-f0-9]{64}\.[a-z0-9]+)/i
export const engravedSrc = (of: Print, as: EngravedShape, pale: boolean): string => {
  const name = 'src' in of ? ASSET.exec(of.src)?.[1] : undefined
  return `haligtree://engraved/${name ?? encodeURIComponent(`~${'name' in of ? of.name : of.src}`)}?as=${as}${name && pale ? '&ink=light' : ''}${name && 'or' in of && of.or ? `&or=${encodeURIComponent(of.or)}` : ''}`
}
/** Engravings drawn once already: on show in the frame their card lands in. One never seen fades in as it comes. */
const seen = new Set<string>()
/** Made ready ahead of the card that wears it. */
export const engraveAhead = (src: string): Promise<void> => {
  if (seen.has(src)) return Promise.resolve()
  const ahead = new Image()
  // As a mask is asked for, so the one file read serves both.
  ahead.crossOrigin = 'anonymous'
  ahead.src = src
  return ahead.decode().then(() => void seen.add(src), () => undefined)
}

/** Small stamps stand in long tables: one asks for its engraving as it comes near the window, never all of them at once. */
const coming = new Map<Element, () => void>()
let watch: IntersectionObserver | null = null
function asItNears(el: Element, then: () => void): () => void {
  watch ??= new IntersectionObserver((all) => {
    for (const { isIntersecting, target } of all) if (isIntersecting) coming.get(target)?.()
  }, { rootMargin: '300px', scrollMargin: '300px' })
  coming.set(el, then)
  watch.observe(el)
  return () => { coming.delete(el); watch?.unobserve(el) }
}

/** An engraved picture, in the ink of the card it is on. `stock`: that card's; `paper`: on its paper side. */
export function Engraved({ of, as, stock, paper = false, meanwhile, className = '' }: { of: Print; as: EngravedShape; stock?: BlockColor; paper?: boolean; /** Shown until it is cut: the picture as it is, where it is there to be picked. */ meanwhile?: string; className?: string }): React.JSX.Element {
  const { pale } = useStock(stock)
  const src = engravedSrc(of, as, pale && !paper)
  const at = useRef<HTMLSpanElement>(null)
  const [near, setNear] = useState(as !== 'mini' || seen.has(src))
  const [cut, setCut] = useState(false)
  useEffect(() => (near || !at.current ? undefined : asItNears(at.current, () => setNear(true))), [near])
  useEffect(() => {
    const el = at.current
    if (!el || !near || seen.has(src)) return
    let gone = false
    el.style.opacity = '0'
    void engraveAhead(src).then(() => {
      if (gone) return
      setCut(true)
      el.style.opacity = ''
      if (!still()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: EASING })
    })
    return () => { gone = true; el.style.opacity = '' }
  }, [src, near])
  const [waited] = useState(() => !!meanwhile && !seen.has(src))
  return <>
    <span ref={at} aria-hidden data-engraved={'src' in of ? 'picture' : 'pattern'} className={`mf-engraved ${className}`} style={near ? { maskImage: `url("${src}")` } : { visibility: 'hidden' }} />
    {waited && <img src={meanwhile} alt="" draggable={false} decoding="async" className="transition-opacity duration-200 ease-(--mf-ease)" style={{ opacity: cut ? 0 : 1 }} />}
  </>
}

/** A small stamp of a deck's series: its engraving (or a card's own picture in colour) and, of a sheet, its number. */
export function MiniStamp({ stock, of, colour, mark, className = '' }: { stock: BlockColor; /** Null while not known. */ of: Print | null; /** The card's own picture, printed in its colours. */ colour?: string | null; mark?: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <span aria-hidden data-mini-stamp className={`mf-mini mf-stamp ${className}`}>
      <span className="mf-cut" data-stock={stock}>
        <span data-mini-picture>{colour ? <img src={small(colour, 256)} alt="" draggable={false} decoding="async" className="block" /> : of && <Engraved of={of} as="mini" stock={stock} />}</span>
        {mark !== undefined && <span data-mini-mark>{mark}</span>}
      </span>
    </span>
  )
}
