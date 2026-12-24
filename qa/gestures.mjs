// The gestures a Mac user tries on every list, checked on every list:
// click into the list, ⌘A picks every row on show and says how many; a
// right-click on a picked row speaks for all of them, counted, and names the
// Bin; ⌫ moves them to the Bin at once with a notice that says so; ⌘Z brings
// them back; Esc clears the selection. No list says "Discard". In the Bin, ⌫
// asks “Delete N for good?” first. All captures is the first row, the page
// the user hit it on. The Queue answers the same keys, but what leaves it only
// leaves the queue; an Inbox emptied into the Bin is not “Inbox zero”.
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/gestures.mjs
// SURVEY=1 only says what each gesture does, for a build from before.
import { readFileSync } from 'node:fs'
import { pickKind, sandbox } from './sandbox-lib.mjs'
import { carryWalk } from './drag-seen.mjs'
import { paste } from './pasteboard.mjs'
import { writeNote } from './write-note.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SURVEY = !!process.env.SURVEY
// Two parts, each its own launch on a fresh sandbox, so each fits one job (qa/solo.sh stops a job at 300 s): `lists`,
// the mouse and every list's gestures (⌘A, right-click, ⌫, ⌘Z, Esc); `keys`, a power user's clicks and keys, the glides,
// quick capture's and the Queue's lists, the Inbox's menus and the Bin. QA_ONLY=lists or QA_ONLY=keys; both by default.
const ONLY = new Set((process.env.QA_ONLY ?? 'lists,keys').split(','))
const results = []
const check = (name, ok, detail = '') => (results.push(!!ok), console.log(`${SURVEY ? 'SEEN' : ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`))
const c = await sandbox({ width: 1300, height: 900 })
const { h, page: box, go, v, send, boxUp, boxShown, mainUp } = c
const table = []
// The Inbox groups by date to start; ⌘A past "Show N more" is about its kind islands, a choice in Display.
await h.evaluate(() => localStorage.setItem('view:captures:Inbox', JSON.stringify({ sort: 'newest', group: 'kind', filter: {} })))
await h.reload(); await h.waitForTimeout(1800)

// What a surface's window shows, read the same way everywhere.
const ROW_ANY = '[data-row][data-id], [data-pick], [data-drag-open]'
// Read only inside its page: with the page missing it read the whole window, the sidebar's first page as a "row" of
// Tasks, and every step after went wrong without saying why (14 Dec, the owner's book). A page not on show is one plain
// FAIL that names what is on show instead, and nothing to read.
const unread = new Set()
const readAt = async (w, root, ROW = ROW_ANY) => {
  const got = await w.evaluate(([root, ROW]) => {
  const scope = document.querySelector(root)
  if (!scope) return { missing: [...document.querySelectorAll('[data-page]')].map((one) => one.getAttribute('data-page')).join(', ') || 'no page' }
  const rows = [...scope.querySelectorAll(ROW)].filter((one) => one.getBoundingClientRect().height > 0)
  return {
    rows: [...new Set(rows.map((one) => one.dataset.id ?? one.dataset.pick ?? one.dataset.dragOpen))].filter(Boolean),
    picked: new Set([...scope.querySelectorAll('[data-picked]')].map((one) => one.dataset.id ?? one.dataset.pick ?? one.dataset.dragOpen ?? one.querySelector('[data-id]')?.dataset.id)).size,
    selected: Number((/(\d[\d,]*)\s*selected/.exec(document.body.innerText) ?? [])[1]?.replace(/,/g, '') ?? 0),
    toast: [...document.querySelectorAll('[role=status][aria-live]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '),
    focus: document.activeElement?.closest?.('[contenteditable=true]') ? 'editor' : document.activeElement?.tagName ?? ''
  }
  }, [root, ROW])
  if (got.missing === undefined) return (unread.delete(root), got)
  // Said once a page, not on every read of a wait loop.
  if (!unread.has(root)) (unread.add(root), console.log(`FAIL  ${root} is not on show to read; on show instead: ${got.missing}`))
  return { rows: [], picked: 0, selected: 0, toast: '', focus: '', missing: got.missing }
}
const rowAt = (w, root, key) => w.locator(`${root} [data-row][data-id="${key}"], ${root} [data-pick="${key}"], ${root} [data-drag-open="${key}"]`).first()
const menu = (w) => w.evaluate(() => [...document.querySelectorAll('[role=menu] [role=menuitem]')].map((one) => one.textContent.trim()))
const bodyHas = (w, re) => w.evaluate((src) => new RegExp(src).test(document.body.innerText), re.source)

async function surface(name, w, root, open, { click = true, rows: only, emptied, kept = false } = {}) {
  const read = (w, root) => readAt(w, root, only)
  await open()
  // (Escape with nothing to close puts quick capture away, as it should: only the main window gets it.)
  if (w !== box) { await w.keyboard.press('Escape'); await w.waitForTimeout(150) }
  let s = await read(w, root)
  if (!s.rows.length) {
    table.push([name, 'empty, nothing to try'])
    return check(`${name}: has rows to try`, false, 'empty')
  }
  const first = s.rows[0]
  // Click into the list, as a person does, on the first row.
  // (Home's cards open on a click: there the page itself has the keys.)
  if (click) await rowAt(w, root, first).click({ position: { x: 30, y: 10 } }).catch(() => {})
  else await w.evaluate(() => document.activeElement?.blur?.())
  await w.waitForTimeout(500)
  const clickFocus = (await read(w, root)).focus
  // A row opened beside the list: a done subtask in it shows its own words, never the struck-through offer "Make it a
  // task, due …" in their place (13 Dec: the sandbox's "Music cue: one minute before" on Plan the kick).
  const done = await w.evaluate(() => [...document.querySelectorAll('[data-subtask-row]')].filter((row) => row.querySelector('[role=checkbox][aria-checked=true]')).map((row) => ({ offer: !!row.querySelector('[data-subtask-offer]'), words: row.querySelector('[data-subtask]')?.value ?? '' })))
  if (done.length) check(`${name}: a done subtask shows its own words, offering nothing in their place`, done.every((one) => !one.offer), JSON.stringify(done))
  // The note a click opened may take the keys: a person clicks the list again.
  if (clickFocus === 'editor') await w.evaluate(() => document.activeElement?.blur?.())
  await w.keyboard.press('Meta+a'); await w.waitForTimeout(450)
  s = await read(w, root)
  const all = Math.max(s.selected, s.picked)
  const row = []
  row.push(`click:${clickFocus === 'editor' ? 'note took keys' : 'list'}`)
  row.push(`⌘A:${all ? `${all} picked` : 'nothing'}${/selected/.test(s.toast) ? ' +notice' : ''}`)
  const picks = s.toast
  check(`${name}: ⌘A picks the rows on show and says how many`, all >= Math.min(s.rows.length, 1) && /\d+ selected/.test(s.toast), `${all} picked; notice “${s.toast}”`)
  // A picked folder among the picked rows (Archive) wears their one fill: it stood grey, as if only pointed at, while
  // every row under it was tinted (24 Dec, read on a sheet of the owner's book).
  const fills = await w.evaluate((root) => {
    const fill = (one) => getComputedStyle(one).backgroundColor
    const folders = [...document.querySelectorAll(`${root} [data-folder-picked]`)].map(fill)
    return folders.length ? { folders: [...new Set(folders)], rows: [...new Set([...document.querySelectorAll(`${root} .mf-picked:not([data-folder-picked])`)].map(fill))] } : null
  }, root)
  if (fills) check(`${name}: a picked folder wears the same fill as the picked rows under it`, fills.folders.length === 1 && fills.rows.length === 1 && fills.folders[0] === fills.rows[0], JSON.stringify(fills))
  // Right-click on a picked row.
  await rowAt(w, root, first).click({ button: 'right', position: { x: 30, y: 10 } }).catch(() => {})
  // The menu is waited for, and Escape below waits for it to go: pressed before
  // a slow menu is up, Escape is the list's own (let go of the rows) instead.
  await w.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {})
  await w.waitForTimeout(200)
  const lines = await menu(w)
  row.push(`right-click:${lines.filter((one) => /Bin|Discard|Close|Archive|Done with/.test(one)).join(' / ') || lines.slice(0, 3).join(' / ')}`)
  check(`${name}: right-click on the picked rows counts them and names the Bin`, lines.some((one) => /^Move \d[\d,]* to the Bin/.test(one) || (all === 1 && /to the Bin/.test(one))), lines.join(' / '))
  check(`${name}: no "Discard" in its menu`, !lines.some((one) => /Discard/.test(one)))
  // An offer that reaches only some of the picked says which it leaves out, so its count adds up (13 Dec, Home: ⌘A said
  // "56 selected", then "Make 47 tasks" and "Keep 51 in folder…" with no word of the other 9 and 5).
  const short = lines.filter((one) => { const got = /^(?:Make (\d[\d,]*) tasks|Keep (\d[\d,]*) in folder)/.exec(one); const n = Number((got?.[1] ?? got?.[2])?.replace(/,/g, '') ?? NaN); return n < all && !/Not the /.test(one) })
  check(`${name}: an offer for only some of the ${all} picked says which it leaves out`, !short.length, short.join(' / '))
  // One line per act: four picked pages were offered “Keep 4 in folder…” and “Move 4 to book” twice, and both “Archive 4”
  // and “Archive 4 notes” (13 Dec).
  const twice = lines.filter((one, at) => lines.indexOf(one) !== at || (/^Archive\b/.test(one) && lines.findIndex((other) => /^Archive\b/.test(other)) !== at))
  check(`${name}: no line in its menu twice`, !twice.length, twice.join(' / '))
  await w.keyboard.press('Escape'); await w.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {}); await w.waitForTimeout(250)
  s = await read(w, root)
  check(`${name}: closing the menu keeps the selection`, s.picked > 0, `${s.picked} still picked`)
  // ⌫: to the Bin at once.
  // Quick capture stays up when Escape only closes a menu.
  if (w === box) check(`${name}: Escape that closes the menu leaves quick capture open`, (await boxShown()).shown)
  // Watched frame by frame: the first frame the row is gone, was the notice already up?
  await w.evaluate(([root, first]) => {
    const watch = (window.__binWatch = { left: false, said: false })
    const scope = document.querySelector(root)
    if (!scope) return
    const step = () => {
      const row = scope.querySelector(`[data-row][data-id="${first}"], [data-pick="${first}"], [data-drag-open="${first}"]`)
      if (!row || !row.getBoundingClientRect().height) {
        watch.left = true
        watch.said = [...document.querySelectorAll('[role=status][aria-live]')].some((one) => /to the Bin/.test(one.textContent))
        return
      }
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [root, first])
  await w.keyboard.press('Backspace')
  // Many at once take a moment to leave: given up to five seconds. The Day page keeps what happened that day: a row
  // moved to the Bin stays, struck through, saying so, and that is its sign it went (waited for the full five seconds
  // instead, the notice had all but run out its six by the time it was read, and under load it had gone).
  const binned = () => kept && w.evaluate(([root, first]) => /In the Bin/.test(document.querySelector(`${root} [data-pick="${first}"], ${root} [data-drag-open="${first}"]`)?.textContent ?? ''), [root, first])
  const t0 = Date.now()
  let gone = false
  do { await w.waitForTimeout(300); s = await read(w, root); gone = !s.rows.includes(first) || (await binned()) } while (!gone && Date.now() - t0 < 5000)
  const frame = await w.evaluate(() => window.__binWatch)
  if (frame.left) check(`${name}: the notice is up in the same frame the rows leave`, frame.said, JSON.stringify(frame))
  if (!gone) console.log(`  ${name}: still shown after ⌫: ${first}`)
  row.push(`⌫:${gone ? 'gone' : 'stayed'}${s.toast ? ` “${s.toast.slice(0, 60)}”` : ''}`)
  check(`${name}: ⌫ moves them to the Bin with a notice that says so`, gone && /to the Bin/.test(s.toast) && /Undo/.test(s.toast), s.toast)
  // The notice stands at the page's foot, never up on the tab bar over its names and ✕ (13 Dec gate, 17 walks: with a
  // page tip at the foot, every place it could step to was refused and it flew to the window's top).
  if (w !== box) {
    const lane = await w.evaluate(() => {
      const note = document.querySelector('[data-toast]')?.getBoundingClientRect()
      const bar = Math.max(0, ...[...document.querySelectorAll('[data-tabs]')].map((one) => one.getBoundingClientRect().bottom))
      return note ? { top: Math.round(note.top), bottom: Math.round(note.bottom), bar: Math.round(bar), height: innerHeight } : null
    })
    check(`${name}: the notice stands at the foot, not on the tab bar`, !!lane && lane.top > lane.bar && lane.bottom > lane.height / 2, JSON.stringify(lane))
  }
  // The count ⌘A said is the count ⌫ moved (13 Dec, Archive: "850 selected", then "Moved 846 to the Bin").
  const said = Number((/(\d[\d,]*) selected/.exec(picks) ?? [])[1]?.replace(/,/g, '') ?? NaN), moved = Number((/Moved (\d[\d,]*) to the Bin/.exec(s.toast) ?? [])[1]?.replace(/,/g, '') ?? NaN)
  if (said && moved) check(`${name}: ⌘A's count is the count ⌫ moved`, said === moved, `${said} selected, ${moved} moved`)
  // Emptied into the Bin is not dealt with: no Inbox zero, a line that says where they went.
  // Nor the first-timer's made-up rows: Archive showed “Nothing archived yet” and its example under "Moved 987 to the
  // Bin" (24 Dec), and its made-up rows were read as rows of its own, so this step was passed over in silence.
  if (emptied && (!s.rows.length || (await w.evaluate((root) => !!document.querySelector(`${root} [data-example-frame]`), root)))) {
    await w.waitForTimeout(600)
    const seen = await w.evaluate((root) => ({ zero: !!document.querySelector('[data-inbox-zero]') || /Everything you caught has a place/.test(document.body.innerText), said: /The last ones are in the Bin/.test(document.body.innerText), page: (document.querySelector(root)?.innerText ?? `(${root} not on show)`).replace(/\s+/g, ' ').slice(0, 300) }), root)
    check(`${name}: emptied into the Bin, no “Inbox zero”, it says they are in the Bin`, !seen.zero && seen.said, seen.zero || !seen.said ? JSON.stringify(seen) : '')
    // Said once: while the notice offers "Open the Bin" and Undo, the emptied page's own pair waits (13 Dec gate: the two
    // pairs one above the other), and shows once the notice has gone.
    const twice = await w.evaluate(() => {
      const own = [...document.querySelectorAll('[data-empty] button')].filter((one) => /Open the Bin|Undo/.test(one.textContent) && one.getBoundingClientRect().height && getComputedStyle(one).visibility !== 'hidden')
      const note = [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' ')
      return { own: own.length > 0, notice: /Open the Bin/.test(note) && /Undo/.test(note) }
    })
    if (w !== box) check(`${name}: emptied, its "Undo / Open the Bin" is said once, by the notice while it is up`, twice.notice && !twice.own, JSON.stringify(twice))
  }
  // ⌘Z brings them back. Where the keys are as it is pressed, and what the notice offers, said if it does not.
  const keysAt = await w.evaluate(() => {
    const at = document.activeElement
    return { focus: at ? `${at.tagName.toLowerCase()}${at.getAttribute('contenteditable') ? '[editable]' : ''}${at.closest('[data-pane]') ? ` in ${at.closest('[data-pane]').getAttribute('data-pane')}` : ''}` : 'none', notice: document.querySelector('[data-toast]')?.textContent?.slice(0, 80) ?? '' }
  })
  await w.keyboard.press('Meta+z')
  const z0 = Date.now()
  // Back is back in the list, and on the Day page no longer saying it is in the Bin.
  let back = false
  do { await w.waitForTimeout(300); s = await read(w, root); back = s.rows.includes(first) && !(await binned()) } while (!back && Date.now() - z0 < 20000)
  row.push(`⌘Z:${back ? `back in ${Date.now() - z0}ms` : 'not back'}`)
  if (Date.now() - z0 > 3000) console.log(`  SLOW UNDO ${name}: ${Date.now() - z0} ms`)
  const after = back ? '' : await w.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' | '))
  check(`${name}: ⌘Z brings them back`, back, back ? '' : JSON.stringify({ ...keysAt, after, first, rows: s.rows.length, firstIn: s.rows.includes(first), binned: await binned() }))
  // Esc clears (a celebration that came up over the page takes the first one).
  if (await w.evaluate(() => !!document.querySelector('[data-celebration] > *'))) { await w.keyboard.press('Escape'); await w.waitForTimeout(500) }
  await w.keyboard.press('Meta+a'); await w.waitForTimeout(350)
  const before = (await read(w, root)).picked
  await w.keyboard.press('Escape'); await w.waitForTimeout(350)
  s = await read(w, root)
  row.push(`Esc:${s.picked ? `kept (${before} before)` : 'cleared'}`)
  check(`${name}: Esc clears the selection`, !s.picked)
  // The "N selected" notice goes with what it counted: left up, it followed the person to the next page (13 Dec: "163
  // selected: ⌫ moves them to the Bin" over the Journal, where nothing was picked).
  check(`${name}: Esc takes the "N selected" notice away with the selection`, !/\d selected/.test(s.toast), s.toast)
  table.push([name, row.join('  ')])
}

