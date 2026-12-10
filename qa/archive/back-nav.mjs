// Back, after every way of going somewhere in the main window: the page you
// were on, as you left it. Each case reaches a starting state, takes one
// click (or key, or a send from another window), then goes Back with ⌘[,
// Forward with ⌘], and Back again with the Back button. Both Backs must land
// on exactly the starting state: the same section, the same open note or
// none, the same tab, about the same scroll.
//
//   npx electron-vite build --outDir out-back
//   QA_ARGS=--sandbox QA_ENTRY=out-back/main/index.js node qa/back-nav.mjs
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

process.env.QA_DATA ??= mkdtempSync(join(tmpdir(), 'haligtree-back-'))
process.env.QA_ARGS ??= '--sandbox'
const { sandbox } = await import('./sandbox-lib.mjs')

const c = await sandbox({ width: 1440, height: 900 })
const { h, send } = c
const only = (process.env.ONLY ?? '').split(',').filter(Boolean)
const results = []

const wait = (ms = 900) => h.waitForTimeout(ms)

/** Where you are, read off the screen: never from the app's own idea of it. */
const state = () => h.evaluate(() => {
  const page = document.querySelector('[class*="@container/page"]')
  const pane = page?.querySelector('.note-pane')
  const words = (pane?.querySelector('[data-page-title] [contenteditable="true"], input.font-heading')?.[pane?.querySelector('[data-page-title] [contenteditable="true"]') ? 'textContent' : 'value'] || pane?.querySelector('input')?.value || [...(pane?.querySelectorAll('.ProseMirror') ?? [])].find((one) => !one.closest('[data-plain-field]'))?.firstElementChild?.textContent || '').trim()
  const tops = page ? [...page.querySelectorAll('*')].map((one) => one.scrollTop).filter(Boolean) : []
  // The page's own switch floats at the pane's foot, outside the page (tab-chips.tsx FloatingSwitch): read there too.
  const tabs = page ? [...page.querySelectorAll('[role="tab"][aria-selected="true"], header [aria-pressed="true"]'), ...document.querySelectorAll('[data-float-switch] [role="tab"][aria-selected="true"]')].map((one) => (one.textContent ?? '').trim() || one.getAttribute('aria-label')) : []
  // The period a day, week, month or year page shows, by its title.
  const title = [...(page?.querySelectorAll('h1, h2, h3') ?? [])].map((one) => (one.textContent ?? '').trim()).find(Boolean) ?? ''
  return {
    view: document.querySelector('header h1')?.textContent ?? '',
    open: page?.querySelector('[data-open][data-id]')?.getAttribute('data-id')?.slice(0, 8) ?? (words ? 'pane' : '-'),
    note: words.slice(0, 28),
    tab: tabs.join('|'),
    title: title.slice(0, 60),
    scroll: Math.max(0, ...tops)
  }
})
const show = (s) => `${s.view || '?'}${s.title && s.title !== s.view ? ` "${s.title}"` : ''}${s.open !== '-' ? ` open:${s.note || s.open}` : ''}${s.tab ? ` tab:${s.tab}` : ''}${s.scroll > 40 ? ` scroll:${s.scroll}` : ''}`
// Rolling text draws each letter twice while it settles: the letters used, not their order, say which day or tab it is.
// Digits left out: a title with the time in it (Today's brief) ticks over mid-test.
const letters = (text) => [...new Set(text.replace(/[\s\d]/g, ''))].sort().join('')
const same = (a, b) => a.view === b.view && a.open === b.open && a.note === b.note && letters(a.tab) === letters(b.tab) && letters(a.title) === letters(b.title) && Math.abs(a.scroll - b.scroll) <= 60

