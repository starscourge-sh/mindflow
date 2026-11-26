import { parseHTML } from 'linkedom'

/**
 * A page's article, as Readability found it (classes kept), cleaned to read as a page of the book: words, lists,
 * tables, quotes, code, the article's own pictures and links whole. Each picture is the version a desktop reader sees,
 * once; icons, logos, badges and a site's buttons go, so nothing reads as a page with broken CSS.
 */

/** A picture kept here (its haligtree: address) and its size as read from its file; or the site's address it stays at. */
export type Kept = { kept: string; size: { width?: number; height?: number; type?: string } | null }

/**
 * What may stay in a kept article: words, lists, tables, quotes, code, pictures and links. Anything else goes, with
 * what it held: a site's menus and pop-ups too.
 */
const DROP = 'script, style, iframe, object, embed, form, input, button, select, textarea, noscript, svg, canvas, video, audio, link, meta, nav, dialog, [role=navigation], [role=dialog], [role=alertdialog], [aria-modal=true]'

/** A picture under this many pixels on both sides is an icon (an arrow, an avatar, an app's mark): kept only inside a line of words, at the words' size. */
const ICON = 100
/** One thinner than this with no words to say what it is (alt) is a strip of decoration, a rule or a scribble. */
const THIN = 48

/** What a desktop reader is shown: a window this wide, at twice the pixels, the column 40rem. */
const WIDE = 1280
const SHARP = 1300

/** Whether a `<source>`'s media query is one a wide window on a light page meets. */
const wide = (media: string | null): boolean =>
  [...(media ?? '').matchAll(/\(\s*([a-z-]+)\s*:\s*([^)]+)\)/gi)].every(([, feature, value]) => {
    const px = parseFloat(value) * (/em/.test(value) ? 16 : 1)
    if (/^min-width$/i.test(feature)) return px <= WIDE
    if (/^max-width$/i.test(feature)) return px >= WIDE
    if (/^prefers-color-scheme$/i.test(feature)) return /light/i.test(value)
    if (/^orientation$/i.test(feature)) return /landscape/i.test(value)
    return true
  })

/**
 * Of a srcset, the picture sharp enough for the column at twice the pixels, or its largest. Read as a browser reads
 * one: an address runs to the next space (it may hold commas, as an image service's do), its size to the next comma.
 */
const sharpest = (srcset: string): string | null => {
  const each: { url: string; size: number }[] = []
  for (let at = 0; at < srcset.length; ) {
    while (at < srcset.length && /[\s,]/.test(srcset[at])) at++
    const gap = srcset.slice(at).search(/\s/)
    let url = srcset.slice(at, gap < 0 ? undefined : at + gap)
    at = gap < 0 ? srcset.length : at + gap
    let said = '1x'
    if (/,$/.test(url)) url = url.replace(/,+$/, '')
    else {
      const comma = srcset.indexOf(',', at)
      said = srcset.slice(at, comma < 0 ? undefined : comma).trim() || '1x'
      at = comma < 0 ? srcset.length : comma + 1
    }
    if (url) each.push({ url, size: parseFloat(said) * (/x$/.test(said) ? SHARP / 2 : 1) || SHARP / 2 })
  }
  each.sort((a, b) => a.size - b.size)
  return (each.find((one) => one.size >= SHARP) ?? each.at(-1))?.url ?? null
}

/** Classes that hide a thing on a wide window: Tailwind's, Bootstrap's and the plain words sites use. */
const hiddenWide = (classes: string): boolean => {
  const all = classes.split(/\s+/)
  const has = (re: RegExp): boolean => all.some((one) => re.test(one))
  if (has(/^(sm|md|lg|xl):hidden$|^d-(sm|md|lg|xl)-none$|^hidden-(md|lg)$|^visible-(xs|sm)$|^(mobile|phone)[-_]?only$|^only[-_](mobile|phone)$|^(show|visible)[-_](on[-_])?(mobile|phone)$|^(hide|hidden)[-_](on[-_])?(desktop|large)$/i)) return true
  // Hidden everywhere, unless a wider window shows it again.
  return has(/^(hidden|d-none)$/) && !has(/^(sm|md|lg|xl):(block|inline|inline-block|flex|inline-flex|grid|table)$|^d-(sm|md|lg|xl)-(block|inline|inline-block|flex|inline-flex|grid|table)$/)
}

