// The welcome walked on keys only, as a power user does it: ↵ through its eight pages (Main, Write, Back, Book, Look,
// Grants, Notes, Ready), ← and ⌘[ back, ⌘] on, Tab kept inside the welcome, Esc asking before it leaves. The book's
// name is required: on the Book page ↵ does nothing until a name is typed, and then ↵ in its field goes on.
// Every page's title on one line and nothing below the footer's top, at the welcome's smallest window.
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
// The welcome's smallest window (main: welcomePlace never goes under 1100 by 748).
const c = await sandbox({ width: 1100, height: 748, seeded: false })
const { h, errors, close } = c
const PAGES = ['main', 'write', 'back', 'book', 'look', 'grants', 'notes', 'ready']
const wait = (ms) => h.waitForTimeout(ms)
/** The page on screen, by its marks ("Page 4 of 8") and the frame's own mark. */
const where = () => h.evaluate(() => ({
  n: Number(/Page (\d) of 8/.exec(document.querySelector('.mf-welcome [data-marks]')?.getAttribute('aria-label') ?? '')?.[1] ?? 0),
  id: document.querySelector('.mf-welcome')?.getAttribute('data-page-id') ?? ''
}))
// Every wait is capped.
const waitFor = async (test, ms = 6000) => { for (let t = 0; t < ms; t += 150) { const got = await test().catch(() => null); if (got) return got; await wait(150) } return null }
const at = (id) => waitFor(async () => (await where()).id === id)
const shot = (name) => SHOTS && h.screenshot({ type: 'jpeg', quality: 82, scale: 'css', path: join(SHOTS, `steps-${name}.jpg`) })
const press = async (key) => { await h.keyboard.press(key); await wait(520) }
const home = () => h.locator('.mf-welcome').focus()
/**
 * The page's measures: its title inside the window, on one line (the last page's on two, as the mock-up sets it), and
 * nothing drawn of the page under the footer's top. What a box clips is not drawn: page 1's Feed scrolls a long list
 * inside its tile, and its unseen end once read as 312px under the footer.
 */
const measure = () => h.evaluate(() => {
  // The page now shown, not the one still turning away: both are in the window while a page turns.
  const id = document.querySelector('.mf-welcome')?.getAttribute('data-page-id')
  const page = document.querySelector(`.mf-welcome [data-welcome-page="${id}"]`)
  const title = page?.closest('section')?.querySelector('[data-welcome-header] h1')
  const box = title?.getBoundingClientRect()
  const size = title ? parseFloat(getComputedStyle(title).fontSize) : 0
  const lines = id === 'ready' ? 2 : 1
  const foot = document.querySelector('.mf-welcome footer')?.getBoundingClientRect()
  const shown = (one) => {
    let bottom = one.getBoundingClientRect().bottom
    for (let up = one.parentElement; up && page?.contains(up); up = up.parentElement) {
      if (getComputedStyle(up).overflowY !== 'visible') bottom = Math.min(bottom, up.getBoundingClientRect().bottom)
    }
    return bottom
  }
  const low = [...(page?.querySelectorAll('*') ?? [])].reduce((most, one) => {
    const r = one.getBoundingClientRect()
    return r.width && r.height && getComputedStyle(one).visibility !== 'hidden' ? Math.max(most, shown(one)) : most
  }, 0)
  return { title: !title || (box.height < size * 1.25 * lines + size * 0.35 && box.right <= innerWidth - 16), below: foot ? Math.round(low - foot.top) : 99 }
})