const blur = () => h.evaluate(() => (document.activeElement instanceof HTMLElement) && document.activeElement.blur())
/** Click the first element matching, whose text includes `text` if given. */
const click = async (selector, text) => {
  const done = await h.evaluate(([s, t]) => {
    // Rolling text doubles its letters while it settles.
    const found = [...document.querySelectorAll(s)].find((one) => !t || (one.textContent ?? '').includes(t) || (one.textContent ?? '').replace(/(.)\1/g, '$1').includes(t) || one.getAttribute('aria-label') === t)
    found?.click()
    return !!found
  }, [selector, text])
  if (!done) throw new Error(`nothing to click: ${selector} ${text ?? ''}`)
  await wait()
}
// A row inside a folded group is reached as a person reaches it, its heading pressed open first: Questions and Gems
// are under Library, folded to start (70f7229cb, 8 Nov).
const side = async (label) => {
  const there = await h.evaluate((one) => !!document.querySelector(`aside nav button[aria-label="${one}"]`), label)
  if (!there) await h.evaluate(() => document.querySelectorAll('aside nav [data-side-heading] button[aria-expanded="false"]').forEach((one) => one.click()))
  if (!there) await wait(500)
  await click(`aside nav button[aria-label="${label}"]`)
}
const nth = async (selector, n) => {
  const done = await h.evaluate(([s, i]) => {
    const found = document.querySelectorAll(s)[i]
    found?.click()
    return !!found
  }, [selector, n])
  if (!done) throw new Error(`no ${selector} #${n}: ${JSON.stringify(await state())}, ${await h.evaluate((s) => document.querySelectorAll(s).length, selector)} found`)
  await wait()
}
/** A link inside the open note: ProseMirror takes the pointer itself, so a real click. */
const link = async (text) => { await h.locator('.note-pane a.tiptap-note-link', { hasText: text }).first().click(); await wait() }
/** The link brought into view first, the way you would scroll to it before clicking. */
const reveal = async (text) => { await h.locator('.note-pane a.tiptap-note-link', { hasText: text }).first().scrollIntoViewIfNeeded(); await wait(300) }
const row = (n) => nth('[class*="@container/page"] [data-id]', n)
const go = async (id) => { await send('view', id); await wait() }
const keys = async (...list) => { await blur(); for (const one of list) { await h.keyboard.press(one); await h.waitForTimeout(80) } await wait() }
const scrollPage = (top) => h.evaluate((y) => {
  const page = document.querySelector('[class*="@container/page"]')
  const box = [...page.querySelectorAll('*')].find((one) => one.scrollHeight > one.clientHeight + 200 && getComputedStyle(one).overflowY !== 'visible')
  if (box) box.scrollTop = y
  return box?.scrollTop ?? 0
}, top)
const captures = await h.evaluate(() => window.api.captures.list())
const captureId = (start) => captures.find((one) => (one.label ?? '').startsWith(start))?.id
const tasks = await c.v('tasks')

