// A first-timer on Writing, and the list's toolbar that never moves under them (the owner, 3 Dec: "what the heck is
// happening with the options and why is that row so cluttered"). They poke the search's magnifier and back out, open a
// page, widen the list over the page, sort it from the ⋯, go to Questions and come back. In every state the toolbar
// has one shape: the page's tabs on the left; on the right the count, the magnifier, “New page” and one ⋯ holding
// Sort, View as, Read through and Display. Nothing moves into or out of the ⋯, and the right-hand group stands at
// the same x in every state where the list has the page's width (beside a note the line is short: no count, “New page” its icon).
//   qa/run-one.sh out-gate list-toolbar-steady [QA_SHOTS=/abs/dir]
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const shots = process.env.QA_SHOTS
const c = await sandbox({ width: 1440, height: 900 })
const { h, go, both, errors } = c
const wait = (ms = 600) => h.waitForTimeout(ms)

/** The toolbar on show: each control's left edge, from the window and from the ⋯. */
const bar = () => h.evaluate(() => {
  const tool = [...document.querySelectorAll('[data-list-toolbar]')].find((one) => one.checkVisibility())
  if (!tool) return null
  // Read whole, rounded only once a distance is taken: rounded first, a pane starting at a half pixel read 1px of drift.
  const exact = (el) => (el && el.checkVisibility() ? el.getBoundingClientRect().left : null)
  const at = (el) => (exact(el) === null ? null : Math.round(exact(el)))
  const parts = {
    count: tool.querySelector('[data-list-count]'),
    search: tool.querySelector('label[data-list-search]'),
    main: tool.querySelector('[data-new-writing]'),
    more: tool.querySelector('[data-list-more] [data-fit-more]')
  }
  const x = Object.fromEntries(Object.entries(parts).map(([name, el]) => [name, at(el)]))
  // Beside a note the list is its own narrower pane: there the group is measured from its ⋯, which keeps the pane's right edge.
  const fromEdge = Object.fromEntries(Object.entries(parts).map(([name, el]) => [name, exact(el) === null || exact(parts.more) === null ? null : Math.round(exact(parts.more) - exact(el))]))
  const toggle = [...tool.querySelectorAll('[data-pane-toggle]')].map((one) => one.getAttribute('aria-label'))
  // The ⋯ whole inside the list's own pane, never cut off by its edge.
  const pane = (tool.closest('header') ?? tool.parentElement)?.getBoundingClientRect()
  const more = parts.more?.getBoundingClientRect()
  const moreInside = !!pane && !!more && more.width > 0 && more.right <= pane.right + 0.5
  return { x, fromEdge, toggle, moreInside, edges: [pane?.right, more?.right, more?.width], note: !!document.querySelector('.note-pane[data-open], [data-reading-pane]') }
})
/** The ⋯ menu's rows, as read: the same rows in every state. */
const rows = async () => {
  await h.locator('[data-list-toolbar] [data-fit-more]').first().click(); await wait(400)
  const said = await h.evaluate(() => [...document.querySelectorAll('[data-fit-menu] [role="menuitem"]')].map((one) => one.innerText.replace(/\s+/g, ' ').trim()))
  await h.keyboard.press('Escape'); await wait(300)
  return said
}
const names = (list) => list.map((one) => one.replace(/ (Newest|Oldest|A to Z|Recently changed|Longest unchanged|Custom order|List|Grid|Small|Compact|Columns).*$/, ''))
const same = (a, b, keys = ['count', 'search', 'main', 'more']) => keys.every((key) => a?.[key] !== null && a?.[key] === b?.[key])

