const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

const debounce = (f, wait, immediate) => {
    let timeout
    return (...args) => {
        const later = () => {
            timeout = null
            if (!immediate) f(...args)
        }
        const callNow = immediate && !timeout
        if (timeout) clearTimeout(timeout)
        timeout = setTimeout(later, wait)
        if (callNow) f(...args)
    }
}

const lerp = (min, max, x) => x * (max - min) + min
const easeOutQuad = x => 1 - (1 - x) * (1 - x)
const animate = (a, b, duration, ease, render) => new Promise(resolve => {
    let start
    const step = now => {
        start ??= now
        const fraction = Math.min(1, (now - start) / duration)
        render(lerp(a, b, ease(fraction)))
        if (fraction < 1) requestAnimationFrame(step)
        else resolve()
    }
    requestAnimationFrame(step)
})

// collapsed range doesn't return client rects sometimes (or always?)
// try make get a non-collapsed range or element
const uncollapse = range => {
    if (!range?.collapsed) return range
    const { endOffset, endContainer } = range
    if (endContainer.nodeType === 1) {
        const node = endContainer.childNodes[endOffset]
        if (node?.nodeType === 1) return node
        return endContainer
    }
    if (endOffset + 1 < endContainer.length) range.setEnd(endContainer, endOffset + 1)
    else if (endOffset > 1) range.setStart(endContainer, endOffset - 1)
    else return endContainer.parentNode
    return range
}

const makeRange = (doc, node, start, end = start) => {
    const range = doc.createRange()
    range.setStart(node, start)
    range.setEnd(node, end)
    return range
}

// use binary search to find an offset value in a text node
const bisectNode = (doc, node, cb, start = 0, end = node.nodeValue.length) => {
    if (end - start === 1) {
        const result = cb(makeRange(doc, node, start), makeRange(doc, node, end))
        return result < 0 ? start : end
    }
    const mid = Math.floor(start + (end - start) / 2)
    const result = cb(makeRange(doc, node, start, mid), makeRange(doc, node, mid, end))
    return result < 0 ? bisectNode(doc, node, cb, start, mid)
        : result > 0 ? bisectNode(doc, node, cb, mid, end) : mid
}

const { SHOW_ELEMENT, SHOW_TEXT, SHOW_CDATA_SECTION,
    FILTER_ACCEPT, FILTER_REJECT, FILTER_SKIP } = NodeFilter

const filter = SHOW_ELEMENT | SHOW_TEXT | SHOW_CDATA_SECTION

// needed cause there seems to be a bug in `getBoundingClientRect()` in Firefox
// where it fails to include rects that have zero width and non-zero height
// (CSSOM spec says "rectangles [...] of which the height or width is not zero")
// which makes the visible range include an extra space at column boundaries
const getBoundingClientRect = target => {
    let top = Infinity, right = -Infinity, left = Infinity, bottom = -Infinity
    for (const rect of target.getClientRects()) {
        left = Math.min(left, rect.left)
        top = Math.min(top, rect.top)
        right = Math.max(right, rect.right)
        bottom = Math.max(bottom, rect.bottom)
    }
    return new DOMRect(left, top, right - left, bottom - top)
}

const getVisibleRange = (doc, start, end, mapRect) => {
    // first get all visible nodes
    const acceptNode = node => {
        const name = node.localName?.toLowerCase()
        // ignore all scripts, styles, and their children
        if (name === 'script' || name === 'style') return FILTER_REJECT
        if (node.nodeType === 1) {
            const { left, right } = mapRect(node.getBoundingClientRect())
            // no need to check child nodes if it's completely out of view
            if (right < start || left > end) return FILTER_REJECT
            // elements must be completely in view to be considered visible
            // because you can't specify offsets for elements
            if (left >= start && right <= end) return FILTER_ACCEPT
            // TODO: it should probably allow elements that do not contain text
            // because they can exceed the whole viewport in both directions
            // especially in scrolled mode
        } else {
            // ignore empty text nodes
            if (!node.nodeValue?.trim()) return FILTER_SKIP
            // create range to get rect
            const range = doc.createRange()
            range.selectNodeContents(node)
            const { left, right } = mapRect(range.getBoundingClientRect())
            // it's visible if any part of it is in view
            if (right >= start && left <= end) return FILTER_ACCEPT
        }
        return FILTER_SKIP
    }
    const walker = doc.createTreeWalker(doc.body, filter, { acceptNode })
    const nodes = []
    for (let node = walker.nextNode(); node; node = walker.nextNode())
        nodes.push(node)

    // we're only interested in the first and last visible nodes
    const from = nodes[0] ?? doc.body
    const to = nodes[nodes.length - 1] ?? from

    // find the offset at which visibility changes
    const startOffset = from.nodeType === 1 ? 0
        : bisectNode(doc, from, (a, b) => {
            const p = mapRect(getBoundingClientRect(a))
            const q = mapRect(getBoundingClientRect(b))
            if (p.right < start && q.left > start) return 0
            return q.left > start ? -1 : 1
        })
    const endOffset = to.nodeType === 1 ? 0
        : bisectNode(doc, to, (a, b) => {
            const p = mapRect(getBoundingClientRect(a))
            const q = mapRect(getBoundingClientRect(b))
            if (p.right < end && q.left > end) return 0
            return q.left > end ? -1 : 1
        })

    const range = doc.createRange()
    range.setStart(from, startOffset)
    range.setEnd(to, endOffset)
    return range
}

const selectionIsBackward = sel => {
    const range = document.createRange()
    range.setStart(sel.anchorNode, sel.anchorOffset)
    range.setEnd(sel.focusNode, sel.focusOffset)
    return range.collapsed
}

const setSelectionTo = (target, collapse) => {
    let range
    if (target.startContainer) range = target.cloneRange()
    else if (target.nodeType) {
        range = document.createRange()
        range.selectNode(target)
    }
    if (range) {
        const sel = range.startContainer.ownerDocument.defaultView.getSelection()
        sel.removeAllRanges()
        if (collapse === -1) range.collapse(true)
        else if (collapse === 1) range.collapse()
        sel.addRange(range)
    }
}

const getDirection = doc => {
    const { defaultView } = doc
    const { writingMode, direction } = defaultView.getComputedStyle(doc.body)
    const vertical = writingMode === 'vertical-rl'
        || writingMode === 'vertical-lr'
    const rtl = doc.body.dir === 'rtl'
        || direction === 'rtl'
        || doc.documentElement.dir === 'rtl'
    return { vertical, rtl }
}

const getBackground = doc => {
    const bodyStyle = doc.defaultView.getComputedStyle(doc.body)
    return bodyStyle.backgroundColor === 'rgba(0, 0, 0, 0)'
        && bodyStyle.backgroundImage === 'none'
        ? doc.defaultView.getComputedStyle(doc.documentElement).background
        : bodyStyle.background
}

const makeMarginals = (length, part) => Array.from({ length }, () => {
    const div = document.createElement('div')
    const child = document.createElement('div')
    div.append(child)
    child.setAttribute('part', part)
    return div
})

const setStylesImportant = (el, styles) => {
    const { style } = el
    for (const [k, v] of Object.entries(styles)) style.setProperty(k, v, 'important')
}

