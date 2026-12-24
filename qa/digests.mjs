// batch: own launch, it lays the example book down afresh on its own Sunday (sandbox({ weekday }))
// Every digest, page by page, as an everyday reader meets them on a Sunday evening (the owner, 13 Dec: "the digest is
// also good because it is rife with visual bugs", "remember that there are different digests"): the week's opened from
// its ticket on Home, the month's and the year's from ⌘K. Each is turned through by the keys, held on every page (P),
// and each page read as it stands: nothing cut off or spilling out of the card, nothing over anything else. The opening,
// one turn and the close are read frame by frame for anything that jumps.
//   qa/run-one.sh out-x digests [QA_ONLY=page|pieces|week|month|year] [QA_SHOTS=/some/folder] [QA_LOOKS=light,dark] [QA_FIRST=1]
//     [QA_LOOK=dark] [QA_WIDTH=620]
// QA_LOOK: the look the whole walk is read in (the owner, 13 Dec: every digest page "light and dark, wide and narrow");
// QA_WIDTH: the window's width (under 1151 the foot's ‹ › take over from the side arrows, under 640 the slider is the
// whole window). The standing set walks light at 1300, and dark at 1000 and at 620.
// QA_FIRST=1: a brand-new book with a first week in it (four notes), not the sandbox: pages with almost nothing to say.
// QA_ONLY=page: the plain page every way to a digest opens since 24 Dec (digest-page.tsx), as an everyday reader has it on
// a Sunday evening; with QA_FIRST=1, as a first-timer who has put nothing in yet. The week, month and year parts turn
// through the told digest (wrap-story.tsx Story), which nothing opens now: they wait with it.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { crc32 } from 'node:zlib'
import { checks, paintedFrames, jumpsIn } from './harness.mjs'
import { pastArrival, sandbox } from './sandbox-lib.mjs'

