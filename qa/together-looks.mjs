// Everything together: a power user turns on, one after another, every setting and look that changes how a note is
// drawn or edited, keeps writing in the note between each, then turns them off again in another order, and tries the
// note in a narrow window and a wide one. Each feature has its own probe with everything else at its default; this one
// is the pairs and the piles (the owner, 12 Dec: "why dont we have comprensive tests that actually mimmic reals usage
// and a user turning on different (all features) and using them together and proceeding to turnning some of them off").
//
// What changes how a note is drawn or edited, read from the code (12 Dec), and how a person reaches each here:
//   App settings (main/haligtree.ts DEFAULTS, Settings › Writing and Appearance):
//     line numbers (⌘K “Turn line numbers on”), Relative (Settings), Vim keys and Jump by line numbers (Settings),
//     typewriter scrolling (⌘K), Dim all but… the line (Settings), Fold headings (on, as it starts),
//     Properties above or beside (Settings), Page width narrow / wide / full (Settings and the note's “…” row),
//     Paper plain / dots / grid (Settings),
//     Text font and Heading font (Settings), Text size and Text and controls size (Settings' sliders, by keys),
//     light and dark (Settings' theme tiles).
//   The note's “…” › Look (note-extras.tsx, page-looks.tsx `pageLookLines`):
//     Margin, Pictures' palette (Sepia),
//     Contents always open or when pointed at, Reading time left, Show details, Quiet room.
//   Dictionary entry: only on a word, so a sandbox word is opened with everything above still on.
//   Window: a narrow one (720) and a wide one (2000).
// Not here, with why: spellcheck, dates lit, math as you type, highlights and tag look change words' colour or a
// squiggle, never where anything stands; Style (soft, brutal, paper) is the whole app's and has its own probe.
//
// After EVERY step the same look as every long walk takes (qa/basics.mjs): nothing drawn over the note's words, the
// floating controls (Vim's chip, the count, “Top”, “New”) never over the line being written on or the word just typed,
// Vim's word saying Insert while typing, the words inside the page and the
// window, one thing on the right edge saying where you are, every menu closed, no errors, and a word typed at the end
// that ⌘Z (Vim: u) takes back whole. A picture of each step in QA_SHOTS (together-NN-step.png).
// Set up as a person would, nothing behind the app's back (the owner, 12 Dec: "the fear is that your tests run well
// because you rig the game and data before they begin"): every setting by Settings, ⌘K or the note's menus, the note
// written by keys, a paste and “/”. The stand-ins left, each a seam no probe may touch for real: the clipboard (a paste
// event carrying its data, qa/pasteboard.mjs, never the Mac's own), the window's size (set by the main process, as
// the person drags it), and the app is the sandbox book (its own example notes, made by the app as it opens).
// Settings and the note are only READ directly, to check.
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/together-looks.mjs
// The long run (qa/long-run.mjs) walks it as a chapter on its own book: `togetherLooks(c, { check })`.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { paste } from './pasteboard.mjs'
import { basics, ED } from './basics.mjs'

// The note, written as a person writes one (nothing set up behind the app's back; the owner, 12 Dec: "tests dont
// artificially set their data up"): the floating “New”, the title typed, a property typed as `Status:: Reading`, the body
// pasted from another note (a paste event carrying its words and HTML, qa/pasteboard.mjs), a picture pasted as a file,
// and a callout made from “/”. Long enough to scroll several screens.
const words = (n) => `<p>Paragraph ${n} of the long walk: the reader keeps going down the page, past lists and tables and pictures, and the words wrap over several lines in a narrow column so there is something to measure against every ornament the page can draw beside them.</p>`
const taskLi = (text, checked, inner = '') => `<li data-type="taskItem" data-checked="${checked}"><p>${text}</p>${inner}</li>`
const BODY = [
  words(1), words(2),
  '<h2>Lists</h2>',
  '<ul><li><p>A bullet</p><ul><li><p>A bullet inside it</p><ul><li><p>And one more inside</p></li></ul></li></ul></li><li><p>A second bullet</p></li></ul>',
  '<ol><li><p>One</p></li><li><p>Two</p></li></ol>',
  `<ul data-type="taskList">${taskLi('A task with subtasks', false, `<ul data-type="taskList">${taskLi('A done subtask', true)}${taskLi('An open subtask', false)}</ul>`)}${taskLi('A task alone', false)}</ul>`,
  words(3),
  '<h2>Code and tables</h2>',
  `<pre><code class="language-js">// a block of code\nfunction orbit(radius, speed) {\n  return radius * speed * ${'2 * Math.PI * '.repeat(6)}1\n}</code></pre>`,
  `<table>${[0, 1, 2, 3].map((r) => `<tr>${[0, 1, 2, 3].map((k) => (r ? `<td><p>r${r}c${k} ${k === 3 ? 'Supercalifragilisticexpialidociousantidisestablishmentarianism' : 'word '.repeat(r + k)}</p></td>` : `<th><p>Column ${k + 1}</p></th>`)).join('')}</tr>`).join('')}</table>`,
  words(4),
  '<h2>Quotes and pictures</h2>',
  '<blockquote><p>A quote, set apart from the words around it, long enough to wrap onto a second line in a narrow page.</p></blockquote>',
  '<h3>The end</h3>',
  words(5), words(6), words(7),
  '<p>The last line of the note.</p>',
].join('')
const PICTURE = { name: 'orbit.jpg', type: 'image/jpeg', bytes: [...readFileSync(new URL('./fixtures/long-note-pic.jpg', import.meta.url))] }