class View {
    #observer = new ResizeObserver(() => this.expand())
    #element = document.createElement('div')
    #iframe = document.createElement('iframe')
    #contentRange = document.createRange()
    #overlayer
    #vertical = false
    #rtl = false
    #column = true
    #size
    #layout = {}
    constructor({ container, onExpand, lead }) {
        this.container = container
        this.onExpand = onExpand
        // Haligtree: whether this section starts on the right page of a spread (one blank column before it), asked
        // with each layout; see Paginator.leadOf.
        this.leadOf = lead
        this.lead = 0
        this.#iframe.setAttribute('part', 'filter')
        this.#element.append(this.#iframe)
        Object.assign(this.#element.style, {
            boxSizing: 'content-box',
            position: 'relative',
            overflow: 'hidden',
            flex: '0 0 auto',
            width: '100%', height: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
        })
        Object.assign(this.#iframe.style, {
            overflow: 'hidden',
            border: '0',
            display: 'none',
            width: '100%', height: '100%',
        })
        // `allow-scripts` is needed for events because of WebKit bug
        // https://bugs.webkit.org/show_bug.cgi?id=218086
        this.#iframe.setAttribute('sandbox', 'allow-same-origin allow-scripts')
        this.#iframe.setAttribute('scrolling', 'no')
    }
    get element() {
        return this.#element
    }
    get document() {
        return this.#iframe.contentDocument
    }
    async load(src, afterLoad, beforeRender) {
        if (typeof src !== 'string') throw new Error(`${src} is not string`)
        return new Promise(resolve => {
            this.#iframe.addEventListener('load', () => {
                const doc = this.document
                // Haligtree: one blank column before the section when it starts on the right page: a box before the
                // body's first, breaking to the next column. Drawn by the style, never put in the book's own page,
                // so every place in it (its CFI) stays the same.
                const leadStyle = doc.createElement('style')
                leadStyle.textContent = 'html[data-foliate-lead] > body::before { content: ""; display: block !important; height: 1px; margin: 0; break-after: column !important; }'
                ;(doc.head ?? doc.documentElement).append(leadStyle)
                afterLoad?.(doc)

                // it needs to be visible for Firefox to get computed style
                this.#iframe.style.display = 'block'
                const { vertical, rtl } = getDirection(doc)
                this.docBackground = getBackground(doc)
                doc.body.style.background = 'none'
                const background = this.docBackground
                this.#iframe.style.display = 'none'

                this.#vertical = vertical
                this.#rtl = rtl

                this.#contentRange.selectNodeContents(doc.body)
                const layout = beforeRender?.({ vertical, rtl, background })
                this.#iframe.style.display = 'block'
                this.render(layout)
                this.#observer.observe(doc.body)

                // the resize observer above doesn't work in Firefox
                // (see https://bugzilla.mozilla.org/show_bug.cgi?id=1832939)
                // until the bug is fixed we can at least account for font load
                doc.fonts.ready.then(() => this.expand())

                resolve()
            }, { once: true })
            this.#iframe.src = src
        })
    }
    render(layout) {
        // Haligtree: a page being let go of (its body already gone) is not laid out; a resize can reach it mid-change.
        if (!layout || !this.document?.body) return
        this.#column = layout.flow !== 'scrolled'
        this.#layout = layout
        this.#pageUnits(layout)
        if (this.#column) this.columnize(layout)
        else this.scrolled(layout)
    }
    /**
     * Haligtree: a book's vw and vh are its page's, as they are on a reader's screen: the book's style reads them
     * from `--hal-vw` and `--hal-vh` (Paginator.open), set here with every layout. Cut into sheets, a page is a sheet's
     * words (its height less its margins); paged, a column. Baked in as pixels when the style was first read, a cover
     * set 98vh tall took the size of whatever was laid out then (the whole desk before the first sheet was measured)
     * and stayed so: taller than its sheet, it ran on into a second, and the picture was drawn cut off at its top.
     */
    #pageUnits({ flow, width, height, margin, columnWidth, divisor, sheetGap }) {
        const doc = this.document
        const sheets = flow === 'scrolled' && sheetGap != null && height > margin * 2
        const w = flow === 'scrolled' ? columnWidth : width / (divisor || 1)
        const h = sheets ? height - margin * 2 : flow === 'scrolled' ? innerHeight : height
        if (w > 0) doc.documentElement.style.setProperty('--hal-vw', `${w / 100}px`)
        if (h > 0) doc.documentElement.style.setProperty('--hal-vh', `${h / 100}px`)
    }
    scrolled({ margin, gap, columnWidth, height, sheetGap }) {
        const vertical = this.#vertical
        const doc = this.document
        this.lead = 0
        doc.documentElement.removeAttribute('data-foliate-lead')
        // Haligtree: scrolled, the chapter is cut into sheets as the PDF reader's pages are: its words run in rows a
        // sheet tall less its margins (CSS columns that wrap down the page), each row a sheet, the room between two rows
        // the margins below and above and the desk's gap between the sheets. No line is ever cut by a sheet's edge, and a
        // break the book asks for (a cover, a new part) starts a sheet of its own. The paper is drawn behind, per sheet.
        const sheets = !vertical && height > margin * 2
        setStylesImportant(doc.documentElement, {
            'box-sizing': 'border-box',
            'padding': vertical ? `${margin*1.5}px ${gap}px` : sheets ? `${margin}px ${gap}px` : `0 ${gap}px`,
            'column-width': 'auto',
            'column-count': sheets ? '1' : 'auto',
            'column-gap': '0',
            'column-fill': 'auto',
            'column-height': sheets ? `${height - margin * 2}px` : 'auto',
            'column-wrap': sheets ? 'wrap' : 'nowrap',
            'row-gap': sheets ? `${sheetGap + margin * 2}px` : 'normal',
            'background': 'transparent',
            'height': 'auto',
            'width': 'auto',
        })
        setStylesImportant(doc.body, {
            [vertical ? 'max-height' : 'max-width']: `${columnWidth}px`,
            'margin': 'auto',
        })
        this.setImageSize()
        this.expand()
    }
    columnize({ width, height, margin, gap, columnWidth, divisor }) {
        const vertical = this.#vertical
        this.#size = vertical ? height : width

        const doc = this.document
        this.lead = !vertical && !this.#rtl && divisor === 2 && this.leadOf?.() ? 1 : 0
        doc.documentElement.toggleAttribute('data-foliate-lead', !!this.lead)
        doc.documentElement.style.removeProperty('background')
        setStylesImportant(doc.documentElement, {
            'box-sizing': 'border-box',
            'column-height': 'auto',
            'column-wrap': 'nowrap',
            'column-count': 'auto',
            'row-gap': 'normal',
            'column-width': `${Math.trunc(columnWidth)}px`,
            'column-gap': vertical ? `${margin}px` : `${gap}px`,
            'column-fill': 'auto',
            ...(vertical
                ? { 'width': `${width}px` }
                : { 'height': `${height}px` }),
            'padding': vertical ? `${margin / 2}px ${gap}px` : `0 ${gap / 2}px`,
            'overflow': 'hidden',
            // force wrap long words
            'overflow-wrap': 'break-word',
            // reset some potentially problematic props
            'position': 'static', 'border': '0', 'margin': '0',
            'max-height': 'none', 'max-width': 'none',
            'min-height': 'none', 'min-width': 'none',
            // fix glyph clipping in WebKit
            '-webkit-line-box-contain': 'block glyphs replaced',
        })
        setStylesImportant(doc.body, {
            'max-height': 'none',
            'max-width': 'none',
            'margin': '0',
        })
        this.setImageSize()
        this.expand()
    }
    setImageSize() {
        const { width, height, margin } = this.#layout
        const vertical = this.#vertical
        const doc = this.document
        for (const el of doc.body.querySelectorAll('img, svg, video')) {
            // preserve max size if they are already set
            const { maxHeight, maxWidth } = doc.defaultView.getComputedStyle(el)
            setStylesImportant(el, {
                'max-height': vertical
                    ? (maxHeight !== 'none' && maxHeight !== '0px' ? maxHeight : '100%')
                    : `${height - margin * 2}px`,
                'max-width': vertical
                    ? `${width - margin * 2}px`
                    : (maxWidth !== 'none' && maxWidth !== '0px' ? maxWidth : '100%'),
                'object-fit': 'contain',
                'page-break-inside': 'avoid',
                'break-inside': 'avoid',
                'box-sizing': 'border-box',
            })
        }
    }
    expand() {
        const { documentElement } = this.document
        if (this.#column) {
            const side = this.#vertical ? 'height' : 'width'
            const otherSide = this.#vertical ? 'width' : 'height'
            const contentSize = this.#contentSize()
            const pageCount = Math.ceil(contentSize / this.#size)
            const expandedSize = pageCount * this.#size
            this.#element.style.padding = '0'
            this.#iframe.style[side] = `${expandedSize}px`
            this.#element.style[side] = `${expandedSize + this.#size * 2}px`
            this.#iframe.style[otherSide] = '100%'
            this.#element.style[otherSide] = '100%'
            documentElement.style[side] = `${this.#size}px`
            if (this.#overlayer) {
                this.#overlayer.element.style.margin = '0'
                this.#overlayer.element.style.left = this.#vertical ? '0' : `${this.#size}px`
                this.#overlayer.element.style.top = this.#vertical ? `${this.#size}px` : '0'
                this.#overlayer.element.style[side] = `${expandedSize}px`
                this.#overlayer.redraw()
            }
        } else {
            const side = this.#vertical ? 'width' : 'height'
            const otherSide = this.#vertical ? 'height' : 'width'
            const contentSize = documentElement.getBoundingClientRect()[side]
            const { margin, gap, sheetGap, height } = this.#layout
            // Haligtree: cut into sheets, the chapter is as many sheets as hold something drawn: the room under a
            // picture a sheet tall (its line's descent, a closing margin) ran on into a blank sheet of its own.
            const expandedSize = sheetGap != null ? this.#sheetsDrawn(height + sheetGap, margin) * (height + sheetGap) - sheetGap : contentSize
            // Haligtree: cut into sheets, the margins are inside each sheet (the page's own padding and row gaps).
            const padding = this.#vertical ? `0 ${gap}px` : sheetGap != null ? '0' : `${margin}px 0`
            this.#element.style.padding = padding
            // Haligtree: the page sits at the top of its chapter. Taller than the chapter's sheets (room below the
            // last thing drawn, cut off by the chapter's edge), it was centred in it and drawn that much too high:
            // a cover's top went above its sheet and the room under it left an empty page.
            this.#element.style.alignItems = sheetGap != null ? 'flex-start' : 'center'
            this.#iframe.style[side] = `${Math.max(expandedSize, contentSize)}px`
            this.#element.style[side] = `${expandedSize}px`
            this.#iframe.style[otherSide] = '100%'
            this.#element.style[otherSide] = '100%'
            if (this.#overlayer) {
                this.#overlayer.element.style.margin = padding
                this.#overlayer.element.style.left = '0'
                this.#overlayer.element.style.top = '0'
                this.#overlayer.element.style[side] = `${expandedSize}px`
                this.#overlayer.redraw()
            }
        }
        this.onExpand()
    }
    /** Haligtree, scrolled into sheets: how many sheets hold a box that is drawn (a width and a height), to the last. */
    #sheetsDrawn(pitch, margin) {
        // Only what is drawn counts: words and pictures, never the box around them, whose end (a picture's line
        // running a few pixels past the sheet, a closing margin) was carried onto a sheet of its own and left it blank.
        const doc = this.document
        const top = doc.documentElement.getBoundingClientRect().top
        let last = 0
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: node =>
            node.nodeType === 3 ? (node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
            : /^(img|svg|video|canvas|hr|math)$/i.test(node.localName) ? NodeFilter.FILTER_ACCEPT
            : /^(script|style)$/i.test(node.localName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP })
        const range = doc.createRange()
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const rects = node.nodeType === 3 ? (range.selectNodeContents(node), range.getClientRects()) : node.getClientRects()
            for (const rect of rects) if (rect.width > 0 && rect.height > 0) last = Math.max(last, rect.top - top)
        }
        return Math.max(1, Math.floor(Math.max(0, last - margin + 1) / pitch) + 1)
    }
    /** Haligtree: how many columns (pages) the section fills, its blank first one included, as it is laid out now. */
    get slots() {
        const doc = this.document
        if (!this.#column || !doc?.body || !this.#size) return 0
        const column = this.#size / (this.#layout.divisor || 1)
        return Math.max(1, Math.ceil(this.#contentSize() / column - 0.01))
    }
    /**
     * How far the section's content reaches along the pages. Haligtree: for left-to-right pages, measured by what is
     * drawn (boxes with a width and a height): the white space after a picture ran on into an empty column of its own,
     * a blank page after a book's cover.
     */
    #contentSize() {
        const side = this.#vertical ? 'height' : 'width'
        const rootRect = this.document.documentElement.getBoundingClientRect()
        if (!this.#vertical && !this.#rtl) {
            let end = -Infinity
            for (const rect of this.#contentRange.getClientRects())
                if (rect.width > 0 && rect.height > 0 && rect.right > end) end = rect.right
            if (end > -Infinity) return end - rootRect.left
        }
        const contentRect = this.#contentRange.getBoundingClientRect()
        // offset caused by column break at the start of the page
        // which seem to be supported only by WebKit and only for horizontal writing
        const contentStart = this.#vertical ? 0
            : this.#rtl ? rootRect.right - contentRect.right : contentRect.left - rootRect.left
        return contentStart + contentRect[side]
    }
    set overlayer(overlayer) {
        this.#overlayer = overlayer
        this.#element.append(overlayer.element)
    }
    get overlayer() {
        return this.#overlayer
    }
    destroy() {
        if (this.document) this.#observer.unobserve(this.document.body)
    }
}

// NOTE: everything here assumes the so-called "negative scroll type" for RTL
export class Paginator extends HTMLElement {
    static observedAttributes = [
        'flow', 'gap', 'margin',
        'max-inline-size', 'max-block-size', 'max-column-count', 'min-inline-size',
    ]
    #root = this.attachShadow({ mode: 'closed' })
    #observer = new ResizeObserver(() => this.render())
    #top
    #background
    #container
    #header
    #footer
    #view
    #vertical = false
    #rtl = false
    #margin = 0
    #index = -1
    #anchor = 0 // anchor view to a fraction (0-1), Range, or Element
    #justAnchored = false
    #anchoredAt = 0
    #locked = false // while true, prevent any further navigation
    #styles
    #styleMap = new WeakMap()
    #mediaQuery = matchMedia('(prefers-color-scheme: dark)')
    #mediaQueryListener
    #scrollBounds
    #touchState
    #touchScrolled
    #lastVisibleRange
    // Haligtree: two pages packed as a printed book (and Apple Books) packs them. A section that starts on a spread's
    // right page is laid out with one blank column first (`leadOf`, told by the reader once it has counted the book's
    // pages); the half of a spread a section leaves empty shows its neighbour's page there, in a second frame (`#side`):
    // the previous section's last page on the left, or the next one's first page on the right.
    leadOf = () => 0
    #layoutNow
    #side = null
    #sideAsked = 0
    // Haligtree: scrolled, the book reads as one long page, as a PDF scrolls: the chapters before and after the open
    // one are laid out above and below it (`#above`, `#below`), and the one read becomes the open one as it reaches the
    // top of the screen, so nothing ever stops at a chapter's end. Each holds { view, index }.
    #above = null
    #below = null
    #baseWas = 0
    // Haligtree, scrolled: the desk's inset round the sheets, each sheet's height, and the gap between two.
    #inset = 0
    #sheet = 0
    #sheetGap = 12
    #flowAsked = 0
    #spreadWas = ''
    #gliding = false
    constructor() {
        super()
        this.#root.innerHTML = `<style>
        :host {
            display: block;
            container-type: size;
        }
        :host, #top {
            box-sizing: border-box;
            position: relative;
            overflow: hidden;
            width: 100%;
            height: 100%;
        }
        #top {
            --_gap: 7%;
            --_margin: 48px;
            --_max-inline-size: 720px;
            --_max-block-size: 1440px;
            --_max-column-count: 2;
            --_max-column-count-portrait: 1;
            --_max-column-count-spread: var(--_max-column-count);
            --_half-gap: calc(var(--_gap) / 2);
            --_max-width: calc(var(--_max-inline-size) * var(--_max-column-count-spread));
            --_max-height: var(--_max-block-size);
            display: grid;
            grid-template-columns:
                minmax(var(--_half-gap), 1fr)
                var(--_half-gap)
                minmax(0, calc(var(--_max-width) - var(--_gap)))
                var(--_half-gap)
                minmax(var(--_half-gap), 1fr);
            grid-template-rows:
                minmax(var(--_margin), 1fr)
                minmax(0, var(--_max-height))
                minmax(var(--_margin), 1fr);
            &.vertical {
                --_max-column-count-spread: var(--_max-column-count-portrait);
                --_max-width: var(--_max-block-size);
                --_max-height: calc(var(--_max-inline-size) * var(--_max-column-count-spread));
            }
            @container (orientation: portrait) {
                & {
                    --_max-column-count-spread: var(--_max-column-count-portrait);
                }
                &.vertical {
                    --_max-column-count-spread: var(--_max-column-count);
                }
            }
        }
        #background {
            grid-column: 1 / -1;
            grid-row: 1 / -1;
        }
        #container {
            grid-column: 2 / 5;
            grid-row: 2;
            overflow: hidden;
            position: relative;
        }
        :host([flow="scrolled"]) #container {
            grid-column: 1 / -1;
            grid-row: 1 / -1;
            overflow: auto;
            /* Haligtree: the sheets lie on the desk as the PDF reader's pages do (pdf.css .pdf-reader-scroll): the
               reader's own inset round them, and room for the scrollbar kept from the start. */
            box-sizing: border-box;
            padding: var(--mf-reader-inset, 24px);
            scrollbar-gutter: stable;
            /* Haligtree: the chapters laid out above keep the page read still by one hand only (#neighbourGrew):
               the browser's own anchoring corrected the same growth a second time and the page jumped. */
            overflow-anchor: none;
        }
        #header {
            grid-column: 3 / 4;
            grid-row: 1;
        }
        #footer {
            grid-column: 3 / 4;
            grid-row: 3;
            align-self: end;
        }
        #header, #footer {
            display: grid;
            height: var(--_margin);
        }
        :is(#header, #footer) > * {
            display: flex;
            align-items: center;
            min-width: 0;
        }
        :is(#header, #footer) > * > * {
            width: 100%;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
            text-align: center;
            font-size: .75em;
            opacity: .6;
        }
        </style>
        <div id="top">
            <div id="background" part="filter"></div>
            <div id="header"></div>
            <div id="container" part="container"></div>
            <div id="footer"></div>
        </div>
        `

        this.#top = this.#root.getElementById('top')
        this.#background = this.#root.getElementById('background')
        this.#container = this.#root.getElementById('container')
        this.#header = this.#root.getElementById('header')
        this.#footer = this.#root.getElementById('footer')

        this.#observer.observe(this.#container)
        this.#container.addEventListener('scroll', () => {
            this.#promote()
            this.dispatchEvent(new Event('scroll'))
            // Scrolled, the page read is told as it changes (the place itself is told once the scroll rests).
            if (this.scrolled) {
                const { index, page } = this.spread
                if (`${index}:${page}` !== this.#spreadWas) (this.#spreadWas = `${index}:${page}`, this.dispatchEvent(new CustomEvent('spread')))
            }
        })
        this.#container.addEventListener('scroll', debounce(() => {
            // A scroll that settles after the book is closed (its chapter let go) has no place left to tell.
            if (this.scrolled && this.#view) {
                // Haligtree: only the echo of a scroll made to a place is let pass; a scroll the reader made since (the
                // place left behind) moves the anchor, so a chapter that grows keeps the reader where they are now, not
                // where they were sent to.
                const echo = this.#justAnchored && Math.abs(this.containerPosition - this.#anchoredAt) < 2
                this.#justAnchored = false
                if (!echo) this.#afterScroll('scroll')
            }
        }, 250))

        const opts = { passive: false }
        this.addEventListener('touchstart', this.#onTouchStart.bind(this), opts)
        this.addEventListener('touchmove', this.#onTouchMove.bind(this), opts)
        this.addEventListener('touchend', this.#onTouchEnd.bind(this))
        this.addEventListener('load', ({ detail: { doc, side } }) => {
            if (side) return
            doc.addEventListener('touchstart', this.#onTouchStart.bind(this), opts)
            doc.addEventListener('touchmove', this.#onTouchMove.bind(this), opts)
            doc.addEventListener('touchend', this.#onTouchEnd.bind(this))
        })

        this.addEventListener('relocate', ({ detail }) => {
            if (detail.reason === 'selection') setSelectionTo(this.#anchor, 0)
            else if (detail.reason === 'navigation') {
                if (this.#anchor === 1) setSelectionTo(detail.range, 1)
                else if (typeof this.#anchor === 'number')
                    setSelectionTo(detail.range, -1)
                else setSelectionTo(this.#anchor, -1)
            }
        })
        const checkPointerSelection = debounce((range, sel) => {
            if (!sel.rangeCount) return
            const selRange = sel.getRangeAt(0)
            const backward = selectionIsBackward(sel)
            if (backward && selRange.compareBoundaryPoints(Range.START_TO_START, range) < 0)
                this.prev()
            else if (!backward && selRange.compareBoundaryPoints(Range.END_TO_END, range) > 0)
                this.next()
        }, 700)
        this.addEventListener('load', ({ detail: { doc, side } }) => {
            if (side) return
            let isPointerSelecting = false
            doc.addEventListener('pointerdown', () => isPointerSelecting = true)
            doc.addEventListener('pointerup', () => isPointerSelecting = false)
            let isKeyboardSelecting = false
            doc.addEventListener('keydown', () => isKeyboardSelecting = true)
            doc.addEventListener('keyup', () => isKeyboardSelecting = false)
            doc.addEventListener('selectionchange', () => {
                if (this.scrolled) return
                const range = this.#lastVisibleRange
                if (!range) return
                const sel = doc.getSelection()
                if (!sel.rangeCount) return
                if (isPointerSelecting && sel.type === 'Range')
                    checkPointerSelection(range, sel)
                else if (isKeyboardSelecting) {
                    const selRange = sel.getRangeAt(0).cloneRange()
                    const backward = selectionIsBackward(sel)
                    if (!backward) selRange.collapse()
                    this.#scrollToAnchor(selRange)
                }
            })
            doc.addEventListener('focusin', e => this.scrolled ? null :
                // NOTE: `requestAnimationFrame` is needed in WebKit
                requestAnimationFrame(() => this.#scrollToAnchor(e.target)))
        })

        this.#mediaQueryListener = () => {
            if (!this.#view) return
            this.#replaceBackground(this.#view.docBackground, this.columnCount)
        }
        this.#mediaQuery.addEventListener('change', this.#mediaQueryListener)
    }
    attributeChangedCallback(name, _, value) {
        switch (name) {
            case 'flow':
                this.render()
                break
            case 'gap':
            case 'margin':
            case 'max-block-size':
            case 'max-column-count':
                this.#top.style.setProperty('--_' + name, value)
                this.render()
                break
            case 'max-inline-size':
            case 'min-inline-size':
                // needs explicit `render()` as it doesn't necessarily resize
                this.#top.style.setProperty('--_' + name, value)
                this.render()
                break
        }
    }
    open(book) {
        this.bookDir = book.dir
        this.sections = book.sections
        book.transformTarget?.addEventListener('data', ({ detail }) => {
            const html = /^(application\/xhtml\+xml|text\/html)$/.test(detail.type)
            if (detail.type !== 'text/css' && !html) return
            // Haligtree: a book's vw and vh are its page's, not the window's or the frame's (a frame as tall as its
            // chapter made a 98vh cover taller than itself). They follow the page as it is laid out now, through the
            // sizes View sets with each layout (`#pageUnits`); a media query cannot read those, so there they are
            // the page's size at the time.
            const page = this.#container.getBoundingClientRect()
            const w = page.width ? page.width / (this.columnCount || 1) : innerWidth
            const h = this.scrolled && this.#sheet ? this.#sheet - this.#margin * 2 : page.height || innerHeight
            const units = (css, px) => css
                .replace(/(\d*\.?\d+)vw\b/gi, (_, d) => px ? parseFloat(d) * w / 100 + 'px' : `calc(${d} * var(--hal-vw, 1vw))`)
                .replace(/(\d*\.?\d+)vh\b/gi, (_, d) => px ? parseFloat(d) * h / 100 + 'px' : `calc(${d} * var(--hal-vh, 1vh))`)
            const sheet = css => units(css.replace(/@(media|container)[^{]*/gi, query => units(query, true)))
            // A chapter's own styles too (a style attribute, a <style> in its head), where a cover is often sized.
            if (html) {
                detail.data = Promise.resolve(detail.data).then(data => typeof data !== 'string' || !/\dv[wh]\b/i.test(data) ? data : data
                    .replace(/(\sstyle\s*=\s*)(["'])(.*?)\2/gis, (_, at, q, css) => at + q + units(css) + q)
                    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, open, css, close) => open + sheet(css) + close))
                return
            }
            detail.data = Promise.resolve(detail.data).then(data => sheet(data
                // unprefix as most of the props are (only) supported unprefixed
                .replace(/(?<=[{\s;])-epub-/gi, ''))
                // `page-break-*` unsupported in columns; replace with `column-break-*`
                .replace(/page-break-(after|before|inside)\s*:/gi, (_, x) =>
                    `-webkit-column-break-${x}:`)
                .replace(/break-(after|before|inside)\s*:\s*(avoid-)?page/gi, (_, x, y) =>
                    `break-${x}: ${y ?? ''}column`))
        })
    }
    #createView(index) {
        if (this.#view) {
            this.#view.destroy()
            this.#container.removeChild(this.#view.element)
        }
        this.#view = new View({
            container: this,
            // Haligtree: the page marks (and the room after the book's last page) follow the chapter's new height first.
            onExpand: () => (this.#markPages(), this.#scrollToAnchor(this.#anchor)),
            lead: () => this.leadOf(index),
        })
        this.#container.append(this.#view.element)
        return this.#view
    }
    #replaceBackground(background, columnCount) {
        const doc = this.#view?.document
        if (!doc) return
        const htmlStyle = doc.defaultView.getComputedStyle(doc.documentElement)
        const themeBgColor = htmlStyle.getPropertyValue('--theme-bg-color')
        if (background && themeBgColor) {
            const parsedBackground = background.split(/\s(?=(?:url|rgb|hsl|#[0-9a-fA-F]{3,6}))/)
            parsedBackground[0] = themeBgColor
            background = parsedBackground.join(' ')
        }
        if (/cover.*fixed|fixed.*cover/.test(background)) {
            background = background.replace('cover', 'auto 100%').replace('fixed', '')
        }
        this.#background.innerHTML = ''
        this.#background.style.display = 'grid'
        this.#background.style.gridTemplateColumns = `repeat(${columnCount}, 1fr)`
        for (let i = 0; i < columnCount; i++) {
            const column = document.createElement('div')
            column.style.background = background
            column.style.width = '100%'
            column.style.height = '100%'
            this.#background.appendChild(column)
        }
    }
    #beforeRender({ vertical, rtl, background }) {
        this.#vertical = vertical
        this.#rtl = rtl
        this.#top.classList.toggle('vertical', vertical)

        const { width, height } = this.#container.getBoundingClientRect()
        const size = vertical ? height : width

        const style = getComputedStyle(this.#top)
        const maxInlineSize = parseFloat(style.getPropertyValue('--_max-inline-size'))
        const maxColumnCount = parseInt(style.getPropertyValue('--_max-column-count-spread'))
        const margin = parseFloat(style.getPropertyValue('--_margin'))
        this.#margin = margin

        const g = parseFloat(style.getPropertyValue('--_gap')) / 100
        // The gap will be a percentage of the #container, not the whole view.
        // This means the outer padding will be bigger than the column gap. Let
        // `a` be the gap percentage. The actual percentage for the column gap
        // will be (1 - a) * a. Let us call this `b`.
        //
        // To make them the same, we start by shrinking the outer padding
        // setting to `b`, but keep the column gap setting the same at `a`. Then
        // the actual size for the column gap will be (1 - b) * a. Repeating the
        // process again and again, we get the sequence
        //     x₁ = (1 - b) * a
        //     x₂ = (1 - x₁) * a
        //     ...
        // which converges to x = (1 - x) * a. Solving for x, x = a / (1 + a).
        // So to make the spacing even, we must shrink the outer padding with
        //     f(x) = x / (1 + x).
        // But we want to keep the outer padding, and make the inner gap bigger.
        // So we apply the inverse, f⁻¹ = -x / (x - 1) to the column gap.
        const gap = -g / (g - 1) * size

        const flow = this.getAttribute('flow')
        if (flow === 'scrolled') {
            // FIXME: vertical-rl only, not -lr
            this.setAttribute('dir', vertical ? 'rtl' : 'ltr')
            this.#top.style.padding = '0'
            const columnWidth = maxInlineSize

            this.heads = null
            this.feet = null
            // Haligtree: the desk shows between the sheets, never the page's colour laid behind a paged layout.
            this.#background.replaceChildren()
            this.#header.replaceChildren()
            this.#footer.replaceChildren()

            // Haligtree: each sheet the desk's height less the inset above and below it, so a sheet at rest fills the
            // screen with the desk's inset round it, as a PDF's page at "Fit height"; the gap between two is the PDF's.
            const inset = vertical ? 0 : parseFloat(getComputedStyle(this.#container).paddingTop) || 0
            this.#inset = inset
            this.#sheet = vertical ? 0 : Math.max(0, height - inset * 2)
            // The gap between two sheets is the PDF reader's between its pages (pdf-pages.tsx GAP, pdf.css .pdf-pages).
            const sheetGap = 12
            this.#sheetGap = sheetGap
            // Kept as the paged layout is: the chapters laid out above and below are laid out the same way.
            this.#layoutNow = vertical ? { flow, margin, gap, columnWidth } : { flow, margin, gap, columnWidth, height: this.#sheet, sheetGap }
            return this.#layoutNow
        }

        // Haligtree: wide pages, yet two side by side once each can be `min-inline-size` wide: a cap of 1,000px alone
        // would set one page 1,900px wide.
        const minInlineSize = parseFloat(style.getPropertyValue('--_min-inline-size')) || maxInlineSize
        const divisor = Math.min(maxColumnCount, Math.max(Math.ceil(size / maxInlineSize), Math.floor(size / minInlineSize), 1))
        const columnWidth = vertical ? (size / divisor - margin) : (size / divisor - gap)
        this.setAttribute('dir', rtl ? 'rtl' : 'ltr')

        // set background to `doc` background
        // this is needed because the iframe does not fill the whole element
        this.columnCount = divisor
        this.#replaceBackground(background, this.columnCount)

        const marginalDivisor = vertical
            ? Math.min(2, Math.ceil(width / maxInlineSize))
            : divisor
        const marginalStyle = {
            gridTemplateColumns: `repeat(${marginalDivisor}, 1fr)`,
            gap: `${gap}px`,
            direction: this.bookDir === 'rtl' ? 'rtl' : 'ltr',
        }
        Object.assign(this.#header.style, marginalStyle)
        Object.assign(this.#footer.style, marginalStyle)
        const heads = makeMarginals(marginalDivisor, 'head')
        const feet = makeMarginals(marginalDivisor, 'foot')
        this.heads = heads.map(el => el.children[0])
        this.feet = feet.map(el => el.children[0])
        this.#header.replaceChildren(...heads)
        this.#footer.replaceChildren(...feet)

        this.#layoutNow = { height, width, margin, gap, columnWidth, divisor }
        return this.#layoutNow
    }
    render() {
        if (!this.#view) return
        this.#view.render(this.#beforeRender({
            vertical: this.#vertical,
            rtl: this.#rtl,
        }))
        this.#side?.view.render(this.#layoutNow)
        if (this.scrolled) {
            this.#above?.view.render(this.#layoutNow)
            this.#below?.view.render(this.#layoutNow)
        } else {
            this.#flowAsked++
            this.#dropFlow()
        }
        this.#scrollToAnchor(this.#anchor)
        this.#markPages()
        this.#fillFlow()
    }
    /** Haligtree: the long page scrolled by a wheel turned over the desk beside it. */
    nudge(dy) {
        if (this.scrolled) this.#container.scrollTop += dy
    }
    /** Haligtree: the page marks drawn again (the count changed). */
    remark() {
        this.#markPages()
    }
    /** Haligtree: which sections start on a spread's right page, by index; the open one laid out again to suit. */
    setLeads(leadOf) {
        this.leadOf = leadOf
        this.render()
    }
    /** Haligtree: the spread on screen, for the reader's page numbers: its place in the section and what each half holds. */
    get spread() {
        const view = this.#view
        if (this.scrolled) {
            // A chapter's pages are a screen tall each, from its top (its margin is the first page's), so a page down
            // from the top lands on page 2 exactly.
            const size = this.pitch || 1
            const slots = this.#slotsOf(view?.element)
            // The page at the top of the screen, as a place is kept and opened again by its first line there: a book
            // left on p. 2 opens on p. 2, and a highlight gone to (put at the top) is on its own page.
            // (Every page's top reaches the screen's: the book's last chapter has room after it, see #markPages.)
            const page = Math.max(1, Math.min(slots, Math.floor((this.#line() - this.#base()) / size) + 1))
            return { index: this.#index, page, spreads: slots, columns: 1, lead: 0, slots, side: null, flow: 'scrolled' }
        }
        return {
            index: this.#index, page: this.page, spreads: this.pages - 2, columns: this.columnCount ?? 1,
            lead: view?.lead ?? 0, slots: view?.slots ?? 0,
            side: this.#side?.shown ? (this.#side.which === 'last' ? 'left' : 'right') : null,
        }
    }
    /** What the half a section leaves empty on the spread at `page` should show: a neighbour's page, or nothing. */
    #sideWant(page) {
        const view = this.#view
        if (!view || this.scrolled || this.columnCount !== 2 || this.#vertical || this.#rtl) return null
        const spreads = this.pages - 2
        if (page === 1 && view.lead) {
            const index = this.#adjacentIndex(-1)
            if (index != null) return { index, which: 'last', page }
        }
        if (page === spreads && view.slots % 2 === 1) {
            const index = this.#adjacentIndex(1)
            if (index != null && this.leadOf(index)) return { index, which: 'first', page }
        }
        return null
    }
    /** Haligtree: a chapter's file let go, unless a page still draws it. The book hands each chapter's file out once, to
     * every page that asks: let go by one, it was gone from all, and a chapter opened from the contents while it was laid
     * out above or beside the page read came up blank (its file let go as the old page was put away). */
    #letGo(index) {
        if (index === this.#index || [this.#side, this.#above, this.#below].some(one => one?.index === index)) return
        this.sections[index]?.unload?.()
    }
    #dropSide() {
        const side = this.#side
        if (!side) return
        this.#side = null
        side.view.destroy()
        side.wrap.remove()
        this.#letGo(side.index)
        this.dispatchEvent(new CustomEvent('spread'))
    }
    /** The neighbour's page put where it shows: over the empty half of the spread at its page, its own page scrolled to it. */
    #placeSide() {
        const side = this.#side
        if (!side) return
        const { size } = this
        const slot = side.which === 'first' ? side.view.lead : side.view.slots - 1
        const half = side.which === 'first' ? 1 : 0
        // Laid out other than this spread needs (the count and the layout disagree): nothing shown, never a page twice.
        side.shown = slot >= 0 && slot % 2 === half
        Object.assign(side.wrap.style, {
            left: `${side.page * size}px`, width: `${size}px`,
            clipPath: half ? 'inset(0 0 0 50%)' : 'inset(0 50% 0 0)',
            opacity: side.shown ? '1' : '0', pointerEvents: side.shown ? '' : 'none',
        })
        side.view.element.style.transform = `translateX(${-(Math.floor(slot / 2) + 1) * size}px)`
        this.dispatchEvent(new CustomEvent('spread'))
    }
    async #updateSide(page = this.page) {
        const want = this.#sideWant(page)
        const have = this.#side
        if (have && want && have.index === want.index && have.which === want.which) {
            have.page = want.page
            return this.#placeSide()
        }
        const asked = ++this.#sideAsked
        this.#dropSide()
        if (!want) return
        const section = this.sections[want.index]
        const src = await Promise.resolve(section?.load?.()).catch(() => null)
        if (asked !== this.#sideAsked || !src || !this.#layoutNow) {
            if (src) this.#letGo(want.index)
            return
        }
        const wrap = document.createElement('div')
        // Faded in once laid out (a turn into a new chapter loads it after the turn), never popped in.
        Object.assign(wrap.style, { position: 'absolute', top: '0', height: '100%', overflow: 'hidden', opacity: '0', pointerEvents: 'none', transition: this.hasAttribute('animated') ? 'opacity 160ms cubic-bezier(0.42, 0, 0.58, 1)' : 'none' })
        const view = new View({ container: this, onExpand: () => this.#placeSide(), lead: () => this.leadOf(want.index) })
        Object.assign(view.element.style, { position: 'absolute', top: '0', left: '0', height: '100%' })
        wrap.append(view.element)
        this.#container.append(wrap)
        this.#side = { ...want, view, wrap, shown: false }
        await view.load(src, doc => {
            if (doc.head) {
                const $styleBefore = doc.createElement('style')
                doc.head.prepend($styleBefore)
                const $style = doc.createElement('style')
                doc.head.append($style)
                this.#styleMap.set(doc, [$styleBefore, $style])
                this.#applyStyles(doc)
            }
        }, () => this.#layoutNow)
        if (this.#side?.view !== view) return
        this.dispatchEvent(new CustomEvent('create-overlayer', {
            detail: { doc: view.document, index: want.index, attach: overlayer => view.overlayer = overlayer },
        }))
        this.dispatchEvent(new CustomEvent('load', { detail: { doc: view.document, index: want.index, side: true } }))
        this.#placeSide()
    }
    get scrolled() {
        return this.getAttribute('flow') === 'scrolled'
    }
    /** Haligtree: how far down the long page the open chapter starts (0 when paged). */
    #base() {
        return this.scrolled && this.#view ? this.#view.element.offsetTop : 0
    }
    /** The neighbouring chapters, laid out above and below the open one, or let go. */
    #dropFlow(which) {
        for (const key of which ? [which] : ['above', 'below']) {
            const one = key === 'above' ? this.#above : this.#below
            if (!one) continue
            if (key === 'above') this.#above = null
            else this.#below = null
            // What was above goes: the page read stays where it was on screen. The scroll moves first (in the same
            // frame, so nothing is drawn between): removed first, the long page shrank under the scroll, which the
            // browser cut to the new end, and near the book's end the reader was thrown back a page.
            // Its gap after it (the desk's, between two sheets) goes with it.
            if (key === 'above') this.#container.scrollTop -= one.view.element.offsetHeight + (parseFloat(one.view.element.style.marginBottom) || 0)
            one.view.destroy()
            one.view.element.remove()
            this.#letGo(one.index)
        }
        this.#baseWas = this.#base()
    }
    #neighbourGrew() {
        // The chapter above laid out (or its pictures and type came in): the page read stays still on screen. Its
        // marks first: cut into sheets, they set the desk's gap after it, which moves the page read down too (left to
        // after, the page read sat a gap low, above the line it is read at, and the chapter above became the one read:
        // a chapter opened from the contents opened on the one before it).
        this.#markPages()
        const base = this.#base()
        if (base !== this.#baseWas) this.#container.scrollTop += base - this.#baseWas
        this.#baseWas = base
    }
    async #fillFlow() {
        // `alone`: a view laid out out of sight to count the pages needs no neighbours.
        if (!this.scrolled || !this.#view || this.#vertical || this.#rtl || this.hasAttribute('alone')) return
        const asked = this.#flowAsked
        for (const key of ['below', 'above']) {
            if ((key === 'above' ? this.#above : this.#below) || asked !== this.#flowAsked) continue
            const index = this.#adjacentIndex(key === 'above' ? -1 : 1)
            if (index == null) continue
            const section = this.sections[index]
            const src = await Promise.resolve(section?.load?.()).catch(() => null)
            if (!src) continue
            if (asked !== this.#flowAsked || !this.scrolled || (key === 'above' ? this.#above : this.#below) || !this.#view) {
                this.#letGo(index)
                continue
            }
            const view = new View({ container: this, onExpand: () => this.#neighbourGrew() })
            // Put in empty (a frame's box starts a sheet tall): the page read held still from the first frame.
            this.#baseWas = this.#base()
            if (key === 'above') this.#container.insertBefore(view.element, this.#view.element)
            else this.#container.append(view.element)
            const one = { view, index }
            if (key === 'above') this.#above = one
            else this.#below = one
            this.#neighbourGrew()
            await view.load(src, doc => {
                if (doc.head) {
                    const $styleBefore = doc.createElement('style')
                    doc.head.prepend($styleBefore)
                    const $style = doc.createElement('style')
                    doc.head.append($style)
                    this.#styleMap.set(doc, [$styleBefore, $style])
                    this.#applyStyles(doc)
                }
            }, () => this.#layoutNow)
            if ((key === 'above' ? this.#above : this.#below) !== one) return
            this.#neighbourGrew()
            // Scrolled into it while it loaded: it becomes the open one now.
            this.#promote()
            this.dispatchEvent(new CustomEvent('create-overlayer', {
                detail: { doc: view.document, index, attach: overlayer => view.overlayer = overlayer },
            }))
            this.dispatchEvent(new CustomEvent('load', { detail: { doc: view.document, index, side: true } }))
        }
    }
    /** The chapter read reaches the top of the screen: it becomes the open one. */
    #promote() {
        if (!this.scrolled || !this.#view || this.#gliding) return
        // The same line the page is read at (the top of the screen): the bar never names a chapter's page the top is not on.
        const line = this.#line()
        // Only to a chapter already laid out: one still loading has no page yet to read a place from.
        const down = this.#below?.view.document && line >= this.#below.view.element.offsetTop
        const up = !down && this.#above?.view.document && line < this.#view.element.offsetTop
        if (!down && !up) return
        this.#dropFlow(down ? 'above' : 'below')
        const was = { view: this.#view, index: this.#index }
        const next = down ? this.#below : this.#above
        if (down) (this.#below = null, this.#above = was)
        else (this.#above = null, this.#below = was)
        was.view.onExpand = () => this.#neighbourGrew()
        this.#view = next.view
        this.#index = next.index
        next.view.onExpand = () => (this.#markPages(), this.#scrollToAnchor(this.#anchor))
        this.#baseWas = this.#base()
        this.#flowAsked++
        this.#afterScroll('scroll')
        this.#fillFlow()
    }
    /** Each page's number at its foot down the long page, in the margin beside the words: `pageMarks(index)` says the first. */
    pageMarks = null
    #markPages() {
        const views = [this.#above, { view: this.#view, index: this.#index }, this.#below]
        if (!this.scrolled) {
            if (this.#view?.element) this.#view.element.style.marginBottom = ''
            for (const one of views) for (const old of one?.view?.element?.querySelectorAll(':scope > :is([part="foot"], [part="sheet"])') ?? []) old.remove()
            return
        }
        const sheet = this.#sheet
        const size = sheet ? this.pitch : this.size
        for (const one of views) {
            const element = one?.view?.element
            if (!element) continue
            const last = one.index != null && this.#adjacentIndex(1, one.index) == null
            // Cut into sheets: the desk's gap after each chapter's last sheet, as between any two sheets; the book's
            // last sheet rests at the top as every other does (a sheet is the screen's height less the inset round it).
            // Otherwise the book's last chapter has room after it, so its last page's top reaches the screen's top as
            // every other page's does: Space stops on it, and a chapter opened near the end has its first page at the
            // top (and the bar names it), where the long page ended and the place read was the end, not that page.
            const room = sheet ? (last ? 0 : this.#sheetGap) : last && size ? Math.max(0, this.#slotsOf(element) * size - element.offsetHeight) : 0
            element.style.marginBottom = `${room}px`
            // The sheets lie behind the words, in the chapter's own layer (above the desk, under the page).
            element.style.isolation = sheet ? 'isolate' : ''
        }
        for (const one of views) {
            const element = one?.view?.element
            if (!element) continue
            for (const old of element.querySelectorAll(':scope > :is([part="foot"], [part="sheet"])')) old.remove()
            if (!size) continue
            const height = element.offsetHeight
            const count = this.#slotsOf(element)
            if (sheet) for (let k = 0; k < count; k++) {
                const paper = document.createElement('div')
                paper.setAttribute('part', 'sheet')
                Object.assign(paper.style, { position: 'absolute', left: '0', right: '0', top: `${k * size}px`, height: `${sheet}px`, zIndex: '-1', pointerEvents: 'none' })
                element.prepend(paper)
            }
            const first = this.pageMarks?.(one.index)
            if (!first) continue
            for (let k = 0; k < count; k++) {
                const mark = document.createElement('div')
                mark.setAttribute('part', 'foot')
                mark.textContent = String(first + k)
                // At each sheet's foot, in its margin; otherwise at the foot of each screen-tall page.
                const foot = sheet ? k * size + sheet : k === count - 1 ? Math.max(height, (k + 1) * size) : (k + 1) * size
                Object.assign(mark.style, {
                    position: 'absolute', right: '24px', top: `${foot - 28}px`,
                    fontSize: '.75em', opacity: '.6', pointerEvents: 'none',
                })
                element.append(mark)
            }
        }
    }
    get scrollProp() {
        const { scrolled } = this
        return this.#vertical ? (scrolled ? 'scrollLeft' : 'scrollTop')
            : scrolled ? 'scrollTop' : 'scrollLeft'
    }
    get sideProp() {
        const { scrolled } = this
        return this.#vertical ? (scrolled ? 'width' : 'height')
            : scrolled ? 'height' : 'width'
    }
    get size() {
        return this.#container.getBoundingClientRect()[this.sideProp]
    }
    get viewSize() {
        return this.#view.element.getBoundingClientRect()[this.sideProp]
    }
    /** Haligtree: how far one page reaches down the long page, scrolled (a sheet and the gap after it); paged, `size`. */
    get pitch() {
        return this.scrolled && this.#sheet ? this.#sheet + this.#sheetGap : this.size
    }
    /** Haligtree, scrolled: the sheets on screen, where the window draws them (for the reader's probe). */
    get sheetsShown() {
        const box = this.#container.getBoundingClientRect()
        const feet = [...this.#container.querySelectorAll('[part="foot"]')].map(one => [one.getBoundingClientRect().top, one.textContent])
        return [...this.#container.querySelectorAll('[part="sheet"]')].map(one => one.getBoundingClientRect())
            .filter(r => r.bottom > box.top && r.top < box.bottom)
            .sort((a, b) => a.top - b.top)
            .map(({ left, top, width, height }) => ({ left, top, width, height, page: Number(feet.find(([y]) => y > top && y < top + height)?.[1]) || null }))
    }
    /** Haligtree, scrolled: where a sheet rests, the inset below the top of the screen: the line the page is read at. */
    #line() {
        return this.start + (this.scrolled ? this.#inset : 0) + 1
    }
    get start() {
        return Math.abs(this.#container[this.scrollProp])
    }
    get end() {
        return this.start + this.size
    }
    get page() {
        return Math.floor(((this.start + this.end) / 2) / this.size)
    }
    get pages() {
        return Math.round(this.viewSize / this.size)
    }
    // this is the current position of the container
    get containerPosition() {
        return this.#container[this.scrollProp]
    }

    // this is the new position of the containr
    set containerPosition(newVal) {
        this.#container[this.scrollProp] = newVal
    }

    scrollBy(dx, dy) {
        const delta = this.#vertical ? dy : dx
        const [offset, a, b] = this.#scrollBounds
        const rtl = this.#rtl
        const min = rtl ? offset - b : offset - a
        const max = rtl ? offset + a : offset + b
        this.containerPosition = Math.max(min, Math.min(max,
            this.containerPosition + delta))
    }

    snap(vx, vy) {
        const velocity = this.#vertical ? vy : vx
        const [offset, a, b] = this.#scrollBounds
        const { start, end, pages, size } = this
        const min = Math.abs(offset) - a
        const max = Math.abs(offset) + b
        const d = velocity * (this.#rtl ? -size : size)
        const page = Math.floor(
            Math.max(min, Math.min(max, (start + end) / 2
                + (isNaN(d) ? 0 : d))) / size)

        this.#scrollToPage(page, 'snap').then(() => {
            const dir = page <= 0 ? -1 : page >= pages - 1 ? 1 : null
            if (dir) return this.#goTo({
                index: this.#adjacentIndex(dir),
                anchor: dir < 0 ? () => 1 : () => 0,
            })
        })
    }
    #onTouchStart(e) {
        const touch = e.changedTouches[0]
        this.#touchState = {
            x: touch?.screenX, y: touch?.screenY,
            t: e.timeStamp,
            vx: 0, xy: 0,
        }
    }
    #onTouchMove(e) {
        const state = this.#touchState
        if (state.pinched) return
        state.pinched = globalThis.visualViewport.scale > 1
        if (this.scrolled || state.pinched) return
        if (e.touches.length > 1) {
            if (this.#touchScrolled) e.preventDefault()
            return
        }
        const doc = this.#view?.document
        const selection = doc?.getSelection()
        if (selection && selection.rangeCount > 0 && !selection.isCollapsed) {
            return
        }
        e.preventDefault()
        const touch = e.changedTouches[0]
        const x = touch.screenX, y = touch.screenY
        const dx = state.x - x, dy = state.y - y
        const dt = e.timeStamp - state.t
        state.x = x
        state.y = y
        state.t = e.timeStamp
        state.vx = dx / dt
        state.vy = dy / dt
        this.#touchScrolled = true
        if (Math.abs(dx) >= Math.abs(dy)) {
            this.scrollBy(dx, 0)
        } else if (Math.abs(dy) > Math.abs(dx)) {
            this.scrollBy(0, dy)
        }
    }
    #onTouchEnd() {
        this.#touchScrolled = false
        if (this.scrolled) return

        // XXX: Firefox seems to report scale as 1... sometimes...?
        // at this point I'm basically throwing `requestAnimationFrame` at
        // anything that doesn't work
        requestAnimationFrame(() => {
            if (globalThis.visualViewport.scale === 1)
                this.snap(this.#touchState.vx, this.#touchState.vy)
        })
    }
    // allows one to process rects as if they were LTR and horizontal
    #getRectMapper() {
        if (this.scrolled) {
            const size = this.viewSize
            const margin = this.#margin
            return this.#vertical
                ? ({ left, right }) =>
                    ({ left: size - right - margin, right: size - left - margin })
                : ({ top, bottom }) => ({ left: top + margin, right: bottom + margin })
        }
        const pxSize = this.pages * this.size
        return this.#rtl
            ? ({ left, right }) =>
                ({ left: pxSize - right, right: pxSize - left })
            : this.#vertical
                ? ({ top, bottom }) => ({ left: top, right: bottom })
                : f => f
    }
    async #scrollToRect(rect, reason) {
        if (this.scrolled) {
            // Cut into sheets, the sheet the place is on comes to rest (the inset below the top of the screen), as the
            // PDF reader goes to a page: a place below a sheet's top (a title under its space above, a highlight down
            // the page) set the sheet that far above its rest, its top edge cut off.
            const y = this.#getRectMapper()(rect).left - this.#margin
            const offset = this.#sheet ? Math.max(0, this.#base() + Math.floor(Math.max(0, y) / this.pitch) * this.pitch - this.#inset) : y + this.#base()
            return this.#scrollTo(offset, reason)
        }
        const offset = this.#getRectMapper()(rect).left
        return this.#scrollToPage(Math.floor(offset / this.size) + (this.#rtl ? -1 : 1), reason)
    }
    async #scrollTo(offset, reason, smooth) {
        const { size } = this
        if (this.containerPosition === offset) {
            this.#scrollBounds = [offset, this.atStart ? 0 : size, this.atEnd ? 0 : size]
            this.#afterScroll(reason)
            return
        }
        // FIXME: vertical-rl only, not -lr
        if (this.scrolled && this.#vertical) offset = -offset
        // Haligtree: a glide sets the place frame by frame from where it began: no chapter is let go of (which moves
        // what is below up) until it ends, or Space ran on past the end of the book.
        if ((reason === 'snap' || smooth) && this.hasAttribute('animated')) return (this.#gliding = true, animate(
            this.containerPosition, offset, 300, easeOutQuad,
            x => this.containerPosition = x,
        )).then(() => {
            this.#gliding = false
            this.#promote()
            this.#scrollBounds = [offset, this.atStart ? 0 : size, this.atEnd ? 0 : size]
            this.#afterScroll(reason)
        })
        else {
            this.containerPosition = offset
            this.#scrollBounds = [offset, this.atStart ? 0 : size, this.atEnd ? 0 : size]
            this.#afterScroll(reason)
        }
    }
    async #scrollToPage(page, reason, smooth) {
        if (this.#view && !this.scrolled) this.#updateSide(page)
        const offset = this.size * (this.#rtl ? -page : page)
        return this.#scrollTo(offset, reason, smooth)
    }
    async scrollToAnchor(anchor, select) {
        return this.#scrollToAnchor(anchor, select ? 'selection' : 'navigation')
    }
    async #scrollToAnchor(anchor, reason = 'anchor') {
        this.#anchor = anchor
        const rects = uncollapse(anchor)?.getClientRects?.()
        // if anchor is an element or a range
        if (rects) {
            // when the start of the range is immediately after a hyphen in the
            // previous column, there is an extra zero width rect in that column
            const rect = Array.from(rects)
                .find(r => r.width > 0 && r.height > 0) || rects[0]
            if (!rect) return
            await this.#scrollToRect(rect, reason)
            return
        }
        // if anchor is a fraction
        if (this.scrolled) {
            // Cut into sheets: to the sheet the share falls on, at rest, as the PDF reader goes to a page.
            if (this.#sheet) {
                const k = Math.max(0, Math.min(this.#slotsOf(this.#view?.element) - 1, Math.floor((anchor * this.viewSize + 1) / this.pitch)))
                await this.#scrollTo(Math.max(0, this.#base() + k * this.pitch - this.#inset), reason)
                return
            }
            await this.#scrollTo(anchor * this.viewSize + this.#base(), reason)
            return
        }
        const { pages } = this
        if (!pages) return
        const textPages = pages - 2
        const newPage = Math.round(anchor * (textPages - 1))
        await this.#scrollToPage(newPage + 1, reason)
    }
    #getVisibleRange() {
        if (this.scrolled) return getVisibleRange(this.#view.document,
            this.start - this.#base() + this.#margin + (this.#sheet ? this.#inset : 0), this.end - this.#base() - (this.#sheet ? -this.#margin : this.#margin), this.#getRectMapper())
        const size = this.#rtl ? -this.size : this.size
        return getVisibleRange(this.#view.document,
            this.start - size, this.end - size, this.#getRectMapper())
    }
    #afterScroll(reason) {
        const range = this.#getVisibleRange()
        this.#lastVisibleRange = range
        // don't set new anchor if relocation was to scroll to anchor
        if (reason !== 'selection' && reason !== 'navigation' && reason !== 'anchor')
            this.#anchor = range
        else (this.#justAnchored = true, this.#anchoredAt = this.containerPosition)

        const index = this.#index
        const detail = { reason, range, index }
        if (this.scrolled) {
            detail.fraction = Math.max(0, Math.min(1, (this.start - this.#base()) / this.viewSize))
            this.#fillFlow()
        }
        else if (this.pages > 0) {
            const { page, pages } = this
            this.#header.style.visibility = page > 1 ? 'visible' : 'hidden'
            detail.fraction = (page - 1) / (pages - 2)
            detail.size = 1 / (pages - 2)
            this.#updateSide(page)
        }
        this.dispatchEvent(new CustomEvent('relocate', { detail }))
    }
    async #display(promise) {
        const { index, src, anchor, onLoad, select } = await promise
        this.#index = index
        const hasFocus = this.#view?.document?.hasFocus()
        if (src) {
            this.#sideAsked++
            this.#dropSide()
            this.#flowAsked++
            this.#dropFlow()
            const view = this.#createView(index)
            const afterLoad = doc => {
                if (doc.head) {
                    const $styleBefore = doc.createElement('style')
                    doc.head.prepend($styleBefore)
                    const $style = doc.createElement('style')
                    doc.head.append($style)
                    this.#styleMap.set(doc, [$styleBefore, $style])
                }
                onLoad?.({ doc, index })
            }
            const beforeRender = this.#beforeRender.bind(this)
            await view.load(src, afterLoad, beforeRender)
            this.dispatchEvent(new CustomEvent('create-overlayer', {
                detail: {
                    doc: view.document, index,
                    attach: overlayer => view.overlayer = overlayer,
                },
            }))
            this.#view = view
        }
        await this.scrollToAnchor((typeof anchor === 'function'
            ? anchor(this.#view.document) : anchor) ?? 0, select)
        this.#markPages()
        this.#fillFlow()
        if (hasFocus) this.focusView()
    }
    #canGoToIndex(index) {
        return index >= 0 && index <= this.sections.length - 1
    }
    async #goTo({ index, anchor, select }) {
        if (index === this.#index) await this.#display({ index, anchor, select })
        else {
            const oldIndex = this.#index
            const onLoad = detail => {
                this.#letGo(oldIndex)
                this.setStyles(this.#styles)
                this.dispatchEvent(new CustomEvent('load', { detail }))
            }
            await this.#display(Promise.resolve(this.sections[index].load())
                .then(src => ({ index, src, anchor, onLoad, select }))
                .catch(e => {
                    console.warn(e)
                    console.warn(new Error(`Failed to load section ${index}`))
                    return {}
                }))
        }
    }
    async goTo(target) {
        if (this.#locked) return
        const resolved = await target
        if (this.#canGoToIndex(resolved.index)) return this.#goTo(resolved)
    }
    /** Haligtree, scrolled: a chapter's pages, a screen tall each from its top; its words decide how many (the margins
     * above and below them never make a page of their own: a picture a screen tall was counted as two pages). The last
     * page runs on by what is left. */
    #slotsOf(element) {
        if (!element) return 1
        // Cut into sheets: as many as were drawn (each a sheet, a gap after all but the last).
        if (this.#sheet) return Math.max(1, Math.round((element.offsetHeight + this.#sheetGap) / this.pitch))
        const size = this.size
        if (!size) return 1
        return Math.max(1, Math.ceil((element.offsetHeight - this.#margin * 2) / size - 0.01))
    }
    /** Haligtree, scrolled: where each page laid out now starts down the long page, top to bottom. */
    #pageTops() {
        const size = this.pitch
        if (!size) return []
        return [this.#above, { view: this.#view }, this.#below].flatMap(one => {
            const element = one?.view?.element
            if (!element) return []
            const slots = this.#slotsOf(element)
            // Each sheet's resting place: its top the inset below the screen's.
            return Array.from({ length: slots }, (_, k) => Math.max(0, element.offsetTop + k * size - this.#inset))
        })
    }
    #scrollPrev(distance) {
        if (!this.#view) return true
        if (this.scrolled) {
            // Up a page: to the top of the page above, as counted (a few lines when a distance is asked).
            const to = distance ? this.start - distance : this.#pageTops().findLast(top => top < this.start - 1) ?? 0
            if (this.start > 0) return this.#scrollTo(Math.max(0, to), null, true)
            return !this.atStart
        }
        if (this.atStart) return
        const page = this.page - 1
        return this.#scrollToPage(page, 'page', true).then(() => page <= 0)
    }
    #scrollNext(distance) {
        if (!this.#view) return true
        if (this.scrolled) {
            // The long page, across chapters as one: down to the top of the next page as counted, so every page is a
            // stop and the bar never skips one (a chapter's short last page too, as a PDF's page would be); a few
            // lines when a distance is asked. Past the last page's top, to the book's end.
            const bottom = this.#container.scrollHeight - this.#container.clientHeight
            const to = distance ? this.start + distance : this.#pageTops().find(top => top > this.start + 1) ?? bottom
            if (bottom - this.start > 2) return this.#scrollTo(Math.min(bottom, to), null, true)
            return !this.atEnd
        }
        if (this.atEnd) return
        const page = this.page + 1
        const pages = this.pages
        return this.#scrollToPage(page, 'page', true).then(() => page >= pages - 1)
    }
    get atStart() {
        return this.#adjacentIndex(-1) == null && this.page <= 1
    }
    get atEnd() {
        return this.#adjacentIndex(1) == null && this.page >= this.pages - 2
    }
    #adjacentIndex(dir, from = this.#index) {
        for (let index = from + dir; this.#canGoToIndex(index); index += dir)
            if (this.sections[index]?.linear !== 'no') return index
    }
    async #turnPage(dir, distance) {
        if (this.#locked) return
        this.#locked = true
        try {
            await this.#turn(dir, distance, 3)
        } finally {
            this.#locked = false
        }
    }
    async #turn(dir, distance, tries) {
        const prev = dir === -1
        // Haligtree: the neighbour shown in the empty half was this spread's other section. Turning into it, its own
        // first (or last) spread holds the same two pages: the turn goes on to the spread after, as a book's would.
        const seen = this.#side?.shown ? { index: this.#side.index, which: this.#side.which } : null
        const shouldGo = await (prev ? this.#scrollPrev(distance) : this.#scrollNext(distance))
        let again = false
        if (shouldGo) {
            const index = this.#adjacentIndex(dir)
            const repeats = seen && seen.index === index && seen.which === (prev ? 'last' : 'first')
            await this.#goTo({
                index,
                anchor: !repeats ? (prev ? () => 1 : () => 0) : () => {
                    const spreads = this.pages - 2
                    if (!prev) return spreads > 1 ? 1 / (spreads - 1) : (again = true, 0)
                    if (this.#view.slots % 2 === 0) return 1
                    return spreads > 1 ? (spreads - 2) / (spreads - 1) : (again = true, 1)
                },
            })
        }
        if (again && tries > 0) return this.#turn(dir, distance, tries - 1)
        if (shouldGo || !this.hasAttribute('animated')) await wait(100)
    }
    async prev(distance) {
        return await this.#turnPage(-1, distance)
    }
    async next(distance) {
        return await this.#turnPage(1, distance)
    }
    prevSection() {
        return this.goTo({ index: this.#adjacentIndex(-1) })
    }
    nextSection() {
        return this.goTo({ index: this.#adjacentIndex(1) })
    }
    firstSection() {
        const index = this.sections.findIndex(section => section.linear !== 'no')
        return this.goTo({ index })
    }
    lastSection() {
        const index = this.sections.findLastIndex(section => section.linear !== 'no')
        return this.goTo({ index })
    }
    getContents() {
        if (this.#view) return [{
            index: this.#index,
            overlayer: this.#view.overlayer,
            doc: this.#view.document,
        }, ...[this.#above, this.#below].flatMap(one => one?.view.document ? [{
            index: one.index, overlayer: one.view.overlayer, doc: one.view.document, side: true,
        }] : []), ...(this.#side?.view.document ? [{
            index: this.#side.index,
            overlayer: this.#side.view.overlayer,
            doc: this.#side.view.document,
            side: true,
        }] : [])]
        return []
    }
    #applyStyles(doc) {
        const $$styles = this.#styleMap.get(doc)
        if (!$$styles) return false
        const styles = this.#styles
        const [$beforeStyle, $style] = $$styles
        if (Array.isArray(styles)) {
            const [beforeStyle, style] = styles
            $beforeStyle.textContent = beforeStyle
            $style.textContent = style
        } else $style.textContent = styles ?? ''
        return true
    }
    setStyles(styles) {
        this.#styles = styles
        const side = this.#side?.view
        if (side?.document && this.#applyStyles(side.document)) side.document.fonts?.ready?.then(() => this.#side?.view === side && side.expand())
        for (const one of [this.#above, this.#below]) {
            const view = one?.view
            if (view?.document && this.#applyStyles(view.document)) view.document.fonts?.ready?.then(() => (this.#above?.view === view || this.#below?.view === view) && view.expand())
        }
        if (!this.#applyStyles(this.#view?.document)) return

        // NOTE: needs `requestAnimationFrame` in Chromium
        requestAnimationFrame(() => {
            this.#replaceBackground(this.#view.docBackground, this.columnCount)
        })

        // needed because the resize observer doesn't work in Firefox
        this.#view?.document?.fonts?.ready?.then(() => this.#view.expand())
    }
    focusView() {
        this.#view.document.defaultView.focus()
    }
    destroy() {
        // Haligtree: it watches its container, not itself; unobserving itself left a closed view re-laying a page it no longer had.
        this.#observer.disconnect()
        this.#dropSide()
        this.#flowAsked++
        this.#dropFlow()
        // Haligtree: put away before its first chapter was laid out (the reader closed, or the count's book changed,
        // while the book was still opening), it has no chapter to put away.
        this.#view?.destroy()
        this.#view = null
        this.sections[this.#index]?.unload?.()
        this.#mediaQuery.removeEventListener('change', this.#mediaQueryListener)
    }
}

customElements.define('foliate-paginator', Paginator)
