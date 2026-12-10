// A first-timer opens a gem, then a new page, and writes as on a canvas (25 Nov, the owner: "people expecting a
// canvas"). On the gem: the quote, its caption right under it (who said it, the page), then ONE quiet line saying where
// your words go, and nothing else that looks like a place to write until the foot. They click low in the empty page,
// nowhere near any line, and type: the words land on a line of their own under the quote, never in it. The foot says
// "More from this source" over its rows. Then a fresh page: a click low in its empty body and typing puts the words in
// the page. And the person's hover card shows one picture (item 22). QA_SHOTS=dir keeps both looks, light and dark.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/gem-page.mjs
import { checks } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1400, height: 900, at: CALM_HOUR })
const { h, v } = c
const shots = process.env.QA_SHOTS
const blocks = () => h.evaluate(() => {
  const editor = document.querySelector('.note-pane[data-open] .tiptap.ProseMirror[contenteditable="true"]')
  return editor ? [...editor.children].filter((one) => one.matches('p, h1, h2, h3, ul, ol, blockquote') && !one.hasAttribute('data-body-hint')).map((one) => one.textContent ?? '') : []
})
// A click low in the page's empty room, well under its words and nowhere near a line: where a person expecting a canvas
// clicks. A gem's page is as tall as its words (2 Dec), so its empty room is the scroller's own, under its foot; a new
// page's editor still fills its pane, so there it is the editor's own room under its last line. Neither (a foot that
// fills the pane): the gem's hint line. None of these: false, and the check after it fails, never a crash.
const clickLow = async () => {
  const at = await h.evaluate(() => {
    const pane = document.querySelector('.note-pane[data-open]')
    const scroller = pane?.querySelector('.haligtree-editor-content')?.getBoundingClientRect()
    const editor = pane?.querySelector('.tiptap.ProseMirror')
    const box = editor?.getBoundingClientRect()
    const last = [...(editor?.children ?? [])].filter((one) => !one.matches('.mf-offer-holder, .mf-property-holder')).pop()?.getBoundingClientRect()
    const drawn = [...(pane?.querySelectorAll('.haligtree-editor-content > *') ?? [])].map((one) => one.getBoundingClientRect()).filter((r) => r.height > 0)
    const lowest = drawn.length ? Math.max(...drawn.map((r) => r.bottom)) : Infinity
    const hint = pane?.querySelector('[data-body-hint]')?.getBoundingClientRect()
    if (scroller && scroller.bottom - 30 > lowest + 20) return { x: scroller.left + scroller.width / 2, y: scroller.bottom - 30 }
    if (box && last && box.bottom - 30 > last.bottom + 40) return { x: box.left + box.width / 2, y: box.bottom - 30 }
    return hint ? { x: hint.left + hint.width / 2, y: hint.top + hint.height / 2 } : null
  })
  if (!at) return false
  await h.mouse.click(at.x, at.y)
  await h.waitForTimeout(250)
  return true
}
// From the last line of a gem's body (its hint line while it has none) to "Why I kept this": the foot follows the words.
const footGap = () => h.evaluate(() => {
  const pane = document.querySelector('.note-pane[data-open]')
  const editor = pane?.querySelector('.tiptap.ProseMirror')
  // A line with words, a picture, or the hint line: never an empty line, which is room like any other.
  const last = [...(editor?.children ?? [])].filter((one) => !one.matches('.mf-offer-holder, .mf-property-holder') && one.getBoundingClientRect().height > 0 && (one.hasAttribute('data-body-hint') || (one.textContent ?? '').trim() || one.querySelector('img'))).pop()?.getBoundingClientRect()
  const why = pane?.querySelector('[data-kept-why]')?.getBoundingClientRect()
  // On a fail, what holds the room: the editor's own box and how it is told to size, and every box between.
  const s = editor && getComputedStyle(editor)
  const pm = editor && { cls: editor.className, bottom: Math.round(editor.getBoundingClientRect().bottom), flex: s.flex, minHeight: s.minHeight, padBottom: s.paddingBottom, spacer: getComputedStyle(editor, '::after').height }
  const between = last && why ? [...(pane?.querySelectorAll('.haligtree-editor-content *') ?? [])].map((one) => [one, one.getBoundingClientRect()]).filter(([, r]) => r.height > 24 && r.top >= last.bottom - 1 && r.bottom <= why.top + 1).slice(0, 6).map(([one, r]) => `${one.tagName.toLowerCase()}.${String(one.className).split(' ').slice(0, 2).join('.')} ${Math.round(r.top)}-${Math.round(r.bottom)}`) : []
  return last && why ? { last: Math.round(last.bottom), why: Math.round(why.top), gap: Math.round(why.top - last.bottom), pm, between } : null
})
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  const gems = await v('items', 'nugget')
  const gem = gems.find((one) => one.kind === 'quote' && one.attribution && one.medium) ?? gems.find((one) => one.attribution)
  await c.send('nugget', gem.id); await h.waitForTimeout(1600)
  const look = await h.evaluate(() => {
    const top = (sel) => { const one = document.querySelector(`.note-pane[data-open] ${sel}`); return one ? Math.round(one.getBoundingClientRect().top) : null }
    const hints = [...document.querySelectorAll('.note-pane[data-open] [data-placeholder]:not([data-composer] *, [data-gloss] *)')].map((one) => getComputedStyle(one, '::before').content).filter((one) => one && one !== 'none' && one !== '""')
    const bar = document.querySelector('[data-composer]')
    const barHint = bar?.querySelector('[data-placeholder]')
    return { bar: bar && { words: barHint && getComputedStyle(barHint, '::before').content, shadow: getComputedStyle(bar.firstElementChild).boxShadow }, quote: top('.tiptap.ProseMirror > :first-child'), caption: top('[data-gem-caption]'), hint: top('[data-body-hint]'), hints, writeOn: !!document.querySelector('[data-write-on]'), heading: document.querySelector('[data-source-links] h3')?.textContent, links: [...document.querySelectorAll('[data-open-source]')].every((one) => !!one.closest('[data-source-foot]')) }
  })
  check('the caption (who said it, the page) sits right under the quote, before where the words go', look.quote !== null && look.caption > look.quote && look.hint > look.caption, JSON.stringify(look))
  // The page's own place to write; the thought bar at its foot is another act ("A thought for later…", flat until taken).
  check('one quiet line says where your words go in the page, and only one', look.hints.length === 1 && /your own words/.test(look.hints[0]) && !look.writeOn, JSON.stringify(look.hints))
  check('the thought bar at the foot says it is a thought for later, another act', look.bar?.words === '"A thought for later…"', JSON.stringify(look.bar))
  check('the foot names its rows "More from this source"', look.heading === 'More from this source' && look.links, JSON.stringify(look))
  // One card (2 Dec, the owner: a large empty gap on a gem's page before "said by" and the rest): from the last line of
  // its body, or its hint line, to "Why I kept this" is 32px at most, never a stretch of the window. Every kind of gem
  // (a quote, a term, a picture), on a wide page and on a narrow one (the page under 40rem, as in a split).
  const kinds = [['quote', gem], ['term', gems.find((one) => one.kind === 'word')], ['picture', gems.find((one) => /Botticelli's Primavera/.test(`${one.title ?? ''} ${one.prompt ?? ''} ${one.line ?? ''}`))]]
  for (const [width, label] of [[1400, 'wide'], [760, 'narrow']]) {
    await c.size(width, 900)
    for (const [kind, one] of kinds) {
      if (!one) { check(`${kind} gem: one is in the sandbox`, false, ''); continue }
      await c.send('nugget', one.id); await h.waitForTimeout(1600)
      const gap = await footGap()
      // Its room to write (7 Dec, the owner: "the area available to add to the note to be obvious") is the editor's
      // own, up to five lines under the title (main.css, the room under a short note): from the editor's foot, not its last line.
      check(`a ${kind} gem's page, ${label}: "Why I kept this" within 32px of the editor's room`, gap && gap.why - gap.pm.bottom >= 0 && gap.why - gap.pm.bottom <= 32 && gap.gap <= 5 * 32 + 32, JSON.stringify(gap))
    }
  }
  await c.size(1400, 900)
  await c.send('nugget', gem.id); await h.waitForTimeout(1600)
  // One left edge: the links list's heading and "More from this source" start where the page's words start.
  const edges = await h.evaluate(() => {
    const left = (el) => el ? Math.round(el.getBoundingClientRect().left) : null
    const pane = document.querySelector('.note-pane[data-open]')
    return { words: left(pane?.querySelector('.tiptap.ProseMirror > p')), links: left(pane?.querySelector('[data-mentions] h3')), source: left(pane?.querySelector('[data-source-links] h3')) }
  })
  // Item 74 (8 Dec): a short gem's foot band stands at the page's foot with the page's room above it, never mid-page.
  const foot = await h.evaluate(() => {
    const pane = document.querySelector('.note-pane[data-open]')
    const r = (el) => el && el.getBoundingClientRect()
    const band = r(pane?.querySelector('[data-note-foot]')), why = r(pane?.querySelector('[data-kept-why]')), box = r(pane?.querySelector('.haligtree-editor-content'))
    return band && why && box ? { bandTop: Math.round(band.top), bandBottom: Math.round(band.bottom), why: Math.round(why.bottom), box: [Math.round(box.top), Math.round(box.bottom)] } : null
  })
  check('a short gem: its foot band stands at the page\'s foot, the room above it', !!foot && foot.bandTop - foot.why >= 56 && foot.bandTop > (foot.box[0] + foot.box[1]) / 2, JSON.stringify(foot))
  check('the links list and "More from this source" share one left edge', edges.source !== null && (edges.links === null || Math.abs(edges.links - edges.source) <= 2), JSON.stringify(edges))
  if (shots) await c.both(`${shots}/gem-page`)
  const quoteBefore = (await blocks())[0]
  const clickedGem = await clickLow()
  await h.keyboard.type('Wilde makes the joke and the book pays for it')
  await h.waitForTimeout(500)
  const after = await blocks()
  check('a click low in the empty page and typing writes under the quote, never into it', clickedGem && after[0] === quoteBefore && after.findIndex((one) => /book pays for it/.test(one)) > 0 && !(await h.locator('.note-pane[data-open] [data-body-hint]').count()), JSON.stringify(after))
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(300); await h.keyboard.press('Meta+z'); await h.waitForTimeout(400)
  // Item 22: the person's hover card, one picture.
  const signed = h.locator('[data-signed-edit] [data-note-hover]').first()
  if (await signed.count()) {
    await signed.hover(); await h.waitForTimeout(1200)
    const card = await h.evaluate(() => {
      const one = document.querySelector('[data-note-preview]')
      return one && { kind: one.querySelector('[data-preview-kind]')?.textContent, figures: one.querySelectorAll('[data-preview-kind] svg').length, portrait: one.querySelectorAll('[data-preview-image]').length }
    })
    check('item 22: a person\'s card shows one picture, never a figure beside the portrait', !!card && card.figures + card.portrait === 1, JSON.stringify(card))
    await h.mouse.move(5, 5)
  } else check('item 22: the signature is there to hover', false, '')
  // A fresh page: the same canvas, a click anywhere in its empty body writes in it.
  const page = await v('article:new')
  await c.send('article', page); await h.waitForTimeout(1600)
  if (shots) await c.both(`${shots}/new-page`)
  await h.locator('.note-pane[data-open] .tiptap.ProseMirror').first().evaluate((one) => one.blur())
  const clickedPage = await clickLow()
  await h.keyboard.type('A first thought')
  await h.waitForTimeout(500)
  const wrote = await blocks()
  check('on a new page, a click low in the empty body and typing puts the words in the page', clickedPage && wrote.some((one) => one === 'A first thought'), JSON.stringify(wrote))
} finally {
  await c.close()
}
done()
