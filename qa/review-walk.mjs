// Review, walked as an Anki user walks it, on a copy of a real book: in from the sidebar, Decks, All cards, Stats,
// "Study now", the card turned by Space, a grade by key, ⌘Z, a long answer with the grades still in sight, and the
// words the pages say checked against what is so. Then, on a fresh book (QA_WALK=lines, QA_DATA an empty folder),
// a card written as a line in a note: its "Open it at the line" and, missed, "Reread where it came from", each a real
// way there with its key said, by press and by R.
//   QA_DATA=<a copy of a book> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/review-walk.mjs [shots]
//   QA_WALK=lines QA_DATA=$(mktemp -d) QA_ENTRY=... HALIGTREE_QA_AWAY=1 node qa/review-walk.mjs [shots]
// Pictures, light and dark, only when asked for (a folder as the first word, or QA_WALK_SHOTS=<folder> through
// qa/run-one.sh): the gate's run takes none.
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const LINES = process.env.QA_WALK === 'lines'
// QA_WALK=swap: a note opened from Review (R), then Review asked for again from outside the page (home:open, as other
// windows and the Dock ask), at once and after a beat: Review alone on the page each time, the note's page never drawn with it.
const SWAP = process.env.QA_WALK === 'swap'
if (LINES || SWAP) process.env.QA_ARGS = ''
const { check, done } = checks()
const SHOTS = process.argv[2] || process.env.QA_WALK_SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const c = await sandbox({ width: 1300, height: 860, seeded: !LINES && !SWAP })
const { h, go, v, both, size } = c
const wait = (ms) => h.waitForTimeout(ms)
const shot = async (name) => SHOTS && !process.env.QA_HIDE && both(join(SHOTS, name))
const waitFor = async (test, ms = 10000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test()) return true; await wait(150) } return false }
/** FRAMES=1 with a shots folder: a frame every 50ms through a change, `n` of them, kept for the eye. */
const frames = async (name, n = 12, clip) => {
  if (!SHOTS || !process.env.FRAMES || process.env.QA_HIDE) return
  for (let at = 0; at < n; at++) {
    const started = Date.now()
    await h.screenshot({ path: join(SHOTS, `${name}-${String(at).padStart(2, '0')}.png`), ...(clip ? { clip } : {}) })
    await wait(Math.max(0, 50 - (Date.now() - started)))
  }
}
const asked = () => h.evaluate(() => document.querySelector('[data-review-sheet] h2')?.textContent.trim() ?? '')
const shown = () => h.evaluate(() => !!document.querySelector('[data-grades]'))
const topSaid = () => h.evaluate(() => document.querySelector('[data-review-top]')?.textContent.replace(/\s+/g, ' ').trim() ?? '')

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

