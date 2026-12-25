// Files, walked as a person (an Anki and Obsidian user with taste) on a copy of a real book: in from the sidebar,
// every tab the book has, its count against the files it holds (a PDF or EPUB is a book and is on the Books page, never
// here: no tab, no folder, no tile for one), the hand over everything a click does something to, Home's "Continue
// reading" saying where you are and when you mean to finish as two parts, never run together, its book menu the same
// full one as the Books page's, Table, and on Pictures: a right-click, ⌘A and the menu on what is picked, Esc, search with nothing found.
//   QA_DATA=<a copy of a book> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/files-walk.mjs [shots]
import { join } from 'node:path'
import { mkdirSync, readFileSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
// The model stood in for, so a voice note is named by what was said (main/understand.ts).
process.env.HALIGTREE_QA_CAPS ??= 'ai'
const SHOTS = process.argv[2]
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1300, height: 860 })
const { h, go, v, both } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && both(join(SHOTS, name))
const waitFor = async (test, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test()) return true; await wait(150) } return false }

/** Everything on the page a click does something to, without the hand (a wrapper that only stops a press is left out). */
const noHand = (scope) => h.evaluate((scope) => {
  const root = document.querySelector(scope)?.closest('section') ?? document.querySelector(scope)
  const out = []
  for (const el of root?.querySelectorAll('*') ?? []) {
    const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'))
    const props = key && el[key]
    if (!props?.onClick || /stopPropagation\(\)\s*$/.test(String(props.onClick).replace(/[\s};)]+$/, ')'))) continue
    // A tip's trigger closes its tip on a press (nothing of its own), and a row of chips passes a press in a gap to the chip lit beside it (glide.tsx): neither is a control.
    if (el.matches('[data-slot$="trigger"]:not(button, [role="button"]), [data-hover-quiet]')) continue
    const box = el.getBoundingClientRect()
    if (box.width < 1 || box.height < 1 || box.bottom < 0 || box.top > innerHeight) continue
    const cursor = getComputedStyle(el).cursor
    if (cursor !== 'pointer' && cursor !== 'text') out.push(`${el.tagName.toLowerCase()}${[...el.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}]`).join('')} "${(el.textContent ?? '').trim().slice(0, 30)}" ${cursor}`)
  }
  return out
}, scope)

const countSaid = () => h.evaluate(() => document.querySelector('[data-list-count]')?.textContent.trim() ?? '')
const chips = () => h.$$eval('[data-media-kinds] button', (all) => all.map((one) => one.textContent.replace(/\s+/g, ' ').trim()))
/** A kind by the way a person has: its folder on the top page, its chip once inside one. */
const chip = async (label) => {
  const folder = h.locator(`[data-pile="${{ Pictures: 'picture', Documents: 'document', Audio: 'audio' }[label]}"]`)
  await ((await folder.count()) ? folder.first() : h.locator('[data-media-kinds] button', { hasText: new RegExp(`^${label}`) }).first()).click(); await wait(700)
}
const menuRows = () => h.$$eval('[role="menu"] [role="menuitem"]', (all) => all.map((one) => one.textContent.replace(/\s+/g, ' ').trim()))

/**
 * QA_WALK=looks: Files and Review in each shape style (Soft, Paper, Brutal) and at the smallest and largest App size,
 * light and dark: nothing runs sideways out of the page, no label on the line is cut short, frames kept for the eye.
 */
async function looks() {
  const styled = async (style) => { await h.evaluate((style) => { localStorage.setItem('style', style); window.dispatchEvent(new StorageEvent('storage', { key: 'style' })) }, style); await wait(500) }
  const fit = () => h.evaluate(() => {
    const header = [...document.querySelectorAll('section > header')].find((one) => one.getBoundingClientRect().width > 300 && one.offsetParent)
    const cut = header ? [...header.querySelectorAll('button, [data-list-count], [role="tab"]')].filter((one) => one.offsetParent && one.scrollWidth > one.clientWidth + 1).map((one) => one.textContent.trim().slice(0, 30)) : []
    return { sideways: document.documentElement.scrollWidth > innerWidth + 1, cut }
  })
  for (const [style, size] of [['soft', 80], ['soft', 150], ['paper', 100], ['brutal', 100]]) {
    await styled(style)
    await v('settings:set', { interfaceSize: size })
    await wait(700)
    for (const [page, view, then] of [['files-documents', 'media', 'Documents'], ['files-images', 'media', 'Pictures'], ['review-decks', 'review', null]]) {
      await go(view); await wait(1100)
      if (then) await chip(then).catch(() => {})
      await wait(800)
      const now = await fit()
      check(`${page}, ${style} at ${size}%: nothing runs sideways, nothing on the line cut short`, !now.sideways && !now.cut.length, JSON.stringify(now))
      await shot(`look-${page}-${style}-${size}`)
    }
  }
  await styled('soft')
  await v('settings:set', { interfaceSize: 100 })
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  if (process.env.QA_WALK === 'looks') {
    await looks()
    check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
    await c.close()
    done()
  }
  const stored = await v('media:list')
  const books = stored.filter((one) => one.kind === 'pdf')
  const all = stored.filter((one) => one.kind !== 'pdf')
  const shelfOf = (one) => (one.kind === 'gif' || one.kind === 'video' ? 'picture' : one.kind)
  const by = {}
  for (const one of all) if (!one.deck) by[shelfOf(one)] = (by[shelfOf(one)] ?? 0) + 1
  const unlinked = all.filter((one) => !one.deck && !one.uses.length && one.how === 'attachment').length
  console.log(`  the book holds ${all.length} files: ${JSON.stringify(by)}, ${books.length} books (the Books page's), unlinked ${unlinked}, deck pictures ${all.filter((one) => one.deck).length}`)

  // ── In from the sidebar, as a person goes ──
  await go('home')
  const side = h.locator('aside').locator('button, [role="button"], a, [data-row]', { hasText: /^Files$/ }).first()
  if (await side.count()) await side.click()
  else await go('media')
  check('the sidebar\'s "Files" opens Files', await waitFor(() => h.evaluate(() => !!document.querySelector('[data-media-page]'))))
  await wait(1200)
  // Files opens where it was left (a tab a step keeps): All, for the whole book.
  if (await h.locator('[data-media-kinds] button', { hasText: /^All/ }).count()) await chip('All')
  await shot('files-all')
  const total = all.filter((one) => !one.deck).length
  console.log(`  All: "${await countSaid()}", chips ${JSON.stringify(await chips())}`)
  check(`All's count says every file the book holds (${total})`, (await countSaid()).replace(/,/g, '').startsWith(String(total)), await countSaid())
  // The top page is its folders, with no filters over them saying the same names again (the owner, 23 Dec: "i dont think we
  // need filters on this top level page"). What is no folder is a line in the page's ⋯: the unlinked files, and back.
  check('the top page has its folders and no filters over them', (await chips()).length === 0 && (await h.locator('[data-pile]').count()) > 0, JSON.stringify(await chips()))
  if (unlinked) {
    await h.locator('[data-page="media"] [data-fit-more]:visible').first().click(); await wait(500)
    const row = h.locator('[data-fit-menu] [role="menuitem"]', { hasText: `${unlinked} unlinked file` })
    check(`the page's ⋯ says how many files no note holds (${unlinked})`, (await row.count()) === 1, JSON.stringify(await menuRows()))
    await shot('files-menu')
    await row.click(); await wait(900)
    check('its line shows them, with the way back over them', (await countSaid()).startsWith(String(unlinked)) && (await chips()).some((one) => /^All/.test(one)), `${await countSaid()} ${JSON.stringify(await chips())}`)
    await chip('All'); await wait(600)
    check('“All” goes back to the folders', (await h.locator('[data-pile]').count()) > 0 && (await chips()).length === 0)
  }
  const pileCounts = await h.$$eval('[data-pile]', (all) => all.map((one) => [one.dataset.pile, Number(one.dataset.count), one.textContent.replace(/\s+/g, ' ').trim()]))
  for (const [shelf, n, said] of pileCounts) check(`the ${shelf} folder counts what the book holds (${by[shelf]})`, n === by[shelf], said)
  const hands = await noHand('[data-media-grid]')
  check('All: the hand over everything a click does something to', hands.length === 0, hands.join(' | '))
  // Each kind is a folder on a row of its own, one under the other, its newest things standing behind its front (the
  // owner, 23 Dec: "just this view is what i need. and when hover, items should slightly lift up"): pointed at, or
  // reached by the keys, they come up a little in place; the folder and its row stay still, and nothing leaves the row.
  const folders = () => h.$$eval('[data-pile]', (all) => all.map((row) => {
    const at = (el) => { const { left, right, top, bottom } = el.getBoundingClientRect(); return { left, right, top, bottom } }
    // The line over it: the row's own, and for the first, whose room is the page's, the foot of the page's bar.
    const over = row.previousElementSibling?.matches('[data-pile]') ? at(row).top : at(row.closest('section:has(> header)').querySelector(':scope > header')).bottom
    return { kind: row.dataset.pile, over, row: at(row), folder: at(row.querySelector('[data-stack]')), front: at(row.querySelector('[data-pile-pocket]')), lit: row.hasAttribute('data-cursor'), things: [...row.querySelectorAll('[data-pile-thing]')].map(at) }
  }))
  await h.mouse.move(5, 5); await wait(600)
  const rest = await folders()
  check('All draws a folder a kind, one row under the other, each holding something that shows above its front', rest.length > 0 && rest.every((one, i) => Math.abs(one.row.left - rest[0].row.left) < 1 && (!i || Math.abs(one.row.top - rest[i - 1].row.bottom) < 2) && one.things.length > 0 && one.things.every((thing) => thing.top < one.front.top && thing.left >= one.folder.left - 2 && thing.right <= one.folder.right + 12)), JSON.stringify(rest))
  const rose = (was, now) => was.things.map((thing, i) => +(thing.top - now.things[i].top).toFixed(1))
  const still = (was, now) => Math.abs(was.folder.top - now.folder.top) < 0.5 && Math.abs(was.row.top - now.row.top) < 0.5 && now.things.every((thing) => thing.top >= now.over - 1)
  for (const [i, { kind }] of rest.entries()) {
    await h.locator(`[data-pile="${kind}"]`).hover(); await wait(600)
    const now = (await folders())[i], up = rose(rest[i], now)
    if (!i) await shot('files-folder-pointed-at')
    check(`the ${kind} folder pointed at: what is in it comes up 8 to 15 px, the folder and the row stay, and nothing reaches the line over it`, up.every((by) => by >= 8 && by <= 15) && still(rest[i], now), JSON.stringify({ up, line: now.over, top: Math.min(...now.things.map((thing) => thing.top)), row: [rest[i].row.top, now.row.top], folder: [rest[i].folder.top, now.folder.top] }))
  }
  await h.mouse.move(5, 5); await wait(600)
  await h.keyboard.press('ArrowDown'); await wait(500)
  if (rest.length > 1) { await h.keyboard.press('ArrowDown'); await wait(500) }
  const reached = await folders(), on = Math.min(1, rest.length - 1)
  check('↓ goes from folder to folder, and what is in the one reached comes up', reached[on].lit && reached.filter((one) => one.lit).length === 1 && rose(rest[on], reached[on]).every((by) => by >= 8), JSON.stringify(reached.map((one, i) => [one.kind, one.lit, rose(rest[i], one)])))
  await h.keyboard.press('Enter'); await wait(1000)
  check('Enter opens the folder the keys are on', (await h.$eval('[data-media-shelf]', (el) => el.dataset.mediaShelf)) === rest[on].kind, rest[on].kind)
  await chip('All'); await wait(600)
  // Their colour is the one picked in Settings, Folders, as every other folder's in the app (the owner, 23 Dec: "we should
  // probably match the coloring the user would have picked for the folders in the settings").
  // The owner, 25 Dec: "whats with that white line below the folder icon": the shadow's own box reached 1px past the front,
  // and a shadow is never drawn under its box, so a line of bare page showed there.
  const foot = await h.$eval('[data-pile] .files-folder-front', (el) => ({ front: el.getBoundingClientRect().bottom, shade: el.querySelector('.files-folder-shade').getBoundingClientRect().bottom }))
  check('a folder stands straight on its shadow, no bare line between', foot.shade < foot.front, JSON.stringify(foot))
  const worn = () => h.$eval('[data-pile] .files-folder-back', (el) => getComputedStyle(el).fill)
  const picked = async (id) => { await go('settings'); await h.locator('[data-section="Appearance"]').first().click(); await wait(700); await h.locator(`[data-choices="Folders"] [data-choice="${id}"]`).first().click(); await wait(400); await go('media'); return worn() }
  const themed = await worn(), blue = await picked('neutral'), again = await picked('theme')
  check('Files’ folders wear the colour picked in Settings: the Mac’s blue with “Neutral”, the theme’s with “Theme colour”', blue === 'rgb(32, 151, 215)' && themed !== blue && again === themed, JSON.stringify([themed, blue, again]))
  // A picture in the Pictures folder keeps its own shape, as it has in Recent: cut to a square, a wide screenshot read as
  // a thin slice of itself once in there (the owner, 18 Dec: "dont like how thin images get suddenly just because its now
  // in the slits"). Each print's picture is its own proportions, held between a portrait print's and a postcard's.
  const prints = '[data-pile="picture"] [data-pile-thing="picture"] img'
  await h.waitForFunction((prints) => [...document.querySelectorAll(prints)].every((one) => one.complete && one.naturalWidth), prints, { timeout: 5000 }).catch(() => {})
  const stills = await h.$$eval(prints, (all) => all.map((img) => ({ box: +(img.offsetWidth / img.offsetHeight).toFixed(2), own: +Math.min(1.42, Math.max(0.72, img.naturalWidth / img.naturalHeight || 0)).toFixed(2) })))
  check('a picture in the Pictures folder stands at its own shape, never cut to a square', stills.length > 0 && stills.every((one) => Math.abs(one.box - one.own) <= 0.05), JSON.stringify(stills))
  // The first-timer who looks for their PDFs here finds no door to them: no tab, no folder, no tile, no word for one.
  const doors = await chips()
  check(`Files has no Books, Reading or PDFs tab, nor any folder or tile of a book (the shelf holds ${books.length})`, books.length > 0 && !doors.some((one) => /^(Books?|Reading|PDFs?)\b/.test(one)) && !(await h.$('[data-pile="pdf"], [data-media="pdf"]')), JSON.stringify(doors))

  for (const [label, shelf] of [['Pictures', 'picture'], ['Documents', 'document'], ['Audio', 'audio']]) {
    if (!by[shelf]) continue
    await chip(label)
    await wait(900)
    await shot(`files-${shelf}`)
    const said = await countSaid()
    check(`${label}: its count says what it holds (${by[shelf]})`, said.replace(/,/g, '').startsWith(String(by[shelf])), said)
    const miss = await noHand('[data-media-grid]')
    check(`${label}: the hand over everything a click does something to`, miss.length === 0, miss.join(' | '))
  }

  // ── A recording's cassette (cassette.tsx): the folder, a card, a small row and one playing, each a named picture, dark and light ──
  // Ways in covered: Files › All (the folder, Recent's cards), Files › Audio (rows, playing). One of the sidebar looks; Motion on, then off.
  if (by.audio) {
    const tapes = (scope) => h.$$eval(`${scope} [data-tape] svg`, (all) => all.map((svg) => {
      const said = (name) => [...svg.querySelectorAll(`[data-cs-${name}]`)].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).join(' ')
      const rgb = (el) => { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(el).fill; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      const lum = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, at) => sum + v * [0.2126, 0.7152, 0.0722][at], 0)
      const name = svg.querySelector('[data-cs-name]'), ground = svg.querySelector('[data-cs-ground]')
      const [a, b] = name && ground ? [lum(rgb(name)), lum(rgb(ground))] : [1, 0]
      const cut = name ? [...name.querySelectorAll('tspan')].some((one) => one.getBBox().x < 13 || one.getBBox().x + one.getBBox().width > 307) : false
      return { label: svg.getAttribute('aria-label') ?? '', name: said('name'), day: said('day'), length: said('length'), art: svg.dataset.csArt ?? '', spool: Number(svg.querySelector('[data-cs-spool="supply"]')?.getAttribute('r') ?? 0), contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), cut, wide: Math.round(svg.getBoundingClientRect().width) }
    }))
    await chip('All'); await wait(900)
    await h.locator('[data-pile="audio"]').scrollIntoViewIfNeeded()
    if (SHOTS) await shot('cassette-pile')
    const pile = await tapes('[data-pile="audio"] [data-pile-thing]')
    const cards = await tapes('[data-recent-file="audio"]')
    if (cards.length) { await h.locator('[data-recent-file="audio"]').first().scrollIntoViewIfNeeded(); if (SHOTS) await shot('cassette-card') }
    const worded = [...pile, ...cards].filter((one) => one.name)
    console.log(`  cassettes: ${JSON.stringify(worded.slice(0, 4))}`)
    check(`a recording's label says its whole name, its day and its length, nothing cut (${worded.length} tapes)`, worded.length > 0 && worded.every((one) => one.label.startsWith(`${one.name},`) && !one.name.includes('…') && !one.cut && (!one.day || one.label.toUpperCase().includes(one.day)) && (!one.length || one.label.includes(one.length))), JSON.stringify(worded.find((one) => !one.label.startsWith(`${one.name},`) || one.cut || one.name.includes('…')) ?? worded[0] ?? 'no tape with words found'))
    for (const look of ['dark', 'paper']) {
      await h.evaluate((look) => { localStorage.setItem('theme', look); dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: look })) }, look); await wait(500)
      const low = (await tapes('[data-recent-file="audio"]')).filter((one) => one.name && one.contrast < 4.5)
      check(`${look}: the label's words reach 4.5:1 against the label`, low.length === 0, low.map((one) => `${one.name} ${one.contrast.toFixed(2)}`).join(' | '))
    }
    const worn = new Set(pile.map((one) => one.art))
    check(`recordings in the folder wear different drawings (${pile.length} tapes, ${worn.size} drawings)`, pile.length < 2 || worn.size > 1, [...worn].join(' | '))
    await chip('Audio'); await wait(900)
    if (SHOTS) await shot('cassette-row')
    const rows = await h.$$eval('[data-media="audio"]', (all) => all.map((row) => ({ src: row.dataset.src, spool: Number(row.querySelector('[data-cs-spool="supply"]')?.getAttribute('r') ?? 0), seconds: Number(row.querySelector('[data-wave]')?.getAttribute('aria-valuemax') ?? 0), art: row.querySelector('[data-tape] svg')?.dataset.csArt ?? '' })))
    const byLength = rows.filter((one) => one.seconds > 0).sort((a, b) => a.seconds - b.seconds)
    if (byLength.length > 1 && byLength.at(-1).seconds > byLength[0].seconds * 1.5) check('a longer recording shows more tape than a short one', byLength.at(-1).spool > byLength[0].spool, JSON.stringify([byLength[0], byLength.at(-1)]))
    else console.log(`  more tape for a longer recording: not checked, the book's recordings do not differ enough in length (${JSON.stringify(byLength.map((one) => one.seconds))})`)
    await chip('All'); await wait(700); await chip('Audio'); await wait(900)
    const again = await h.$$eval('[data-media="audio"]', (all) => all.map((row) => [row.dataset.src, row.querySelector('[data-tape] svg')?.dataset.csArt ?? '']))
    check('a recording wears the same drawing after the page is left and come back to', rows.length > 0 && rows.every((one) => again.find(([src]) => src === one.src)?.[1] === one.art), JSON.stringify(again.slice(0, 3)))
    // Playing (the walk is muted by HALIGTREE_QA_AWAY; nothing is heard): the hubs turn; with Motion off they do not. Stopped at the end of each, so nothing plays on.
    const row = h.locator('[data-media="audio"]').first()
    const turn = () => row.locator('[data-cs-hub="supply"]').evaluate((el) => getComputedStyle(el).transform)
    const play = row.locator('[data-sound-play]')
    if (await play.count()) {
      const rest = await turn()
      await play.click(); await wait(900)
      const moved = await turn()
      if (SHOTS) await shot('cassette-playing')
      const still = await row.locator('[data-tape]').getAttribute('data-playing')
      await play.click(); await wait(900)
      check('playing, the hubs turn', still !== null && moved !== rest, `${rest} -> ${moved}, data-playing ${still}`)
      await h.evaluate(() => (document.documentElement.dataset.motion = 'off'))
      const before = await turn()
      await play.click(); await wait(700)
      const after = await turn()
      await play.click(); await wait(300)
      await h.evaluate(() => delete document.documentElement.dataset.motion)
      check('with Motion off the hubs stay still while it plays', before === after, `${before} -> ${after}`)
    } else check('a recording row has its play button', false, 'no [data-sound-play] in the first audio row')
  }

  // ── A voice note's words and its name (lib/transcribe.ts, lib/sound-names.ts) ──
  // Someone speaks a note and goes elsewhere before its words are ready; later they name it themselves; later still
  // they ask for the words of the old ones. No microphone and no helper: the recording is a silent file laid in as the
  // recorder keeps one, and what was heard is said here (`haligtreeSaid`).
  const sound = (seconds, name, transcribe) => h.evaluate(async ([seconds, name, transcribe]) => {
    const size = 8000 * seconds * 2, bytes = new Uint8Array(44 + size), view = new DataView(bytes.buffer)
    const text = (at, words) => [...words].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
    text(0, 'RIFF'); view.setUint32(4, 36 + size, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
    view.setUint32(24, 8000, true); view.setUint32(28, 16000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, size, true)
    const src = await window.api.saveFile(name, bytes)
    const id = await window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'attachment', attrs: { src, name, size: bytes.length, duration: seconds, transcribe } }, { type: 'paragraph' }] } })
    return { id, src }
  }, [seconds, name, transcribe])
  const inBook = (id) => h.evaluate(async (id) => JSON.stringify((await window.api.captures.get(id))?.body ?? null), id)
  await h.evaluate(() => { window.haligtreeSaid = new Promise((say) => (window.sayIt = say)) })
  const spoken = await sound(7, 'Voice note 24 Dec 15.28.wav', true)
  await h.evaluate((id) => window.api.openInHome('capture', id), spoken.id)
  check('a voice note is listened to by itself as it is kept', await waitFor(() => h.locator('[data-listening-clock]').first().isVisible()))
  await shot('voice-listening')
  await go('media'); await wait(900)
  await h.evaluate(() => window.sayIt([{ text: 'Letters home from Urbino, for the seminar.', start: 0, end: 3 }, { text: 'Ask who they were for.', start: 6, end: 7 }]))
  check('its note left before the words came: they are in it all the same, once', await waitFor(async () => (await inBook(spoken.id)).split('Ask who they were for.').length === 3), await inBook(spoken.id))
  check('and it is named by what was said, said with Undo', await waitFor(() => h.getByText(/^Named “.*by what was said/).first().isVisible()) && !(await inBook(spoken.id)).includes('Voice note 24 Dec'), await inBook(spoken.id))
  await chip('Audio'); await wait(700)
  const row = h.locator(`[data-media="audio"][data-src="${spoken.src}"]`)
  await row.scrollIntoViewIfNeeded(); await shot('voice-named')
  await row.click({ button: 'right' }); await wait(300)
  await shot('voice-menu')
  await h.getByRole('menuitem', { name: /^Rename…/ }).click()
  await h.locator('[data-rename-here] input').waitFor({ timeout: 4000 }); await shot('voice-renaming')
  const [field, label] = [await h.locator('[data-rename-here]').boundingBox(), await row.locator('[data-media-name]').boundingBox()]
  check('the field stands over the name in its row', Math.abs(field.y + field.height / 2 - label.y - label.height / 2) < 3 && Math.abs(field.x - label.x) < 8, JSON.stringify([field, label]))
  await h.keyboard.press('Meta+a'); await h.keyboard.type('Letters for Sam'); await h.keyboard.press('Enter')
  check('renamed in Files: its row and its note both say so, the file keeps its ending', await waitFor(async () => (await row.locator('[data-media-name]').innerText()) === 'Letters for Sam' && (await inBook(spoken.id)).includes('"Letters for Sam.wav"')), await inBook(spoken.id))
  await h.evaluate((id) => window.api.openInHome('capture', id), spoken.id)
  const name = h.locator('.is-audio [data-sound-name]').filter({ visible: true }).first()
  await name.waitFor({ timeout: 8000 }); await wait(600); await shot('voice-note')
  await name.click(); await h.locator('[data-rename-here] input').waitFor({ timeout: 4000 }); await shot('voice-renaming-note')
  await h.keyboard.press('Meta+a'); await h.keyboard.type('Letters for Ana'); await h.keyboard.press('Enter')
  check('its name pressed in the note is changed in place', await waitFor(async () => (await name.innerText()) === 'Letters for Ana'))
  await h.getByRole('button', { name: /^Undo/ }).filter({ visible: true }).last().click()
  check('Undo puts the name back, in the note and in the book', await waitFor(async () => (await name.innerText()) === 'Letters for Sam' && (await inBook(spoken.id)).includes('"Letters for Sam.wav"')), await name.innerText())

  // The old ones: nothing starts by itself, then all of them at one press.
  await h.evaluate(() => { window.haligtreeSaid = [{ text: 'Milk and bread for Sunday.', start: 0, end: 2 }] })
  const old = [await sound(8, 'Voice note 2 Nov 9.10.wav', false), await sound(5, 'Lecture four.wav', false)]
  await go('media'); await wait(900); await chip('Audio'); await wait(900)
  check('an old recording is left alone until asked', !(await inBook(old[0].id)).includes('Milk'))
  await shot('voice-all')
  await h.locator('[data-transcribe-all]').click()
  check('“Transcribe” over Audio gives each its words, names the voice note, and keeps the file’s own name', await waitFor(async () => (await inBook(old[0].id)).includes('Milk') && !(await inBook(old[0].id)).includes('Voice note 2 Nov') && (await inBook(old[1].id)).includes('Milk')) && (await inBook(old[1].id)).includes('Lecture four.wav'), await inBook(old[1].id))
  check('and is gone when none is left', await waitFor(async () => (await h.locator('[data-transcribe-all], [data-transcribe-run]').count()) === 0))
  await shot('voice-all-done')

  // ── Home's Continue reading: where you are, and the book's menu, the one the Books page has ──
  // The book in the middle of "Continue reading": its page, then the day it is to be done by, as two parts.
  await go('home'); await wait(1500)
  const under = await h.evaluate(() => (document.querySelector('[data-continue-reading]')?.innerText ?? '').split('\n').map((one) => one.trim()).filter(Boolean))
  console.log(`  under "Continue reading": ${JSON.stringify(under)}`)
  const line = under.find((one) => /\bp\. /.test(one)) ?? ''
  check('Books: under "Continue reading", the page and the day to finish by never run together', !!line && !/\d Done by/.test(line) && (!/Done by/.test(line) || / · Done by/.test(line)), line)
  // Its covers are plain, flat prints with the app's quiet shadow, no bound book's spine or block of pages (the owner, 16 Dec:
  // "just show the plainer look").
  const bound = await h.evaluate(() => [...document.querySelectorAll('[data-continue-reading] [data-hero]')].filter((one) => one.hasAttribute('data-book-face') || getComputedStyle(one, '::after').backgroundImage.includes('gradient')).length)
  check('Books: "Continue reading" shows plain covers, never a bound book', bound === 0, bound)
  // An everyday reader right-clicks a book on Home and finds the same full menu as on the Books page (book-menu.tsx
  // bookMenu): in islands, ending “Copy link” then “Move to the Bin”, never the two bare lines it once had.
  const lines = async () => (await menuRows()).map((row) => row.replace(/\s*(↵|⌫|[⇧⌥⌘]+-click).*$/, '').replace(/(Paste it|Its panel|Off Continue).*$/, '').trim())
  // The first book in the row, by its own cover; the same book on the Books page below, never just that page's
  // first (15 Dec: the Books page's first was a book read to its end, "Read again" where Home's said "Want to Read").
  const cover = h.locator('[data-continue-reading] [data-hero]').first()
  await cover.scrollIntoViewIfNeeded(); await wait(600)
  const homeBook = await cover.getAttribute('data-hero')
  await cover.click({ button: 'right' })
  await wait(400)
  const homeMenu = await lines()
  const islands = await h.$$eval('[role="menu"] [data-menu-group]', (all) => all.map((one) => one.getAttribute('data-menu-group')))
  await h.keyboard.press('Escape'); await wait(300)
  // The same book's right-click on the Books page.
  await go('reading'); await wait(1500)
  const seen = await h.locator('[data-reading-book]').count()
  check('the Books page shows the books the Files page does not (the book holds ' + books.length + ')', seen > 0 && !(await h.$('[data-media="pdf"]')), String(seen))
  await h.locator(`[data-reading-book="${homeBook}"]`).first().click({ button: 'right' })
  await wait(400)
  const shelfMenu = await lines()
  await h.keyboard.press('Escape'); await wait(300)
  console.log(`  a book's menu, Books page: ${JSON.stringify(shelfMenu)} in ${JSON.stringify(islands)}; Home: ${JSON.stringify(homeMenu)}`)
  const same = (a, b) => a.slice(1).join('|') === b.slice(1).join('|')
  check('Books: a right-click on Home finds the Books page\'s full menu, in islands, ending “Copy link” then “Move to the Bin”',
    homeMenu.length >= 6 && islands.length >= 2 && same(homeMenu, shelfMenu) && homeMenu.slice(-2).join('|') === 'Copy link|Move to the Bin', `Home ${homeMenu.join(' | ')} / Books page ${shelfMenu.join(' | ')}`)

  // An everyday reader bins the book they are part way through from Home (the owner, 12 Dec: "something inconsistent
  // about deletions of books"): it leaves Home, the Books page and search at once, the Bin lists it by its title, and
  // the notice's Undo brings it back to all of them. A book a note holds is not offered for the Bin at all.
  const going = (await v('pdf:library')).filter((one) => one.readAt && one.page && one.pages && one.page < one.pages).sort((a, b) => b.readAt.localeCompare(a.readAt))
  const binned = going.find((one) => !one.held)
  const heldOne = (await v('pdf:library')).find((one) => one.held)
  const onHome = () => h.evaluate(() => document.querySelector('[data-continue-reading]')?.innerText ?? '')
  const inSearch = async (one) => (await h.evaluate((words) => window.api.captures.find(words, ['pdf']), one.title.split(/\s+/).slice(0, 3).join(' '))).some((row) => row.id.startsWith(`${one.src}|`))
  if (binned) {
    await go('home'); await wait(1500)
    const target = h.locator('[data-continue-reading] [data-reading-row]').first()
    await target.scrollIntoViewIfNeeded(); await wait(400)
    const where = await target.boundingBox()
    await h.mouse.click(where.x + 40, where.y + where.height * 0.4, { button: 'right' }); await wait(400)
    await h.locator('[role="menuitem"]', { hasText: 'Move to the Bin' }).first().click(); await wait(1200)
    const gone = !(await v('pdf:library')).some((one) => one.src === binned.src)
    const homeNow = await onHome()
    const titled = (await v('bin:list')).some((one) => one.id === binned.src && one.title === binned.title)
    check(`Books: “${binned.title}” binned from Home leaves the library, Home and search at once, and the Bin lists it by its title`,
      gone && !homeNow.includes(binned.title) && !(await inSearch(binned)) && titled, `library ${!gone ? 'still has it' : 'clear'}, home ${homeNow.includes(binned.title) ? 'still shows it' : 'clear'}, bin titled ${titled}`)
    await h.locator('[data-sonner-toast] button, [data-toast] button', { hasText: /^Undo/ }).first().click().catch(() => {}); await wait(1200)
    const back = (await v('pdf:library')).some((one) => one.src === binned.src)
    check('Books: the notice’s Undo brings it back to Home and search', back && (await waitFor(async () => (await onHome()).includes(binned.title), 4000)) && (await inSearch(binned)), `library ${back}`)
  } else check('Books: a book part way through and in no note, to bin from Home', false, JSON.stringify(going.map((one) => one.title)))
  if (heldOne) {
    // Its right-click on the Books page, the same menu every place a book shows uses (book-menu.tsx).
    await go('reading'); await wait(1500)
    await h.evaluate(() => document.querySelector('[data-reading-tabs] button:last-child, [role="tab"]:last-child')?.click()); await wait(800)
    const card = h.locator(`[data-reading-book="${heldOne.src}"]`).first()
    if (await card.count()) {
      await card.scrollIntoViewIfNeeded(); await card.click({ button: 'right' }); await wait(400)
      const binLine = await h.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((one) => /Move to the Bin/.test(one.textContent))?.getAttribute('aria-disabled') ?? 'none')
      await h.keyboard.press('Escape'); await wait(200)
      check(`Books: “${heldOne.title}”, held by ${heldOne.held} note(s), is not offered for the Bin`, binLine === 'true', binLine)
    }
  }
  await go('media'); await wait(1200)

  // ── Pictures holds the films too: its quiet filter narrows to the stills or the films alone, and back ──
  const films = all.filter((one) => !one.deck && one.kind === 'video').length
  if (films && by.picture > films) {
    await chip('Pictures')
    const pile = pileCounts.find(([shelf]) => shelf === 'picture')?.[2] ?? ''
    check(`All's Pictures stack counts its films apart ("· ${films} video")`, new RegExp(`${films} videos?$`).test(pile), pile)
    const filter = async (to) => { await h.locator(`[data-chips="files-pictures"] [data-chip="${to}"]`).first().click(); await wait(700) }
    const kinds = () => h.$$eval('[data-media-grid] [data-media][data-src]', (all) => [...new Set(all.map((one) => one.dataset.media))])
    await filter('videos')
    await shot('files-pictures-videos')
    const only = await kinds()
    check(`Pictures › Videos: only the films (${films}), said on the line`, only.join() === 'video' && (await countSaid()).replace(/,/g, '').startsWith(`${films} video`), `${only} / ${await countSaid()}`)
    await filter('images')
    check('Pictures › Images: no film among them', !(await kinds()).includes('video'), String(await kinds()))
    await filter('all')
    check(`Pictures › All: stills and films together (${by.picture})`, (await countSaid()).replace(/,/g, '').startsWith(String(by.picture)), await countSaid())
  }

  // ── A picture carried over the sidebar: the picture itself in the hand, and no folder or Writing offered to it ──
  // (the owner's screenshots, 20 Dec: it was carried as the note it sits in, Writing lit and said “Already in no folder”.)
  // What a picture or anything else may be let go on is lib/carry-rule.ts, read whole by test/carry-rule.test.ts.
  await chip('Pictures')
  const tile = await h.locator('[data-page="media"] [data-drag-file]').first().boundingBox()
  const folder = await h.locator('aside [data-keep-drop]:not([data-keep-drop="none"])').filter({ visible: true }).first().boundingBox()
  await h.mouse.move(tile.x + tile.width / 2, tile.y + tile.height / 2); await h.mouse.down()
  await h.mouse.move(tile.x + tile.width / 2 - 30, tile.y + tile.height / 2, { steps: 6 })
  await h.mouse.move(folder.x + 60, folder.y + folder.height / 2, { steps: 20 }); await wait(400)
  const inHand = await h.evaluate(() => ({ picture: !!document.querySelector('[data-split-card] img[data-carried-picture]'), words: document.querySelector('[data-split-card]')?.innerText.trim() ?? null, lit: document.querySelectorAll('[data-queue-hot]').length + [...document.querySelectorAll('aside [data-glide]')].filter((one) => one.checkVisibility()).length }))
  await shot('files-picture-carried')
  await h.keyboard.press('Escape'); await h.mouse.up(); await wait(600)
  check('Files: a picture carried over a folder in the sidebar is itself in the hand, with nothing lit and nothing said', inHand.picture && inHand.words === '' && inHand.lit === 0, JSON.stringify(inHand))

  // ── Pictures: a right-click, ⌘A and the menu on what is picked, Esc ──
  if (by.picture) {
    await chip('Pictures')
    await wait(800)
    // The page's own list, not the "Recent pictures" row over it, which is no list to pick in.
    const tiles = h.locator('[data-media-grid] [data-media][data-src]:not([data-files-recent-grid] *)')
    const first = tiles.first()
    await first.click({ button: 'right' })
    await wait(400)
    const one = await menuRows()
    check('Pictures: a picture\'s right-click menu, its own actions first', one.length > 3 && /^(Open note|Look at it)/.test(one[0] ?? ''), one.join(' | '))
    // Grouped as every menu is: labelled islands (“Open and look”, “Use it”, “Keep a copy”), whole in the window, never
    // a dozen bare lines in one list (the owner, 20 Dec: "it does not match any of our recent work").
    const grouped = await h.evaluate(() => {
      const menu = [...document.querySelectorAll('[role="menu"]')].at(-1)
      if (!menu) return null
      const box = menu.getBoundingClientRect()
      return { islands: [...menu.querySelectorAll('[data-menu-group]')].map((one) => one.getAttribute('data-menu-group')), top: Math.round(box.top), bottom: Math.round(box.bottom), tall: innerHeight }
    })
    check('Pictures: the picture\'s menu stands in its islands, whole in the window', !!grouped && grouped.islands.length >= 2 && grouped.islands.includes('Use it') && grouped.top >= 0 && grouped.bottom <= grouped.tall, JSON.stringify(grouped))
    await h.keyboard.press('Escape'); await wait(300)
    // An everyday user ⌘-clicks two pictures and right-clicks the first again: the same menu as the one picture's (the
    // owner, 12 Dec: "why the inconsistency"), the lines that act on both in the same order, said with the count; only
    // the one picture's own lines (open it, copy it) are left out.
    {
      const second = tiles.nth(1)
      for (const tile of [first, second]) await tile.click({ modifiers: ['Meta'] })
      await wait(400)
      await first.click({ button: 'right' })
      await wait(400)
      const both = await menuRows()
      await h.keyboard.press('Escape'); await wait(300)
      await h.keyboard.press('Escape'); await wait(400)
      // Each row by the shared line it is, counted or not; the Bin left out (a picture a note holds has none, alone), and
      // Select all too: it is the list's own line, on the menu of the page's empty space, never on a picture's.
      const shared = [[/^Put (2 )?in a note…/, 'put'], [/^Keep (2 )?in Files/, 'keep']]
      const lines = (rows) => rows.flatMap((row) => shared.filter(([test]) => test.test(row)).map(([, name]) => name))
      const counted = both.some((row) => /^Put 2 in a note…/.test(row)) && both.some((row) => /^Keep 2 in Files/.test(row))
      check('Pictures: two picked and right-clicked, the same shared lines as one picture\'s, in the same order, with the count',
        counted && lines(one).length === shared.length && JSON.stringify(lines(both)) === JSON.stringify(lines(one)), JSON.stringify({ one, both }))
    }
    await h.mouse.move(5, 400)
    await h.keyboard.press('Meta+a'); await wait(400)
    check(`Pictures: ⌘A picks all ${by.picture}, said on the line`, new RegExp(`^${by.picture} selected`).test((await countSaid()).replace(/,/g, '')), await countSaid())
    await first.click({ button: 'right' })
    await wait(400)
    const many = await menuRows()
    check('Pictures: right-click on what is picked counts them ("Put 104 in a note…")', many.some((row) => new RegExp(`Put ${by.picture} in a note`).test(row.replace(/,/g, ''))), many.join(' | '))
    await shot('files-picked-menu')
    await h.keyboard.press('Escape'); await wait(300)
    await h.keyboard.press('Escape'); await wait(400)
    check('Pictures: Esc lets the picked ones go', !/selected/.test(await countSaid()), await countSaid())
    // Search with nothing found: said in plain words, the count gone.
    await h.locator('header label[data-list-search]:visible').first().click(); await wait(400)
    // Opened, the field shows its words whole: at a fixed 12rem it read "Find by note, name or wor", cut with no "…" (13 Dec frames).
    const room = await h.evaluate(() => {
      const field = document.querySelector('input[placeholder="Find by note, name or words"]')
      const pen = document.createElement('canvas').getContext('2d')
      const cs = getComputedStyle(field)
      pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      return { words: Math.ceil(pen.measureText(field.placeholder).width), room: field.clientWidth }
    })
    check('Pictures: the opened search shows its words whole', room.words <= room.room, JSON.stringify(room))
    await h.locator('input[placeholder="Find by note, name or words"]').fill('zzqqxx nothing like it')
    await wait(800)
    const nothing = await h.evaluate(() => document.querySelector('[data-media-nothing]')?.textContent.trim() ?? '')
    check('Pictures: a search that finds nothing says so', /Nothing here has “zzqqxx nothing like it”/.test(nothing), nothing)
    await h.locator('input[placeholder="Find by note, name or words"]').fill('')
  }

  // ── A picture dragged in from Finder, made in the page (a DataTransfer holding the file, never the real Finder): one
  // frame says “Drop to add to Files”; let go, it comes in with one notice, the same way Books and Writing take theirs
  // (carry.tsx FinderDrop), and the notice's “Undo” takes it back out. ──
  {
    const png = readFileSync(new URL('./fixtures/notebook-page.png', import.meta.url)).toString('base64')
    const carry = (drop) => h.evaluate(({ png, drop }) => {
      const target = document.querySelector('[data-media-grid]')
      if (!target) return false
      const data = new DataTransfer()
      data.items.add(new File([Uint8Array.from(atob(png), (c) => c.charCodeAt(0))], 'notebook-page.png', { type: 'image/png' }))
      const box = target.getBoundingClientRect()
      const at = { clientX: box.left + box.width / 2, clientY: box.top + 40, bubbles: true, cancelable: true, dataTransfer: data }
      for (const kind of drop ? ['dragenter', 'dragover', 'drop'] : ['dragenter', 'dragover']) target.dispatchEvent(new DragEvent(kind, at))
      return true
    }, { png, drop })
    await carry(false)
    const frame = await h.evaluate(() => ({ marks: document.querySelectorAll('[data-finder-mark]').length, words: document.querySelector('[data-finder-mark]')?.textContent ?? '' }))
    check('a picture carried over Files shows one frame, “Drop to add to Files”', frame.marks === 1 && frame.words === 'Drop to add to Files', JSON.stringify(frame))
    await shot('drop-frame')
    await carry(true)
    const said = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent ?? '').find((text) => text.includes('notebook-page')) ?? '')
    check('let go, it comes into Files with one notice, and the frame is gone', await waitFor(() => said().then((text) => /Added “notebook-page” to Files\./.test(text))) && (await h.locator('[data-finder-mark]').count()) === 0, await said())
    await h.locator('[data-toast]', { hasText: 'notebook-page' }).locator('button', { hasText: /^Undo/ }).first().click().catch(() => undefined)
    await wait(800)
  }

  // ── A note put in the Bin from the Inbox, as anyone does all day, then one with a picture in it: Files' list stays true,
  // and the notes that hold files are never all read again for it. They were, after every save, thought sent and note
  // binned, a file in it or not: 60 ms of main on a book of 1,091 notes, 230 to 450 on one of 4,300 pictures, every
  // window's keys and pointer waiting (23 Dec). Counted, so a busy Mac reads the same. ──
  {
    const files = await v('media:list')
    // The notes that point at a kept file, by their words: a sticker laid on a note is one, though Files does not list it.
    const held = new Set(await c.electron.evaluate(({ app }) => {
      const db = new (process.getBuiltinModule('node:sqlite').DatabaseSync)(process.getBuiltinModule('node:path').join(app.getPath('userData'), 'haligtree.db'), { readOnly: true })
      try { return db.prepare("select id from captures where body like '%://assets/%'").all().map((one) => one.id) } finally { db.close() }
    }))
    const alone = new Map(files.filter((one) => one.uses.length === 1 && !one.added && one.kind === 'picture').map((one) => [one.uses[0].id, one.src]))
    const listed = async (src) => (await v('media:list')).some((one) => one.src === src)
    await go('inbox'); await wait(1000)
    const rowOf = async (wanted) => {
      for (let i = 0; i < 30; i++) {
        const ids = await h.$$eval('[data-page] [data-row][data-id]', (all) => all.filter((one) => { const at = one.getBoundingClientRect(); return at.height > 20 && at.top > 90 && at.bottom < innerHeight - 90 }).map((one) => one.dataset.id))
        const id = ids.find(wanted)
        if (id) return id
        await h.mouse.move(700, 500); await h.mouse.wheel(0, 400); await wait(250)
      }
      return null
    }
    const binned = async (id) => {
      await c.electron.evaluate(() => {
        const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
        const asked = (globalThis.__held = { whole: 0, some: 0, prepare: DatabaseSync.prototype.prepare })
        DatabaseSync.prototype.prepare = function (sql) {
          const said = /^select 'capture' as type, id, label.* from captures where body like '%:\/\/assets\/%'( and id in)?/.exec(String(sql))
          if (said) asked[said[1] ? 'some' : 'whole']++
          const read = asked.prepare.call(this, sql)
          return said?.[1] ? { all: (ids) => ((asked.ids = ids), read.all(ids)) } : read
        }
      })
      await h.locator(`[data-page] [data-row][data-id="${id}"]`).first().click({ modifiers: ['Meta'] }); await wait(300)
      await h.keyboard.press('Backspace'); await wait(2400)
      return c.electron.evaluate(() => { const { prepare, ...asked } = globalThis.__held; process.getBuiltinModule('node:sqlite').DatabaseSync.prototype.prepare = prepare; return asked })
    }
    const plain = await rowOf((id) => !held.has(id))
    const first = plain && (await binned(plain))
    check('a note with no file in it put in the Bin: no note is read again for Files', !!first && first.whole === 0 && first.some === 0, JSON.stringify({ plain, ...first }))
    const pictured = await rowOf((id) => alone.has(id))
    const src = alone.get(pictured)
    const before = !!src && (await listed(src))
    const then = pictured && (await binned(pictured))
    const gone = !!src && !(await listed(src))
    await h.keyboard.press('Meta+z')
    const back = !!src && (await waitFor(() => listed(src), 4000))
    check('a note with a picture put in the Bin: Files lists the picture no more, reading that note alone, and ⌘Z brings it back', before && gone && back && then.whole === 0 && then.some > 0, JSON.stringify({ pictured, before, gone, back, ...then }))
  }

  // ── Beside its siblings: the header line stands as tall as theirs (where its words start is page-widths' business) ──
  const measure = () => h.evaluate(() => {
    const header = [...document.querySelectorAll('main header, section > header')].find((one) => one.getBoundingClientRect().width > 300 && one.offsetParent)
    const box = header?.getBoundingClientRect()
    const words = header ? [...header.querySelectorAll('*')].filter((one) => one.children.length === 0 && one.textContent.trim() && one.getBoundingClientRect().width > 0) : []
    const sizes = [...new Set(words.map((one) => getComputedStyle(one).fontSize))]
    // The first thing on the line, words or the box that holds them (a tab track), from the header's own left.
    const first = header ? [...header.querySelectorAll('*')].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => r.left).sort((a, b) => a - b)[0] : 0
    return box ? { height: Math.round(box.height), left: Math.round(box.left), firstWords: Math.round((first ?? 0) - box.left), sizes } : null
  })
  const siblings = {}
  for (const [name, view] of [['Files', 'media'], ['Review', 'review'], ['Writing', 'articles'], ['Tasks', 'today'], ['a day', 'day']]) {
    await go(view)
    await wait(1200)
    siblings[name] = await measure()
    if (SHOTS) await shot(`sibling-${view}`)
  }
  console.log(`  headers: ${JSON.stringify(siblings)}`)
  const heights = Object.entries(siblings).filter(([, one]) => one).map(([name, one]) => `${name} ${one.height}`)
  check(`Files and Review's header line is as tall as their siblings' (${heights.join(', ')})`, ['Files', 'Review'].every((name) => siblings[name] && Object.values(siblings).filter(Boolean).every((one) => Math.abs(one.height - siblings[name].height) <= 1)), heights.join(', '))
  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  check(`ran to the end (${error.message.split('\n')[0]})`, false)
} finally {
  await c.close()
  done()
}
