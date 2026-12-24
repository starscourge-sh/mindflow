// What a save still guarantees, with an editor's real typing. Since 12 Nov an editor hands main its words as they
// are kept (bytes), and what is worked out of them comes after the save has answered (src/main/captures.ts
// `saveOne`, kept-words.ts). So, in the sandbox:
//   two editors on one note: words written elsewhere while yours wait to be saved are never written over, and
//     yours are folded in (both end in the note, and in the editor);
//   a "question :: answer" line typed makes its review card, and taking the line out takes the card out;
//   #bit typed in makes the note private, once: taken off by hand, it stays off;
//   a day's page and a week's page: the same writing open in two places (two windows, two panes), typed in here while
//     the other writes first: both sets of words are kept, never the older over the newer (src/main/saved-words.ts);
//   a small field written in and left without a click: a key that changes the page (⌘[), the window going, the app quit.
//     Its words are kept, and so are the last words in “One at a time” and a task just ticked;
//   the Markdown copy beside the backups: an ordinary note's is there with its save; a long note's follows once
//     the note has rested, at once when the note is left, and a quit writes it too.
//
//   QA_ARGS=--sandbox QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/save-keeps.mjs
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { homedir } from 'os'
import { DatabaseSync } from 'node:sqlite'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const ED = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const c = await sandbox({ width: 1300, height: 900 })
const { h, v, send, go, electron } = c
const wait = (ms) => h.waitForTimeout(ms)
const doc = (...lines) => ({ type: 'doc', content: lines.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })) })
const folder = await electron.evaluate(({ app }) => app.getPath('userData'))
if (['haligtree', 'mindflow'].some((name) => folder.includes(`Application Support/${name}`))) throw new Error('never the real data folder')
/** The book as it is on disk now, read beside the running app. */
const book = (sql, ...args) => {
  const db = new DatabaseSync(join(folder, 'haligtree.db'), { readOnly: true })
  try { return db.prepare(sql).all(...args) } finally { db.close() }
}
const kept = (id, table = 'captures') => String(book(`select body from ${table} where id = ?`, id)[0]?.body ?? '')
const cards = (id, from = 'capture') => book("select prompt, body from nuggets where tier = 'card' and line_of = ? and archived_at is null", `${from}:${id}`)
/**
 * Open a note (or, with `type`, another kind) in the main window and put the caret in it as a
 * person would: a click on its last line, then ⌘↓ (the end of the note); or, with `first`, a click on its first
 * line, then ⌘→ (the end of that line).
 */