try {
  // The book as it opens on Home: the Journal's floating Day, Week, Month, Year is the Journal's alone, never left over
  // Home's cards (13 Dec sheets: it stood on "A year ago today"). Looked at for three seconds, as the window settles.
  if (!LINES && !SWAP) {
    const strays = []
    for (let n = 0; n < 15; n++) {
      const stray = await h.evaluate(() => {
        const pill = document.querySelector('[data-float-switch] [data-chips="journal-scale"]')
        const journal = [...document.querySelectorAll('[data-period-steps]')].some((one) => one.getClientRects().length && getComputedStyle(one).visibility !== 'hidden')
        return pill && !journal ? (document.querySelector('[role="tab"][aria-selected="true"], [data-tab][data-active]')?.textContent ?? 'a page that is not the Journal') : null
      })
      if (stray) strays.push(stray)
      await wait(200)
    }
    check('as the book opens, the Journal\'s Day, Week, Month, Year floats only over the Journal', !strays.length, JSON.stringify(strays.slice(0, 3)))
  }
  // No celebration over the walk: a fresh book's first note brings "Your first capture", whose card takes the first Esc
  // for itself on purpose (celebrate.tsx), and on a screen that draws no frame it never leaves of its own accord.
  await v('settings:set', { sounds: false, hintRate: 0, celebrate: false })
  if (SWAP) {
    await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
    await h.reload(); await wait(2000)
    const note = await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rivers of the world' }] }] } }))
    await h.evaluate((id) => window.api.captures.save(id, { body: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Rivers of the world' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Which river runs through Cairo? :: The Nile' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Which river runs through Vienna? :: The Danube' }] }
    ] } }), note)
    await waitFor(async () => (await v('items', 'card')).filter((one) => one.lineOf === `capture:${note}`).length === 2)
    // What the page holds: each of the page's two places, shown or not, and the page in it, with the note's words seen or not.
    const places = () => h.evaluate(() => {
      const note = [...document.querySelectorAll('.ProseMirror')].filter((one) => /Which river runs through Cairo\? :: The Nile/.test(one.textContent) && one.checkVisibility({ visibilityProperty: true }) && one.getBoundingClientRect().width > 0).length
      const review = !!document.querySelector('[data-review-sheet] h2')?.checkVisibility({ visibilityProperty: true })
      const held = [...document.querySelectorAll('[data-page-held], [data-page-held] ~ div, div:has(> [data-page])')].length
      const each = [...document.querySelectorAll('[data-page]')].filter((one) => one.closest('main, body')).map((one) => { const place = one.parentElement?.parentElement; return `${one.getAttribute('data-page')}:${place ? getComputedStyle(place).display : '?'}:${getComputedStyle(one).visibility}` })
      return { review, noteShown: note, each, held }
    })
    for (const [n, beat] of [[1, 0], [2, 120], [3, 900]]) {
      await go('review', ':today')
      await waitFor(async () => /Which river/.test(await asked()))
      await wait(500)
      await h.evaluate(() => document.activeElement?.blur())
      await h.keyboard.press('r')
      await waitFor(() => h.evaluate(() => [...document.querySelectorAll('.ProseMirror')].some((one) => /Which river runs through Cairo/.test(one.textContent))), 5000)
      if (beat) await wait(beat)
      // Asked for from outside the page, as another window or the Dock asks: the window's own home:open.
      await c.send('view', 'review', ':today')
      await frames(`frames-swap-${n}`, 12)
      const settled = await waitFor(async () => { const now = await places(); return now.review && !now.noteShown }, 4000)
      if (n === 1) await shot('swap-1')
      check(`R opens the note, then Review asked for from outside ${beat ? `${beat}ms later` : 'at once'}: Review alone on the page, the note's page never drawn with it`, settled, JSON.stringify(await places()))
    }
  } else if (!LINES) {
    await go('home')
    const side = h.locator('aside').locator('button, [role="button"], a, [data-row]', { hasText: /^Review/ }).first()
    if (await side.count()) await side.click()
    else await go('review')
    check('the sidebar\'s "Review" opens Review on its decks', await waitFor(() => h.evaluate(() => !!document.querySelector('[data-review-page="decks"]'))))
    await wait(1500)
    await shot('review-decks')
    // One width for every tab with room to spare, never stretched to fill the bar and never a stub (the owner, 20 Dec:
    // "why are your tabs so long", then "now its too short"): 160 to 216px each, the open one a little wider.
    const tabWidths = await h.evaluate(() => [...document.querySelectorAll('[data-tab]:not([data-tab-pinned])')].map((tab) => ({ name: tab.querySelector('[data-tab-name]')?.textContent.trim(), on: tab.hasAttribute('data-tab-on'), w: Math.round(tab.getBoundingClientRect().width) })))
    check('tabs stand one even width, neither stretched nor stubs', tabWidths.length > 0 && tabWidths.every((one) => one.w >= 160 && one.w <= 216), JSON.stringify(tabWidths))
    // The year of squares runs to its card's right edge, on today, never a fifth left empty (the owner, 20 Dec: "dont like
    // the waisted space on the right"): how far short of the edge its last painted square stands.
    const yearShort = () => h.evaluate(() => {
      const canvas = document.querySelector('[data-review-page] [data-year-stage] canvas')
      if (!canvas?.width) return null
      const { width, height } = canvas
      const dots = canvas.getContext('2d').getImageData(0, 0, width, height).data
      for (let x = width - 1; x >= 0; x--) for (let y = 0; y < height; y += 2) if (dots[(y * width + x) * 4 + 3] > 200) return Math.round((width - 1 - x) / (width / canvas.clientWidth))
      return null
    })
    // It opens as squares seen from above (the owner, 23 Dec: "from above should be the default"); “In 3D” is a press away.
    const year = () => h.evaluate(() => ({ seen: document.querySelector('[data-year-field]')?.getAttribute('data-year-field'), says: document.querySelector('[data-year-field]')?.innerText.match(/Each (square|column) is a day/)?.[1] }))
    const [yearFirst, short] = [await year(), await yearShort()]
    check(`Decks: the year of study opens from above and runs to its card's right edge (${short}px short)`, yearFirst.seen === 'above' && yearFirst.says === 'square' && short !== null && short < 44, JSON.stringify({ ...yearFirst, short }))
    await h.locator('[data-year-field] button', { hasText: 'In 3D' }).click(); await wait(900)
    await shot('review-year-3d')
    // A day pressed comes close and says what was done; close, a drag moves along the year, and Esc shows it whole again.
    const stage = await h.locator('[data-year-stage]').boundingBox()
    await h.mouse.click(stage.x + stage.width * 0.7, stage.y + stage.height * 0.55); await wait(900)
    const dayCard = await h.evaluate(() => document.querySelector('[data-year-card][data-on]')?.innerText.replace(/\s+/g, ' ') ?? '')
    await shot('review-year-close')
    await h.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2); await h.mouse.down()
    await h.mouse.move(stage.x + stage.width / 2 + 260, stage.y + stage.height / 2, { steps: 8 }); await h.mouse.up(); await wait(700)
    const along = await h.evaluate(() => ({ back: !document.querySelector('[data-year-back]')?.inert, says: document.querySelector('[data-year-field]')?.innerText.includes('move along the year') }))
    // Dragged on to January: the year's first week comes in at the left and stops there, never carried on across the box.
    for (let n = 0; n < 7; n++) { await h.mouse.move(stage.x + stage.width * 0.1, stage.y + stage.height / 2); await h.mouse.down(); await h.mouse.move(stage.x + stage.width * 0.9, stage.y + stage.height / 2, { steps: 6 }); await h.mouse.up() }
    await wait(900)
    const january = await h.evaluate(() => {
      const canvas = document.querySelector('[data-review-page] [data-year-stage] canvas')
      const { width, height } = canvas
      const dots = canvas.getContext('2d').getImageData(0, 0, width, height).data
      for (let x = 0; x < width; x++) for (let y = 0; y < height; y += 2) if (dots[(y * width + x) * 4 + 3] > 200) return Math.round((x / width) * 100)
      return 100
    })
    await shot('review-year-along')
    check(`Decks: “In 3D”, the year dragged to its first week stops with it at the left (${january}% across)`, january < 25, `${january}%`)
    await h.locator('[data-year-back]').click(); await wait(900)
    check('Decks: “In 3D”, a day pressed says its cards, and close by a drag moves along the year until “Reset view”', /(cards? reviewed|No cards reviewed).*That week/.test(dayCard) && along.back && along.says && await h.evaluate(() => !!document.querySelector('[data-year-back]')?.inert), JSON.stringify({ dayCard, along }))
    await go('home'); await wait(500); await go('review'); await wait(1200)
    check('Decks: the way the year is seen holds after leaving the page', (await year()).seen === '3d' && (await year()).says === 'column', JSON.stringify(await year()))
    await h.locator('[data-year-field] button', { hasText: 'From above' }).click(); await wait(700)
    let miss = await noHand('[data-review-page]')
    check('Decks: the hand over everything a click does something to', miss.length === 0, miss.join(' | '))
    // Decks opens on the decks, as Anki's does: the first row of decks whole on the first screen.
    const firstRow = await h.evaluate(() => { const one = document.querySelector('[data-deck-list] [data-deck-row]')?.getBoundingClientRect(); return one ? { top: Math.round(one.top), bottom: Math.round(one.bottom), height: innerHeight } : null })
    check(`Decks: the first row of decks is whole on the first screen (${firstRow ? `${firstRow.top} to ${firstRow.bottom} in a window ${firstRow.height} tall` : 'no deck'})`, !!firstRow && firstRow.bottom <= firstRow.height, JSON.stringify(firstRow))
    const page = await h.evaluate(() => document.querySelector('[data-review-page]')?.textContent ?? '')
    check('Decks: no line reads the mind ("just before you would forget")', !/just before you|just as you would forget|before you would forget/.test(page), (page.match(/[^.]*(?:just before you|would forget)[^.]*\./) ?? [''])[0])
    // Narrowing the window folds the ways over the decks into “More”, never one alone: a “More” of one row is a menu
    // of one, wider than the button it stood for.
    const [folds, days, names] = [[], [], []]
    for (const width of [1100, 960, 860, 760, 660]) {
      await size(width, 860); await wait(500)
      folds.push([width, await h.evaluate(() => [...document.querySelectorAll('[data-review-toolbar] [data-way]')].filter((one) => !one.offsetWidth).length)])
      // The year's map stays on today as the window narrows: its newest months slid out past the right edge (22 Dec).
      days.push([width, await yearShort()])
      // A deck's name is read whole: no word of it over two lines, none cut (24 Dec: “Gree / k…” beside its stamp).
      names.push(...await h.evaluate((width) => [...document.querySelectorAll('[data-deck-row] [data-deck-row-study]')].filter((one) => one.checkVisibility()).flatMap((one) => {
        const text = one.firstChild
        const over = [...text.textContent.matchAll(/\S+/g)].some((word) => { const range = document.createRange(); range.setStart(text, word.index); range.setEnd(text, word.index + word[0].length); return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size > 1 })
        return over || one.scrollHeight > one.clientHeight + 1 ? [`${width}: ${text.textContent}`] : []
      }), width))
    }
    await size(1300, 860); await wait(500)
    check('Decks: the toolbar folds none or at least two ways into “More”, never one', folds.every(([, folded]) => folded !== 1), JSON.stringify(folds))
    check('Decks: at every width every deck’s name is read whole', names.length === 0, names.slice(0, 6).join(' | '))
    check('Decks: at every width the year’s map shows today', days.every(([, short]) => short !== null && short >= 4 && short < 44), JSON.stringify(days))
    await h.locator('[data-chips="review"] button', { hasText: 'All cards' }).click(); await wait(1200)
    await shot('review-cards')
    miss = await noHand('[data-review-page]')
    check('All cards: the hand over everything a click does something to', miss.length === 0, miss.join(' | '))
    // The cards as cards (F, then “Cards”). A card is its words, so every card on show says its whole question: none cut
    // with an ellipsis, none running under its foot, no word broken in two while the type can still step down. First in
    // a narrow window, where each card is at its smallest (the owner, 15 Dec: a question cut mid line, and
    // “skeuomorphis / m”; 16 Dec, of the same cards cut neatly after three lines: "whats even the point if i cant even
    // read the content").
    await size(700, 860); await wait(500)
    // As a list too: a card often forgotten kept “Forgotten 2 times” whole and one letter of its question.
    const asks = await h.evaluate(() => [...document.querySelectorAll('[data-card-list] [data-pick] [data-table-lead] + *')].map((one) => Math.round(one.getBoundingClientRect().width)))
    check(`All cards as a list, narrow: every row keeps room for its question (${Math.min(...asks)}px at least)`, asks.length > 5 && Math.min(...asks) >= 120, JSON.stringify(asks.slice(0, 12)))
    // Display's “View as” buttons are a picture over their name (display.tsx): pressed by that name, then put away.
    const viewAs = async (name) => {
      await h.keyboard.press('f'); await wait(500)
      await h.locator(`[data-tile][aria-label="${name}"]`).first().click({ timeout: 3000 }).catch((error) => console.log(`  (“${name}” not pressed: ${error.message.split('\n')[0]})`))
      await wait(300); await h.keyboard.press('Escape'); await wait(1000)
    }
    // Fourteen decks more, named to sort last: “Move to deck…” holds every one, and typing finds the one meant (22 Dec:
    // it held twelve and said nothing of the rest).
    const decksMade = Array.from({ length: 14 }, (_, n) => `zz-deck-${n + 1}`)
    for (const tag of decksMade) await v('tag:set', tag, { deck: true })
    await wait(600)
    await h.locator('[data-card-row] [data-row-menu], [data-card-row] > *').first().click({ button: 'right', position: { x: 40, y: 12 } })
    await wait(500)
    await h.locator('[data-menu-line="Move to deck…"]').click({ timeout: 3000 }).catch(() => {})
    await wait(500)
    const deckLines = () => h.evaluate(() => { const menu = document.querySelector('[data-menu-find]')?.closest('[role="menu"]'); return menu ? [...menu.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent.trim()) : [] })
    const everyDeck = (await deckLines()).filter((one) => /^zz deck \d+$/i.test(one))
    await h.locator('[data-menu-find]').fill('zz 13').catch(() => {})
    await wait(300)
    const foundDecks = await deckLines()
    await shot('move-to-deck')
    check('“Move to deck…” holds every deck, and typing in it finds the one meant', everyDeck.length === 14 && foundDecks.length === 1 && /^zz deck 13$/i.test(foundDecks[0]), JSON.stringify({ every: everyDeck.length, foundDecks }))
    // Esc from its search shuts it alone, the next Esc the menu (24 Dec: neither did anything while the search had the keys).
    const menusOpen = () => h.evaluate(() => document.querySelectorAll('[role="menu"][data-state="open"]').length)
    await h.keyboard.press('Escape'); await wait(200)
    const afterOne = await menusOpen()
    await h.keyboard.press('Escape'); await wait(300)
    check('Esc in the search of “Move to deck…” shuts that menu, the next one the menu it came from', afterOne === 1 && (await menusOpen()) === 0, JSON.stringify({ afterOne, afterTwo: await menusOpen() }))
    for (const tag of decksMade) await v('tag:set', tag, { deck: false })
    await viewAs('Cards')
    // Each card face on show, read: its words against the room they have, its foot, its picture, and where it stands.
    const readFaces = () => h.evaluate(() => {
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const cut = []
      const broken = []
      const clipped = []
      const cards = []
      let scrolling = 0
      for (const face of document.querySelectorAll('[data-card-browser][data-density="grid"] [data-card-face]')) {
        const edge = face.getBoundingClientRect()
        if (!edge.width || edge.bottom < 0 || edge.top > innerHeight) continue
        const words = face.querySelector('[data-poster-question], [data-poster-answer]')
        const room = words?.closest('[data-fit-room]')
        const plate = face.querySelector('[data-poster-plate]').getBoundingClientRect()
        const said = (words?.textContent ?? '').trim()
        if (words && room) {
          // All its words are there to read: they fit their room, or the room scrolls (and says so by fading its foot).
          const over = words.getBoundingClientRect().height > room.clientHeight + 1
          if (over && !room.hasAttribute('data-fit-over')) cut.push({ words: said.slice(0, 40), tall: Math.round(words.getBoundingClientRect().height), room: room.clientHeight })
          if (over) scrolling++
          // Its foot is under the words, or beside them under a picture that lies across the top.
          if (room.getBoundingClientRect().bottom > plate.top + 1 && words.getBoundingClientRect().right > plate.left + 1) cut.push({ words: said.slice(0, 40), under: 'its plate' })
          // A word over two lines, while its type is still above the smallest step.
          if (words.matches('[data-poster-question]') && parseFloat(getComputedStyle(words).fontSize) > 0.8125 * root + 0.5) {
            const walk = document.createTreeWalker(words, NodeFilter.SHOW_TEXT)
            for (let node = walk.nextNode(); node; node = walk.nextNode()) {
              for (const word of node.textContent.matchAll(/\S+/g)) {
                const range = document.createRange()
                range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length)
                const tops = new Set([...range.getClientRects()].filter((one) => one.width).map((one) => Math.round(one.top)))
                if (tops.size > 1) broken.push(word[0])
              }
            }
          }
        }
        // Nothing on a face is cut to a number of lines with an ellipsis.
        for (const part of face.querySelectorAll('*')) if (getComputedStyle(part).webkitLineClamp !== 'none' && part.textContent.trim()) clipped.push(part.textContent.slice(0, 30))
        const where = face.querySelector('[data-poster-where]')
        const from = face.querySelector('[data-poster-from]')
        cards.push({
          side: face.getAttribute('data-card-face'), said, left: Math.round(edge.left), top: Math.round(edge.top), wide: Math.round(edge.width), tall: Math.round(edge.height),
          whereCut: where ? where.scrollWidth > where.clientWidth + 1 : null, where: where?.textContent ?? '',
          from: from?.textContent ?? '', fromCut: !!from && (from.scrollWidth > from.clientWidth + 1 || from.getBoundingClientRect().bottom > edge.bottom + 1),
          filler: face.querySelectorAll('[data-group-cover], [data-figure]').length,
          note: !!face.querySelector('[data-poster-note]')
        })
      }
      return { density: document.querySelector('[data-card-browser]')?.getAttribute('data-density') ?? null, cards, cut: cut.slice(0, 4), broken: broken.slice(0, 4), clipped: clipped.slice(0, 4), scrolling }
    })
    const faces = await readFaces()
    check(`All cards as cards, narrow: every card says its whole question, none cut with an ellipsis, and no word breaks while the type can still step down (${faces.cards.length} read)`,
      faces.cards.length >= 4 && !faces.cut.length && !faces.broken.length && !faces.clipped.length, JSON.stringify({ ...faces, cards: faces.cards.length }))
    // A card keeps a card's shape: it went square here, mostly bare stock.
    check('All cards as cards, narrow: each is still wider than it is tall', faces.cards.length > 0 && faces.cards.every((one) => one.wide > one.tall * 1.2), JSON.stringify(faces.cards.slice(0, 2).map((one) => [one.wide, one.tall])))
    await shot('review-cards-narrow')
    // At the window's usual width: the same, and the things round the words hold too. The deck's name is said in full
    // ("Astr…" beside room to spare); no card wears a shape drawn only to fill it; and the
    // rows stand as far apart as the columns do (a “Forgotten 2 times” hung under one card pushed its whole row down).
    await size(1300, 860); await wait(700)
    // Read with the pointer off the cards: the one under it leans and lifts, which is not where its row stands.
    await h.mouse.move(700, 20); await wait(500)
    const wideFaces = await readFaces()
    const lefts = [...new Set(wideFaces.cards.map((one) => one.left))].sort((a, b) => a - b)
    const tops = [...new Set(wideFaces.cards.map((one) => one.top))].sort((a, b) => a - b)
    const firstCard = wideFaces.cards[0]
    const across = lefts.length > 1 ? lefts[1] - lefts[0] - firstCard.wide : null
    const down = tops.slice(1).map((top, at) => top - tops[at] - firstCard.tall)
    check(`All cards as cards: every card says its whole question (${wideFaces.cards.length} read, ${wideFaces.scrolling} scroll)`, wideFaces.cards.length >= 8 && !wideFaces.cut.length && !wideFaces.broken.length && !wideFaces.clipped.length && wideFaces.scrolling <= 1, JSON.stringify({ cut: wideFaces.cut, broken: wideFaces.broken, clipped: wideFaces.clipped, scrolling: wideFaces.scrolling }))
    check('All cards as cards: the deck’s name is said in full on every card', wideFaces.cards.every((one) => one.whereCut === false) && wideFaces.cards.filter((one) => one.where).length >= 6,
      JSON.stringify({ cut: wideFaces.cards.filter((one) => one.whereCut).map((one) => one.where), named: wideFaces.cards.filter((one) => one.where).length }))
    check('All cards as cards: no card wears a shape drawn only to fill it', wideFaces.cards.every((one) => !one.filler), JSON.stringify({ filler: wideFaces.cards.filter((one) => one.filler).length }))
    check('All cards as cards: the rows stand as far apart as the columns, every row alike', across !== null && down.length >= 1 && down.every((gap) => Math.abs(gap - across) <= 1), JSON.stringify({ across, down, tops, notes: wideFaces.cards.filter((one) => one.note).length }))
    // Each is printed (the owner, 23 Dec: "border raidus 0", "use text color as also border and image color"): cut square
    // from its deck's colour, straight and never over the next, everything on it in one ink read at 4.5:1, and a picture
    // that steps aside twice and then goes before its words would ever scroll (18 Dec: "why do you keep fucking up the text").
    const printed = await h.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d')
      const px = (of) => { c.clearRect(0, 0, 1, 1); c.fillStyle = of; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data] }
      const lum = (of) => { const [r, g, b] = px(of).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
      const reads = (one, two) => Math.round(((Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05)) * 10) / 10
      const cards = [...document.querySelectorAll('[data-card-grid] [data-pick]')].slice(0, 12)
      const boxes = cards.map((one) => one.getBoundingClientRect())
      return {
        over: boxes.filter((a, at) => boxes.some((b, n) => n > at && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length,
        stocks: new Set(cards.map((one) => getComputedStyle(one.querySelector('[data-card-face="front"]')).backgroundColor)).size,
        cards: cards.map((one) => {
          const face = one.querySelector('[data-card-face="front"]'), words = face.querySelector('[data-poster-question]'), panel = face.querySelector('.mf-side-panel'), print = face.querySelector('[data-engraved]')
          const card = getComputedStyle(face), ink = px(getComputedStyle(words).color).join()
          return {
            words: reads(lum(card.backgroundColor), lum(getComputedStyle(words).color)), corner: parseFloat(card.borderTopLeftRadius), straight: getComputedStyle(one).rotate === 'none',
            oneInk: px(getComputedStyle(panel).borderTopColor).join() === ink && (!print || px(getComputedStyle(print).backgroundColor).join() === ink),
            whole: words.offsetHeight <= words.closest('[data-fit-room]').clientHeight + 1 || face.dataset.lay === 'words'
          }
        })
      }
    })
    check('All cards as cards: each is cut square from its deck’s colour, straight, in one ink at 4.5:1 or more, its picture giving way before its words would scroll', printed.cards.length > 0 && !printed.over && printed.stocks >= 3 && printed.cards.every((one) => one.words >= 4.5 && !one.corner && one.straight && one.oneInk && one.whole), JSON.stringify(printed))
    await shot('review-cards-grid')
    // Turned over, a card is the same card: the same size, in the same place, its whole answer to read under the word “Answer”.
    const turnedCard = h.locator('[data-card-grid] [data-pick]').first()
    await turnedCard.click(); await wait(1100)
    const backFace = (await readFaces()).cards.find((one) => one.side === 'back')
    const backCut = await h.evaluate(() => {
      const face = document.querySelector('[data-card-grid] [data-card-face="back"]')
      const words = face?.querySelector('[data-poster-answer]')
      const room = words?.closest('[data-fit-room]')
      return { side: face?.querySelector('[data-poster-side]')?.textContent ?? '', whole: !!words && !!room && (words.offsetHeight <= room.clientHeight + 1 || room.hasAttribute('data-fit-over')), answer: (words?.textContent ?? '').slice(0, 60) }
    })
    check('All cards as cards: a card turned over is the same size in the same place, and says its whole answer under “Answer”',
      !!backFace && Math.abs(backFace.wide - firstCard.wide) <= 1 && Math.abs(backFace.tall - firstCard.tall) <= 1 && Math.abs(backFace.left - firstCard.left) <= 4 && backCut.side === 'Answer' && backCut.whole && backCut.answer.length > 0, JSON.stringify({ backFace, firstCard: { left: firstCard.left, top: firstCard.top, wide: firstCard.wide, tall: firstCard.tall }, backCut }))
    await shot('review-cards-turned')
    await turnedCard.click(); await wait(900)
    // A card made from a book says the book on its back, whole, however long its citation: the back is only drawn once
    // a card is turned, so cards are turned over until one says it (the first twelve at most).
    let cited = null
    for (let at = 0; at < Math.min(12, await h.locator('[data-card-grid] [data-pick]').count()) && !cited; at++) {
      const one = h.locator('[data-card-grid] [data-pick]').nth(at)
      await one.click(); await wait(800)
      cited = await h.evaluate(() => {
        const from = document.querySelector('[data-card-grid] [data-card-face="back"] [data-poster-from]')
        const face = from?.closest('[data-card-face]')
        if (!from || !face) return null
        const floor = face.getBoundingClientRect()
        return { said: from.textContent, cut: from.scrollWidth > from.clientWidth + 1 || from.getBoundingClientRect().bottom > floor.bottom + 1 }
      })
      if (cited) await shot('review-cards-cited')
      await one.click(); await wait(600)
    }
    // “Choose picture…” overrules the app's choice for one card, kept, and one Undo gives the app's choice back.
    const plain = h.locator('[data-card-grid] [data-pick]', { has: h.locator('[data-card-face="front"] [data-engraved]') }).first()
    const [printBefore, plainId] = [await plain.locator('[data-card-face="front"] [data-engraved]').getAttribute('style'), await plain.getAttribute('data-pick')]
    await plain.click({ button: 'right' }); await wait(500)
    await h.locator('[role="menuitem"]', { hasText: 'Choose picture…' }).click()
    await waitFor(() => h.evaluate(() => !!document.querySelector('[data-choose-picture] [data-pick-picture="auto"][aria-pressed="true"]')))
    await wait(700); await shot('review-choose-picture')
    const choices = await h.evaluate(() => [...document.querySelectorAll('[data-pick-picture]')].map((one) => one.getAttribute('data-pick-picture')))
    // On the keys: from the app's own choice, → is the next picture and ↵ takes it.
    await h.keyboard.press('ArrowRight'); await h.keyboard.press('Enter')
    const worn = h.locator(`[data-pick="${plainId}"] [data-card-face="front"] [data-engraved]`)
    const changed = await waitFor(async () => (await worn.getAttribute('style')) !== printBefore)
    await wait(500); await h.keyboard.press('Meta+z')
    check('“Choose picture…” on a card: the next picture is taken on the keys, and ⌘Z gives the app’s choice back', choices[0] === 'auto' && choices.at(-1) === 'pattern' && changed && await waitFor(async () => (await worn.getAttribute('style')) === printBefore), JSON.stringify({ choices: choices.length, changed }))
    check('All cards as cards: a card made from a book says the book whole on its back', !!cited && !cited.cut && cited.said.length > 8, JSON.stringify(cited))
    // What a card made from a picture hides stays hidden here too (the owner, 23 Dec), and never as the bare picture
    // loaded behind it; and an answer too long for a card is read whole over the page.
    const bare = await h.evaluate(() => window.api.haligtree('cards:picture:sources').then((all) => all[0]?.src))
    await v('cards:picture', { src: bare, covers: [{ kind: 'box', group: 1, x: 0.3, y: 0.3, w: 0.2, h: 0.2, text: 'the zz mast' }, { kind: 'box', group: 2, x: 0.6, y: 0.5, w: 0.2, h: 0.2, text: 'the zz sail' }], hide: 'all', question: 'Which zz part is hidden?' })
    await v('cards:list', [{ term: 'Which zz answer is long?', meaning: `It starts here. ${'The river keeps its own time, and the boats on it keep the river’s. '.repeat(24)}It ends here.` }])
    const search = h.locator('[data-list-search] input[placeholder^="Search"]:visible').first()
    const only = async (words, n) => { await search.fill(words); return waitFor(() => h.evaluate((n) => document.querySelectorAll('[data-card-grid] [data-pick]').length === n, n)) }
    const twoFound = await only('Which zz part', 2)
    const hiding = () => h.evaluate(() => {
      const face = document.querySelector('[data-card-grid] [data-pick]')
      const pictures = [...face.querySelectorAll('img')].filter((one) => one.checkVisibility()).map((one) => ({ src: one.currentSrc || one.src, drawn: one.complete && one.naturalWidth > 0 }))
      return { drawn: pictures.length > 0 && pictures.every((one) => one.drawn), covered: pictures.every((one) => one.src.startsWith('haligtree://covered/')), shown: pictures.some((one) => /[?&]shown=1/.test(one.src)), on: face.querySelectorAll('[data-cover]:not([data-cover-off])').length }
    })
    await waitFor(async () => (await hiding()).drawn)
    const hid = await hiding()
    await shot('review-cards-covered')
    await h.locator('[data-card-grid] [data-pick]').first().click(); await wait(1100)
    await shot('review-cards-covered-turned')
    const lifted = await h.evaluate(() => /[?&]shown=1/.test([...document.querySelectorAll('[data-card-grid] [data-card-face="back"] img')].map((one) => one.src).join(' ')) && !document.querySelector('[data-card-grid] img[src*="assets"]'))
    check('All cards as cards: a card made from a picture hides its parts here too, and turned, shows only the one it asks', twoFound && hid.drawn && hid.covered && !hid.shown && lifted, JSON.stringify({ twoFound, hid, lifted }))
    await only('Which zz answer', 1)
    await h.locator('[data-card-grid] [data-pick]').first().click(); await wait(1100)
    await h.locator('[data-read-all]').click()
    const whole = await waitFor(() => h.evaluate(() => /It ends here\./.test(document.querySelector('[data-whole-card][open]')?.textContent ?? '')))
    await wait(400); await shot('review-whole-answer')
    await h.keyboard.press('Escape')
    check('All cards as cards: “Read it all” opens a long answer to its last word, and Esc goes back to the cards', whole && await waitFor(() => h.evaluate(() => !document.querySelector('[data-whole-card]') && !!document.querySelector('[data-card-grid]'))), String(whole))
    // The keys out of the search first: an “f” there is a letter.
    await search.fill(''); await search.press('Escape'); await wait(600)
    await viewAs('List')
    await size(1300, 860); await wait(500)
    // Opening the Sort menu is one sound, not two a moment apart (the owner, 16 Dec: "why is there a double sound when
    // opening this?"): the panel speaks, whoever opened it does not.
    await v('settings:set', { sounds: true }); await wait(400)
    await h.evaluate(() => void (window.haligtreeHeard.length = 0))
    await h.keyboard.press('f'); await wait(900)
    const opens = await h.evaluate(() => window.haligtreeHeard.filter((one) => one === 'cue:open').length)
    await h.keyboard.press('Escape'); await wait(400)
    await v('settings:set', { sounds: false })
    check('The Sort menu opens with one sound', opens === 1, opens)
    // An Anki user types a list to make many cards at once and checks them before adding: each small card under the box
    // says all of its front and back, however long. They were cut to two lines each, so a long one could not be checked.
    const many = h.locator('[data-paste-open]').first()
    if (await many.count()) {
      await many.click(); await wait(600)
      await h.locator('[data-paste-text]').first().click()
      await h.keyboard.type('hola | hello\nWhat does Vasari say the painted vault of Masaccio does to the wall of Santa Maria Novella, and why did it matter to the painters who came after him? | It appears to be pierced: a flat wall painted to look like a room you could walk into. That is the trick the whole century learnt, and every chapel painted after it had to answer it.', { delay: 0 }); await wait(700)
      const tiles = await h.evaluate(() => [...document.querySelectorAll('[data-paste-preview] [data-paste-card]')].map((tile) => {
        const parts = [...tile.querySelectorAll('span')]
        return { said: parts.map((one) => one.textContent.length), cut: parts.some((one) => getComputedStyle(one).webkitLineClamp !== 'none' || one.scrollHeight > one.clientHeight + 1 || one.scrollWidth > one.clientWidth + 1) || tile.scrollHeight > tile.clientHeight + 1 }
      }))
      check('“Add many at once”: each card it will make says all of its front and back, the long one too', tiles.length === 2 && tiles.every((one) => !one.cut) && tiles[1].said[0] > 100 && tiles[1].said[1] > 150, JSON.stringify(tiles))
      await shot('review-paste-preview')
      await h.keyboard.press('Escape'); await wait(500)
    } else check('“Add many at once” is on Review’s bar at this width', false)
    // How remembering goes is on the Stats page, every chart of it: Review has no "Stats" tab of its own (cut list #71).
    check('Review has no "Stats" tab', (await h.locator('[data-chips="review"] button', { hasText: 'Stats' }).count()) === 0)
    await go('stats'); await wait(1500)
    // How cards stand now is folded under “Remembering”.
    await h.locator('[data-group="Remembering"]').getByRole('button', { name: /Your cards as they stand now/ }).click(); await wait(900)
    await shot('review-stats')
    // Every chart card's head at a wide and a narrow window: each chip whole and clear of the switch, and pointing at a bar
    // moves nothing (the owner, 20 Dec: "29 of 30 days" cut to "29 of 30 da" under "7 days / 30 days").
    const heads = () => h.evaluate(() => [...document.querySelectorAll('[data-mono-head]')].filter((one) => one.checkVisibility()).flatMap((head) => {
      const box = head.getBoundingClientRect(), side = head.querySelector('[data-mono-switch]')?.getBoundingClientRect()
      return [...head.querySelectorAll('[data-mono-chip]')].filter((chip) => {
        const at = chip.getBoundingClientRect()
        const over = side && at.right > side.left + 0.5 && at.left < side.right && at.bottom > side.top + 0.5 && at.top < side.bottom - 0.5
        return over || at.right > box.right + 0.5 || chip.scrollWidth > chip.clientWidth + 1 || (at.top + at.height / 2 > 0 && document.elementFromPoint(at.right - 3, at.top + at.height / 2)?.closest('[data-mono-switch]'))
      }).map((chip) => chip.textContent)
    }))
    // Over 30 days, where the longest chip is.
    await h.locator('[data-mono-card="minutes"] [data-mono-switch]').getByRole('button', { name: '30 days' }).click(); await wait(400)
    const cutAt = {}
    // A year of reviews as squares, the pointer left on its last one: laid out again with fewer weeks as the window
    // narrows, it stopped the whole window (23 Dec; the run fails on any window that did).
    await h.locator('[data-mono-card="reviews"] [data-mono-switch]').getByRole('button', { name: 'Year' }).click(); await wait(500)
    await h.locator('[data-study-year] [data-activity-heatmap] [data-today]').hover()
    for (const wide of [1190, 820, 620]) {
      await c.size(wide, 760); await wait(700)
      await h.locator('[data-mono-card="minutes"]').scrollIntoViewIfNeeded().catch(() => {}); await wait(300)
      cutAt[wide] = await heads()
      await shot(`review-stats-${wide}`)
    }
    const card = h.locator('[data-mono-card="minutes"]')
    const tall = () => card.evaluate((one) => Math.round(one.getBoundingClientRect().height))
    // Pointed at, the readout fades: the old words and the new are both part way for a moment (the owner, 23 Dec: "when i
    // hover a portion of a pie chart, new values and label just pops in"). Held at 120 ms into the fade as it begins, so a
    // busy Mac that draws few frames reads the same.
    await h.mouse.move(5, 5); await wait(500)
    await card.evaluate((one) => {
      window.__faded = []
      const end = performance.now() + 3000
      const look = () => {
        const both = ['was', 'now'].map((part) => one.querySelector(`[data-mono-head] .mf-fades-${part}`))
        const moves = both.flatMap((el) => el?.getAnimations() ?? [])
        if (moves.length < 2) return void (performance.now() < end && requestAnimationFrame(look))
        for (const move of moves) { move.pause(); move.currentTime = 120 }
        window.__faded = both.map((el) => [el.textContent, Number(getComputedStyle(el).opacity)])
        for (const move of moves) move.play()
      }
      look()
    })
    const rest = await tall(); await card.locator('[data-mono-stage]').hover(); await wait(500); const pointed = await tall()
    const faded = await h.evaluate(() => window.__faded)
    check('Stats: pointed at, a chart’s old value and its new one fade over each other, neither pops', faded.length === 2 && faded[0][0] !== faded[1][0] && faded.every(([, seen]) => seen > 0 && seen < 1), JSON.stringify(faded))
    await h.mouse.move(5, 5); await c.size(1300, 860); await wait(700)
    check('Stats: every chart card says its chips whole beside its switch, in a narrow window too, and pointing at a bar moves nothing', Object.values(cutAt).every((one) => !one.length) && rest === pointed, JSON.stringify({ cutAt, rest, pointed }))
    // One count of what is due: Stats' "N cards are due today" is the number the sidebar's "Review" shows (gate 13 Dec:
    // Stats said 15 while the sidebar said 23, the day's new cards left out of one of them).
    // Said once, on its card (“Cards coming due”, its “N today”): the sentence over the cards no longer says it again.
    const dueSaid = await h.evaluate(() => Number((/([\d,]+) today/.exec(document.querySelector('[data-mono-card="due"]')?.textContent ?? '')?.[1] ?? 'NaN').replace(/,/g, '')))
    const dueCounted = await h.evaluate(() => window.api.haligtree('review:counts'))
    check('Stats says the same number due today as the sidebar', dueSaid === dueCounted, `Stats ${dueSaid}, sidebar ${dueCounted}`)
    // The sentence under “Remembering” says no number a card below says (the owner, 13 Dec: “text vomit”): not what is
    // due, not what is known, not how long a card takes.
    const { said, honest } = await h.evaluate(() => ({ said: document.querySelector('[data-study-said]')?.textContent ?? '', honest: !!document.querySelector('[data-study-honest]') }))
    check('Stats: the sentence over the cards repeats none of them (due, known, seconds a card)', !!said && !/due today|known|seconds?\b/.test(said) && !honest, said)

    // ── Study now ──
    // On a first visit, the page's tip at the foot: it takes its room from the card (24 Dec, the round ↓ lay over “Show the answer”).
    await v('onboarding:set', { hintsSeen: [] }); await h.reload(); await wait(1500)
    await go('review'); await wait(1200)
    await h.locator('[data-study-now]').click()
    check('"Study now": a card', await waitFor(async () => !!(await asked())))
    check('while you study, the switch still says where you are: “Decks”', await h.evaluate(() => document.querySelector('[data-chips="review"] [data-chip="decks"]')?.getAttribute('aria-selected') === 'true'))
    await wait(900)
    await shot('review-front')
    const top = await topSaid()
    console.log(`  over the card: "${top}"`)
    const fresh = (await v('review:buckets').catch(() => null))?.new
    const learn = await h.evaluate(() => document.querySelector('[data-learn-new]')?.textContent.trim() ?? '')
    if (learn) check(`"Learn …" never says there are eight when more are waiting (${fresh ?? '?'} not studied yet): "${learn}"`, /^Learn (the next 8 cards|\d not studied yet)$/.test(learn) && !(fresh > 8 && /^Learn 8 /.test(learn)), learn)
    // The line over the card stays one line at this width: "Learn …" and "Extra rounds" side by side, the card where it was.
    const line = await h.evaluate(() => { const one = document.querySelector('[data-learn-new]')?.getBoundingClientRect(); const two = document.querySelector('[data-review-top] [data-practise]')?.getBoundingClientRect(); return one && two ? { learn: Math.round(one.top), practise: Math.round(two.top) } : null })
    if (learn) check('the line over the card stays one line: "Learn …" and "Extra rounds" side by side', !!line && Math.abs(line.learn - line.practise) <= 2, JSON.stringify(line))
    // Nothing over its one button, the tip still up; then the tip is put away.
    const over = await h.evaluate(() => { const one = document.querySelector('[data-show-answer]'), box = one.getBoundingClientRect(); return [0.1, 0.3, 0.5, 0.7, 0.9].map((at) => document.elementFromPoint(box.left + box.width * at, box.top + box.height / 2)).filter((el) => el && !one.contains(el)).map((el) => el.closest('button, [role]')?.getAttribute('aria-label') ?? el.tagName) })
    const tip = h.locator('[data-hint-line="review"]')
    check('nothing lies over “Show the answer”, with the page’s tip at the foot', (await tip.count()) === 1 && over.length === 0, over.join(' | ') || `${await tip.count()} tip`)
    await tip.getByText('Got it').click({ timeout: 3000 }).catch(() => {}); await wait(500)
    // The deck's name is right under the question it is of, as drawn, never down on the big number (24 Dec); nothing of the question is cut.
    const named = await h.evaluate(() => { const side = document.querySelector('[data-card-face="front"]'), of = side.querySelector('.mf-side-head > .mf-of'), room = side.querySelector('[data-fit-room]'); return of && { under: Math.round(of.getBoundingClientRect().top - side.querySelector('h2').getBoundingClientRect().bottom), tails: room.scrollHeight - room.clientHeight } })
    if (named) check('a card’s deck is named right under its question', named.under >= 0 && named.under <= 24 && (named.tails <= 1 || !!(await h.locator('[data-fit-over]').count())), JSON.stringify(named))
    const first = await asked()
    miss = await noHand('[data-review-sheet]')
    check('the card: the hand over everything a click does something to', miss.length === 0, miss.join(' | '))
    await h.evaluate(() => document.activeElement?.blur())
    await h.keyboard.press('Space')
    await frames('frames-turn', 10)
    check('Space turns it: the grades', await waitFor(shown))
    await wait(700)
    await shot('review-back')
    // The page scrolled down through the long answer and back: the grades held at the foot, the words passing under them.
    if (process.env.FRAMES && SHOTS) {
      for (const [n, by] of [[0, 160], [1, 160], [2, 400], [3, -720]]) {
        await h.mouse.move(700, 500)
        await h.mouse.wheel(0, by)
        await frames(`frames-scroll-${n}`, 4)
      }
    }
    // A long answer (this book's first card runs to several paragraphs): the grades are in sight without a scroll.
    const grades = await h.evaluate(() => { const box = document.querySelector('[data-grades]')?.getBoundingClientRect(); const page = document.querySelector('[data-review-sheet]')?.getBoundingClientRect(); return box && { top: Math.round(box.top), bottom: Math.round(box.bottom), height: innerHeight, long: Math.round(page?.height ?? 0) } })
    check(`the grades are in sight under a long answer, as Anki's answer bar is (grades ${grades?.top} to ${grades?.bottom}, window ${grades?.height}, the card's sheet ${grades?.long}px tall)`, grades && grades.bottom <= grades.height && grades.top >= 0, JSON.stringify(grades))
    miss = await noHand('[data-review-sheet]')
    check('the answer side: the hand over everything a click does something to', miss.length === 0, miss.join(' | '))
    console.log(`  grades: ${JSON.stringify(await h.$$eval('[data-grades] button', (all) => all.map((one) => one.textContent.replace(/\s+/g, ' ').trim())))}`)
    // Pressed with the pointer, from where it sits at the foot.
    const press = h.locator('[data-grades] button').last()
    // How often main itself looks for where a card came from, over the next card shown and this one turned again (checked below).
    await c.electron.evaluate(() => {
      const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
      const looked = (globalThis.__looked = { times: 0, prepare: DatabaseSync.prototype.prepare })
      DatabaseSync.prototype.prepare = function (sql) {
        if (/id in \(select capture_id from nuggets where id = \?/.test(String(sql))) looked.times++
        return looked.prepare.call(this, sql)
      }
    })
    await press.click()
    check('a grade pressed where it sits: the next card', await waitFor(async () => (await asked()) !== first))
    await wait(400)
    await h.keyboard.press('Meta+z')
    check('⌘Z: the card graded is back, on its question', await waitFor(async () => (await asked()) === first && !(await shown())))
    await wait(400)
    await h.evaluate(() => document.activeElement?.blur())
    await h.keyboard.press('Space')
    await waitFor(shown)
    // The line under the answer says where the card came from: every note's words are looked through for it, by the
    // reading thread. Main did it, every window waiting 40 to 110 ms at each card (23 Dec). Counted, so a busy Mac reads the same.
    const looks = await c.electron.evaluate(() => { const { prepare, times } = globalThis.__looked; process.getBuiltinModule('node:sqlite').DatabaseSync.prototype.prepare = prepare; return times })
    check('a card shown and turned: main never looks through the notes for where it came from (the reading thread does)', looks === 0, `${looks} times`)
    await h.keyboard.press('3')
    check('3: the next card', await waitFor(async () => (await asked()) !== first))
    // Space and ↵ on the answer side grade Good, as Anki has them; ⌘Z takes each back.
    for (const key of ['Space', 'Enter']) {
      await wait(300)
      await h.evaluate(() => document.activeElement?.blur())
      const q = await asked()
      await h.keyboard.press('Space')
      await waitFor(shown)
      await wait(200)
      await h.keyboard.press(key)
      const moved = await waitFor(async () => (await asked()) !== q, 4000)
      const undo = await h.evaluate(() => document.querySelector('[data-undo-grade]')?.textContent.trim() ?? '')
      check(`${key === 'Space' ? 'Space' : '↵'} on the answer grades Good, as in Anki: the next card comes, its Undo naming Good ("${undo}")`, moved && /Got it|Good/.test(undo), undo || 'no grade')
      if (moved) { await h.keyboard.press('Meta+z'); await waitFor(async () => (await asked()) === q) }
    }
    // E rewrites the question in place; Esc leaves it as it was, as Esc does in every field.
    await wait(400)
    const before = await asked()
    await h.evaluate(() => document.activeElement?.blur())
    // Where the keys go as E is pressed: each focus and loss of it, and whether the key was taken (for the line below).
    await h.evaluate(() => {
      window.__keys = []
      document.addEventListener('focusin', (event) => window.__keys.push(`in ${event.target.tagName}`), true)
      document.addEventListener('focusout', (event) => window.__keys.push(`out ${event.target.tagName}${event.relatedTarget ? ` to ${event.relatedTarget.tagName}` : ''}`), true)
      addEventListener('keydown', (event) => window.__keys.push(`key ${event.key} taken ${event.defaultPrevented}`), { once: true })
    })
    // One trace of where the keys are as E is pressed: which window the Mac has in front, whether this page has the
    // keys, and the key as the window's first listener (capture) hears it.
    const trace = { windows: await c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((one) => `${one.webContents.getURL().split('?')[1]?.slice(0, 24) ?? one.webContents.getURL().slice(-24)}${one.isFocused() ? ' (focused)' : ''}${one.isVisible() ? '' : ' (hidden)'}`)), page: await h.evaluate(() => ({ hasFocus: document.hasFocus(), active: document.activeElement?.tagName })) }
    await h.evaluate(() => addEventListener('keydown', (event) => window.__keys.push(`capture ${event.key}`), { capture: true, once: true }))
    await h.keyboard.press('e')
    const editing = await waitFor(() => h.evaluate(() => document.activeElement?.tagName === 'H2' && getSelection()?.toString().length > 0), 4000)
    console.log(`  E trace: ${JSON.stringify({ ...trace, heard: await h.evaluate(() => window.__keys) })}`)
    check('E: the question takes the keys, its words picked', editing, await h.evaluate(() => JSON.stringify({ active: `${document.activeElement?.tagName}${document.activeElement?.getAttribute('data-typed-lines') !== null ? '[typed-lines]' : ''}`, picked: getSelection()?.toString().slice(0, 40), h2: document.querySelector('[data-review-sheet] h2')?.getAttribute('contenteditable'), seen: window.__keys })))
    // Into the question by a press as well ("click it to edit", the card's own words say), all of it picked: the same field.
    if (!editing) {
      await h.evaluate(() => document.activeElement?.blur())
      await h.locator('[data-review-sheet] h2').click()
      await h.keyboard.press('Meta+a')
    }
    check('the question has the keys before anything is typed (else the letters would be Review\'s keys)', await h.evaluate(() => document.activeElement?.tagName === 'H2'))
    await h.keyboard.type('Something else entirely')
    await wait(200)
    await h.keyboard.press('Escape')
    await wait(500)
    const after = await h.evaluate(() => ({ text: document.querySelector('[data-review-sheet] h2')?.textContent.trim() ?? '', focused: document.activeElement?.tagName ?? '' }))
    check('Esc: the question reads as it was, nothing typed kept, the keys back with Review', after.text === before && after.focused !== 'H2', JSON.stringify({ before, ...after }))
    const kept = await h.evaluate((before) => window.api.haligtree('cards:all').then((all) => all.some((one) => one.prompt === 'Something else entirely') ? 'saved' : all.some((one) => one.prompt === before) ? 'as it was' : 'not found'), before)
    check('Esc: the card itself still asks what it asked', kept === 'as it was', kept)
    await shot('review-graded')
  } else {
    // ── A card written as a line in a note, on a fresh book ──
    await v('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false })
    await h.reload(); await wait(2000)
    const note = await h.evaluate(() => window.api.captures.create({ body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rivers of the world' }] }] } }))
    await h.evaluate((id) => window.api.captures.save(id, { body: { type: 'doc', content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Rivers of the world' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Which river runs through Cairo? :: The Nile' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Which river runs through Vienna? :: The Danube' }] }
    ] } }), note)
    check('the note\'s two lines are cards', await waitFor(async () => (await v('items', 'card')).filter((one) => one.lineOf === `capture:${note}`).length === 2))
    // One of the two has words behind its answer, the other nothing.
    const rises = 'It rises in the Black Forest'
    const vienna = (await v('items', 'card')).find((one) => one.lineOf === `capture:${note}` && /Vienna/.test(JSON.stringify(one))).id
    await v('item:save', vienna, { context: rises })
    /** The card in front turned over: what its answer side says is behind the answer, and any field left empty there. */
    const behindIt = async () => {
      const told = () => h.evaluate(() => ({ said: document.querySelector('[data-card-context]')?.innerText ?? '', empty: [...document.querySelectorAll('[data-review-sheet] input, [data-review-sheet] textarea')].filter((one) => one.checkVisibility() && !one.value).map((one) => one.placeholder || one.getAttribute('aria-label') || one.tagName) }))
      const now = await told()
      if (!/Vienna/.test(await asked())) {
        check('a card with nothing behind its answer asks “Why is it so?” on one line', !now.said && now.empty.join() === 'Because…', JSON.stringify(now))
        // Written and left with no ↵, as a person goes on to the grades: it is kept (23 Dec, lost before).
        await h.locator('[data-why] input').click({ force: !!process.env.QA_HIDE })
        await h.keyboard.type('It was the city’s port')
        await h.evaluate(() => document.activeElement?.blur())
        return check('a line written there and left is kept, and shows behind the answer', await waitFor(async () => (await told()).said.includes('the city’s port')) && (await v('items', 'card')).some((one) => one.lineOf === `capture:${note}` && /city’s port/.test(JSON.stringify(one))), JSON.stringify(await told()))
      }
      check('a card with words behind its answer shows them', now.said.includes(rises) && !now.empty.length, JSON.stringify(now))
      await h.locator('[data-why-saved]').click({ force: !!process.env.QA_HIDE })
      await h.keyboard.type(' and ends in the Black Sea')
      await h.keyboard.press('Enter')
      const kept = await waitFor(async () => (await v('item', vienna)).context === `${rises} and ends in the Black Sea`)
      check('clicked, those words are changed where they stand', kept && (await told()).said.includes('Black Sea'), JSON.stringify(await told()))
    }
    await go('review', ':today')
    check('Review asks a card written in the note', await waitFor(async () => /Which river/.test(await asked())))
    // QA_HIDE=1: the main window hidden for the rest of the walk, as a locked screen leaves it (no frame drawn).
    if (process.env.QA_HIDE) await c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.hide())
    await wait(600)
    const way = await h.evaluate(() => { const one = document.querySelector('[data-line-from] [data-line-open]'); const key = one?.querySelector('kbd'); return one && { tag: one.tagName, cursor: getComputedStyle(one).cursor, key: key?.textContent.trim() ?? '', words: one.textContent.trim() } })
    check('"Open it at the line" is a way there, its key said (R), with the hand', way?.tag === 'BUTTON' && way.cursor === 'pointer' && way.key === 'R', JSON.stringify(way))
    await shot('review-line-card')
    if (way) {
      await h.locator('[data-line-open]').click({ force: !!process.env.QA_HIDE })
      check('pressed, it opens the note the line is in', await waitFor(() => h.evaluate(() => [...document.querySelectorAll('.ProseMirror')].some((one) => /Which river runs through Cairo/.test(one.textContent)))))
      await wait(800)
      // Back to the review, as a person comes back: Back (⌘[), then the review alone on the page, nothing of the note's page drawn with it.
      const alone = () => h.evaluate(() => {
        const note = [...document.querySelectorAll('.ProseMirror')].filter((one) => /Which river runs through Cairo\? :: The Nile/.test(one.textContent) && one.checkVisibility({ visibilityProperty: true }) && one.getBoundingClientRect().width > 0)
        const places = [...document.querySelectorAll('[data-page-held]')].map((one) => `${getComputedStyle(one).display}/${one.children.length}`)
        return { review: !!document.querySelector('[data-review-sheet] h2')?.checkVisibility({ visibilityProperty: true }), noteShown: note.length, places }
      })
      await h.keyboard.press('Meta+[')
      const back = await waitFor(async () => { const now = await alone(); return now.review && !now.noteShown }, 6000)
      await shot('review-back-from-note')
      check('Back from the note: the review alone on the page, the note\'s page gone (never drawn over it)', back, JSON.stringify(await alone()))
      if (!back) await go('review', ':today')
      await waitFor(async () => /Which river/.test(await asked()))
    }
    // Missed: "Reread where it came from", a way to the note there and then, by press or by R.
    await h.evaluate(() => document.activeElement?.blur())
    await h.keyboard.press('Space')
    await waitFor(shown)
    await behindIt()
    await h.keyboard.press('1')
    await frames('frames-missed', 14, { x: 260, y: 140, width: 1040, height: 260 })
    const reread = await waitFor(() => h.evaluate(() => /Missed that one/.test(document.querySelector('[data-review-page], main, body')?.textContent ?? '')))
    const line = await h.evaluate(() => { const one = document.querySelector('[data-missed-reread]'); const p = [...document.querySelectorAll('p')].find((each) => /Missed that one/.test(each.textContent)); return { said: p?.textContent.replace(/\s+/g, ' ').trim() ?? '', tag: one?.tagName ?? '', key: one?.querySelector('kbd')?.textContent.trim() ?? '', cursor: one ? getComputedStyle(one).cursor : '' } })
    check('missed, the line offers the note again, never a sentence ending on a colon', reread && !/:\s*$/.test(line.said), JSON.stringify(line))
    check('"Reread where it came from" is a way there, with the hand', line.tag === 'BUTTON' && line.cursor === 'pointer', JSON.stringify(line))
    // R opens the line of a card written in a note first: over such a card, R is promised on that line only, never on two.
    const rs = await h.evaluate(() => [...document.querySelectorAll('[data-missed-reread] kbd, [data-line-open] kbd')].filter((one) => one.textContent.trim() === 'R').length)
    check(`one R promised at a time (${rs} lines say R)`, rs <= 1, String(rs))
    await shot('review-missed')
    if (line.tag === 'BUTTON') {
      await h.locator('[data-missed-reread]').click({ force: !!process.env.QA_HIDE })
      check('pressed, the note it came from opens beside the review', await waitFor(() => h.evaluate(() => /Which river runs through/.test(document.querySelector('[data-review-source], [data-source-panel]')?.textContent ?? document.body.textContent) && !document.querySelector('[data-grades]') && !!document.querySelector('[data-missed-reread]') === false)))
      await shot('review-missed-source')
      // Where the Esc goes: the element with the keys, and every listener that stops or claims it, with its place in
      // the page and the code it runs (read back out of the built file, below).
      await h.evaluate(() => {
        window.__esc = []
        const name = (node) => node === window ? 'window' : node === document ? 'document' : node instanceof Element ? `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ''}${[...node.attributes].filter((a) => a.name.startsWith('data-')).slice(0, 3).map((a) => `[${a.name}]`).join('')} in ${node.closest('[data-page]')?.getAttribute('data-page') ?? 'no page'}` : String(node)
        window.__escName = name
        for (const what of ['stopPropagation', 'stopImmediatePropagation', 'preventDefault']) {
          const was = Event.prototype[what]
          Event.prototype[what] = function (...args) {
            if (this.type === 'keydown' && this.key === 'Escape') window.__esc.push({ what, at: name(this.currentTarget), phase: this.eventPhase, stack: (new Error().stack ?? '').split('\n').slice(2, 5).map((one) => one.trim()) })
            return was.apply(this, args)
          }
        }
        addEventListener('keydown', (event) => event.key === 'Escape' && window.__esc.push({ what: 'reached window (bubble)', taken: event.defaultPrevented }), { once: true })
        window.__escActive = `${name(document.activeElement)}; page ${document.visibilityState}; source up: ${!!document.querySelector('button') && [...document.querySelectorAll('button')].some((one) => /Back to the review/.test(one.textContent))}`
      })
      await h.keyboard.press('Escape')
      const esc = await h.evaluate(() => ({ active: window.__escActive, path: window.__esc }))
      // Each stack frame read back out of the built code: the 220 letters around where it ran.
      const { readFileSync } = await import('node:fs')
      const around = (frame) => { const at = /(file:\/\/[^\s)]+?):(\d+):(\d+)/.exec(frame); if (!at) return ''; try { const line = readFileSync(new URL(at[1]), 'utf8').split('\n')[Number(at[2]) - 1] ?? ''; const col = Number(at[3]); return line.slice(Math.max(0, col - 120), col + 100) } catch { return '' } }
      console.log(`  Esc trace: active ${esc.active}`)
      for (const one of esc.path) console.log(`  Esc trace: ${one.what} at ${one.at ?? ''} phase ${one.phase ?? ''}${one.taken !== undefined ? ` taken ${one.taken}` : ''}${one.stack ? `\n      ${one.stack.join('\n      ')}\n      code: ${around(one.stack[0])}` : ''}`)
      check('Esc: back on the card', await waitFor(async () => /Which river/.test(await asked())))
      await h.evaluate(() => document.activeElement?.blur())
      await h.keyboard.press('Space')
      await waitFor(shown)
      await behindIt()
    }
  }
  // A sentence with a gap that keeps its sentence whole behind it: turned, the sentence stands once, its word filled in, and
  // nothing on the card is cut (23 Dec: it was set as large as its missing word alone, and ran off the card).
  {
    await v('cards:list', [
      { term: 'The zz wall runs from Bowness to _____, on the Tyne.', meaning: 'The zz wall runs from Bowness to Wallsend, on the Tyne. #zz-wall' },
      { term: 'Who had the zz wall built, and why?', meaning: `Hadrian, in the year 122: to part Romans from those he called barbarians, and to say with a line of stone where his empire was content to end, which no emperor before him had cared to say aloud. #zz-wall` }
    ])
    await go('home'); await go('review', ':decks')
    await h.locator('[data-deck-row-study="zz-wall"]').click()
    await waitFor(async () => /zz wall/.test(await asked()))
    // A narrow window: the card stands up, and still asks its question whole, over its picture.
    await size(640, 900); await wait(700)
    const standing = await h.evaluate(() => {
      const card = document.querySelector('[data-review-sheet] [data-card-face="front"]')
      const [ask, room, picture, all] = [card.querySelector('h2'), card.querySelector('[data-fit-room]'), card.querySelector('.mf-side-panel'), card].map((one) => one.getBoundingClientRect())
      return { asks: Math.round(ask.height), whole: ask.bottom <= room.bottom + 1 && ask.top >= room.top - 1, over: Math.round(picture.top - room.bottom), wide: Math.round(all.width), tall: Math.round(all.height), foot: Math.round(innerHeight - all.bottom), clear: Math.round(document.querySelector('[data-chips="review"]').getBoundingClientRect().top - document.querySelector('[data-show-answer]').getBoundingClientRect().bottom) }
    })
    await shot('review-standing')
    check('In a narrow window the card asks its question whole, over its picture, and leaves “Show the answer” clear of the switch under it', standing.asks > 20 && standing.whole && standing.over >= 0 && standing.clear >= 0, JSON.stringify(standing))
    await size(1300, 860); await wait(500)
    const read = {}
    for (let n = 0; n < 2; n++) {
      const q = await waitFor(async () => /zz wall/.test(await asked())) && await asked()
      if (!q) break
      await h.evaluate(() => document.activeElement?.blur())
      await h.keyboard.press('Space'); await waitFor(shown); await wait(900)
      await shot(`review-fits-${n}`)
      read[/Who/.test(q) ? 'told' : 'gap'] = await h.evaluate(() => {
        const back = document.querySelector('[data-review-sheet] .mf-side[data-paper]')
        const said = back.querySelector('.mf-answer')
        return { words: back.querySelector('.mf-side-head').textContent.replace(/\s+/g, ' ').trim(), size: said?.dataset.long, cut: !!said && said.scrollHeight > said.clientHeight + 4, foot: Math.round(back.querySelector('.mf-side-foot').getBoundingClientRect().top - (said ?? back.querySelector('.mf-ask')).getBoundingClientRect().bottom) }
      })
      await h.keyboard.press('3'); await waitFor(async () => (await asked()) !== q)
    }
    check('A gap whose card keeps the whole sentence: turned, it stands once with its word in place, clear of the number under it', read.gap?.words.split('zz wall').length === 2 && /Bowness to\s*Wallsend/.test(read.gap.words) && read.gap.foot >= 0, JSON.stringify(read.gap))
    check('An answer of a few lines is the largest its card has room for, and none of it is cut', !!read.told && !read.told.cut && read.told.foot >= 0 && /say aloud/.test(read.told.words), JSON.stringify(read.told))
  }
  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
} catch (error) {
  check(`ran to the end (${error.message.split('\n')[0]})`, false)
} finally {
  await c.close()
  done()
}