/**
 * A picture's place and name without the words that tell its sizes apart ("-wide", "/mobile/", "@2x", "800w",
 * "1024x683"), to find one picture's versions: its folder counts (two videos' "hqdefault.jpg" are two pictures), and
 * for an image service (Next.js's /_next/image?url=...) the picture it serves.
 */
const stem = (src: string): string => {
  const at = URL.parse(src, 'https://x')
  const served = at?.searchParams.get('url')
  return ((served ? URL.parse(served, 'https://x')?.pathname : at?.pathname) ?? '')
    .replace(/\.[a-z0-9]+$/i, '')
    .toLowerCase()
    .split(/[/\-_.@\s]+/)
    .filter((word) => word && !/^(wide|narrow|desktop|mobile|tablet|phone|small|medium|large|sm|md|lg|xl|xs|xxl|portrait|landscape|retina|full|half|\d+(w|px|x|x\d+)?)$/.test(word))
    .join('-')
}

/** Words of a link or a line, without the arrows and marks sites draw as glyphs. */
const wordsOf = (one: Element): string => (one.textContent ?? '').replace(/[\s↗→←↑↓›»«‹➔➜⟶•·|]+/g, '')

/** A picture that is decoration, not the article's: a logo, an icon, a badge, a scribble, a spacer. */
const DECOR = /(^|[-_./])(logo|icon|arrow|badge|seal|spacer|pixel|divider|separator|ornament|flourish|squiggle|scribble|swoosh|sprite|decor)/i

/** Where a site that loads its pictures as they scroll into view keeps each one's real address (lazysizes, WordPress, Fandom). */
const LAZY = ['data-src', 'data-lazy-src', 'data-original', 'data-lazy', 'data-hi-res-src', 'data-full-src', 'data-url']
const LAZY_SET = ['data-srcset', 'data-lazy-srcset']

/**
 * A page made ready before Readability reads it. A picture loaded only as it scrolls into view gets its real address
 * from the attribute that holds it: Readability guesses from every attribute that ends in ".jpg", and on Fandom, whose
 * pictures carry their file's bare name too (data-image-key="Harry_infant.jpg"), the guess can land on that name, a
 * page on the wiki and no picture. A Fandom infobox (an <aside>, which Readability drops with all it holds) becomes its
 * picture, captioned with its name, and a table of its facts.
 */
export function beforeReading(page: ReturnType<typeof parseHTML>['document']): void {
  for (const one of page.querySelectorAll('img')) {
    const src = one.getAttribute('src') ?? ''
    const lazy = /lazy/i.test(one.getAttribute('class') ?? '') || !src || /^data:/i.test(src)
    const real = LAZY.map((name) => one.getAttribute(name) ?? '').find((value) => value.trim() && !/^data:/i.test(value.trim()))
    const set = LAZY_SET.map((name) => one.getAttribute(name) ?? '').find((value) => value.trim())
    if (lazy && real) one.setAttribute('src', real.trim())
    if (lazy && set) one.setAttribute('srcset', set)
    if (lazy && (real || set)) one.setAttribute('class', (one.getAttribute('class') ?? '').replace(/\S*lazy\S*/gi, ''))
  }
  for (const box of [...page.querySelectorAll('aside.portable-infobox')]) {
    // The picture on show: the first tab's, when it has tabs (Film, TV series).
    const picture = box.querySelector('.pi-image img, img')
    const name = box.querySelector('.pi-title')?.textContent?.trim() ?? ''
    const facts = [...box.querySelectorAll('.pi-data')].filter((one) => one.querySelector('.pi-data-label') && one.querySelector('.pi-data-value'))
    const kept = page.createElement('div')
    if (picture) {
      const figure = page.createElement('figure')
      figure.append(picture)
      if (name) {
        const caption = page.createElement('figcaption')
        caption.textContent = name
        figure.append(caption)
      }
      kept.append(figure)
    }
    if (facts.length) {
      const table = page.createElement('table')
      table.setAttribute('data-infobox', '')
      for (const one of facts) {
        const row = page.createElement('tr')
        const label = page.createElement('th')
        label.textContent = one.querySelector('.pi-data-label')?.textContent?.trim() ?? ''
        const value = page.createElement('td')
        value.append(...one.querySelector('.pi-data-value')!.childNodes)
        row.append(label, value)
        table.append(row)
      }
      kept.append(table)
    }
    box.replaceWith(kept)
  }
  // A wiki's quote (Fandom's Template:Quote, a div or a table of class "quote"): its words and, on a line of their
  // own, who said them. Read as loose lines, the attribution ("—Albus Dumbledore…") stood as a paragraph of the
  // article; set as a quote with its attribution in it, the reader draws both as one (pdf.css).
  for (const box of [...page.querySelectorAll('div.quote, table.quote, div.pull-quote')]) quoted(page, box)
  unseenOut(page)
  for (const one of [...page.querySelectorAll('span, div, a, i, b, small')].reverse()) if (one.isConnected && !one.closest('pre') && CHROME.test(one.textContent ?? '')) one.remove()
  codeLifted(page)
  statsInLine(page)
}