async function openAtEnd(id, words, first = false, type = 'capture') {
  await send(type, id)
  await h.waitForFunction(([sel, words]) => [...document.querySelectorAll(sel)].some((one) => one.isConnected && one.editor && one.textContent.includes(words)), [ED, words], { timeout: 20000 })
  await wait(600)
  const spot = await h.evaluate(([sel, words, first]) => {
    const ed = [...document.querySelectorAll(sel)].find((one) => one.isConnected && one.editor && one.textContent.includes(words))
    const lines = [...ed.querySelectorAll('p')]
    // A person clicks just after the line's last word: a long title wraps, and ⌘→ goes only to the end of the row
    // the caret is on, so typed words would land before the words wrapped onto the next row.
    const line = first ? lines.find((one) => one.textContent.includes(words)) : lines.at(-1)
    // Its own last word: a sign the app draws after kept words opens what they became, and pressed instead of the
    // words it took the next steps to that page, where they passed or failed by luck (24 Dec).
    const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT, (one) => (one.textContent.trim() && !one.parentElement.closest('.ProseMirror-widget') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP))
    let last = null
    while (texts.nextNode()) last = texts.currentNode
    const range = document.createRange()
    range.selectNodeContents(last ?? line)
    const box = [...range.getClientRects()].at(-1) ?? line.getBoundingClientRect()
    return { x: box.right - 1, y: box.top + box.height / 2 }
  }, [ED, words, first])
  await h.mouse.click(spot.x, spot.y)
  await wait(250)
  if (await h.evaluate((sel) => document.querySelector(sel + '[data-vim-mode="normal"]') !== null, ED)) await h.keyboard.press('a')
  else if (!first) await h.keyboard.press('Meta+ArrowDown')
}
const shown = (words) => h.evaluate(([sel, words]) => [...document.querySelectorAll(sel)].some((one) => one.isConnected && one.editor && one.textContent.includes(words)), [ED, words])

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await v('onboarding:set', { pageHints: false })

  // --- two editors on one note
  const id = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc('Keeps probe first line', 'Keeps probe last line'))
  await openAtEnd(id, 'Keeps probe last line')
  await h.keyboard.type(' typed-once', { delay: 30 })
  await wait(1600)
  check('typed words are in the book once the note has rested', kept(id).includes('Keeps probe last line typed-once'), kept(id).slice(-160))
  // Typed, and before that is saved, the first line is rewritten elsewhere (another window, a merge).
  const theirs = JSON.parse(kept(id))
  theirs.content[0].content[0].text = 'Keeps probe first line written-elsewhere'
  await h.keyboard.type(' mine-words', { delay: 30 })
  const answer = await h.evaluate(([id, body]) => window.api.captures.save(id, { body }), [id, theirs])
  check('the write from elsewhere landed while the typing waited', !answer?.conflict && kept(id).includes('written-elsewhere') && !kept(id).includes('mine-words'))
  await wait(2200)
  const both = kept(id)
  check('two editors on one note: the words written elsewhere are still there', both.includes('Keeps probe first line written-elsewhere'), both.slice(0, 200))
  check('two editors on one note: the words typed here were folded in, not lost', both.includes('typed-once mine-words'), both.slice(-200))
  check('the editor shows both', (await shown('written-elsewhere')) && (await shown('mine-words')))
  const versions = book('select count(*) as n from versions where item_id = ?', id)[0].n
  console.log(`  (versions kept of it: ${versions})`)
  // Words you wrote are the ones typed here: not the word written elsewhere, nor a line pasted in.
  await paste(h, ' four words pasted in')
  await wait(2200)
  const counted = await v('words:note', id)
  check('only the two words typed here count as written: not the one from elsewhere, nor the pasted ones', kept(id).includes('four words pasted in') && counted.words === 2, JSON.stringify(counted))

  // --- on to the next note the moment the last word is typed (24 Dec): its words were kept as the next note's, over
  // everything written there. Long notes, so the next one takes a moment to draw, and back and forth.
  {
    const names = ['Leaving probe one', 'Leaving probe two']
    const pair = []
    for (const name of names) pair.push(await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc(`${name} begins`, ...Array.from({ length: 250 }, (_, n) => `${name}, line ${n}: the tide goes out twice a day and leaves the boats leaning on the sand`), `${name} ends`)))
    const wrong = []
    for (let n = 0; n < 4; n++) {
      const [at, to] = n % 2 ? [1, 0] : [0, 1]
      await openAtEnd(pair[at], `${names[at]} begins`, true)
      await h.keyboard.press('Meta+ArrowDown'); await wait(200)
      await h.keyboard.type(` leaving${n}`, { delay: 30 })
      await send('capture', pair[to])
      await h.waitForFunction(([sel, words]) => [...document.querySelectorAll(sel)].some((one) => one.checkVisibility() && one.textContent.includes(words)), [ED, `${names[to]} begins`], { timeout: 20000 })
      await wait(1500)
      if (!kept(pair[at]).includes(` leaving${n}`)) wrong.push(`leaving${n} is not in ${names[at]}`)
      for (const [one, name] of names.entries()) if (!kept(pair[one]).includes(`${name} begins`) || kept(pair[one]).includes(names[1 - one])) wrong.push(`${name} holds the other's words after leaving${n}`)
    }
    check('the last word typed as the next note is opened is kept in its own note, and the next note keeps its own words', !wrong.length, wrong.join('; '))
    // The note the steps after this write in.
    await openAtEnd(id, 'Keeps probe last line')
  }

  // --- written on without a pause, and a name half typed (24 Dec)
  {
    const quick = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc('Keeps probe hurried line'))
    await openAtEnd(quick, 'Keeps probe hurried line')
    const from = Date.now()
    for (let n = 0; Date.now() - from < 5500; n++) await h.keyboard.type(` hurried${n}`, { delay: 30 })
    const meanwhile = kept(quick)
    check('written on without a pause: the words are in the book meanwhile, not only once you stop', meanwhile.includes(' hurried5 '), meanwhile.slice(-120))

    // A title half typed, then the key to the next note: it is that note's title, and the next note keeps its own.
    const names = ['Keeps probe older name', 'Keeps probe newer name']
    const pair = []
    for (const title of names) pair.push(await h.evaluate(async ([title, body]) => { const id = await window.api.captures.create({ kind: 'note', body }); await window.api.captures.save(id, { status: 'filed', title }); return id }, [title, doc(`Words under ${title}`)]))
    const titles = () => pair.map((one) => book('select title from captures where id = ?', one)[0].title)
    const title = () => h.locator('[data-open] [data-page-title] .ProseMirror').filter({ visible: true }).first()
    const inTitle = async (words) => {
      await title().click(); await h.keyboard.press('Meta+ArrowRight')
      if (await title().evaluate((one) => one.getAttribute('data-vim-mode') === 'normal')) await h.keyboard.press('a')
      await h.keyboard.type(words, { delay: 20 })
    }
    const opened = () => h.evaluate(() => [...document.querySelectorAll('[data-open]')].find((one) => one.checkVisibility())?.getAttribute('data-open'))
    await openAtEnd(pair[1], `Words under ${names[1]}`)
    await inTitle(' halftyped')
    // ⌃⌥J: the next item, even while writing in the open one.
    await h.keyboard.press('Control+Alt+KeyJ'); await wait(1500)
    const next = await opened()
    const strays = book("select id, title from captures where title like '%halftyped%'").map((one) => one.id)
    check('a title half typed, then on to the next note by the key: it is kept as that note’s own, and no other is renamed', next !== pair[1] && strays.join() === pair[1] && titles()[0] === names[0], JSON.stringify({ moved: next !== pair[1], strays: strays.map((one) => pair.indexOf(one)), titles: titles() }))
    // ↵ ends a title and goes on into the words under it: what is typed next is written there. Only left, those letters
    // were the page's keys (“Typed on the right.” opened Questions).
    await openAtEnd(pair[0], `Words under ${names[0]}`)
    await inTitle(' ended'); await h.keyboard.press('Enter'); await h.keyboard.type('Straight on. ', { delay: 20 }); await wait(1200)
    const on = kept(pair[0])
    check('↵ ends a note’s title and goes on into its words: the title is kept, and what is typed next is written at their start', titles()[0] === `${names[0]} ended` && on.includes(`Straight on. Words under ${names[0]}`), JSON.stringify({ title: titles()[0], on: on.slice(0, 200) }))

    // Words kept out of a note keep the names linked in them: a gem of them, and a task.
    const named = await h.evaluate(([to, doc]) => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [...doc.content, { type: 'paragraph', content: [{ type: 'noteLink', attrs: { id: to, label: 'Mary Shelley' } }, { type: 'text', text: ' gives him Milton to read' }] }] } }), [quick, doc('Keeps probe names line')])
    await openAtEnd(named, 'gives him Milton to read')
    await h.keyboard.press('Shift+Meta+ArrowLeft'); await wait(400)
    await h.keyboard.press('Control+Meta+KeyI'); await wait(1200)
    const gems = book("select title, body from captures where remembered_at is not null and id != ? and body like '%gives him Milton to read%'", named)
    check('a line that names someone, kept as a gem: the name is in it', gems.length === 1 && /Mary Shelley/.test(gems[0].body + gems[0].title), JSON.stringify(gems).slice(0, 300))
    await openAtEnd(named, 'gives him Milton to read')
    await h.keyboard.press('Shift+Meta+ArrowLeft'); await wait(500)
    await h.locator('button[aria-label="Task"], [data-make-tasks]').filter({ visible: true }).first().click({ timeout: 5000 }).catch(() => {}); await wait(1200)
    const made = book("select title, origin_capture_id as origin from tasks where title like '%gives him Milton%'")
    check('the same line made a task: whole, the name in it, from this note', made.length === 1 && made[0].title === 'Mary Shelley gives him Milton to read' && made[0].origin === named, JSON.stringify(made))
    await openAtEnd(id, 'Keeps probe last line')
  }

  // --- a card written on a line, then taken out
  await h.keyboard.press('Meta+ArrowDown')
  await h.keyboard.press('Enter')
  await h.keyboard.type('What carries oxygen :: Haemoglobin', { delay: 20 })
  await wait(2000)
  check('a "question :: answer" line typed makes its card', cards(id).length === 1 && cards(id)[0].prompt === 'What carries oxygen' && cards(id)[0].body === '"Haemoglobin"', JSON.stringify(cards(id)))
  await h.keyboard.type(' in red cells', { delay: 20 })
  await wait(2000)
  check('the line edited keeps one card, with the new answer', cards(id).length === 1 && cards(id)[0].body === '"Haemoglobin in red cells"', JSON.stringify(cards(id)))
  // The line is picked to its start and taken out, with the empty line it leaves.
  await h.keyboard.press('Shift+Meta+ArrowLeft')
  await h.keyboard.press('Backspace')
  await h.keyboard.press('Backspace')
  await wait(2000)
  check('the line taken out takes its card out', cards(id).length === 0 && !kept(id).includes('Haemoglobin'), JSON.stringify(cards(id)))

  // --- #bit makes it private, once
  const secret = () => book('select private from captures where id = ?', id)[0].private
  check('before #bit the note is not private', secret() === 0)
  await h.keyboard.press('Meta+ArrowDown')
  await h.keyboard.type(' #bit', { delay: 30 })
  await wait(1600)
  // The tag, kept, makes the Properties strip taller and the line goes down with it: the open list goes too, never left
  // where the line had been, over its words, nor against the page's edge.
  const list = await h.evaluate(() => {
    const at = document.querySelector('[data-tag-menu]')?.getBoundingClientRect(), mark = getSelection()?.getRangeAt(0).getBoundingClientRect()
    return at && mark ? { under: Math.round(at.top - mark.bottom), edge: Math.round(innerWidth - at.right) } : null
  })
  check('the tag list stays under the line as the page moves it down, clear of the edge', !!list && list.under >= 0 && list.under < 24 && list.edge >= 20, JSON.stringify(list))
  check('#bit typed in makes the note private', secret() === 1 && kept(id).includes('#bit'), String(secret()))
  await v('private', 'captures', id, false)
  await h.keyboard.type(' and more', { delay: 30 })
  await wait(1600)
  check('taken off by hand, it stays off through the next save', secret() === 0 && kept(id).includes('#bit and more'), String(secret()))

  // --- a day's page and a week's page, two editors on one page: the owner lost words to a second editor saving its
  // older copy over them (12 Dec). Typed here, and before that is saved the same page is written in elsewhere (the other
  // window or pane, saved as its editor saves: with the words it last saw); both are kept, here and in the book.
  for (const [name, open, sel, table, key] of [
    ['day', () => send('day', new Date().toLocaleDateString('en-CA')), '[data-day-write] .ProseMirror', 'day_pages', 'day'],
    ['week', () => go('weekpage'), '[data-week-write] .ProseMirror', 'period_pages', 'period']
  ]) {
    await open()
    await h.waitForSelector(sel, { timeout: 20000 })
    await wait(800)
    // A person clicks just after the last word to write on, as openAtEnd does. The editor's middle can be a link:
    // the sandbox's week names its goal there, and a click on a link opens it ("Click to open"), so the typing
    // went to the goal's page and never reached the week.
    const end = await h.evaluate((sel) => {
      const line = [...document.querySelector(sel).querySelectorAll('p')].at(-1)
      const range = document.createRange()
      range.selectNodeContents(line)
      const box = [...range.getClientRects()].at(-1) ?? line.getBoundingClientRect()
      return { x: box.right - 1, y: box.top + box.height / 2 }
    }, sel)
    await h.mouse.click(end.x, end.y)
    await h.keyboard.press('Meta+ArrowDown')
    await h.keyboard.type(` ${name}-typed-once`, { delay: 30 })
    await wait(1600)
    const row = book(`select ${key} as id, body from ${table} where body like ?`, `%${name}-typed-once%`)[0]
    check(`a ${name}'s page: typed words are in the book once it has rested`, !!row, JSON.stringify(row ?? null).slice(0, 160))
    if (!row) continue
    const seen = JSON.parse(row.body)
    const theirs = JSON.parse(row.body)
    theirs.content.unshift({ type: 'paragraph', content: [{ type: 'text', text: `${name}-written-elsewhere` }] })
    await h.keyboard.type(` ${name}-mine`, { delay: 30 })
    const elsewhere = name === 'day' ? await v('notes:day:save', row.id, { body: theirs, base: seen }) : await v('period:save', row.id, { body: theirs, base: seen })
    const now = () => String(book(`select body from ${table} where ${key} = ?`, row.id)[0]?.body ?? '')
    check(`a ${name}'s page: the other place's save landed while the typing here waited`, elsewhere === true && now().includes(`${name}-written-elsewhere`) && !now().includes(`${name}-mine`), JSON.stringify(elsewhere))
    await wait(2200)
    check(`a ${name}'s page, two editors: the words written elsewhere are still there`, now().includes(`${name}-written-elsewhere`), now().slice(0, 200))
    check(`a ${name}'s page, two editors: the words typed here were kept too`, now().includes(`${name}-typed-once ${name}-mine`), now().slice(-200))
    check(`a ${name}'s page: the editor shows both`, await h.evaluate(([sel, a, b]) => { const text = document.querySelector(sel)?.textContent ?? ''; return text.includes(a) && text.includes(b) }, [sel, `${name}-written-elsewhere`, `${name}-mine`]))
    // A save that does not say what it last saw is refused, never written blind.
    const blind = await v(name === 'day' ? 'notes:day:save' : 'period:save', row.id, { body: seen }).then(() => 'written', (error) => String(error?.message ?? error))
    check(`a ${name}'s page: a save that does not say what it last saw is refused`, blind !== 'written' && now().includes(`${name}-mine`), blind)
  }

  // --- the notes related by tag follow a save: a saved note's tags are read after it, by the reading thread
  const tagged = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc('Related probe first note #relprobe'))
  const plainOne = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc('Related probe second note', 'Related probe last line'))
  const relatedTo = async (one) => (await v('related', one)).map((row) => row.id)
  check('before its tag is typed, a note is not related to the one that carries it', !(await relatedTo(tagged)).includes(plainOne))
  await openAtEnd(plainOne, 'Related probe last line')
  await h.keyboard.type(' #relprobe', { delay: 30 })
  await wait(1600)
  check('a tag typed into a note makes it related to the note that carries it, both ways, once saved', kept(plainOne).includes('#relprobe') && (await relatedTo(tagged)).includes(plainOne) && (await relatedTo(plainOne)).includes(tagged), kept(plainOne).slice(-120))
  await h.evaluate(([id, body]) => window.api.captures.save(id, { body }), [plainOne, doc('Related probe second note', 'Related probe last line, its tag taken out')])
  check('the tag taken out again, it no longer is', !(await relatedTo(tagged)).includes(plainOne) && !(await relatedTo(plainOne)).includes(tagged))

  // --- kept once (work list "Hardening 3", the owner 12 Dec: "i want proof and restuls that it was all done"): a
  // person types a line and sends it at once, a beat later, or after a pause, and each send keeps exactly one copy,
  // whole. Quick capture (⌘↵) and a note's thought bar (↵), at 0, 100 and 500 ms after the last key, and a double press
  // of the send key, as a hurried hand does. The box's own draft never comes back after a send either (App.tsx submit:
  // "Quit before the box has gone, and it is kept once, not kept and back as a draft").
  try {
    const BOX_ED = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
    const box = c.page
    const stamp = `q${Date.now().toString(36)}`
    const settle = async (count, want = 1) => {
      // Up to 5 s for the first copy to land, then 1.5 s more for a second one that should never come.
      for (let i = 0; i < 50 && (await count()) < want; i++) await wait(100)
      await wait(1500)
      return count()
    }
    const boxCopies = (words) => h.evaluate((w) => window.api.captures.list().then((all) => all.filter((one) => (one.label ?? '').includes(w)).map((one) => one.label)), words)
    const sendFromBox = async (words, after, twice = false) => {
      await c.boxUp()
      await box.waitForSelector(BOX_ED, { state: 'visible', timeout: 8000 })
      await box.click(BOX_ED)
      const left = await box.evaluate((sel) => document.querySelector(sel)?.textContent ?? '', BOX_ED)
      await box.keyboard.type(words, { delay: 25 })
      if (after) await box.waitForTimeout(after)
      await box.keyboard.press('Meta+Enter')
      if (twice) await box.keyboard.press('Meta+Enter')
      return left
    }
    let firstNote = null
    for (const after of [0, 100, 500]) {
      const words = `Kept once box ${after} ms ${stamp}`
      const left = await sendFromBox(words, after)
      check(`quick capture at ${after} ms: the box opened empty, nothing of the last send back as a draft`, !left.includes(stamp), JSON.stringify(left.slice(0, 120)))
      const n = await settle(async () => (await boxCopies(words)).length)
      check(`quick capture, ⌘↵ ${after} ms after the last key: kept exactly once, every word`, n === 1, `${n} copies of "${words}"; with the stamp: ${JSON.stringify(await boxCopies(stamp))}`)
      if (after === 0) firstNote = (await h.evaluate((w) => window.api.captures.list().then((all) => all.find((one) => (one.label ?? '').includes(w))?.id ?? null), words))
    }
    {
      const words = `Kept once box twice ${stamp}`
      await sendFromBox(words, 0, true)
      const n = await settle(async () => (await boxCopies(words)).length)
      check('quick capture, ⌘↵ pressed twice in a row: kept exactly once', n === 1, `${n} copies`)
    }
    await c.boxAway()
    await c.mainUp()

    // A note's thought bar, on the note just caught: opened as a click on it would, then the bar clicked into.
    check('the note caught at 0 ms is in the book, to write a thought under', !!firstNote)
    if (firstNote) {
      await send('capture', firstNote)
      const field = h.locator('[data-thought-dock] [data-plain-field] .ProseMirror').first()
      // Their own setting first: with “A thought for later” off (the owner's book has it off) the note is the page
      // alone, and the thoughts below are this walk's run on the sandbox to check.
      const barOn = (await v('settings')).thoughtBar !== false
      const there = barOn && await field.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false)
      if (barOn) check('the note opens with its thought bar at the foot', there, await h.evaluate(() => document.querySelector('[data-page]')?.getAttribute('data-page') ?? 'no page'))
      else check('with the thought bar off in Settings, the note opens with none at its foot', await h.locator('[data-open]').first().waitFor({ timeout: 10000 }).then(() => true, () => false) && !(await h.locator('[data-thought-dock]').count()))
      const thoughts = async (words) => (await v('glosses', firstNote)).filter((one) => one.body === words).length
      const all = async () => (await v('glosses', firstNote)).map((one) => one.body)
      const sendThought = async (words, after, twice = false) => {
        await field.click()
        await wait(150)
        await h.keyboard.type(words, { delay: 25 })
        if (after) await wait(after)
        await h.keyboard.press('Enter')
        if (twice) await h.keyboard.press('Enter')
      }
      if (there) {
        for (const after of [0, 100, 500]) {
          const words = `Kept once thought ${after} ms ${stamp}`
          await sendThought(words, after)
          const n = await settle(() => thoughts(words))
          check(`thought bar, ↵ ${after} ms after the last key: kept exactly once, every word`, n === 1, `${n} copies; the note's thoughts: ${JSON.stringify(await all())}`)
          const emptied = await field.evaluate((one) => one.textContent ?? '')
          check(`thought bar at ${after} ms: the field is empty again for the next one`, !emptied.includes(stamp), JSON.stringify(emptied.slice(0, 120)))
        }
        const words = `Kept once thought twice ${stamp}`
        await sendThought(words, 0, true)
        const n = await settle(() => thoughts(words))
        check('thought bar, ↵ pressed twice in a row: kept exactly once', n === 1, `${n} copies`)
        // Half a thought, the next note, and back: it is there again, and never on the other note.
        await field.click(); await h.keyboard.type('Half a thought', { delay: 25 })
        const said = () => field.evaluate((one) => one.textContent ?? '')
        await send('capture', id); await wait(900)
        const elsewhere = await said()
        await send('capture', firstNote); await wait(900)
        const again = await said()
        check('half a thought written, the next note and back: it is still there, on its own note only', again === 'Half a thought' && !elsewhere.includes('Half'), JSON.stringify({ elsewhere, again }))
        await field.click(); await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace')
        await h.keyboard.press('Escape')
      }
    }
  } catch (error) {
    check('kept once: the chapter ran to its end', false, error?.stack ?? String(error))
    await c.boxAway().catch(() => {})
    await c.mainUp().catch(() => {})
  }

  // --- a small field left without a click. React turns its events off while it changes the page, so a field taken away
  // with the caret in it was never told it was left: words typed in “Behind the answer”, a step's name or a page number
  // were gone after ⌘[ (the second hunt, 22 Dec). Written in as a person does, then the page changed by the key.
  {
    const card = book("select id, prompt from nuggets where tier = 'card' and archived_at is null and coalesce(private, 0) = 0 and coalesce(context, '') = '' and coalesce(why, '') = '' order by created_at limit 1")[0]
    const step = book("select k.id, k.title, k.step_of as parent from tasks k join tasks p on p.id = k.step_of where k.status = 'open' and p.status = 'open' and k.title not like '%#%' order by k.created_at limit 1")[0]
    const quote = await h.evaluate((body) => window.api.captures.create({ kind: 'quote', body, attribution: 'Keeps probe author', medium: 'Keeps probe book' }), doc('Keeps probe quoted words'))
    const back = async () => { await h.keyboard.press('Meta+BracketLeft'); await wait(900) }
    /** The field clicked at its end and written in. */
    const write = async (field, words) => {
      await field.waitFor({ timeout: 15000 })
      await field.click()
      await h.keyboard.press('Meta+ArrowRight')
      await h.keyboard.type(words, { delay: 25 })
      const caret = await field.evaluate((el) => el === document.activeElement)
      await back()
      return { caret, left: !(await field.isVisible().catch(() => false)) }
    }
    await go('stats')
    await send('card', card.id)
    // “Behind the answer” is in the card's Details, beside it.
    const details = h.locator('[data-pane]:visible button[aria-label="Details"]').first()
    if (await details.getAttribute('aria-pressed') !== 'true') await details.click()
    await h.locator('[data-pane]:visible [data-details-group="Behind the answer"]').first().waitFor({ timeout: 15000 })
    // Empty, it is folded under its name.
    const fold = h.locator('[data-pane]:visible [data-details-group="Behind the answer"] button[aria-expanded="false"]').first()
    if (await fold.isVisible({ timeout: 5000 }).catch(() => false)) await fold.click()
    let how = await write(h.locator('[data-pane]:visible textarea[placeholder^="The picture, the bigger story"]').first(), 'keeps-behind')
    const behind = book('select context from nuggets where id = ?', card.id)[0].context
    check('“Behind the answer”, then ⌘[ with the caret in it: the words are kept', how.caret && how.left && behind === 'keeps-behind', JSON.stringify({ how, behind }))
    await go('stats')
    await send('task', step.parent)
    how = await write(h.locator('[data-pane]:visible [data-subtask-row]').filter({ has: h.locator(`[data-task-tick][aria-label=${JSON.stringify(step.title)}]`) }).locator('[data-task-input]').first(), ' keeps-step')
    const named = book('select title from tasks where id = ?', step.id)[0].title
    check('a step’s name, then ⌘[ with the caret in it: the name is kept', how.caret && how.left && named === `${step.title} keeps-step`, JSON.stringify({ how, was: step.title, named }))
    await go('stats')
    await send('capture', quote)
    how = await write(h.locator('[data-pane]:visible input[aria-label="Page or place in its source"]').first(), '49')
    const paged = book('select fields from captures where id = ?', quote)[0].fields
    check('a quote’s page number, then ⌘[ with the caret in it: the number is kept', how.caret && how.left && JSON.parse(paged ?? '{}').location === '49', JSON.stringify({ how, paged }))

    // The window gone within the half second a thing takes to be seen (a reload is a window going, as its page is told):
    // the last words in “One at a time”, and a task just ticked.
    const read = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc('Keeps probe reading line'))
    await v('queue:add', [read], true)
    await go('queue')
    await h.locator('[data-page="queue"] button', { hasText: 'Start reading' }).first().click()
    await h.locator('[data-read-lock="locked"]').first().click(); await wait(600)
    const line = await h.evaluate(() => {
      const p = [...document.querySelectorAll('.mf-read .ProseMirror p, [role="dialog"] .ProseMirror p')].find((one) => one.textContent.includes('Keeps probe reading line'))
      const box = p?.getBoundingClientRect()
      return box ? { x: box.left + 60, y: box.top + 10 } : null
    })
    await h.mouse.click(line.x, line.y); await h.keyboard.press('Meta+ArrowRight')
    if (await h.evaluate(() => document.querySelector('[data-vim-mode="normal"]') !== null)) await h.keyboard.press('a')
    await h.keyboard.type(' keeps-reading')
    await h.reload(); await wait(2500)
    check('“One at a time”: the window gone straight after the last word, every word is kept', kept(read).includes('Keeps probe reading line keeps-reading'), kept(read).slice(-160))
    await go('today')
    const row = h.locator('[data-pane]:visible [data-task-row][data-id]').filter({ has: h.locator('[data-task-tick][aria-checked="false"]') }).first()
    const ticked = await row.getAttribute('data-id')
    const before = book('select status, due_at from tasks where id = ?', ticked)[0]
    await row.locator('[data-task-tick]').first().click()
    await h.reload(); await wait(2500)
    const after = book('select status, due_at from tasks where id = ?', ticked)[0]
    check('a task ticked and the window gone while its line was leaving: it is done', after.status === 'done' || after.due_at !== before.due_at, JSON.stringify({ before, after }))
  }

  // --- the Markdown copy: after a rest, and at a quit
  // Where this book's copies go, as the app says (Settings shows the same): the sandbox keeps them in its own folder, a
  // real book in backups/books/<its id> under the run's data folder.
  const copies = join((await v('backups:where')).replace(/^~/, homedir()), 'captures')
  if (['haligtree', 'mindflow'].some((name) => copies.includes(`Application Support/${name}`)) || copies.includes('Mobile Documents')) throw new Error(`never the real backups: ${copies}`)
  const copyOf = (id) => {
    const number = book('select number from captures where id = ?', id)[0].number
    const name = existsSync(copies) ? readdirSync(copies).find((one) => new RegExp(`^[A-Z]+-${number}\\.md$`).test(one)) : null
    return name ? readFileSync(join(copies, name), 'utf8') : ''
  }
  // An ordinary note: its copy is there with its save, its properties at its top as the export writes them (the
  // owner, 19 Dec: "each type indicates all its info in the properties").
  const other = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc('Copy probe first line', 'Copy probe last line'))
  await v('notes:fields:set', 'captures', other, 'location', 'p. 7')
  await openAtEnd(other, 'Copy probe last line')
  await h.keyboard.type(' marker-small', { delay: 30 })
  await wait(1100)
  check("an ordinary note's Markdown copy is there with its save, its properties in its frontmatter", kept(other).includes('marker-small') && copyOf(other).includes('Copy probe last line marker-small')
    && /^---\n[\s\S]*\nlocation: "p\. 7"\n[\s\S]*---\n/.test(copyOf(other)), JSON.stringify(copyOf(other).slice(0, 200)))
  // A long note (past 200,000 letters as kept): its copy is made apart from its saves.
  // Said by someone, in a book: its page has the number of the page it is on, the small field the quit is made from.
  const long = await h.evaluate((body) => window.api.captures.create({ kind: 'quote', attribution: 'Keeps probe author', medium: 'Keeps probe book', body }),
    doc('Long copy probe first line', ...Array.from({ length: 2600 }, (_, n) => `Filler line ${n} of the long copy probe, with enough words on it to count as a line of a note.`)))
  console.log(`  (the long note: ${kept(long).length.toLocaleString()} letters as kept)`)
  await openAtEnd(long, 'Long copy probe first line', true)
  await h.keyboard.type(' marker-one', { delay: 30 })
  await wait(1100)
  check("a long note's words are in the book before their Markdown copy is", kept(long).includes('first line marker-one') && !copyOf(long).includes('marker-one'), JSON.stringify(copyOf(long).slice(0, 120)))
  await wait(2600)
  check('its Markdown copy follows once the note has rested', copyOf(long).includes('Long copy probe first line marker-one'), JSON.stringify(copyOf(long).slice(0, 160)))
  // Typed, then left before it has rested: the copy is made as the note is left.
  await h.keyboard.type(' marker-two', { delay: 30 })
  await wait(1100)
  check('typed again: saved, its copy still to come', kept(long).includes('marker-two') && !copyOf(long).includes('marker-two'))
  await openAtEnd(other, 'Copy probe last line')
  await wait(600)
  check('left before it rested: its copy is made as the note is left', copyOf(long).includes('marker-one marker-two'), JSON.stringify(copyOf(long).slice(0, 160)))
  // A note gone past on the way to another is no return to it; one open in front of you for ten seconds is (the owner, 22 Dec: "i dont
  // want me cycling through notes to count, if i open , look then leave, that cant count").
  const [glanced, stayed] = [await h.evaluate((body) => window.api.captures.create({ body }), doc('Glanced at probe line')), await h.evaluate((body) => window.api.captures.create({ body }), doc('Stayed with probe line'))]
  await openAtEnd(glanced, 'Glanced at probe line'); await wait(800)
  await openAtEnd(stayed, 'Stayed with probe line'); await wait(10_800)
  const goneBack = book('select id from note_open_days where id in (?, ?)', glanced, stayed).map((row) => row.id)
  check('a note looked at and left is not counted as gone back to; one open for ten seconds is', goneBack.join() === stayed, JSON.stringify({ goneBack, glanced, stayed }))
  // Typed, then the app quit before it has rested: the copy is written on the way out.
  await openAtEnd(long, 'Long copy probe first line', true)
  await h.keyboard.type(' marker-three', { delay: 30 })
  await wait(1100)
  check('typed once more: saved, its copy still to come', kept(long).includes('marker-three') && !copyOf(long).includes('marker-three'))
  await h.locator('[data-pane]:visible input[aria-label="Page or place in its source"]').first().click()
  await h.keyboard.type('77', { delay: 25 })
  const gone = new Promise((ended) => electron.process().once('exit', ended))
  await electron.evaluate(({ app }) => setTimeout(() => app.quit(), 50))
  const how = await Promise.race([gone.then(() => 'exited'), new Promise((ended) => setTimeout(() => ended('still running'), 10_000))])
  check('quit: the app ends', how === 'exited', how)
  check('quit: the Markdown copy holds the last words saved', copyOf(long).includes('marker-three'), JSON.stringify(copyOf(long).slice(0, 200)))
  const number = book('select fields from captures where id = ?', long)[0].fields
  check('quit with the caret in a small field: what was typed in it is kept', JSON.parse(number ?? '{}').location === '77', String(number))
  // Wherever on the line the caret was put back to as the note reopened: every word typed is there.
  check('quit: the last words are in the book, with all typed before them', ['marker-one', 'marker-two', 'marker-three'].every((one) => kept(long).includes(one)), JSON.stringify(kept(long).slice(160, 330)))
} catch (error) {
  check('the probe ran to its end', false, error?.stack ?? String(error))
} finally {
  await c.close()
}
done()
