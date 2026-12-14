// An everyday user with many things on at once (the owner, 12 Dec: "why dont we have comprensive tests that actually
// mimmic reals usage and a user turning on different (all features) and using them together"): Vim keys, line numbers
// counted from the caret, the Margin look, the contents always open, the dark theme. On one note
// holding every kind of block (headings, nested bullets, tasks with subtasks, code, a table, a quote, a picture, a
// callout) they use every action the editor offers:
//   menu     every row of the note's "…" and its submenus (Open and look, Read, Look, Keep, Edit, Share)
//   grip     every row of the block grip's menu on each kind of block
//   slash    every "/" command, typed as a Vim user does (o, then "/" and its name)
//   subtask  a subtask deleted every way: ⌫ on it picked in the note, the grip's Delete, right-click › Delete, the
//            Tasks list's “Move to the Bin” then Undo, and the Bin's “Restore”: back under its task, in its place
//   leave    last, what takes the note away: “Move to the Bin” and its Undo
// After EVERY action one helper checks the same things: every menu has closed, nothing is drawn over the words (the
// shared measure of every long walk, qa/basics.mjs), ⌘Z puts the whole note back as it was before the action, a word
// typed after it shows, clear of Vim's chip, the count, “Top” and “New”, and is still there once the note is closed
// and opened again, and no page or console error came. Rows that reach outside the app (the clipboard,
// the Mac's voice, a save or open dialog, the iPhone, another window) are named and left to their own probes.
// Set up as a person sets it up (the owner, 12 Dec: "tests dont artificially set their data up"): both notes made with
// "New", their blocks typed, with markdown keys and "/"; the tasks made from the lines picked, by the selection bar's
// "Make … tasks"; Vim keys, line numbers, Relative and the dark theme clicked in Settings; the Margin look
// from the note's "…" › Look. Nothing is written to the book behind the app's back; the book is only read,
// to check. The seams that stay, each a stand-in for something outside the app:
//   - the table and the picture come in by a paste event carrying their data (qa/pasteboard.mjs), never the Mac's clipboard;
//   - a note is opened by the main window's own "open this note" message (home:open), as a link or ⌘K opens it.
// QA_ONLY=menu,grip,slash,subtask,leave runs some parts (each well under ten minutes).
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/together-actions.mjs
// The long run (qa/long-run.mjs) walks it as a chapter on its own book: `togetherActions(c, { check })`.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { readFileSync } from 'fs'
import { pathToFileURL } from 'node:url'
import { paste } from './pasteboard.mjs'
import { basics } from './basics.mjs'

/**
 * The walk, on the app as it stands: `c` the running app (qa/sandbox-lib.mjs), `check` harness.mjs's, `only` the parts
 * to walk (QA_ONLY when alone). `made`: the pages, tasks and looks were made by an earlier part on this book.
 */