/** A site's control drawn as words, never the article's: a close mark, a copy button's words, a "View script". */
const CHROME = /^\s*(×|✕|✖|close|dismiss|copy|copied!?|copy code|copy to clipboard|view script)\s*$/i

/** A box that floats over the page when opened: a dialog, a modal, a pop-up, a drawer. */
const FLOATS = /(^|[\s_-])(modal|dialog|popup|pop-up|popover|overlay|lightbox|drawer|backdrop|fixed)([\s_-]|$)/i
const floating = (one: Element): boolean =>
  one.tagName === 'DIALOG' || /^(dialog|alertdialog)$/.test(one.getAttribute('role') ?? '') || one.getAttribute('aria-modal') === 'true' || FLOATS.test(`${one.getAttribute('class') ?? ''} ${one.getAttribute('id') ?? ''}`)

/** Hidden as the page first shows: [hidden], aria-hidden, display:none or visibility:hidden, or a class that hides it on a wide window. */
const unseen = (one: Element): boolean =>
  one.hasAttribute('hidden') ||
  (one.getAttribute('aria-hidden') === 'true' && !/fallback-image/.test(one.getAttribute('class') ?? '')) ||
  /(^|;)\s*(display\s*:\s*none|visibility\s*:\s*hidden)/i.test(one.getAttribute('style') ?? '') ||
  (one.tagName === 'DIALOG' && !one.hasAttribute('open')) ||
  hiddenWide(one.getAttribute('class') ?? '')

/**
 * What the page hides as it opens goes before Readability reads it: a modal's close mark and its words ("Script
 * Preview", read as the article's), a menu folded away, a screen reader's copy. Readability passes over some (an inline
 * display:none) but not a class that hides it ("hidden"). A hidden tab panel holding code is kept, shown: a tool's
 * install line in its "linux" tab is the article's as much as the "brew" one on show. Code in a closed dialog goes with it.
 */
function unseenOut(page: ReturnType<typeof parseHTML>['document']): void {
  // A <template> is never drawn (a site's data for its scripts, Mintlify's whole docs index as words).
  for (const one of [...page.querySelectorAll('template')]) one.remove()
  for (const one of [...page.querySelectorAll('body *')]) {
    if (!one.isConnected || !unseen(one)) continue
    const dialog = floating(one) || !!one.parentElement?.closest('dialog, [role=dialog], [role=alertdialog], [aria-modal=true]')
    if (!dialog && one.querySelector('pre')) {
      for (const name of ['hidden', 'aria-hidden', 'style']) one.removeAttribute(name)
      one.setAttribute('class', (one.getAttribute('class') ?? '').replace(/(^|\s)(hidden|d-none)(?=\s|$)/g, ' '))
      continue
    }
    one.remove()
  }
}

/**
 * Each code block lifted out of the boxes a site draws round it (a frame, a copy button, a tab panel, the tabs over
 * it): Readability judges each box by its class ("overflow-hidden", "scroll" count against it) and by its few words,
 * and dropped a tool's install line with its frame. A box goes when all it holds besides its code is a few words (its
 * tabs' names, a "Copy"); each code block in it stays, named by its tab when it was in one (data-tab, shown over it).
 */