try {
  await h.waitForSelector('[data-intro]', { timeout: 10000 })
  // ↵ in the arrival skips it, onto page 1 at once.
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-welcome-page="main"]', { timeout: 8000 })
  await wait(2200)
  check('↵ in the arrival lands on page 1', (await where()).n === 1, JSON.stringify(await where()))
  check('page 1’s button says “Get started”, with no Back beside it', await h.evaluate(() => document.querySelector('.mf-welcome [data-next]')?.textContent?.trim() === 'Get started' && !document.querySelector('.mf-welcome [data-back]')))
  const main = await measure()
  check('page 1: nothing runs under the footer', main.below <= 0, JSON.stringify(main))
  await shot('1-main')
  // The study card tile once “Good” is pressed (about 6 s in): its green is drawn over the button's paper, so its pale
  // words read; and the deck's two sheets lie under the card, never across the question (the owner, 26 Dec: "wtf").
  await wait(4500)
  const card = await h.evaluate(() => {
    const good = document.querySelector('.mf-welcome .wm-grade.a-good')
    const face = document.querySelector('.mf-welcome .wm-card')
    if (!good || !face) return null
    const fill = getComputedStyle(good, '::before')
    return { fill: fill.content !== 'none' && Number(fill.opacity) > 0.9, ownLayer: getComputedStyle(face).isolation === 'isolate' }
  })
  check('page 1: “Good” stands pressed in green, its words readable', !!card?.fill, JSON.stringify(card))
  check('page 1: the deck’s sheets lie under the study card, not across its face', card && !card.ownLayer, JSON.stringify(card))
  if (SHOTS) await h.locator('.mf-welcome .wm-deck').locator('xpath=../..').screenshot({ path: join(SHOTS, 'steps-1-card.jpg'), type: 'jpeg', quality: 90 })

  // Tab stays inside the welcome: thirty presses never reach the app under it.
  let outside = 0
  for (let i = 0; i < 30; i++) {
    await h.keyboard.press('Tab')
    if (await h.evaluate(() => !document.activeElement?.closest('.mf-welcome'))) outside++
  }
  check('Tab never leaves the welcome', outside === 0, `${outside} of 30 presses outside`)
  await home()

  // ↵ through pages 1 to 3, then the Book page holds until it has a name.
  for (const id of ['write', 'back', 'book']) {
    await press('Enter')
    check(`↵ goes on to ${id}`, await at(id), JSON.stringify(await where()))
    await wait(900)
    await shot(`${PAGES.indexOf(id) + 1}-${id}`)
    const m = await measure()
    check(`${id}: its title is on one line and nothing runs under the footer`, m.title && m.below <= 0, JSON.stringify(m))
  }
  const field = h.locator('[data-welcome-book-name]')
  // The drawn name comes filled in, so “Continue” goes on at once (the owner, 26 Dec: "auto fill the suggested name").
  const offered = await h.evaluate(() => ({ name: document.querySelector('[data-welcome-book-name]')?.value ?? '', held: document.querySelector('.mf-welcome [data-next]')?.getAttribute('aria-disabled') === 'true' }))
  check('the Book page opens with a drawn name filled in, and “Continue” free', offered.name.trim().length > 2 && !offered.held, JSON.stringify(offered))
  // Writing your own name changes the words on the cover, never its drawing (the owner, 26 Dec).
  const art = () => h.evaluate(() => { const c = document.querySelector('.mf-welcome [data-book-cover]'); return `${c?.querySelector('[data-reader-shape]')?.getAttribute('data-reader-shape')}|${c?.querySelector('[data-reader-title]')?.getAttribute('data-reader-title')}` })
  const before = await art(), drew = []
  await field.fill('')
  for (const letter of 'reading the doing') { await field.press(letter === ' ' ? 'Space' : letter); drew.push(await art()) }
  check('typing a name letter by letter keeps the cover’s drawing', drew.every((one) => one === before), JSON.stringify([before, ...new Set(drew)]))
  await field.fill('')
  await wait(300)
  check('with no name, “Continue” and “Skip the welcome” are dimmed', await h.evaluate(() => ['[data-next]', '[data-skip]'].every((one) => document.querySelector(`.mf-welcome ${one}`)?.getAttribute('aria-disabled') === 'true')))
  await field.press('Enter')
  await wait(520)
  await home()
  await press('Enter')
  await press('ArrowRight')
  // Every name offered is whole beside its two buttons, however long (25 Dec: “Lantern Hall of Quie”).
  const cut = []
  for (let i = 0; i < 12; i++) {
    const one = await field.evaluate(async (input) => {
      const look = getComputedStyle(input), pen = document.createElement('canvas').getContext('2d')
      await document.fonts.ready
      pen.font = `${look.fontSize} ${look.fontFamily}`
      const shown = input.value || input.placeholder
      return { name: shown, over: Math.round(pen.measureText(shown).width - (input.clientWidth - parseFloat(look.paddingLeft) - parseFloat(look.paddingRight))) }
    })
    if (one.over > 0) cut.push(one)
    await h.locator('[data-name-draw]').click(); await h.waitForTimeout(60)
  }
  check('twelve names offered, each whole beside its buttons', !cut.length, JSON.stringify(cut))
  check('with no name, ↵ and → stay on the Book page', (await where()).id === 'book', JSON.stringify(await where()))
  // Esc with no name says no: there is nothing to leave to yet.
  await press('Escape')
  check('with no name, Esc does not offer to leave', !(await h.$('[data-leave-ask]')))
  // A name with feet, typed whole, and ↵ in its field goes on.
  await field.fill('Gypsy’s quiet pages')
  await wait(300)
  check('named, “Continue” is ready', await h.evaluate(() => document.querySelector('.mf-welcome [data-next]')?.getAttribute('aria-disabled') !== 'true'))
  await field.press('Enter')
  check('↵ in the name goes on to Look', await at('look'), JSON.stringify(await where()))
  // Settled, as the other pages are, before it is pictured and measured.
  await wait(900)
  await shot('5-look')
  const look = await measure()
  check('look: its title is on one line and nothing runs under the footer', look.title && look.below <= 0, JSON.stringify(look))

  // ⌘[ back and ⌘] on, as anywhere in Haligtree.
  await home()
  await press('Meta+BracketLeft')
  check('⌘[ goes back to the Book page, the name kept', (await at('book')) && (await field.inputValue()) === 'Gypsy’s quiet pages', await field.inputValue().catch(() => ''))
  await home()
  await press('Meta+BracketRight')
  check('⌘] goes on to Look', await at('look'))
  for (const id of ['grants', 'notes', 'ready']) {
    await home()
    await press('ArrowRight')
    check(`→ goes on to ${id}`, await at(id), JSON.stringify(await where()))
    await wait(900)
    await shot(`${PAGES.indexOf(id) + 1}-${id}`)
    const m = await measure()
    check(`${id}: its title is on ${id === 'ready' ? 'two lines' : 'one line'} and nothing runs under the footer`, m.title && m.below <= 0, JSON.stringify(m))
    // Skipped through, page 8 still has its four lines: what was left for later says where it waits (the owner, 26 Dec: "why so empty?").
    if (id === 'ready') {
      const lines = await h.evaluate(() => [...document.querySelectorAll('.mf-welcome [data-welcome-page="ready"] [data-ready]')].map((one) => `${one.getAttribute('data-ready')}${one.hasAttribute('data-later') ? ' (later)' : ''}`))
      check('page 8 shows its four lines, the ones left for later quiet', lines.length === 4 && lines.filter((one) => one.endsWith('(later)')).length >= 2, JSON.stringify(lines))
    }
  }
  check('the last page’s button says “Open my book”, and the skip is gone', await h.evaluate(() => document.querySelector('.mf-welcome [data-next]')?.textContent?.trim() === 'Open my book' && !document.querySelector('.mf-welcome [data-skip]')))
  await home()
  await press('ArrowRight')
  check('→ on the last page does not end the welcome', (await where()).id === 'ready')
  await press('ArrowLeft')
  check('← goes back to Notes', await at('notes'))

  // Esc asks; Esc again stays; Esc then ↵ leaves, and the welcome is kept as seen.
  await home()
  await press('Escape')
  check('Esc asks before leaving', !!(await h.$('[data-leave-ask]')))
  // The question stands where “Continue” does: its brown edge showed over the question's top (25 Dec).
  await h.waitForTimeout(400)
  check('“Continue” is out of sight while the question stands over it', (await h.$eval('[data-next]', (one) => getComputedStyle(one).opacity)) === '0')
  await press('Escape')
  check('Esc again stays on the page', !(await h.$('[data-leave-ask]')) && (await where()).id === 'notes')
  await press('Escape')
  await press('Enter')
  check('Esc, then ↵, leaves the welcome', await waitFor(async () => !(await h.$('.mf-welcome')), 6000))
  const state = await c.v('onboarding:state').catch(() => null)
  check('leaving is kept: the welcome is marked seen', !!state?.welcomed, JSON.stringify(state?.welcomed ?? null))
  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '))
} finally {
  await close()
}
done()