try {
  await go('articles'); await wait(1500)
  // 1. The list on its own: nothing to spread, so no spread button; the four on the right.
  const alone = await bar()
  check('list alone: count, magnifier, “New page” and ⋯ on the right', alone && Object.values(alone.x).every((one) => one !== null), JSON.stringify(alone))
  check('list alone: no spread button (nothing to spread)', alone && !alone.toggle.length, JSON.stringify(alone?.toggle))
  const menuAlone = await rows()
  check('the ⋯ holds Sort, View as, Read through and Display', ['Sort', 'View as', 'Read through', 'Display…'].every((one) => names(menuAlone).some((row) => row.startsWith(one))), JSON.stringify(menuAlone))
  if (shots) await both(`${shots}/1-alone`)

  // 2. The wrong thing first: the magnifier, then Escape. The field opens in place, and nothing else moves.
  await h.locator('[data-list-toolbar] label[data-list-search]').first().click(); await wait(400)
  const searching = await bar()
  const typing = await h.evaluate(() => document.activeElement?.matches('[data-list-toolbar] input') ?? false)
  check('the magnifier opens the search field, ready to type', typing)
  check('opening the search moves nothing to its right', same(alone.x, searching?.x, ['main', 'more']), `${JSON.stringify(alone.x)} → ${JSON.stringify(searching?.x)}`)
  await h.keyboard.press('Escape'); await wait(400)
  check('Escape folds it back to the magnifier', same(alone.x, (await bar())?.x))

  // 3. A page opened beside the list: the spread button comes, the line is drawn short, and the ⋯ stays at its edge.
  const page = await h.evaluate(() => {
    const row = [...document.querySelectorAll('[data-list-space] [data-row][data-id]')].filter((one) => one.checkVisibility()).pop()
    row?.click()
    return row?.getAttribute('data-id') ?? null
  })
  await wait(1500)
  const beside = await bar()
  check('a page opens beside the list', !!page && beside?.note, JSON.stringify({ page, beside }))
  check('beside a note: “Show the list wide” is offered', beside?.toggle.includes('Show the list wide'), JSON.stringify(beside?.toggle))
  // Beside a note the line is short: the count steps out and “New page” is its icon, so the note keeps its room.
  check('beside a note: the count steps out, “New page” is its icon, and the ⋯ stays whole inside the list', beside?.x.count === null && beside?.x.main !== null && beside?.x.search !== null && beside?.moreInside, `${JSON.stringify(alone.fromEdge)} → ${JSON.stringify(beside?.fromEdge)} ${JSON.stringify(beside?.edges)} ${JSON.stringify(beside?.x)}`)
  check('beside a note: the ⋯ holds the same rows', JSON.stringify(names(await rows())) === JSON.stringify(names(menuAlone)))
  if (shots) await both(`${shots}/2-beside`)

  // 4. The list shown wide: the note set aside, no panel nobody asked for, the same view, and the toolbar where it was.
  await h.locator('[data-pane-toggle="wide"]').first().click(); await wait(1200)
  const wide = await bar()
  check('shown wide: the note is set aside', wide && !wide.note)
  check('shown wide: “Show the note” brings it back', wide?.toggle.includes('Show the note'), JSON.stringify(wide?.toggle))
  check('shown wide: the right-hand group at the same x as the list alone', same(alone.x, wide?.x), `${JSON.stringify(alone.x)} → ${JSON.stringify(wide?.x)}`)
  const menuWide = await rows()
  check('shown wide: the same view as before (spreading never changes it)', menuWide.find((one) => one.startsWith('View as')) === menuAlone.find((one) => one.startsWith('View as')), `${menuAlone.find((one) => one.startsWith('View as'))} → ${menuWide.find((one) => one.startsWith('View as'))}`)
  check('shown wide: no preview panel opened', !(await h.evaluate(() => [...document.querySelectorAll('aside')].some((one) => one.checkVisibility() && /\bOpen\b/.test(one.innerText) && one.querySelector('[data-cover], img, canvas') && one.closest('[class*="@container/page"]')))))
  if (shots) await both(`${shots}/3-wide`)

  // 5. Sorted from the ⋯: A to Z. Nothing on the line moves, and the ⋯ says the new order.
  await h.locator('[data-list-toolbar] [data-fit-more]').first().click(); await wait(400)
  if (shots) await both(`${shots}/4-menu`)
  await h.locator('[data-fold-sort]').click(); await wait(400)
  await h.getByRole('menuitemradio', { name: 'A to Z' }).click(); await wait(800)
  const sorted = await bar()
  check('sorted: the toolbar did not move', same(wide.x, sorted?.x), `${JSON.stringify(wide.x)} → ${JSON.stringify(sorted?.x)}`)
  check('sorted: the ⋯ says “A to Z”', (await rows()).some((one) => /^Sort A to Z/.test(one)))

  // 6. To Questions and back: the same toolbar, the order kept.
  await go('questions'); await wait(1200)
  const questions = await bar()
  check('Questions: the same toolbar, its ⋯ at the same x', questions?.x.more === alone.x.more, `${alone.x.more} → ${questions?.x.more}`)
  await go('articles'); await wait(1500)
  const back = await bar()
  check('back on Writing: the toolbar where it was', same(alone.x, back?.x), `${JSON.stringify(alone.x)} → ${JSON.stringify(back?.x)}`)
  check('back on Writing: still “A to Z”', (await rows()).some((one) => /^Sort A to Z/.test(one)))
  if (shots) await both(`${shots}/5-back`)
  console.log('measured', JSON.stringify({ alone: alone.x, beside: beside?.x, besideFromEdge: beside?.fromEdge, wide: wide?.x, sorted: sorted?.x, questions: questions?.x, back: back?.x }))
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
  done()
}