function codeLifted(page: ReturnType<typeof parseHTML>['document']): void {
  const named = (pre: Element): string => {
    const panel = pre.closest('[role=tabpanel]')
    if (!panel) return ''
    const id = panel.getAttribute('id')
    const by = panel.getAttribute('aria-labelledby')
    const tab = (id ? page.querySelector(`[role=tab][aria-controls="${id}"]`) : null) ?? (by ? page.getElementById(by) : null)
    return (tab?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)
  }
  // Its words that are neither code nor a control (a tab's name, a button): none, or the box is the article's own.
  const besides = (box: Element): number => {
    const count = (one: Element): number => (one.textContent ?? '').replace(/\s+/g, '').length
    let words = count(box)
    for (const part of box.querySelectorAll('pre, button, [role=tab], [role=button]')) if (!part.parentElement?.closest('pre, button, [role=tab], [role=button]')) words -= count(part)
    return words
  }
  const lifted = new Set<Element>()
  for (const pre of [...page.querySelectorAll('pre')]) {
    if (pre.parentElement?.closest('pre')) continue
    const tab = named(pre)
    if (tab && !pre.hasAttribute('data-tab')) pre.setAttribute('data-tab', tab)
    let box: Element | null = null
    for (let at = pre.parentElement; at && /^(DIV|SECTION|FIGURE|SPAN)$/.test(at.tagName); at = at.parentElement) {
      if (besides(at) > 0 || at.querySelector('p, h1, h2, h3, h4, h5, h6, img, table, ul, ol, blockquote')) break
      box = at
    }
    if (box) lifted.add(box)
  }
  // The outermost box only, each once: a tab panel's box is inside its tabs' box.
  for (const box of lifted) if (![...lifted].some((other) => other !== box && other.contains(box)) && box.isConnected) {
    const pres = [...box.querySelectorAll('pre')].filter((pre) => !pre.parentElement?.closest('pre'))
    box.replaceWith(...pres)
  }
}

/**
 * A strip of figures (a value over its label, side by side: "4.7K / Stars", "v2.4.1 / Latest release") set as one
 * line, "4.7K stars · v2.4.1 latest release": read as it was, each word stood as a paragraph of its own down the column.
 */
function statsInLine(page: ReturnType<typeof parseHTML>['document']): void {
  const leaves = (cell: Element): string[] => {
    const out: string[] = []
    const walk = (node: Element): void => {
      const kids = [...node.children].filter((one) => (one.textContent ?? '').trim())
      if (!kids.length) return void out.push((node.textContent ?? '').replace(/\s+/g, ' ').trim())
      // Words loose beside the cell's parts: not a value and a label.
      if ([...node.childNodes].some((one) => one.nodeType === 3 && (one.textContent ?? '').trim())) return void out.push('', '', '')
      kids.forEach(walk)
    }
    walk(cell)
    return out
  }
  const short = (words: string): boolean => !!words && words.length <= 32 && words.split(' ').length <= 4
  for (const strip of [...page.querySelectorAll('div, section, ul, dl')].reverse()) {
    if (!strip.isConnected) continue
    const cells = [...strip.children]
    if (cells.length < 2 || cells.length > 8 || strip.querySelector('img, pre, table, h1, h2, h3, h4, h5, h6, svg')) continue
    const pairs = cells.map(leaves)
    if (!pairs.every((pair) => pair.length === 2 && pair.every(short))) continue
    // The value first, its label after, whichever way the site set them; a label of plain words read in lower case.
    const said = pairs.map(([one, two]) => {
      const [value, label] = /\d/.test(two) && !/\d/.test(one) ? [two, one] : [one, two]
      return `${value} ${/^[A-Z][a-z]+( [a-z]+)*$/.test(label) ? label.toLowerCase() : label}`
    })
    const line = page.createElement('p')
    line.textContent = said.join(' · ')
    strip.replaceWith(line)
  }
}

/** A quote's lines (its innermost blocks with words), the last one its attribution when it starts with a dash or follows the words. */
function quoted(page: ReturnType<typeof parseHTML>['document'], box: Element): void {
  const lines = [...box.querySelectorAll('dd, dt, p, td, div')].filter((one) => !one.querySelector('dd, dt, p, td, div') && wordsOf(one))
  if (!lines.length) return
  const quote = page.createElement('blockquote')
  const last = lines.at(-1)!
  const by = lines.length > 1 || DASH.test(last.textContent ?? '') ? last : null
  for (const one of lines) {
    if (one === by) continue
    const words = page.createElement('p')
    words.append(...one.childNodes)
    quote.append(words)
  }
  if (by) quote.append(attribution(page, by))
  box.replaceWith(quote)
}

/** A line that starts with a dash: who said a quote, as "— Name" or "―Name". */
const DASH = /^\s*[—―–]/

