// Look script for the 2 Dec polish batch (work list items 295, 296, 315, 316, 308), for the lead to run once and read
// by eye. Each part is a person's own moment, with the numbers that say whether it holds and a picture of it:
//   295  a reader opens a long-named book of 1,100 pages, goes to page 1034: the name is whole (or on two lines), the
//        tab keeps more of it, and the page field's digits clear its box.
//   296  an everyday user opens Tasks' Display: every row's name keeps one line ("New tasks go").
//   315  the Inbox has no Note / Task / Term / Link chips; a term reads as its word over its meaning.
//   316  a student draws: a triangle from the bar, the drawing made large is rounded and its "…" menu opens over it,
//        a pinch (⌃ wheel) zooms and two fingers pan; the tools sit on one centre line.
//   308  a page pulled past its top gives (at most 80px) and springs back when the fingers lift.
// QA_SHOTS=/tmp/shots for the pictures. Run: qa/run-one.sh out-gate zz-polish-batch QA_SHOTS=/tmp/shots
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'

const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS ?? '/tmp'
const TITLE = 'Computer Systems: A Programmer’s Perspective, Third Edition'

const dir = mkdtempSync(join(tmpdir(), 'zz-polish-'))
const file = join(dir, 'computer-systems.pdf')
const pdf = await PDFDocument.create()
pdf.setTitle(TITLE)
const font = await pdf.embedFont(StandardFonts.TimesRoman)
for (let n = 1; n <= 1100; n++) pdf.addPage([400, 560]).drawText(`Page ${n}`, { x: 40, y: 500, size: 18, font })
writeFileSync(file, await pdf.save())

