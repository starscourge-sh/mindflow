// Every action in ⌘K says what it does in the card beside the list: walked with the arrows through every action a
// few common words find, the card holds the action's icon, its name and a sentence under it, never the name alone
// (user: "New capture" left the card nearly empty). Its key, where it has one, sits under the sentence, not at the
// card's foot. Frames to SHOT, light and dark.
//   QA_ARGS=--sandbox QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/cmdk-every-hint.mjs
import { CALM_HOUR, sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900, at: CALM_HOUR })
const { h, v } = c
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.SHOT
await v('settings:set', { sounds: false, hintRate: 0, motion: false })

try {
  await c.go('home'); await wait(1000)
  await h.keyboard.press('Meta+k'); await wait(700)
  const card = () => h.evaluate(() => {
    const panel = document.querySelector('[data-cmdk-panel]')
    const line = panel?.querySelector('[data-action-line]')
    const lit = document.querySelector('[data-search-at] [data-action-label]')?.textContent ?? null
    const head = line?.querySelector('p')?.getBoundingClientRect()
    const keys = line?.querySelector('[data-action-keys]')?.getBoundingClientRect()
    return { lit, name: line?.querySelector('p')?.textContent ?? null, said: line?.querySelector('[data-action-said]')?.textContent ?? '', icon: !!line?.querySelector('svg'), keysGap: keys && head ? Math.round(keys.top - head.bottom) : null, foot: !!panel?.querySelector(':scope > .border-t') }
  })
  // Before typing: the few first actions.
  const first = await h.evaluate(() => document.querySelectorAll('[data-action-label]').length)
  const seen = new Map()
  const walk = async (rows) => {
    for (let i = 0; i < rows; i++) {
      const one = await card()
      if (one.lit && !seen.has(one.lit)) seen.set(one.lit, one)
      await h.keyboard.press('ArrowDown'); await wait(60)
    }
  }
  await walk(first)
  if (shots) { await h.keyboard.press('Home'); await c.both(`${shots}/cmdk-new-capture`) }
  for (const words of ['new', 'turn', 'show', 'go to', 'import', 'close', 'theme', 'stick', 'study', 'open', 'hide', 'digest', 'fold', 'make']) {
    await h.locator('[role=dialog][aria-label=Search] input').first().fill(''); await h.keyboard.type(words, { delay: 15 }); await wait(700)
    const rows = await h.evaluate(() => document.querySelectorAll('[data-action-label]').length)
    await walk(rows)
  }
  // Down to the foot of the list and back up to its first line: the list stands at its very top, its first heading
  // whole (it stopped with "Actions and places" half under the chips, 22 Dec).
  const rowsAt = () => h.evaluate(() => { const box = document.querySelector('[data-cmdk-rows]'); return { top: Math.round(box.scrollTop), first: !!box.querySelector('button:not([data-island-head])')?.matches('[data-search-at]') } })
  for (let i = 0; i < 40; i++) await h.keyboard.press('ArrowDown')
  await wait(200)
  const foot = await rowsAt()
  for (let i = 0; i < 60 && !(await rowsAt()).first; i++) await h.keyboard.press('ArrowUp')
  await wait(200)
  const back = await rowsAt()
  check('↑ back to the first line: the list is at its very top, the first heading whole', foot.top > 40 && back.first && back.top === 0, JSON.stringify({ foot, back }))
  // One letter typed, as the first key of any word: a note's preview lights it where words start, never inside every
  // word ("note[s], task[s]", 13 Dec, read in a test's frames).
  await h.locator('[role=dialog][aria-label=Search] input').first().fill(''); await h.keyboard.type('s'); await wait(800)
  let midWord = null
  // Each preview made while the arrows go down the notes, and the words each showed: one editor is given every row's
  // words, never made anew for each (35 to 60 ms of every arrow, 23 Dec). Counted, so a busy Mac reads the same.
  await h.evaluate(() => {
    const made = (window.__previews = { made: 0, words: new Set() })
    const panel = document.querySelector('[role=dialog][aria-label=Search]')
    const read = () => { const one = panel.querySelector('[data-preview-words] .ProseMirror'); if (one?.checkVisibility()) made.words.add(one.textContent.slice(0, 60)) }
    const isNew = (node) => node instanceof Element && (node.closest('[data-preview-words]') ? node.matches('.ProseMirror') || !!node.querySelector('.ProseMirror') : !!node.querySelector('[data-preview-words] .ProseMirror'))
    made.watch = new MutationObserver((all) => { for (const one of all) for (const node of one.addedNodes) if (isNew(node)) made.made++; read() })
    made.watch.observe(panel, { childList: true, subtree: true, characterData: true })
    read()
  })
  for (let i = 0; i < 14 && (midWord === null || i < 6); i++) {
    await h.keyboard.press('ArrowDown'); await wait(250)
    if (midWord !== null) continue
    midWord = await h.evaluate(() => {
      const lit = [...document.querySelectorAll('[role=dialog][aria-label=Search] .find-and-replace-result')]
      if (!lit.length) return null
      return lit.filter((one) => { const block = one.closest('p, h1, h2, h3, li') ?? one.parentElement; const r = document.createRange(); r.setStart(block, 0); r.setEndBefore(one)
        // A heading's fold button (“H1”) stands before its words and is none of them.
        const said = r.cloneContents(); said.querySelectorAll('.mf-fold').forEach((b) => b.remove()); return /[\p{L}\p{N}]$/u.test(said.textContent) }).map((one) => one.closest('p, h1, h2, h3, li')?.textContent?.slice(0, 40))
    })
  }
  // Up off the notes onto an action and down onto a note again, as the light goes at every other letter of a word being
  // typed: the same preview still (made anew each time, it held the window 70 to 90 ms mid-word, 23 Dec).
  const onNote = () => h.evaluate(() => !!document.querySelector('[data-preview-words] .ProseMirror')?.checkVisibility())
  const onAction = () => h.evaluate(() => !!document.querySelector('[data-cmdk-panel] [data-action-line]')?.checkVisibility())
  for (let i = 0; i < 30 && !(await onAction()); i++) { await h.keyboard.press('ArrowUp'); await wait(60) }
  const left = (await onAction()) && !(await onNote())
  for (let i = 0; i < 30 && !(await onNote()); i++) { await h.keyboard.press('ArrowDown'); await wait(150) }
  const again = await onNote()
  const previews = await h.evaluate(() => { const { made, words, watch } = window.__previews; watch.disconnect(); return { made, words: words.size } })
  check('⌘K’s light goes from note to note, off them onto an action and back, in one preview: its words change, it is not made again', left && again && previews.made <= 1 && previews.words > 2, JSON.stringify({ ...previews, left, back: again }))
  check('"s" typed lights a note\'s words only where they start, never mid-word', midWord !== null && midWord.length === 0, JSON.stringify(midWord))
  // The line under each row's name marks them the same way ("Giorgio Va[s]ari" was marked mid-word).
  const rowMarks = await h.evaluate(() => [...document.querySelectorAll('[role=dialog][aria-label=Search] mark')].map((one) => {
    const before = one.previousSibling?.textContent ?? ''
    return { mark: one.textContent, before: before.slice(-12) }
  }))
  const inside = rowMarks.filter((one) => /[\p{L}\p{N}]$/u.test(one.before))
  check('"s" typed marks the rows\' lines only where a word starts', rowMarks.length > 0 && inside.length === 0, JSON.stringify({ marks: rowMarks.length, inside: inside.slice(0, 4) }))
  // Every importer behind one row (the owner, 18 Dec: "ok fold"): a power user types what they bring, "anki", and finds
  // one “Import…” row, never the old “Import an Anki deck or CSV…”; ↵ on it asks what you are bringing in, all four.
  await h.locator('[role=dialog][aria-label=Search] input').first().fill(''); await h.keyboard.type('anki', { delay: 15 }); await wait(800)
  const ankiRows = await h.evaluate(() => [...document.querySelectorAll('[data-action-label]')].map((one) => one.textContent))
  check('"anki" offers one “Import…” row and no “Import an Anki deck” row', ankiRows.filter((one) => one === 'Import…').length === 1 && !ankiRows.some((one) => /^Import an Anki deck/.test(one ?? '')), JSON.stringify(ankiRows))
  let litImport = false
  for (let i = 0; i < 20 && !litImport; i++) {
    litImport = (await h.evaluate(() => document.querySelector('[data-search-at] [data-action-label]')?.textContent ?? null)) === 'Import…'
    if (!litImport) { await h.keyboard.press('ArrowDown'); await wait(80) }
  }
  if (litImport) { await h.keyboard.press('Enter'); await wait(900) }
  const choices = await h.evaluate(() => [...document.querySelectorAll('[role=dialog][aria-label="Bring your notes"] [role=tab]')].map((one) => one.textContent?.trim()))
  if (shots) await c.both(`${shots}/cmdk-import-sheet`)
  check('↵ on “Import…” asks what you are bringing in: Obsidian or Notion, Apple Notes, an Anki deck, other files', litImport && ['Apple Notes', 'Obsidian', 'Notion', 'Anki', 'Other files'].every((one) => choices.includes(one)), JSON.stringify({ litImport, choices }))
  if (choices.length) { await h.keyboard.press('Escape'); await wait(400) }
  const all = [...seen.values()]
  console.log(`  ${all.length} actions walked`)
  const bare = all.filter((one) => !one.said.trim())
  check('every action walked has a sentence under its name in the card', all.length > 40 && bare.length === 0, bare.map((one) => one.lit))
  check('every action card shows the action’s name', all.every((one) => one.name === one.lit), all.filter((one) => one.name !== one.lit).map((one) => [one.lit, one.name]))
  check('every action card has its icon', all.every((one) => one.icon), all.filter((one) => !one.icon).map((one) => one.lit))
  const keyed = all.filter((one) => one.keysGap != null)
  check('an action’s key sits under its sentence, near its name (under 80px), never at the card’s foot', keyed.length > 3 && keyed.every((one) => one.keysGap < 80 && !one.foot), keyed.map((one) => [one.lit, one.keysGap, one.foot]))
  const nc = seen.get('New capture')
  check('"New capture" says what it does', !!nc?.said && /capture/i.test(nc.said), nc?.said)

  // Someone who was never told a search can be narrowed (the owner, 22 Dec, of `rating:`: "ive never seen before"): it is
  // offered as they begin the word, Enter still opens what was found, and picked, it waits in the box for its number.
  // Then “Search by…” under the box, for one who types nothing: every word their notes answer, each with one to copy.
  await h.keyboard.press('Meta+k'); await wait(700)
  const field = h.locator('[role=dialog][aria-label=Search] input').first()
  const offers = () => h.evaluate(() => ({ rows: [...document.querySelectorAll('[data-action-label]')].map((one) => one.textContent), lit: document.querySelector('[data-search-at] [data-action-label]')?.textContent ?? null }))
  await field.fill(''); await h.keyboard.type('rati', { delay: 30 }); await wait(800)
  const begun = await offers()
  if (shots) await c.both(`${shots}/cmdk-search-word`)
  check('“rati” in ⌘K offers “Search by rating”, and it is not what Enter does', begun.rows.some((one) => one?.startsWith('Search by rating')) && !begun.lit?.startsWith('Search by rating'), JSON.stringify(begun))
  await h.locator('button', { hasText: 'Search by rating' }).first().click(); await wait(300)
  const taken = await field.inputValue()
  await h.keyboard.type('5'); await wait(800)
  const five = await h.evaluate(() => document.querySelectorAll('[data-cmdk-rows] button:not([data-island-head])').length)
  check('…picked, “rating:” is in the box, the keys still there, and a 5 after it finds the five-star ones', taken === 'rating:' && (await field.inputValue()) === 'rating:5' && five > 0, JSON.stringify({ taken, five }))
  await field.fill(''); await wait(500)
  await h.locator('button', { hasText: 'Search by…' }).first().click(); await wait(500)
  if (shots) await c.both(`${shots}/cmdk-search-by`)
  await h.keyboard.type('kind'); await wait(300); await h.keyboard.press('Enter'); await wait(600)
  check('“Search by…” lists them; ↵ on kind:quote writes “kind:” and offers each kind', (await field.inputValue()) === 'kind:' && (await offers()).rows.includes('kind:quote'), JSON.stringify(await offers()))
  await h.keyboard.press('Escape'); await wait(300)
} finally {
  await c.close()
}
done()