/** Who said a quote, as its own line in it: a dash and the words, whatever dash or none the site used. */
function attribution(page: ReturnType<typeof parseHTML>['document'], line: Element): Element {
  const cite = page.createElement('cite')
  cite.append(...line.childNodes)
  const first = [...cite.childNodes].find((node) => (node.textContent ?? '').trim())
  if (first?.nodeType === 3) first.textContent = (first.textContent ?? '').replace(/^\s*[—―–-]\s*/, '')
  cite.prepend('— ')
  return cite
}

/** Why a picture was not kept here: the site would not send it, did not answer, was too slow, or the reading was stopped first. */
export type Missed = { why: 'refused' | 'unreached' | 'slow' | 'stopped' }

/** The line a picture the site did not send becomes, said plainly: a link to it there. */
const MISSED: Record<Missed['why'], string> = {
  refused: 'Picture the site would not send',
  unreached: 'Picture that could not be reached',
  slow: 'Picture the site was too slow to send',
  stopped: 'Picture not brought, as the reading was stopped'
}

/** A line of code set as an element of its own (Shiki's and Prism's `span.line`, a `div` a line), not by a line break. */
const LINE = /(^|\s)(line|code-line|token-line|cm-line|ec-line)(\s|$)/
/** A code block's line numbers and copy buttons, which are not its code. */
const NOT_CODE = /(^|[\s-])(line-?numbers?|linenos|gutter|copy)([\s-]|$)/i

/** A code block's words exactly as written: each line on its own line, every space and indent kept. */
function codeText(pre: Element): string {
  let out = ''
  const walk = (node: Node): void => {
    if (node.nodeType === 3) return void (out += node.textContent ?? '')
    if (node.nodeType !== 1) return
    const one = node as Element
    if (one.tagName === 'BR') return void (out += '\n')
    if (one.getAttribute('aria-hidden') === 'true' || NOT_CODE.test(one.getAttribute('class') ?? '')) return
    const line = /^(DIV|P|LI|TR)$/.test(one.tagName) || LINE.test(one.getAttribute('class') ?? '') || /display\s*:\s*(block|flex)/i.test(one.getAttribute('style') ?? '')
    if (line && out && !out.endsWith('\n')) out += '\n'
    for (const each of [...one.childNodes]) walk(each)
    if (line && !out.endsWith('\n')) out += '\n'
  }
  walk(pre)
  return out.replace(/^\n+|\s+$/g, '')
}

/**
 * Every code block set as its words alone, before the cleaning strips the classes and styles that drew its lines: a
 * site that sets each line as an element of its own (Tailwind's docs, any Shiki page) came through as one long line,
 * and a space held in a span of its own went with the empty spans, so "sm:flex-row sm:items-center" read
 * "sm:flex-rowsm:items-center". Its language, where the page names it, is kept for the reader to colour it by
 * (web-reader.tsx). A block just before it whose every word is in the code is the code's own output, drawn live on
 * the site (Tailwind's "ChitChat" card): it cannot be drawn here, and as loose lines it read as part of the article,
 * so it goes.
 */