try {
  // Spellcheck is off in every book, the owner's own copy too, where it was on: its red lines while writing went, and
  // “Fix it” fixes spelling and grammar when asked (the owner, 17 Dec: "make spellcheck default to off on all books, including mine").
  check('Spellcheck is off in this book', (await v('settings')).spellcheck === false, JSON.stringify((await v('settings')).spellcheck))
  await v('settings:set', { sounds: false, hintRate: 0, countIn: false })
  // A sidebar row with a menu: pointed at, its "···" takes the count's place and the count fades, on every such row,
  // folding or not. On Gems, under Library, the "···" sat on top of a "100" still drawn (the owner, 16 Dec).
  // Those rows are the Haligtree sidebar's; the owner keeps Notes first, whose ribbon has none, so the walk turns to it
  // for this step and back, as picking a look does (place-homes.tsx pickLook): its places moved by hand let go of too, or
  // a page the owner moved to the ribbon would still be no row.
  const was = await v('settings')
  const lookBefore = { sidebarLook: was.sidebarLook ?? 'haligtree', placeHomes: was.placeHomes ?? {} }
  await v('settings:set', { sidebarLook: 'haligtree', placeHomes: {} }); await h.waitForTimeout(800)
  // Every row with a "···", counted or not: the owner keeps the sidebar's counts off (“Show counts”), so a row with no
  // count to fade is still pointed at, and its "···" must show. Read as the opacity of the "···" and of anything over
  // which it shows (17 Dec: only rows with a count were tried, so on the owner's book none was, and the step read []).
  const overlaps = []
  const rows = await h.evaluate(() => [...document.querySelectorAll('[data-side-more]')].map((more) => {
    const row = more.closest('[class*="group/fold"]')
    if (!row) return null
    const box = row.getBoundingClientRect(); return box.height ? { list: more.getAttribute('data-side-more'), x: box.left + box.width / 3, y: box.top + box.height / 2 } : null
  }).filter(Boolean))
  for (const one of rows) {
    await h.mouse.move(one.x, one.y); await h.waitForTimeout(300)
    overlaps.push(await h.evaluate((list) => {
      // What is drawn, up the tree: the "···" sits in a span that fades in, so its own opacity alone says 1 while unseen.
      const seen = (el) => { let o = 1; for (let at = el; at && at !== document.body; at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return Math.round(o * 100) / 100 }
      const more = document.querySelector(`[data-side-more="${list}"]`); const count = more.closest('[class*="group/fold"]').querySelector('[data-side-count]')
      return { list, more: seen(more), count: count ? seen(count) : 'none' }
    }, one.list))
  }
  // The owner's sidebar is its icons alone beside Writing's tree: no label, no count and no "···" on any place, so there is
  // nothing to point at. Said so, never read as the "···" missing.
  const iconsOnly = !rows.length && await h.evaluate(() => !document.querySelector('[data-side-count]') && !!document.querySelector('[data-side-foot], [data-home]'))
  check('a sidebar row pointed at shows its "···" in the count’s place, the count faded, never both', iconsOnly ? true : overlaps.length > 0 && overlaps.every((one) => one.more > 0.9 && (one.count === 'none' || one.count < 0.1)), iconsOnly ? 'icons only: no place has a label, a count or a "···"' : JSON.stringify(overlaps))
  await v('settings:set', lookBefore); await h.waitForTimeout(800)
  // The book menu's rename says what it renames (the owner, 16 Dec: "'rename' what?"): a bare "Rename…" under the book's
  // colour read as renaming whatever was last pointed at. Only a real book has the row (the sandbox hides it), so it is
  // read here, where gestures runs on the owner's book too; on the sandbox it is not drawn and the step says so.
  const bookButton = h.locator('aside button:has([data-sidebar-book-name])').first()
  let renameWords = null
  if (await bookButton.count()) {
    await bookButton.click(); await h.waitForTimeout(500)
    renameWords = await h.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent?.trim() ?? '').filter((one) => one.startsWith('Rename')))
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  }
  const onSandbox = await h.evaluate(() => new URLSearchParams(location.search).has('sandbox'))
  // The book's name at the sidebar's foot: whole when the foot has room for it, else cut at a word with the whole name in its
  // tip, never mid-word ("Garden of Loo…" on the owner's book, 19 Dec). Read on the owner's book and the sandbox's.
  const footName = await h.evaluate(() => {
    const el = document.querySelector('[data-sidebar-book-name]')
    if (!el) return null
    const shown = el.textContent ?? ''
    const ruler = document.createElement('canvas').getContext('2d'); ruler.font = getComputedStyle(el).font
    return { shown, cut: el.hasAttribute('data-cut'), room: el.clientWidth, overflows: el.scrollWidth > el.clientWidth + 1, shownWidth: Math.round(ruler.measureText(shown).width) }
  })
  const fullName = onSandbox ? 'Sandbox' : await h.evaluate(async () => (await window.api.haligtree('books:list'))?.name ?? null).catch(() => null)
  check('the book name at the foot is whole when it fits, else cut at a word with an ellipsis, never mid-word', !!footName && !footName.overflows && (!footName.cut ? (fullName === null || footName.shown === fullName) : (/…$/.test(footName.shown) && (fullName === null || (fullName.startsWith(footName.shown.slice(0, -1)) && /[\s,;:.-]/.test(fullName.charAt(footName.shown.length - 1) || ' '))))), JSON.stringify({ footName, fullName }))
  check('the book menu never says a bare “Rename…”: on a real book it says “Rename the book…”', renameWords !== null && !renameWords.includes('Rename…') && (onSandbox || renameWords.includes('Rename the book…')), JSON.stringify({ renameWords, onSandbox }))
  // The whole Inbox, every capture a row (the sandbox's are older than the Inbox's usual 7 days): its gestures are what this checks.
  // Something in every list: a resolved capture among the open ones, an archived pair, a goal, a question, a later task.
  // A task set for a day ahead and a routine, so Upcoming and Routines have rows in any book (a real one may have none).
  const ahead = new Date(); ahead.setDate(ahead.getDate() + 3); ahead.setHours(9, 0, 0, 0)
  const monday = new Date(); monday.setDate(monday.getDate() + (((8 - monday.getDay()) % 7) || 7)); monday.setHours(19, 0, 0, 0)
  for (const [title, patch] of [['Ring the dentist about the filling', { due: ahead.toISOString(), allDay: 0 }], ['Put the bins out', { due: monday.toISOString(), allDay: 0, recurrence: 'every Monday' }]]) {
    const made = await v('task:add', title)
    await v('task:save', made.id, patch)
  }
  const caps = await h.evaluate(() => window.api.captures.list())
  const open = caps.filter((one) => one.status === 'open')
  if (open[0]) await h.evaluate((id) => window.api.captures.save(id, { status: 'resolved' }), open[0].id)
  for (const one of open.slice(-2)) await h.evaluate((id) => window.api.haligtree('notes:archive', 'captures', [id], true), one.id).catch(() => {})
  // Everything is the Inbox with "Show dealt with too" on: its page is named so.
  const page = (id) => `[data-page="${({ all: 'inbox' })[id] ?? id}"]`
  // The Inbox asked for from "Show dealt with too" stays as it is (the page you are on); from elsewhere it opens plain.
  // The Archive starts with every folder shut, so a person presses "Open all" to see its rows before trying anything on them.
  // A notice up on one page goes as the person moves to the next (13 Dec: "Paragraph deleted Undo" over Settings' rows).
  const toastNow = () => h.evaluate(() => [...document.querySelectorAll('[role=status][aria-live]')].map((one) => one.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '))
  const stale = []
  let moves = 0
  const main = async (id) => {
    const before = await toastNow()
    if (id === 'inbox') await go('day')
    await go(id); await h.waitForTimeout(400)
    if (before) { moves++; const after = await toastNow(); if (after && after === before) stale.push(`“${before}” still up on ${id}`) }
    if (id === 'archived') { await h.locator('[data-archive-fold-all="open"]').click({ timeout: 3000 }).catch(() => {}); await h.waitForTimeout(500) }
  }
  if (ONLY.has('lists')) {
  // ---------- An everyday user carries things with the mouse: a page in the sidebar's tree, a row of a list, a tab ----------
  // The card is born on the hand, stays on it every frame and says what letting go right there does. The owner, 13 Dec:
  // "the actual grab cursor was way above where the drag item popped in" (it rested at the sidebar's foot), over a row
  // in an open folder the whole of Writing lit with "Move to the top of Writing", and Favorites' place was bare grey words.
  await carryWalk(h, go, check)

  const MAIN = [
    ['Inbox, dealt with too', 'all'], ['Inbox', 'inbox'], ['Archived', 'archived'], ['Gems', 'nuggets'], ['Writing', 'articles'],
    ['Questions', 'questions'], ['Goals', 'goals'], ['Tasks', 'today'], ['Upcoming', 'upcoming'], ['Routines', 'routines'], ['Later', 'later'], ['Home', 'home']
  ]
  // Writing's rows are not clicked first: beside the sidebar's tree a click opens the note over the whole page, and the list is gone with it.
  // The Today page is the Journal's day now (writing, not a list of rows), so it is not tried here.
  // The week's digest in the sidebar's corner goes as Home comes (Home has it as its hero) and comes back as Home goes:
  // at no frame of either is it drawn over the foot row under it, "Sandbox" and the Bin (13 Dec gate, 8 walks).
  const footWatch = () => h.evaluate(() => new Promise((done) => {
    const dock = document.querySelector('[data-corner-dock]')
    const foot = dock?.nextElementSibling
    const seen = { frames: 0, over: 0, card: 0 }
    const until = performance.now() + 900
    const step = () => {
      seen.frames++
      if (dock?.querySelector('[data-corner-card]')) seen.card++
      const at = foot?.getBoundingClientRect()
      if (at) for (let n = 1; n < 6; n++) if (document.elementFromPoint(at.left + (at.width * n) / 6, at.top + at.height / 2)?.closest('[data-corner-dock]')) { seen.over++; break }
      if (performance.now() < until) requestAnimationFrame(step); else done(seen)
    }
    requestAnimationFrame(step)
  }))
  await main('nuggets'); await h.waitForTimeout(2200)
  const homeIn = footWatch()
  await send('view', 'home')
  const goingHome = await homeIn
  await h.waitForTimeout(400)
  // A digest is out only on its days (a Sunday, a month's last two days, from 20 December on: digest-out.tsx dueWraps),
  // and then Home's brief holds its ticket. On any other day the corner has no digest to carry, and the run says so
  // plainly instead of failing (14 Dec, a Monday: "card":0 on both ways).
  const digestOut = (await h.locator('[data-wrap-open]').count()) > 0
  const leaving = footWatch()
  await send('view', 'nuggets')
  const leftHome = await leaving
  if (!digestOut) console.log(`SKIP  The digest in the sidebar's corner is never drawn over the foot row as it goes and comes back  (no digest out today, Home holds no ticket: ${JSON.stringify({ goingHome, leftHome })})`)
  else check('The digest in the sidebar\'s corner is never drawn over the foot row as it goes and comes back', goingHome.card + leftHome.card > 0 && !goingHome.over && !leftHome.over, JSON.stringify({ goingHome, leftHome }))
  // A copy of someone's own book may hold no goal yet: its page then shows the faded example, with nothing to pick.
  // With a day each: one without a day is under Someday, and the list still shows its example.
  const inSixty = new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10)
  if (process.env.OWNER_SETUP) for (const name of ['Learn the names of the stars', 'Read twelve classics']) await v('goal:new', name, inSixty)
  for (const [name, id] of MAIN) {
    // An everyday user, a goal open beside the Goals list, clicks Tasks in the sidebar: Tasks comes. On the owner's book
    // (their Tasks tab pinned) a move to Tasks from an open goal once left the goal on show (14 Dec, "Full electric package").
    if (id === 'today') {
      await h.locator(`${page('goals')} [data-row][data-id], ${page('goals')} [data-pick]`).first().click({ position: { x: 30, y: 10 }, timeout: 3000 }).catch(() => {})
      await h.waitForTimeout(600)
      const goalOpen = await h.evaluate(() => !!document.querySelector('[data-page="goals"]'))
      // A goal's page has no coloured glow behind its name (the owner, 16 Dec: "remove that tacky looking glow").
      const band = await h.evaluate(() => { const head = document.querySelector('[data-page="goals"] [data-collection-header]'); return head ? getComputedStyle(head).backgroundImage : null })
      check('a goal\'s page has no glow behind its name', band === 'none', String(band))
      // Tasks where this look keeps it: a row of the sidebar, or an icon on its outer edge (the ribbon). The owner's look
      // has it on the ribbon, where a click on a sidebar row named Tasks found nothing to press and waited out, silently,
      // so the goal stayed and the app was blamed (round 4, 14 Dec: frames 37 to 39 hold the goal for 6 s).
      const tasksAt = h.locator('[data-side-row][aria-label="Tasks"]:visible, [data-ribbon-place="today"]:visible').first()
      const way = await tasksAt.evaluate((one) => (one.hasAttribute('data-ribbon-place') ? 'ribbon' : 'sidebar row')).catch(() => 'none on show')
      const pressed = await tasksAt.click({ timeout: 3000 }).then(() => true, () => false)
      const came = await h.waitForSelector('[data-page="today"]', { timeout: 4000 }).then(() => true, () => false)
      const shown = await h.evaluate(() => [...document.querySelectorAll('[data-page]')].map((one) => one.getAttribute('data-page')).join(', '))
      check('Tasks: from a goal open on the Goals page, Tasks in the sidebar opens Tasks', goalOpen && pressed && came, `goal open: ${goalOpen}; pressed Tasks (${way}): ${pressed}; on show: ${shown}`)
      await h.waitForTimeout(400)
    }
    await surface(name, h, page(id), () => main(id), { click: id !== 'home' && id !== 'articles', emptied: id === 'inbox' || id === 'all' || id === 'archived' })
  }
  // An everyday user with a book's panel open on Books in one tab and Home in another presses Home in the sidebar (or
  // the ribbon, in the owner's look): Home comes and stays. The Books page, drawn again as its tab went back, took its
  // own open book for a new pick and sent the window straight back to Books (the owner, 15 Dec: "im clicking the home
  // page but it seems its just reopening the sidebar...?").
  {
    const homeAt = () => h.locator('[data-side-row][aria-label="Home"]:visible, [data-ribbon-place="home"]:visible').first()
    await main('reading')
    const cover = await h.locator('[data-page="reading"] [data-reading-book]').first().click({ timeout: 3000 }).then(() => true, () => false)
    await h.waitForTimeout(700)
    const booksTab = await h.evaluate(() => document.querySelector('[data-tab][data-tab-on]')?.getAttribute('data-tab') ?? '')
    await h.keyboard.press('Meta+t'); await h.waitForTimeout(800)
    await homeAt().click({ timeout: 3000 }).catch(() => {})
    await h.waitForTimeout(900)
    await h.locator(`[data-tab="${booksTab}"] [role="tab"]`).first().click({ timeout: 3000 }).catch(() => {})
    const onBooks = await h.waitForFunction(() => [...document.querySelectorAll('[data-page="reading"]')].some((one) => one.checkVisibility()), null, { timeout: 4000 }).then(() => true, () => false)
    const tabs = await h.evaluate(() => [...document.querySelectorAll('[data-tab]')].map((one) => `${one.getAttribute('data-tab')}${one.hasAttribute('data-tab-on') ? '*' : ''}`).join(' '))
    const way = await homeAt().evaluate((one) => (one.hasAttribute('data-ribbon-place') ? 'ribbon' : 'sidebar row')).catch(() => 'none on show')
    await homeAt().click({ timeout: 3000 }).catch(() => {})
    await h.waitForTimeout(1500)
    const shown = await h.evaluate(() => [...document.querySelectorAll('[data-page]')].filter((one) => one.checkVisibility()).map((one) => one.getAttribute('data-page')).join(', '))
    check('Home: from Books with a book open, beside a Home tab, one press on Home shows Home and it stays', cover && onBooks && shown.split(', ').includes('home') && !shown.includes('reading'), `cover picked: ${cover}; back on Books (tab ${booksTab}): ${onBooks}, tabs ${tabs}; pressed Home (${way}); on show: ${shown}`)
    // On keys: ← → walk the tabs, and the one they are on fills. The open tab, a shape that runs into the page, wore a
    // brown box closed across its foot (22 Dec pictures; the owner: never an outline round a shaped object).
    await h.locator('[data-tab-row] [data-tab][data-tab-on] [role="tab"]').first().click(); await h.waitForTimeout(200)
    const walked = []
    for (const key of ['ArrowRight', 'ArrowLeft']) {
      await h.keyboard.press(key); await h.waitForTimeout(250)
      walked.push(await h.evaluate(() => {
        const one = document.activeElement, look = getComputedStyle(one)
        return { tab: one.closest('[data-tab]')?.getAttribute('data-tab') ?? null, open: !!one.closest('[data-tab-on]'), boxed: look.outlineStyle !== 'none' || / 1\.5px/.test(look.boxShadow), filled: !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(look.backgroundColor) }
      }))
    }
    check('← → on the tabs: the one the keys are on fills, the open one too, and none wears a box', new Set(walked.map((one) => one.tab)).size === 2 && walked.some((one) => one.open) && walked.every((one) => one.tab && one.filled && !one.boxed), JSON.stringify(walked))
  }
  // The same in the dark look and a small window, as a person on a laptop has it: one gem to the Bin, its notice at
  // the foot under the page's words, never on the tab bar.
  await c.size(980, 700); await c.look('dark')
  await main('nuggets')
  const darkFirst = (await readAt(h, page('nuggets'))).rows[0]
  await rowAt(h, page('nuggets'), darkFirst).click({ modifiers: ['Meta'], position: { x: 30, y: 10 } }).catch(() => {})
  await h.waitForTimeout(300); await h.keyboard.press('Backspace'); await h.waitForTimeout(900)
  const darkLane = await h.evaluate(() => {
    const note = document.querySelector('[data-toast]')?.getBoundingClientRect()
    const bar = Math.max(0, ...[...document.querySelectorAll('[data-tabs]')].map((one) => one.getBoundingClientRect().bottom))
    return note ? { top: Math.round(note.top), bottom: Math.round(note.bottom), bar: Math.round(bar), height: innerHeight } : null
  })
  check('Dark look, small window: the notice stands at the foot, not on the tab bar', !!darkLane && darkLane.top > darkLane.bar && darkLane.bottom > darkLane.height / 2, JSON.stringify(darkLane))
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(600)
  // Back to light: every word turns with the page, none left easing out of the old theme's ink after it (white on cream).
  const lagging = await h.evaluate(async () => {
    const root = document.documentElement, frame = () => new Promise((go) => requestAnimationFrame(go))
    const words = [...document.querySelectorAll('button, a, [data-row], [data-row] *, [data-tab] *')].filter((one) => one.checkVisibility()).slice(0, 600)
    const inks = () => words.map((one) => getComputedStyle(one).color)
    localStorage.setItem('theme', 'paper'); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }))
    for (let i = 0; i < 90 && !root.hasAttribute('data-light'); i++) await frame()
    await frame()
    const first = inks()
    await new Promise((go) => setTimeout(go, 600))
    const last = inks()
    const late = words.filter((one, i) => first[i] !== last[i])
    return { words: words.length, light: root.hasAttribute('data-light'), late: late.length, such: late.slice(0, 3).map((one) => one.textContent.trim().slice(0, 24)) }
  })
  check('Dark to light: every word on the page turns with it, none still in the old ink a frame later', lagging.light && lagging.words > 50 && !lagging.late, JSON.stringify(lagging))
  // And the window goes from one look to the other with nothing between that is neither: with the old picture fading out
  // under the new one as it faded in, the window's own backing came through, and the dark brown sidebar flashed mid brown
  // at every change. Read in every frame the window draws, not in a picture taken of it.
  const pane = await c.electron.browserWindow(h)
  await pane.evaluate((w) => {
    globalThis.__turned = []
    w.webContents.beginFrameSubscription(false, (image) => {
      const { width, height } = image.getSize()
      const at = (x, y) => { const b = image.crop({ x: Math.round(x), y: Math.round(y), width: 2, height: 2 }).toBitmap(); return Math.round((b[0] + b[1] + b[2]) / 3) }
      globalThis.__turned.push([at(6, height / 2), at(width - 6, height / 2)])
    })
  })
  const turned = {}
  for (const name of ['dark', 'light', 'dark ', 'light ']) { await c.look(name.trim()); await h.waitForTimeout(300); turned[name] = await pane.evaluate(() => globalThis.__turned.splice(0)) }
  await pane.evaluate((w) => w.webContents.endFrameSubscription())
  const [rested, frames] = [['dark', 'light'].map((name) => turned[name].at(-1)), Object.values(turned).flat()]
  const between = (at) => { const [low, high] = [Math.min(...rested.map((one) => one?.[at] ?? 0)), Math.max(...rested.map((one) => one?.[at] ?? 0))]; return frames.filter((one) => one[at] < low - 8 || one[at] > high + 8).map((one) => one[at]) }
  const strays = [...between(0), ...between(1)]
  check('A change of look goes straight from one to the other: no frame lighter or darker than both', frames.length > 12 && rested.every(Boolean) && !strays.length, JSON.stringify({ frames: frames.length, rested, strays: strays.slice(0, 8) }))
  await c.look('light'); await c.size(1300, 900)
  // A daily ten-minute task's time is every day's together, never "4 h 50 min of 10 min" (13 Dec, "Chip at the wall").
  await main('today')
  // Read on Tasks itself: with Tasks not on show the check found no times and passed on nothing.
  const wallSpent = await h.evaluate(() => document.querySelector('[data-page="today"]') && [...document.querySelectorAll('[data-page="today"] [data-task-spent]')].map((one) => one.textContent.trim()).filter((text) => / of 10 min$/.test(text)))
  check('Tasks: a repeating task\'s time is said in all, not against one day\'s length', !!wallSpent && !wallSpent.length, wallSpent ? wallSpent.join(' / ') : 'Tasks not on show')

  // An everyday user opens an archived note beside the Archive and points at another row: its name stays readable, never
  // squeezed to a few letters by a "Bring back" the open one's head already has (13 Dec: "Floren… [Bring back]").
  await main('archived')
  const archRows = h.locator('[data-page="archived"] [data-archive-row]')
  if (await archRows.count() > 1) {
    await archRows.nth(0).locator('button[data-row]').first().click({ position: { x: 30, y: 10 } }).catch(() => {})
    await h.waitForTimeout(900)
    await archRows.nth(1).hover().catch(() => {})
    await h.waitForTimeout(400)
    const beside = await h.evaluate(() => {
      const row = document.querySelectorAll('[data-page="archived"] [data-archive-row]')[1]
      const back = row?.querySelector('[data-archive-back]')
      const shown = !!back && Number(getComputedStyle(back.closest('span') ?? back).opacity) > 0.5 && back.getBoundingClientRect().width > 0
      const name = row?.querySelector('button[data-row]')
      return { open: !!document.querySelector('[data-archive-open-back]'), shown, room: Math.round(name ? name.clientWidth - parseFloat(getComputedStyle(name).paddingRight) : 0) }
    })
    check('Archive: beside an open note, a row pointed at keeps its name, no squeezing "Bring back" on it', beside.open && !beside.shown, JSON.stringify(beside))
    await h.keyboard.press('Escape'); await h.waitForTimeout(400)
  } else check('Archive: has two rows to open one beside the other', false)

  }

  if (ONLY.has('keys')) {
  // ---------- Every modifier on every click (work list "Hardening 3") ----------
  // A power user's hand on an Inbox row, as each click is documented in the code: plain opens it beside the list and lets
  // the picked go (lib/pick-range.ts); ⌘ puts one row in the pick or takes it out; ⇧ picks a run from the last row
  // clicked; ⌥ opens it to the side, the list around it (home.tsx, the ⌥-click listener); ⇧⌥ opens it over the page
  // (lib/over-page.ts); ⌥⌘ a window of its own (note-list.tsx `face`); ⌃ is a Mac's right-click, the row's menu. Each
  // does its one thing: none throws, opens two things, or leaves a menu up.
  {
    await main('inbox')
    await h.keyboard.press('Escape'); await h.waitForTimeout(200)
    const IN = page('inbox')
    const ids = (await readAt(h, IN, '[data-row][data-id][data-type="capture"]')).rows.slice(0, 4)
    check('Modifiers: the Inbox has four notes to click', ids.length === 4, ids.join(', '))
    if (ids.length === 4) {
      const [r0, r1, r2, r3] = ids
      // Clicked on the row's words, clear of a to-do's tick at its start.
      const press = (id, modifiers = []) => h.locator(`${IN} [data-row][data-id="${id}"]`).first().click({ modifiers, position: { x: 140, y: 12 } }).catch((error) => console.log(`  (click on ${id} with ${modifiers.join('+') || 'nothing'} failed: ${error.message.split('\n')[0]})`))
      const errorsAt = () => c.errors.filter((one) => one.includes('PAGEERROR')).length
      const state = async () => ({
        ...(await h.evaluate((root) => {
          const scope = document.querySelector(root)
          const shown = (sel) => [...(scope?.querySelectorAll(sel) ?? [])].filter((one) => one.getBoundingClientRect().height > 0).map((one) => one.getAttribute('data-id'))
          return {
            open: shown('[data-row][data-open]'), picked: shown('[data-row][data-picked]'),
            panes: document.querySelectorAll('[data-split-area] [data-pane]').length,
            over: !!document.querySelector('[data-over-page]'),
            menus: [...document.querySelectorAll('[role=menu]')].filter((one) => one.getBoundingClientRect().height > 0).length
          }
        }, IN)),
        windows: c.electron.windows().length, errors: errorsAt()
      })
      const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort())
      const base = await state()
      const calm = (s) => s.windows === base.windows && s.errors === base.errors && !s.menus
      await press(r0); await h.waitForTimeout(700)
      let s = await state()
      check('Modifiers: a plain click opens that row alone, beside the list', same(s.open, [r0]) && !s.picked.length && s.panes === base.panes && !s.over && calm(s), JSON.stringify(s))
      await press(r1, ['Meta']); await h.waitForTimeout(500)
      s = await state()
      check('Modifiers: ⌘-click puts that one row in the pick, and opens nothing new', same(s.picked, [r1]) && same(s.open, [r0]) && s.panes === base.panes && !s.over && calm(s), JSON.stringify(s))
      await press(r1, ['Meta']); await h.waitForTimeout(500)
      s = await state()
      check('Modifiers: ⌘-click on it again takes it out of the pick', !s.picked.length && same(s.open, [r0]) && calm(s), JSON.stringify(s))
      await press(r0); await h.waitForTimeout(500)
      await press(r2, ['Shift']); await h.waitForTimeout(500)
      s = await state()
      check('Modifiers: ⇧-click picks the run from the row clicked last to this one', same(s.picked, [r0, r1, r2]) && same(s.open, [r0]) && s.panes === base.panes && !s.over && calm(s), JSON.stringify(s))
      await press(r3); await h.waitForTimeout(700)
      s = await state()
      check('Modifiers: a plain click after a pick lets the picked go and opens the one clicked', same(s.open, [r3]) && !s.picked.length && calm(s), JSON.stringify(s))
      // The same run by keys (the owner, 19 Dec: "would be cool if shift+j or k selected too"): from the open row, ⇧J ⇧J
      // picks it and the two under it, ⇧K takes the last back; ⌫ puts exactly those two in the Bin, ⌘Z brings both
      // back, and Esc lets a keyed pick go (lib/pick-range.ts, ui.tsx `pickStep`).
      await press(r0); await h.waitForTimeout(600)
      await h.keyboard.press('Escape'); await h.waitForTimeout(250)
      for (const key of ['Shift+J', 'Shift+J', 'Shift+K']) (await h.keyboard.press(key), await h.waitForTimeout(250))
      s = await state()
      check('Keys: ⇧J ⇧J ⇧K picks the open row and the one under it, no more', same(s.picked, [r0, r1]) && calm(s), JSON.stringify(s))
      // Every row counted is drawn picked, the open one too, the keyboard's focus still on it (the owner, 19 Dec: "2 selected",
      // the open row grey and only the other yellow, "is it just because its currently open?"): the same fill on both.
      const drawn = await h.evaluate(([root, a, b]) => {
        const scope = document.querySelector(root)
        const fill = (id) => getComputedStyle(scope?.querySelector(`[data-row][data-id="${id}"]`) ?? document.body).backgroundColor
        return { a: fill(a), b: fill(b), said: (/(\d+)\s*selected/.exec(document.body.innerText) ?? [])[1] }
      }, [IN, r0, r1])
      check('Keys: "2 selected", and both rows wear the picked fill, the open one too', drawn.said === '2' && drawn.a === drawn.b && !/rgba\(0, 0, 0, 0\)|transparent/.test(drawn.a), JSON.stringify(drawn))
      await h.keyboard.press('Backspace'); await h.waitForTimeout(900)
      const left = (await readAt(h, IN, '[data-row][data-id][data-type="capture"]')).rows
      check('Keys: ⌫ puts exactly the two picked in the Bin', !left.includes(r0) && !left.includes(r1) && left.includes(r2) && left.includes(r3), left.slice(0, 4).join(', '))
      await h.keyboard.press('Meta+z'); await h.waitForTimeout(1100)
      const back = (await readAt(h, IN, '[data-row][data-id][data-type="capture"]')).rows
      check('Keys: ⌘Z brings both back', back.includes(r0) && back.includes(r1), back.slice(0, 4).join(', '))
      await h.keyboard.press('Shift+J'); await h.waitForTimeout(250)
      const keyed = (await state()).picked.length
      await h.keyboard.press('Escape'); await h.waitForTimeout(300)
      s = await state()
      check('Keys: Esc lets a keyed pick go', keyed === 2 && !s.picked.length && calm(s), JSON.stringify({ keyed, ...s }))
      await press(r0, ['Alt']); await h.waitForTimeout(1200)
      s = await state()
      check('Modifiers: ⌥-click opens it to the side, one pane more, nothing picked, no window', s.panes === base.panes + 1 && !s.picked.length && !s.over && calm(s), JSON.stringify(s))
      // Back to one pane: its tab's ✕, at most three.
      for (let i = 0; i < 3 && (await h.locator('[data-split-area] [data-pane]').count()) > base.panes; i++) {
        await h.locator('[data-split-area] [data-pane]').last().locator('[data-tab-close]').first().click({ force: true }).catch(() => {}); await h.waitForTimeout(700)
      }
      await main('inbox')
      await press(r1, ['Shift', 'Alt']); await h.waitForTimeout(1200)
      s = await state()
      check('Modifiers: ⇧⌥-click opens it over the page, the Inbox still under it, nothing picked', s.over && s.panes === base.panes && !s.picked.length && calm(s), JSON.stringify(s))
      for (let i = 0; i < 3 && (await h.locator('[data-over-page]').count()); i++) { await h.keyboard.press('Escape'); await h.waitForTimeout(400) }
      // Esc puts it away, Vim on too (the owner's setup): one leaves Insert, the next, in Normal, closes the panel.
      check('Modifiers: Esc puts the panel over the page away, with Vim on too', !(await h.locator('[data-over-page]').count()))
      await main('inbox')
      const openBefore = (await state()).open
      await press(r2, ['Control']); await h.waitForTimeout(700)
      s = await state()
      const lines = await menu(h)
      check('Modifiers: ⌃-click is a right-click, the row\'s menu, and opens nothing', s.menus === 1 && lines.some((one) => /to the Bin/.test(one)) && same(s.open, openBefore) && !s.picked.length && !s.over && s.panes === base.panes && s.windows === base.windows && s.errors === base.errors, JSON.stringify({ ...s, openBefore, lines: lines.slice(0, 6) }))
      await h.keyboard.press('Escape'); await h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {}); await h.waitForTimeout(250)
      check('Modifiers: Escape puts the ⌃-click menu away, no menu left up', !(await state()).menus)
      const windowsBefore = new Set(c.electron.windows())
      await press(r1, ['Meta', 'Alt']); await h.waitForTimeout(1500)
      s = await state()
      const fresh = c.electron.windows().filter((one) => !windowsBefore.has(one))
      check('Modifiers: ⌥⌘-click opens one window of its own, and nothing in this one', fresh.length === 1 && s.windows === base.windows + 1 && s.panes === base.panes && !s.over && !s.picked.length && !s.menus && s.errors === base.errors, JSON.stringify({ ...s, fresh: fresh.map((one) => one.url().split('?')[1] ?? one.url()) }))
      // That window closed again, as a person closes it.
      for (const one of fresh) await one.close().catch(() => {})
      await h.waitForTimeout(500)
      check('Modifiers: no click threw an error on the page', errorsAt() === base.errors, c.errors.filter((one) => one.includes('PAGEERROR')).slice(base.errors).join(' | '))
    }
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  }

  // ---------- A power user writing in an Inbox note moves on to the next without the mouse ----------
  // The owner, 19 Dec: "what do you think about ctrl+opt+j to focus back onto the list so i can continue moving down".
  // In a note, a word typed, ⌃⌥J opens the next one and leaves the keyboard on its row in the list (the focus on that row,
  // no longer in the words); J goes on to the row after; ↵ opens that one; ↵ again on its row puts the caret in its words
  // (ui.tsx: Stepper and useListKeys, shared by every list with a page beside it).
  {
    await main('inbox')
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    const IN = page('inbox')
    const ids = (await readAt(h, IN, '[data-row][data-id][data-type="capture"]')).rows
    const where = () => h.evaluate((root) => {
      const pane = [...document.querySelectorAll('.note-pane[data-open]')].find((one) => one.getBoundingClientRect().width > 0)
      const held = document.activeElement
      const row = held?.closest?.('[data-row][data-id]')
      return {
        open: pane?.getAttribute('data-open') ?? null,
        step: document.querySelector('[data-stepper]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
        row: row && document.querySelector(root)?.contains(row) && !row.closest('.note-pane') ? row.getAttribute('data-id') : null,
        cursor: document.querySelector(`${root} [data-row][data-cursor]`)?.getAttribute('data-id') ?? null,
        inWords: !!held?.closest?.('.note-pane .ProseMirror'),
        inOpen: !!(pane && held && pane.contains(held))
      }
    }, IN)
    if (ids.length >= 4) {
      await rowAt(h, IN, ids[0]).click({ position: { x: 140, y: 12 } }); await h.waitForTimeout(800)
      await h.locator('.note-pane[data-open] .tiptap.ProseMirror').first().click({ position: { x: 30, y: 12 } }); await h.waitForTimeout(250)
      // ⌘→ to the line's end, as on a Mac: End there scrolls the page and leaves the caret where it was, as in every
      // Mac app, and the word went in at the line's start ("tideWhich AI flies the ship…").
      await h.keyboard.press('Meta+ArrowRight'); await h.keyboard.type(' tide'); await h.waitForTimeout(300)
      const typing = await where()
      const line = await h.evaluate(() => [...document.querySelectorAll('.note-pane[data-open] .tiptap.ProseMirror')].find((one) => one.getBoundingClientRect().width > 0)?.firstElementChild?.textContent ?? '')
      check('⌃⌥J: the first Inbox note is open and the caret is in its words', typing.open === ids[0] && typing.inWords, JSON.stringify(typing))
      check('⌃⌥J: the word typed went on the end of the line clicked', / tide$/.test(line), line)
      await h.keyboard.press('Control+Alt+KeyJ'); await h.waitForTimeout(900)
      const next = await where()
      const at = Number((next.step.match(/(\d+)\s*\//) ?? [])[1])
      const was = Number((typing.step.match(/(\d+)\s*\//) ?? [])[1])
      check('⌃⌥J: from inside the note, the next note opens and the keyboard is on its row in the list, out of the words',
        !!next.open && next.open !== ids[0] && at === was + 1 && next.row === next.open && next.cursor === next.open && !next.inWords, JSON.stringify({ typing, next }))
      await h.keyboard.press('j'); await h.waitForTimeout(400)
      const moved = await where()
      check('⌃⌥J then J: the keyboard goes on to the row after, the focus with it, the note still open, nothing typed',
        !!moved.cursor && moved.cursor !== next.open && moved.row === moved.cursor && moved.open === next.open && !moved.inWords, JSON.stringify(moved))
      await h.keyboard.press('Enter'); await h.waitForTimeout(800)
      const opened = await where()
      check('⌃⌥J, J, ↵: the row the keyboard is on opens beside the list', opened.open === moved.cursor && opened.row === moved.cursor, JSON.stringify(opened))
      await h.keyboard.press('Enter'); await h.waitForTimeout(400)
      const into = await where()
      check('↵ on the open note\'s row puts the caret back in its words', into.open === moved.cursor && into.inWords && into.inOpen, JSON.stringify(into))
    } else check('⌃⌥J: the Inbox has four notes to walk', false, ids.join(', '))
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  }

  // ---------- ⌫ on picked rows, watched: one glide, out and back ----------
  // The owner, 19 Dec: "fram drpping when backspace deleting multiple notes". The picked rows stood lit, then left an
  // empty gap four rows tall, and the rows under it jumped up in one frame; ⌘Z put them back at once. Now they fade as
  // their places fold, the row under them gliding up into the first one's place, and ⌘Z is the same backwards. Read on
  // every frame the window draws, for 600 ms: the row under them moves one way only, no frame is dropped while it moves
  // (none drawn more than 50 ms after the last), no step between two frames is longer than the glide's own curve takes
  // in that time (lib/room.ts: ROOM_MS 220 on cubic-bezier(0.42, 0, 0.58, 1), whose steepest pace is 1.72 times its
  // even pace), it never stands under more than half a row of empty room, and no long task on the page runs while it
  // moves. A fixed "a third of a row" per read cannot hold for three rows: closing 165 px on that curve, a perfect glide
  // steps 42 px in a 33 ms read (⌘Z's clean run, 19 Dec, with no long task at all). Three notes in the Inbox, then two
  // tasks on Today (a task's place folds the same way, its tree lines with it).
  const ROOM_MS = 220, STEEPEST = 1.72
  const glideWalk = async (name, pageId, ROW, n, more = null) => {
    await main(pageId)
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    const IN = page(pageId)
    // Rows one under another in one list, each place right after the last (no heading or subtask between): the one
    // above, the ones to pick, the one under them. Looked for down the whole list, then wheeled to as a person does
    // until all of them stand in the window (Today opens on its three, a heading and a task's subtasks between them).
    const find = () => h.evaluate(([root, ROW, size]) => {
      const unit = (row) => row.closest('[data-index]') ?? row
      const rows = [...(document.querySelector(root)?.querySelectorAll(ROW) ?? [])].filter((one) => !one.dataset.subtaskOf && one.getBoundingClientRect().height > 0)
      for (let at = 0; at + size <= rows.length; at++) {
        const take = rows.slice(at, at + size)
        if (take.every((one, i) => i === 0 || unit(take[i - 1]).nextElementSibling === unit(one))) {
          const top = unit(take[0]).getBoundingClientRect().top, bottom = unit(take.at(-1)).getBoundingClientRect().bottom
          const box = document.querySelector(root)?.getBoundingClientRect()
          return { ids: take.map((one) => one.dataset.id), top, bottom, low: innerHeight - 160, x: box ? box.left + box.width / 2 : innerWidth / 2 }
        }
      }
      return { ids: [], top: 0, bottom: 0, low: innerHeight - 160, x: innerWidth / 2 }
    }, [IN, ROW, n + 2])
    let found = await find()
    // Too few rows together on the page, as the book stands today: a person adds the rows they mean to try it on first.
    for (let i = 0; more && i < n + 2 && !found.ids.length; i++) (await more(i), (found = await find()))
    for (let turn = 0; turn < 8 && found.ids.length && (found.bottom > found.low || found.top < 120); turn++) {
      await h.mouse.move(found.x, Math.round(found.low / 2))
      await h.mouse.wheel(0, Math.round(found.bottom > found.low ? found.bottom - found.low + 40 : found.top - 160))
      await h.waitForTimeout(500)
      found = await find()
    }
    const run = found.bottom <= found.low && found.top >= 120 ? found.ids : []
    check(`Glide, ${name}: ${n + 2} rows one under another, wheeled into view, to try ⌫ on`, run.length === n + 2, JSON.stringify(found))
    if (run.length !== n + 2) return
    const [above, ...rest] = run
    const under = rest.pop()
    const picks = rest
    for (const id of picks) { await h.locator(`${IN} ${ROW}[data-id="${id}"]`).first().click({ modifiers: ['Meta'], position: { x: 140, y: 12 } }); await h.waitForTimeout(250) }
    const picked = await h.evaluate(([root, ROW, ids]) => ids.filter((id) => { const row = document.querySelector(`${root} ${ROW}[data-id="${id}"]`); return !!row && (row.matches('[data-picked], .mf-picked') || !!row.querySelector('[data-picked], .mf-picked')) }), [IN, ROW, picks])
    check(`Glide, ${name}: ⌘-click picks the ${n}`, picked.length === n, picked.join(', '))
    // Read in the page from the key's own moment, on every frame: where the row under them stands, how much room is
    // empty above it (from the row above's foot, less what the picked rows still fill), and every long task with its
    // time. Capped at 600 ms.
    const watch = () => h.evaluate(([root, ROW, above, picks, under]) => new Promise((done) => {
      const unit = (id) => { const row = document.querySelector(`${root} ${ROW}[data-id="${id}"]`); return row?.closest('[data-index]') ?? row }
      const long = []
      const seen = new PerformanceObserver((list) => { for (const one of list.getEntries()) long.push({ at: one.startTime, ms: one.duration }) })
      try { seen.observe({ type: 'longtask', buffered: false }) } catch {}
      // Each frame that took over 50 ms, with what ran in it (Chromium's long animation frames): the scripts by name and
      // where they came from, and how long the page's own styles and layout took, so a dropped frame says its cause.
      const slow = []
      const frames = new PerformanceObserver((list) => {
        for (const one of list.getEntries()) slow.push({ at: Math.round(one.startTime), ms: Math.round(one.duration), layout: Math.round(one.startTime + one.duration - (one.styleAndLayoutStart || one.startTime + one.duration)), blocking: Math.round(one.blockingDuration ?? 0),
          scripts: (one.scripts ?? []).map((run) => `${run.invoker || run.invokerType} ${run.sourceFunctionName || '?'} ${String(run.sourceURL ?? '').split('/').pop()}:${run.sourceCharPosition ?? ''} ${Math.round(run.duration)}ms (layout forced ${Math.round(run.forcedStyleAndLayoutDuration ?? 0)}ms)`) })
      })
      try { frames.observe({ type: 'long-animation-frame', buffered: false }) } catch {}
      const reads = []
      const start = performance.now()
      const read = (now) => {
        const top = unit(above)?.getBoundingClientRect(), low = unit(under)?.getBoundingClientRect()
        const filled = picks.reduce((sum, id) => sum + (unit(id)?.getBoundingClientRect().height ?? 0), 0)
        // The row under them is read from the row above's foot: at the end of its page's scroll the page cannot keep its
        // place as the list gets shorter, so the rows above slide down onto the gap and the row under them stays where it
        // stood (Today, 19 Dec round 3: the row under them stayed put after ⌫ and stood two rows lower after ⌘Z, both in one smooth glide; `scroll` says it). What closes is the room between the two.
        // The row above is read as it stands too, so a slide of the whole list is judged as a glide as well.
        const box = document.querySelector(root)?.querySelector('[data-page-scroll]')
        if (top && low) reads.push({ at: now, under: Math.round((low.top - top.bottom) * 10) / 10, above: Math.round(top.top * 10) / 10, empty: Math.round(low.top - top.bottom - filled), row: low.height, scroll: box ? Math.round(box.scrollTop) : null })
        if (now - start < 600) requestAnimationFrame(read)
        else (seen.disconnect(), frames.disconnect(), done({ reads, long, slow, row: low?.height ?? 0 }))
      }
      requestAnimationFrame(read)
    }), [IN, ROW, above, picks, under])
    const judge = (what, got, way, end) => {
      const tops = got.reads.map((one) => one.under)
      const steps = tops.slice(1).map((one, at) => ({ by: one - tops[at], ms: got.reads[at + 1].at - got.reads[at].at, from: got.reads[at].at }))
      const oneWay = steps.every((one) => (way < 0 ? one.by <= 0.5 : one.by >= -0.5))
      const moving = steps.filter((one) => Math.abs(one.by) > 0.5)
      // While it moves: from the frame before its first step to its last one.
      const from = moving.length ? moving[0].from : 0, to = moving.length ? moving.at(-1).from + moving.at(-1).ms : 0
      const far = Math.abs((tops[0] ?? end) - end)
      const pace = (far * STEEPEST) / ROOM_MS
      const jumps = moving.filter((one) => Math.abs(one.by) > pace * one.ms * 1.25 + 1).map((one) => `${Math.round(Math.abs(one.by))}px in ${Math.round(one.ms)}ms`)
      // The row above, where the list slides as a whole: on the same curve, never a jump at the write.
      const highs = got.reads.map((one) => one.above)
      const slid = Math.abs(highs.at(-1) - highs[0])
      const abovePace = (slid * STEEPEST) / ROOM_MS
      // Judged over two reads: this read and the motion's own step run in either order in a frame, so one read can hold a
      // whole motion frame's step in a 10 ms gap between reads. Today's strip, 94 px on the curve, stepped 12 px in 10 ms
      // twice on out-m6 (19 Dec): one 17 ms frame at the curve's steepest (12.3 px), not a second thing moving. A real
      // jump, the strip gone in one frame, is still 94 px in some 27 ms, far past this.
      for (let at = 1; at < highs.length; at++) {
        const from = Math.max(0, at - 2), by = highs[at] - highs[from], ms = got.reads[at].at - got.reads[from].at
        if (Math.abs(by) > 0.5 && Math.abs(by) > abovePace * ms * 1.25 + 1) jumps.push(`above: ${Math.round(Math.abs(by))}px in ${Math.round(ms)}ms`)
      }
      const dropped = steps.filter((one) => one.from >= from && one.from < to && one.ms > 50).map((one) => Math.round(one.ms))
      const during = got.long.filter((one) => one.at < to && one.at + one.ms > from).map((one) => Math.round(one.ms))
      const emptiest = Math.max(0, ...got.reads.map((one) => one.empty))
      const landed = Math.abs(tops.at(-1) - end) <= 2
      check(`Glide, ${name}: ${what}, the row under them glides one way on its curve, no frame dropped or long task while it moves, never under over half a row of empty room, and ends in place`,
        got.reads.length >= 15 && moving.length >= 5 && oneWay && !jumps.length && !dropped.length && !during.length && emptiest <= got.row / 2 && landed,
        JSON.stringify({ frames: got.reads.length, moving: moving.length, oneWay, jumps, dropped, during, emptiest, row: Math.round(got.row), end: Math.round(end), last: tops.at(-1), slid: Math.round(slid), scroll: [got.reads[0]?.scroll, got.reads.at(-1)?.scroll] }))
      // Said, not judged: what ran long on the page before or after the motion (the write, the lists read again).
      console.log(`  ${name}, ${what}: long tasks in its 600 ms: ${got.long.length ? got.long.map((one) => `${Math.round(one.ms)} ms at ${Math.round(one.at - (got.reads[0]?.at ?? 0))} ms`).join(', ') : 'none'}`)
      for (const one of got.slow ?? []) console.log(`    slow frame ${one.ms} ms at ${Math.round(one.at - (got.reads[0]?.at ?? 0))} ms (styles and layout ${one.layout} ms): ${one.scripts.join(' | ') || 'no script'}`)
    }
    const topOf = (id) => h.evaluate(([root, ROW, id]) => { const row = document.querySelector(`${root} ${ROW}[data-id="${id}"]`); return (row?.closest('[data-index]') ?? row)?.getBoundingClientRect().top }, [IN, ROW, id])
    // Where the row under them ends, read from the row above's foot (see `watch`): in the first one's place after ⌫, and
    // back in its own after ⌘Z.
    const aboveFoot = await h.evaluate(([root, ROW, id]) => { const row = document.querySelector(`${root} ${ROW}[data-id="${id}"]`); return (row?.closest('[data-index]') ?? row)?.getBoundingClientRect().bottom }, [IN, ROW, above])
    const firstTop = (await topOf(picks[0])) - aboveFoot
    const underTop = (await topOf(under)) - aboveFoot
    // The run's own pictures wait while the glide is timed: one holds the window's thread, and would count as a dropped frame.
    await c.holdFrames(true)
    const out = watch()
    await h.keyboard.press('Backspace')
    judge(`⌫ on ${n} picked`, await out, -1, firstTop)
    await c.holdFrames(false)
    await h.waitForTimeout(900)
    const gone = await h.evaluate(([root, ROW, ids]) => ids.filter((id) => document.querySelector(`${root} ${ROW}[data-id="${id}"]`)), [IN, ROW, picks])
    check(`Glide, ${name}: the ${n} are gone from the list after ⌫`, !gone.length, gone.join(', '))
    await c.holdFrames(true)
    const back = watch()
    await h.keyboard.press('Meta+z')
    judge('⌘Z after it', await back, 1, underTop)
    await c.holdFrames(false)
    await h.waitForTimeout(900)
    const again = await h.evaluate(([root, ROW, ids]) => ids.filter((id) => document.querySelector(`${root} ${ROW}[data-id="${id}"]`)?.getBoundingClientRect().height), [IN, ROW, picks])
    check(`Glide, ${name}: ⌘Z puts all ${n} back in their places`, again.length === n, again.join(', '))
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  }
  await glideWalk('Inbox notes', 'inbox', '[data-row][data-type="capture"]', 3)
  // Today's own list runs to four rows together only while the example book's “Rewatch Django Unchained on Saturday
  // 8pm” is still ahead: laid down on a Saturday before 8pm it is today's, any other time it is a week off and Today
  // holds three (the main line's run, Saturday 23:06). So the power user types in the tasks they then clear with ⌫.
  await glideWalk('Today\'s tasks', 'today', '[data-task-row]', 2, async (i) => {
    await h.getByPlaceholder(/^Add a task/).first().click(); await h.keyboard.type(['Water the ferns', 'Post the letter to Lyra', 'Wind the clock', 'Oil the bike chain'][i]); await h.keyboard.press('Enter'); await h.waitForTimeout(900)
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  })
  // Back on the Inbox after all that, an everyday user wheels down a list that runs past the window's foot: the page
  // scrolls. The owner, 19 Dec, "why cant i scroll here anymore": the list stood in a box that draws no box of its own
  // (display: contents), the page read its end as the line above the list, called it a fit and held it still.
  {
    await main('inbox')
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    const IN = page('inbox')
    const at = (pick) => h.evaluate(([root, pick]) => {
      const box = document.querySelector(root)?.querySelector('[data-page-scroll]')
      const rows = [...(document.querySelector(root)?.querySelectorAll('[data-row]') ?? [])]
      const low = Math.max(0, ...rows.map((one) => one.getBoundingClientRect().bottom))
      if (pick && box) { const r = box.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
      return box ? { top: box.scrollTop, held: box.hasAttribute('data-scroll-held'), past: low > box.getBoundingClientRect().bottom || box.scrollHeight > box.clientHeight + 200 } : null
    }, [IN, pick])
    const spot = await at(true)
    const before = await at(false)
    if (spot) { await h.mouse.move(spot.x, spot.y); for (let i = 0; i < 4; i++) { await h.mouse.wheel(0, 300); await h.waitForTimeout(120) } }
    await h.waitForTimeout(700)
    const after = await at(false)
    check('Inbox: after ⌫ and ⌘Z, a list running past the window\'s foot scrolls down with the wheel and is not held still',
      !!before?.past && !after?.held && after.top > before.top + 50, JSON.stringify({ before, after }))
  }

  // An everyday user carries an Inbox row down its grouped list, past its own group's end, toward the next group's heading
  // and onto that group's first row (the owner, 20 Dec: a Note carried in the Inbox grouped by kind drew the line through
  // the “Quotes 4” heading, and the list offered to put a Note among Quotes). The line never lies on a heading's words,
  // and let go among another group's rows the row stays in its own group.
  {
    await main('inbox')
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    const IN = page('inbox')
    const pair = () => h.evaluate((root) => {
      const list = document.querySelector(root)
      if (!list) return null
      const shown = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top > 90 && r.bottom < innerHeight - 90 }
      const heads = [...list.querySelectorAll('[data-island-head], [data-group-head]')]
      const rows = [...list.querySelectorAll('[data-row][data-id]')].filter((one) => one.getBoundingClientRect().height > 0)
      const groupOf = (row) => { const island = row.closest('[data-island]'); if (island) return island.dataset.island; let name = null; for (const head of heads) if (head.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) name = head.dataset.islandHead ?? head.dataset.groupHead; return name }
      for (let at = 1; at < heads.length; at++) {
        const head = heads[at], name = head.dataset.islandHead ?? head.dataset.groupHead
        const before = rows.filter((one) => head.compareDocumentPosition(one) & Node.DOCUMENT_POSITION_PRECEDING)
        const after = rows.filter((one) => groupOf(one) === name)
        const last = before.at(-1), first = after[0]
        if (!last || !first || groupOf(last) === name) continue
        const r = last.getBoundingClientRect(), hh = head.getBoundingClientRect(), f = first.getBoundingClientRect()
        return { id: last.dataset.id, from: groupOf(last), to: name, x: r.left + Math.min(160, r.width / 2), y: r.top + r.height / 2, headY: hh.top + hh.height / 2, firstY: f.top + f.height / 2, seen: shown(last) && shown(first) }
      }
      return null
    }, IN)
    let at = await pair()
    for (let turn = 0; turn < 6 && at && !at.seen; turn++) {
      await h.mouse.move(at.x, 300); await h.mouse.wheel(0, Math.round(at.y - 260)); await h.waitForTimeout(500)
      at = await pair()
    }
    check('Grouped Inbox: a row at the end of one group with the next group under it, both in view', !!at?.seen, JSON.stringify(at))
    if (at?.seen) {
      // Every drop line on show, against the words of every heading: none may lie on them.
      const crossing = () => h.evaluate((root) => {
        const lines = [...document.querySelectorAll('[data-drop-line]')].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0)
        const words = [...(document.querySelector(root)?.querySelectorAll('[data-island-head] span, [data-group-head]') ?? [])].map((one) => one.getBoundingClientRect()).filter((r) => r.height > 0)
        return lines.filter((l) => words.some((w) => l.bottom > w.top && l.top < w.bottom && l.right > w.left && l.left < w.right)).map((l) => Math.round(l.top))
      }, IN)
      await h.mouse.move(at.x, at.y); await h.mouse.down()
      const through = []
      for (const [y, rest] of [[at.y + 20, 250], [at.headY, 400], [at.firstY, 400]]) {
        for (let i = 1; i <= 6; i++) { await h.mouse.move(at.x, at.y + ((y - at.y) * i) / 6); await h.waitForTimeout(30) }
        at.y = y
        await h.waitForTimeout(rest)
        through.push(...(await crossing()))
      }
      await h.mouse.up(); await h.waitForTimeout(900)
      const now = await h.evaluate(([root, id]) => { const row = document.querySelector(`${root} [data-row][data-id="${id}"]`); const island = row?.closest('[data-island]'); if (island) return island.dataset.island; let name = null; for (const head of document.querySelector(root)?.querySelectorAll('[data-island-head], [data-group-head]') ?? []) if (row && head.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) name = head.dataset.islandHead ?? head.dataset.groupHead; return name }, [IN, at.id])
      check('Grouped Inbox: carried toward the next group, the drop line never lies on a heading\'s words', !through.length, JSON.stringify({ through, from: at.from, to: at.to }))
      check('Grouped Inbox: let go among the next group\'s rows, the row stays in its own group', now === at.from, JSON.stringify({ now, from: at.from, to: at.to }))
      await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    }
  }

  // Quick capture's lists: its Inbox, and Saved.
  await boxUp()
  await box.waitForTimeout(900)
  await surface('Quick capture Inbox', box, 'body', async () => { await boxUp(); await box.waitForTimeout(600); await box.evaluate(() => document.activeElement?.blur?.()); await box.keyboard.press('Control+1'); await box.waitForTimeout(500) }, { rows: '[data-row][data-id]', emptied: true })
  await surface('Quick capture Saved', box, 'body', async () => { await boxUp(); await box.waitForTimeout(600); await box.evaluate(() => document.activeElement?.blur?.()); await box.keyboard.press('Control+4'); await box.waitForTimeout(700) }, { rows: '[data-row][data-id]' })

  // Back in the main window, as a person clicks into it.
  await mainUp()

  // The Queue: the same gestures, but what leaves only leaves the queue, never for the Bin.
  const gems = (await v('gems')).filter((one) => !one.archivedAt).slice(0, 4)
  await v('queue:add', gems.map((one) => one.id), false)
  await main('queue')
  const Q = page('queue')
  let q = await readAt(h, Q)
  const queued = q.rows.length
  check('Queue: has rows to try', queued >= 3, `${queued} rows`)
  // Reached by keys, a row's words fill with the row, never a square box drawn inside it (13 Dec gate, gestures f42).
  const ring = await h.evaluate((Q) => {
    const open = document.querySelector(`${Q} [data-queue-row] button`)
    open?.focus({ focusVisible: true })
    const css = open && getComputedStyle(open)
    const said = css ? { outline: `${css.outlineStyle} ${css.outlineWidth}`, focused: open.matches(':focus-visible') } : null
    open?.blur()
    return said
  }, Q)
  check('Queue: a row\'s words reached by keys wear no box inside the row', !!ring && ring.focused && /^none/.test(ring.outline), JSON.stringify(ring))
  await h.locator(`${Q} [data-queue-row] button`).first().click({ modifiers: ['Meta'] })
  await h.waitForTimeout(300)
  q = await readAt(h, Q)
  check('Queue: ⌘-click picks one', q.picked === 1, `${q.picked} picked`)
  await h.locator(`${Q} [data-queue-row]`).nth(2).locator('button').first().click({ modifiers: ['Shift'] })
  await h.waitForTimeout(300)
  q = await readAt(h, Q)
  check('Queue: ⇧-click picks the run to it', q.picked === 3 && (await readAt(h, Q)).rows.length === queued && !(await h.evaluate(() => !!document.querySelector('[role="dialog"][aria-label="Reading"]'))), `${q.picked} picked`)
  // Let go, the line's count says the rows there from the first frame: "3 selected" rolling down under "to read" read
  // "3 to read" over four rows (13 Dec frames).
  await h.keyboard.press('Escape')
  const countSaid = []
  for (let i = 0; i < 8; i++) (countSaid.push(await h.evaluate((Q) => document.querySelector(`${Q} [data-list-count]`)?.textContent?.trim() ?? '', Q)), await h.waitForTimeout(60))
  check('Queue: let go, the count says every row "to read" at once, never the picked number', countSaid.some((one) => /to read/.test(one)) && countSaid.filter((one) => /to read/.test(one)).every((one) => one === `${queued} to read`), countSaid.join(' | '))
  check('Queue: Esc clears the selection', !(await readAt(h, Q)).picked)
  await h.keyboard.press('Meta+a'); await h.waitForTimeout(400)
  q = await readAt(h, Q)
  const taken = q.rows
  check('Queue: ⌘A picks every one and says what ⌫ does', q.picked === queued && /selected: ⌫ takes them out of the queue/.test(q.toast), `${q.picked}; “${q.toast}”`)
  await h.locator(`${Q} [data-queue-row]`).first().click({ button: 'right', position: { x: 30, y: 10 } })
  await h.waitForTimeout(400)
  const qLines = await menu(h)
  check('Queue: right-click on the picked rows counts them and says the queue, not the Bin', qLines.some((one) => new RegExp(`^(Take ${queued} out of the queue|Remove ${queued} from queue)`).test(one)) && !qLines.some((one) => /Bin/.test(one)), qLines.join(' / '))
  await h.keyboard.press('Escape'); await h.waitForTimeout(250)
  check('Queue: closing the menu keeps the selection', (await readAt(h, Q)).picked === queued)
  // What ⌘C copies is caught in the page, never through the Mac's clipboard: it is the user's (this line emptied it on
  // every run, 15 Nov 2026). The page's own writeText is stood in for while ⌘C is pressed, then given back.
  await h.evaluate(() => { window.__copied = ''; Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async (text) => void (window.__copied = String(text)) }) })
  await h.keyboard.press('Meta+c'); await h.waitForTimeout(400)
  const copied = await h.evaluate(() => (delete navigator.clipboard.writeText, window.__copied))
  check('Queue: ⌘C copies their names, one to a line', copied.split('\n').length === queued, JSON.stringify(copied.slice(0, 80)))
  // Every frame from ⌫ to past ⌘Z: Read's rows stay inside Read's own box. Moved as a whole by Up next emptying and
  // filling above them, they flew over Up next's rows while Read stood empty with "Clear all from Read" over them (13 Dec).
  await h.evaluate(() => {
    const watch = (window.__readWatch = { frames: 0, out: '' })
    const t0 = performance.now()
    const step = () => {
      watch.frames++
      for (const row of document.querySelectorAll('[data-read-row]')) {
        const box = row.closest('[data-read-box]')?.getBoundingClientRect(), at = row.getBoundingClientRect()
        if (box && at.height && (at.top < box.top - 2 || at.bottom > box.bottom + 2) && !watch.out) watch.out = `a Read row at ${Math.round(at.top)}, its box ${Math.round(box.top)} to ${Math.round(box.bottom)}`
      }
      if (performance.now() - t0 < 4000) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
  await h.keyboard.press('Backspace')
  await h.waitForTimeout(900)
  q = await readAt(h, Q)
  const still = (await v('gems')).filter((one) => gems.some((gem) => gem.id === one.id)).length
  // None of them left (an emptied queue may show its example rows, "example:…", as any empty list does in a real book).
  check('Queue: ⌫ takes them out of the queue, said, and the gems stay', !q.rows.some((id) => taken.includes(id)) && /out of the queue/.test(q.toast) && /Undo/.test(q.toast) && still === gems.length, `${q.rows.length} left; “${q.toast}”; ${still} of ${gems.length} gems`)
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(1100)
  check('Queue: ⌘Z puts them back in the queue', (await readAt(h, Q)).rows.length === queued)
  await h.waitForTimeout(2100)
  const readWatch = await h.evaluate(() => window.__readWatch)
  check('Queue: Read\'s rows never leave Read\'s box as Up next empties and fills above them', readWatch.frames > 10 && !readWatch.out, `${readWatch.frames} frames; ${readWatch.out}`)
  table.push(['Queue', `picked ${queued}, menu ${qLines.slice(0, 3).join(' / ')}`])

  // A person takes the first one out of the queue and moves straight on to the Inbox: the Queue's notice goes with the
  // Queue (13 Dec: "Paragraph deleted Undo" sat over Settings' rows, a lookup's error over the next page's).
  await h.locator(`${Q} [data-queue-row] button`).first().click({ modifiers: ['Meta'] })
  await h.waitForTimeout(250)
  await h.keyboard.press('Backspace')
  await h.waitForTimeout(500)
  const queueSaid = await toastNow()
  stale.length = 0
  // Inbox zero is for real exits only. Emptied into the Bin: the quiet page, and its ⌘Z still
  // works once the notice has gone. Emptied by resolving every one: Inbox zero.
  await main('inbox')
  check('Moving to another page, the notice from the page before goes with it', !!queueSaid && !stale.length, `before: “${queueSaid}”; ${stale.join('; ') || 'gone'}`)
  const I = page('inbox')
  // A power user opens a word from the Inbox and reads its page's “…” (the owner's note menus, 19 Dec, "all good now"):
  // an Inbox item is not settled, so it has only “What it is” (“Kind”, naming Term on its row, standing bare as a group of
  // one line never has a heading) and “Where it goes”
  // (“Move to Writing” with W, “Move to folder in Writing…”, “Add to a question as a clue…”), the Bin last; no Remember,
  // Favorites, lock, Open in or Export ("why would i have the option to keep an inbox item i may delete, as a gem?").
  // P on its row is refused and says to move it to Writing first; W, the key its “Move to Writing” shows, moves it to
  // Writing (↵ opens a row), and ⌘Z puts it back.
  {
    // One on show in the list (grouped by kind, each kind shows a few), as a person would pick it.
    const onShow = (await readAt(h, I, '[data-row][data-id]')).rows
    const word = (await h.evaluate(() => window.api.captures.list())).find((one) => one.status === 'open' && one.kind === 'word' && !one.archivedAt && !one.rememberedAt && onShow.includes(one.id))
    await h.locator(`${I} [data-row][data-id="${word?.id}"]`).first().click({ position: { x: 140, y: 12 } }).catch(() => {}); await h.waitForTimeout(900)
    await h.locator(`[data-open="${word?.id}"] [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {})
    await h.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {}); await h.waitForTimeout(300)
    const more = await h.evaluate(() => ({
      groups: [...document.querySelectorAll('[role=menu] [data-menu-group]')].map((one) => one.dataset.menuGroup),
      lines: [...document.querySelectorAll('[role=menu] [data-menu-line]')].map((one) => one.dataset.menuLine),
      kindNow: [...document.querySelectorAll('[data-open] [data-kind-property]')].find((one) => one.checkVisibility())?.textContent.trim() ?? '',
      writingKey: document.querySelector('[role=menu] [data-menu-line="Move to Writing"] [data-slot$=shortcut]')?.textContent.trim() ?? ''
    }))
    await h.keyboard.press('Escape'); await h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {})
    const WHERE = ['Move to Writing', 'Move to folder in Writing…', 'Add to a question as a clue…']
    check('Inbox: a word\'s page says it is a Term, first of its properties, and its “…” has only “Where it goes” (Move to Writing, Move to folder in Writing…, Add to a question as a clue…), with no Remember, Favorites, lock, Open in, Export or “Make it”',
      !!word && JSON.stringify(more.groups.filter((one) => /^(What it is|Where it goes|This note|Make it|Mark it|Study and questions|Open and look|Keep a copy)$/.test(one))) === JSON.stringify(['Where it goes']) && !more.lines.includes('Kind') && more.kindNow === 'Term'
        && WHERE.every((one) => more.lines.includes(one))
        && !more.lines.some((one) => /^(Remember|Stop remembering|Add to Favorites|Lock this note|Export|Date it|Open in|Make it|A clue to a question|Keep as a permanent note|Make study cards)/.test(one)), JSON.stringify({ word: word?.label, ...more }))
    // P on the word's row in the list: refused, still in the Inbox, not remembered.
    await h.evaluate(() => document.activeElement?.blur?.())
    await h.keyboard.press('p'); await h.waitForTimeout(900)
    const refused = await h.evaluate(() => /Move it to Writing first/.test([...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' ')))
    const unmarked = await h.evaluate((id) => window.api.captures.get(id), word?.id)
    const stillListed = (await readAt(h, I, '[data-row][data-id]')).rows.includes(word?.id)
    check('Inbox: P on its row is refused, saying to move it to Writing first; the word stays in the Inbox, not remembered',
      refused && !unmarked?.rememberedAt && unmarked?.status === 'open' && stillListed, JSON.stringify({ refused, rememberedAt: unmarked?.rememberedAt, status: unmarked?.status, stillListed }))
    // W on the same row, the key its “Move to Writing” shows: out of the Inbox, into Writing.
    await h.locator(`${I} [data-row][data-id="${word?.id}"]`).first().click({ position: { x: 140, y: 12 } }).catch(() => {}); await h.waitForTimeout(500)
    await h.evaluate(() => document.activeElement?.blur?.())
    await h.keyboard.press((more.writingKey || 'w').toLowerCase()); await h.waitForTimeout(1000)
    const kept = await h.evaluate((id) => window.api.captures.get(id), word?.id)
    check('Inbox: the key beside “Move to Writing” is W, and W on its row moves it to Writing', more.writingKey === 'W' && kept?.status === 'filed',
      JSON.stringify({ key: more.writingKey, status: kept?.status }))
    // Back as it was, for the steps after.
    await h.evaluate(() => document.activeElement?.blur?.()); await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)
  }
  // An everyday user catches a page from the web in quick capture (a heading, words with a link) and a photo under it,
  // then in the Inbox makes the note a question with “Question” under its “…”'s “Kind” (the owner, 19 Dec: "maintain
  // question content", then "i want uniformity"): only its kind changes. It stays in the Inbox, its words whole, and its
  // page as a question draws its heading, the picture and the link. ⌘Z makes it the note it was.
  {
    const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
    await boxUp(); await box.waitForSelector(EDITOR, { state: 'visible', timeout: 6000 }).catch(() => {})
    await box.click(EDITOR)
    await paste(box, { 'text/html': '<h2>Tide pools</h2><p>Anemones close when the water leaves. See the <a href="https://example.org/tides">tide tables</a>.</p>', 'text/plain': 'Tide pools\nAnemones close when the water leaves. See the tide tables.' })
    await box.waitForTimeout(600)
    await paste(box, { files: [{ name: 'Rock pool.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }] })
    await box.waitForFunction((sel) => !!document.querySelector(`${sel} img`), EDITOR, { timeout: 8000 }).catch(() => {})
    await box.waitForTimeout(800)
    await box.keyboard.press('Meta+Enter'); await box.waitForTimeout(1200)
    await mainUp()
    await main('inbox')
    const note = (await h.evaluate(() => window.api.captures.list())).filter((one) => one.status === 'open' && /^Tide pools/.test(one.label ?? '')).at(-1)
    const kept = JSON.stringify((await h.evaluate((id) => window.api.captures.get(id), note?.id))?.body ?? null)
    const whole = (body) => body.includes('"heading"') && body.includes('"image"') && body.includes('example.org/tides')
    check('Inbox: a page caught in quick capture with a photo is one note holding its heading, picture and link', !!note && whole(kept), kept.slice(0, 200))
    await h.locator(`${I} [data-row][data-id="${note?.id}"]`).first().click({ position: { x: 140, y: 12 } }).catch(() => {}); await h.waitForTimeout(900)
    const chip = await pickKind(h, note?.id, 'A question'); await h.waitForTimeout(1200)
    const made = await h.evaluate((id) => window.api.captures.get(id), note?.id)
    // Questions are their own section, as Tasks are (the owner, 20 Dec): it leaves the Inbox for Questions, its words whole.
    check('Inbox: the open page\'s Kind chip, “Note”, made “A question”, takes it to Questions, its words whole', chip === 'Note' && made?.kind === 'question' && made?.status === 'asked' && whole(JSON.stringify(made?.body ?? null)), JSON.stringify({ kind: made?.kind, status: made?.status }))
    await h.locator('[role="status"]').getByRole('button', { name: /^Open/ }).first().click({ timeout: 4000 }).catch(() => {})
    await h.locator('[data-question-head]').first().waitFor({ timeout: 8000 }).catch(() => {})
    await h.waitForFunction((id) => [...document.querySelectorAll(`[data-open="${id}"] .ProseMirror img`)].some((one) => one.complete && one.naturalWidth > 0), note?.id, { timeout: 8000 }).catch(() => {})
    const shown = await h.evaluate((id) => {
      const at = document.querySelector(`[data-open="${id}"] .ProseMirror`)
      return {
        // The heading's own words: its fold chevron's level ("H2", shown on hover in every note) is not part of them.
        heading: (() => { const one = at?.querySelector('h1, h2, h3')?.cloneNode(true); one?.querySelectorAll('.mf-fold').forEach((fold) => fold.remove()); return one?.textContent.trim() ?? '' })(),
        picture: Math.max(0, ...[...(at?.querySelectorAll('img') ?? [])].map((one) => one.naturalWidth)),
        link: at?.querySelector('a[href*="example.org/tides"]')?.textContent.trim() ?? '',
        head: !!document.querySelector(`[data-open="${id}"] [data-question-head]`)
      }
    }, note?.id)
    check('Inbox: its page as a question draws its own heading, picture and link, with the question\'s buttons under it', shown.heading === 'Tide pools' && shown.picture > 0 && shown.link === 'tide tables' && shown.head, JSON.stringify(shown))
    // ⌘Z, back in the Inbox: the note it was, whole, and no longer among the questions.
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    await main('inbox')
    await h.evaluate(() => document.activeElement?.blur?.()); await h.keyboard.press('Meta+z'); await h.waitForTimeout(1200)
    const back = await h.evaluate((id) => window.api.captures.get(id), note?.id)
    const onShow = (await readAt(h, I, '[data-row][data-id]')).rows.includes(note?.id)
    const asked = (await v('questions')).some((one) => one.id === note?.id)
    check('Inbox: ⌘Z makes it the note it was, in the Inbox, heading, picture and link, and no longer a question', back?.kind !== 'question' && back?.status === 'open' && onShow && whole(JSON.stringify(back?.body ?? null)) && !asked, JSON.stringify({ kind: back?.kind, status: back?.status, onShow, asked }))
  }
  // The same note logged to a goal from quick capture, "+" and the goal's name on the first line, the page and photo
  // under it (the goal-log sibling of the question's clue): the goal's page draws the log as the note was.
  {
    const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
    const goal = (await v('items', 'goal')).find((one) => !one.closedAt && !one.archivedAt && /^[\p{L}\p{N} ]{4,40}$/u.test(one.title))
    await boxUp(); await box.waitForSelector(EDITOR, { state: 'visible', timeout: 6000 }).catch(() => {})
    await box.click(EDITOR)
    await box.keyboard.type(`+${goal?.title ?? 'no goal'}`, { delay: 15 }); await box.keyboard.press('Enter')
    await paste(box, { 'text/html': '<h2>Rock pools</h2><p>Counted crabs at low tide. See the <a href="https://example.org/crabs">crab chart</a>.</p>', 'text/plain': 'Rock pools\nCounted crabs at low tide. See the crab chart.' })
    await box.waitForTimeout(600)
    await paste(box, { files: [{ name: 'Crab.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }] })
    await box.waitForFunction((sel) => !!document.querySelector(`${sel} img`), EDITOR, { timeout: 8000 }).catch(() => {})
    await box.waitForTimeout(800)
    await box.keyboard.press('Meta+Enter'); await box.waitForTimeout(1200)
    await mainUp()
    await send('goal', goal?.id); await h.waitForTimeout(1500)
    const log = h.locator('[data-line-id] [data-clue-note]', { hasText: 'Rock pools' }).first()
    await log.waitFor({ timeout: 8000 }).catch(() => {})
    await h.waitForFunction(() => [...document.querySelectorAll('[data-line-id] [data-clue-note] img')].some((one) => one.complete && one.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {})
    const shown = await log.evaluate((at) => ({
      heading: (() => { const one = at.querySelector('h1, h2, h3')?.cloneNode(true); one?.querySelectorAll('.mf-fold').forEach((fold) => fold.remove()); return one?.textContent.trim() ?? '' })(),
      picture: Math.max(0, ...[...at.querySelectorAll('img')].map((one) => one.naturalWidth)),
      link: at.querySelector('a[href*="example.org/crabs"]')?.textContent.trim() ?? ''
    })).catch(() => null)
    check('Goals: a page and photo logged to a goal from quick capture show in its log as written: the heading, the picture drawn and the link', !!goal && shown?.heading === 'Rock pools' && shown.picture > 0 && shown.link === 'crab chart', JSON.stringify({ goal: goal?.title, shown }))
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    await main('inbox')
  }
  // An everyday user picks two notes and right-clicks them: the same menu as one note's (the owner, 12 Dec: "the same
  // job written twice, and the copies disagree"), its islands the same, its “Where it goes” lines the same in the same
  // order, said with the count.
  {
    const two = (await readAt(h, I, '[data-row][data-id]')).rows.slice(0, 2)
    const at = (id) => h.locator(`${I} [data-row][data-id="${id}"]`).first()
    const menuOn = async (id) => {
      await at(id).click({ button: 'right', position: { x: 30, y: 10 } })
      await h.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {}); await h.waitForTimeout(200)
      const seen = await h.evaluate(() => ({
        islands: [...document.querySelectorAll('[role=menu] [data-menu-group]')].map((one) => one.dataset.menuGroup),
        where: [...document.querySelectorAll('[role=menu] [data-menu-group="Where it goes"] [role=menuitem]')].map((one) => { const copy = one.cloneNode(true); copy.querySelectorAll('[data-slot$=shortcut], [data-menu-hint]').forEach((key) => key.remove()); return copy.textContent.trim() }),
        // A plain “Open” line: none, a click or ↵ opens the row (the owner, 19 Dec).
        open: [...document.querySelectorAll('[role=menu] [role=menuitem]')].filter((one) => /^Open(?! in| with| over| to)/.test(one.textContent.trim())).length,
        // Groups of one line, and where the Bin stands: the last line of the last group, never alone at the foot.
        lone: [...document.querySelectorAll('[role=menu] [data-menu-group]')].filter((one) => one.querySelectorAll('[role^=menuitem]').length === 1).map((one) => one.dataset.menuGroup),
        bin: (() => { const rows = [...document.querySelectorAll('[role=menu] [role^=menuitem]')]; const last = rows.at(-1); const before = last?.previousElementSibling; return { last: last?.textContent.trim() ?? '', inGroup: !!last?.closest('[data-menu-group]') || (!!before && before.getAttribute('role') !== 'separator' && /menuitem/.test(before.getAttribute('role') ?? '')), red: last?.dataset.variant === 'destructive' } })()
      }))
      await h.keyboard.press('Escape'); await h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {})
      return seen
    }
    const alone = await menuOn(two[0])
    for (const id of two) await at(id).click({ modifiers: ['Meta'], position: { x: 30, y: 10 } })
    await h.waitForTimeout(300)
    const both = await menuOn(two[1])
    // Each of one note's “Where it goes” lines, said for two (lib/one-or-many.ts, capture-list.tsx `MANY`); hiding it
    // until a day is for one note only.
    const counted = { 'Move to Writing': 'Move 2 to Writing', 'Move to folder in Writing…': 'Move 2 to a folder in Writing…', 'Add to a question as a clue…': 'Add 2 to a question as clues…', 'Move to the Bin': 'Move 2 to the Bin' }
    const want = alone.where.filter((one) => !/^Hide until/.test(one)).map((one) => counted[one] ?? one)
    check('Inbox: two notes picked and right-clicked, the same islands and “Where it goes” lines as one note\'s, in the same order, with the count',
      two.length === 2 && alone.where.length >= 3 && JSON.stringify(both.islands) === JSON.stringify(alone.islands) && JSON.stringify(both.where.filter((one) => want.includes(one))) === JSON.stringify(want), JSON.stringify({ alone, both, want }))
    // The owner, 17 Dec: "One-row groups: … several picked notes' “Elsewhere” and “Share” … and the Bin alone at the foot
    // of every “⋯”". Neither menu has a group of one line, and each ends on the Bin as the last line of its last group, in red.
    check('Inbox: one note\'s and two notes\' menus have no group of one line, and the Bin is the last line of the last group, in red',
      !alone.lone.length && !both.lone.length && [alone, both].every((one) => /to the Bin/.test(one.bin.last) && one.bin.inGroup && one.bin.red), JSON.stringify({ alone: [alone.lone, alone.bin], both: [both.lone, both.bin] }))
    // No plain "Open" line nor an "Open" heading: a click or ↵ opens the row (the owner, 19 Dec: "the most basic open (via
    // enter) is too obvious to take up space").
    check('Inbox: neither one note\'s menu nor two notes\' has a plain "Open" line or an "Open" heading', alone.open === 0 && both.open === 0 && !alone.islands.includes('Open') && !both.islands.includes('Open'), JSON.stringify({ open: [alone.open, both.open], islands: alone.islands }))
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    for (const id of two) await at(id).click({ modifiers: ['Meta'], position: { x: 30, y: 10 } })
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
  }
  // An everyday user right-clicks a plain note in the Inbox (the owner, 19 Dec, of a menu of about 31 lines: "why did you
  // make this longer?", "why am i locking an inbox item? it has to go somewhere first"; then the note menus, "all good
  // now"). It holds exactly “What it is” (Kind, naming Note) and “Where it goes” (Move to Writing, Move to folder in
  // Writing…, Add to a question as a clue…), each of those three with its hint under it, the Bin last, and the whole
  // menu stands in the window at its size (the owner's too, under +owner) with its first line on show. A note kept in
  // Writing offers what a kept note has, in its islands: the lock and Favorites, Remember, study cards, a copy.
  {
    const menuNow = (w) => w.evaluate(() => {
      const box = [...document.querySelectorAll('[role=menu]')].find((one) => one.checkVisibility())
      const rows = [...(box?.querySelectorAll('[role^=menuitem]') ?? [])]
      const name = (one) => { const copy = one.cloneNode(true); copy.querySelectorAll('[data-slot$=shortcut], [data-menu-hint], [data-menu-trail]').forEach((key) => key.remove()); return copy.textContent.trim() }
      const r = box?.getBoundingClientRect()
      const first = rows[0]?.getBoundingClientRect()
      const hit = first && document.elementFromPoint(first.x + first.width / 2, first.y + first.height / 2)
      return {
        rows: rows.map(name),
        groups: [...(box?.querySelectorAll('[data-menu-group]') ?? [])].map((one) => one.dataset.menuGroup),
        grey: box?.querySelectorAll('[data-menu-hint]').length ?? -1,
        hinted: [...(box?.querySelectorAll('[data-menu-hint]') ?? [])].map((one) => name(one.closest('[role^=menuitem]'))),
        kindNow: box?.querySelector('[data-kind-now]')?.textContent.trim() ?? '',
        // “Kind” says what the note is now right beside its arrow at the line's end (it stood in the middle, 22 Dec).
        kindGap: (() => { const line = box?.querySelector('[data-menu-line="Kind"]'); const word = line?.querySelector('[data-menu-trail]')?.getBoundingClientRect(); const arrow = line?.querySelector('[data-icon="RightChevron"] svg')?.getBoundingClientRect(); return word && arrow ? Math.round(arrow.left - word.right) : null })(),
        fits: !!r && r.top >= 0 && r.bottom <= window.innerHeight + 1 && box.scrollHeight <= box.clientHeight + 1 && !!hit && rows[0].contains(hit),
        size: r ? `${Math.round(r.height)} of ${window.innerHeight}px` : 'no menu'
      }
    })
    const plainOne = (await h.evaluate(() => window.api.captures.list())).find((one) => one.status === 'open' && one.kind === 'note' && !one.archivedAt && !one.pinnedAt && !one.private && !one.quoted && !/"_locked"/.test(JSON.stringify(one.fields ?? '')))
    await main('inbox')
    const row = h.locator(`${I} [data-row][data-id="${plainOne?.id}"]`).first()
    await row.scrollIntoViewIfNeeded().catch(() => {})
    await row.click({ button: 'right', position: { x: 30, y: 10 } }).catch(() => {})
    await h.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {}); await h.waitForTimeout(400)
    const inbox = await menuNow(h)
    await h.keyboard.press('Escape'); await h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {})
    const BOOK = /^Move (\d+ )?to (a new book…|book|another book)/
    const WHERE = ['Move to Writing', 'Move to folder in Writing…', 'Add to a question as a clue…']
    const exact = ['Kind', ...WHERE, 'Move to the Bin']
    const REMOVED = /^(Remember|Add to Favorites|Add a tag|Make it private|Lock this note|Open in|Stick on the desktop|Duplicate|Copy its web links|Copy link|Export|Select|Hide until|A task|A goal|A quote)/
    check('Inbox: a plain note\'s right-click holds exactly “What it is” (Kind, naming Note) and “Where it goes” (Move to Writing, Move to folder in Writing…, Add to a question as a clue…), the Bin last, and none of a kept note\'s lines',
      !!plainOne && JSON.stringify(inbox.rows.filter((one) => !BOOK.test(one))) === JSON.stringify(exact) && inbox.rows.filter((one) => BOOK.test(one)).length <= 1 && JSON.stringify(inbox.groups) === JSON.stringify(['Where it goes']) && inbox.rows[0] === 'Kind' && inbox.kindNow === 'Note' && !inbox.rows.some((one) => REMOVED.test(one)),
      JSON.stringify({ note: plainOne?.label?.slice(0, 40), ...inbox }))
    check('Inbox: each “Where it goes” line has its hint under its name, Kind and the Bin none, “Kind” says Note right beside its arrow, and the menu stands in the window with its first line on show, never opened scrolled',
      JSON.stringify(inbox.hinted) === JSON.stringify(WHERE) && inbox.fits && inbox.kindGap !== null && inbox.kindGap >= 0 && inbox.kindGap <= 16, `${inbox.size}; kind ${inbox.kindGap}px from its arrow; ${inbox.rows.length} lines; hinted ${JSON.stringify(inbox.hinted)}`)
    // The same note in Writing's list: a kept note, so the lock and Favorites are there.
    await main('articles')
    const kept = h.locator(`${page('articles')} [data-row][data-id]`).first()
    await kept.click({ button: 'right', position: { x: 30, y: 10 } }).catch(() => {})
    await h.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {}); await h.waitForTimeout(400)
    const writing = await menuNow(h)
    await h.keyboard.press('Escape'); await h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {})
    // An everyday user right-clicks a kept note in Writing: only the everyday lines (the owner, 20 Dec: "some options
    // should not be this easy to access once an item has moved from inbox", "e.g the conversion ... or lock etc"; the rare
    // ones "only on note page"; "Take out of its folder": "why the heck does an obsidian user need this...?"). The note
    // itself (Remember, Favorites, Duplicate), where it goes (“Move to…”, folded in with it when it is alone, never a group
    // of one line), its other ways in and one reading-queue line; none of its kind, the lock, private, hiding it, taking it
    // out of a folder, Archive, a clue, its web links or Export.
    const RARE = /^(Kind|Lock this note|Unlock this note|Make it (not )?private|Hide until|Hidden until|Take out of|Archive|Add to a question as a clue|Make study cards|Copy its web links|Export|Queue)$|^(Hide until|Take out of)/
    check('Writing: a kept note\'s right-click has its islands “This note” then “Open and look”, with Remember, Favorites, Duplicate, “Move to…”, “Open in…” and one “Reading queue”, and none of Kind, the lock, private, “Hide until…”, “Take out of”, Archive, a clue or Export',
      writing.groups.indexOf('This note') === 0 && writing.groups.includes('Open and look')
        && ['Duplicate', 'Move to…', 'Open in…', 'Reading queue'].every((one) => writing.rows.includes(one)) && writing.rows.filter((one) => /queue/i.test(one)).length === 1
        && writing.rows.some((one) => /^(Remember|Stop remembering)$/.test(one)) && writing.rows.some((one) => /^(Add to|Remove from) Favorites$/.test(one))
        && !writing.rows.some((one) => RARE.test(one)) && !writing.rows.some((one) => /^(Make it a task|A task|A gem of each|Keep in folder|Keep as a permanent note)/.test(one)),
      JSON.stringify({ groups: writing.groups, rows: writing.rows }))
    // The same note's own page “…” has every line but its kind, which stands on the page: the lock, private and Archive.
    {
      const keptId = await kept.getAttribute('data-id')
      await kept.click({ position: { x: 140, y: 10 } }).catch(() => {}); await h.waitForTimeout(900)
      await h.locator(`[data-open="${keptId}"] [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {})
      await h.waitForSelector('[role=menu] [role=menuitem]', { timeout: 5000 }).catch(() => {}); await h.waitForTimeout(400)
      const more = await h.evaluate(() => [...document.querySelectorAll('[role=menu] [data-menu-line]')].map((one) => one.dataset.menuLine))
      await h.keyboard.press('Escape'); await h.waitForSelector('[role=menu]', { state: 'detached', timeout: 3000 }).catch(() => {})
      check('…and the same note\'s page “…” has “Lock this note”, “Make it private” and “Archive”, its Kind on the page and not here, and no “Hide until…” or “Take out of”',
        ['Make it private', 'Archive'].every((one) => more.includes(one)) && !more.includes('Kind') && (await h.locator(`[data-open="${keptId}"] [data-kind-property]`).filter({ visible: true }).count()) === 1 && more.some((one) => /^(Lock|Unlock) this note$/.test(one)) && !more.some((one) => /^(Hide until|Take out of)/.test(one)), JSON.stringify(more))
      await main('articles')
    }
    // The owner, 19 Dec, of an Inbox menu whose “Make it” began with “Open ↵”: "why would 'open' be under make it? ... the
    // most basic open (via enter) is too obvious to take up space". In both lists no line is plainly “Open” and no group
    // is headed “Open”; a kept note's other ways in (“Open in…”) are still there.
    check('Inbox and Writing: no line of either right-click menu is plainly “Open”, no group is headed “Open”, and the kept note still offers “Open in…”',
      !!plainOne && inbox.rows.length > 0 && writing.rows.length > 0 && ![...inbox.rows, ...writing.rows].some((one) => /^Open$/.test(one)) && ![...inbox.groups, ...writing.groups].includes('Open') && writing.rows.some((one) => /^Open in/.test(one)),
      JSON.stringify({ inbox: inbox.rows, writing: writing.rows, groups: [inbox.groups, writing.groups] }))
    // Said either way: a kept note's menu is not trimmed here, only measured (the owner's call).
    console.log(`(Writing's kept note menu: ${writing.rows.length} lines, ${writing.size}, ${writing.fits ? 'fits the window' : 'does NOT fit the window'})`)
    check('Writing: a kept note\'s menu stands in the window with its first line on show', writing.fits, `${writing.size}; ${writing.rows.length} lines`)
    // An everyday user puts a Writing note in Favorites and locks it, then sends it back to the Inbox. An Inbox note
    // carries neither (the owner, 19 Dec: "inbox items should not have attributes made for permanent notes. cannot be an
    // inbox and a favourite"): it comes back with no pin and no lock, one notice says so, and its Undo puts all three back.
    {
      const id = await kept.getAttribute('data-id')
      const rowOf = () => h.locator(`${page('articles')} [data-row][data-id="${id}"]`).first()
      const choose = async (label) => {
        await rowOf().click({ button: 'right', position: { x: 30, y: 10 } }).catch(() => {})
        const item = h.getByRole('menuitem', { name: label }).first()
        const there = await item.click({ timeout: 3000 }).then(() => true, () => false)
        if (!there) await h.keyboard.press('Escape')
        await h.waitForTimeout(600)
        return there
      }
      const now = async () => (await h.evaluate(() => window.api.captures.list())).find((one) => one.id === id)
      const locked = (one) => /"_locked":\s*true/.test(one?.fields ?? '')
      // The lock is on the note's own page's “…” (the owner, 20 Dec: "only on note page").
      const lockOnPage = async (label) => {
        await h.locator(`[data-open="${id}"] [data-note-head] [aria-label="More"]`).first().click({ timeout: 4000 }).catch(() => {}); await h.waitForTimeout(400)
        await h.getByRole('menuitem', { name: label }).first().click({ timeout: 3000 }).catch(() => h.keyboard.press('Escape'))
        await h.waitForTimeout(600)
      }
      const was = await now()
      if (!was?.pinnedAt) await choose(/^Add to Favorites$/)
      // “Back to the Inbox” is no line of a kept note's menu (the owner's menus, 19 Dec); ⌘K has it, with the note open.
      await rowOf().click({ position: { x: 140, y: 10 } }).catch(() => {}); await h.waitForTimeout(800)
      if (!locked(was)) await lockOnPage(/^Lock this note/)
      const marked = await now()
      await h.keyboard.press('Meta+k'); await h.waitForSelector('[role="dialog"] input', { timeout: 5000 }).catch(() => {})
      await h.keyboard.type('Back to the Inbox', { delay: 15 }); await h.waitForTimeout(700)
      await h.locator('div[aria-label="Search"] button', { hasText: 'Back to the Inbox' }).first().click({ timeout: 4000 }).catch(() => {})
      await h.waitForTimeout(600)
      const back = await now()
      const notice = await h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent).join(' | '))
      check('Writing: a note in Favorites and locked, sent back to the Inbox, comes back with no pin and no lock, and the notice says so',
        !!marked?.pinnedAt && locked(marked) && back?.status === 'open' && !back.pinnedAt && !locked(back) && /out of Favorites and unlocked/.test(notice),
        JSON.stringify({ marked: [!!marked?.pinnedAt, locked(marked)], back: [back?.status, !!back?.pinnedAt, locked(back)], notice }))
      await h.locator('[data-toast] button', { hasText: 'Undo' }).first().click({ timeout: 3000 }).catch(() => {})
      await h.waitForTimeout(1000)
      const undone = await now()
      check('…and its Undo puts it back in Writing, in Favorites and locked', undone?.status === was?.status && !!undone?.pinnedAt && locked(undone), JSON.stringify([undone?.status, !!undone?.pinnedAt, locked(undone)]))
      // As it was, for the rest of the walk, by its menu in Writing's list. The note opened over the whole page, so the
      // list is gone until Writing is asked for again: the row was never there to right-click, each try waited out its
      // time, and the hand stayed where Undo was pressed, so every notice after it came up under the resting pointer and
      // stayed up, as a notice does while it is pointed at (the main line's run, 19 Dec: “Moved 133 to the Bin” still up
      // seven seconds on). A person's hand leaves the notice once its Undo is pressed.
      await h.mouse.move(400, 300)
      await main('articles')
      if (!was?.pinnedAt) await choose(/^Remove from Favorites$/)
      if (!locked(was)) {
        await rowOf().click({ position: { x: 140, y: 10 } }).catch(() => {}); await h.waitForTimeout(800)
        await lockOnPage(/^Unlock this note$/)
        await main('articles')
      }
    }
    // An Inbox note's reminder comes due: it is never a favourite (the owner, 19 Dec: "cannot be an inbox and a
    // favourite"), so it comes back to the top of the Inbox marked as back, and Favorites stays as it was. The reminder is
    // set a minute past through the app's own door (as sandbox-lib.mjs sets the seed's); the person then opens the Inbox,
    // which brings every due reminder about (main `remindersDue`, also on the minute and as a window comes forward).
    {
      const id = plainOne?.id
      await h.evaluate((one) => window.api.haligtree('remind', 'captures', one, new Date(Date.now() - 60_000).toISOString()), id)
      const today = await h.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
      const came = async () => (await h.evaluate(() => window.api.captures.list())).find((one) => one.id === id)
      await main('inbox')
      let back = null
      for (let i = 0; i < 10 && !(back?.snoozedUntil === today && !back.remindAt); i++) (await h.waitForTimeout(300), (back = await came()))
      await h.waitForTimeout(800)
      const top = await h.evaluate((root) => [...document.querySelectorAll(`${root} [data-row][data-id]`)].find((one) => one.getBoundingClientRect().height > 0)?.dataset.id, I)
      const mark = await h.locator(`${I} [data-row][data-id="${id}"]`).first().innerText().catch(() => '')
      const pins = await h.evaluate(() => window.api.haligtree('pins'))
      check('Inbox: a note whose reminder comes due is back at the top of the Inbox, marked as back, and not in Favorites',
        back?.snoozedUntil === today && !back.remindAt && !back.pinnedAt && top === id && /Back today|You wrote this/.test(mark) && !pins.some((one) => one.id === id),
        JSON.stringify({ back: [back?.snoozedUntil, back?.remindAt, !!back?.pinnedAt], top, id, mark: mark.slice(0, 80) }))
      await h.evaluate((one) => window.api.haligtree('capture:snooze', one, null), id)
    }
    await main('inbox')
  }
  // Grouped by kind, each kind shows a few: one ⌘A still picks the whole Inbox, those behind “Show N more” too.
  const waiting = (await h.evaluate(() => window.api.captures.list())).filter((one) => one.status === 'open' && !one.archivedAt).length
  const hidden = await h.evaluate((root) => !!document.querySelector(`${root} [data-island-more]`), I)
  await h.evaluate(() => document.activeElement?.blur?.())
  await h.keyboard.press('Meta+a'); await h.waitForTimeout(400)
  const said = (await readAt(h, I)).toast
  check('Inbox: one ⌘A picks every capture, rows behind “Show N more” too, and counts them all', hidden && new RegExp(`^${waiting.toLocaleString('en')} selected`).test(said), `${waiting} waiting, “Show N more” ${hidden ? 'there' : 'missing'}; “${said}”`)
  await h.keyboard.press('Backspace')
  await h.waitForFunction(() => /The last ones are in the Bin/.test(document.body.innerText), null, { timeout: 6000 }).catch(() => {})
  await h.waitForTimeout(7000)
  const quietNow = await h.evaluate(() => ({ said: /The last ones are in the Bin/.test(document.body.innerText), toast: !!document.querySelector('[role=status][aria-live]')?.textContent?.trim(), pointedAt: !!document.querySelector('[data-toast]:hover'), moment: document.querySelector('[data-celebration]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '' }))
  await h.evaluate(() => document.activeElement?.blur?.())
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(1500)
  const backAll = (await readAt(h, I)).rows.length
  check('Inbox emptied into the Bin: no “Inbox empty” moment, and after the notice ⌘Z on the page brings them back', quietNow.said && !quietNow.toast && !/Inbox empty/.test(quietNow.moment) && backAll > 0, `${JSON.stringify(quietNow)}, ${backAll} back`)
  await h.evaluate(() => document.activeElement?.blur?.())
  await h.keyboard.press('Meta+a'); await h.waitForTimeout(400)
  await h.locator(`${I} [data-row][data-picked]`).first().click({ button: 'right', position: { x: 30, y: 10 } })
  await h.waitForTimeout(400)
  // Every one moved to Writing: no "Done with" any more, an Inbox note is kept or goes to the Bin (the owner, 19
  // Dec: "if something does not make it past inbox ... its being discarded").
  await h.getByRole('menuitem', { name: /^Move [\d,]+ to Writing/ }).first().click()
  await h.waitForFunction(() => !!document.querySelector('[data-inbox-zero]'), null, { timeout: 8000 }).catch(() => {})
  check('Inbox emptied by moving every one to Writing: “Inbox zero”', await h.evaluate(() => !!document.querySelector('[data-inbox-zero]') && /Everything you caught has a place/.test(document.body.innerText)))
  // The day's “Inbox empty” moment may come up over it: put away first.
  await h.waitForTimeout(1200)
  if (await h.evaluate(() => !!document.querySelector('[data-celebration] > *'))) { await h.keyboard.press('Escape'); await h.waitForTimeout(600) }
  await h.keyboard.press('Meta+z'); await h.waitForTimeout(1500)
  check('and ⌘Z puts them back in the Inbox', (await readAt(h, I)).rows.length > 0)

  // The Bin: ⌫ asks first, with the count.
  await main('discarded')
  let s = await readAt(h, page('discarded'))
  if (s.rows.length) {
    await h.locator(`${page('discarded')} [data-row]`).first().click({ position: { x: 30, y: 10 } })
    await h.waitForTimeout(500)
    // A row clicked opens beside the list, which narrows: each name keeps the room to be read (13 Dec: "Note F today Resto").
    const names = await h.evaluate((root) => [...document.querySelectorAll(`${root} [data-row] [data-table-name]`)].map((one) => Math.round(one.getBoundingClientRect().width)), page('discarded'))
    check('Bin: beside the open one, every name in the list has room to be read', names.length > 0 && names.every((w) => w >= 80), names.join(','))
    await h.keyboard.press('Meta+a'); await h.waitForTimeout(400)
    s = await readAt(h, page('discarded'))
    check('Bin: ⌘A picks every row and says how many', s.picked === s.rows.length && /selected/.test(s.toast), `${s.picked} of ${s.rows.length}`)
    await h.locator(`${page('discarded')} [data-row]`).first().click({ button: 'right', position: { x: 30, y: 10 } })
    await h.waitForTimeout(400)
    const lines = await menu(h)
    check('Bin: right-click on the picked rows counts them', lines.some((one) => /^Restore \d/.test(one)) && lines.some((one) => /^Delete \d[\d,]* for good/.test(one)), lines.join(' / '))
    await h.keyboard.press('Escape'); await h.waitForTimeout(200)
    await h.keyboard.press('Backspace'); await h.waitForTimeout(400)
    const ask = await h.evaluate(() => document.querySelector('[data-bin-ask]')?.innerText.replace(/\s+/g, ' ') ?? '')
    check('Bin: ⌫ asks “Delete these N things for good?” first, each named', /Delete (these \d[\d,]*|this) \w+ for good\? There is no way back after this/.test(ask) && (await h.locator('[data-delete-row]').count()) > 0, ask)
    // One of them is worth keeping: taken out where it is named, the question counts one fewer. Then it goes back in.
    const asked = Number(await h.getAttribute('[data-bin-ask]', 'data-bin-ask'))
    if (asked > 1) {
      await h.locator('[data-delete-keep]').first().click(); await h.waitForTimeout(300)
      check('Bin: “Keep” on a row takes it out of the count', Number(await h.getAttribute('[data-bin-ask]', 'data-bin-ask')) === asked - 1, `${asked} → ${await h.getAttribute('[data-bin-ask]', 'data-bin-ask')}`)
      await h.locator('[data-delete-keep]').first().click()
    }
    // Pointed at, its button opens no tip over the question's own words ("5 things, deleted for good" hid "come back.").
    await h.locator('[data-bin-ask] button', { hasText: 'Hold to delete' }).first().hover(); await h.waitForTimeout(900)
    const over = await h.evaluate(() => [...document.querySelectorAll('[data-slot="tooltip-content"]')].map((one) => one.textContent).join(' / '))
    check('Bin: nothing opens over the question while its button is pointed at', !over, over)
    table.push(['Bin', `⌘A:${s.picked} picked  ⌫:${ask ? `asks “${ask.slice(0, 50)}”` : 'nothing'}`])
    // Counted by the page's own count, never by the rows drawn: the Bin's list draws only the rows in sight, so on a Bin
    // of 208 the 25 drawn beside the open one became a different number once Esc put it away and the list widened, and
    // the step failed with every one kept (17 Dec, the owner's book).
    const binCount = () => h.evaluate((root) => {
      const el = document.querySelector(`${root} [data-list-count]`)
      return { n: Number(el?.getAttribute('data-list-count') ?? NaN), said: el?.textContent.replace(/\s+/g, ' ').trim() ?? '', asked: !!document.querySelector('[data-bin-ask]') }
    }, page('discarded'))
    const held = await binCount()
    const kept = await h.locator('[data-delete-no]').click({ timeout: 3000 }).then(() => true, () => false)
    await h.waitForTimeout(300)
    const answered = await binCount()
    await h.keyboard.press('Escape'); await h.waitForTimeout(300)
    const after = await readAt(h, page('discarded'))
    const left = await binCount()
    check('Bin: “Keep them all” keeps every one, Esc clears', kept && !answered.asked && left.n === held.n && /thing/.test(left.said) && !after.picked,
      `“Keep them” ${kept ? 'clicked' : 'not there to click'}, question ${answered.asked ? 'still up' : 'gone'}; “${held.said}” > “${left.said}”, ${after.picked} still picked`)
  } else check('Bin: has rows to try', false)

  // A power user moves a page to the Bin from Writing, opens another, bolds a word with the toolbar and presses ⌘Z: the
  // bold goes and the page stays in the Bin. ⌘Z in a note is always the note's own (the ADR “undo-puts-back-what-it-took”); it was the notice's
  // whenever nothing had been typed since, and the toolbar is not typing, so the page came back and the bold stayed.
  {
    const doc = (text) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })
    const ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
    const gone = await v('article:new')
    await writeNote(c, gone, { name: 'Undo probe: to the Bin', body: doc('This page goes to the Bin.') })
    const kept = await v('article:new')
    await writeNote(c, kept, { name: 'Undo probe: bold', body: doc('Make orbital bold here.') })
    await main('articles')
    await rowAt(h, page('articles'), gone).click({ button: 'right', position: { x: 30, y: 10 } }).catch(() => {})
    await h.getByRole('menuitem', { name: /Move to the Bin/ }).first().click({ timeout: 3000 }).catch(() => {})
    await h.waitForTimeout(900)
    // In the Bin as a person sees it there: its row on the Bin's page (the `item` read asks gems only, never a note).
    const inBinNow = async () => { await main('discarded'); return (await h.locator(`[data-bin-row][data-id="${gone}"]`).count()) > 0 }
    const binnedFirst = await inBinNow()
    await c.send('capture', kept)
    await h.waitForFunction((ED) => /orbital/.test(document.querySelector(ED)?.textContent ?? ''), ED, { timeout: 8000 }).catch(() => {})
    await h.waitForTimeout(500)
    // The word picked with the pointer (a double-click), as a person picks it: no key pressed in the note.
    const at = await h.evaluate((ED) => {
      const root = document.querySelector(ED)
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const i = node.textContent.indexOf('orbital')
        if (i < 0) continue
        const range = document.createRange()
        range.setStart(node, i); range.setEnd(node, i + 'orbital'.length)
        const box = range.getBoundingClientRect()
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
      }
      return null
    }, ED)
    if (at) await h.mouse.dblclick(at.x, at.y)
    await h.waitForTimeout(500)
    await h.locator('button[aria-label="Bold"]:visible').first().click({ timeout: 3000 }).catch(() => {})
    await h.waitForTimeout(400)
    const boldNow = () => h.evaluate((ED) => JSON.stringify(document.querySelector(ED)?.editor?.getJSON() ?? {}).includes('"bold"'), ED)
    const bolded = await boldNow()
    await h.keyboard.press('Meta+z'); await h.waitForTimeout(900)
    const bold = await boldNow()
    const after = { bold, inBin: await inBinNow() }
    check('Power user: a page to the Bin, a word bolded with the toolbar in another, ⌘Z takes off the bold and the page stays in the Bin',
      binnedFirst && bolded && !after.bold && after.inBin, JSON.stringify({ binnedFirst, bolded, ...after }))
  }

  }
  console.log('\nsurface | what each gesture did')
  for (const [name, row] of table) console.log(`${name} | ${row}`)
} finally {
  await c.close()
}
const passed = results.filter(Boolean).length
console.log(`\n${passed}/${results.length} passed`)
if (!SURVEY && passed !== results.length) process.exitCode = 1