/**
 * The walk, on the app as it stands: `c` the running app (qa/sandbox-lib.mjs), `check` harness.mjs's. `size` is the
 * window's own size, put back after the narrow and wide tries. `book: 'own'` for a book that may hold no word yet.
 */
export async function togetherLooks(c, { check, shots = process.env.QA_SHOTS ?? null, size = [1440, 900], book = 'sandbox' } = {}) {
  const { h, v } = c
  const wait = (ms) => h.waitForTimeout(ms)
  const started = Date.now()
  const { look } = basics(c, { check, shots, prefix: 'together', middle: 'Paragraph 1 of', last: 'The last line' })
  let id
  const write = async () => {
    // The floating “New”, from the Home page: a blank page, its title ready to write.
    await c.go('home'); await wait(800)
    await h.locator('div[data-new-float] button[data-new]').click()
    await h.waitForFunction((ED) => !!document.querySelector(ED)?.editor, ED, { timeout: 20000 })
    await wait(800)
    await h.locator(`${ED} > :first-child`).click(); await wait(200)
    id = await h.evaluate((ED) => document.querySelector(ED).closest('[data-open]')?.getAttribute('data-open'), ED)
    await h.keyboard.type('Everything together', { delay: 15 }); await h.keyboard.press('Enter'); await wait(200)
    await h.keyboard.type('Status:: Reading', { delay: 15 }); await h.keyboard.press('Enter'); await wait(500)
    await paste(h, { 'text/html': BODY, 'text/plain': BODY.replace(/<[^>]+>/g, '\n') }); await wait(800)
    await paste(h, { files: [PICTURE] }); await wait(1500)
    await h.keyboard.press('Meta+ArrowDown'); await wait(200)
    await h.keyboard.press('Enter'); await h.keyboard.type('/Callout', { delay: 30 }); await wait(500)
    await h.keyboard.press('Enter'); await wait(300)
    await h.keyboard.type('A callout with a thought in it.', { delay: 10 }); await wait(800)
    const kinds = await h.evaluate((ED) => { const seen = new Set(); document.querySelector(ED).editor.state.doc.descendants((one) => void seen.add(one.type.name)); return [...seen] }, ED)
    const want = ['heading', 'bulletList', 'orderedList', 'taskList', 'codeBlock', 'table', 'blockquote', 'image', 'callout']
    check('the note was written with every kind of block (typed, pasted, “/”)', want.every((one) => kinds.includes(one)), `missing ${want.filter((one) => !kinds.includes(one)).join(', ') || 'none'}; has ${kinds.join(', ')}`)
    // The code block's header row (its name and controls) takes only its own room: the code starts under it, not at
    // the foot of the box under an empty band (13 Dec long run: 52px of nothing over the first line).
    const code = await h.evaluate((ED) => {
      const pre = document.querySelector(`${ED} .tiptap-code-block pre`)
      const text = pre && document.createTreeWalker(pre.querySelector('code') ?? pre, NodeFilter.SHOW_TEXT).nextNode()
      if (!text) return null
      const range = document.createRange(); range.selectNodeContents(text)
      const box = pre.getBoundingClientRect(), line = range.getClientRects()[0]
      const header = [...pre.parentElement.querySelectorAll('.tiptap-code-controls, .tiptap-code-name')].map((one) => one.getBoundingClientRect()).filter((r) => r.height)
      const room = Math.max(0, ...header.map((r) => r.bottom - box.top))
      return { above: Math.round(line.top - box.top), header: Math.round(room) }
    }, ED)
    check('the code block: its first line sits right under the header row, no empty band above it', !!code && code.above - code.header <= 10, JSON.stringify(code))
  }

  /** ⌘K, a note's name typed: the rows say the name once, never a stored “Untitled” under it. */
  const findByName = async () => {
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type('Everything together', { delay: 15 }); await wait(900)
    const said = await h.evaluate(() => (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' '))
    check('⌘K finds the note by its name, and its line under it says no “Untitled”', /Everything together/.test(said) && !/Untitled/.test(said), said.slice(0, 240))
    await h.keyboard.press('Escape'); await wait(300)
  }
  const open = async () => {
    await c.send('capture', id)
    await h.waitForFunction((ED) => document.querySelector(ED)?.editor?.state.doc.childCount > 10, ED, { timeout: 20000 })
    await wait(700)
  }
  const menus = () => h.locator('[role="menu"]').count()
  const closeMenus = async () => { for (let i = 0; i < 4 && (await menus()); i++) { await h.keyboard.press('Escape'); await wait(150) } }
  /** The note's “…” › Look, and a line in it (a path of labels for a line one step further in). */
  const lookMenu = async (...names) => {
    let path = names
    await h.locator('[data-open] [data-note-head] button[aria-label="More"]').first().click(); await wait(350)
    await h.locator('[data-menu-line="Look"]').last().hover(); await wait(400)
    // A line one step further in, on keys as a power user goes: → into Look, its name typed to land on it, → to open
    // it, the next name typed, ↵. (Pointed at, the palette's lines closed Look under the pointer's path.)
    // Each key goes once the line it is meant for is lit, as a person looks before pressing: pressed blind, → once
    // went before “Look” was lit, the name was typed into the menu above, and ↵ took “Show in list” (19 Dec gate:
    // “It is not in this list”, and the palette never set, so the black and white check below ran without sepia).
    if (path.length > 1) {
      const lit = async (label) => {
        try { await h.locator(`[role="menu"] [data-menu-line="${label}"][data-highlighted]`).last().waitFor({ timeout: 5000 }) } catch { throw new Error(`“${label}” was never lit in the ⋯ menu, on the way to ${names.join(' › ')}`) }
      }
      await lit('Look')
      await h.keyboard.press('ArrowRight')
      for (const [at, label] of path.entries()) {
        await h.keyboard.type(label.split(' ')[0].slice(0, 4), { delay: 40 }); await lit(label)
        await h.keyboard.press(at < path.length - 1 ? 'ArrowRight' : 'Enter'); await wait(350)
      }
      path = []
    }
    for (const [at, label] of path.entries()) {
      const line = h.locator(`[data-menu-line="${label}"]`).last()
      // Said by name when it is not there: the lines the open menus do hold.
      if (!(await line.count()) && shots) await h.screenshot({ path: `${shots}/together-menu-miss.png` })
      if (!(await line.count())) throw new Error(`no “${label}” in the menu: ${(await h.locator('[role="menu"] [data-menu-line]').evaluateAll((all) => all.map((one) => one.dataset.menuLine))).join(', ')}`)
      // A line that opens more beside it: pointed at, then → opens it, as on keys.
      if (at < path.length - 1) { await line.hover(); await wait(250); await h.keyboard.press('ArrowRight'); await wait(350) } else await line.click({ timeout: 5000 })
    }
    await wait(500)
    await closeMenus()
    await wait(300)
  }
  let settingsBarSeen = false
  /** One row of Settings, found as a person finds it (its search), and back to the note. */
  const setting = async (title, act) => {
    await c.go('settings')
    await h.locator('input[placeholder="Search…"]').fill(title); await wait(400)
    // The bar over Settings names no note: left scrolled down a note, its name stayed beside the Settings tab (13 Dec,
    // the long run: "Everything together" over Settings).
    const barName = await h.evaluate(() => document.querySelector('[data-top-title]')?.textContent?.trim() ?? null)
    if (barName) check(`Settings in front (“${title}”): the bar over it names no note`, false, barName)
    else if (!settingsBarSeen) { settingsBarSeen = true; check('Settings in front: the bar over it names no note', true) }
    const row = h.locator(`[data-setting-title^="${title}"]`).first()
    await row.scrollIntoViewIfNeeded()
    await act(row)
    await wait(400)
    await open()
  }
  const flipSwitch = (on) => async (row) => {
    const one = row.locator('[role="switch"]').first()
    if ((await one.getAttribute('aria-checked')) !== String(on)) await one.click()
  }
  const choose = (id) => async (row) => { await row.locator(`[data-choice="${id}"]`).click() }
  const font = (label) => async (row) => {
    await row.locator('[aria-haspopup="menu"]').first().click(); await wait(400)
    await h.locator('[role="menuitemradio"]', { hasText: new RegExp(`^${label}$`) }).first().click(); await wait(300)
    await closeMenus()
  }
  const slide = (key, times) => async (row) => { const one = row.locator('[role="slider"]').first(); await one.focus(); for (let i = 0; i < times; i++) { await h.keyboard.press(key); await wait(120) } await h.keyboard.press('Tab') }
  /** ⌘K, the action by its words, ↵. */
  const command = async (words) => {
    await h.keyboard.press('Meta+k'); await wait(600)
    await h.keyboard.type(words, { delay: 15 }); await wait(600)
    await h.keyboard.press('Enter'); await wait(700)
  }

  try {
    await write()
    await findByName()
    await open()
    await look('as it starts')

    // On, one at a time, each kept on.
    // Line numbers start on in a new book: put off and on again from ⌘K, as someone trying them would.
    if ((await v('settings')).lineNumbers !== false) { await command('Turn line numbers off'); await look('line numbers off') }
    await command('Turn line numbers on'); await look('line numbers on')
    await setting('Relative', flipSwitch(true)); await look('relative line numbers')
    await setting('Vim keys', flipSwitch(true)); await look('vim keys')
    await setting('Jump by line numbers', flipSwitch(true)); await look('jump by line numbers')
    await command('Turn typewriter scrolling on'); await look('typewriter scrolling')
    await setting('Dim all but', choose('line')); await look('dim all but the current line')
    // Writing in the last line, the other words fade back and the picture stays whole: faded to a third, the pale
    // drawing read as a plain brown box with nothing in it on a dark page (13 Dec long run).
    await h.locator(ED).getByText('The last line of the note.').click(); await wait(500)
    const faded = await h.evaluate((ED) => {
      const ed = document.querySelector(ED), pic = ed.querySelector(':scope > img')
      const other = [...ed.querySelectorAll(':scope > p')].find((one) => !one.classList.contains('is-dim-current') && one.textContent.length > 60)
      return { dimming: ed.hasAttribute('data-dimming'), picture: pic && getComputedStyle(pic).opacity, words: other && getComputedStyle(other).opacity }
    }, ED)
    check('dim all but the current line: the other words fade back, the picture stays whole', faded.dimming && faded.picture === '1' && Number(faded.words) < 1, JSON.stringify(faded))
    await lookMenu('Contents when pointed at'); await look('contents when pointed at')
    await lookMenu('Reading time left'); await look('reading time left off')
    await lookMenu('Margin'); await look('margin')
    // The empty margin says, in few words, what a click there does, beside the first line and inside the margin's
    // column (margin-notes.ts marginCue, told by the page's look, not a watch on the whole window).
    const cue = await h.evaluate((ED) => {
      const one = document.querySelector('[data-open] .mf-margin-cue'), ed = document.querySelector(ED)
      if (!one || one.hidden || !ed) return { shown: false }
      const box = one.getBoundingClientRect(), words = ed.getBoundingClientRect().left + parseFloat(getComputedStyle(ed).paddingLeft)
      return { shown: true, text: one.textContent, right: Math.round(box.right), words: Math.round(words) }
    }, ED)
    check('margin on and empty: its cue says “Add a note in the margin”, in the margin, short of the words', cue.shown && cue.text === 'Add a note in the margin' && cue.right <= cue.words, JSON.stringify(cue))
    // The cue is the app's print, never the margin's hand: in the hand it read as one more note (the owner, 17 Dec).
    // And a pointer resting just before a line's first letter, where its fold and grip stand, is not in the margin:
    // the cue blinked on and off there ("it even happens if my cursor is right behind the 'T'").
    const hand = await h.evaluate(() => {
      const one = document.querySelector('[data-open] .mf-margin-cue'), probe = document.createElement('span')
      probe.style.fontFamily = 'var(--mf-hand)'; one.parentElement.append(probe)
      const said = { cue: getComputedStyle(one).fontFamily, hand: getComputedStyle(probe).fontFamily }; probe.remove(); return said
    })
    check('margin on: “Add a note in the margin” is in the app\'s print, not the hand the notes are written in', hand.cue !== hand.hand, JSON.stringify(hand))
    const gap = await h.evaluate((ED) => {
      const ed = document.querySelector(ED), words = ed.getBoundingClientRect().left + parseFloat(getComputedStyle(ed).paddingLeft)
      const lines = [...ed.children].filter((one) => one.matches('p, h1, h2, h3') && one.textContent.trim() && one.getClientRects().length)
      const line = lines[2] ?? lines.at(-1); const r = line.getBoundingClientRect()
      return { x: words - 6, y: r.top + Math.min(12, r.height / 2), cueTop: Math.round(document.querySelector('[data-open] .mf-margin-cue').getBoundingClientRect().top) }
    }, ED)
    await h.mouse.move(gap.x, gap.y); await h.waitForTimeout(450)
    const gapCue = await h.evaluate(() => Math.round(document.querySelector('[data-open] .mf-margin-cue').getBoundingClientRect().top))
    check('margin on: the pointer just before a line\'s first letter leaves the cue where it was, never fetching it to that line', Math.abs(gapCue - gap.cueTop) <= 2, JSON.stringify({ before: gap.cueTop, after: gapCue }))
    // One edge: with the margin on, the first line stays with the words and nothing hangs out over the column. It
    // was pulled out as "the title", a plain sentence 9.5rem left of everything else (the owner, 16 Dec: "what is
    // the title? and why do things look like this?").
    const edge = await h.evaluate((ED) => {
      const ed = document.querySelector(ED)
      const words = ed.getBoundingClientRect().left + parseFloat(getComputedStyle(ed).paddingLeft)
      const lines = [...ed.children].filter((one) => one.matches('p, h1, h2, h3') && one.getClientRects().length)
      return { lefts: [...new Set(lines.map((one) => Math.round(one.getBoundingClientRect().left - words)))], lines: lines.length, first: lines[0]?.tagName }
    }, ED)
    check('margin on: the first line and every other line of words start at one edge, none pulled out over the margin', edge.lines > 1 && edge.lefts.length === 1 && Math.abs(edge.lefts[0]) <= 1, JSON.stringify(edge))
    // The grip beside its line, between the rule and the words, as on every other page: it stood at the page's outer
    // edge, past the note's column, and the hand crossed a note to reach the line it meant (the owner, 17 Dec:
    // "something is feeling unnatural about having to traverse that gap just to drag the thing you left").
    const aim = await h.evaluate((ED) => { const line = [...document.querySelector(ED).children].filter((one) => one.matches('p') && one.textContent.trim())[1]; const r = line.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 8 } }, ED)
    await h.mouse.move(aim.x, aim.y, { steps: 4 }); await wait(500)
    const grip = await h.evaluate((ED) => {
      const ed = document.querySelector(ED), style = getComputedStyle(ed), em = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const box = ed.getBoundingClientRect(), words = box.left + parseFloat(style.paddingLeft)
      const rule = box.left + (parseFloat(style.getPropertyValue('--mf-margin-start')) + parseFloat(style.getPropertyValue('--mf-margin-col'))) * em
      const one = document.querySelector('.tiptap-drag-handle'), g = one && getComputedStyle(one).visibility !== 'hidden' ? one.getBoundingClientRect() : null
      return g ? { left: Math.round(g.left - rule), right: Math.round(words - g.right) } : null
    }, ED)
    check('margin on: a line\'s grip stands beside it, right of the note column\'s rule and left of the words', !!grip && grip.left >= 0 && grip.right >= 0 && grip.right <= 40, JSON.stringify(grip))
    await lookMenu('Pictures’ palette', 'Sepia'); await look('pictures in sepia')
    // The picture turned black and white from its own toolbar, with the palette in sepia: it reads grey, the palette's
    // filter kept with it. A look that brings its own filter (the palette, a painted copy's torn shadow) wiped the grey
    // out, and the notice said “In black and white” over a picture still in colour (the owner, 14 Dec).
    const wordsBefore = await h.evaluate((ED) => ({ text: document.querySelector(ED)?.textContent ?? '', pictures: document.querySelectorAll(`${ED} img`).length }), ED)
    await h.locator(`${ED} > img`).first().click(); await wait(400)
    await h.locator('button[aria-label="Black and white"]').first().click(); await wait(500)
    const grey = await h.evaluate((ED) => { const pic = document.querySelector(`${ED} > img[data-mono]`); return pic ? getComputedStyle(pic).filter : 'not marked black and white' }, ED)
    check('a picture turned black and white is drawn grey, with the sepia palette on too', /grayscale\(1\)/.test(grey) && /sepia/.test(grey), grey)
    // ⌘Z gives its colours back.
    await h.keyboard.press('Meta+z'); await wait(400)
    check('⌘Z gives the picture its colours back', await h.evaluate((ED) => !document.querySelector(`${ED} > img[data-mono]`), ED))
    // One ⌘Z, one step back: the words and pictures are as they were before black and white, nothing more taken.
    const wordsAfter = await h.evaluate((ED) => ({ text: document.querySelector(ED)?.textContent ?? '', pictures: document.querySelectorAll(`${ED} img`).length }), ED)
    check('that ⌘Z takes back only the black and white: every word and picture still there', wordsAfter.text === wordsBefore.text && wordsAfter.pictures === wordsBefore.pictures,
      JSON.stringify({ before: [wordsBefore.text.length, wordsBefore.pictures], after: [wordsAfter.text.length, wordsAfter.pictures], lost: wordsBefore.text.replace(wordsAfter.text, '').slice(0, 80) }))
    // Back in the words, at the note's last paragraph, as a person clicks back into their writing after the picture.
    const lastLine = await h.evaluate((ED) => [...document.querySelectorAll(`${ED} > p`)].map((one) => one.textContent).slice(-2), ED)
    console.log('last paragraphs after black and white:', JSON.stringify(lastLine))
    await h.locator(`${ED} > p`).last().click(); await wait(300)
    await h.locator('[data-open] [data-note-head] button[aria-label="More"]').first().click(); await wait(350)
    await h.locator('[role=menu] [data-menu-line="Look"]').first().hover(); await wait(350)
    await h.locator('[data-page-width-pick="wide"]').click(); await wait(600); await closeMenus(); await look('this note wide')
    await lookMenu('Show details'); await look('details shown')
    // One count of words for the note: the header's. Details' writing line said “485 words typed” beside the header's
    // “478 words” (13 Dec long run).
    const counts = await h.evaluate(() => ({ head: document.querySelector('[data-open] [data-note-head]')?.innerText.match(/([\d,]+) words?/)?.[0] ?? null, details: document.querySelector('[data-open] [data-writing-spent]')?.textContent ?? null }))
    check('details shown: the note says one count of words, the header\'s, none other in Details', !counts.details || !/\d[\d,]* words?/.test(counts.details) || counts.details.includes(counts.head ?? '\u0000'), JSON.stringify(counts))
    // The Details column beside the note runs under the floating “New note” while it is read, as every page does under
    // its foot; wheeled to its end, its last island (“Like this note”'s links, Details) stands whole above the button
    // (the gate's frames, 19 Dec: “Start here” and its “Link” under “New note”). Thrown to the end by the wheel.
    const side = await h.locator('[data-open] aside[data-props]').last().boundingBox()
    if (side) {
      await h.mouse.move(side.x + side.width / 2, side.y + side.height / 2)
      for (let i = 0; i < 12; i++) { await h.mouse.wheel(0, 1500); await wait(60) }
      await wait(900)
      const under = await h.evaluate(() => {
        const fab = document.querySelector('div[data-new-float]:not(:root) button')?.getBoundingClientRect()
        const aside = [...document.querySelectorAll('[data-open] aside[data-props]')].at(-1)
        if (!fab?.width || !aside) return { fab: !!fab?.width, aside: !!aside }
        const hits = []
        const walk = document.createTreeWalker(aside, NodeFilter.SHOW_TEXT)
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
          if (!node.textContent.trim() || !node.parentElement?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
          const range = document.createRange(); range.selectNodeContents(node)
          if ([...range.getClientRects()].some((one) => one.width && one.right > fab.left && one.left < fab.right && one.bottom > fab.top && one.top < fab.bottom)) hits.push(node.textContent.trim().slice(0, 30))
        }
        return { hits, end: aside.scrollHeight - aside.clientHeight - aside.scrollTop <= 2 }
      })
      check('details shown, wheeled to their end: none of their words is under “New note”', under.end && under.hits?.length === 0, JSON.stringify(under))
      for (let i = 0; i < 12; i++) { await h.mouse.wheel(0, -1500); await wait(40) }
    } else check('details shown: the Details column stands beside the note', false)
    await setting('Properties', choose('beside')); await look('properties beside')
    await setting('Paper', choose('grid')); await look('grid paper')
    await setting('Text font', font('Monospace')); await look('monospace text')
    await setting('Heading font', font('Instrument Serif')); await look('instrument serif headings')
    // Every heading reads bigger than the words under it in the monospace text: a heading face with short small letters
    // (Instrument Serif) set “The end” smaller than the paragraph after it (13 Dec long run). The small letters' height
    // as the page draws them: the font's own, or what font-size-adjust sets it to.
    const xs = await h.evaluate((ED) => {
      const ed = document.querySelector(ED), pen = document.createElement('canvas').getContext('2d')
      const x = (el) => {
        const cs = getComputedStyle(el), adjust = parseFloat(cs.fontSizeAdjust)
        if (adjust) return adjust * parseFloat(cs.fontSize)
        pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        return pen.measureText('x').actualBoundingBoxAscent
      }
      const body = [...ed.querySelectorAll(':scope > p')].find((one) => one.textContent.length > 60)
      return { body: Math.round(x(body) * 10) / 10, heads: [...ed.querySelectorAll(':scope > :is(h1, h2, h3, h4)')].map((one) => [one.textContent.trim().slice(0, 20), Math.round(x(one) * 10) / 10]) }
    }, ED)
    check('instrument serif headings: every heading\'s small letters stand taller than the monospace words under it', xs.heads.length > 0 && xs.heads.every(([, size]) => size > xs.body), JSON.stringify(xs))
    await setting('Text size', slide('ArrowRight', 3)); await look('text bigger')
    await setting('Text and controls size', slide('ArrowRight', 2)); await look('everything bigger')
    await setting('Theme', (row) => row.locator('[data-theme-tile="dark"]').click()); await look('dark')
    // The sidebar's Recent in the dark look: its rows wear the ink Favorites' rows wear, and none repeats a row drawn
    // above it (13 Dec long run: Recent much fainter than the rest, and the same notes as Writing's pages over it).
    const recent = await h.evaluate(() => {
      const shown = (one) => one.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && one.getBoundingClientRect().height > 0
      const rows = [...document.querySelectorAll('[data-side-recent-row]')].filter(shown)
      if (!rows.length) return { rows: 0 }
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const rgb = (color) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = color; pen.fillRect(0, 0, 1, 1); return [...pen.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(',') }
      const sample = document.createElement('span'); sample.style.color = 'var(--mf-muted-strong)'; rows[0].parentElement.append(sample)
      const favorites = rgb(getComputedStyle(sample).color); sample.remove()
      const quiet = rows.filter((one) => one.getAttribute('aria-current') !== 'page').map((one) => [one.textContent.trim().slice(0, 24), rgb(getComputedStyle(one).color)])
      const above = new Set([...document.querySelectorAll('[data-side-thing]')].filter(shown).map((one) => one.getAttribute('data-side-thing')))
      return { rows: rows.length, favorites, faint: quiet.filter(([, ink]) => ink !== favorites), twice: rows.map((one) => one.getAttribute('data-side-recent-row')).filter((id) => above.has(id)) }
    })
    if (recent.rows) {
      check('dark look: Recent\'s rows are as readable as Favorites\' rows', !recent.faint.length, JSON.stringify(recent))
      check('Recent lists no note already drawn as a row above it in the sidebar', !recent.twice.length, JSON.stringify(recent))
    } else console.log('  (Recent is not drawn in the sidebar here: its two checks not taken)')
    await c.size(720, 900); await look('narrow window, everything on')
    await c.size(2000, 1000); await look('wide window, everything on')
    // Text at its larger size, the margin is no wider: its cue still ends short of the margin's rule (22 Dec frames).
    const larger = await h.evaluate((ED) => {
      const one = document.querySelector('[data-open] .mf-margin-cue'), ed = document.querySelector(ED), style = getComputedStyle(ed), rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      return { shown: !!one && !one.hidden, right: Math.round(one?.getBoundingClientRect().right), rule: Math.round(ed.getBoundingClientRect().left + (parseFloat(style.getPropertyValue('--mf-margin-start')) + parseFloat(style.getPropertyValue('--mf-margin-col'))) * rem) }
    }, ED)
    check('text larger: the margin’s cue ends short of its rule', larger.shown && larger.right <= larger.rule, JSON.stringify(larger))
    await c.size(...size)
    const inertBefore = await h.evaluate(() => document.querySelectorAll('[inert]').length)
    // How far the bar for a later thought stands above the pane's foot, and what is between the two.
    const thoughtBar = () => h.evaluate(() => {
      const box = [...document.querySelectorAll('[data-open] [data-composer]')].findLast((one) => one.checkVisibility()), pane = box?.closest('[data-pane]')
      if (!pane) return null
      const foot = box.getBoundingClientRect().bottom, under = []
      for (let up = box; up !== pane; up = up.parentElement) {
        const style = getComputedStyle(up), name = (one) => ([...one.attributes].map((at) => at.name).filter((at) => at.startsWith('data-')).slice(0, 3).join(' ') || String(one.className).slice(0, 40))
        under.push(`${name(up)}: ends ${Math.round(up.getBoundingClientRect().bottom - foot)} below, padding ${style.paddingBottom}, bottom ${style.bottom}, ${style.position}${up.scrollTop ? `, scrolled ${up.scrollTop}` : ''}`)
        for (let next = up.nextElementSibling; next; next = next.nextElementSibling) if (next.getBoundingClientRect().height) under.push(`  after it ${name(next)} ${Math.round(next.getBoundingClientRect().height)}px`)
      }
      return { gap: Math.round(pane.getBoundingClientRect().bottom - foot), under: under.slice(0, 14) }
    })
    const barBefore = await thoughtBar()
    await h.keyboard.press('Shift+Meta+Enter'); await wait(1200); await look('quiet room')
    // In the room only its words and its foot are there: the sidebar, the tabs and the page's bar under it are no
    // control a key or the pointer can reach (they stayed live under it, 43 of them, 13 Dec gate). Tab from the foot
    // stays in the room.
    const roomShut = await h.evaluate(() => {
      const room = document.querySelector('[data-room]')
      const live = [...document.querySelectorAll('button, a[href], [role="tab"], input')].filter((one) => !room?.contains(one) && !one.closest('[inert]') && one.checkVisibility({ visibilityProperty: true }) && one.getBoundingClientRect().width > 0)
      return { room: !!room, live: live.length, first: live.slice(0, 3).map((one) => (one.getAttribute('aria-label') || one.textContent || one.tagName).trim().slice(0, 30)) }
    })
    check('quiet room: nothing under it stays a live control', roomShut.room && roomShut.live === 0, JSON.stringify(roomShut))
    // Its foot names the note whole and says the note's own writing time, the one Details says: it cut the title to
    // "Ever…" with room to spare, and said "writing for under a minute" beside Details' "About 3 min" (13 Dec long run).
    const foot = await h.evaluate(() => {
      const title = document.querySelector('[data-room] [data-room-title]')
      const said = document.querySelector('[data-room] [data-room-foot]')?.textContent ?? ''
      const details = document.querySelector('[data-writing-spent]')?.textContent ?? null
      const footMin = /under a minute/.test(said) ? 0 : Number(said.match(/writing for (\d+) minute/)?.[1] ?? NaN)
      const detailsMin = details ? Number(details.match(/About (?:(\d+) h ?)?(\d+)? ?min/)?.slice(1).reduce((all, one, i) => all + (Number(one) || 0) * (i ? 1 : 60), 0) ?? NaN) : 0
      return { title: title?.textContent, cut: !title || title.scrollWidth > title.clientWidth + 1, footMin, detailsMin, details }
    })
    check('quiet room: its foot names the note whole and says the writing time Details says', !foot.cut && foot.footMin === foot.detailsMin, JSON.stringify(foot))
    await h.keyboard.press('Shift+Meta+Enter'); await wait(1200); await look('quiet room left')
    const back = await h.evaluate(() => ({ inert: document.querySelectorAll('[inert]').length, shut: document.querySelectorAll('[data-room-shut]').length, tabs: !!document.querySelector('[data-tabs]')?.checkVisibility({ visibilityProperty: true }) }))
    check('quiet room left: the page under it is whole and live again', back.shut === 0 && back.inert <= inertBefore && back.tabs, JSON.stringify({ ...back, inertBefore }))
    // The thought bar is back at the foot of the page: it stood 125px up, the page blank under it (22 Dec pictures).
    const bar = await thoughtBar()
    check('quiet room left: the bar for a later thought stands at the foot of the page', !!bar && bar.gap >= 0 && bar.gap <= 40, JSON.stringify({ before: barBefore?.gap, ...bar }))

    // A word, with every look still on: its dictionary entry.
    const word = await h.evaluate(async () => (await window.api.captures.list()).find((one) => one.kind === 'word')?.id ?? null)
    if (word) {
      await c.send('capture', word); await wait(1500)
      await lookMenu('Dictionary entry'); await wait(400)
      const entry = await h.evaluate((ED) => {
        const card = document.querySelector('[data-open] [data-dictionary-entry]')?.getBoundingClientRect()
        const ed = document.querySelector(ED)
        const first = ed && [...ed.children].find((one) => one.textContent.trim())?.getBoundingClientRect()
        return card && first ? { cardBottom: Math.round(card.bottom), wordsTop: Math.round(first.top) } : { card: !!card, ed: !!ed }
      }, ED)
      if (shots) await h.screenshot({ path: `${shots}/together-dictionary-entry.png` })
      check('a word as a dictionary entry, with every other look on: the entry stands above its words, not over them', entry.cardBottom !== undefined && entry.cardBottom <= entry.wordsTop + 2, JSON.stringify(entry))
      // Its Details in these wide monospace letters: every heading said whole ("Where it g...", "This no..." named nothing).
      const cut = await h.evaluate(() => {
        const heads = [...document.querySelectorAll('[data-details-group] h2, [data-family-label="me"]')].filter((one) => one.getClientRects().length)
        return { heads: heads.length, cut: heads.filter((one) => one.scrollWidth > one.clientWidth + 1).map((one) => one.textContent.trim()) }
      })
      check('its Details headings and its family\'s "This note" are whole, none cut off', cut.heads > 0 && !cut.cut.length, JSON.stringify(cut))
      await lookMenu('Dictionary entry')
    } else if (book === 'sandbox') check('the sandbox has a word to set as a dictionary entry', false)
    else console.log('NOTE  no word in this book yet: the dictionary entry is left to the walk on the sandbox')
    // With “Margin” on, what stands under a note's words keeps their edge: who said it, its source and what links here
    // stayed at the page's edge, 13rem left of the words (22 Dec pictures). On a quote, which has them; their rows' own
    // half rem is taken off.
    const quote = await h.evaluate(async () => (await window.api.captures.list()).find((one) => one.kind === 'quote' && one.attribution)?.id ?? null)
    if (quote) {
      await c.send('capture', quote); await wait(1500)
      await lookMenu('Margin'); await wait(600)
      const under = await h.evaluate((ED) => {
        const ed = document.querySelector(ED), rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
        const words = ed.getBoundingClientRect().left + parseFloat(getComputedStyle(ed).paddingLeft)
        return [...document.querySelectorAll('[data-open] .page-narrow[data-chrome]')].filter((one) => one.innerText.trim() && one.getClientRects().length && !one.closest(ED))
          .map((one) => ({ part: one.innerText.split('\n')[0].slice(0, 30), off: Math.round(one.getBoundingClientRect().left + parseFloat(getComputedStyle(one).paddingLeft) + rem / 2 - words) }))
      }, ED)
      check('margin on: who said a quote and what stands under it start at its words\' edge', under.length > 0 && under.every((one) => Math.abs(one.off) <= 2), JSON.stringify(under))
      await lookMenu('Margin')
    } else if (book === 'sandbox') check('the sandbox has a quote with a name to it', false)
    await open()

    // Off again, in another order.
    await setting('Theme', (row) => row.locator('[data-theme-tile="paper"]').click()); await look('light again')
    await lookMenu('Hide details'); await look('details put away')
    await lookMenu('Pictures’ palette', 'As taken'); await look('pictures as taken')
    await lookMenu('Margin'); await look('margin off')
    const cueGone = await h.evaluate(() => [...document.querySelectorAll('[data-open] .mf-margin-cue')].every((one) => one.hidden))
    check('margin put away: its cue goes with it', cueGone)
    await command('Turn line numbers off'); await look('line numbers off')
    await setting('Text size', slide('ArrowLeft', 3)); await look('text back')
    await setting('Vim keys', flipSwitch(false)); await look('vim off')
    await lookMenu('Contents always open'); await look('contents always open')
    await command('Turn line numbers on'); await look('line numbers on again, margin off')
    await lookMenu('Margin'); await look('margin on again, over line numbers')
    await setting('Properties', choose('above')); await look('properties above')
    await setting('Text and controls size', slide('ArrowLeft', 2)); await look('everything back to its size')
    await setting('Paper', choose('plain')); await look('plain paper')
    await setting('Text font', font('System')); await look('system text')
    await command('Turn typewriter scrolling off'); await look('typewriter off')
    await setting('Dim all but', choose('off')); await look('dim off')
    await lookMenu('Reading time left'); await look('reading time left on')
    await h.locator('[data-open] [data-note-head] button[aria-label="More"]').first().click(); await wait(350)
    await h.locator('[role=menu] [data-menu-line="Look"]').first().hover(); await wait(350)
    await h.locator('[data-page-width-pick="narrow"]').click(); await wait(600); await closeMenus(); await look('this note narrow')
    await lookMenu('Margin'); await command('Turn line numbers off'); await look('all off')
    console.log(`NOTE  time: the walk took ${Math.round((Date.now() - started) / 1000)}s`)
  } catch (error) {
    check('the walk ran to its end', false, `${error.message.split('\n').slice(0, 3).join(' | ')} | note editors: ${await h.evaluate((ED) => document.querySelectorAll(ED).length, ED).catch(() => '?')}`)
    await c.size(...size).catch(() => {})
  }
}

// Alone, as the standing set runs it: the sandbox book, as it opens.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.env.QA_ARGS ??= '--sandbox'
  const { check, done } = checks()
  const c = await sandbox({ width: 1440, height: 900 })
  await togetherLooks(c, { check })
  await c.close()
  done()
}