function codeAsWritten(clean: ReturnType<typeof parseHTML>['document']): void {
  for (const pre of [...clean.querySelectorAll('pre')]) {
    const parts = [pre, ...pre.querySelectorAll('code')]
    const language = /(?:^|\s)(?:language|lang)-([a-z0-9+#-]+)/i.exec(parts.map((one) => one.getAttribute('class') ?? '').join(' '))?.[1]
      ?? parts.map((one) => one.getAttribute('data-language') || one.getAttribute('data-lang')).find(Boolean)
    const text = codeText(pre)
    const code = clean.createElement('code')
    code.textContent = text
    if (language) code.setAttribute('data-language', language.toLowerCase())
    pre.replaceChildren(code)
    // The live example: the block before the code (or before what holds it), its every run of words found in the code.
    let at: Element = pre
    while (!at.previousElementSibling && at.parentElement && at.parentElement.tagName !== 'BODY') at = at.parentElement
    const before = at.previousElementSibling
    if (!before || !/^(DIV|SECTION|FIGURE)$/.test(before.tagName) || before.querySelector('pre, h1, h2, h3, h4, h5, h6')) continue
    const runs: string[] = []
    const gather = (node: Node): void => {
      if (node.nodeType !== 3) return void [...node.childNodes].forEach(gather)
      const words = (node.textContent ?? '').replace(/\s+/g, ' ').trim()
      if (words) runs.push(words)
    }
    gather(before)
    const flat = text.replace(/\s+/g, ' ')
    if (runs.length && runs.every((words) => flat.includes(words))) before.remove()
  }
}

/**
 * The article cleaned in two steps, so its words show before its pictures come. `html` holds the words, each picture
 * a stand-in marked `data-wait` with the index of its address in `pictures`; `judge` settles one picture as it arrives
 * (the same file twice shows where it came first), giving the HTML that takes its stand-in's place ('' when it goes); `finish` gives the whole article once every
 * picture is settled. `site` is the site's name, `title` the name the article is kept under.
 */
export function cleanInParts(content: string, base: URL, site: string, title = ''): { html: string; pictures: string[]; judge: (at: number, got: Kept | Missed) => string; finish: () => string } {
  const { document: clean } = parseHTML(`<!doctype html><html><body>${content}</body></html>`)
  for (const one of clean.querySelectorAll(DROP)) one.remove()
  // A first heading that only repeats the name the article is kept under (the page's own heading, when its titles said
  // only "Home"): the reader sets the title over the words, so it never shows twice. Readability takes off only a
  // heading that repeats the title it found itself.
  const words = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  const first = clean.querySelector('h1, h2, h3')
  if (words(title) && first && words(first.textContent ?? '') === words(title)) first.remove()
  codeAsWritten(clean)
  // A quote's attribution set as the paragraph after it, or as its own last paragraph ("— Harry's choice…"): moved
  // into it as its own line, so it never reads as a line of the article.
  for (const quote of clean.querySelectorAll('blockquote')) {
    if ([...quote.children].some((one) => one.tagName === 'CITE')) continue
    const inside = quote.lastElementChild
    const after = quote.nextElementSibling
    const by = inside?.tagName === 'P' && quote.children.length > 1 && DASH.test(inside.textContent ?? '') ? inside
      : after?.tagName === 'P' && DASH.test(after.textContent ?? '') && (after.textContent ?? '').length < 200 ? after : null
    if (by) (quote.append(attribution(clean, by)), by.remove())
  }
  // Of each picture's versions, the one a desktop reader sees, read from its sources and classes before they are stripped:
  // a <picture>'s first source a wide window takes, a srcset's sharpest for the column, and nothing a wide window hides.
  for (const one of clean.querySelectorAll('picture')) {
    const source = [...one.querySelectorAll('source[srcset]')].find((each) => wide(each.getAttribute('media')) && /^$|^image\/(webp|avif|png|jpe?g|gif|svg)/.test(each.getAttribute('type') ?? ''))
    one.querySelector('img')?.setAttribute('srcset', source?.getAttribute('srcset') ?? one.querySelector('img')?.getAttribute('srcset') ?? '')
    for (const each of one.querySelectorAll('source')) each.remove()
  }
  for (const one of clean.querySelectorAll('img[srcset]')) {
    const best = sharpest(one.getAttribute('srcset') ?? '')
    if (best) one.setAttribute('src', best)
  }
  for (const one of clean.querySelectorAll('[class]')) if (hiddenWide(one.getAttribute('class') ?? '') && !wordsOf(one) && (one.matches('img') || one.querySelector('img'))) one.remove()
  // A site's own versions side by side (its wide one and its narrow one, a class apart): the widest stays.
  for (const one of clean.querySelectorAll('img')) {
    let next = one.nextSibling
    while (next && next.nodeType === 3 && !next.textContent?.trim()) next = next.nextSibling
    if (next?.nodeType !== 1 || (next as Element).tagName !== 'IMG' || !stem(one.getAttribute('src') ?? '') || stem(one.getAttribute('src') ?? '') !== stem((next as Element).getAttribute('src') ?? '')) continue
    const width = (img: Element): number => Number(img.getAttribute('width')) || 0
    ;(width(next as Element) > width(one) ? one : (next as Element)).remove()
  }
  // A link drawn as a site's button ("Download", "Learn more ↗"): kept only where it reads in a sentence.
  const buttons = new Set([...clean.querySelectorAll('a')].filter((one) => one.hasAttribute('data-cta') || one.getAttribute('role') === 'button' || /(^|[\s_-])(btn|button|cta)($|[\s_-])/i.test(one.getAttribute('class') ?? '')))
  for (const one of clean.querySelectorAll('*')) {
    for (const { name } of [...one.attributes]) {
      // A picture's credit (free-sites.ts creditCommons, marked before the cleaning) is the one mark kept.
      if (/^on|^style$|^class$|^id$|^srcset$|^sizes$|^data-(?!credit$|language$|infobox$|tab$)|^loading$|^role$|^aria-/i.test(name)) one.removeAttribute(name)
    }
  }
  for (const one of clean.querySelectorAll('a[href]')) {
    const to = URL.parse(one.getAttribute('href') ?? '', base)
    if (to && /^https?:$/.test(to.protocol)) one.setAttribute('href', to.href)
    else one.removeAttribute('href')
  }
  // Every picture with an address on the web waits for its file, its place held by a stand-in; one with none goes.
  // Where it stood (a line of words, a link and the link's words) is read now, before the tidying below moves it.
  const pictures: string[] = []
  const stood: { one: Element; line: Element | null; link: Element | null; linkWords: string }[] = []
  for (const one of clean.querySelectorAll('img')) {
    const to = URL.parse(one.getAttribute('src') ?? '', base)
    if (!to || !/^https?:$/.test(to.protocol)) {
      one.remove()
      continue
    }
    const link = one.closest('a')
    stood.push({ one, line: one.closest('p, li, figcaption, td, th, dd, dt, blockquote, h1, h2, h3, h4, h5, h6'), link, linkWords: link ? wordsOf(link) : '' })
    one.setAttribute('data-wait', String(pictures.length))
    one.removeAttribute('src')
    pictures.push(to.href)
  }
  const shown = new Set<string>()
  // One picture settled, with its size known: shown, said as a line, or gone (null).
  const judge = (at: number, got: Kept | Missed): Element | null => {
    const { one, line, link, linkWords } = stood[at]
    one.removeAttribute('data-wait')
    const alt = one.getAttribute('alt')?.trim() ?? ''
    // One on this machine's network goes (kept as ''); one the site did not send stays as a quiet line the app wrote
    // (pdf.css [data-missed]): why it is not here, and what it showed unless the caption under it says so already.
    // Never a link: underlined across the column, it read as the loudest thing on the page, its caption twice.
    if ('why' in got || !got.kept.startsWith('haligtree:')) {
      if (('kept' in got && !got.kept) || !alt) return (one.remove(), null)
      const why = MISSED['why' in got ? got.why : 'refused']
      const caption = words(one.closest('figure')?.querySelector('figcaption')?.textContent ?? '')
      const said = !!caption && (caption.includes(words(alt)) || words(alt).includes(caption))
      // On a line of its own where the picture stood, unless it stood inside a line of words already. A link that
      // held only the picture (to its full size) goes with it: the line is the app's words, not the site's link.
      const away = clean.createElement(line ? 'span' : 'p')
      away.setAttribute('data-missed', '')
      away.textContent = said ? why : `${why}: ${alt}`
      // (The tidying may have unwrapped that link already, its picture standing in its place.)
      const stood = link?.isConnected && !linkWords && link.contains(one) ? link : one
      return (stood.replaceWith(away), away)
    }
    const { kept, size } = got
    const name = URL.parse(pictures[at])?.pathname ?? ''
    // Kept but not a picture a page can show, the same picture again, a logo, or decoration with nothing to say: gone.
    if (!size?.width || !size.height || shown.has(kept)) return (one.remove(), null)
    if (/\b(logo|icon|avatar|background|backdrop)\b/i.test(alt) || (alt && alt.toLowerCase() === site.toLowerCase()) || (!alt && (DECOR.test(name) || size.type === 'svg') && !one.closest('figure'))) return (one.remove(), null)
    // A picture inside a link with words of its own is the link's icon: the words carry the link.
    if (link && linkWords) return (one.remove(), null)
    // Its size as the site means it shown, never more than its file holds (an icon's large file declared at 24px).
    const scale = Math.min(1, (Number(one.getAttribute('width')) || Infinity) / size.width)
    const [w, h] = [size.width * scale, size.height * scale]
    const icon = Math.max(w, h) < ICON
    const strip = !icon && Math.min(w, h) < THIN
    // A small picture that is a link's whole content is a site's button or badge ("Download on the App Store").
    if ((icon || strip) && link) return (one.remove(), null)
    if (strip && !alt) return (one.remove(), null)
    if (icon) {
      // An icon in a sentence stays, at the words' size; on its own it goes.
      if (!line || !wordsOf(line)) return (one.remove(), null)
      one.setAttribute('data-inline', '')
    }
    shown.add(kept)
    one.setAttribute('src', kept)
    // Shown at the size the site gave it (pdf.css lets a width through, never past the column), never past what its
    // file holds; its height follows from its own shape, so a declared height never squeezes it.
    if (!icon && Number(one.getAttribute('width')) > 0) one.setAttribute('width', String(Math.round(w)))
    one.removeAttribute('height')
    return one
  }
  return { html: tidy(clean, buttons), pictures, judge: (at, got) => judge(at, got)?.outerHTML ?? '', finish: () => tidy(clean, buttons) }
}

/** The article's HTML, cleaned at once, every picture fetched first: `keep` keeps a picture here and says its size. */
export async function cleanArticle(content: string, base: URL, site: string, keep: (src: string) => Promise<Kept>, title = ''): Promise<string> {
  const parts = cleanInParts(content, base, site, title)
  const got = await Promise.all(parts.pictures.map(keep))
  got.forEach((one, at) => parts.judge(at, one))
  return parts.finish()
}

/** What is left tidied, with the pictures as they stand (a stand-in counts as one), and its HTML. */
function tidy(clean: ReturnType<typeof parseHTML>['document'], buttons: Set<Element>): string {
  // Links: a block inside one set inline (its arrow then ends its words, never a line of its own); one with no words
  // goes, its picture staying; a button not in a sentence goes.
  for (const one of clean.querySelectorAll('a')) for (const block of one.querySelectorAll('div, p, section, article, header, footer, h1, h2, h3, h4, h5, h6')) block.replaceWith(...block.childNodes, ' ')
  for (const one of clean.querySelectorAll('a')) {
    const block = one.parentElement?.closest('p, li, td, th, dd, blockquote, h1, h2, h3, h4, h5, h6, figcaption')
    if (!wordsOf(one)) one.replaceWith(...one.querySelectorAll('img'))
    else if (buttons.has(one) && (!block || wordsOf(block) === wordsOf(one))) one.remove()
  }
  // A thing drawn from letters (a keyboard of keys, a row of marks): six lines or more of a word or a sign each, gone.
  const sign = (line: Element): boolean => wordsOf(line).length >= 1 && wordsOf(line).length <= 7 && !line.matches('img, table, pre') && !line.querySelector('img, table, pre')
  for (const one of [...clean.querySelectorAll('div, section')].reverse()) {
    const lines = [...one.children]
    if (lines.length >= 6 && lines.filter(sign).length >= lines.length * 0.8) one.remove()
  }
  // A title with nothing after it (a site's closing "Download it free", its buttons gone) introduces nothing: it goes.
  // A heading of more words is a statement of its own (a guarantee, a claim) and stays.
  const last = (): Element | undefined => [...clean.querySelectorAll('p, li, dd, dt, blockquote, pre, table, img, figcaption, h1, h2, h3, h4, h5, h6')].filter((one) => one.matches('img, table') || wordsOf(one)).at(-1)
  for (let end = last(); end?.matches('h1, h2, h3, h4, h5, h6') && (end.textContent ?? '').trim().split(/\s+/).length <= 8; end = last()) end.remove()
  // What is left with nothing in it: a wrapper whose button or icon went, a table's row whose picture went (an
  // infobox's cover held under fair use, free-sites.ts creditCommons), which stood as an empty band. A span or a link holding only a space is the
  // space between two words (Wikipedia sets "Followed&nbsp;by" with its space in a span of its own): its space stays.
  for (const one of [...clean.querySelectorAll('p, div, span, section, figure, picture, header, footer, aside, li, a, tr')].reverse()) {
    if (wordsOf(one) || one.querySelector('img, table, hr, pre')) continue
    if (one.matches('span, a') && one.textContent) one.replaceWith(one.textContent)
    else one.remove()
  }
  // Readability's own wrappers (a page div, the site's article) unwrapped, so the words sit straight in the reader's column.
  let inner = clean.body as unknown as Element
  while (inner.children.length === 1 && /^(div|article|section|main)$/i.test(inner.children[0].tagName) && [...inner.childNodes].every((node) => node.nodeType === 1 || !(node.textContent ?? '').trim())) inner = inner.children[0]
  return inner.innerHTML
}
