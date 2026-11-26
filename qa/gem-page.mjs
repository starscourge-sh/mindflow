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
// A click low in the page's empty room, well under its last line and nowhere near one: where a person expecting a canvas clicks.
const clickLow = async () => {
  const at = await h.evaluate(() => {
    const editor = document.querySelector('.note-pane[data-open] .tiptap.ProseMirror')
    const box = editor?.getBoundingClientRect()
    const last = [...(editor?.children ?? [])].pop()?.getBoundingClientRect()
    return box && last && { x: box.left + box.width / 2, y: Math.max(last.bottom + 60, box.bottom - 30) }
  })
  await h.mouse.click(at.x, at.y)
  await h.waitForTimeout(250)
}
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
  // One left edge: the links list's heading and "More from this source" start where the page's words start.
  const edges = await h.evaluate(() => {
    const left = (el) => el ? Math.round(el.getBoundingClientRect().left) : null
    const pane = document.querySelector('.note-pane[data-open]')
    return { words: left(pane?.querySelector('.tiptap.ProseMirror > p')), links: left(pane?.querySelector('[data-mentions] h3')), source: left(pane?.querySelector('[data-source-links] h3')) }
  })
  check('the links list and "More from this source" share one left edge', edges.source !== null && (edges.links === null || Math.abs(edges.links - edges.source) <= 2), JSON.stringify(edges))
  if (shots) await c.both(`${shots}/gem-page`)
  const quoteBefore = (await blocks())[0]
  await clickLow()
  await h.keyboard.type('Wilde makes the joke and the book pays for it')
  await h.waitForTimeout(500)
  const after = await blocks()
  check('a click low in the empty page and typing writes under the quote, never into it', after[0] === quoteBefore && after.findIndex((one) => /book pays for it/.test(one)) > 0 && !(await h.locator('.note-pane[data-open] [data-body-hint]').count()), JSON.stringify(after))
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
  await clickLow()
  await h.keyboard.type('A first thought')
  await h.waitForTimeout(500)
  const wrote = await blocks()
  check('on a new page, a click low in the empty body and typing puts the words in the page', wrote.some((one) => one === 'A first thought'), JSON.stringify(wrote))
} finally {
  await c.close()
}
done()