async function run(name, setup, act) {
  if (only.length && !only.some((one) => name.includes(one))) return
  try {
    await go('home')
    await setup()
    await wait(400)
    const before = await state()
    await act()
    const after = await state()
    await keys('Meta+BracketLeft')
    const viaKey = await state()
    await keys('Meta+BracketRight')
    const forward = await state()
    await h.evaluate(() => document.querySelector('[data-pane] button[aria-label="Back"]')?.click())
    await wait()
    const viaButton = await state()
    const ok = !same(before, after) && same(before, viaKey) && same(before, viaButton) && same(after, forward)
    results.push({ name, ok, before: show(before), after: show(after), key: show(viaKey), button: show(viaButton), forward: show(forward), moved: !same(before, after) })
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}\n      before   ${show(before)}\n      click    ${show(after)}\n      ⌘[       ${show(viaKey)}\n      ⌘]       ${show(forward)}\n      Back btn ${show(viaButton)}`)
  } catch (error) {
    results.push({ name, ok: false, before: '', after: String(error.message ?? error).slice(0, 120) })
    console.log(`FAIL  ${name}  (${String(error.message ?? error).slice(0, 200)})`)
  }
}

try {
  // --- Moving between sections -------------------------------------------------------
  await run('sidebar: Home → Inbox', async () => { await go('home') }, () => side('Inbox'))
  await run('sidebar: the same row twice is one step', async () => {}, async () => { await side('Inbox'); await side('Inbox') })
  await run('G and a letter: Home → G I', async () => {}, () => keys('g', 'i'))
  await run('Haligtree menu: Settings', async () => {}, async () => { await go('settings') })
  await run('Home scrolled, a card opened', async () => { await wait(800); await scrollPage(600) }, () => click('[class*="@container/page"] [data-nav]'))
  await run('Home: a filter chip, then a section', async () => { await click('[role="tab"]', 'Gems') }, () => side('Inbox'))
  await run('Home: See all on a shelf', async () => {}, () => click('[class*="@container/page"] button', 'Show all'))

  // --- Captures --------------------------------------------------------------------------
  await run('Inbox: nothing open, a row opened', async () => { await side('Inbox') }, () => row(1))
  await run('Inbox: one open, another row opened', async () => { await side('Inbox'); await row(0) }, () => row(2))
  await run('Inbox: a mention to another capture', async () => { await side('Inbox'); await send('capture', captureId('Start here')); await wait(); await side('Inbox'); await click('[class*="@container/page"] [data-id]', 'Start here'); await reveal('Kessel Run') },
    () => link('Kessel Run'))
  await run('Inbox: a mention to a goal', async () => { await side('Inbox'); await click('[class*="@container/page"] [data-id]', 'Start here'); await reveal('Get to Mars') },
    () => link('Get to Mars'))
  // Escape never goes back (qa/esc.mjs): ⌘K to another note is the step here instead.
  await run('Inbox: one open, ⌘K to another', async () => { await side('Inbox'); await row(0) }, async () => {
    await keys('Meta+k'); await h.keyboard.type('Dorian Gray', { delay: 40 }); await wait(1200); await h.keyboard.press('Enter'); await wait()
  })
  await run('Inbox list scrolled, a row opened', async () => { await side('Inbox'); await scrollPage(300) }, () => row(14))
  await run('All: one open, ⌘K to another', async () => { await go('all'); await row(3) }, async () => {
    await keys('Meta+k'); await h.keyboard.type('Dorian Gray', { delay: 40 }); await wait(1200); await h.keyboard.press('Enter'); await wait()
  })
  // Everything ("Show dealt with too") with a task open beside it: ⌘[ ⌘] and the Back button land alike, the task open.
  await run('Everything: a task open, then a section', async () => { await go('all'); await nth(tasks.map((one) => `[class*="@container/page"] [data-id="${one.id}"]`).join(', '), 0) }, () => side('Home'))
  await run('All: one open, sent from another window', async () => { await go('all'); await row(3) }, async () => { await send('capture', captureId('The Odyssey')); await wait(1200) })
  await run('Inbox: one open, a task sent from another window', async () => { await side('Inbox'); await row(1) }, async () => { await send('task', tasks.find((one) => one.status === 'open').id); await wait(1200) })

  await run('Inbox: a backlink under the note', async () => { await side('Inbox'); await click('[class*="@container/page"] [data-id]', 'Kessel Run') },
    () => click('.note-pane button[data-row]'))
  await run("Inbox: the note's Next arrow", async () => { await side('Inbox'); await row(0) }, () => click('.note-pane button[aria-label="Next"]'))
  await run('A kind: one open, another row', async () => { await go('kind:quote'); await row(0) }, () => row(1))

  // A task opened from another page (the owner, 3 Dec: from the Journal's day a task opened in Tasks, and swiping back
  // went to Tasks with nothing open, then to the task again, never to the Journal). One Back returns where you were.
  const taskRows = () => tasks.map((one) => `[class*="@container/page"] [data-id="${one.id}"]`).join(', ')
  // A task's name clicked where the page shows it as a person would (the day's hours, a week's list, a card), not a row id.
  const taskByName = async () => {
    for (const one of tasks.filter((t) => t.status === 'open' && t.title.length > 6)) {
      const at = h.locator('[class*="@container/page"] button, [class*="@container/page"] [role="button"], [class*="@container/page"] [data-id]', { hasText: one.title.slice(0, 24) })
      if (await at.count()) { await at.first().click(); await wait(); return }
    }
    throw new Error('no task name to click on this page')
  }
  /** The task's name brought into view first, as a person scrolls to it before clicking. */
  const revealTask = async () => {
    for (const one of tasks.filter((t) => t.status === 'open' && t.title.length > 6)) {
      const at = h.locator('[class*="@container/page"] button, [class*="@container/page"] [role="button"], [class*="@container/page"] [data-id]', { hasText: one.title.slice(0, 24) })
      if (await at.count()) { await at.first().scrollIntoViewIfNeeded(); await wait(400); return }
    }
  }
  // (The Journal's day and week pages list no tasks since 5 Dec, so a task is opened from Home and Tasks below.)
  await run('Home: a task opened', revealTask, taskByName)

  // --- Kept --------------------------------------------------------------------------------
  await run('Gems: one open, another row', async () => { await side('Gems'); await row(0) }, () => row(1))
  // Questions' switch floats at the pane's foot, drawn outside the page since e81819b61 (tab-chips.tsx FloatingSwitch).
  await run('Questions: Answered, then a section', async () => { await side('Questions'); await click('[data-chips="questions"] [data-chip="answered"]') }, () => side('Home'))
  await run('Questions: one open, then a section', async () => { await side('Questions'); await row(0) }, () => side('Home'))
  // The sidebar's Today row is Tasks since 23 Oct (3ea604c23, b05a17e95): Today is its first tab.
  await run('Goals: one open, then a section', async () => { await go('goals'); await row(0) }, () => side('Tasks'))

  // --- Tasks ---------------------------------------------------------------------------------
  await run('Today: a task open, then G Y', async () => { await side('Tasks'); await nth('[class*="@container/page"] button[data-row]', 0) }, () => keys('g', 'y'))
  await run('Upcoming: a task open, another', async () => { await go('upcoming'); await nth('[class*="@container/page"] button[data-row]', 0) }, () => nth('[class*="@container/page"] button[data-row]', 1))
  // No Week line: "week" opens Upcoming now (home.tsx landing), whose line is above.
  await run('Matrix: a task open, then a section', async () => { await go('matrix'); await click('[data-quadrant] button') }, () => side('Inbox'))

  // --- Days, weeks, months ------------------------------------------------------------------
  await run('Day: yesterday, then a section', async () => { await go('day'); await keys('ArrowLeft') }, () => side('Inbox'))
  await run('Week page: an earlier week, then a section', async () => { await go('weekpage'); await nth('section[aria-label="Earlier weeks"] button', 0) }, () => side('Inbox'))
  await run('Month page: an earlier month, then a section', async () => { await go('monthpage'); await nth('section[aria-label="Earlier months"] button', 0) }, () => side('Inbox'))
  await run('Year: a month opened', async () => { await go('yearpage') }, () => click('[class*="@container/page"] button[aria-current="date"]'))

  // Zooming out is a step each time, and Back walks the zooms in order (the owner, 3 Dec, "recurring issue AGAIN???
  // why does zooming through day,week,month not update history, why does back just jump me back to journal").
  // A planner on keys zooms the Calendar out twice and walks back with ⌘[; a Journal writer does it with the Back
  // button. Each Back lands on the zoom before, never the page before the Calendar or the Journal; ⌘] comes forward.
  const zoomWalk = async (name, start, picks, back) => {
    if (only.length && !only.some((one) => name.includes(one))) return
    try {
      await go('home'); await go(start)
      const seen = []
      for (const pick of picks) (await pick(), await wait(), seen.push(await state()))
      const landed = []
      for (let n = seen.length - 2; n >= 0; n--) (await back(), landed.push({ want: seen[n], got: await state() }))
      for (let n = 1; n < seen.length; n++) await keys('Meta+BracketRight')
      const forward = await state()
      const ok = new Set(seen.map((one) => letters(one.tab))).size === seen.length && landed.every((one) => same(one.want, one.got)) && same(seen.at(-1), forward)
      results.push({ name, ok })
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}\n      zoomed   ${seen.map(show).join(' → ')}\n      back     ${landed.map((one) => show(one.got)).join(' → ')}\n      ⌘] ⌘]    ${show(forward)}`)
    } catch (error) {
      results.push({ name, ok: false })
      console.log(`FAIL  ${name}  (${String(error.message ?? error).slice(0, 200)})`)
    }
  }
  const calendarTo = (one) => () => click(`[data-cal-view="${one}"]`)
  await zoomWalk('Calendar zoom: Day, Week, Month, then ⌘[ twice is Day', 'calendar', [calendarTo('day'), calendarTo('week'), calendarTo('month')], () => keys('Meta+BracketLeft'))
  const journalTo = (one) => () => click(`[data-float-switch] [data-chips="journal-scale"] [data-chip="${one}"]`)
  await zoomWalk('Journal zoom: Day, Week, Year, then the Back button twice is Day', 'day', [async () => {}, journalTo('week'), journalTo('year')],
    async () => { await h.evaluate(() => document.querySelector('[data-pane] button[aria-label="Back"]')?.click()); await wait() })

  // ⌘K's "Your month’s digest" is a story over the page, not a step: Esc puts it away and the page is as it was.
  {
    await side('Inbox'); await row(0)
    const was = await state()
    // The action's own row clicked once it is listed: since ⌘K offers Wikipedia under your results (a70c4e941) it is
    // not always the first row, so Enter could take another.
    await keys('Meta+k'); await h.keyboard.type("month's digest", { delay: 40 })
    await h.waitForFunction(() => [...document.querySelectorAll('[role="dialog"][aria-label="Search"] [data-action-label]')].some((one) => /month’s digest/i.test(one.textContent ?? '')), null, { timeout: 8000 })
    await h.evaluate(() => [...document.querySelectorAll('[role="dialog"][aria-label="Search"] [data-action-label]')].find((one) => /month’s digest/i.test(one.textContent ?? '')).closest('button').click()); await wait(1500)
    const story = await h.evaluate(() => !!document.querySelector('[data-wrap-story]'))
    // The digest fades out over about a second now (the owner, 3 Dec: "make the fade in and out longer").
    await h.keyboard.press('Escape')
    const gone = await h.waitForFunction(() => !document.querySelector('[data-wrap-story]'), null, { timeout: 4000 }).then(() => true, () => false)
    const now = await state()
    const ok = story && gone && same(was, now)
    results.push({ name: '⌘K: your month’s digest', ok })
    console.log(`${ok ? 'PASS' : 'FAIL'}  ⌘K: your month’s digest, over the page; Esc puts it away and the page is as it was  (story ${story}, gone ${gone})\n      before   ${show(was)}\n      after    ${show(now)}`)
  }

  // --- Tags ------------------------------------------------------------------------------------
  await run('Tags: a tag picked from the list', async () => { await go('tags') }, () => click('[class*="@container/page"] button', 'renaissance'))
  // Its first entry pressed with the pointer, in whichever view the page is in: a row in List (the first view since
  // the tag page's List and Stream), the entry's words in Stream.
  await run('Tag page: an entry opened', async () => { await send('tag', 'renaissance'); await wait() },
    async () => { await h.locator('[data-tag-page] [data-row][data-id], [data-tag-page] article [role="link"]').first().click(); await wait() })
  await run('Tag page: Manage, then a section', async () => { await send('tag', 'renaissance'); await wait(); await h.locator('[data-list-tabs] button[aria-label="Manage"]').click() }, () => side('Inbox'))

  // --- Beside the page -------------------------------------------------------------------------
  await run('Recent: an entry opened, beside Inbox', async () => { await side('Inbox'); await row(0); await keys('Meta+Shift+y') }, () => click('aside[aria-label="Recent"] button', 'Kessel'))

  // --- The Bin in the sidebar's foot (work list 101, the owner: "now why dsnt back work? is it treating the bin as a
  // different kind of tab?") ----------------------------------------------------------------------
  const BIN = '[data-side-foot="discarded"]'
  const closeBin = async () => { await h.evaluate(() => [...document.querySelectorAll('[data-tab]')].find((one) => one.textContent.includes('Bin'))?.querySelector('[data-tab-close]')?.click()); await wait(600) }
  await run('the Bin in the sidebar\'s foot, from Tasks', async () => { await side('Tasks') }, () => click(BIN))
  // The Bin kept open in a tab of its own from an earlier visit: the foot's button switches to it, and Back comes home.
  await run('the Bin, already open in another tab, from Tasks', async () => {
    await side('Tasks')
    await h.locator(BIN).click({ modifiers: ['Meta'] }); await wait()
    await h.locator('[data-tab]:not([data-tab-on])', { hasText: 'Tasks' }).first().click(); await wait()
  }, () => click(BIN))
  await closeBin()
  // Tasks pinned: going elsewhere from a pinned tab opens a new tab beside it, which had nothing before it to go back to.
  await run('the Bin from a pinned Tasks tab', async () => {
    await side('Tasks')
    await h.locator('[data-tab][data-tab-on]').first().click({ button: 'right' })
    await h.getByRole('menuitem', { name: /^Pin tab/ }).click(); await wait()
  }, () => click(BIN))
  // Put back as it was for the walk below: the Bin's tab closed, Tasks unpinned.
  await closeBin()
  await h.locator('[data-tab][data-tab-pinned]').first().click({ button: 'right' }).catch(() => undefined)
  await h.getByRole('menuitem', { name: /^Unpin tab/ }).click().catch(() => undefined)
  await wait(600)
  // --- One walk, then back step by step (work list 166: "going back took me further back then i expected") ------
  // An everyday person: Home, Writing, Gems, a folder in Gems, a note in it, the Calendar, its Month, its Week. Then
  // ⌘[ once per step lands on each place in turn; ⌘] all the way forward; the mouse's back button walks it again.
  if (!only.length || only.some((one) => 'journey'.includes(one))) {
    const trail = []
    const at = async (name) => trail.push({ name, s: await state() })
    try {
      await go('home'); await at('Home')
      await side('Writing'); await at('Writing')
      await side('Gems'); await at('Gems')
      // A folder as a person reaches one from Gems: its line in the sidebar (Writing's folders; a folder's rows are drawn
      // only on the folders' own page). Then the first note in it: a note's row carries data-id, a sub-folder's does not.
      await h.locator('aside [data-side-folder]').first().click(); await wait(); await at('a folder')
      await h.locator('[class*="@container/page"] [data-row][data-id]').first().click(); await wait(); await at('a note')
      // The Calendar opens in the mode it was left in (an earlier case leaves it on Month): put on Week, so Month is a real step.
      await h.evaluate(() => localStorage.setItem('vigil.calendar.mode', 'week'))
      await side('Calendar'); await at('Calendar')
      await click('[data-cal-view="month"]'); await wait(600); await at('Month')
      await click('[data-cal-view="week"]'); await wait(600); await at('Week')
      const walk = async (how) => {
        const landed = []
        for (let n = trail.length - 2; n >= 0; n--) {
          if (how === 'key') await keys('Meta+BracketLeft')
          else { await h.evaluate(() => window.dispatchEvent(new MouseEvent('mouseup', { button: 3 }))); await wait() }
          landed.push({ want: trail[n], got: await state() })
        }
        return landed
      }
      for (const how of ['key', 'mouse']) {
        const landed = await walk(how)
        const wrong = landed.filter((one) => !same(one.want.s, one.got))
        const ok = trail.length === 8 && !wrong.length
        results.push({ name: `Journey back by ${how}`, ok })
        console.log(`${ok ? 'PASS' : 'FAIL'}  Journey of ${trail.length} places, back by ${how === 'key' ? '⌘[' : 'the mouse’s back button'}: ${landed.map((one) => (same(one.want.s, one.got) ? one.want.name : `${one.want.name}≠${show(one.got)}`)).join(' ← ')}`)
        if (how === 'key') for (let n = 1; n < trail.length; n++) await keys('Meta+BracketRight')
      }
    } catch (error) {
      results.push({ name: 'Journey', ok: false })
      console.log(`FAIL  Journey  (${String(error.message ?? error).slice(0, 200)}; reached ${trail.map((one) => one.name).join(', ')})`)
    }
  }
} finally {
  await c.close()
}

const failed = results.filter((one) => !one.ok)
console.log(`\n${results.length - failed.length} of ${results.length} passed.`)
if (failed.length) console.log(`Failed: ${failed.map((one) => one.name).join('; ')}`)
process.exit(failed.length ? 1 : 0)