// Hal AI on, as a stand-in in main (main/write.ts), so the week's draft page is there as a person with it has it.
process.env.HALIGTREE_QA_CAPS ??= 'ai'
const FIRST = !!process.env.QA_FIRST
if (FIRST) {
  process.env.QA_ARGS = ''
  process.env.QA_DATA = mkdtempSync(join(process.env.QA_DATA ? dirname(process.env.QA_DATA) : tmpdir(), 'digests-first-'))
}
const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const ONLY = (process.env.QA_ONLY ?? 'week,month,year').split(',')
const LOOK = process.env.QA_LOOK ?? 'light'
const LOOKS = (process.env.QA_LOOKS ?? LOOK).split(',')
const WIDTH = Number(process.env.QA_WIDTH) || 1300
const { check, done } = checks()
const s = await sandbox({ width: WIDTH, height: 860, at: '19:30', weekday: 0, seeded: !FIRST })
const { h, v } = s
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
// `of`: one part of the page alone (a locator), for a picture of that part; the whole window without it.
const shot = async (name, of = h) => {
  if (!SHOTS) return
  for (const look of LOOKS) {
    if (LOOKS.length > 1 || look !== LOOK) (await s.look(look), await wait(1500))
    await of.screenshot({ path: join(SHOTS, `${name}-${look}.png`), timeout: 10000 }).catch((error) => console.log(`shot ${name} not taken: ${error.message.split('\n')[0]}`))
  }
  if (LOOKS.at(-1) !== LOOK) (await s.look(LOOK), await wait(1200))
}
// A quick frame for a run of them, named by its time since `t0`.
const frames = async (name, ms, every = 50) => {
  if (!SHOTS) return
  // A burst of at most a second, only through a move: pictures every 50 ms load the whole Mac (the lead, 13 Dec).
  ms = Math.min(ms, 1000)
  const t0 = Date.now()
  for (let n = 0; n < 400 && Date.now() - t0 < ms; n++) {
    const t = Date.now()
    await h.screenshot({ path: join(SHOTS, `${name}-${String(t - t0).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 50, scale: 'css', timeout: 3000 }).catch(() => {})
    const left = every - (Date.now() - t)
    if (left > 0) await wait(left)
  }
}
// The way out a person sees: “Finish” on the last page, the ✕ on any other.
const leave = async () => {
  const last = await h.evaluate(() => { const one = document.querySelector('[data-wrap-foot] [data-wrap-finish]'); return !!one && Number(getComputedStyle(one).opacity) > 0.5 })
  await h.locator(last ? '[data-wrap-foot] [data-wrap-finish]' : '[data-wrap-foot] [data-wrap-close]').click().catch(() => h.keyboard.press('Escape'))
}
const kindNow = () => h.evaluate(() => document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-card') ?? '')
const atNow = () => h.evaluate(() => Number(document.querySelector('[data-wrap-story]')?.getAttribute('data-wrap-at') ?? -1))
// What a page shows plainly wrong: words cut off or spilling past the card, a part outside the card, two runs of words
// over each other. Read inside the page, on the page as it stands.
const faults = () => h.evaluate(() => {
  const out = []
  const card = document.querySelector('[data-wrap-room]')?.getBoundingClientRect()
  const area = document.querySelector('[data-wrap-page-area]')
  if (!card || !area) return ['no card']
  const texts = []
  const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(), n = 0; node && n < 800; node = walker.nextNode(), n++) {
    const text = node.textContent.trim()
    const el = node.parentElement
    if (!text || !el) continue
    const style = getComputedStyle(el)
    // Not drawn at all (display: none here or above it, like the days page's key line in a wide window): nothing to cut.
    if (style.visibility === 'hidden' || Number(style.opacity) === 0 || el.closest('[aria-hidden="true"], .sr-only') || !el.checkVisibility()) continue
    const range = document.createRange(); range.selectNodeContents(node)
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue
      if (r.left < card.left - 1 || r.right > card.right + 1 || r.top < card.top - 1 || r.bottom > card.bottom + 1) out.push(`past the card: "${text.slice(0, 40)}"`)
      // Only the band the letters fill, not the line's leading (a big figure's tall line box over its own label is no
      // fault), and never text on a thing turned in depth (the book on the figures page), whose boxes are its shadow.
      const fs = parseFloat(style.fontSize), band = Math.min(r.height, fs * 0.8)
      let turned = false
      for (let up = el; up && up !== area && !turned; up = up.parentElement) turned = getComputedStyle(up).transform.startsWith('matrix3d')
      // A line a clamp hides (a receipt row's third line under its "line-clamp-2") is not on the page: never over anything.
      let clip = null
      for (let up = el; up && up !== area && !clip; up = up.parentElement) if (getComputedStyle(up).overflow !== 'visible') clip = up.getBoundingClientRect()
      // Hidden when less than half of the line shows inside its clip (a clamped line can start a pixel above the clip's foot).
      const hidden = clip && (Math.min(r.bottom, clip.bottom) - Math.max(r.top, clip.top) < r.height / 2 || Math.min(r.right, clip.right) - Math.max(r.left, clip.left) < r.width / 2)
      if (!turned && !hidden) texts.push({ text: text.slice(0, 30), r: { left: r.left, right: r.right, top: r.top + (r.height - band) / 2, bottom: r.bottom - (r.height - band) / 2, height: band }, el })
    }
    // Cut by a box that clips it, with no "…" said.
    for (let up = el; up && up !== area; up = up.parentElement) {
      const s = getComputedStyle(up)
      if (s.overflow === 'visible' && s.overflowX === 'visible' && s.overflowY === 'visible') continue
      const c = up.getBoundingClientRect()
      const rr = range.getBoundingClientRect()
      if (s.textOverflow === 'ellipsis' || up.style.webkitLineClamp || s.webkitLineClamp !== 'none') break
      if (rr.right > c.right + 1.5 || rr.bottom > c.bottom + 1.5 || rr.left < c.left - 1.5 || rr.top < c.top - 1.5) { out.push(`cut off: "${text.slice(0, 40)}" (${Math.round(rr.bottom - c.bottom)}px below, ${Math.round(rr.right - c.right)}px right of its box)`); break }
    }
  }
  // Which words: two that read alike ("1" and "1") are told apart by where they stand.
  const spot = ({ el, r }) => `${[...(el.closest('[data-wrap-figure], [data-tape-side], [data-wrap-keepsake], [data-wrap-object]')?.attributes ?? [])].find((one) => one.name.startsWith('data-'))?.name ?? 'page'} ${el.parentElement?.tagName}>${el.tagName} at ${Math.round(r.left)},${Math.round(r.top)}`.toLowerCase()
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const a = texts[i], b = texts[j]
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
    // One word printed twice a hair apart is one word, struck as a stamp strikes it (the figures page's prints).
    if (a.text === b.text && Math.abs(a.r.left - b.r.left) < 3 && Math.abs(a.r.top - b.r.top) < 3) continue
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
    const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    if (x > 3 && y > Math.min(a.r.height, b.r.height) * 0.4) out.push(`over each other: "${a.text}" (${spot(a)}) and "${b.text}" (${spot(b)})`)
  }
  return [...new Set(out)].slice(0, 12)
})
const sizes = () => h.evaluate(() => {
  const area = document.querySelector('[data-wrap-page-area]')
  const seen = {}
  const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement
    if (!node.textContent.trim() || el.closest('[aria-hidden="true"]')) continue
    const px = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10
    seen[px] = (seen[px] ?? 0) + 1
  }
  return seen
})

// What a reader checks on a page as it stands, beyond words in their place: what it holds reaches past its top half;
// no speaker named twice as his own work ("Jane Eyre, Jane Eyre"); the contents never cut a page's name; the focus
// receipt's rows add up to its total; equal word counts drawn in equal ink; no figure of nothing ("0 days a week").
const read = () => h.evaluate(() => {
  const stage = document.querySelector('[data-wrap-room] [data-wrap-stage]')
  const area = document.querySelector('[data-wrap-page-area]')
  const text = area?.innerText ?? ''
  const box = stage?.getBoundingClientRect()
  // How far down the page what it holds reaches: a page whose words stop in its top half leaves an empty band.
  let reach = 0
  if (stage && box) for (const one of stage.querySelectorAll('*')) {
    if (one.closest('[aria-hidden="true"], [data-wrap-tab]')) continue
    const r = one.getBoundingClientRect()
    if (r.width >= 4 && r.height >= 4) reach = Math.max(reach, (r.bottom - box.top) / box.height)
  }
  const twice = [...text.matchAll(/\b([A-Z][a-z']+(?: [A-Z][a-z']+)+), \1\b/gi)].map((m) => m[0])
  const cut = [...document.querySelectorAll('[data-wrap-contents] li span')].filter((one) => getComputedStyle(one).textOverflow === 'ellipsis' && one.scrollWidth > one.clientWidth + 1).map((one) => one.textContent)
    // Your own lines on a ruled page (What went well, Learned) whole, never cut mid-word with "…" (the owner, 14 Dec: "organi…").
    .concat([...document.querySelectorAll('[data-wrap-ruled] li')].map((one) => one.textContent).filter((words) => /\w…/.test(words)))
  const minutes = (said) => { const m = /(?:(\d+) h)?\s*(?:(\d+) min)?/.exec((said ?? '').replace(/,/g, '')); return m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) : NaN }
  const receipt = [...document.querySelectorAll('[data-series-receipt]')].find((one) => /· focus/i.test(one.innerText)) ?? null
  const rows = [...(receipt?.querySelectorAll('[data-series-receipt-row]') ?? [])].map((one) => minutes(one.lastElementChild?.textContent))
  const totalSaid = receipt?.querySelector('[data-series-receipt-total]')?.textContent ?? null
  const sums = receipt && !/ more$/.test(receipt.innerText.split('\n').find((line) => /^and \d+ more/.test(line)) ?? '') ? { rows: rows.reduce((a, b) => a + b, 0), total: minutes(totalSaid), n: rows.length } : null
  const bars = [...document.querySelectorAll('[data-series-word-bars] li')].map((one) => [one.lastElementChild?.textContent, getComputedStyle(one.querySelector('span span')).backgroundColor])
  const inks = {}
  for (const [n, ink] of bars) (inks[n] ??= new Set()).add(ink)
  const unevenInk = Object.entries(inks).filter(([, set]) => set.size > 1).map(([n]) => n)
  const nothing = [...text.matchAll(/(?<![\d.,])0 (?:days?|words?|things?|notes?) (?:a|an|in|written)\b/g)].map((m) => m[0])
  // Paintings on the page (the app's own, not the person's pictures), to find one printed twice in a digest.
  // The issue's stamp is one stamp, on the cover and again on the postcard it sends.
  const paintings = [...(stage?.querySelectorAll('img') ?? [])].filter((one) => !one.closest('[data-postcard-face]')).map((one) => one.getAttribute('src') ?? '').filter((src) => /scenery|\.webp/.test(src) && !/^(haligtree|file|blob|data):/.test(src))
  // Words set smaller than the page's labels allow: under 0.6 of the paper's size (labels are 0.66), as the Days
  // calendar's "10 kept" at 6 px was (reading-sheets kind 19).
  const paper = parseFloat(getComputedStyle(document.querySelector('[data-wrap-room] [data-wrap-paper]') ?? document.body).fontSize)
  const tiny = []
  if (stage) for (const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT); walker.nextNode();) {
    const el = walker.currentNode.parentElement
    const said = walker.currentNode.textContent.trim()
    // Print on a drawn object (the year's film, the book) is part of one picture named by its label, not words to read.
    if (!said || !el || el.closest('[aria-hidden="true"], [role="img"]')) continue
    // As seen: a thing drawn scaled (the book on the figures page) shows its print at its scale, not its set size.
    const box = el.getBoundingClientRect()
    const scale = el.offsetHeight > 0 && box.height > 0 ? box.height / el.offsetHeight : 1
    const px = parseFloat(getComputedStyle(el).fontSize) * scale
    if (px < paper * 0.6) tiny.push(`"${said.slice(0, 24)}" ${px.toFixed(1)}px`)
  }
  // Hal AI's read never counts other than the page: a number of notes or things in it must be one the page says.
  const ai = /Hal AI\s*([\s\S]{0,400})/i.exec(text)?.[1] ?? ''
  const before = text.slice(0, text.search(/Hal AI/i))
  const aiCounts = [...ai.matchAll(/\b(\d+) (?:notes?|things?)\b/gi)].map((m) => m[1]).filter((n) => !new RegExp(`\\b${n}\\b`).test(before))
  // The Seen page's list adds up to its count: "6 pictures of your own" over 5 names and "and 1 more".
  const seenN = Number(/(\d+) pictures of your own/.exec(text)?.[1] ?? 0)
  const seenListed = document.querySelectorAll('[data-wrap-print-names] li:not([data-wrap-print-more])').length + Number(/and (\d+) more in (?:the pile|Files)/.exec(text)?.[1] ?? 0)
  const seenShort = seenN && document.querySelector('[data-wrap-print-names]') && seenListed !== seenN ? `${seenN} said, ${seenListed} listed` : null
  const fit = Number(document.querySelector('[data-wrap-room] [data-wrap-paper]')?.style.getPropertyValue('--wrap-fit') || 1)
  // The 14 Dec walk of the frames (G5). The background's name sits in the band above the page, never on its corner.
  const room = document.querySelector('[data-wrap-room]')?.getBoundingClientRect()
  const tag = document.querySelector('[data-wrap-backdrop-name]')?.getBoundingClientRect()
  const tagOver = room && tag ? Math.max(0, Math.min(tag.bottom, room.bottom) - Math.max(tag.top, room.top)) * (Math.min(tag.right, room.right) - Math.max(tag.left, room.left) > 0 ? 1 : 0) : 0
  // A page's name said once: the running head names the section; no other small-caps line on the page says it again
  // ("YOUR KIND OF CURIOUS · 2026" over "YOUR KIND OF CURIOUS").
  const section = (stage?.querySelector('[data-wrap-section]')?.textContent ?? '').trim().toLowerCase()
  const again = section ? [...(stage?.querySelectorAll('p, span, h2, h3') ?? [])].filter((one) => !one.matches('[data-wrap-section]') && !one.querySelector('[data-wrap-section]') && !one.closest('[aria-hidden="true"]') && one.textContent.trim().toLowerCase() === section).map((one) => one.textContent.trim()) : []
  // A painting's credit shown whole: the painter and the year, never cut ("Thomas Moran, 1…") nor run beneath the disc that
  // lies on it (the nearest point of its words to the disc's middle is outside the disc).
  const underDisc = (one) => [...(stage?.querySelectorAll('.dr-reel') ?? [])].some((disc) => {
    const box = disc.getBoundingClientRect()
    const words = document.createRange(); words.selectNodeContents(one)
    const [x, y] = [(box.left + box.right) / 2, (box.top + box.bottom) / 2]
    return [...words.getClientRects()].some((line) => Math.hypot(Math.max(line.left - x, 0, x - line.right), Math.max(line.top - y, 0, y - line.bottom)) < box.width * 0.49)
  })
  const creditCut = [...(stage?.querySelectorAll('[data-wrap-credit]') ?? [])].filter((one) => one.scrollHeight > one.clientHeight + 1 || one.scrollWidth > one.clientWidth + 1 || underDisc(one)).map((one) => one.textContent.slice(0, 50))
  // Words faint on the paper, in this look: each run of words lying on the paper itself (no fill of its own under it),
  // its ink with every parent's opacity, against what lies under it. Under 3 to 1 is unreadable (the dark look's grey on brown).
  const rgba = (said) => {
    const m = /rgba?\(([\d.]+),? ([\d.]+),? ([\d.]+)(?:,? \/? ?([\d.]+))?\)/.exec(said) ?? /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/.exec(said)
    if (!m) return null
    const unit = said.startsWith('color(')
    return [Number(m[1]) * (unit ? 255 : 1), Number(m[2]) * (unit ? 255 : 1), Number(m[3]) * (unit ? 255 : 1), m[4] === undefined ? 1 : Number(m[4])]
  }
  const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const paperEl = document.querySelector('[data-wrap-room] [data-wrap-paper]')
  const ground = paperEl ? rgba(getComputedStyle(paperEl).backgroundColor) : null
  const faint = []
  if (stage && ground) for (const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT); walker.nextNode() && faint.length < 6;) {
    const el = walker.currentNode.parentElement
    const said = walker.currentNode.textContent.trim()
    if (!said || !el || el.closest('[aria-hidden="true"], [role="img"], svg') || el.getClientRects().length === 0) continue
    let alpha = 1, onPaper = true, own = null
    for (let up = el; up && up !== paperEl; up = up.parentElement) {
      const st = getComputedStyle(up)
      alpha *= Number(st.opacity)
      const fill = rgba(st.backgroundColor)
      if ((fill && fill[3] > 0.05) || st.backgroundImage.includes('url(')) { onPaper = false; break }
      // A sheet of its own drawn as a gradient of solid colours (the focus page's receipt, cream in every look) is the
      // words' ground, not the page's paper: read against the paper, its dark ink came out 1.07 to 1 in the dark look.
      // Its lowest layer: what is laid over it (the fold line across the cassette's inlay) is seen through.
      const layer = st.backgroundImage.split(/,\s*(?=(?:repeating-)?(?:linear|radial|conic)-gradient\()/).at(-1)
      const sheet = layer.startsWith('linear-gradient(') ? rgba(layer.replace(/^linear-gradient\([^,]*?deg,\s*/, '').replace(/^linear-gradient\(/, '')) : null
      if (sheet && sheet[3] >= 0.95 && !/transparent|rgba?\([^)]*,\s*0(\.\d+)?\)|\/ 0(\.\d+)?\)/.test(layer)) { own = sheet; break }
    }
    const ink = rgba(getComputedStyle(el).color)
    // Words set over a painting carry a shadow to lift them off it (the year's title on its film): not on the paper.
    if (!onPaper || !ink || alpha < 0.95 || getComputedStyle(el).textShadow !== 'none') continue
    // What lies under the words as seen, read at their middle: a fill drawn beside them rather than round them (the
    // figures page's stamps are a perforated shape drawn under the words, "4,345" in paper ink on the week's cloth) is
    // their ground, not the paper (the 14 Dec run read that figure against the paper at 1.01:1). A texture laid over
    // in a blend (the stamp's grain) or a ruled gradient is seen through; a picture under them is not the paper.
    let under = own ?? ground
    const range = document.createRange(); range.selectNodeContents(walker.currentNode)
    const r = range.getBoundingClientRect()
    for (const one of document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)) {
      if (one === paperEl) break
      if (one === el || one.contains(el)) continue
      const st = getComputedStyle(one)
      if (st.mixBlendMode !== 'normal' || Number(st.opacity) < 0.5) continue
      if (one instanceof SVGGeometryElement) {
        const fill = st.fill === 'none' ? null : rgba(st.fill)
        if (st.fill !== 'none') { under = fill && fill[3] * Number(st.fillOpacity) >= 0.95 ? fill : null; break }
        continue
      }
      if (st.backgroundImage.includes('url(')) { under = null; break }
      const fill = rgba(st.backgroundColor)
      if (fill && fill[3] > 0.05) { under = fill[3] >= 0.95 ? fill : null; break }
    }
    // A ground the check cannot read as one colour (a see-through fill, a picture) is left to the frames.
    if (!under) continue
    const a = ink[3]
    const seen = [0, 1, 2].map((i) => ink[i] * a + under[i] * (1 - a))
    const [hi, lo] = [lum(seen), lum(under)].sort((x, y) => y - x)
    const ratio = (hi + 0.05) / (lo + 0.05)
    if (ratio < 3) faint.push(`"${said.slice(0, 24)}" ${ratio.toFixed(2)}:1`)
  }
  const backdrop = document.querySelector('[data-wrap-backdrop-name]')?.textContent ?? ''
  const cloth = document.querySelector('[data-wrap-backdrop-cloth]')?.getAttribute('data-wrap-backdrop-cloth') ?? ''
  const colour = document.querySelector('[data-wrap-backdrop-colour]')?.getAttribute('data-wrap-backdrop-colour') ?? ''
  // A ruled line's words, once written in, are clipped past their own box, never at it: at it, a hand's last letter lost its
  // stem ("found" read "founa", the owner, 15 Dec).
  const clipped = [...document.querySelectorAll('[data-wrap-ruled] li > span.inline-block')].map((one) => getComputedStyle(one).clipPath).filter((one) => /^inset\(0(px|%)? 0(px|%)? 0(px|%)? 0(px|%)?\)$/.test(one)).length
  return { tagOver, backdrop, cloth, colour, clipped, again, creditCut, faint, paintings, tiny, aiCounts, seenShort, fit, reach, twice, cut, sums, unevenInk, nothing, lastYear: /This time last year/i.test(text), text: text.slice(0, 4000) }
})

// The three pages made of real things (the owner, 16 Dec: "im looking at your digest and barely anything is noticeabley
// different"), each read as a person meets it. What is wrong is said; nothing is an empty list.
// The cover: a stamp, three tickets or a film, as tall as half the page or more, on a sheet that runs to its head and foot.
let coverStamp = null
const coverAsDrawn = async (period) => {
  const seen = await h.evaluate((period) => {
    const page = document.querySelector('[data-wrap-room] [data-wrap-paper]')?.getBoundingClientRect()
    const cover = document.querySelector(`[data-print-cover="${period}"]`)
    const sheet = cover?.getBoundingClientRect()
    const thing = cover?.querySelector({ week: '[data-issue-stamp]', month: '[data-arch-tickets]', year: '[data-year-film]' }[period])
    const r = thing?.getBoundingClientRect()
    const beside = sheet && page && sheet.width < page.width * 0.8
    return !page || !r ? null : { name: thing.getAttribute('aria-label'), tall: r.height / page.height, whole: period === 'year' || (r.left >= sheet.left && r.right <= sheet.right && r.top >= sheet.top && r.bottom <= sheet.bottom), bleeds: !beside || (sheet.top <= page.top + 1 && sheet.bottom >= page.bottom - 1), contents: !!document.querySelector('[data-wrap-contents], [data-wrap-held-lead]'), holes: cover.querySelectorAll('[data-film-hole]').length, credit: (({ scrollHeight, clientHeight } = {}) => scrollHeight > clientHeight + 1)(cover.querySelector('[data-film-credit]') ?? {}) }
  }, period)
  if (!seen) return ['cover: no printed thing on it']
  coverStamp = period === 'week' ? seen.name : null
  // On a narrow page the thing is as wide as its sheet lets it be.
  return [period === 'year' && seen.holes !== 1 && `cover: ${seen.holes} holes in the film, the picture has one`, seen.credit && 'cover: the words up the film are cut',
    seen.tall < (WIDTH < 900 ? 0.2 : 0.5) && `cover: only ${Math.round(seen.tall * 100)}% of the page tall`, !seen.whole && 'cover: cut off by its sheet', !seen.bleeds && 'cover: its sheet stops short of the page', !seen.contents && 'cover: no contents beside it'].filter(Boolean)
}
// The pile: a click lifts the top print off; then → goes through the rest with the page held, and only past the last
// turns it; ← brings one back; a name pressed brings its own up.
const pileAsDrawn = async () => {
  const pile = h.locator('[data-wrap-page-area] [data-print-pile]').last()
  if (!(await pile.count())) return ['pile: none']
  const top = () => pile.getAttribute('data-print-top')
  const names = () => h.evaluate(() => [...document.querySelectorAll('[data-wrap-print-name]')].filter((one) => one.getAttribute('aria-current') === 'true').map((one) => one.getAttribute('data-wrap-print-name')))
  const n = Number(await pile.getAttribute('data-print-pile'))
  // Every print whole, in its picture's own shape (the top of a portrait's head was cropped off, 16 Dec), and the list by day.
  const wrong = await h.evaluate(() => {
    const cropped = [...document.querySelectorAll('[data-print-pile] [data-series-print]')].filter((one) => one.naturalWidth && Math.abs(one.offsetWidth / one.offsetHeight / (one.naturalWidth / one.naturalHeight) - 1) > 0.03).map((one) => `pile: "${one.alt.slice(0, 30)}" is cropped`)
    const days = [...document.querySelectorAll('[data-wrap-print-names] li[data-day]')].map((one) => one.getAttribute('data-day'))
    return [...cropped, ...(days.some((day, i) => i && day < days[i - 1]) ? ['pile: the list is out of date order'] : [])]
  })
  const listed = () => h.evaluate(() => [...document.querySelectorAll('[data-wrap-print-name]')].map((one) => one.getAttribute('data-wrap-print-name')).join())
  if (n < 2) return wrong
  const list = await listed(), page = await atNow(), first = await top()
  await pile.click(); await wait(700)
  const second = await top()
  if (second === first) wrong.push('pile: a click did not lift the top print off')
  const lit = await names()
  if (lit.length && lit[0] !== second) wrong.push(`pile: ${second} is on top, the list marks ${lit}`)
  const met = new Set([first, second])
  for (let i = 2; i < n; i++) { await h.keyboard.press('ArrowRight'); await wait(600); met.add(await top()) }
  if (met.size !== n) wrong.push(`pile: → showed ${met.size} of ${n} prints`)
  // Reached by keys it lifts its top print; no rectangle is drawn round the pile (22 Dec).
  if (n > 2 && (await pile.evaluate((one) => getComputedStyle(one).outlineStyle)) !== 'none') wrong.push('pile: a rectangle stands round it')
  if ((await atNow()) !== page) wrong.push('pile: → turned the page before the pile was gone through')
  await h.keyboard.press('ArrowLeft'); await wait(600)
  if (n > 2 && ((await atNow()) !== page || (await top()) === [...met].at(-1))) wrong.push('pile: ← did not bring the last print back')
  const name = h.locator(`[data-wrap-print-name="${first}"]`)
  if (await name.count()) { await name.click(); await wait(700); if ((await top()) !== first) wrong.push('pile: pressing a name did not bring its print up') }
  if ((await listed()) !== list) wrong.push('pile: the list moved as the prints did')
  await h.evaluate(() => document.activeElement?.blur())
  return wrong
}
// The postcard: wider than it is tall, with the same stamp as the cover's in its corner.
const cardAsDrawn = async () => {
  const seen = await h.evaluate(() => {
    const face = document.querySelector('[data-letter-card] [data-postcard-face]')
    const r = face?.getBoundingClientRect(), s = face?.querySelector('[data-issue-stamp]')
    return r ? { shape: r.width / r.height, stamp: s?.getAttribute('aria-label') ?? null, top: s ? (s.getBoundingClientRect().top - r.top) / r.height : 1, right: s ? (r.right - s.getBoundingClientRect().right) / r.width : 1 } : null
  })
  if (!seen) return ['postcard: none']
  return [seen.shape < 1.3 && `postcard: ${seen.shape.toFixed(2)} wide for its height`, !(seen.stamp && seen.top < 0.2 && seen.right < 0.2) && 'postcard: no issue stamp in its top right corner', coverStamp && seen.stamp !== coverStamp && `postcard: its stamp is "${seen.stamp}", the cover's "${coverStamp}"`].filter(Boolean)
}

// Every turn of the walk, watched on every painted frame (the 13 Dec audit): the text layers on the page (each page
// turning, and a lead-in page of a section's name, where one is drawn) with how visible each is (its opacity times its
// parents' up to the page). Kept: frames where two layers' words show at once; runs of frames with no words at all
// between two pages; and the run of whole pages a reader saw, one entry each time a different layer holds the page.
// Stops when the digest closes, and after at most 20,000 frames.
const watchTurns = () => h.evaluate(() => {
  const log = { overlap: [], blank: [], states: [], light: 1, lights: 0, sized: [] }
  let lit = null
  const sizes = new WeakMap()
  window.__wrapTurns = log
  const seen = (el, area) => { let o = 1; for (let up = el; up && up !== area; up = up.parentElement) o *= Number(getComputedStyle(up).opacity); return o }
  // A line written on behind a clip shows nothing until the clip opens past a tenth of it.
  const clipped = (el) => { const m = /inset\(\S+ (\S+)%/.exec(getComputedStyle(el).clipPath); return !!m && Number(m[1]) >= 90 }
  let blankFrom = null, held = null, frames = 0, shownOnce = false, last = '', n = 0
  const tick = (now) => {
    const story = document.querySelector('[data-wrap-story]')
    const area = story?.querySelector('[data-wrap-page-area]')
    if (!story || n++ > 20000) return
    // How many drawing surfaces the light behind the card has worn: one, given each page's colour. A new one for each
    // colour held the window up to a second as every turned page came to rest (23 Dec).
    const surface = [...story.querySelectorAll('[data-wrap-backdrop] canvas')].at(-1)
    if (surface && surface !== lit) (log.lights++, (lit = surface))
    // How much of the room the light behind the card covers, all its layers together.
    const lights = [...story.querySelectorAll('[data-wrap-backdrop] > div')]
    if (shownOnce && lights.length) log.light = Math.min(log.light, 1 - lights.reduce((left, one) => left * (1 - Number(getComputedStyle(one).opacity)), 1))
    // The size a page's words are set in, from the first frame it can be seen: a page is fitted before it shows.
    for (const paper of area?.querySelectorAll('[data-wrap-paper]') ?? []) {
      if (seen(paper, area) < 0.1) continue
      const now = Number(paper.style.getPropertyValue('--wrap-fit') || 1), was = sizes.get(paper)
      if (was !== undefined && Math.abs(now - was) > 0.004 && log.sized.length < 12) log.sized.push(`${story.getAttribute('data-wrap-card')}: ${was.toFixed(3)} to ${now.toFixed(3)}`)
      sizes.set(paper, now)
    }
    if (area) {
      const layers = []
      const turning = [...area.querySelectorAll('[data-wrap-turning]')]
      for (const page of turning.length ? turning : [...area.children]) {
        const o = seen(page, area)
        const lead = page.querySelector('[data-wrap-lead-in]')
        const l = lead ? seen(lead, page) : 0
        if (lead) {
          const title = lead.querySelector('p')
          layers.push({ name: `lead-in "${(title?.textContent ?? '').slice(0, 30)}"`, o: title && !clipped(title) ? o * l : 0 })
        }
        if (page.textContent.trim()) layers.push({ name: `page "${(page.querySelector('h2, [data-wrap-quiet-head]')?.textContent ?? page.textContent).trim().slice(0, 30)}"`, o: o * (1 - l) })
      }
      const shown = layers.filter((one) => one.o > 0.1)
      if (shown.length > 1 && log.overlap.length < 12) log.overlap.push(shown.map((one) => `${one.name} ${one.o.toFixed(2)}`).join(' with '))
      if (!shown.length && shownOnce) (blankFrom === null && (frames = 0), frames += 1, blankFrom ??= now)
      if (shown.length) {
        shownOnce = true
        const top = layers.reduce((a, b) => (b.o > a.o ? b : a))
        const state = top.o > 0.5 ? (top.name.startsWith('lead-in') ? top.name : `page ${story.getAttribute('data-wrap-card')}`) : last
        // Told once the page that follows is known, so a red one names the turn it was.
        if (blankFrom !== null && now - blankFrom > 150) held = { from: last, ms: Math.round(now - blankFrom), frames }
        blankFrom = null
        if (held && state !== last) (log.blank.length < 12 && log.blank.push(`${held.from} to ${state}: ${held.ms} in ${held.frames} frames`), held = null)
        if (state !== last) (log.states.push(state), last = state)
      }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})
const turnsSeen = () => h.evaluate(() => window.__wrapTurns ?? null)
// The card drawing in from the whole window to its place (the owner, 18 Dec: "the animation where this goes from full
// screen to small window seems to drops frames"): the time between painted frames while its scale moves, read from the
// card's own transform on every frame, from its first step until it rests. At most 20 s of frames.
const shrinkFrames = () => h.evaluate(() => new Promise((done) => {
  const gaps = []
  let was = null, last = 0, n = 0
  const tick = (now) => {
    const card = document.querySelector('[data-wrap-slider]')
    const scale = card ? new DOMMatrixReadOnly(getComputedStyle(card).transform).a : null
    if (scale !== null && was !== null && Math.abs(scale - was) > 1e-4) gaps.push(now - last)
    if ((gaps.length && scale !== null && scale <= 1.0005) || n++ > 1200) return done({ frames: gaps.length, longest: Math.round(Math.max(0, ...gaps)), over20: gaps.filter((gap) => gap > 20).length })
    was = scale
    last = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}))
// The film's counts as they stand over the light before the first page (the owner, 16 Dec, of three lines each centred
// by itself, the numeral and its words on one baseline: "justifification looks cheap"): every line of words in them,
// by where its ink starts. Read off the words themselves, whatever they are set in.
const countsRead = () => h.evaluate(() => {
  const root = document.querySelector('[data-wrap-tease]')
  if (!root) return null
  const lines = []
  for (const el of root.querySelectorAll('*')) {
    const said = el.textContent.trim()
    if (el.children.length || !said) continue
    const range = document.createRange(); range.selectNodeContents(el)
    const rects = [...range.getClientRects()].filter((r) => r.width > 0)
    if (!rects.length) continue
    // Where each of its lines starts: a name that wraps starts every line on the one edge.
    const starts = {}
    for (const r of rects) starts[Math.round(r.top)] = Math.min(starts[Math.round(r.top)] ?? Infinity, r.left)
    lines.push({ said: said.slice(0, 28), numeral: /^[\d,.\s]+$/.test(said), left: Math.min(...rects.map((r) => r.left)), top: Math.min(...rects.map((r) => r.top)), bottom: Math.max(...rects.map((r) => r.bottom)), starts: Object.values(starts).map((x) => Math.round(x)), centred: getComputedStyle(el).textAlign === 'center' })
  }
  return lines
})
const countsCheck = (said, lines) => {
  const numerals = (lines ?? []).filter((one) => one.numeral)
  const names = numerals.map((one) => lines[lines.indexOf(one) + 1])
  const round = (one) => one && { said: one.said, left: Math.round(one.left), top: Math.round(one.top) }
  const apart = numerals.filter((one, i) => !names[i] || names[i].numeral || names[i].top < (one.top + one.bottom) / 2 || Math.abs(names[i].left - one.left) > 3)
  check(`${said}: each of the film's counts is a numeral with its name under it, on the numeral's left edge`, numerals.length > 0 && !apart.length, JSON.stringify(apart.map((one) => [round(one), round(lines[lines.indexOf(one) + 1])])))
  // Side by side they stand on columns the same distance apart; one under another, on one edge. (Side by side: their
  // tops within the 14 px a figure rises by as it comes in, so one still rising is not read as a line of its own.)
  const lefts = numerals.map((one) => one.left)
  const row = numerals.every((one) => Math.abs(one.top - numerals[0].top) <= 16)
  const steps = lefts.slice(1).map((x, i) => x - lefts[i])
  const shared = row ? steps.every((step) => step > 20 && Math.abs(step - steps[0]) <= 2) : lefts.every((x) => Math.abs(x - lefts[0]) <= 2)
  check(`${said}: the counts' numerals stand on shared edges: one edge, or columns evenly apart`, numerals.length > 0 && shared, JSON.stringify(numerals.map(round)))
  const loose = (lines ?? []).filter((one) => one.centred || one.starts.some((x) => !lefts.some((edge) => Math.abs(edge - x) <= 3)))
  check(`${said}: no line over the light is centred by itself: every line starts on a numeral's edge`, numerals.length > 0 && !loose.length, `edges ${JSON.stringify(lefts.map(Math.round))}, off them: ${JSON.stringify(loose.map((one) => ({ said: one.said, starts: one.starts, centred: one.centred })))}`)
}

// The journal's "Day by day" as a month read at a glance (the owner, 16 Dec, of small squares with the weather drawn
// over the date: "could look better"): in every square the date is clear of what the day held and in one corner; today
// and the days still to come look unlike a day with nothing written; the key names in words every mark on show.
const dayByDay = () => h.evaluate(() => {
  const cells = [...document.querySelectorAll('[data-wrap-room] [data-mood-day]')]
  const root = cells[0]?.closest('[data-wrap-moods]')
  if (!root) return null
  const pad = (n) => String(n).padStart(2, '0')
  const now = new Date()
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5
  const fillOf = (el) => { const st = getComputedStyle(el); return [st.backgroundImage, st.backgroundColor, st.boxShadow].join(' ') }
  const hit = [], corners = [], shown = new Set(), looks = []
  for (const cell of cells) {
    const day = cell.getAttribute('data-mood-day')
    const box = cell.getBoundingClientRect()
    // The date: the day's own number, wherever in the square it is written, with the tab it stands on if it has one.
    let date = null, dateEl = null
    for (const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); walker.nextNode();) {
      if (walker.currentNode.textContent.trim() !== String(Number(day.slice(8)))) continue
      dateEl = walker.currentNode.parentElement
      const range = document.createRange(); range.selectNodeContents(walker.currentNode)
      date = dateEl === cell ? range.getBoundingClientRect() : dateEl.getBoundingClientRect()
      break
    }
    if (!date) { hit.push(`${day}: no date`); continue }
    const sky = cell.querySelector('[data-wrap-sky]')
    const fill = cell.querySelector('[data-mood-fill]')
    if (sky && over(date, sky.getBoundingClientRect())) hit.push(`${day}: the weather is over the date`)
    if (fill && over(date, fill.getBoundingClientRect())) hit.push(`${day}: the fill is over the date`)
    if (sky && fill && over(sky.getBoundingClientRect(), fill.getBoundingClientRect())) hit.push(`${day}: the weather is over the fill`)
    corners.push({ day, x: date.left - box.left, y: date.top - box.top, w: box.width, h: box.height })
    const when = day > today ? 'ahead' : day === today ? 'today' : 'past'
    const lean = cell.getAttribute('data-mood-lean')
    if (lean) shown.add(lean)
    // The weather is a picture of itself, today a tab and the days to come pale, as on any calendar: only the crayon's own marks need words.
    if (when === 'past' && !cell.hasAttribute('data-held')) shown.add('bare')
    // How the square looks apart from its number and its weather: its own ground, its fill, its date's ink and tab.
    looks.push({ day, when, look: [fillOf(cell), getComputedStyle(cell).opacity, fill ? fillOf(fill) : '', dateEl === cell ? getComputedStyle(cell).color : `${getComputedStyle(dateEl).color} ${fillOf(dateEl)}`].join(' | ') })
  }
  const key = root.innerText.replace(/\s+/g, ' ')
  const WORDS = { lifts: /like “glad”/, weighs: /like “tired”/, both: /\bboth\b/, bare: /not written/ }
  const unnamed = [...shown].filter((kind) => !WORDS[kind]?.test(key))
  const extra = [...root.querySelectorAll('[data-day-key]')].map((one) => one.getAttribute('data-day-key')).filter((kind) => !shown.has(kind))
  // Today, and each day still to come, never drawn as a day gone by is: a day to come as a day with nothing written, today as any other.
  const past = new Set(looks.filter((one) => one.when === 'past').map((one) => one.look))
  const alike = looks.filter((one) => one.when !== 'past' && past.has(one.look)).map((one) => `${one.day} (${one.when})`)
  const wide = Math.min(...corners.map((one) => one.w))
  const xs = corners.map((one) => one.x), ys = corners.map((one) => one.y)
  const corner = corners.length ? { x: [Math.min(...xs), Math.max(...xs)].map((n) => Math.round(n * 10) / 10), y: [Math.min(...ys), Math.max(...ys)].map((n) => Math.round(n * 10) / 10), inCorner: corners.every((one) => one.x <= one.w * 0.3 && one.y <= one.h * 0.3) } : null
  // The grid's last week whole: every place in it a square of the page, never the grid's line colour left bare.
  const grid = cells[0].closest('[data-series-days]')
  const short = grid ? grid.children.length % 7 : -1
  return { n: cells.length, hit, corner, wide: Math.round(wide), shown: [...shown], unnamed, extra, alike, short }
})
const dayByDayCheck = (said, one) => {
  check(`${said}: “Day by day” gives every day's date room of its own: no weather mark or fill touches it`, !!one && one.n >= 7 && !one.hit.length, one ? `${one.n} squares, each ${one.wide}px wide: ${JSON.stringify(one.hit.slice(0, 6))}` : 'no day squares on the journal page')
  check(`${said}: “Day by day” draws its last week whole, as its first: no bare slab after the month's last day`, one?.short === 0, `${one?.short} squares over a whole week`)
  check(`${said}: “Day by day” sets every date in the same corner of its square`, !!one?.corner && one.corner.inCorner && one.corner.x[1] - one.corner.x[0] <= 1 && one.corner.y[1] - one.corner.y[0] <= 1, JSON.stringify(one?.corner ?? null))
  check(`${said}: “Day by day” names the crayon's marks in words, and only those; today and the days to come never look like a day gone by`, !!one && !one.unnamed.length && !one.extra.length && !one.alike.length, one ? `on show: ${one.shown.join(', ')}; not named: ${JSON.stringify(one.unnamed)}; named, not on show: ${JSON.stringify(one.extra)}; drawn as a day gone by: ${JSON.stringify(one.alike.slice(0, 6))}` : '')
}

// The year's small day squares (the journal's strip of months, the days page's twelve small months), too small to
// carry a date: today, and a day still to come, are never drawn as a day gone by is, and the words under the squares
// name both. A square's day is read from the square (its own mark, else its hover title, else its place in its month).
const yearDays = () => h.evaluate(() => {
  const pad = (n) => String(n).padStart(2, '0')
  const now = new Date()
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const lookOf = (el) => { const st = getComputedStyle(el); return [st.backgroundImage, st.backgroundColor, st.boxShadow].join(' ') }
  const out = []
  const read = (name, box, squares) => {
    const looks = squares.map(([day, el]) => ({ day, when: day > today ? 'ahead' : day === today ? 'today' : 'past', look: lookOf(el) }))
    const past = new Set(looks.filter((one) => one.when === 'past').map((one) => one.look))
    const alike = looks.filter((one) => one.when !== 'past' && past.has(one.look)).map((one) => `${one.day} (${one.when})`)
    const key = box.innerText.replace(/\s+/g, ' ')
    const unnamed = [looks.some((one) => one.when === 'ahead') && !/to come/.test(key) && 'still to come', looks.some((one) => one.when === 'today') && !/\btoday\b/.test(key) && 'today'].filter(Boolean)
    out.push({ name, squares: squares.length, drawnAsGoneBy: alike.length, first: alike.slice(0, 3), unnamed })
  }
  const strip = document.querySelector('[data-wrap-room] [data-wrap-journal-days]')
  if (strip) read('the journal’s days', strip.parentElement, [...strip.querySelectorAll('span[title]')].map((el) => {
    const said = /^(\d+) (\w+)/.exec(el.title) ?? []
    return [el.getAttribute('data-year-day') ?? `${now.getFullYear()}-${pad(MONTHS.indexOf(said[2]) + 1)}-${pad(Number(said[1]))}`, el]
  }))
  const almanac = document.querySelector('[data-wrap-room] [data-wrap-year-months]')
  const months = almanac ? [...almanac.querySelectorAll('.grid-cols-7')] : []
  if (months.length === 12) read('the days page’s twelve months', almanac, months.flatMap((month, m) => [...month.querySelectorAll('[data-year-day]')].map((el, d) => [el.getAttribute('data-year-day') ?? `${now.getFullYear()}-${pad(m + 1)}-${pad(d + 1)}`, el])))
  return out
})

// Three pages are the objects in the owner's pictures of 16 Dec ("barely anything is noticeabley different"), used as an
// everyday reader uses them. A week's days: a reel with a window for each day written, and no other, which a day pointed
// at in the list turns to its top. A month's: a few large frames of film running off the page, one for each
// day's picture (the owner, 16 Dec: "this is not for a calendar"); a year's: its twelve small months (yearDays). A
// thought: your line larger than the passage it answers, over a drawing it never runs into. Who you met: a ring that
// steps round as a clock does, whoever is at its top named in the middle with a picture of theirs behind.
const objectPages = async (kind, said) => {
  // A heading that promises a word ("One word keeps coming back", "The tag you kept reaching for") is answered by the
  // word itself, the largest thing written on the page (the owner, 20 Dec, of a small label over a line: "what word?").
  if (kind === 'tag' || (kind === 'about' && await h.locator('[data-wrap-returning]').count())) {
    const words = await h.evaluate(() => {
      const sheet = document.querySelector('[data-wrap-room] [data-wrap-page-area]')
      const size = (one) => parseFloat(getComputedStyle(one).fontSize)
      const answers = [...sheet.querySelectorAll('[data-wrap-subject] > p:first-child')]
      return { answers: answers.map((one) => [one.textContent, Math.round(size(one))]), least: Math.min(...answers.map(size)), rest: Math.max(...[...sheet.querySelectorAll('h2, p')].filter((one) => !answers.includes(one) && !one.closest('[data-wrap-object]')).map(size)) }
    })
    check(`${said}: "${kind}" answers its heading with the word itself, no smaller than any other words on the page`, !!words.answers.length && words.least >= words.rest, JSON.stringify(words))
  }
  // The shelf (the owner, 16 Dec: "why only the opened book, looks realistic"): every spine is bound as the turned book
  // is, in cloth with foil, its whole title inside it; and a work named for its speaker says the name once.
  if (kind === 'reading' && await h.locator('[data-wrap-room] [data-series-shelf]').count()) {
    const shelf = await h.evaluate(() => {
      const spines = [...document.querySelectorAll('[data-wrap-room] [data-series-spine]')].map((one) => {
        const cloth = one.querySelector('[data-series-cloth]'), words = one.querySelector('.mf-book-spine-title')
        const [box, at] = [cloth?.getBoundingClientRect(), words?.getBoundingClientRect()]
        return { title: words?.textContent, bound: !!cloth && getComputedStyle(cloth).backgroundImage.includes('url(') && getComputedStyle(words).backgroundImage.includes('gradient'), whole: !!at && at.top >= box.top && at.bottom <= box.bottom && at.left >= box.left && at.right <= box.right }
      })
      const cover = document.querySelector('[data-wrap-room] [data-series-cover]')
      const name = cover.querySelector('.mf-book-spine-title')?.textContent.trim().toLowerCase()
      const said = document.querySelector('[data-wrap-shelf-said]')?.textContent ?? ''
      // One line kept from each is nobody's most.
      const falseMost = spines.length > 0 && /1 line kept/i.test(cover.textContent) && /most from/.test(said)
      // The turned book's title fits its cover: no word past its edge or broken over two lines, nothing under its foot
      // ("Frankenstei", 20 Dec).
      const title = cover.querySelector('.mf-book-spine-title'), words = title.firstChild, range = document.createRange()
      const broken = [...words.data.matchAll(/\S+/g)].filter((one) => (range.setStart(words, one.index), range.setEnd(words, one.index + one[0].length), range.getClientRects().length > 1)).map((one) => one[0])
      return { spines, falseMost, broken, whole: !broken.length && title.scrollWidth <= title.clientWidth && cover.scrollHeight <= cover.clientHeight + 1, twice: cover.querySelector('[data-series-cover-by]')?.textContent.trim().toLowerCase() === name }
    })
    check(`${said}: every book on the shelf is bound in cloth and foil, its title whole on its spine and its cover, the turned one names itself once, and no work is said to be the most on a tie`, shelf.spines.every((one) => one.bound && one.whole) && shelf.whole && !shelf.twice && !shelf.falseMost, JSON.stringify(shelf))
  }
  // The journal as a planner (the owner's three planner pictures, 16 Dec): each day's own picture or line is in its
  // square, nothing hangs past it, and under a week the arrow's tip is in the square of the day the line is from.
  if (kind === 'journal' && await h.locator('[data-wrap-room] [data-planner]').count()) {
    const page = await h.evaluate(() => {
      const root = document.querySelector('[data-wrap-room] [data-planner]')
      const wide = root.getBoundingClientRect().width / document.querySelector('[data-wrap-room] [data-wrap-stage]').getBoundingClientRect().width
      const held = [...root.querySelectorAll('[data-held]')]
      const bare = root.matches('[data-planner="week"]') ? held.filter((one) => !one.querySelector('[data-planner-picture], [data-planner-line], .mf-planner-lean') && !one.matches('[data-day-when="today"]')).map((one) => one.getAttribute('data-day')) : []
      const cut = [...root.querySelectorAll('[data-planner-line]')].filter((one) => one.offsetParent && (one.scrollHeight > one.clientHeight + 3 || one.scrollWidth > one.clientWidth + 3 || /\b(the|a|of|to|on|about|and)…$/.test(one.textContent))).map((one) => one.textContent)
      // The mark for a day's feeling keeps to the date, never over the handwriting under it.
      const over = [...root.querySelectorAll('[data-day]')].filter((one) => { const [mark, line] = ['.mf-planner-lean', '[data-planner-line]'].map((sel) => one.querySelector(sel)); return mark && line?.offsetParent && mark.getBoundingClientRect().bottom > line.getBoundingClientRect().top + 3 }).map((one) => one.getAttribute('data-day'))
      const arrow = root.querySelector('[data-planner-arrow]')?.getBoundingClientRect()
      const grid = root.querySelector('[data-series-days]').getBoundingClientRect()
      const noted = root.querySelector('[data-planner-arrow]') && [...root.querySelectorAll('[data-day]')].find((one) => one.getAttribute('data-day').endsWith(`-${String(parseInt(root.querySelector('[data-wrap-journal-insight] p:last-child').textContent)).padStart(2, '0')}`))?.getBoundingClientRect()
      const flip = !!root.querySelector('[data-flip]')
      const tip = arrow && arrow.left + arrow.width * (flip ? 0.75 : 0.25)
      return { wide, held: held.length, bare, cut, over, pictures: root.querySelectorAll('[data-planner-picture]').length, arrow: arrow?.width ? { into: arrow.top < grid.bottom && !!noted && tip > noted.left && tip < noted.right, tip: Math.round(tip), day: noted && [Math.round(noted.left), Math.round(noted.right)] } : null }
    })
    check(`${said}: the journal is a planner page as wide as the page, with a picture or a line in its days and none cut`, page.wide > 0.97 && page.held > 0 && page.bare.length <= 1 && !page.cut.length && !page.over.length && (!page.arrow || page.arrow.into), JSON.stringify(page))
  }
  if (kind === 'days' && await h.locator('[data-wrap-room] [data-series-reel]').count()) {
    const rows = h.locator('[data-reel-day] button')
    const n = await rows.count()
    const windows = await h.evaluate(() => [document.querySelectorAll('[data-reel-window]').length, document.querySelectorAll('[data-reel-days] .dr-day-line').length - [...document.querySelectorAll('[data-reel-days] .dr-day-line')].filter((one) => /^(Nothing written|Still to come)$/.test(one.textContent)).length])
    await rows.nth(n > 1 ? 1 : 0).hover()
    await wait(900)
    const turned = await h.evaluate(() => {
      const day = document.querySelector('[data-reel-day] [data-up]')?.closest('[data-reel-day]').getAttribute('data-reel-day')
      const middle = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
      const disc = middle(document.querySelector('.dr-turns')), chip = document.querySelector(`[data-reel-window="${day}"]`)
      return { day, top: chip ? Math.abs(middle(chip).x - disc.x) < 6 && middle(chip).y < disc.y : null }
    })
    check(`${said}: the week is a reel with a window for each day written, and a day pointed at comes to its top`, windows[0] > 0 && windows[0] === windows[1] && turned.top !== false && !!turned.day && (n < 2 || turned.day === await rows.nth(1).evaluate((one) => one.parentElement.getAttribute('data-reel-day'))), JSON.stringify({ windows, turned }))
    // The disc turned a notch, as a View-Master's does under its fixed gate: the pointer still stands upright over the
    // middle, and the day in the gate is the day lit in the list (the owner, 18 Dec: "confusing that the disc rotates but
    // the arrow remains point at monday"; the arrow was printed on the disc and turned with it).
    const pointer = await h.evaluate(() => {
      const room = document.querySelector('[data-wrap-room]')
      const gate = room.querySelector('[data-reel-pointer]'), arrow = gate?.querySelector('[data-reel-arrow]'), disc = room.querySelector('.dr-turns')
      if (!gate || !arrow || !disc) return { gate: !!gate, arrow: !!arrow }
      const middle = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } }
      const [a, d] = [middle(arrow), middle(disc)]
      const lit = room.querySelector('[data-reel-days] [data-up]')?.closest('[data-reel-day]')?.getAttribute('data-reel-day')
      return { names: gate.getAttribute('data-points'), lit, upright: Math.abs(a.x - d.x) < 4 && a.y < d.y && a.h > a.w }
    })
    check(`${said}: the disc turned, the pointer stays upright at the gate on top, and names the day lit in the list`, !!pointer.names && pointer.upright && pointer.names === pointer.lit && pointer.lit === turned.day, JSON.stringify({ pointer, turned }))
  } else if (kind === 'days' && !await h.locator('[data-wrap-room] [data-wrap-year-months]').count()) {
    const film = () => h.evaluate(() => {
      const box = document.querySelector('[data-wrap-room] [data-wrap-film-days]')
      if (!box) return null
      const sheet = document.querySelector('[data-wrap-room] [data-wrap-paper]').getBoundingClientRect()
      const runs = [...box.querySelectorAll('.dr-film-run')].map((one) => one.getBoundingClientRect())
      const frames = [...box.querySelectorAll('[data-film-day][data-written]')]
      const shown = frames.map((one) => one.querySelector('[data-day-picture]')).filter((one) => one?.naturalWidth > 0)
      return { of: Number(box.getAttribute('data-wrap-film-days')), frames: frames.length, pictures: shown.length, different: new Set(shown.map((one) => one.currentSrc)).size, offEdge: runs.every((one) => one.right >= sheet.right - 1), wide: Math.round(frames[0].getBoundingClientRect().width / sheet.width * 100), at: [...box.querySelectorAll('.dr-film-track')].map((one) => new DOMMatrix(getComputedStyle(one).transform).m41) }
    })
    const was = await film()
    if (SHOTS) await h.screenshot({ path: join(SHOTS, `${said.replace(/\W+/g, '-')}-film.png`) })
    check(`${said}: the month is a few large frames of film running off the page, one for each day's picture, never a calendar of small ones`, !!was && was.of > 0 && was.frames === was.of && was.pictures === was.frames && was.different >= Math.min(was.frames, 8) && was.offEdge && was.wide >= 12, JSON.stringify(was))
  }
  // The tall pile (the owner's vertical photo pile, 16 Dec): a print for each line beside it, and a line pointed at
  // brings out its own print, lit and the only one lit.
  if (['goals', 'moods', 'about'].includes(kind) && await h.locator('[data-wrap-room] [data-tall-pile] [data-tall-print]').count()) {
    const pile = h.locator('[data-wrap-room] [data-tall-print]')
    // The clip holds the top print by its picture: it lay on the first words of the painting's credit ("[The Ri]ver of Light").
    const clipped = await h.evaluate(() => {
      const wire = document.querySelector('[data-wrap-room] [data-tall-clip] path')?.getBoundingClientRect()
      const foot = [...document.querySelectorAll('[data-wrap-room] [data-tall-print]')][0]?.querySelector('.truncate')
      if (!wire || !foot?.textContent) return null
      // The print lies turned, so its words climb: each letter under the clip is measured, not the box round the whole line.
      const range = document.createRange()
      const under = []
      const walk = document.createTreeWalker(foot, NodeFilter.SHOW_TEXT)
      while (walk.nextNode()) {
        for (let i = 0; i < walk.currentNode.length; i += 1) {
          range.setStart(walk.currentNode, i)
          range.setEnd(walk.currentNode, i + 1)
          const letter = range.getBoundingClientRect()
          if (letter.width && letter.left < wire.right && letter.right > wire.left) under.push(letter.top)
        }
      }
      return { letters: under.length, over: under.length ? Math.round(wire.bottom - Math.min(...under)) : 0 }
    })
    check(`${said}: the paperclip lies on the top print's picture, never on the words under it`, !clipped || clipped.over <= 0, JSON.stringify(clipped))
    const line = h.locator('[data-wrap-room] .dp-line').first()
    let lit = null
    if (await line.count()) {
      await line.hover(); await wait(700)
      lit = await h.evaluate(() => [...document.querySelectorAll('[data-wrap-room] [data-tall-print][data-lit]')].length)
      // A line with no print of its own (a weekday's mood) brings none out, and dims nothing.
      if (!await line.evaluate((one) => one.hasAttribute('data-dp-print'))) lit = lit || await h.locator('[data-wrap-room] [data-dp-lit]').count() ? -1 : null
      if (SHOTS) await h.screenshot({ path: join(SHOTS, `${said.replace(/\W+/g, '-')}-pile.png`) })
      await h.mouse.move(4, 4); await wait(400)
    }
    const past = await h.evaluate(() => {
      const sheet = document.querySelector('[data-wrap-room] [data-wrap-paper]').getBoundingClientRect()
      // Nor over the date stamped in the page's corner.
      const date = [...document.querySelectorAll('[data-wrap-room] [data-wrap-date]')].find((one) => one.checkVisibility())?.getBoundingClientRect()
      return [...document.querySelectorAll('[data-wrap-room] [data-tall-print]')].filter((one) => { const r = one.getBoundingClientRect(); return r.right > sheet.right + 1 || r.bottom > sheet.bottom + 1 || (date && r.left < date.right && r.right > date.left && r.top < date.bottom - 1) }).length
    })
    check(`${said}: the tall pile stands on the page, and a line pointed at brings out its own print alone`, past === 0 && (lit === null || lit === 1), JSON.stringify({ prints: await pile.count(), lit, past }))
  }
  // A digest ends on the one thing of its span to keep: a week's stamp, a month's ticket, a year's cassette on its inlay
  // (the owner, 20 Dec, of the year's small ticket alone in a wide page: "a pretty dry sparse ending to an entire
  // year"), as tall as its half of the page, its picture there, the figures beside it, nothing cut.
  if (kind === 'figures') {
    check(`${said}: its last page has “Finish”`, (await h.locator('[data-wrap-finish]').count()) === 1)
    const end = await h.evaluate(() => {
      const root = document.querySelector('[data-wrap-room] [data-wrap-keepsake]')
      const thing = root?.querySelector('[data-wrap-object]')
      if (!thing) return null
      const [box, r] = [root.getBoundingClientRect(), thing.getBoundingClientRect()]
      const period = root.getAttribute('data-wrap-keepsake')
      const figures = [...document.querySelectorAll('[data-wrap-room] [data-wrap-figure]')]
      return { period, own: !!thing.querySelector({ week: '[data-issue-stamp]', month: '.tk', year: '.yt-tape [data-cs-picture]' }[period]), tracks: thing.querySelectorAll('[data-tape-track]').length,
        share: +Math.max(r.width / box.width, r.height / box.height).toFixed(2), out: r.left < box.left - 8 || r.right > box.right + 8 || r.top < box.top - 12 || r.bottom > box.bottom + 12,
        figures: figures.length, beside: figures.every((one) => one.getBoundingClientRect().left >= r.right - 8 || one.getBoundingClientRect().top >= r.bottom - 8),
        cut: [...root.querySelectorAll('.tk-name, .tk-in p, .yt-inlay h3, [data-tape-track] > span'), ...figures].filter((one) => one.scrollWidth > one.clientWidth + 2).map((one) => one.textContent) }
    })
    check(`${said}: it ends on its span's own keepsake, filling its half of the page, its figures beside it, each whole`, !!end && end.own && end.share > 0.9 && !end.out && end.figures >= 2 && end.beside && !end.cut.length && (end.period !== 'year' || end.tracks >= 2), JSON.stringify(end))
  }
  // A month opens on its weeks (the 18 Dec board): its own calendar page, a row a week, each week you wrote in laid across
  // its row in that week's painting, the picture loaded.
  if (kind === 'weeks') {
    const page = await h.evaluate(() => {
      const box = document.querySelector('[data-wrap-room] [data-wrap-month-weeks]')
      if (!box) return null
      const rows = [...box.querySelectorAll('[data-month-week]')]
      const kept = rows.filter((one) => one.hasAttribute('data-kept'))
      return { rows: rows.length, kept: kept.length, painted: kept.filter((one) => one.querySelector('img')?.naturalWidth > 0).length, bare: rows.filter((one) => !one.hasAttribute('data-kept') && one.querySelector('img')).length }
    })
    check(`${said}: the month opens on its own calendar page, each week written in under its painting and no other`, !!page && page.rows >= 4 && page.rows <= 6 && page.kept > 0 && page.painted === page.kept && !page.bare, JSON.stringify(page))
  }
  // A year opens on its months: a planner of twelve, every day written ringed and no other.
  if (kind === 'days' && await h.locator('[data-wrap-room] [data-wrap-year-months]').count()) {
    const page = await h.evaluate(() => {
      const box = document.querySelector('[data-wrap-room] [data-wrap-year-months]')
      const days = [...box.querySelectorAll('[data-year-day]')]
      const ringed = days.filter((one) => getComputedStyle(one).boxShadow.includes('inset'))
      const today = days.find((one) => one.getAttribute('data-year-day') === new Date().toLocaleDateString('en-CA'))
      return { months: box.querySelectorAll('[data-year-month]').length, wrote: days.filter((one) => one.hasAttribute('data-wrote')).length, ringed: ringed.length - (today && !today.hasAttribute('data-wrote') ? 1 : 0) }
    })
    check(`${said}: the year opens on twelve months, each day you wrote ringed and no other`, page.months === 12 && page.wrote > 0 && page.ringed === page.wrote, JSON.stringify(page))
  }
  if (kind === 'thought') {
    const page = await h.evaluate(() => {
      const box = (at) => document.querySelector(`[data-wrap-room] ${at}`)
      const [line, passage, drawing] = [box('[data-wrap-card-note] p'), box('[data-wrap-passage]'), box('[data-thought-drawing]')]
      if (!line || !passage || !drawing) return null
      return { line: parseFloat(getComputedStyle(line).fontSize), passage: parseFloat(getComputedStyle(passage).fontSize), clear: drawing.getBoundingClientRect().top - line.getBoundingClientRect().bottom, tall: drawing.getBoundingClientRect().height }
    })
    check(`${said}: your own line is the page's largest, over a drawing it never runs into`, !!page && page.line > page.passage && page.clear >= -1 && page.tall > 80, JSON.stringify(page))
  }
  // Who you met, on the week's picture reel: whoever is at the top is the one lit in the list and no other; a name pressed comes to the top.
  if (kind === 'met') {
    const reel = () => h.evaluate(() => {
      const room = document.querySelector('[data-wrap-room] [data-digest-object="faces"]')
      const windows = [...room.querySelectorAll('[data-reel-window]')].map((one) => ({ name: one.getAttribute('data-reel-window'), r: one.getBoundingClientRect(), seen: !!one.querySelector('img, [data-met-initial]') }))
      const highest = windows.reduce((a, b) => (b.r.top + b.r.height / 2 < a.r.top + a.r.height / 2 ? b : a), windows[0])
      const disc = room.querySelector('.dr-reel').getBoundingClientRect()
      return { share: Math.round(disc.width / room.getBoundingClientRect().width * 100) / 100, n: windows.length, rows: room.querySelectorAll('[data-reel-day]').length, blank: windows.filter((one) => !one.seen).map((one) => one.name), highest: highest?.name, lit: [...room.querySelectorAll('[data-reel-day]:has([data-up])')].map((one) => one.getAttribute('data-reel-day')) }
    })
    const whole = (one) => one.share >= 0.4 && one.n > 0 && one.n === one.rows && !one.blank.length && one.lit.length === 1 && one.lit[0] === one.highest
    const last = h.locator('[data-wrap-room] [data-digest-object="faces"] [data-reel-day]').last()
    const name = await last.getAttribute('data-reel-day')
    if (SHOTS) await h.screenshot({ path: join(SHOTS, `${said.replace(/\W+/g, '-')}-met.png`) })
    await last.locator('button').click(); await h.mouse.move(2, 2); await wait(1300)
    const brought = await reel()
    if (SHOTS) await h.screenshot({ path: join(SHOTS, `${said.replace(/\W+/g, '-')}-met-next.png`) })
    check(`${said}: each person has a window on a reel at least two fifths of the page wide; a name pressed turns it to the top, and only that name is lit`, whole(brought) && brought.highest === name, JSON.stringify({ name, brought }))
  }
}

// The hours chart as a newcomer reads it (the owner, 13 Dec: "unless i read the text above, ive never quite understand
// this graph"): one small-caps line over it, not two saying the same; every bar with things in it carries its count
// inside its own bar's width; the axis names stand apart and inside the chart.
const hoursChart = () => h.evaluate(() => {
  const box = document.querySelector('[data-wrap-room] [data-wrap-hours]')
  const dots = box?.querySelector('[data-series-dots]')
  if (!box || !dots) return null
  const lines = [...box.querySelectorAll('p')].filter((p) => getComputedStyle(p).textTransform === 'uppercase' && p.innerText.trim()).map((p) => p.innerText.trim())
  const wide = [], bare = []
  for (const col of dots.querySelectorAll('[data-hour]')) {
    const c = col.getBoundingClientRect()
    const said = [...col.querySelectorAll('span')].find((one) => /\d/.test(one.textContent) && !one.children.length)
    const bar = [...col.children].at(-1)?.getBoundingClientRect()
    if (bar && bar.height > 2 && !said) bare.push(col.getAttribute('data-hour'))
    if (said) { const r = said.getBoundingClientRect(); if (r.left < c.left - 2 || r.right > c.right + 2) wide.push(`${col.getAttribute('data-hour')}h "${said.textContent}"`) }
  }
  const edge = dots.getBoundingClientRect()
  const names = [...dots.lastElementChild.querySelectorAll('span')].filter((one) => getComputedStyle(one).visibility !== 'hidden' && one.textContent.trim()).map((one) => ({ text: one.textContent.trim(), r: one.getBoundingClientRect() }))
  const crowd = []
  for (const [i, a] of names.entries()) {
    if (a.r.left < edge.left - 2 || a.r.right > edge.right + 2) crowd.push(`"${a.text}" past the chart`)
    for (const b of names.slice(i + 1)) if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1) crowd.push(`"${a.text}" over "${b.text}"`)
  }
  return { lines, wide, bare, crowd }
})
const hoursRead = (said, one) => {
  check(`${said}: the hours chart has one line over it, not two`, one.lines.length === 1, JSON.stringify(one.lines))
  check(`${said}: every hour with things in it has its count, inside its own bar`, !one.bare.length && !one.wide.length, JSON.stringify({ bare: one.bare, wide: one.wide.slice(0, 6) }))
  check(`${said}: the hours' names stand apart, inside the chart`, !one.crowd.length, JSON.stringify(one.crowd.slice(0, 6)))
}

const openFrom = async (period) => {
  if (period === 'week') {
    // The week's own: late in December the year's is out beside it.
    const ticket = h.locator('[data-wrap-open]', { hasText: /week/i }).first()
    if (await ticket.count()) {
      const jumps = paintedFrames(h, 90, '[data-wrap-story]')
      await ticket.click()
      void frames(`${period}-open`, 2500)
      return jumps
    }
    console.log('no week ticket on Home: opened from ⌘K')
  }
  await h.keyboard.press('Meta+k'); await wait(600)
  await h.keyboard.type({ week: 'Your week’s digest', month: 'Your month’s digest', year: 'Your year’s digest' }[period]); await wait(900)
  const row = h.locator('div[aria-label="Search"] button', { hasText: { week: 'Your week’s digest', month: 'Your month’s digest', year: 'Your year’s digest' }[period] }).first()
  const jumps = paintedFrames(h, 90, '[data-wrap-story]')
  await row.click()
  void frames(`${period}-open`, 2500)
  return jumps
}

/** The plain page, once every part of it is drawn: its report's id. */
const pageUp = async () => {
  await h.waitForSelector('[data-digest-page][data-whole]', { timeout: 15000 })
  return h.locator('[data-digest-page]').getAttribute('data-wrap-story')
}
const partsNow = () => h.evaluate(() => [...document.querySelectorAll('[data-digest-page] [data-part]')].map((one) => one.dataset.part))
const spills = () => h.evaluate(() => { const box = document.querySelector('[data-digest-page] [data-page-scroll]'); return box.scrollWidth - box.clientWidth })
const scrolled = () => h.evaluate(() => Math.round(document.querySelector('[data-digest-page] [data-page-scroll]').scrollTop))
/** Sunday evening, writing: the week's stamp in the sidebar is pressed, the page read, a gem looked at, and next week given one thing. */
const everydayWeek = async () => {
  await h.locator('aside [data-side-row]', { hasText: /^Writing/ }).first().click()
  const stamp = h.locator('[data-wrap-corner^="week:"] button').first()
  // Late in December the year's is out beside it, and has the corner first.
  if (await stamp.waitFor({ timeout: 8000 }).then(() => true, () => false)) await stamp.click()
  else (console.log('the corner holds another digest: the week is opened from ⌘K'), await openFrom('week'))
  const id = await pageUp()
  const report = await v('report', id)
  // Read by the keys, as any page of the app: j down, k up.
  await h.keyboard.press('j'); await wait(700)
  const down = await scrolled()
  await h.keyboard.press('k'); await wait(700)
  check('j goes down the page and k back up', down > 60 && (await scrolled()) < 2, String(down))
  const said = async (name) => { const one = h.locator(`[data-digest-page] [data-count="${name}"] [data-figure]`).first(); await one.scrollIntoViewIfNeeded(); await wait(1200); return (await one.innerText()).replace(/\s+/g, '') }
  const counts = [['Words you wrote', report.words.n], ['Gems you made', report.gems.made.n], ['Pages you read', report.pages.n], ['Cards you answered', report.cards.n], ['Tasks you finished', report.tasks.n]].filter(([, n]) => n).slice(0, 3)
  const read = []
  for (const [name, n] of counts) read.push([name, await said(name), n.toLocaleString('en')])
  check('three figures on the page are the report’s own', read.length === 3 && read.every(([, seen, is]) => seen === is), JSON.stringify(read))
  check('the page never scrolls sideways', (await spills()) <= 1, String(await spills()))
  await shot('page-week')
  const gem = h.locator('[data-digest-page] [data-part="Your gems"] button[data-digest-opens^="capture:"]').first()
  await gem.scrollIntoViewIfNeeded(); await wait(500)
  const [name, place] = [await gem.locator('[data-whole]').getAttribute('data-whole').catch(() => null), await scrolled()]
  await gem.click()
  await h.waitForSelector('[data-over-page]', { timeout: 8000 }); await wait(1200)
  const over = await h.evaluate(() => { const r = document.querySelector('[data-over-page]').getBoundingClientRect(); return { onTop: !!document.elementFromPoint(r.x + r.width / 2, r.y + 20)?.closest('[data-over-page]'), text: document.querySelector('[data-over-page]').innerText.slice(0, 300) } })
  check('a gem pressed opens over the page', over.onTop, JSON.stringify({ name, ...over }))
  await shot('page-gem')
  await h.keyboard.press('Escape')
  await h.waitForSelector('[data-over-page]', { state: 'detached', timeout: 5000 })
  check('Esc puts the gem away and the page is where it was', (await h.locator('[data-digest-page]').count()) === 1 && Math.abs((await scrolled()) - place) <= 1, JSON.stringify({ place, now: await scrolled() }))
  // The one thing for next week, on its line, kept with Return.
  const thing = 'Finish the chapter on tides'
  const line = h.locator('#mf-dg-target')
  await line.scrollIntoViewIfNeeded()
  await line.fill(thing); await line.press('Enter')
  await h.waitForSelector('[data-digest-target="set"]', { timeout: 5000 })
  await shot('page-target')
  // A year of a full book, from the same page: no frame of it is held up.
  await h.evaluate(() => {
    const seen = (window.__gaps = { most: 0, on: true })
    let last = performance.now()
    const tick = (now) => { seen.most = Math.max(seen.most, now - last); last = now; if (seen.on) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  })
  await h.locator('[data-digest-span="year"]').click()
  await h.waitForSelector('[data-digest-page][data-wrap-story^="year:"][data-whole]', { timeout: 20000 })
  const most = await h.evaluate(() => ((window.__gaps.on = false), Math.round(window.__gaps.most)))
  check('the year opens with no frame over 34 ms', most <= 34, `${most} ms`)
  await shot('page-year')
  await h.locator('[data-digest-page] [data-page-scroll]').focus()
  await h.keyboard.press('Escape')
  await h.waitForSelector('[data-digest-page]', { state: 'detached', timeout: 5000 })
  await s.go('alltasks')
  check('what was written for next week is in Tasks', (await h.getByText(thing).count()) > 0)
}
/** A first-timer opens the week's digest before there is anything in it: it says so in words, and has no row of noughts. */
const emptyWeek = async () => {
  await openFrom('week')
  const report = await v('report', await pageUp())
  const parts = await partsNow()
  const text = await h.locator('[data-digest-page]').innerText()
  check('an empty week says it in words, as your first', /Your first week/.test(text) && /You didn’t write on any day/.test(text), text.slice(0, 200))
  check('only what there is something in has a part, and the last is for next week', !parts.includes('What you wrote') && parts.includes('Your gems') === !report.gems.ever && parts.at(-1) === 'For next week', JSON.stringify(parts))
  check('nothing on it is counted as none the week before', !/None the week before|\b0 the week before/.test(text))
  await shot('page-first')
  // The wrong thing pressed: “Set it” with nothing written does nothing, and the year is one press away and back.
  check('there is nothing to set until something is written', await h.locator('[data-digest-target] button').isDisabled())
  await h.locator('[data-digest-span="year"]').click()
  await h.waitForSelector('[data-digest-page][data-wrap-story^="year:"][data-whole]', { timeout: 15000 })
  await h.locator('[data-digest-span="week"]').click()
  await h.waitForSelector('[data-digest-page][data-wrap-story^="week:"][data-whole]', { timeout: 15000 })
  await h.locator('[data-digest-close]').click()
  await h.waitForSelector('[data-digest-page]', { state: 'detached', timeout: 5000 })
}

try {
  if (ONLY[0] === 'page') {
    if (FIRST) {
      await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
      await v('settings:set', { sounds: false, hintRate: 0, wrapOffer: true, wrapsSeen: [] })
      await h.reload(); await wait(3000)
      await s.size(WIDTH, 860)
    }
    if (LOOK !== 'light') (await s.look(LOOK), await wait(1200))
    await (FIRST ? emptyWeek() : everydayWeek())
    // Nothing below is of this page.
    ONLY.length = 0
  }
  if (ONLY.length) {
  if (FIRST) {
    // A first week: a few things kept, as a person new to the app would have them.
    await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
    await v('settings:set', { sounds: false, hintRate: 0, wrapOffer: true, wrapsSeen: [] })
    for (const text of ['Buy coffee filters', 'The unexamined life is not worth living', 'Read chapter two of Middlemarch', 'Call the dentist']) await h.evaluate((t) => window.api.captures.create({ body: t }), text)
    await v('article:new').catch(() => {})
    await h.reload(); await wait(3000)
    // A new book's window opens at the size it last had; set it to the size asked for, so QA_WIDTH holds here too.
    await s.size(WIDTH, 860)
  }
  // A photo kept this week, and a screenshot: macOS writes “Screenshot” inside each one it takes, and by that mark it is
  // no picture of yours, however few words are in it (the owner, 22 Dec: "how do you decide that its a screenshot").
  if (!FIRST && ONLY[0] === 'week') {
    const plain = async (hue) => Buffer.from(await h.evaluate(async (hue) => {
      const canvas = new OffscreenCanvas(480, 320)
      const g = canvas.getContext('2d')
      const sky = g.createLinearGradient(0, 0, 480, 320)
      ;[0, 0.5, 1].forEach((at) => sky.addColorStop(at, `hsl(${hue + at * 40} 55% ${30 + at * 40}%)`))
      g.fillStyle = sky; g.fillRect(0, 0, 480, 320)
      return new Uint8Array(await (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()).toBase64()
    }, hue), 'base64')
    const chunk = Buffer.concat([Buffer.from('tEXt'), Buffer.from('Comment\0Screenshot', 'latin1')])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(chunk)); const size = Buffer.alloc(4); size.writeUInt32BE(chunk.length - 4)
    const taken = await plain(20)
    const [photo, screenshot] = [await plain(200), Buffer.concat([taken.subarray(0, 33), size, chunk, crc, taken.subarray(33)])]
    const kept = await Promise.all([photo, screenshot].map((bytes) => h.evaluate(async (data) => {
      const src = await window.api.saveImage('image/png', Uint8Array.fromBase64(data))
      await window.api.captures.create({ body: { type: 'doc', content: [{ type: 'image', attrs: { src } }] } })
      return src
    }, bytes.toString('base64'))))
    const today = await h.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
    const yours = (await v('pictures:own', today, today, true)).pictures.map((one) => one.src)
    check('a photo kept today is one of your pictures, and a screenshot is not, told by the mark macOS puts in it', yours.includes(kept[0]) && !yours.includes(kept[1]), JSON.stringify({ yours, kept }))
  }
  await h.locator('aside [data-side-row]', { hasText: /^Home/ }).first().click().catch(() => {})
  await wait(2500)
  // The look the walk is read in, switched as a person switches it.
  if (LOOK !== 'light') (await s.look(LOOK), await wait(1200))
  console.log('window:', JSON.stringify(await h.evaluate(() => [innerWidth, innerHeight])))
  await shot('home')
  const corner = await h.evaluate(() => ({ ticket: document.querySelectorAll('[data-wrap-open]').length, corner: document.querySelectorAll('[data-wrap-corner]').length }))
  console.log('home digest:', JSON.stringify(corner), 'told:', JSON.stringify(await v('wrap:told').catch(() => null)))
  // The corner card's “Not now” ✕, shown on hover, reads on the sidebar's frame in every look: its disc and its ✕ apart
  // in lightness (the owner, 20 Dec, "look at the x": a blank pale disc, its ✕ drawn in the same pale ink).
  // Home shows the digest in "Start here" and hides the corner's card: the card is read from Writing, as a person
  // sees it while writing, then back Home for the walk.
  await h.locator('aside [data-side-row]', { hasText: /^Writing/ }).first().click().catch(() => {}); await wait(1500)
  const cornerCard = await h.locator('[data-wrap-corner]').count()
  // A narrow window folds the sidebar to its icons, which carry no corner card.
  const wideSide = ((await h.locator('aside').first().boundingBox().catch(() => null))?.width ?? 0) > 160
  if (wideSide) check(`${LOOK}: away from Home, the sidebar shows the digest's corner card`, cornerCard > 0, await h.locator('aside').first().innerText().catch(() => ''))
  if (cornerCard) {
    await h.locator('[data-wrap-corner]').first().hover(); await wait(400)
    const away = await h.evaluate(() => {
      const button = document.querySelector('[data-wrap-away]')
      const mark = button?.querySelector('svg')
      if (!button || !mark) return null
      const paint = (color) => {
        const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        c.fillStyle = '#808080'; c.fillRect(0, 0, 1, 1); c.fillStyle = color; c.fillRect(0, 0, 1, 1)
        const [r, g, b] = c.getImageData(0, 0, 1, 1).data
        return Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)
      }
      return { disc: paint(getComputedStyle(button).backgroundColor), ink: paint(getComputedStyle(mark).color) }
    })
    check(`${LOOK}: the digest corner's “Not now” ✕ stands out from its disc`, !!away && Math.abs(away.disc - away.ink) >= 70, JSON.stringify(away))
  }
  await h.locator('aside [data-side-row]', { hasText: /^Home/ }).first().click().catch(() => {}); await wait(1500)
  // The report's printed pieces, by somebody who keeps their week's ticket and writes to next week: the ticket saved, the
  // calendar turned, a note written, taken off, put back, changed, and a second one written.
  if (ONLY.includes('pieces')) {
    const folder = mkdtempSync(join(tmpdir(), 'ticket-'))
    await s.electron.evaluate((_, folder) => { globalThis.nativeDialog.showSaveDialog = async (_owner, options) => { const asked = options ?? _owner; globalThis.qaSaved = asked.defaultPath; return { canceled: false, filePath: `${folder}/ticket.png` } } }, folder)
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type('Your week’s digest'); await wait(900)
    await h.locator('div[aria-label="Search"] button', { hasText: 'Your week’s digest' }).first().click()
    const ticket = h.locator('[data-digest-ticket="week"]')
    await ticket.waitFor({ timeout: 15000 })
    await ticket.scrollIntoViewIfNeeded(); await wait(2600)
    // Its numbers have rolled in and are whole: what it says to a screen reader is what stands on it.
    const read = await ticket.evaluate((one) => ({ said: one.getAttribute('aria-label'), rolled: [...one.querySelectorAll('.dt-held .mf-roll')].map((n) => n.textContent), held: Number(one.dataset.held) }))
    check('the week’s ticket carries each count once, rolled in and whole', read.rolled.length === read.held && read.held > 0 && read.rolled.every((n) => read.said.includes(`: ${n}`)), JSON.stringify(read))
    await ticket.hover(); await wait(300)
    await shot('pieces-ticket', ticket)
    await ticket.locator('[data-ticket-save]').click()
    await h.waitForSelector('[data-ticket-save="saved"]', { timeout: 15000 })
    const png = readFileSync(join(folder, 'ticket.png'))
    if (SHOTS) writeFileSync(join(SHOTS, 'pieces-ticket-saved.png'), png)
    check('“Save picture” keeps the whole ticket, 2,160 across, named for its week', png.readUInt32BE(16) === 2160 && png.readUInt32BE(20) === 820 && png.length > 200_000 && /^Week \d+, \d{4}\.png$/.test(await s.electron.evaluate(() => globalThis.qaSaved)), `${png.readUInt32BE(16)} by ${png.readUInt32BE(20)}, ${png.length} bytes`)

    const post = h.locator('[data-note-to-next]')
    const line = () => h.locator('[data-letter-line]')
    const pins = () => h.locator('[data-note-to-next] [data-wrap-letter-pin]')
    const landed = () => h.waitForSelector('[data-note-to-next="sent"]', { timeout: 15000 })
    await post.scrollIntoViewIfNeeded(); await wait(600)
    // The wrong thing first: sent with nothing on it, the caret goes to the card and nothing is sent.
    await h.locator('[data-letter-send]').click(); await wait(300)
    const nothing = await h.evaluate(() => ({ at: document.activeElement?.hasAttribute('data-letter-field'), sent: document.querySelectorAll('[data-letter-line]').length }))
    check('“Send it” with nothing written puts the caret on the card and sends nothing', nothing.at && nothing.sent === 0, JSON.stringify(nothing))
    await h.keyboard.type('See you on Sunday.')
    // The longest a frame was held while it folded, flew and the calendar turned.
    const held = h.evaluate(() => new Promise((done) => { let last = performance.now(), worst = 0; const end = last + 6000; const each = (now) => { worst = Math.max(worst, now - last); last = now; now < end ? requestAnimationFrame(each) : done(Math.round(worst)) }; requestAnimationFrame(each) }))
    await h.keyboard.press('Meta+Enter')
    await wait(2600); await shot('pieces-flying', post)
    await landed(); await wait(1600)
    await shot('pieces-sent', post)
    const day = await post.locator('[data-ring-calendar]').evaluate((one) => ({ stands: one.dataset.calendar, lands: one.dataset.ringCalendar }))
    check('sent, the plane is gone into one pin, the calendar stands at the day it lands, and the note is listed', (await pins().count()) === 1 && (await line().count()) === 1 && day.stands === day.lands && !(await h.locator('[data-plane-flying]').count()), JSON.stringify(day))
    console.log(`the longest frame of the flight: ${await held} ms`)
    await post.locator('[data-calendar-turn]').click(); await wait(500)
    const turning = await post.locator('[data-ring-calendar]').getAttribute('data-calendar')
    await wait(2800)
    const again = await post.locator('[data-ring-calendar]').getAttribute('data-calendar')
    check('pressed, the calendar’s pages go over from today to that day again', turning !== day.lands && again === day.lands, `${turning}, then ${again}`)

    await line().getByRole('button', { name: 'Remove' }).click(); await wait(900)
    const off = { pins: await pins().count(), said: await line().innerText(), card: await h.locator('[data-letter-field]').count() }
    check('“Remove” takes its pin out, says so in its place, and lays a blank card down', off.pins === 0 && /won’t arrive/.test(off.said) && off.card === 1, JSON.stringify(off))
    await line().getByRole('button', { name: 'Undo' }).click(); await wait(1200)
    const kept = async () => (await v('future:list')).filter((one) => !one.openedAt).map((one) => one.body)
    check('“Undo” puts it back, its pin and its words', (await pins().count()) === 1 && (await kept()).join() === 'See you on Sunday.', JSON.stringify(await kept()))
    await line().getByRole('button', { name: 'Edit' }).click(); await wait(900)
    await h.keyboard.press('Meta+a'); await h.keyboard.type('See you on Sunday, with cake.'); await h.keyboard.press('Meta+Enter')
    await landed(); await wait(1600)
    await h.locator('[data-letter-again]').click(); await wait(200)
    await h.keyboard.type('And one more thing.'); await h.keyboard.press('Meta+Enter')
    await landed(); await wait(1600)
    await shot('pieces-two', post)
    check('changed, it is one note with its new words; “Write another” takes the caret at once and adds a second pin', (await pins().count()) === 2 && (await kept()).sort().join('|') === 'And one more thing.|See you on Sunday, with cake.', JSON.stringify(await kept()))
    // Taken off and left there: once “Undo” has gone it is out of the book for good.
    await line().filter({ hasText: 'one more' }).getByRole('button', { name: 'Remove' }).click(); await wait(7000)
    check('a note taken off is out of the book once its “Undo” has gone', (await v('future:list')).length === 1 && (await line().count()) === 1, JSON.stringify(await v('future:list')))
    rmSync(folder, { recursive: true, force: true })
  }
  for (const period of ONLY.filter((one) => one !== 'pieces')) {
    // A person who clicks through the arrival at once: the cover is set down a moment after the page is up, never held
    // back for the whole arrival's length (18 Dec: the week's stamp stood as a bare blue sheet, the year's film unwound
    // with its hole over the top painting and no contents, for as long as the arrival would have played). Then closed,
    // and opened again for the walk below.
    if (period === ONLY[0]) {
      await openFrom(period)
      await h.waitForSelector('[data-wrap-card]', { timeout: 15000 })
      await wait(1200)
      await pastArrival(h)
      await wait(1500)
      const early = await h.evaluate((period) => {
        // How much of a thing is painted: its own opacity and every one above it, to the card.
        const painted = (one) => { let o = 1; for (let at = one; at && !at.matches?.('[data-wrap-card]'); at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return one ? Math.round(o * 100) / 100 : null }
        const cover = document.querySelector(`[data-print-cover="${period}"]`)
        const thing = cover?.querySelector({ week: '[data-issue-stamp]', month: '[data-arch-tickets]', year: '[data-year-film]' }[period])
        const rows = [...document.querySelectorAll('[data-wrap-contents] li')].map(painted)
        const film = cover?.querySelector('[data-year-film]')?.getBoundingClientRect()
        const hole = cover?.querySelector('[data-film-hole]')?.getBoundingClientRect()
        return { thing: painted(thing), rows: rows.length ? Math.min(...rows) : null, hole: film && hole ? Math.round(((hole.top - film.top) / film.height) * 100) : null }
      }, period)
      check(`${period}: clicked through the arrival, the cover's printed thing and its contents are on the page within 1.5 s (the film wound, its hole by the middle frame)`, early.thing >= 0.95 && (early.rows === null || early.rows >= 0.95) && (early.hole === null || early.hole >= 30), JSON.stringify(early))
      await h.keyboard.press('Escape'); await wait(1500)
    }
    // The full arrival watched at the owner's window (1890 by 1050) on the standing light run: its draw-in dropped frames
    // there and not at 1300 (18 Dec, 34 ms gaps and 27 of 92 frames over 20 ms before the fix, none at 1300).
    const wide = period === ONLY[0] && WIDTH === 1300
    if (wide) (await s.size(1890, 1050), await wait(800))
    const jumpsOpen = await openFrom(period)
    await h.waitForSelector('[data-wrap-card]', { timeout: 15000 })
    let opensTo = null
    // The full arrival, every 50 ms of painted frames for its first part, then pictures at its moments.
    const opened = jumpsIn(await jumpsOpen)
    console.log(`${period} open jumps:`, JSON.stringify(opened.slice(0, 8)))
    // The arrival is watched whole on the first digest only (it is the same on each), or on all when pictures are kept.
    if (SHOTS || period === ONLY[0]) {
      const shrink = period === ONLY[0] ? shrinkFrames() : null
      const opening = Date.now() - 1500
      for (const t of [3000, 6000, 8000, 8500, 9500, 11000, 13000, 16000]) {
        await wait(Math.max(0, t - (Date.now() - opening)))
        // The run's own pictures (a frame every 2 s, read for faults) are held from before the draw-in until it ends:
        // each takes the window's thread for up to a tenth of a second, which the timing would count as the app's.
        if (shrink && t === 6000) await s.holdFrames(true)
        if (shrink && t === 11000) (await shrink, await s.holdFrames(false))
        if (SHOTS) await h.screenshot({ path: join(SHOTS, `${period}-arrival-${t}.jpg`), type: 'jpeg', quality: 60, scale: 'css' })
        // While the card fills the window, its issue line, its name and its dates are all inside the window: set to the
        // card's own corners, the issue line ran off the top of a wide window (the owner, 14 Dec, at 1890 by 1050).
        if (t === 8000) {
          const cover = await h.evaluate(() => [...document.querySelectorAll('[data-wrap-prelude] p, [data-wrap-prelude] h2')].map((one) => { const r = one.getBoundingClientRect(); return { words: one.textContent.trim().slice(0, 30), inside: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, top: Math.round(r.top) } }))
          opensTo = cover.map((one) => one.words.match(/^\d+ \w+ to (\d+ \w{3})/)?.[1]).find(Boolean) ?? null
          check(`${period}: the opening cover's words all stand inside the window (${wide ? 1890 : WIDTH} wide)`, cover.length >= 3 && cover.every((one) => one.inside), JSON.stringify(cover))
        }
      }
      if (shrink) {
        const drawn = await shrink
        // When the pictures and the pages' facts were read, in ms after the card set off (the draw-in runs 8200 to 10200).
        drawn.marks = await h.evaluate(() => { const card = performance.getEntriesByName('wrap:card').at(-1)?.startTime ?? 0; return Object.fromEntries(['wrap:pictures', 'wrap:facts'].map((name) => [name, Math.round((performance.getEntriesByName(name).at(-1)?.startTime ?? NaN) - card)])) })
        // Its light is drawn at the card's own size at rest, never at the whole window's it starts scaled up to: the week's
        // was, over three times the points on every frame (18 to 20 Dec, up to 133 ms a frame at 1890 wide).
        const light = await h.evaluate(() => { const [canvas, card] = ['[data-wrap-backdrop] canvas', '[data-wrap-slider]'].map((one) => document.querySelector(one)); return canvas && { drawn: canvas.width, card: card.clientWidth } })
        check(`${period}: the light behind the card is drawn at the card's own size, half, once or twice its points`, !!light && [0.5, 1, 2].some((one) => Math.abs(light.drawn / light.card - one) < 0.01), JSON.stringify(light))
        check(`${period}: the card draws in from the whole window to its place on every frame, none held 34 ms or more, at most 3 over 20 ms (${wide ? 1890 : WIDTH} wide)`, drawn.frames >= 20 && drawn.longest < 34 && drawn.over20 <= 3, JSON.stringify(drawn))
      }
      // The counts at rest: their last line (the promise) written out to its end, before they go back into the light.
      // Waited for by what is on the page (the line's writing mask run to its end), at most 22 looks 100 ms apart; then
      // read where they stand, and their picture kept.
      for (let i = 0; i < 22; i++) {
        const written = await h.evaluate(() => {
          const last = [...document.querySelectorAll('[data-wrap-tease] p')].at(-1)
          return !last || parseFloat(getComputedStyle(last).maskPosition) <= 0.5
        })
        if (written) break
        await wait(100)
      }
      const counts = await countsRead()
      if (SHOTS) await h.screenshot({ path: join(SHOTS, `${period}-counts-${LOOK}-${WIDTH}.png`), timeout: 10000 }).catch((error) => console.log(`counts picture not taken: ${error.message.split('\n')[0]}`))
      countsCheck(`${period} (${wide ? 1890 : WIDTH} wide)`, counts)
      // The page comes up at 17 s: framed every 50 ms through it.
      const upJumps = paintedFrames(h, 120, '[data-wrap-story]')
      void frames(`${period}-pageup`, 2500)
      console.log(`${period} page-up jumps:`, JSON.stringify(jumpsIn(await upJumps).slice(0, 8)))
    }
    // Its first page's own days, read while that page is on: read after the window's change it had sometimes turned by itself.
    const dated = await h.waitForSelector('[data-wrap-dateline]', { state: 'attached', timeout: 5000 }).then((one) => one.textContent(), () => '')
    if (wide) (await s.size(WIDTH, 860), await wait(800))
    await pastArrival(h)
    await wait(1500)
    // One digest, one last day: the year's opening said "1 Jan to 31 Dec" on 20 December, over a page that said "to 20
    // December" (22 Dec).
    if (opensTo) {
      check(`${period}: the opening and its first page name the same last day`, dated.includes(` to ${opensTo}`), JSON.stringify({ opensTo, dated }))
    }
    // Held, so nothing turns by itself under the walk.
    const foot = await h.locator('[data-wrap-controls]').boundingBox().catch(() => null)
    if (foot) await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)
    await h.keyboard.press('p'); await wait(300)
    // Held by P, the foot says so in plain words with the key, as the app's other keys are shown: never "Held".
    const footSays = await h.locator('[data-wrap-foot]').first().innerText().catch(() => '')
    check(`${period}: paused by P, the foot says "Paused" with its key, never "Held"`, !/\bHeld\b/.test(footSays) && /Paused/.test(footSays), JSON.stringify(footSays.replace(/\s+/g, ' ').slice(0, 120)))
    // The walk starts on the cover: a slow arrival (a busy Mac, or the window sized back from the owner's 1890) can have
    // the cover's time run out before P, and the walk then began on the second page, the cover never read.
    for (let i = 0; i < 4 && (await atNow()) > 0; i++) (await h.keyboard.press('ArrowLeft'), await wait(1200))
    await watchTurns()
    const seen = []
    const worn = new Set(), tagOn = [], cutLights = [], clippedWords = [], saidAgain = [], creditCut = [], faint = []
    const issues = [], empty = [], twice = [], cut = [], sums = [], uneven = [], nothing = [], lastYear = [], small = [], tiny = [], counted = [], seenShort = [], objects = [], unsaid = []
    const painted = {}
    let letter = ''
    let hours = null, days = null
    const yearSquares = []
    // Each page read as it stands, then a picture of it.
    // A page is read once it has set down: its words still for 400 ms (a receipt still printing, or a count still
    // rolling, read as rows over each other and sums that did not add up on the owner's book). At most 8 s.
    const settle = async () => {
      let last = ''
      for (let n = 0; n < 20; n++) {
        const now = await h.evaluate(() => {
          const area = document.querySelector('[data-wrap-page-area]')
          if (!area) return ''
          const box = area.getBoundingClientRect()
          return area.innerText + [...area.querySelectorAll('li, p, span')].slice(0, 300).map((one) => { const r = one.getBoundingClientRect(); return `${Math.round((r.left - box.left) / 3)},${Math.round((r.top - box.top) / 3)}` }).join(' ')
        })
        if (now === last) return
        last = now
        await wait(400)
      }
    }
    const readPage = async () => {
      await settle()
      const kind = await kindNow()
      const at = await atNow()
      seen.push(kind)
      const found = await faults()
      const page = await read()
      if (found.length) issues.push(`${kind}: ${found.join(' | ')}`)
      if (page.reach < 0.55) empty.push(`${kind} ${Math.round(page.reach * 100)}%`)
      twice.push(...page.twice.map((one) => `${kind}: ${one}`))
      cut.push(...page.cut)
      if (page.sums && page.sums.n && Math.abs(page.sums.rows - page.sums.total) > page.sums.n) sums.push(page.sums)
      uneven.push(...page.unevenInk.map((n) => `${kind}: ${n}`))
      nothing.push(...page.nothing.map((one) => `${kind}: ${one}`))
      if (page.lastYear) lastYear.push(kind)
      // Two counts of one thing on a page say why they differ: "29 days" over "Counted from 30 days with a mood", "Of 53
      // cards you reviewed" after "242 cards reviewed", and "Hardly a day a week then; 0.6 now" (22 Dec).
      const dots = page.text.match(/(\d+) days?, a dot a day/)?.[1], over = page.text.match(/(\d+) days with a mood/)?.[1]
      if (dots && over && dots !== over && !/with a mood in your book so far/.test(page.text)) unsaid.push(`${kind}: ${dots} days, then ${over}`)
      if (/of \d+ cards? you reviewed/i.test(page.text)) unsaid.push(`${kind}: cards said twice, not that each counts once`)
      if (page.lastYear && /\d\.\d now|hardly a day/i.test(page.text)) unsaid.push(`${kind}: last year in parts of a day`)
      for (const src of page.paintings) (painted[src] ??= new Set()).add(kind)
      tiny.push(...page.tiny.slice(0, 3).map((one) => `${kind}: ${one}`))
      counted.push(...page.aiCounts.map((n) => `${kind}: Hal AI says ${n}`))
      if (page.seenShort) seenShort.push(page.seenShort)
      if (kind === 'intro') objects.push(...await coverAsDrawn(period))
      if (kind === 'pictures') objects.push(...await pileAsDrawn())
      if (kind === 'letter') objects.push(...await cardAsDrawn())
      if (page.fit < 0.7) small.push(`${kind} ${page.fit.toFixed(2)}`)
      if (page.tagOver > 0.5) tagOn.push(`${kind} ${page.tagOver.toFixed(1)}px`)
      // The backgrounds the owner cut are drawn on no page (15 Dec: "irridascence and ferrofluid backgrounds can be deleted").
      // One animated background for every digest, Silk, its colour changing by chapter (the owner, 15 Dec).
      if (page.clipped) clippedWords.push(`${kind}: ${page.clipped}`)
      // One background on every page of a digest, whichever this issue wears (the next issue wears the next).
      if (page.backdrop) { worn.add(page.backdrop.trim()); if (worn.size > 1) cutLights.push(`${kind}: ${[...worn].join(' then ')}`) }
      // The light is the colour that covers most of the page on show, in shade: the cover's blue stamp gives blue light,
      // never grey lines round a blue page (the owner, 17 Dec: "is there a reason the background animation still does not
      // use colors that that match the current page"). Its hue is the page's, within 25°.
      if (page.colour) {
        const hue = (hex) => { const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255); const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (!d) return null; const h = hi === r ? ((g - b) / d) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360 }
        const [a, b] = [hue(page.colour), hue(page.cloth)]
        if (a === null || b === null || Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) > 25) cutLights.push(`${kind}: light ${page.cloth} is not the page's ${page.colour}`)
      }
      saidAgain.push(...page.again.map((one) => `${kind}: ${one}`))
      creditCut.push(...page.creditCut.map((one) => `${kind}: ${one}`))
      faint.push(...page.faint.slice(0, 3).map((one) => `${kind}: ${one}`))
      if (kind === 'letter') letter = page.text
      if (kind === 'hours') hours = await hoursChart()
      if (period === 'year') yearSquares.push(...await yearDays())
      if (kind === 'journal' && period !== 'year') {
        days = await dayByDay()
        await shot(`${period}-day-by-day-${WIDTH}`, h.locator('[data-wrap-room] [data-wrap-moods]').first())
      }
      console.log(`${period} ${at} ${kind}: ${found.length ? found.join(' | ') : 'clean'}  sizes ${JSON.stringify(await sizes())}`)
      await shot(`${period}-${String(at).padStart(2, '0')}-${kind}`)
      await objectPages(kind, `${period} (${LOOK}, ${WIDTH}px)`)
      return at
    }
    await readPage()
    // One turn on, framed every 50 ms: the old page's words going, then the new page coming up whole.
    const turnJumps = paintedFrames(h, 90, '[data-wrap-story]')
    await h.keyboard.press('ArrowRight')
    void frames(`${period}-turn`, 3600)
    console.log(`${period} turn jumps:`, JSON.stringify(jumpsIn(await turnJumps).slice(0, 8)))
    // Then on through every page with →, each read once its pieces have set down.
    // (→ past the end of the note to future you's empty field goes on, to the ticket: the last page.)
    await wait(3400)
    for (let i = 0; i < 24; i++) {
      const at = await readPage()
      await h.keyboard.press('ArrowRight'); await wait(3400)
      if ((await atNow()) === at) break
    }
    console.log(`${period} pages:`, seen.join(' '))
    // Every turn of the walk, read from its painted frames (watchTurns).
    const turns = await turnsSeen()
    console.log(`${period} pages as seen:`, JSON.stringify(turns?.states))
    // Back by its button, as the owner did, a page stays: longer than any page's least time (4 s) and its settling, it has
    // not gone on by itself (the owner, 16 Dec: "why is clicking back buggy, it runs 2 seconds then returns"). Let go of
    // the walk's own P first, or P would be what holds it.
    if (period === 'week' && LOOK === 'light') {
      const paused = await h.evaluate(() => /Paused/.test(document.querySelector('[data-wrap-controls]')?.textContent ?? '') || !!document.querySelector('[data-wrap-held]'))
      const prev = h.locator('[data-wrap-side="back"]')
      for (let i = 0; i < 4; i++) { await prev.click(); await wait(900) }
      if (await h.locator('[data-wrap-held]').count()) await h.keyboard.press('p')
      await h.mouse.move(5, 5)
      const back = await atNow()
      await wait(10500)
      check('a page gone back to stays till you go on', back === seen.length - 5 && await atNow() === back, JSON.stringify({ paused, pages: seen.length, back, after: await atNow() }))
      await h.keyboard.press('p'); await h.keyboard.press('End'); await wait(3400)
    }
    check(`${period}: a turn never shows two pages' words at once (the old page's words gone before the new ones show)`, !!turns && !turns.overlap.length, JSON.stringify(turns?.overlap.slice(0, 4)))
    check(`${period}: the light behind the card stays whole through every turn, the room never seen through it`, !!turns && turns.light > 0.99, `at its thinnest ${turns?.light.toFixed(2)}`)
    check(`${period}: one light behind the card from the first page to the last, given each page's colour, never a new one made`, turns?.lights === 1, `${turns?.lights} made`)
    check(`${period}: no page's words change size once it shows`, !!turns && !turns.sized.length, JSON.stringify(turns?.sized))
    check(`${period}: no turn holds an empty page between two pages (over 150 ms with no words)`, !!turns && !turns.blank.length, `blank runs in ms: ${JSON.stringify(turns?.blank)}`)
    check(`${period}: no page of a section's name alone: the pages seen, cover to the last, are the digest's own pages, one each`, !!turns && turns.states.length === seen.length && !turns.states.some((one) => one.startsWith('lead-in')), `${turns?.states.length} seen for ${seen.length} pages: ${JSON.stringify(turns?.states.slice(0, 8))}`)
    // Read page by page as a person reads them (the 13 Dec walk of every digest found each of these).
    check(`${period}: every page's words stand inside the card, none cut off or over another`, (seen.length > 3 || seen.every((kind) => kind === 'quiet')) && !issues.length, JSON.stringify(issues.slice(0, 6)))
    check(`${period}: no page stops in its top half, an empty band under it`, !empty.filter((one) => !one.startsWith('quiet')).length, JSON.stringify(empty))
    const twicePainted = Object.entries(painted).filter(([, kinds]) => kinds.size > 1).map(([src, kinds]) => `${src.replace(/^.*\//, '')} on ${[...kinds].join(' and ')}`)
    check(`${period}: no painting printed twice in one digest`, !twicePainted.length, JSON.stringify(twicePainted))
    check(`${period}: no words smaller than the page's labels (reading-sheets kind 19)`, !tiny.length, JSON.stringify(tiny.slice(0, 8)))
    check(`${period}: Hal AI's read gives no count the page does not`, !counted.length, JSON.stringify(counted))
    check(`${period}: the Seen page lists as many pictures as it says`, !seenShort.length, JSON.stringify(seenShort))
    check(`${period} (${LOOK}, ${WIDTH}px): the cover is the issue's printed thing, what you saw a pile gone through by hand, the note a postcard with the issue's stamp`, seen.includes('intro') && !objects.length, JSON.stringify(objects))
    check(`${period}: no page's type set down to its smallest to make room`, !small.length, JSON.stringify(small))
    check(`${period}: nobody is named twice as their own work ("Jane Eyre, Jane Eyre")`, !twice.length, JSON.stringify(twice.slice(0, 4)))
    check(`${period}: the contents and your own ruled lines are whole, none cut with "…"`, !cut.length, JSON.stringify(cut))
    check(`${period}: the focus receipt's rows add up to its total`, !sums.length, JSON.stringify(sums))
    check(`${period}: two words used as often are inked alike`, !uneven.length, JSON.stringify(uneven))
    check(`${period}: no figure of nothing ("0 days a week")`, !nothing.length, JSON.stringify(nothing))
    check(`${period}: two counts of one thing say why they differ`, !unsaid.length, JSON.stringify(unsaid))
    check(`${period}: "This time last year" is said on one page, not two`, lastYear.length <= 1, JSON.stringify(lastYear))
    if (hours) hoursRead(period, hours)
    if (seen.includes('journal') && period !== 'year') dayByDayCheck(`${period} (${LOOK}, ${WIDTH} wide)`, days)
    if (period === 'year') check(`year (${LOOK}, ${WIDTH} wide): the small day squares never draw today or a day still to come as a day gone by, and the words under them name both`, yearSquares.length > 0 && yearSquares.every((one) => !one.drawnAsGoneBy && !one.unnamed.length), yearSquares.length ? JSON.stringify(yearSquares) : 'no small day squares on any of the year’s pages')
    const said = `${period} (${LOOK}, ${WIDTH}px)`
    check(`${said}: the background's name sits above the page, never on its corner`, !tagOn.length, JSON.stringify(tagOn.slice(0, 4)))
    check(`${said}: no handwritten word is clipped at its own box (a last letter's stem cut off)`, !clippedWords.length, JSON.stringify(clippedWords.slice(0, 4)))
    check(`${said}: every page is lit by this issue's one background, in the colour of the page on show (the owner, 16 Dec: each issue its own; 17 Dec: "colors that that match the current page")`, !cutLights.length, JSON.stringify(cutLights.slice(0, 4)))
    check(`${said}: no page names its section twice, in its running head and again under it`, !saidAgain.length, JSON.stringify(saidAgain.slice(0, 4)))
    check(`${said}: every painting's credit shows whole, painter and year`, !creditCut.length, JSON.stringify(creditCut.slice(0, 4)))
    check(`${said}: no words on the paper fainter than 3 to 1 in this look`, !faint.length, JSON.stringify(faint.slice(0, 8)))
    if (period === 'year' && letter) check('year: the note to next year says the year it arrives', new RegExp(`${new Date().getFullYear() + 1}`).test(letter), letter.slice(0, 300))
    // Nothing is next on the last page, so no arrow stands to its right (the owner, 16 Dec: "why is there a next button on
    // the last page"); “Finish” at the foot is the way on, and the arrow back stays.
    await wait(400)
    const arrows = await h.evaluate(() => [...document.querySelectorAll('[data-wrap-side]')].map((one) => `${one.getAttribute('data-wrap-side')}:${Number(getComputedStyle(one).opacity) > 0.05 ? 'shown' : 'gone'}`))
    check(`${said}: the last page has no arrow to a next page, and “Finish” at its foot`, arrows.includes('next:gone') && arrows.includes('back:shown') && await h.evaluate(() => !!document.querySelector('[data-wrap-finish]')), arrows.join(' '))
    // One way out on the last page (the owner, 18 Dec: "why 2 'finishes'"): “Finish” is shown and the ✕ is not, and the
    // foot's other buttons stand where they stood on the page before, so nothing moved under the pointer.
    const outs = await h.evaluate(() => {
      const shown = (sel) => { const one = document.querySelector(`[data-wrap-foot] ${sel}`); return !!one && Number(getComputedStyle(one).opacity) > 0.05 && getComputedStyle(one).pointerEvents !== 'none' }
      return { finish: shown('[data-wrap-finish]'), close: shown('[data-wrap-close]'), share: Math.round(document.querySelector('[data-wrap-share]').getBoundingClientRect().left) }
    })
    await h.keyboard.press('ArrowLeft'); await wait(2400)
    const before = await h.evaluate(() => ({ close: !!document.querySelector('[data-wrap-foot] [data-wrap-close]') && Number(getComputedStyle(document.querySelector('[data-wrap-foot] [data-wrap-close]')).opacity) > 0.05, share: Math.round(document.querySelector('[data-wrap-share]').getBoundingClientRect().left) }))
    await h.keyboard.press('ArrowRight'); await wait(2400)
    check(`${said}: the last page has one way out, “Finish”, the ✕ only on the pages before, and the foot does not move`, outs.finish && !outs.close && before.close && before.share === outs.share, JSON.stringify({ outs, before }))
    // Someone shares the last page: the picture is the thing on it, the week's stamp, whole in the middle of a ground of
    // its own and most of its height, in each shape asked (the owner, 20 Dec, of the page with its ticket small in the
    // middle: "shouldnt we just be sharing the ticket here?"); the shape is picked in an island, as in every sheet.
    // Nothing is copied: Esc leaves the sheet.
    if (period === 'week') {
      await h.locator('[data-wrap-share]').click()
      await h.waitForSelector('[data-share-card] [data-card-canvas][data-card-ready]', { timeout: 15000 }).catch(() => {})
      const spread = await h.evaluate(() => {
        const canvas = document.querySelector('[data-share-card] [data-card-canvas]')
        if (!canvas) return null
        // Where the stamp sits on its ground, read from the picture's own pixels along its middle row and column.
        const pen = canvas.getContext('2d'), [cw, ch] = [canvas.width, canvas.height]
        // Its edge is the first hard step in colour in from each side.
        const px = (x, y) => pen.getImageData(x, y, 1, 1).data
        const step = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 36
        const edge = (n, at) => { let a = 1, b = n - 2; while (a < n && !step(at(a), at(a - 1))) a++; while (b > 0 && !step(at(b), at(b + 1))) b--; return [a, n - 1 - b] }
        const [left, right] = edge(cw, (x) => px(x, ch >> 1)), [top, foot] = edge(ch, (y) => px(cw >> 1, y))
        // Its picture is printed in its window, never left blank: the light there varies as a picture's does, a paper's does not.
        const [w, t] = [cw - left - right, ch - top - foot]
        const lights = Array.from({ length: 400 }, (_, i) => px(Math.round(left + w * (0.2 + 0.03 * (i % 20))), Math.round(top + t * (0.15 + 0.02 * Math.floor(i / 20))))).map((one) => (one[0] + one[1] + one[2]) / 3)
        const mean = lights.reduce((sum, one) => sum + one, 0) / 400
        return { fills: +((ch - top - foot) / ch).toFixed(2), printed: Math.round(Math.sqrt(lights.reduce((sum, one) => sum + (one - mean) ** 2, 0) / 400)), island: !!document.querySelector('[data-share-card] [data-card-shapes]')?.closest('section'), margins: { left, right, top, foot } }
      })
      // Shot once the preview has faded fully in and “Copy” is live: taken in its 200 ms fade, it read as a washed-out mat.
      await h.waitForFunction(() => getComputedStyle(document.querySelector('[data-share-card] [data-card-canvas]')).opacity === '1' && !document.querySelector('[data-share-card] button[disabled]'), null, { timeout: 3000 }).catch(() => {})
      await shot(`${period}-share-spread`, h.locator('[data-share-card] [role=dialog]'))
      await h.locator('[data-card-shapes] [data-chip="story"]').click().catch(() => {})
      await h.waitForFunction(() => { const one = document.querySelector('[data-share-card] [data-card-canvas][data-card-ready]'); return !!one && one.height > one.width }, null, { timeout: 15000 }).catch(() => {})
      const story = await h.evaluate(() => { const one = document.querySelector('[data-share-card] [data-card-canvas]'); return one ? +(one.width / one.height).toFixed(3) : null })
      await h.waitForFunction(() => getComputedStyle(document.querySelector('[data-share-card] [data-card-canvas]')).opacity === '1' && !document.querySelector('[data-share-card] button[disabled]'), null, { timeout: 3000 }).catch(() => {})
      await shot(`${period}-share-story`, h.locator('[data-share-card] [role=dialog]'))
      check(`${said}: “Share…” shows the week's stamp itself, its picture printed, whole in the middle of its ground, a story the same stamp on a tall one, the shape picked in an island`, !!spread && spread.fills > 0.7 && spread.fills < 0.9 && spread.printed > 25 && spread.island && Math.abs(spread.margins.left - spread.margins.right) <= 6 && Math.abs(spread.margins.top - spread.margins.foot) <= 6 && !!story && Math.abs(story - 1080 / 1920) < 0.02, JSON.stringify({ spread, story }))
      await h.keyboard.press('Escape'); await wait(700)
    }
    // On the last page the gull is at the end of its line: inside the line, clear of the copy button beside it, and
    // the way come so far drawn in ink up to it (item 19: the gull alone on a faint line read as a stray mark).
    const gull = await h.evaluate(() => {
      const line = document.querySelector('[data-wrap-thread]')?.getBoundingClientRect()
      const bird = document.querySelector('[data-wrap-gull]')?.getBoundingClientRect()
      const copy = document.querySelector('[data-wrap-copy]')?.getBoundingClientRect()
      if (!line || !bird) return null
      return { inLine: bird.left >= line.left - 3 && bird.right <= line.right + 3, gap: copy ? Math.round(copy.left - bird.right) : null, inked: !!document.querySelector('[data-wrap-thread-done]') }
    })
    check(`${said}: on the last page the gull stays inside its line, clear of the copy button, the way so far inked to it`, !!gull && gull.inLine && (gull.gap === null || gull.gap >= 8) && gull.inked, JSON.stringify(gull))
    // Each chapter is named once on the foot's line, where it begins, and the last is the one you are in (the owner,
    // 14 Dec: "why arent chapters obvious?"; mixed pages read "Kept, Read, Kept, Days, Time, Kept, Time").
    const chapters = await h.evaluate(() => [...document.querySelectorAll('[data-wrap-chapter]')].map((one) => (one.hasAttribute('data-here') ? '*' : '') + one.getAttribute('data-wrap-chapter')))
    check(`${said}: the foot's line names each chapter once, the one on show marked`, chapters.length > 0 && new Set(chapters.map((one) => one.replace('*', ''))).size === chapters.length && chapters.filter((one) => one.startsWith('*')).length === 1, JSON.stringify(chapters))
    // Each name stands clear of the next, a one-page chapter too ("READ DAYS" touching, 15 Dec frames).
    const crowded = await h.evaluate(() => { const boxes = [...document.querySelectorAll('[data-wrap-chapter] > span:last-child')].map((one) => one.getBoundingClientRect()); return boxes.slice(1).map((box, i) => Math.round(box.left - boxes[i].right)).filter((gap) => gap < 8) })
    check(`${said}: the chapters' names on the foot stand clear of each other`, crowded.length === 0, JSON.stringify(crowded))
    // The gull flies over the line and the names stand under it: its wing lay across “KEPT” as it passed (23 Dec frames).
    const over = await h.evaluate(() => { const bird = document.querySelector('[data-wrap-gull]').getBoundingClientRect(); return [...document.querySelectorAll('[data-wrap-chapter] > span:last-child')].filter((one) => one.getBoundingClientRect().top < bird.bottom).map((one) => one.textContent) })
    check(`${said}: the gull never flies across a chapter's name`, over.length === 0, JSON.stringify(over))
    // Someone writes to next week's self and sends it: the postcard plane flies along the days at the page's foot to
    // next week's digest point, and a pin goes in there (the owner, 17 Dec: "the plane would fly to th epoint of next
    // weeks digest then a pin would appear"). Read once all is still: the pin's tip on the line at that day's mark, the
    // day a Sunday to come, and the plane come to rest with its nose just short of it.
    if (period === 'week') {
      // Back one page from the ticket to the note, as a person would with ←.
      await h.keyboard.press('ArrowLeft'); await wait(3400)
      const field = h.locator('[data-letter-field]')
      const writing = (await field.count()) === 1
      // Where the plane was last seen in the air, from the day's point: it goes into the pin, so its last place is at it.
      // And how many of its drawn words were still words: laid out again on every frame it turned, they made it stutter.
      let drawnWords = null
      const flight = async () => {
        let last = null
        for (let i = 0; i < 120 && !(await h.locator('[data-wrap-letter-pin]').count() && !(await h.locator('[data-plane-run]').count())); i++) {
          const seen = await h.evaluate(() => {
            const plane = document.querySelector('[data-plane-run] [data-paper-plane]'), mark = document.querySelector('[data-wrap-letter-lands]')
            if (!plane || !mark) return null
            const [f, m] = [plane.getBoundingClientRect(), mark.getBoundingClientRect()]
            return f.width > 0 ? Math.round(Math.hypot((f.left + f.right) / 2 - m.left, (f.top + f.bottom) / 2 - m.top)) : null
          })
          if (seen !== null) last = seen
          drawnWords ??= await h.evaluate(() => { const plane = document.querySelector('[data-plane-run]'); return plane && { pictures: plane.querySelectorAll('svg image').length, words: [...plane.querySelectorAll('svg text')].filter((one) => getComputedStyle(one).display !== 'none').length } })
          await wait(100)
        }
        await wait(900)
        return last
      }
      // Come to by going on, as the digest plays itself: while the caret is in the note, or it holds words not yet sent, the
      // page never turns away (the owner, 20 Dec: "the page navigates while im still typing"); left empty, it plays on.
      if (writing) {
        const clock = () => h.locator('[data-wrap-clock]').first().getAttribute('data-wrap-clock').catch(() => null)
        await h.keyboard.press('ArrowLeft'); await wait(900)
        // The walk's own pause let go first: with it on, nothing could play on, and this step had never once passed.
        if (await h.locator('[data-wrap-held]').count()) await h.keyboard.press('p')
        await h.keyboard.press('ArrowRight'); await wait(900)
        // The pointer rests at the foot's own edge, on nothing: in a narrow window the page fills the window's corner too,
        // and a pointer moved onto the page holds it, as it should.
        const foot = await h.locator('[data-wrap-foot]').boundingBox()
        await h.mouse.move(2, foot.y + foot.height / 2)
        await h.keyboard.type('Dear'); await wait(1600)
        const typing = await clock()
        await h.keyboard.press('Tab'); await wait(300)
        const unsent = await clock()
        await h.keyboard.press('Shift+Tab'); await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await h.keyboard.press('Tab'); await wait(300)
        const empty = await clock()
        // What could still hold it: words left in the note, where the keys are, and what the pointer stands on.
        const at = empty === 'running' ? {} : await h.evaluate(() => ({ left: document.querySelector('[data-letter-field]')?.value, keys: document.activeElement?.outerHTML.slice(0, 90), pointer: [...document.querySelectorAll(':hover')].at(-1)?.outerHTML.slice(0, 90), later: null }))
        if (at.later === null) (await wait(1500), (at.later = await clock()))
        check(`${said}: the page waits while the note is being written or holds unsent words, and plays on once it is left empty`, typing === 'held' && unsent === 'held' && empty === 'running', JSON.stringify({ typing, unsent, empty, ...at }))
      }
      let into = null
      if (writing) {
        await field.click()
        await h.keyboard.type('See you on Sunday.')
        await h.keyboard.press('Meta+Enter')
        into = await flight()
      }
      const pinned = () => h.evaluate(() => {
        const pins = document.querySelectorAll('[data-wrap-letter-pin]'), pin = pins[0], mark = document.querySelector('[data-wrap-letter-lands]')
        const line = document.querySelector('[data-wrap-letter-line]'), head = pin?.querySelector('[data-pin-head]')
        if (!pin || !mark || !line || !head) return { pin: !!pin, mark: !!mark, line: !!line, head: !!head }
        const [p, m, l, top] = [pin, mark, line, head].map((one) => one.getBoundingClientRect())
        const em = parseFloat(getComputedStyle(line).fontSize)
        const day = mark.getAttribute('data-day'), [y, mo, d] = day.split('-').map(Number), when = new Date(y, mo - 1, d)
        return { em, day, sunday: when.getDay() === 0 && when > new Date(), offMark: Math.round(Math.abs(p.left - m.left)), offLine: Math.round(Math.abs(p.top - l.top)), head: Math.round(top.width), pins: pins.length, planes: document.querySelectorAll('[data-plane-run]').length }
      })
      const one = await pinned()
      await shot(`${period}-letter-pinned`)
      check(`${said}: sent, the plane flew along the days to next week's point and went into the pin there, and is gone`, writing && !!one.em && one.sunday && one.offMark <= 2 && one.offLine <= 2 && one.planes === 0 && into !== null && into <= 8 * one.em, JSON.stringify({ writing, into, ...one }))
      // “Today” stood on the line of days, struck through by it (23 Dec frames): it stands under it, level with the day it lands.
      const words = await h.evaluate(() => { const line = document.querySelector('[data-wrap-letter-line]').getBoundingClientRect().top; return [...document.querySelector('[data-wrap-letter-line]').parentElement.querySelectorAll('p')].map((one) => ({ said: one.textContent, under: Math.round(one.getBoundingClientRect().top - line) })) })
      check(`${said}: “Today” and the day it lands stand under the line of days, level with each other`, words.length === 2 && words[0].said === 'Today' && words.every((one) => one.under >= 2) && Math.abs(words[0].under - words[1].under) <= 1, JSON.stringify(words))
      check(`${said}: the pin is a real map pin's size, its head as large as the words beside it`, !!one.head && one.head >= 1.2 * one.em, JSON.stringify(one))
      if (writing) check(`${said}: the plane's drawn words are pictures while it flies, so nothing is laid out again under it`, !!drawnWords && drawnWords.pictures > 0 && drawnWords.words === 0, JSON.stringify(drawnWords))
      // Someone writes a second: “Write another” leaves the first one's pin in, and the second gets its own beside it
      // (the owner, 18 Dec: "dont like the fact that pin disppaers when i choose 'write another'").
      if (writing) {
        await h.locator('[data-letter-again]').click(); await wait(900)
        const kept = await pinned()
        await h.locator('[data-letter-field]').click()
        await h.keyboard.type('And one more thing.')
        await h.keyboard.press('Meta+Enter')
        await wait(600)
        for (let i = 0; i < 80 && (await h.locator('[data-plane-run]').count()); i++) await wait(150)
        await wait(1200)
        const both = await pinned()
        await shot(`${period}-letter-two-pins`)
        check(`${said}: after “Write another” the first pin stays, and a second postcard sent adds its own`, kept.pins === 1 && both.pins === 2 && both.offMark <= 2, JSON.stringify({ kept, both }))
      }
    }
    // The close: × on the foot, framed.
    const closeJumps = paintedFrames(h, 60, 'body')
    await leave()
    void frames(`${period}-close`, 1500)
    console.log(`${period} close jumps:`, JSON.stringify(jumpsIn(await closeJumps).filter((one) => /wrap/.test(one.key)).slice(0, 8)))
    await wait(2000)
    await shot(`${period}-after`)
    // Read and closed, it stays on Home among what you opened lately, said as kept with its own small ticket and what
    // closes next (the 18 Dec board, "Week 51 is kept"). The sandbox's day is a Sunday on 20 December: the week's and the
    // year's are out, the month's not yet.
    // Only where the digest was opened from Home (the narrow run opens it from the Journal and comes back there).
    if (period !== 'month' && WIDTH === 1300) {
      const tile = await h.evaluate((period) => {
        const one = document.querySelector(`[data-wrap-tile^="${period}:"]`)
        const chip = one?.querySelector('[data-ticket-chip]')
        return one && { said: one.innerText.replace(chip?.innerText ?? '', '').replace(/\s+/g, ' ').trim(), cut: one.querySelector('[data-ticket-chip]')?.getAttribute('data-ticket-chip') ?? null }
      }, period)
      const want = period === 'week' ? /^Week \d+ is kept December closes in \d+ days?$/ : /^\d{4} is kept$/
      check(`${said}: read and closed, Home keeps it as “… is kept” with its own small stamp or cassette`, !!tile && want.test(tile.said) && tile.cut === period, JSON.stringify(tile))
    }
  }
  // Someone in a hurry: the digest opened again and → pressed twice as it begins. The page is there at once, its foot
  // and both arrows with it, never an empty card until the opening's own clock runs out (the owner, 16 Dec: "app seems
  // to get stuck temporarily if you clik the next and prev arrow keys at the beginning").
  if (!FIRST && ONLY[0] === 'week' && LOOK === 'light') {
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type('Your week’s digest'); await wait(900)
    await h.locator('div[aria-label="Search"] button', { hasText: 'Your week’s digest' }).first().click()
    await h.waitForSelector('[data-wrap-card]', { timeout: 15000 }); await wait(2500)
    await h.keyboard.press('ArrowRight'); await wait(200)
    await h.keyboard.press('ArrowRight'); await wait(1600)
    const there = await h.evaluate(() => Object.fromEntries([['page', '[data-wrap-room]'], ['foot', '[data-wrap-foot]'], ['back', '[data-wrap-side="back"]'], ['next', '[data-wrap-side="next"]']].map(([name, sel]) => { const one = document.querySelector(sel); return [name, one ? Number(Number(getComputedStyle(one).opacity).toFixed(2)) : null] })))
    await shot('week-skipped')
    check('the opening skipped with → twice: the page, its foot and both arrows are there within 2 seconds', Object.values(there).every((one) => one !== null && one > 0.95), JSON.stringify({ ...there, at: await atNow() }))
    await h.keyboard.press('Escape'); await wait(1500)
  }
  // With the app's motion off there is no arrival to read behind: the week, out now, comes with its pages at once.
  if (!FIRST && ONLY[0] === 'week' && LOOK === 'light') {
    await v('settings:set', { motion: false }); await wait(600)
    await h.evaluate(() => { window.waited = 0; const each = () => ((window.waited += /Gathering your pages/.test(document.body.innerText) ? 1 : 0), (window.looking = requestAnimationFrame(each))); each() })
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type('Your week’s digest'); await wait(900)
    await h.locator('div[aria-label="Search"] button', { hasText: 'Your week’s digest' }).first().click()
    await h.waitForSelector('[data-wrap-card]', { timeout: 15000 }); await wait(2500)
    const waited = await h.evaluate(() => (cancelAnimationFrame(window.looking), window.waited))
    check('a digest that is out opens on its pages, never on “Gathering your pages…”', waited === 0, `${waited} frames of it`)
    await h.keyboard.press('Escape'); await wait(800)
    await v('settings:set', { motion: true }); await wait(600)
  }
  // A power user's month, laid over the real one as worst-case facts (break-ui): thousands caught, the most at 1 am,
  // right beside midnight, and something every hour. Most other pages are emptied so the hours page is in the run.
  if (ONLY.includes('month') && !FIRST) {
    const id = await h.evaluate(() => { const d = new Date(); return `month:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` })
    // A reader keeps a line out of a book: somebody else's words are no page and no word of theirs, and never “one line you wrote”.
    const lifted = await h.evaluate(async () => {
      const d = new Date()
      const day = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
      const read = async () => {
        const book = await window.api.haligtree('wrap:book', day(new Date(d.getFullYear(), d.getMonth(), 1)), day(new Date(d.getFullYear(), d.getMonth() + 1, 0)))
        const recap = await window.api.haligtree('recap', 'month', day(d))
        return { words: book.words, pages: book.pages, kept: book.kept, line: recap.study?.line }
      }
      const before = await read()
      const said = 'The sea is everything, and it covers seven tenths of the globe, and its breath is pure and healthy, an immense desert where a man is never lonely at all.'
      const note = await window.api.haligtree('gem:from', said, { medium: 'Twenty Thousand Leagues Under the Seas', passage: 'p. 65' })
      const after = await read()
      await window.api.haligtree('lifted:undo', 'capture', note)
      return { before, after, said }
    })
    check('a passage kept from a book is counted as kept, and never as a page, a word or a line the person wrote', lifted.after.kept === lifted.before.kept + 1 && lifted.after.pages === lifted.before.pages && lifted.after.words === lifted.before.words && lifted.after.line !== lifted.said, JSON.stringify(lifted))
    const worst = await h.evaluate(async (id) => {
      const d = new Date()
      const day = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
      const book = await window.api.haligtree('wrap:book', day(new Date(d.getFullYear(), d.getMonth(), 1)), day(new Date(d.getFullYear(), d.getMonth() + 1, 0)))
      const hours = Array.from({ length: 24 }, (_, h) => (h === 1 ? 4210 : h === 0 ? 3980 : 1000 + h * 37))
      return {
        thin: false, hours, hour: 1, captures: hours.reduce((a, b) => a + b, 0),
        goals: [], well: [], learned: [], drafts: [], sites: [], planRows: [], minutes: 0, line: null, tag: null, moods: null, pictures: [],
        book: { ...book, lines: [], thought: null, themes: [], used: [], again: null, back: null, known: null, about: null, nights: { well: [], learned: [] }, journal: { ...book.journal, days: 0 } }
      }
    }, id)
    await h.evaluate(([one, facts]) => window.dispatchEvent(new CustomEvent('haligtree:wrap', { detail: { id: one, worst: facts } })), [id, worst])
    await h.waitForSelector('[data-wrap-card]', { timeout: 15000 })
    await pastArrival(h)
    await wait(1500)
    const foot = await h.locator('[data-wrap-controls]').boundingBox().catch(() => null)
    if (foot) await h.mouse.move(foot.x + 6, foot.y + foot.height / 2)
    await h.keyboard.press('p'); await wait(300)
    for (let i = 0; i < 24 && (await kindNow()) !== 'hours'; i++) {
      const at = await atNow()
      await h.keyboard.press('ArrowRight'); await wait(1600)
      if ((await atNow()) === at) break
    }
    await wait(2500)
    const one = (await kindNow()) === 'hours' ? await hoursChart() : null
    check('month, thousands caught, most at 1 am: the hours page is in the run', !!one, await kindNow())
    if (one) hoursRead('month, thousands at 1 am', one)
    await shot('month-worst-hours')
    await leave()
    await wait(2000)
  }
  }
} catch (error) {
  check('ran', false, error.stack?.split('\n').slice(0, 3).join(' < '))
} finally {
  await s.close()
}
done()