export async function togetherActions(c, { check, shots = process.env.QA_SHOTS ?? null, only = (process.env.QA_ONLY ?? 'menu,grip,slash,subtask,leave').split(','), made = false } = {}) {
  const { h, v } = c
  const look = basics(c, { check, shots, prefix: 'together' })
  const errorsFrom = c.errors.length
  // The note's own editor, in the pane that shows it (set once the note is made): a side pane or a tab may show others.
  let ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
  const SHOTS = shots
  const ONLY = only
  const TITLE = 'Everything on, every action'
  const frame = () => h.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
  const wait = (ms) => h.waitForTimeout(ms)
  const shot = async (name) => SHOTS && h.screenshot({ path: `${SHOTS}/together-${name}.png` }).catch(() => {})

  // The note, as a person sees it: ids made unique by the app (blockId) are not what they see, and come and go unasked.
  const snap = () => h.evaluate((ED) => JSON.stringify([...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.state.doc.toJSON(), (key, value) => (key === 'blockId' ? undefined : value)), ED)
  const diff = (a, b) => {
    if (a === b) return null
    const A = JSON.parse(a).content ?? [], B = JSON.parse(b).content ?? []
    for (let i = 0; i < Math.max(A.length, B.length); i++) {
      const x = JSON.stringify(A[i] ?? null), y = JSON.stringify(B[i] ?? null)
      if (x === y) continue
      let k = 0
      while (k < x.length && x[k] === y[k]) k++
      return `blocks ${A.length} → ${B.length}; block ${i} was ${x.slice(Math.max(0, k - 30), k + 70)} now ${y.slice(Math.max(0, k - 30), k + 70)}`
    }
    return 'differs'
  }
  /** Menus, lists and dialogs still up (a tip or a notice is not one). */
  const stillOpen = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"], .tiptap-slash-menu, .tiptap-block-menu, [data-search-sheet]')]
    .filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed')
    .map((one) => `${one.getAttribute('role') ?? one.className.toString().split(' ')[0]}${one.getAttribute('data-state') === 'closed' ? '(closing)' : ''}:${one.textContent.trim().slice(0, 40)}`))
  /** A place on the last line, as a person clicks it. */
  const lastLine = () => h.evaluate((ED) => {
    const view = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.view
    const last = view.state.doc.lastChild
    const pos = view.state.doc.content.size - last.nodeSize + 2
    // The last block itself brought to the middle (a line holding only a formula has no text node to aim by).
    view.nodeDOM(view.state.doc.content.size - last.nodeSize)?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    const at = view.coordsAtPos(pos)
    return { x: at.left + 4, y: (at.top + at.bottom) / 2 }
  }, ED)
  const clickLast = async () => { const at = await lastLine(); await frame(); const again = await lastLine(); await h.mouse.click(again.x, again.y); await frame(); return at }
  const mode = () => h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())?.getAttribute('data-vim-mode'), ED)
  /** Back in the note's words, in Vim's normal mode, as a Vim user leaves anything. */
  const home = async () => {
    for (let i = 0; i < 3 && (await stillOpen()).length; i++) { await h.keyboard.press('Escape'); await frame() }
    await clickLast()
    if ((await mode()) === 'insert') { await h.keyboard.press('Escape'); await frame() }
  }
  let ids = null
  let noteId = null
  let otherId = null
  /** The note opened, and until its words are drawn. */
  const openIt = async (id, words) => {
    await c.send('article', id)
    await h.waitForFunction(([ED, words]) => [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())?.editor?.state.doc.textContent.includes(words), [ED, words], { timeout: 10000 })
    await frame()
  }
  let n = 0
  /** The words typed after each step since the note was last opened: all still there once it is closed and opened again. */
  let words = []
  /** Closed (the other note opened in its place) and opened again, once a part: every word typed in it is kept. */
  const keptAll = async (part) => {
    await openIt(otherId, 'Decline came')
    await openIt(noteId, 'The last line')
    const gone = await h.evaluate(([ED, words]) => { const text = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.state.doc.textContent; return words.filter((one) => !text.includes(one)) }, [ED, words])
    check(`${part}: every word typed after each step is still there once the note is closed and opened again`, words.length > 0 && gone.length === 0, `${words.length} typed, gone: ${gone.join(' ')}`)
    words = []
  }
  /**
   * One action, then the five checks. `act` does it as a person would; `undo: false` for one whose own Undo is a notice's
   * (a look, a page width), where ⌘Z in the words has nothing of the note's to take back and must take back nothing.
   */
  const step = async (label, act, { keys = 'Meta+z', times = 1, changes = false } = {}) => {
    n++
    const problems = []
    const errorsAt = c.errors.length
    await home()
    const before = await snap()
    try {
      await act()
    } catch (error) {
      problems.push(`could not do it: ${error.message.split('\n')[0]}`)
    }
    await wait(250)
    const open = await stillOpen()
    if (open.length) { problems.push(`still open: ${open.join(' | ')}`); await shot(`${String(n).padStart(2, '0')}-open`) }
    // A sheet the action left up (Read, the picker) is put away as a person would before going on.
    await home()
    const over = await look.geometry().then((at) => at.missing ? [] : at.over).catch((e) => [`(not read: ${e.message})`])
    if (over.length) problems.push(`drawn over the words: ${over.slice(0, 3).join('; ')}`)
    if (SHOTS && (over.length || open.length)) await shot(`${String(n).padStart(2, '0')}-after`)
    // ⌘Z until the note is as it was, at most as many times as the action took steps (a Vim user's o and the command).
    // An action that left the words as they were (a look, a margin note, kept beside the words) has nothing for ⌘Z here:
    // pressed anyway, it takes back the word typed after the step before, as it should.
    let back = diff(before, await snap())
    if (changes && !back) problems.push('it changed nothing in the note')
    for (let i = 0; i < times && back; i++) { await h.keyboard.press(keys); await frame(); await wait(100); back = diff(before, await snap()) }
    if (back) problems.push(`⌘Z${times > 1 ? ` (${times} times)` : ''} left it changed: ${back}`)
    // A word at the end of the last line, as a Vim user adds one: A, the word, Esc.
    const word = `zq${n}x`
    await clickLast()
    await h.keyboard.press('Shift+A'); await frame()
    await h.keyboard.type(` ${word}`, { delay: 15 })
    // The line being written on and the word just typed, clear of the controls floating at the pane's foot.
    const clear = await look.caretClear(word).catch((e) => ({ hits: [`(not read: ${e.message})`] }))
    if (clear.hits.length) problems.push(`over the line being written on: ${clear.hits.slice(0, 2).join('; ')}`)
    await h.keyboard.press('Escape'); await frame()
    const typed = await h.evaluate(([ED, word]) => [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.state.doc.textContent.includes(word), [ED, word])
    if (!typed) problems.push(`a word typed did not show (vim mode ${await mode()}, keys going to ${await h.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}.${String(a.className).split(' ').slice(0, 2).join('.')}` : 'nothing' })})`)
    if (typed) words.push(word)
    const errors = c.errors.slice(errorsAt).filter((one) => !/Autofill|favicon|net::ERR_FILE_NOT_FOUND/.test(one))
    if (errors.length) problems.push(`errors: ${errors.slice(0, 2).join(' / ')}`)
    if (problems.length) await shot(`${String(n).padStart(2, '0')}-problem`)
    check(`${label}: menus closed, nothing over the words, ⌘Z puts it back, it still types`, problems.length === 0, problems.join(' || '))
  }

  // The note's "…" menu: its rows read, then the one named run by the pointer.
  const MORE = '[data-open] [data-note-head] [aria-label="More"]'
  // The notice a row of "…" leaves stands at the foot, over the thought bar if it must, never on the note's own lines:
  // stepped up over the thought bar, "Archived: only in Archive now" lay on its "Write the essay" line (13 Dec frames).
  const noticeOnWords = () => h.evaluate(() => {
        const toast = [...document.querySelectorAll('[data-toast]')].find((one) => one.getBoundingClientRect().width)
        if (!toast) return ['no notice']
        const at = toast.getBoundingClientRect()
        const foot = [...document.querySelectorAll('[data-composer], [data-float-switch]')].map((one) => one.getBoundingClientRect())
        const hits = new Set()
        for (let y = at.top + 6; y <= at.bottom - 6; y += 8) for (let n = 0; n <= 10; n++) {
          const x = at.left + 8 + ((at.width - 16) * n) / 10
          if (foot.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) continue
          const top = document.elementsFromPoint(x, y).find((one) => !toast.contains(one) && !one.contains(toast))
          if (top && [...top.childNodes].some((one) => one.nodeType === 3 && one.textContent.trim())) hits.add(top.textContent.trim().slice(0, 30))
        }
        // Over the thought bar, the bar is out of sight under it: shown, its words were cut at the notice's edge to
        // "A though" (13 Dec, the long run).
        for (const bar of document.querySelectorAll('[data-composer]')) {
          const r = bar.getBoundingClientRect()
          const meets = Math.min(r.right, at.right) - Math.max(r.left, at.left) > 2 && Math.min(r.bottom, at.bottom) - Math.max(r.top, at.top) > 2
          if (meets && bar.checkVisibility({ opacityProperty: true }) && Number(getComputedStyle(bar).opacity) > 0.05) hits.add(`the thought bar shows under it, its words cut at the notice's edge`)
        }
        return [...hits]
      })
  /** Where the notice stands now, to the pixel. */
  const noticeAt = () => h.evaluate(() => { const r = [...document.querySelectorAll('[data-toast]')].find((one) => one.getBoundingClientRect().width)?.getBoundingClientRect(); return r ? `${Math.round(r.left)},${Math.round(r.top)}` : 'none' })
  const openMore = async () => { await h.locator(MORE).last().click(); await h.locator('[role="menu"][data-state="open"]').first().waitFor({ timeout: 4000 }); await frame() }
  const menuRows = () => h.evaluate(() => [...document.querySelectorAll('[role="menu"][data-state="open"] [data-menu-line], [role="menu"][data-state="open"] [role^="menuitem"]')]
    .map((one) => one.getAttribute('data-menu-line') ?? one.textContent.trim()).filter(Boolean))
  /** `path`: the row names from the top menu down, the last one pressed. */
  const viaMore = (path) => async () => {
    await openMore()
    for (const [at, name] of path.entries()) {
      const row = h.locator(`[role="menu"][data-state="open"] [data-menu-line="${name}"]`).last()
      if (at < path.length - 1) {
        // Pointed at, its list opens beside it; a person whose pointer slipped clicks it instead.
        await row.hover(); await wait(250)
        const next = h.locator(`[role="menu"][data-state="open"] [data-menu-line="${path[at + 1]}"]`).last()
        if (!(await next.waitFor({ timeout: 1500 }).then(() => true, () => false))) {
          await row.click()
          if (!(await next.waitFor({ timeout: 2000 }).then(() => true, () => false))) throw new Error(`no “${path[at + 1]}” after “${name}”; open: ${JSON.stringify(await h.evaluate(() => [...document.querySelectorAll('[role="menu"]')].map((menu) => `${menu.getAttribute('data-state')}[${[...menu.querySelectorAll('[data-menu-line]')].map((one) => one.getAttribute('data-menu-line')).join(',')}]`)))}`)
        }
      } else await row.click({ timeout: 6000 })
    }
  }

  // The grip's menu on the block holding `words`.
  const gripOn = async (words) => {
    const at = await h.evaluate(([ED, words]) => {
      const view = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.view
      let pos = null
      view.state.doc.descendants((node, p) => { if (pos == null && node.isText && node.text.includes(words)) pos = p; return pos == null })
      if (pos == null) return null
      const { node } = view.domAtPos(pos)
      ;(node.nodeType === 1 ? node : node.parentElement).scrollIntoView({ block: 'center', behavior: 'instant' })
      return pos
    }, [ED, words])
    if (at == null) throw new Error(`no "${words}" in the note`)
    await frame(); await frame()
    // The words pointed at, and the whole block they sit in: its grip may stand by the block's top, not by these words.
    const spot = await h.evaluate(([ED, at]) => {
      const view = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.view
      const r = view.coordsAtPos(at)
      const block = view.nodeDOM(view.state.doc.resolve(at).before(1))?.getBoundingClientRect()
      return { x: r.left + 20, y: (r.top + r.bottom) / 2, top: block?.top ?? r.top, bottom: block?.bottom ?? r.bottom }
    }, [ED, at])
    await h.mouse.move(spot.x, spot.y)
    const ready = await h.waitForFunction((spot) => { const g = document.querySelector('[data-open] .tiptap-drag-handle-grip')?.getBoundingClientRect(); const y = g && (g.top + g.bottom) / 2; return !!g?.height && y >= spot.top - 8 && y <= spot.bottom + 8 }, spot, { timeout: 5000 }).then(() => true, () => false)
    if (!ready) {
      await shot(`grip-missing-${words.slice(0, 12).replace(/\W+/g, '-')}`)
      const seen = await h.evaluate(() => { const g = document.querySelector('[data-open] .tiptap-drag-handle-grip'); const r = g?.getBoundingClientRect(); return g ? { top: Math.round(r.top), bottom: Math.round(r.bottom), shown: g.checkVisibility({ opacityProperty: true, visibilityProperty: true }) } : 'no grip in the page' })
      throw new Error(`no grip beside the block (block ${Math.round(spot.top)}-${Math.round(spot.bottom)}, pointer at ${Math.round(spot.y)}; grip ${JSON.stringify(seen)})`)
    }
    const g = await h.locator('[data-open] .tiptap-drag-handle-grip').boundingBox()
    await h.mouse.click(g.x + g.width / 2, g.y + g.height / 2)
    await h.locator('.tiptap-block-menu[data-state="open"]').first().waitFor({ timeout: 4000 }); await frame()
  }
  const gripRows = () => h.evaluate(() => [...document.querySelectorAll('.tiptap-block-menu[data-state="open"] [role^="menuitem"] .tiptap-slash-menu-title')].map((one) => one.textContent.trim()))
  const chooseGrip = (title) => h.locator('.tiptap-block-menu[data-state="open"] [role^="menuitem"]', { has: h.locator('.tiptap-slash-menu-title', { hasText: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) }).first()
  // Rows that reach outside the app, each left to its own probe: the clipboard is the person's, a dialog or the iPhone
  // is the Mac's, the voice is a sound.
  // Rows that open the note somewhere else (a list, a sheet over the page, a side pane, a tab, the quiet room) leave
  // this page: each is its own journey, walked by its own probe.
  const ELSEWHERE = /^(Show in list|Open over the page|Open to the side|Open in a new tab|Quiet room)$/
  const OUTSIDE = /^(Copy|Copy link|Copy link to block|Copy and sync|Copy image|From your iPhone…|Save a copy|Download|Open in the default app|Open in the browser|Read it to me|Collect what I copy into this note|Stick on the desktop|Open in a new window|Save as .*|Transcribe|Play.*|Make study questions|Proofread|Cut out the subject|Copy title|Move to a new book…|Move to book|Move to the Bin)$/

  // Rows that show something of their own (a sheet, a way of reading, a field) and are left as a person leaves them: it
  // must have shown, then its own way out, and the note is back to write in.
  const ASKS = {
    'Read': { said: ', then “Done reading”', shown: '[role="dialog"]', leave: 'Escape' },
    // Its key is heard by the pane in front: a person has the board under the pointer, so it is clicked first.
    'Board view': { said: ', then off again by ⌥⌘B', shown: null, leave: async () => { await h.locator('[data-open] h1').first().click().catch(() => {}); await wait(200); await h.keyboard.press('Alt+Meta+KeyB') } },
    'Keep in folder…': { said: ', then Esc', shown: '[role="dialog"], [role="listbox"]', leave: 'Escape' },
    'Date it…': { said: ', then Esc', shown: '[role="dialog"]', leave: 'Escape' },
    'Set a word aim': { said: ', then Esc', shown: '[role="dialog"]', leave: 'Escape' },
    'Share as picture…': { said: ', then Esc', shown: '[role="dialog"]', leave: 'Escape' },
    'Give it a title': { said: ', a title typed and ↵', shown: null, type: 'A title', leave: 'Enter' },
  }
  const asked = (name, one) => async () => {
    const { shown, leave, type } = ASKS[one]
    // “Subject and date” on, the words scrolled down past the title: “subject :” goes with the title it names, never
    // left standing over the middle of the note (13 Dec sheets).
    if (one === 'Give it a title') {
      const label = await h.evaluate(async () => {
        const page = [...document.querySelectorAll('[data-open]')].find((el) => el.checkVisibility())
        const head = page?.closest('[data-look-form]')?.querySelector('[data-form-head] > [data-form-label]')
        const box = page?.querySelector('.haligtree-editor-content:has(> .tiptap:not(.is-line):not(.is-plain))')
        if (!head || !box || box.scrollHeight <= box.clientHeight + 80) return null
        // Read once its fade has run (200ms, page-looks.css): read two frames on, it was caught on its way back in (0.005).
        const settled = () => new Promise((done) => setTimeout(done, 450))
        box.scrollTop = box.scrollHeight
        await settled()
        const faded = parseFloat(getComputedStyle(head).opacity)
        box.scrollTop = 0
        await settled()
        return { faded, top: parseFloat(getComputedStyle(head).opacity) }
      })
      if (label) check('“Subject and date”: scrolled past the title, “subject :” goes with it, and comes back at the top', label.faded < 0.1 && label.top > 0.9, JSON.stringify(label))
      else console.log('NOTE  “subject :” not checked here: Subject and date off, or the words too short to scroll')
    }
    await viaMore(name ? [name, one] : [one])(); await wait(700)
    // Board view: the note's words give way to its cards.
    const there = shown ? await h.locator(shown).first().isVisible().catch(() => false)
      : one === 'Board view' ? await h.locator('[data-open] [data-board]').first().waitFor({ timeout: 3000 }).then(() => true, () => false) : true
    if (one === 'Board view') await shot('board')
    if (type) await h.keyboard.type(type, { delay: 15 })
    // Left in every case, so one that showed late is not left up for the next step.
    if (typeof leave === 'function') await leave(); else await h.keyboard.press(leave)
    await wait(600)
    if (one === 'Board view') await h.locator('[data-open] [data-board]').first().waitFor({ state: 'detached', timeout: 3000 }).catch(() => { throw new Error('the note did not come back from the board') })
    if (!there) throw new Error(`nothing of its own showed (${shown ?? 'the board'})`)
    // With the looks on (the margin among them), the title given stands on the page, its first letter in sight, and the
    // note's first line stays in the words' column: the margin's room and its pull for a title were taken by the title's
    // own field too, and "A title" stood off the page's left edge as "tle" (13 Dec sheets).
    if (one === 'Give it a title') {
      const at = await h.evaluate(() => {
        const page = [...document.querySelectorAll('[data-open]')].find((el) => el.checkVisibility())
        const title = page?.querySelector('[data-page-title] p')
        const words = [...(page?.querySelectorAll('.tiptap.ProseMirror:not(.is-line):not(.is-plain) > :is(p, h1, h2, h3, ul, ol, blockquote)') ?? [])].filter((el) => el.getBoundingClientRect().height > 0)
        if (!page || !title || words.length < 2) return null
        const edge = (el) => Math.round(el.getBoundingClientRect().left)
        const range = document.createRange(); range.selectNodeContents(title)
        return { pane: edge(page), title: Math.round(range.getBoundingClientRect().left), first: edge(words[0]), next: edge(words[1]) }
      })
      check('“Give it a title” with the looks on: the title starts on the page, and the first line keeps the words\' column', !!at && at.title >= at.pane && at.first === at.next, JSON.stringify(at))
    }
  }

  try {
    if (made) {
      // A later part of the long run: the pages, the tasks and the looks this walk made before, found by their names.
      const pages = await v('items', 'article')
      otherId = pages.find((one) => one.title === 'Why Rome fell')?.id ?? null
      // Its name, or the one “Give it a title” gave it.
      noteId = pages.find((one) => one.title === TITLE || one.title === ASKS['Give it a title'].type)?.id ?? null
      const all = await v('tasks')
      ids = { parent: all.find((one) => one.title === 'Write the essay')?.id, sub: all.find((one) => one.title === 'Add whisper')?.id }
      check('the pages and tasks made in the part before are there', !!otherId && !!noteId && !!ids.parent && !!ids.sub, JSON.stringify({ otherId, noteId, ids }))
      await openIt(noteId, 'The last line')
    } else {
      // A person's own setup, by hand. Two pages, each from Writing's "New".
      const writing = async () => { await h.locator('nav, aside').getByText('Writing', { exact: true }).first().click(); await wait(600) }
      const newPage = async (title) => {
        await writing()
        await h.getByRole('button', { name: /^New( page)?$/ }).last().click(); await wait(900)
        await h.keyboard.type(title, { delay: 10 }); await h.keyboard.press('Enter'); await wait(300)
        const id = await h.evaluate(() => [...document.querySelectorAll('[data-open]')].find((one) => one.checkVisibility() && one.querySelector('.tiptap'))?.getAttribute('data-open'))
        return id
      }
      otherId = await newPage('Why Rome fell')
      console.log('DATA-OPEN', JSON.stringify(otherId), JSON.stringify(await h.evaluate(() => [...document.querySelectorAll('[data-open]')].map((one) => `${one.className.toString().split(' ')[0]}=${one.getAttribute('data-open')}`))))
      await h.keyboard.type('Decline came from within.', { delay: 10 }); await wait(500)
      noteId = await newPage(TITLE)
      check('two pages were made with “New”', !!otherId && !!noteId && otherId !== noteId, JSON.stringify({ otherId, noteId }))
      // Every kind of block, typed with markdown keys and "/", as a person writes a page.
      const type = (words) => h.keyboard.type(words, { delay: 8 })
      const enter = async (times = 1) => { for (let i = 0; i < times; i++) { await h.keyboard.press('Enter'); await wait(60) } }
      const slashed = async (name) => {
        await type(`/${name}`); await wait(350)
        // Low on the page, the "/" menu's card beside it stops over the "A thought for later…" bar as the menu does,
        // never laid over the bar (13 Dec gate, slash f10: the Callout card on the bar).
        if (name === 'callout') {
          const peek = await h.evaluate(() => {
            const card = document.querySelector('[data-slash-peek]')?.getBoundingClientRect()
            const bar = [...document.querySelectorAll('[data-composer]')].map((one) => one.getBoundingClientRect()).find((one) => one.height && one.top > innerHeight / 2)
            return card && bar ? { card: Math.round(card.bottom), bar: Math.round(bar.top), across: card.left < bar.right && card.right > bar.left } : null
          })
          check('the "/" menu\'s card beside it never lies over the thought bar', !!peek && (!peek.across || peek.card <= peek.bar), JSON.stringify(peek))
        }
        await enter(); await wait(350)
      }
      await type('# Reading week'); await enter()
      await type('A first line about the week, with **bold** words.'); await enter()
      await type('## Lists'); await enter()
      await type('- Rome'); await enter(); await h.keyboard.press('Tab'); await type('Republic'); await enter(); await h.keyboard.press('Tab'); await type('Senate'); await enter(); await h.keyboard.press('Shift+Tab'); await type('Empire'); await enter(); await h.keyboard.press('Shift+Tab'); await type('Greece'); await enter(2)
      await type('1. One'); await enter(); await type('Two'); await enter(2)
      await type('## Tasks'); await enter()
      await type('[] Write the essay'); await enter(); await h.keyboard.press('Tab'); await type('Add whisper'); await enter(); await type('Check the sources'); await enter(); await h.keyboard.press('Shift+Tab'); await type('Return the books'); await enter(2)
      await type('```'); await enter(); await type('function longFunction(one, two) { return one + two }'); await enter(3)
      // A table, pasted from a spreadsheet; a picture, pasted as a screenshot is.
      await paste(h, { 'text/html': '<table><tr><td>Column heading 1</td><td>Year</td><td>Pages</td></tr><tr><td>Gibbon</td><td>1776</td><td>71</td></tr></table>', 'text/plain': 'Column heading 1\tYear\tPages\nGibbon\t1776\t71' }); await wait(500)
      // Out of the table's last cell, onto the line after it, as a person steps out with ↓.
      await h.keyboard.press('ArrowDown'); await wait(100)
      await type('> A quote worth keeping.'); await enter(2)
      await paste(h, { files: [{ name: 'Screenshot.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }] }); await wait(1500)
      await h.keyboard.press('ArrowDown'); await wait(100)
      await slashed('callout'); await type('A callout to read before the exam.'); await enter(2)
      await type('---'); await wait(200)
      await type('The last line.'); await wait(600)
      ED = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
      const shape = await h.evaluate((ED) => [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.getJSON().content.map((one) => `${one.type}:${JSON.stringify(one).match(/"text":"([^"]{0,16})/)?.[1] ?? ''}`), ED)
      console.log('MADE', JSON.stringify(shape))
      const kinds = ['heading', 'bulletList', 'orderedList', 'taskList', 'codeBlock', 'table', 'blockquote', 'image', 'callout', 'horizontalRule']
      check('the page typed holds every kind of block', kinds.every((one) => shape.some((block) => block.startsWith(one))), `missing: ${kinds.filter((one) => !shape.some((block) => block.startsWith(one))).join(', ') || 'none'}`)
      // The task and its subtasks made tasks as a person makes them: the lines picked, then the selection bar's "Make … tasks".
      const spot = (words, end) => h.evaluate(([ED, words, end]) => {
        const view = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.view
        let at = null
        view.state.doc.descendants((node, pos) => { if (at == null && node.isText && node.text.includes(words)) at = pos + node.text.indexOf(words) + (end ? words.length : 0); return at == null })
        const { node } = view.domAtPos(at)
        if (!end) (node.nodeType === 1 ? node : node.parentElement).scrollIntoView({ block: 'center', behavior: 'instant' })
        const box = view.coordsAtPos(at)
        return { x: box.left + (end ? -1 : 1), y: (box.top + box.bottom) / 2 }
      }, [ED, words, end])
      await spot('Write the essay'); await wait(300)
      const a = await spot('Write the essay'); await h.mouse.click(a.x, a.y)
      const b = await spot('Check the sources', true); await h.keyboard.down('Shift'); await h.mouse.click(b.x, b.y); await h.keyboard.up('Shift')
      await h.locator('[data-make-tasks]').first().click({ timeout: 5000 }); await wait(1200)
      const made = (await v('tasks')).filter((one) => ['Write the essay', 'Add whisper', 'Check the sources'].includes(one.title))
      const parent = made.find((one) => one.title === 'Write the essay')
      const sub = made.find((one) => one.title === 'Add whisper')
      ids = { parent: parent?.id, sub: sub?.id }
      // Each line made a task is linked to it in the note (a box ticked in one ticks the other), the subtasks too.
      const linked = await h.evaluate((ED) => { const out = {}; [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.state.doc.descendants((node) => { if (node.type.name === 'taskItem') out[node.firstChild?.textContent] = node.attrs.taskId ?? null }); return out }, ED)
      check('the lines picked became a task with its subtasks, by the selection bar, each line linked to its task', !!parent && sub?.stepOf === parent.id && made.every((one) => linked[one.title] === one.id), JSON.stringify({ made: made.map((one) => ({ title: one.title, stepOf: one.stepOf })), linked }))
      // Settings, by ⌘K: Vim keys, line numbers and Relative on, the dark theme.
      await h.keyboard.press('Meta+k'); await wait(400); await type('Settings'); await wait(500); await enter(); await wait(1200)
      // Each found with Settings' own search, as a person looks for a setting they cannot see.
      const find = async (words) => {
        const field = h.locator('[data-page] input[placeholder^="Search"], input[placeholder="Search..."], input[placeholder="Search…"]').last()
        await field.click(); await h.keyboard.press('Meta+a'); await type(words); await wait(500)
      }
      const turnOn = async (title) => {
        await find(title)
        const it = h.locator(`[data-setting-title="${title}"] [role="switch"]`).first()
        await it.scrollIntoViewIfNeeded()
        if ((await it.getAttribute('aria-checked')) !== 'true') await it.click()
        await wait(250)
        return it.getAttribute('aria-checked')
      }
      const switched = { vim: await turnOn('Vim keys'), numbers: await turnOn('Line numbers'), relative: await turnOn('Relative') }
      await find('Theme')
      await h.locator('[data-theme-tile="dark"]').first().scrollIntoViewIfNeeded(); await h.locator('[data-theme-tile="dark"]').first().click(); await wait(500)
      check('Settings: Vim keys, line numbers and Relative turned on by their switches', Object.values(switched).every((one) => one === 'true'), JSON.stringify(switched))
      if (SHOTS) await shot('settings')
      await openIt(noteId, 'The last line')
      // Everything on: the Margin look from the note's own "…" › Look, as a person turns it on.
      await step('"…" › Look › “Margin” on', viaMore(['Look', 'Margin']))
      const on = await h.evaluate((ED) => {
        const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility())
        return { vim: ed.getAttribute('data-vim-mode'), numbers: !!document.querySelector('[data-open] .mf-line-numbers, [data-open] [data-line-numbers]'), dark: document.documentElement.classList.contains('dark'), rail: !!document.querySelector('[data-open] .tiptap-toc.mf-rail') }
      }, ED)
      check('everything is on at once: Vim, line numbers, the dark theme, the contents rail', on.vim === 'normal' && on.dark && on.rail, JSON.stringify(on))
      await shot('all-on')
      await keptAll('the looks turned on')
    }

    if (ONLY.includes('menu')) {
      // Every row under each part of "…", read from the menu itself so a row added later is walked too.
      await openMore()
      const top = await menuRows()
      // Put away as a person does, a beat before the next thing: pressed while the menu was still fading, "…" was not heard.
      await h.keyboard.press('Escape'); await wait(400)
      console.log('MENU', JSON.stringify(top))
      const NESTS = ['Open in…', 'Read', 'Look', 'Writing tools', 'Export']
      for (const name of top) {
        if (OUTSIDE.test(name) || ELSEWHERE.test(name) || name === 'Version history') { console.log(`LEFT "${name}": reaches outside the app or has its own probe`); continue }
        if (NESTS.includes(name) || name === 'Pictures’ palette') {
          await openMore()
          await h.locator(`[role="menu"][data-state="open"] [data-menu-line="${name}"]`).last().hover(); await wait(350)
          // The submenu's own rows (its first may share the part's name: "Read" › "Read").
          const inner = await h.evaluate(() => { const menus = [...document.querySelectorAll('[role="menu"][data-state="open"]')]; return [...(menus.at(-1)?.querySelectorAll('[data-menu-line], [role^="menuitem"]') ?? [])].map((one) => one.getAttribute('data-menu-line') ?? one.textContent.trim()).filter(Boolean) })
          await h.keyboard.press('Escape'); await h.keyboard.press('Escape'); await wait(400)
          for (const one of inner) {
            if (OUTSIDE.test(one) || ELSEWHERE.test(one) || ['Margin'].includes(one)) { if (OUTSIDE.test(one) || ELSEWHERE.test(one)) console.log(`LEFT "${name} › ${one}"`); continue }
            // Look's choices keep the menu up on purpose, so the page shows each one as it is picked: Esc puts it away.
            const stays = name === 'Look' || name === 'Pictures’ palette'
            // A switch turned from the menu says what changed, as the menu goes.
            const says = { 'Mark mistakes as I write': /^Mistakes are marked as you write/, 'How it reads': /^[\d,]+ words?, about/ }[one]
            await step(`"…" › ${name} › “${one}”${ASKS[one] ? ASKS[one].said : stays ? ', seen, then Esc' : says ? ', and its notice' : ''}`, ASKS[one] ? asked(name, one) : stays ? async () => { await viaMore([name, one])(); await wait(300); await h.keyboard.press('Escape'); await h.keyboard.press('Escape'); await h.keyboard.press('Escape'); await wait(400) }
              : says ? async () => {
                await viaMore([name, one])()
                // “How it reads” waits on the grammar checker, which loads on first use.
                const notice = h.getByText(says).first()
                await notice.waitFor({ timeout: one === 'How it reads' ? 10000 : 2500 }).catch(() => { throw new Error('no notice said what changed') })
                // Its notice stands over the top bar, so it says only what was found, in a line or two: it read four
                // sentences of "No adverbs…", "No word comes up too often…" over the tabs (13 Dec, menu f56).
                const words = (await notice.innerText()).split(/\s+/).filter(Boolean).length
                if (one === 'How it reads' && words > 30) throw new Error(`its notice is ${words} words`)
              } : viaMore([name, one]))
          }
          continue
        }
        await step(`"…" › “${name}”${ASKS[name] ? ASKS[name].said : ''}`, ASKS[name] ? asked(null, name) : viaMore([name]))
        if (name === 'Archive') {
          await wait(600)
          const onWords = await noticeOnWords()
          // And it stays where it came up: it stood over the thought bar, then moved up off it on its own (13 Dec, the long run).
          const was = await noticeAt()
          await wait(1200)
          const now = await noticeAt()
          if (now !== 'none' && now !== was) onWords.push(`it moved on its own from ${was} to ${now}`)
          check('“Archive” from "…": its notice stands clear of the note\'s own lines, over the thought bar if it must, the bar out of sight under it, and stays put', onWords.length === 0, JSON.stringify(onWords))
        }
      }
      await keptAll('the "…" menu')
      // "Open over the page": the note in a sheet over the page, and the "…" menu it was chosen from gone, not left open behind it.
      await home()
      await viaMore(['Open in…', 'Open over the page'])()
      await wait(600)
      const behind = await h.evaluate(() => [...document.querySelectorAll('[role="menu"]')].filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 4 && one.getAttribute('data-state') !== 'closed').map((one) => one.textContent.trim().slice(0, 60)))
      await shot('over-the-page')
      check('“Open over the page”: the note opens over the page and the "…" menu it came from is gone', behind.length === 0, JSON.stringify(behind))
      await h.keyboard.press('Escape'); await wait(400); await home()
    }

    if (ONLY.includes('grip')) {
      // Each kind of block, its grip's every row.
      const KINDS = [['a heading', 'Lists'], ['a line', 'A first line'], ['a nested bullet', 'Republic'], ['a numbered item', 'One'], ['a task', 'Return the books'], ['a subtask', 'Check the sources'], ['code', 'function'], ['a table', 'Column heading 1'], ['a quote', 'A quote worth'], ['a callout', 'A callout to read']]
      // Opened from its grip, the menu takes the keys at once: typed words land in its search field and narrow the rows
      // (block-menu.tsx: the field takes the focus as it is drawn, before Radix gives it to the menu).
      try {
        await home(); await gripOn('A first line')
        const before = await gripRows()
        await h.keyboard.type('quote', { delay: 15 }); await wait(300)
        const typed = await h.evaluate(() => ({ field: document.querySelector('.tiptap-block-menu[data-state="open"] input')?.value ?? null, focused: !!document.activeElement?.closest('.tiptap-block-menu') }))
        const narrowed = await gripRows()
        check('the grip\'s menu takes the keys as it opens: “quote” typed narrows its rows', typed.field === 'quote' && typed.focused && narrowed.length > 0 && narrowed.length < before.length && narrowed.some((one) => /quote/i.test(one)), JSON.stringify({ ...typed, before: before.length, narrowed }))
      } catch (error) { check('the grip\'s menu takes the keys as it opens', false, error.message.split('\n')[0]) }
      await h.keyboard.press('Escape')
      for (const [kind, words] of KINDS) {
        let rows = []
        try { await home(); await gripOn(words); rows = await gripRows() } catch (error) { check(`the grip of ${kind} opens its menu`, false, error.message.split('\n')[0]) }
        await h.keyboard.press('Escape')
        console.log('GRIP', kind, JSON.stringify(rows))
        for (const row of rows) {
          if (OUTSIDE.test(row)) continue
          if (row === 'Move to…') {
            await step(`grip of ${kind} › “Move to…” “Why Rome fell”`, async () => { await gripOn(words); await chooseGrip(row).click(); await wait(300); await h.keyboard.type('Why Rome fell', { delay: 15 }); await wait(700); await h.keyboard.press('Enter'); await wait(800) })
            continue
          }
          const sub = row === 'Turn into' ? 'Heading 2' : row === 'Color' ? null : undefined
          await step(`grip of ${kind} › “${row}”`, async () => {
            await gripOn(words)
            const it = chooseGrip(row)
            if (sub !== undefined) {
              await it.hover(); await wait(300)
              if (sub) await h.locator('.tiptap-block-menu-sub .tiptap-slash-menu-title', { hasText: new RegExp(`^${sub}$`) }).first().click()
              else await h.locator('.tiptap-block-colors [data-background="yellow"]').first().click()
            } else await it.click()
            await wait(300)
            // A row that asks for words (a margin note, a caption) is answered, as a person would.
            if (await h.evaluate(() => document.activeElement?.matches('input, textarea, [contenteditable="true"]') && !document.activeElement.closest('.ProseMirror.haligtree-editor:not(.is-line)'))) { await h.keyboard.type('a word', { delay: 15 }); await h.keyboard.press('Enter') }
          })
        }
      }
      await keptAll('the grip menus')
    }

    if (ONLY.includes('slash')) {
      // Every "/" command a Vim user writes on a new line: o, then "/" and its name and ↵, then Esc. The new line itself
      // is made before the note is read, so ⌘Z is asked to take back the command alone.
      const ITEMS = ['Text', 'Heading 1', 'Heading 2', 'Heading 3', 'Bulleted list', 'Numbered list', 'Checklist', 'Quote', 'Code', 'Math', 'Inline math', 'Footnote', 'Divider', 'Toggle', 'Callout', 'Two columns', 'Three columns', 'Cards in a row', 'Table of contents', 'Table', 'Diagram', 'Drawing', 'Graph', 'Margin note']
      for (const title of ITEMS) {
        await step(`"/${title}" with Vim on`, async () => {
          await h.keyboard.press('o'); await frame()
          await h.keyboard.type(`/${title}`, { delay: 20 }); await wait(350)
          await h.keyboard.press('Enter'); await wait(450)
          if (title === 'Math') { await h.keyboard.type('E = mc^2'); await h.keyboard.press('Enter'); await wait(300) }
          if (title === 'Margin note') { await h.keyboard.type('a word', { delay: 15 }); await h.keyboard.press('Enter') }
          // A graph just made is picked, and that shows on its own frame: never a ring laid round it (13 Dec gate, slash f44).
          if (title === 'Graph') {
            const ring = await h.evaluate(() => {
              const frame = document.querySelector('.mf-graph.is-selected .mf-canvas-frame')
              const css = frame && getComputedStyle(frame)
              return css ? { outline: `${css.outlineStyle} ${css.outlineWidth} ${css.outlineColor}`, edge: css.borderTopColor } : null
            })
            if (ring) check('a picked graph shows it on its own frame, no ring round it', /^none|rgba\(0, 0, 0, 0\)|\s0px\s/.test(ring.outline), JSON.stringify(ring))
            else console.log('  (the new graph was not picked: its ring not asked)')
          }
          await h.keyboard.press('Escape')
        }, { times: 2, changes: true })
      }
      await keptAll('the "/" commands')
    }

    if (ONLY.includes('subtask')) {
      /** The subtask's line in the note: still under its task, second line of the task's own list. */
      const placeOf = () => h.evaluate(([ED, sub]) => {
        const out = []
        const doc = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor.state.doc
        doc.descendants((node, pos) => {
          if (node.type.name === 'taskItem' && node.firstChild?.textContent === 'Add whisper') {
            const $pos = doc.resolve(pos)
            out.push({ under: $pos.node($pos.depth - 1)?.firstChild?.textContent, index: $pos.index(), linked: node.attrs.taskId === sub })
          }
        })
        return out
      }, [ED, ids.sub])
      const was = await placeOf()
      console.log('SUBTASK', JSON.stringify(was))
      const inPlace = async (how) => { const now = await placeOf(); check(`a subtask deleted by ${how}, then brought back, is under its task, in its place`, JSON.stringify(now) === JSON.stringify(was) && now[0]?.under === 'Write the essay', JSON.stringify({ was, now })) }
      // Each way must really take the line out before it is brought back: a key that did nothing would pass the rest.
      const goneNow = async () => { await wait(200); if ((await placeOf()).length) throw new Error('the subtask is still in the note') }
      const held = () => h.evaluate((ED) => { const ed = [...document.querySelectorAll(ED)].find((one) => one.checkVisibility()).editor; return `${ed.state.selection.constructor.name}${ed.isFocused ? '' : ' (not focused)'}` }, ED)
      await step('the subtask picked by its grip and ⌫', async () => {
        await gripOn('Add whisper'); const picked = await held()
        // A person's pause before the next key, and where the keys then are.
        await h.keyboard.press('Escape'); await wait(300); const after = `${await held()} keys on ${await h.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName.toLowerCase()}.${String(a.className).split(' ').slice(0, 2).join('.')}` : 'nothing' })}`
        const was = await snap(); await h.keyboard.press('Backspace'); await wait(200)
        if ((await placeOf()).length) throw new Error(`the subtask is still in the note (grip: ${picked}; after Esc: ${after}; ⌫ ${diff(was, await snap()) ? 'changed something else' : 'changed nothing'})`)
      })
      await inPlace('⌫ on its line picked')
      await step('the subtask’s grip › “Delete”', async () => { await gripOn('Add whisper'); await chooseGrip('Delete').click(); await goneNow() })
      await inPlace('the grip’s “Delete”')
      // A subtask's line is a task too, so its right-click is the task's own menu: "Move to the Bin", and the notice's Undo.
      await step('right-click on the subtask › “Move to the Bin”, then Undo', async () => {
        const at = await h.evaluate(([ED]) => { const el = [...document.querySelectorAll(`${ED} li`)].find((one) => one.firstElementChild?.nextElementSibling?.textContent.startsWith('Add whisper') || one.textContent.startsWith('Add whisper')); const line = el?.querySelector('p') ?? el; line.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = line.getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 } }, [ED])
        await frame(); await h.mouse.click(at.x, at.y, { button: 'right' }); await wait(500)
        const bin = h.getByRole('menuitem', { name: /Move to the Bin/ }).first()
        if (!(await bin.count())) throw new Error(`no “Move to the Bin” in the right-click menu: ${JSON.stringify(await stillOpen())}`)
        await bin.click(); await wait(700)
        const gone = (await v('tasks')).find((one) => one.id === ids.sub)
        await h.getByRole('button', { name: 'Undo' }).first().click(); await wait(900)
        const back = (await v('tasks')).find((one) => one.id === ids.sub)
        if (gone?.status === 'open' || back?.status !== 'open' || back?.stepOf !== ids.parent) throw new Error(`the subtask was not binned and brought back under its task: ${JSON.stringify({ gone: gone?.status, back: back?.status, under: back?.stepOf === ids.parent })}`)
      })
      await inPlace('right-click › “Move to the Bin” and Undo')
      await keptAll('the subtask deleted in the note')
      // The same subtask from the Tasks list: to the Bin, Undo; to the Bin again, then the Bin's Restore.
      const asTask = async () => (await v('tasks')).find((one) => one.id === ids.sub)
      const before = await asTask()
      for (const way of ['Undo', 'Restore']) {
        // The task has no day, so it is under "All", not "Today": a person looks there for it.
        await c.go('today'); await wait(600)
        await h.getByRole('tab', { name: 'All' }).first().click(); await wait(700)
        // A long list: a person finds the task by its words.
        await h.getByPlaceholder(/^Find in/).first().fill('Write the essay'); await wait(700)
        const count = h.locator(`[data-kids-fold="${ids.parent}"]`).first()
        if (await count.count() && (await count.getAttribute('aria-expanded')) !== 'true') { await count.click(); await wait(500) }
        await h.locator(`[data-task-row][data-id="${ids.sub}"] [data-title]`).first().click({ button: 'right' }); await wait(300)
        await h.getByRole('menuitem', { name: /Move to the Bin/ }).first().click(); await wait(700)
        if (way === 'Undo') await h.getByRole('button', { name: 'Undo' }).first().click()
        else {
          await c.go('discarded'); await wait(700)
          await h.locator(`[data-bin-row][data-id="${ids.sub}"]`).first().click(); await wait(200)
          await h.getByRole('button', { name: /^Restore$/ }).first().click()
        }
        await wait(900)
        const back = await asTask()
        check(`a subtask binned from the Tasks list comes back by ${way === 'Undo' ? 'its notice’s Undo' : 'the Bin’s “Restore”'} under its task, in its place`, back?.status === 'open' && back?.stepOf === ids.parent && back?.sortOrder === before?.sortOrder, JSON.stringify({ before: { stepOf: before?.stepOf, sortOrder: before?.sortOrder }, back: { status: back?.status, stepOf: back?.stepOf, sortOrder: back?.sortOrder } }))
      }
      await openIt(noteId, 'The last line')
      await inPlace('the Tasks list')
    }

    if (ONLY.includes('leave')) {
      // Last, what takes the note away: to the Bin from "…", then its Undo: the note back whole, and it still types.
      const words = await snap()
      await home()
      await openMore()
      await h.locator('[role="menu"][data-state="open"] [data-menu-line="Move to the Bin"]').last().click(); await wait(700)
      const gone = (await v('item', noteId))?.binnedAt
      await h.getByRole('button', { name: 'Undo' }).first().click(); await wait(900)
      const back = await v('item', noteId)
      check('“Move to the Bin” takes the note out, and its Undo brings it back', !!gone && !back?.binnedAt, JSON.stringify({ gone, back: back?.binnedAt }))
      await openIt(noteId, 'The last line')
      check('the note brought back from the Bin is word for word as it was', !diff(words, await snap()), diff(words, await snap()))
    }
    check('no page errors', !c.errors.slice(errorsFrom).some((one) => /PAGEERROR/.test(one)), c.errors.slice(errorsFrom).filter((one) => /PAGEERROR/.test(one)).join(' / ').slice(0, 400))
  } catch (error) {
    check('ran to the end', false, error.message.split('\n').slice(0, 3).join(' | '))
    await shot('stopped')
  }
}

// Alone, as the standing set runs it: the sandbox book, as it opens.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.env.QA_ARGS ??= '--sandbox'
  const { check, done } = checks()
  const c = await sandbox({ width: 1440, height: 900 })
  try {
    await togetherActions(c, { check })
  } finally {
    await c.close()
  }
  done()
}
