// The welcome's steps, book-first: ↵ walks Why → You → Catch → Write → Remember → Out of the box →
// Name it → Make it yours → Permissions → Your notes → Ready. ⇧↵ and ← come back; a foot mark jumps.
// Out of the box: first tile is Reading (not dated plans); Permissions (permissions.tsx, Settings' own rows): calendar + alerts granted in place, a count.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-a/main/index.js HALIGTREE_QA_AWAY=1 node qa/welcome-steps.mjs [shots folder]
import { mkdirSync } from 'fs'
import { join } from 'path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

delete process.env.QA_ARGS
process.env.HALIGTREE_QA_CALENDAR = '[]'
const SHOTS = process.argv[2] ?? process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 800, seeded: false })
const { h, errors, close } = c
const STEPS = ['Why', 'You', 'Catch', 'Write', 'Remember', 'Out of the box', 'Name it', 'Make it yours', 'Permissions', 'Your notes', 'Ready']
const TOUR = String(STEPS.indexOf('Out of the box') + 1)
const PERMS = String(STEPS.indexOf('Permissions') + 1)
const chapter = () => h.evaluate(() => (document.querySelector('.mf-welcome footer .sr-only')?.textContent ?? '').replace(/^Chapter \d+ of \d+: /, ''))
const up = () => h.evaluate(() => !!document.querySelector('.mf-welcome'))
const shot = (name) => SHOTS && h.screenshot({ type: 'jpeg', quality: 82, scale: 'css', path: join(SHOTS, `steps-${name}.jpg`) })
try {
  await h.waitForSelector('[data-intro]', { timeout: 10000 })
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-thesis="line"]', { timeout: 8000 })
  // A letter settles Why without going on (↵ would Continue once settled; Esc asks to leave).
  await h.keyboard.press('x')
  await h.waitForSelector('[data-thesis="gap-2"]', { timeout: 8000 })
  await h.waitForTimeout(400)
  const thesisGaps = await h.evaluate(() => [...document.querySelectorAll('[data-thesis^="gap-"]')].map((el) => el.textContent ?? ''))
  check('thesis three lead with writing and reading, not plans', thesisGaps[0]?.includes('Your writing') && /reading/i.test(thesisGaps[1] ?? '') && !/plan/i.test(thesisGaps[1] ?? ''), thesisGaps.join(' | '))
  check('still on Why after settling the thesis', (await chapter()) === 'Why', await chapter())
  const seen = ['Why']
  // On Catch, quick capture as the welcome asks: the box up, the example typed, ⌘↵, then back to the welcome.
  const BOX_ED = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
  let caughtTerm = null
  const catchTerm = async () => {
    await c.boxUp()
    await c.page.waitForSelector(BOX_ED, { state: 'visible', timeout: 8000 })
    await c.page.click(BOX_ED)
    await c.page.keyboard.type('petrichor', { delay: 20 })
    // As a newcomer does: the word, ↵, its meaning. ↵ after a term goes to its meaning, never sends it (App.tsx `lone`).
    await c.page.keyboard.press('Enter')
    await c.page.keyboard.type('The smell of rain on dry earth.', { delay: 10 })
    await c.page.waitForTimeout(400)
    await c.page.keyboard.press('Meta+Enter')
    await h.waitForTimeout(1200)
    await c.boxAway()
    await c.mainUp()
    return h.evaluate(async () => {
      const one = (await window.api.captures.list()).find((row) => /petrichor/i.test(row.label ?? ''))
      const got = one && (await window.api.captures.get(one.id))
      if (!got) return null
      const fields = typeof got.fields === 'string' ? JSON.parse(got.fields || '{}') : (got.fields ?? {})
      const body = typeof got.body === 'string' ? got.body : JSON.stringify(got.body ?? '')
      const words = (() => { try { const doc = JSON.parse(body); return typeof doc === 'string' ? doc : JSON.stringify(doc).match(/"text":"([^"]*)"/g)?.map((t) => t.slice(8, -1)).join('|') ?? '' } catch { return body } })()
      return { kind: got.kind, words: words.trim(), meaning: fields.definition ?? null }
    })
  }
  for (let i = 0; i < 50 && seen[seen.length - 1] !== 'Ready'; i++) {
    const was = await chapter()
    const skip = await h.$('footer button:has-text("Skip trying it")')
    if (skip) await skip.click()
    else await h.keyboard.press('Enter')
    await h.waitForTimeout(700)
    const now = await chapter()
    if (now !== was) seen.push(now)
    if (now === 'Catch' && !caughtTerm) caughtTerm = await catchTerm()
  }
  // The welcome's example term, caught as a first-timer types it: the word, then its meaning on the line under it. Kept
  // as the term, its meaning in "Meaning or answer" (Properties), never as more of its words (19 Dec: a kind's facts are
  // its properties; the words are the person's own).
  check('Catch: "petrichor" with its meaning on the line under it is kept as a term whose words are just "petrichor", its meaning in Properties',
    caughtTerm?.kind === 'word' && caughtTerm.words === 'petrichor' && caughtTerm.meaning === 'The smell of rain on dry earth.', JSON.stringify(caughtTerm))
  check('↵ reaches every step in order, Why to Ready (book-first)', seen.join(' > ') === STEPS.join(' > '), seen.join(' > '))
  await h.keyboard.press('Shift+Enter'); await h.waitForTimeout(700)
  check('⇧↵ goes back a step (Ready to Your notes)', (await chapter()) === 'Your notes', await chapter())
  await h.keyboard.press('ArrowLeft'); await h.waitForTimeout(700)
  check('← goes back a step (Your notes to Permissions)', (await chapter()) === 'Permissions', await chapter())
  await h.click(`[data-mark-to="${TOUR}"]`); await h.waitForTimeout(900)
  check('a mark in the row goes to Out of the box', (await chapter()) === 'Out of the box', await chapter())
  check('the step you are on is the long gold mark', await h.evaluate((n) => document.querySelector(`[data-mark-to="${n}"]`)?.getAttribute('aria-current') === 'step', TOUR))
  await h.waitForSelector('[data-tile][data-playing]', { timeout: 6000 }).catch(() => null)
  const playing = await h.evaluate(() => document.querySelector('[data-tile][data-playing]')?.getAttribute('data-tile') ?? null)
  check('on Out of the box a tile plays by itself', !!playing, String(playing))
  check('first tile is Reading (book-first), not Dated plans', playing === 'pdfcard' || (await h.evaluate(() => document.querySelector('[data-tile]')?.getAttribute('data-tile'))) === 'pdfcard', String(playing))
  check('the tile playing has its line filling', (await h.locator('[data-tile][data-playing] [data-tile-progress]').count()) === 1)
  const before = await h.evaluate(() => document.querySelector('[data-tile][data-playing]')?.textContent ?? '')
  await h.waitForTimeout(1600)
  const after = await h.evaluate(() => document.querySelector('[data-tile][data-playing]')?.textContent ?? '')
  check('its demo moves while it plays (its words change)', before !== after, `${before.slice(0, 40)} | ${after.slice(0, 40)}`)
  await shot('tour')
  // A tile waiting its turn holds its last picture: Review's is the whole card with both its answers (22 Dec: the tiles
  // shared out a low window's height and “Forgot” and “Got it” were cut in half at the picture's foot).
  const reviewTile = await h.evaluate(() => {
    const stage = document.querySelector('[data-tile="review"] > span')?.getBoundingClientRect()
    const drawn = document.querySelector('[data-tile="review"] > span > span > *')?.getBoundingClientRect()
    return stage && drawn ? { over: Math.round(stage.top - drawn.top), under: Math.round(drawn.bottom - stage.bottom), words: document.querySelector('[data-tile="review"]').innerText.replace(/\s+/g, ' ').slice(0, 120) } : null
  })
  check('the Review tile shows its card and both its answers whole', !!reviewTile && reviewTile.over <= 0 && reviewTile.under <= 0 && /Forgot.*Got it/.test(reviewTile.words), JSON.stringify(reviewTile))
  const rowsWhole = await h.evaluate(() => { const grid = document.querySelector('[data-tiles]'); return grid ? grid.scrollHeight - grid.clientHeight : null })
  check('all six tiles stand in sight at once', rowsWhole !== null && rowsWhole <= 1, `${rowsWhole}px out of sight`)
  await h.click('[data-tile="review"]'); await h.waitForTimeout(400)
  check('a click on another tile plays it', await h.evaluate(() => document.querySelector('[data-tile="review"]')?.hasAttribute('data-playing')))
  check('six tiles, each a demo the Powers page draws', (await h.locator('[data-tile]').count()) === 6)
  const tileOrder = await h.evaluate(() => [...document.querySelectorAll('[data-tile]')].map((el) => el.getAttribute('data-tile')))
  check('Dated plans is the last tile', tileOrder[tileOrder.length - 1] === 'taskwords', tileOrder.join(' > '))
  await h.click(`[data-mark-to="${PERMS}"]`); await h.waitForTimeout(900)
  await h.waitForSelector('[data-grant="calendar"]:not([data-state="reading"])', { timeout: 6000 }).catch(() => null)
  check('the calendar row asks first', (await h.getAttribute('[data-grant="calendar"]', 'data-state')) === 'unasked', await h.getAttribute('[data-grant="calendar"]', 'data-state'))
  await h.click('[data-grant="calendar"] [data-grant-ask]')
  await h.waitForSelector('[data-grant="calendar"][data-state="granted"]', { timeout: 6000 }).catch(() => null)
  check('Grant… on the calendar: its row says "Granted"', /Granted/.test(await h.locator('[data-grant="calendar"]').innerText()))
  check('and the setting that reads it is on, as Settings\' own switch would leave it', await h.evaluate(async () => (await window.api.haligtree('settings')).macCalendar === true))
  await h.click('[data-grant="alerts"] [data-grant-ask]')
  await h.waitForSelector('[data-grant="alerts"][data-state="granted"]', { timeout: 6000 }).catch(() => null)
  check('Grant… on notifications: alerts are on, and its row says so', (await h.evaluate(async () => (await window.api.haligtree('settings')).notify)) === 'alerts' && /Granted/.test(await h.locator('[data-grant="alerts"]').innerText()))
  check('the step says how many are granted ("N of M granted")', /^\d+\/\d+$/.test((await h.locator('[data-grants] [data-permit-count]').first().getAttribute('data-permit-count', { timeout: 4000 }).catch(() => '')) ?? ''), 'its words roll as the count changes, so the count is read from data-permit-count')
  // The Apple pass (27 Nov): the title reads first, the line under it at reading size; the words and the list share a top
  // edge; every row Settings lists is here; the foot is Back, marks and the skip at left, Continue alone at right.
  const look = await h.evaluate(() => {
    const sec = document.querySelector('.mf-welcome main section')
    const top = (sel) => Math.round(sec?.querySelector(sel)?.getBoundingClientRect().top ?? -999)
    const size = (sel) => parseFloat(getComputedStyle(sec.querySelector(sel)).fontSize)
    const next = document.querySelector('.mf-welcome footer [data-next]')
    const words = document.createRange()
    if (next) words.selectNodeContents(next)
    const mid = (box) => box.left + box.width / 2
    return { off: next ? Math.round((mid(words.getBoundingClientRect()) - mid(next.getBoundingClientRect())) * 10) / 10 : null, tag: top('[data-step-tag]'), list: top('[data-grants]'), title: size('h1'), line: size('[data-words-line]'), rows: sec.querySelectorAll('[data-grant]').length, kbd: next?.querySelectorAll('kbd').length ?? -1, arrow: document.querySelectorAll('.mf-welcome [data-next-arrow]').length }
  })
  check('the title is the largest words on the step, at least twice its one line', look.title >= 2 * look.line, JSON.stringify(look))
  check('the words and the list start on one top edge', Math.abs(look.tag - look.list) <= 2, `${look.tag} vs ${look.list}`)
  check('every permission Settings lists is a row here, not two of them', look.rows >= 7, String(look.rows))
  check('Continue stands alone: no keycap inside it, no arrow beside it, its word in the middle of the button', look.kbd === 0 && look.arrow === 0 && look.off !== null && Math.abs(look.off) <= 1, JSON.stringify(look))
  await shot('permissions')
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  check('Esc with nothing playing asks "Leave the welcome?"', await h.locator('[data-leave-ask]').isVisible().catch(() => false))
  // Asked in the footer, never laid on the page's last row (13 Dec gate: over "Documents folder").
  const askOn = await h.evaluate(() => {
    const ask = document.querySelector('[data-leave-ask]')?.getBoundingClientRect()
    const foot = document.querySelector('[data-leave-ask]')?.closest('footer')?.getBoundingClientRect()
    return ask && foot ? { ask: [Math.round(ask.top), Math.round(ask.bottom)], foot: [Math.round(foot.top), Math.round(foot.bottom)] } : null
  })
  check('the question stands in the footer, off the page above it', !!askOn && askOn.ask[0] >= askOn.foot[0] - 2, JSON.stringify(askOn))
  await shot('leave-ask')
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  check('Esc again stays: the question goes, the welcome stays on Permissions', !(await h.locator('[data-leave-ask]').count()) && (await up()) && (await chapter()) === 'Permissions')
  await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  await h.keyboard.press('Enter'); await h.waitForTimeout(3600)
  check('↵ on the question leaves the welcome', !(await up()))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await close()
}
done()
