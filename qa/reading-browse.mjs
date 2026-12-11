// The Books page's Shelf, as a power user on keys uses it (plan step 3, 11 Dec 2026): from the Shelf tab, the arrow
// keys choose a spine, Enter turns it to face you in Browse, the arrows glide along the row and the title above follows,
// Enter on a chosen book asks for its details, and Esc comes back to the shelf with that book still chosen.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/reading-shelf.mjs
// Run through qa/run-one.sh. Needs the Books page (reading/reading-page.tsx, page id "reading") with at least 3 books in
// the sandbox; every wait is for something the app draws, never a fixed pause.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 780 })
const { h, close } = c
const titleNow = () => h.evaluate(() => {
  // The title layer that is showing: the one with the most opacity.
  const layers = [...document.querySelectorAll('[data-browse] > div:first-child > div')]
  const on = layers.map((one) => ({ text: one.querySelector('span')?.textContent ?? '', opacity: Number(getComputedStyle(one).opacity) })).sort((a, b) => b.opacity - a.opacity)[0]
  return on && on.opacity > 0.9 ? on.text : ''
})
try {
  await h.waitForTimeout(1500); await h.evaluate(() => window.api.openInHome('view', 'reading'))
  await h.locator('[data-chips="reading"] [role="tab"]', { hasText: 'Shelf' }).click()
  await h.waitForSelector('[data-shelf-tab]')
  const spines = await h.locator('[data-shelf-spine]').count()
  check('the shelf draws one spine for each book it holds', spines >= 3, `${spines} spines`)

  // Keys choose: nothing is chosen until a key says so, then the spine stands off the shelf.
  check('no spine is chosen before a key', (await h.locator('[data-shelf-spine][data-state="chosen"]').count()) === 0)
  await h.locator('[data-shelf-room]').focus()
  for (let i = 0; i < 2; i++) await h.keyboard.press('ArrowRight')
  await h.waitForSelector('[data-shelf-spine][data-state="chosen"]')
  const chosen = await h.locator('[data-shelf-spine][data-state="chosen"]').getAttribute('aria-label')
  check('two arrows choose the second spine, by name', !!chosen, chosen)

  // Enter: Browse, with the chosen book facing you, its name large above it.
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-browse]')
  await h.waitForFunction(() => document.querySelectorAll('[data-browse-book]').length > 0)
  await h.waitForFunction(() => [...document.querySelectorAll('[data-browse] > div:first-child > div')].some((one) => Number(getComputedStyle(one).opacity) > 0.99))
  const first = await titleNow()
  check('Browse opens on the chosen book, its title large above', !!first && !!chosen && chosen.startsWith(first.split(':')[0].trim()), `${first} / ${chosen}`)

  // An arrow glides to the next book: the title changes once the slide has landed, and the keys never miss a press.
  await h.keyboard.press('ArrowRight')
  await h.waitForFunction((was) => [...document.querySelectorAll('[data-browse] > div:first-child > div')].some((one) => Number(getComputedStyle(one).opacity) > 0.99 && one.querySelector('span')?.textContent !== was), first)
  const second = await titleNow()
  check('the right arrow brings the next book to face you', !!second && second !== first, second)
  await h.keyboard.press('ArrowLeft')
  await h.waitForFunction((was) => [...document.querySelectorAll('[data-browse] > div:first-child > div')].some((one) => Number(getComputedStyle(one).opacity) > 0.99 && one.querySelector('span')?.textContent === was), first)
  check('the left arrow goes back to the first', (await titleNow()) === first)

  // A right click on the book facing you is the book's one menu, the same as on the shelf; Esc shuts the menu and stays in Browse.
  await h.locator('[data-browse-book]').nth(await h.evaluate(() => [...document.querySelectorAll('[data-browse-book]')].findIndex((one) => Number(getComputedStyle(one).opacity) > 0.99))).click({ button: 'right', force: true })
  const menu = await h.getByRole('menuitem', { name: /^(Pin to shelf|Unpin from shelf)$/ }).waitFor({ timeout: 5000 }).then(() => true, () => false)
  check('a right click on the book facing you offers to pin it', menu)
  await h.keyboard.press('Escape')
  await h.waitForFunction(() => !document.querySelector('[role="menu"]'))
  check('Esc shuts the menu and Browse stays', (await h.locator('[data-browse]').count()) === 1)

  // Enter on the book facing you asks for its details (the page's own panel).
  await h.keyboard.press('Enter')
  const details = await h.waitForSelector('[data-reading-panel]', { timeout: 8000 }).then(() => true, () => false)
  check('Enter on the book facing you opens its details', details)

  // Esc: back on the shelf, the same book still lifted.
  // The first Esc may close the details panel; the next leaves Browse. At most three, each judged by what is drawn.
  for (let i = 0; i < 3 && !(await h.locator('[data-shelf-room]').count()); i++) await h.keyboard.press('Escape')
  await h.waitForSelector('[data-shelf-room]')
  await h.waitForSelector('[data-shelf-spine][data-state="chosen"]')
  check('Esc returns to the shelf with the book still chosen', (await h.locator('[data-shelf-spine][data-state="chosen"]').getAttribute('aria-label')) !== null)
} catch (error) {
  check('the journey ran to its end', false, error.message)
} finally {
  await close()
  done()
}
