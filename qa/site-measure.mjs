// Measures the reader's own parts as the app draws them, for the site's live copies (haligtree-site, the cards
// section): each part's boxes, type, colours and shadows, the page's lines of words where they sit, and a sharp
// picture of every state to hold the copy against. Not a test: measuring.
//   qa/run-one.sh <out-dir> site-measure QA_SHOTS=/some/folder BOOKS=/folder/of/pdfs [SHEET=/one/page.pdf] [PARTS=passage,sheet,chapter]
// SHEET is a one-page PDF with a drawing on it (its box, in points, is DRAWING below): the figure scene boxes that drawing.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const OUT = process.env.QA_SHOTS
const B = process.env.BOOKS
const PARTS = (process.env.PARTS ?? 'passage,figure,sheet,chapter').split(',')
const ASKED = process.env.ASKED ?? 'Feared or loved: which is safer?'
// The drawing on SHEET: left, top, width, height in points of a 612 x 792 page.
const DRAWING = [184.5, 66, 243, 330]
mkdirSync(OUT, { recursive: true })
const c = await sandbox({ width: 1920, height: 1206, at: '10:20' })
const { h, v, go, look, send } = c
h.setDefaultTimeout(8000)
const cdp = await h.context().newCDPSession(h)
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1206, deviceScaleFactor: 2, mobile: false })
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => writeFileSync(`${OUT}/${name}.png`, Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'))
const out = {}
/** A part as drawn: every box under `selector` with its place inside the part, its own words and the styles that show. */
const tree = async (name, selector, max = 220) => {
  const got = await h.evaluate(([selector, max]) => {
    const root = [...document.querySelectorAll(selector)].find((one) => one.checkVisibility())
    if (!root) return null
    const base = root.getBoundingClientRect()
    const KEYS = ['color', 'backgroundColor', 'backgroundImage', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textTransform', 'borderRadius', 'padding', 'gap', 'borderTopWidth', 'borderTopColor', 'borderBottomWidth', 'borderBottomColor', 'borderLeftWidth', 'borderLeftColor', 'boxShadow', 'opacity', 'display', 'alignItems', 'justifyContent', 'backdropFilter', 'outline', 'transform']
    const plain = { backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', fontStyle: 'normal', letterSpacing: 'normal', textTransform: 'none', borderRadius: '0px', padding: '0px', gap: 'normal', borderTopWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px', boxShadow: 'none', opacity: '1', alignItems: 'normal', justifyContent: 'normal', backdropFilter: 'none', transform: 'none' }
    const rows = []
    const walk = (el, depth, inherited) => {
      if (rows.length >= max) return
      const s = getComputedStyle(el)
      if (s.display === 'none' || s.visibility === 'hidden') return
      const r = el.getBoundingClientRect()
      const style = {}
      for (const k of KEYS) {
        const value = s[k]
        if (plain[k] === value) continue
        if (/Width$/.test(k) && value === '0px') continue
        if (/Color$/.test(k) && k !== 'color' && k !== 'backgroundColor' && s[k.replace('Color', 'Width')] === '0px') continue
        if (['color', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight'].includes(k) && inherited[k] === value) continue
        if (k === 'outline' && /none|0px/.test(value)) continue
        style[k] = k === 'fontFamily' ? value.split(',').slice(0, 2).join(',') : value
      }
      const words = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).filter(Boolean).join(' ')
      const svg = el.tagName.toLowerCase() === 'svg'
      rows.push({ d: depth, tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class') ?? '').slice(0, 90), mark: [...el.attributes].filter((a) => /^(data-|aria-label|role|placeholder)/.test(a.name)).map((a) => `${a.name}=${a.value.slice(0, 40)}`).join(' '), words: words || (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? `value: ${el.value}` : ''), box: [r.left - base.left, r.top - base.top, r.width, r.height].map((n) => Math.round(n * 10) / 10), style, ...(svg ? { svg: el.outerHTML.replace(/\s+/g, ' ').slice(0, 700) } : {}) })
      if (svg) return
      const next = { color: s.color, fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, lineHeight: s.lineHeight }
      for (const kid of el.children) walk(kid, depth + 1, next)
    }
    walk(root, 0, {})
    return { at: [base.left, base.top, base.width, base.height].map((n) => Math.round(n * 10) / 10), rows }
  }, [selector, max])
  out[name] = got
  console.log(got ? 'PASS' : 'FAIL', 'part', name, got ? `${got.rows.length} boxes at ${got.at.join(',')}` : `nothing shown for ${selector}`)
  return got
}
const saveBig = async (path, name) => {
  const buf = readFileSync(path)
  await h.evaluate(() => { window.__parts = [] })
  for (let i = 0; i < buf.length; i += 3 * 1024 * 1024) await h.evaluate((b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); window.__parts.push(u) }, buf.subarray(i, i + 3 * 1024 * 1024).toString('base64'))
  return h.evaluate((n) => { const total = window.__parts.reduce((a, p) => a + p.length, 0); const all = new Uint8Array(total); let at = 0; for (const p of window.__parts) { all.set(p, at); at += p.length } window.__parts = null; return window.api.saveFile(n, all) }, name)
}
const open = async (src, name, page) => {
  await send('view', 'home'); await wait(700)
  await h.evaluate(([src, page, name]) => window.dispatchEvent(new CustomEvent('haligtree:pdf', { detail: { src, name, page } })), [src, page, name])
  await h.waitForSelector(`.pdf-reader .pdf-page[data-page="${page}"] .textLayer span`, { timeout: 20000 }); await wait(2500)
}
/** A sentence's place on its page: the range across exactly its words. */
const find = (sentence, page) => h.evaluate(([page, sentence]) => {
  const nodes = []
  for (const s of document.querySelectorAll(`.pdf-reader .pdf-page[data-page="${page}"] .textLayer span`)) for (const n of s.childNodes) if (n.nodeType === 3) nodes.push(n)
  let text = ''; const at = []
  for (const n of nodes) { at.push(text.length); text += n.data }
  const m = new RegExp(sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*')).exec(text)
  if (!m) return null
  const pos = (i) => { let k = 0; while (k + 1 < nodes.length && at[k + 1] <= i) k++; return [nodes[k], i - at[k]] }
  const [sn, so] = pos(m.index), [en, eo] = pos(m.index + m[0].length)
  const r = document.createRange(); r.setStart(sn, so); r.setEnd(en, eo)
  const rects = [...r.getClientRects()].filter((q) => q.width > 1)
  return { first: { x: rects[0].left, y: rects[0].top + rects[0].height / 2 }, last: { x: rects.at(-1).right, y: rects.at(-1).top + rects.at(-1).height / 2 }, rects: rects.map((q) => [q.left, q.top, q.width, q.height].map((n) => Math.round(n * 10) / 10)) }
}, [page, sentence])
/** The page's words, line by line, placed inside the page. */
const lines = (name, page) => h.evaluate((page) => {
  const el = document.querySelector(`.pdf-reader .pdf-page[data-page="${page}"]`)
  const base = el.getBoundingClientRect()
  const canvas = el.querySelector('canvas')
  return {
    page: [base.left, base.top, base.width, base.height].map((n) => Math.round(n * 10) / 10),
    reader: (() => { const r = document.querySelector('.pdf-reader').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((n) => Math.round(n)) })(),
    canvas: canvas ? [canvas.width, canvas.height] : null,
    lines: [...el.querySelectorAll('.textLayer span')].filter((s) => s.textContent.trim()).map((s) => { const r = s.getBoundingClientRect(); const cs = getComputedStyle(s); return { t: s.textContent, box: [r.left - base.left, r.top - base.top, r.width, r.height].map((n) => Math.round(n * 10) / 10), size: cs.fontSize, family: cs.fontFamily } })
  }
}, page).then((got) => { out[name] = got; console.log('PASS', 'lines', name, got.lines.length) })
const pick = async (w) => {
  await h.mouse.move(w.first.x + 1, w.first.y, { steps: 12 }); await wait(200)
  await h.mouse.down()
  for (let i = 1; i <= 24; i++) { const t = i / 24; await h.mouse.move(w.first.x + 1 + (w.last.x - 2 - w.first.x) * t, w.first.y + (w.last.y - w.first.y) * t); await wait(20) }
  await h.mouse.up(); await wait(700)
}
const part = async (name, fn) => { if (!PARTS.includes(name.split('-')[0])) return; try { await fn() } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); await shot(`${name}-error`).catch(() => {}) } }
const shutPanels = async () => {
  for (const label of ['Sidebar', 'Details']) {
    const b = h.locator(`.pdf-reader .pdf-reader-bar button[aria-label="${label}"]:visible`).first()
    if (await b.count() && await b.getAttribute('data-active-state') === 'on') { await b.click(); await wait(800) }
  }
}
/** How a part answers the pointer: the cursor it asks for, and its fill and colour with the pointer on it and off it. */
const feel = async (name, selector) => {
  const one = h.locator(selector).first()
  if (!(await one.count())) return console.log('FAIL', 'feel', name, `nothing for ${selector}`)
  const read = () => one.evaluate((el) => { const s = getComputedStyle(el); return { cursor: s.cursor, backgroundColor: s.backgroundColor, color: s.color, boxShadow: s.boxShadow, transform: s.transform, transition: s.transition.slice(0, 160) } })
  await h.mouse.move(2, 640); await wait(350)
  const off = await read()
  await one.hover(); await wait(450)
  out[name] = { off, on: await read() }
  console.log('PASS', 'feel', name, JSON.stringify(out[name].on).slice(0, 160))
}
/** Review's list of cards, searched down to one: the page before its row is opened and after. */
const inReview = async (name, find, link) => {
  await go('review', ':cards'); await wait(1800)
  const box = h.getByPlaceholder(/Search cards/).first()
  if (await box.count()) { await box.click(); await h.keyboard.type(find, { delay: 20 }); await wait(1400) }
  await h.mouse.move(2, 640); await wait(400)
  await h.evaluate(() => { let el = document.querySelector('input[placeholder*="Search cards"]'); while (el?.parentElement && !(el.getBoundingClientRect().width > 1500 && el.getBoundingClientRect().height > 1000)) el = el.parentElement; el?.setAttribute('data-site-review', '') })
  await shot(`${name}-5-in-review`)
  await tree(`review-page-${name}`, '[data-site-review]', 400)
  const row = h.locator('[data-site-review]').getByText(ASKED_NOW).first()
  await feel(`review-row-${name}`, `[data-site-review] :text("${ASKED_NOW}")`)
  await shot(`${name}-5b-row-under-pointer`)
  if (await row.count()) { await row.click(); await wait(1200) }
  await h.mouse.move(2, 640); await wait(400)
  await shot(`${name}-6-card-open`)
  await tree(`review-open-${name}`, '[data-site-review]', 400)
  await h.evaluate((link) => { const el = [...document.querySelectorAll('*')].find((n) => n.childElementCount === 0 && n.textContent?.includes(link)); let box = el; for (let i = 0; i < 5 && box?.parentElement; i++) { box = box.parentElement; if (box.getBoundingClientRect().height > 70) break } box?.setAttribute('data-site-card', '') }, link)
  await tree(`review-card-${name}`, '[data-site-card]')
}
let ASKED_NOW = ASKED
const colours = () => h.evaluate(() => { const s = getComputedStyle(document.documentElement); const names = ['--background', '--foreground', '--card', '--popover', '--primary', '--primary-foreground', '--muted', '--muted-foreground', '--border', '--mf-muted', '--mf-muted-strong', '--tt-border-color', '--accent', '--ring', '--float', '--mf-float']; return Object.fromEntries(names.map((n) => [n, s.getPropertyValue(n).trim()])) })

try {
  await v('onboarding:set', { pageHints: false }).catch(() => {})
  for (const t of (process.env.LOOKS ?? 'light,gruvbox').split(',')) {
    const L = t === 'light' ? 'paper' : t
    await look(t); await wait(900)
    out[`colours-${L}`] = await colours()

    // ── A passage becomes a card: The Prince, p. 52 ──
    await part(`passage-${L}`, async () => {
      const sentence = 'it is much safer to be feared than loved, if one of the two has to be wanting.'
      const src = await saveBig(`${B}/The_Prince-Niccolo_Machiavelli.pdf`, 'The Prince.pdf')
      await open(src, 'The Prince.pdf', 52); await shutPanels()
      await h.mouse.move(2, 640); await wait(600)
      await shot(`passage-${L}-0-page`)
      await lines(`passage-lines-${L}`, 52)
      await tree(`reader-bar-${L}`, '.pdf-reader .pdf-reader-bar')
      await tree(`reader-${L}`, '.pdf-reader', 40)
      out[`cursor-words-${L}`] = await h.evaluate(() => getComputedStyle(document.querySelector('.pdf-reader .pdf-page[data-page="52"] .textLayer span')).cursor)
      await feel(`bar-button-${L}`, '.pdf-reader .pdf-reader-bar button[aria-label="Keep a figure"]:visible')
      await shot(`passage-${L}-0b-tool-under-pointer`)
      await h.mouse.move(2, 640); await wait(300)
      const w = await find(sentence, 52)
      out[`passage-picked-${L}`] = w
      await pick(w)
      await shot(`passage-${L}-1-picked`)
      await tree(`keep-bar-${L}`, '.pdf-keep-bar')
      out[`passage-marks-${L}`] = await h.evaluate(() => [...document.querySelectorAll('.pdf-reader ::selection, .pdf-reader .pdf-pick, .pdf-reader [data-pick]')].length)
      await h.keyboard.press('c'); await wait(900)
      await shot(`passage-${L}-2-ask-empty`)
      const focused = await h.evaluate(() => { let el = document.activeElement; for (let i = 0; i < 6 && el && el.parentElement; i++) { if (/Answer:/.test(el.textContent ?? '') || el.querySelector?.('input, textarea') && /Answer:/.test(el.parentElement.textContent ?? '')) break; el = el.parentElement } el?.setAttribute('data-site-ask', ''); return el?.outerHTML.slice(0, 300) })
      console.log('ask bar is', focused)
      await tree(`ask-empty-${L}`, '[data-site-ask]')
      await h.keyboard.type(ASKED, { delay: 20 }); await wait(500)
      await shot(`passage-${L}-3-ask-typed`)
      await tree(`ask-typed-${L}`, '[data-site-ask]')
      await h.keyboard.press('Enter'); await wait(1200)
      await shot(`passage-${L}-4-made`)
      await tree(`toast-${L}`, '[data-sonner-toast], [data-toast], [role="status"]')
      await wait(600)
      // The notice's own words open what was made: where a press on them lands (VIA_NOTICE), instead of walking to Review.
      if (process.env.VIA_NOTICE) {
        await feel(`notice-words-${L}`, '[data-toast-made]')
        await shot(`passage-${L}-4b-notice-under-pointer`)
        await h.locator('[data-toast-made]').first().click(); await wait(1800)
        await h.mouse.move(2, 640); await wait(400)
        await shot(`passage-${L}-7-opened-from-notice`)
        await h.evaluate(() => { let el = document.elementFromPoint(1000, 600); while (el?.parentElement && !(el.getBoundingClientRect().width > 1500 && el.getBoundingClientRect().height > 1000)) el = el.parentElement; el?.setAttribute('data-site-opened', '') })
        await tree(`opened-from-notice-${L}`, '[data-site-opened]', 300)
        return
      }
      ASKED_NOW = ASKED
      await inReview(`passage-${L}`, 'feared', 'The Prince, p')
    })

    // ── A figure boxed: the tool, the box while it is drawn, and its bar ──
    await part(`figure-${L}`, async () => {
      const src = await saveBig(`${B}/Frankenstein-Mary_Shelley.pdf`, 'Frankenstein.pdf')
      await open(src, 'Frankenstein.pdf', 151); await shutPanels()
      await lines(`chapter-lines-${L}`, 151)
      const b = await h.evaluate(() => { const r = document.querySelector('.pdf-reader .pdf-page[data-page="151"]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
      const shown = h.locator('.pdf-reader .pdf-reader-bar button[aria-label="Keep a figure"]:visible').first()
      if (await shown.count()) await shown.click()
      else { await h.click('.pdf-reader .pdf-reader-bar button[aria-label="More"]'); await wait(300); await h.click('[data-fit-menu] [data-tool="Keep a figure"]') }
      await wait(700)
      const x = b.x + b.w * 0.2, y = Math.max(b.y + 140, 260), w = b.w * 0.5, hh = 240
      await h.mouse.move(x, y); await h.mouse.down()
      for (let i = 1; i <= 12; i++) { await h.mouse.move(x + w * i / 12, y + hh * i / 12); await wait(25) }
      await shot(`figure-${L}-0-drawing`)
      await h.evaluate(() => { const el = [...document.querySelectorAll('.pdf-reader *')].filter((n) => n.childElementCount === 0 && getComputedStyle(n).position === 'absolute' && Math.abs(n.getBoundingClientRect().height - 240) < 12).pop(); el?.setAttribute('data-site-snip', ''); return el?.outerHTML.slice(0, 200) }).then((s) => console.log('snip box is', s))
      await tree(`snip-box-${L}`, '[data-site-snip]')
      await h.mouse.up(); await wait(1200)
      await shot(`figure-${L}-1-boxed`)
      await tree(`keep-bar-figure-${L}`, '.pdf-keep-bar')
      await h.locator('.pdf-keep-bar button[aria-label="Card"]').first().click(); await wait(900)
      await shot(`figure-${L}-2-ask`)
      await h.keyboard.type('What does this figure prove?', { delay: 20 }); await wait(400)
      await h.keyboard.press('Enter'); await wait(1200)
      await shot(`figure-${L}-3-made`)
    })

    // ── A drawing boxed on a one-page sheet: where the app puts each bar, and the card with the picture as its answer ──
    await part(`sheet-${L}`, async () => {
      const src = await saveBig(process.env.SHEET, 'Vitruvian Man.pdf')
      await open(src, 'Vitruvian Man.pdf', 1); await shutPanels()
      await h.mouse.move(2, 640); await wait(500)
      await shot(`sheet-${L}-0-page`)
      await lines(`sheet-lines-${L}`, 1)
      await tree(`sheet-bar-${L}`, '.pdf-reader .pdf-reader-bar')
      const b = await h.evaluate(() => { const r = document.querySelector('.pdf-reader .pdf-page[data-page="1"]').getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 612 } })
      await h.locator('.pdf-reader .pdf-reader-bar button[aria-label="Keep a figure"]:visible').first().click(); await wait(700)
      await shot(`sheet-${L}-1-tool-on`)
      await tree(`sheet-bar-tool-on-${L}`, '.pdf-reader .pdf-reader-bar')
      out[`cursor-snip-${L}`] = await h.evaluate(() => getComputedStyle(document.querySelector('.pdf-snip-layer')).cursor)
      // Half an em (7.5 pt) clear of the drawing on every side.
      const [x, y, w, hh] = [b.x + (DRAWING[0] - 7.5) * b.k, b.y + (DRAWING[1] - 7.5) * b.k, (DRAWING[2] + 15) * b.k, (DRAWING[3] + 15) * b.k]
      out[`sheet-drag-${L}`] = [x, y, w, hh].map((n) => Math.round(n * 10) / 10)
      await h.mouse.move(x, y, { steps: 10 }); await h.mouse.down()
      for (let i = 1; i <= 16; i++) { await h.mouse.move(x + w * i / 16, y + hh * i / 16); await wait(25) }
      await shot(`sheet-${L}-2-drawing`)
      await tree(`sheet-snip-${L}`, '.pdf-snip-box')
      await h.mouse.up(); await wait(1200)
      await shot(`sheet-${L}-3-boxed`)
      await tree(`sheet-keep-bar-${L}`, '.pdf-keep-bar')
      await feel(`keep-bar-button-${L}`, '.pdf-keep-bar button[aria-label="Card"]')
      await shot(`sheet-${L}-3b-card-under-pointer`)
      await h.locator('.pdf-keep-bar button[aria-label="Card"]').first().click(); await wait(900)
      await shot(`sheet-${L}-4-ask`)
      await tree(`sheet-ask-${L}`, '.pdf-why')
      ASKED_NOW = 'What does the Vitruvian Man show?'
      await h.keyboard.type(ASKED_NOW, { delay: 20 }); await wait(400)
      await shot(`sheet-${L}-5a-ask-typed`)
      await h.keyboard.press('Enter'); await wait(1200)
      await shot(`sheet-${L}-5c-made`)
      await tree(`sheet-toast-${L}`, '[data-sonner-toast], [data-toast], [role="status"]')
      await wait(600)
      await inReview(`sheet-${L}`, 'vitruvian', 'Vitruvian Man, p')
    })

    // ── Five cards from the pages in front of you ──
    await part(`chapter-${L}`, async () => {
      if (!PARTS.includes('figure')) { const src = await saveBig(`${B}/Frankenstein-Mary_Shelley.pdf`, 'Frankenstein.pdf'); await open(src, 'Frankenstein.pdf', 151); await shutPanels(); await lines(`chapter-lines-${L}`, 151) }
      await h.mouse.move(2, 640); await wait(400)
      const ask = '.pdf-reader .pdf-reader-bar button[aria-label="Five cards from this chapter"]'
      if (await h.locator(ask).first().isVisible().catch(() => false)) { await shot(`chapter-${L}-0-bar`); await h.click(ask) }
      else {
        await h.click('.pdf-reader .pdf-reader-bar button[aria-label="More"]'); await wait(700)
        await shot(`chapter-${L}-0-menu`)
        await tree(`more-menu-${L}`, '[data-fit-menu]')
        await h.locator('[data-fit-menu] [data-tool="Five cards from this chapter"]').first().click()
      }
      await wait(900)
      await shot(`chapter-${L}-1-reading`)
      await tree(`cards-reading-${L}`, '.chapter-cards')
      const end = Date.now() + 90000
      while (Date.now() < end && !(await h.locator('[data-chapter-card-keep]').count())) await wait(400)
      await wait(1200)
      await h.mouse.move(2, 640); await wait(300)
      await shot(`chapter-${L}-2-cards`)
      await tree(`cards-${L}`, '.chapter-cards', 400)
      out[`cards-words-${L}`] = await h.evaluate(() => [...document.querySelectorAll('.chapter-card')].map((one) => ({ q: one.querySelector('.chapter-card-question')?.value, a: one.querySelector('.chapter-card-answer')?.value, from: one.querySelector('.chapter-card-link')?.textContent })))
      const keep = h.locator('[data-chapter-card-keep]').first()
      await feel(`draft-keep-${L}`, '[data-chapter-card-keep]')
      await shot(`chapter-${L}-2b-keep-under-pointer`)
      if (await keep.count()) { await keep.click(); await wait(900); await h.mouse.move(2, 640); await shot(`chapter-${L}-3-one-kept`); await tree(`cards-kept-${L}`, '.chapter-cards', 400) }
      // The rest in one press: the button at the panel's foot, whatever it says now.
      const rest = h.locator('.chapter-cards button').filter({ hasText: /Keep the \d+ left/ }).first()
      if (await rest.count()) {
        await feel(`draft-rest-${L}`, '.chapter-cards button:has-text("left")')
        await rest.click(); await wait(1400); await h.mouse.move(2, 640); await wait(300)
        await shot(`chapter-${L}-4-all-kept`); await tree(`cards-all-kept-${L}`, '.chapter-cards', 400)
      } else console.log('FAIL', 'chapter', 'no “Keep the N left” button')
      const close = h.locator('.chapter-cards-close').first()
      if (await close.count()) await close.click().catch(() => {})
    })
  }
} finally {
  writeFileSync(`${OUT}/measure.json`, JSON.stringify(out, null, 1))
  console.log('measured:', Object.keys(out).length, 'parts')
  await c.close()
}