const c = await sandbox({ width: 1280, height: 820 })
const { h, v, go } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = (name) => h.screenshot({ path: `${SHOTS}/polish-${name}.png` })
try {
  await v('settings:set', { sounds: false, hintRate: 0, countIn: false }).catch(() => {})

  // 295: the book's name and its page field.
  const told = await h.evaluate((path) => window.api.haligtree('media:add', [{ path }]), file)
  const book = told.added?.[0]
  check('295: the book went into Files', !!book, JSON.stringify(told).slice(0, 160))
  if (book) {
    await go('media')
    await h.locator('[data-page=media] [data-media-kinds] button', { hasText: 'Books' }).first().click()
    await wait(1000)
    await h.locator(`[data-library] [data-book="${book.src}"]`).click()
    await h.locator('.pdf-reader-bar').waitFor({ timeout: 8000 })
    await wait(1200)
    const field = h.locator('.pdf-reader-bar input.pdf-reader-page-field')
    await field.click()
    await h.keyboard.press('Meta+a')
    await h.keyboard.type('1034')
    await h.keyboard.press('Enter')
    await wait(800)
    const bar = await h.evaluate(() => {
      const title = document.querySelector('.pdf-reader-title')
      const input = document.querySelector('.pdf-reader-bar input.pdf-reader-page-field')
      const tab = document.querySelector('[data-tab-on] [data-tab-name]')
      const lines = title ? Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)) : 0
      return {
        whole: title ? title.scrollHeight <= title.clientHeight + 1 : false,
        lines,
        // The room the digits have inside the box, each side.
        air: input ? Math.round((input.clientWidth - input.scrollWidth) / 2 + parseFloat(getComputedStyle(input).paddingLeft)) : -1,
        fieldFits: input ? input.scrollWidth <= input.clientWidth : false,
        value: input?.value,
        tab: tab ? { shown: Math.round(tab.clientWidth), needs: tab.scrollWidth } : null
      }
    })
    check('295: the book’s name shows whole in the head, on one or two lines', bar.whole && bar.lines <= 2, JSON.stringify(bar))
    check('295: the page field’s “1034” never touches its edges (3px or more each side)', bar.fieldFits && bar.air >= 3 && bar.value === '1034', JSON.stringify(bar))
    console.log(`  the open tab shows ${bar.tab?.shown}px of the ${bar.tab?.needs}px its name needs`)
    await shot('295-reader-head')
  }

  // 296: Tasks' Display, sorted in your own order, shows "New tasks go": every row name on one line.
  await go('today')
  await h.locator('[data-display]').first().click()
  await wait(600)
  // Lines counted from the words themselves (a range over them), not the box, which is as tall as its picker's line.
  const labels = await h.evaluate(() => [...document.querySelectorAll('.mf-panel-names [data-panel-row] > :first-child')].map((one) => {
    const range = document.createRange()
    range.selectNodeContents(one)
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)))
    return { text: one.textContent.trim(), lines: tops.size, x: Math.round(one.nextElementSibling?.getBoundingClientRect().left ?? 0) }
  }))
  check('296: every Display row’s name keeps one line', labels.length > 0 && labels.every((one) => one.lines === 1), JSON.stringify(labels))
  check('296: every picker in Display starts at one edge, across its islands', new Set(labels.map((one) => one.x)).size === 1, JSON.stringify(labels))
  check('296: “New tasks go” is among them', labels.some((one) => one.text === 'New tasks go'), JSON.stringify(labels.map((one) => one.text)))
  await shot('296-tasks-display')
  await h.keyboard.press('Escape')

  // 315: the Inbox has no kind chips; a term in it reads as its word over its meaning.
  await go('inbox')
  await wait(1200)
  const inbox = await h.evaluate(() => ({
    kinds: [...document.querySelectorAll('[data-page] [data-filter-chips] button[aria-pressed]')].map((one) => one.textContent.trim()),
    terms: document.querySelectorAll('[data-page] [data-head-word]').length
  }))
  check('315: no Note, Task, Term or Link chips over the Inbox', !inbox.kinds.some((one) => /^(Note|Task|Term|Link)$/.test(one)), JSON.stringify(inbox))
  console.log(`  terms drawn as word and meaning in the Inbox: ${inbox.terms}`)
  await shot('315-inbox')

  // 308: pulled past the top, the page gives, then springs back as the fingers lift.
  const box = h.locator('[data-page] .overflow-y-auto, [data-page] [data-page-dock-scroll]').first()
  const at = await box.boundingBox().catch(() => null)
  if (at) {
    await h.mouse.move(at.x + at.width / 2, at.y + 120)
    await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:swipe-phase', { detail: 'began' })))
    for (let i = 0; i < 12; i++) (await h.mouse.wheel(0, -60), await wait(16))
    // The page's own content, marked so the checks after read the same element (other parts of a page move too).
    const pulled = await h.evaluate(() => {
      const moved = [...document.querySelectorAll('[data-page] *')].find((one) => one.style?.transform?.startsWith('translateY('))
      moved?.setAttribute('data-zz-band', '')
      return moved ? parseFloat(moved.style.transform.slice(11)) : 0
    })
    await shot('308-pulled')
    // Filmed as it springs back: where the page stands on every frame for half a second, read from its drawn transform.
    const film = h.evaluate(() => new Promise((resolve) => {
      const moved = document.querySelector('[data-zz-band]')
      const out = []
      const t0 = performance.now()
      const look = () => {
        const m = moved ? new DOMMatrix(getComputedStyle(moved).transform === 'none' ? undefined : getComputedStyle(moved).transform) : null
        out.push([Math.round(performance.now() - t0), m ? Math.round(m.m42 * 10) / 10 : null])
        if (performance.now() - t0 < 500) requestAnimationFrame(look)
        else resolve(out)
      }
      requestAnimationFrame(look)
    }))
    await h.evaluate(() => window.dispatchEvent(new CustomEvent('haligtree:swipe-phase', { detail: 'ended' })))
    const frames = await film
    const steps = frames.slice(1).map(([, y], i) => Math.abs((y ?? 0) - (frames[i][1] ?? 0)))
    console.log(`  spring back, [ms, px] per frame: ${JSON.stringify(frames)}`)
    check('308: the spring back glides (no frame moves more than 20px)', Math.max(...steps) <= 20, `largest step ${Math.max(...steps)}px`)
    await wait(100)
    const after = await h.evaluate(() => { const one = document.querySelector('[data-zz-band]'); return one ? one.style.transform || getComputedStyle(one).transform : 'gone' })
    check('308: past the top the page gives, a little and no more than 80px', pulled > 5 && pulled <= 80, `${pulled}px`)
    check('308: it springs back once the fingers lift', after === 'none' || after === '', after)
  } else check('308: found the page’s scroller', false)

  // 316: a drawing in a note.
  const id = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph' }] } }))
  await c.send('capture', id)
  await wait(1300)
  const ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
  await h.locator(ED).first().click()
  await h.keyboard.type('/Drawing', { delay: 25 })
  await wait(500)
  await h.keyboard.press('Enter')
  await wait(2500)
  await h.locator('.tiptap-excalidraw').first().scrollIntoViewIfNeeded()
  const centres = await h.evaluate(() => [...document.querySelectorAll('.tiptap-excalidraw [role=toolbar][aria-label=Tools] button svg')].map((one) => { const r = one.getBoundingClientRect(); return Math.round((r.top + r.bottom) * 5) / 10 }))
  check('316: the tools’ icons share one centre line', centres.length > 0 && Math.max(...centres) - Math.min(...centres) <= 0.5, JSON.stringify(centres))
  await h.locator('.tiptap-excalidraw button[aria-label="Triangle"]').first().click()
  await wait(500)
  const lines = await h.evaluate(() => [...document.querySelectorAll('.tiptap-excalidraw')].length)
  await shot('316-triangle')
  await h.locator('.tiptap-excalidraw button[aria-label="Open in full screen"]').first().click()
  await wait(900)
  const frame = await h.evaluate(() => { const f = document.querySelector('body > .mf-canvas-frame.is-full'); return f ? { radius: getComputedStyle(f).borderTopLeftRadius, left: Math.round(f.getBoundingClientRect().left) } : null })
  check('316: the drawing made large has rounded corners, a little in from the window', !!frame && parseFloat(frame.radius) >= 10 && frame.left > 0, JSON.stringify(frame))
  const zoom = () => h.locator('body > .mf-canvas-frame.is-full button[aria-label="Back to 100%"]').first().textContent()
  const canvas = await h.locator('body > .mf-canvas-frame.is-full canvas.interactive').first().boundingBox()
  if (canvas) {
    const before = await zoom()
    await h.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2)
    await h.keyboard.down('Control')
    for (let i = 0; i < 6; i++) (await h.mouse.wheel(0, -20), await wait(16))
    await h.keyboard.up('Control')
    await wait(300)
    const after = await zoom()
    check('316: a pinch (⌃ and the wheel) zooms the drawing', before !== after, `${before} → ${after}`)
  }
  await shot('316-full')
  await h.locator('body > .mf-canvas-frame.is-full button[aria-label="More"]').first().click()
  await wait(400)
  const menu = await h.evaluate(() => {
    const content = document.querySelector('[role=menu]')
    if (!content) return null
    const r = content.getBoundingClientRect()
    return { over: !!document.elementFromPoint(r.left + r.width / 2, r.top + 20)?.closest('[role=menu]') }
  })
  check('316: “…” opens its menu over the drawing made large', !!menu?.over, JSON.stringify(menu))
  await shot('316-full-menu')
  await h.keyboard.press('Escape')
  await h.keyboard.press('Escape')
  console.log(`  drawings in the note: ${lines}`)
  if (c.errors.length) console.log(c.errors.join('\n'))
} finally {
  await c.close()
  rmSync(dir, { recursive: true, force: true })
}
done()
