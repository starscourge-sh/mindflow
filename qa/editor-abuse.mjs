// The note editor, used the way a person would: the block grip, Turn into,
// slash, the markdown marks, the selection bar, and Vim on and off.
// A block-type change must not leave a second bullet, or a heading, quote,
// or code block still sitting inside the list.
//   npx electron-vite build --outDir out-ed
//   QA_DATA=$(mktemp -d) QA_ARGS=--sandbox QA_ENTRY=$PWD/out-ed/main/index.js HALIGTREE_QA_AWAY=1 SHOTS=<dir> node qa/editor-abuse.mjs
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
import { writeNote } from './write-note.mjs'
process.env.QA_ARGS ??= '--sandbox'
// Hal AI stood in (main/write.ts answers), so Writing help is on the selection bar on any Mac and no step waits on a model.
process.env.HALIGTREE_QA_CAPS ??= 'ai'

const SHOTS = process.env.SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check: raw, done } = checks()
const check = (name, ok, detail = '') => raw(name, ok, detail && typeof detail === 'object' ? JSON.stringify(detail) : String(detail))
const c = await sandbox({ width: 1280, height: 900, seeded: false })
const { h, v } = c
h.setDefaultTimeout(8000)
const wait = (ms) => h.waitForTimeout(ms)
const text = (value) => ({ type: 'text', text: value })
const para = (value) => ({ type: 'paragraph', content: value ? [text(value)] : [] })
const item = (value) => ({ type: 'listItem', content: [para(value)] })
const task = (value) => ({ type: 'taskItem', attrs: { checked: false }, content: [para(value)] })
const doc = (...content) => ({ type: 'doc', content })
const bullet = (value) => doc({ type: 'bulletList', content: [item(value)] })
const numbered = (value) => doc({ type: 'orderedList', content: [item(value)] })
const checks_ = (value) => doc({ type: 'taskList', content: [task(value)] })

const read = () => h.evaluate(() => {
  const ed = document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)')?.editor
  if (!ed) return { tree: 'NO EDITOR', bad: ['no editor'], vim: '', text: '' }
  const lines = []
  const bad = []
  const walk = (node, depth) => {
    if (node.isText) {
      lines.push(`${'  '.repeat(depth)}${JSON.stringify(node.text)}`)
      return
    }
    let label = node.type.name
    if (node.attrs?.level) label += ':' + node.attrs.level
    if (node.type.name === 'taskItem') label += node.attrs.checked ? ':on' : ':off'
    lines.push(`${'  '.repeat(depth)}${label}`)
    if (node.type.name === 'listItem' || node.type.name === 'taskItem') {
      let lists = 0
      let heading = false
      let quote = false
      let code = false
      let empty = false
      node.forEach((child) => {
        if (['bulletList', 'orderedList', 'taskList'].includes(child.type.name)) lists++
        if (child.type.name === 'heading') heading = true
        if (child.type.name === 'blockquote') quote = true
        if (child.type.name === 'codeBlock') code = true
        if (child.type.name === 'paragraph' && child.content.size === 0) empty = true
      })
      if (lists) bad.push(empty ? 'empty line over a nested list' : 'a list inside a list item')
      if (heading) bad.push('heading still inside the list')
      if (quote) bad.push('quote still inside the list')
      if (code) bad.push('code still inside the list')
    }
    node.forEach((child) => walk(child, depth + 1))
  }
  walk(ed.state.doc, 0)
  return { tree: lines.join('\n'), bad, vim: ed.view.dom.getAttribute('data-vim-mode') ?? '', text: ed.getText() }
})

const open = async (body) => {
  const id = await v('article:new')
  await writeNote(c, id, { body })
  return id
}
const caret = (word) => h.evaluate((word) => {
  const ed = document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor
  let at = 0
  ed.state.doc.descendants((node, pos) => {
    if (!at && node.isText && node.text === word) at = pos
  })
  ed.chain().focus().setTextSelection(at + 1).run()
}, word)
const atStart = (word) => h.evaluate((word) => {
  const ed = document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor
  let at = 0
  ed.state.doc.descendants((node, pos) => {
    if (!at && node.isText && node.text === word) at = pos
  })
  ed.chain().focus().setTextSelection(at).run()
}, word)

const menu = async (word) => {
  await caret(word)
  const line = h.locator('[data-open] .ProseMirror p, [data-open] .ProseMirror pre, [data-open] .ProseMirror summary', { hasText: new RegExp(`^${word}$`) }).first()
  await line.click({ button: 'right' })
  await h.locator('.tiptap-block-menu').first().waitFor({ timeout: 4000 })
  // The first time, with the window's room under it: the menu is whole, its last row never cut in half under a fading
  // foot ("Move to…" half drawn with 500px free below, 13 Dec gate).
  if (!menuLooked) {
    menuLooked = true
    await wait(350)
    const whole = await h.evaluate(() => {
      const list = document.querySelector('.tiptap-block-menu:not(.tiptap-block-menu-sub) .tiptap-block-menu-list')
      const box = list?.closest('.tiptap-block-menu')?.getBoundingClientRect()
      // And its foot drawn whole: the fade at a list's end is only for a list that truly scrolls.
      const fade = parseFloat(getComputedStyle(list ?? document.body).getPropertyValue('--mf-more')) || 0
      return list && box ? { hidden: list.scrollHeight - list.clientHeight, room: Math.round(innerHeight - box.bottom), fade } : null
    })
    check('the block menu shows every row when the window has room for it, its last row unfaded', !!whole && ((whole.hidden <= 1 && whole.fade < 1) || whole.room < 24), JSON.stringify(whole))
  }
}
let menuLooked = false

const turn = async (word, into) => {
  await menu(word)
  await h.locator('[data-turn-into-sub]').hover()
  await wait(200)
  const row = h.locator('.tiptap-block-menu-sub .tiptap-slash-menu-title', { hasText: new RegExp(`^${into}$`) })
  if (!(await row.count())) {
    const titles = await h.locator('.tiptap-slash-menu-title').allTextContents()
    await h.keyboard.press('Escape')
    return { missing: true, titles, ...(await read()) }
  }
  await row.click()
  await wait(250)
  return read()
}

const want = (got, { text: words, has, lacks, clean }) => {
  if (got.missing) return false
  const tree = got.tree ?? ''
  if (words) {
    const plain = String(got.text ?? '').replace(/\s+/g, ' ').trim()
    if (plain !== words) return false
  }
  if (has && !has.every((one) => tree.includes(one))) return false
  if (lacks && lacks.some((one) => tree.includes(one))) return false
  if (clean && got.bad?.length) return false
  return true
}

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await h.evaluate(() => localStorage.setItem('vim', 'off'))
  const skip = h.locator('[data-skip-intro]')
  if (await skip.count()) {
    await skip.click()
    await wait(200)
    const leave = h.locator('[data-skip]')
    if (await leave.count()) await leave.click()
    await wait(300)
  }

  const kinds = [
    ['Text', { has: ['paragraph'], lacks: ['listItem', 'bulletList'], clean: true }],
    ['Heading 1', { has: ['heading:1'], lacks: ['listItem', 'bulletList'], clean: true }],
    ['Heading 2', { has: ['heading:2'], lacks: ['listItem'], clean: true }],
    ['Heading 3', { has: ['heading:3'], lacks: ['listItem'], clean: true }],
    ['Bulleted list', { has: ['bulletList', 'listItem'], lacks: ['heading'], clean: true }],
    ['Numbered list', { has: ['orderedList'], lacks: ['bulletList'], clean: true }],
    ['Checklist', { has: ['taskList', 'taskItem'], lacks: ['bulletList'], clean: true }],
    ['Quote', { has: ['blockquote'], lacks: ['listItem'], clean: true }],
    ['Code', { has: ['codeBlock'], lacks: ['listItem'], clean: true }],
    ['Toggle', { has: ['details'], lacks: ['listItem'], clean: true }],
    ['Callout', { has: ['callout'], lacks: ['listItem'], clean: true }]
  ]
  let shot = false
  for (const [into, expect] of kinds) {
    await open(bullet('Milk'))
    let got
    try {
      got = await turn('Milk', into)
    } catch (error) {
      await h.keyboard.press('Escape').catch(() => {})
      await h.mouse.move(40, 40)
      await wait(200)
      try {
        got = await turn('Milk', into)
      } catch (again) {
        check(`turn a bullet into ${into}`, false, (again.message ?? error.message ?? String(again)).slice(0, 240))
        await h.keyboard.press('Escape').catch(() => {})
        continue
      }
    }
    if (!shot && SHOTS) {
      await open(bullet('Milk'))
      try {
        await menu('Milk')
        await h.locator('[data-turn-into-sub]').hover()
        await wait(200)
        await h.screenshot({ path: `${SHOTS}/turn-into.png` })
      } catch { /* the menu shot is extra */ }
      await h.keyboard.press('Escape').catch(() => {})
      await open(bullet('Milk'))
      got = await turn('Milk', into)
      shot = true
    }
    // Whatever it is now, line 1's number stands on its words (22 Dec: a toggle's stood on the empty line inside it).
    const [number, words] = await h.evaluate(() => {
      const mid = (one) => { const r = one?.getBoundingClientRect(); return r ? r.top + r.height / 2 : null }
      const page = [...document.querySelectorAll('[data-open] .tiptap.ProseMirror')].find((one) => one.checkVisibility())
      const text = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      // The words on the line, not the ones a checkbox keeps out of sight for a screen reader (its label says “Milk” too).
      while (text.nextNode()) if (text.currentNode.textContent.includes('Milk') && !text.currentNode.parentElement.closest('label')) { range.selectNodeContents(text.currentNode); break }
      return [mid([...document.querySelectorAll('[data-open] .mf-lines > .mf-line')].find((one) => one.checkVisibility())), mid(range)]
    })
    check(`…and its number is level with its words (${into})`, number !== null && Math.abs(number - words) <= 6, JSON.stringify({ number, words }))
    check(`turn a bullet into ${into}`, want(got, { text: 'Milk', ...expect }), got.missing ? got.titles : `${(got.bad ?? []).join('; ')}\n${got.tree}`)
  }

  await open(numbered('Milk'))
  const asBullet = await turn('Milk', 'Bulleted list')
  check('turn a number into a bullet, one list', want(asBullet, { text: 'Milk', has: ['bulletList'], lacks: ['orderedList'], clean: true }), asBullet.tree)

  await open(checks_('Milk'))
  const asNumber = await turn('Milk', 'Numbered list')
  check('turn a checkbox into a number, one list', want(asNumber, { text: 'Milk', has: ['orderedList'], lacks: ['taskList'], clean: true }), asNumber.tree)

  const typeAt = async (body, word, keys, whole = false) => {
    await open(body)
    await h.evaluate(({ word, keys, whole }) => {
      const ed = document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor
      let at = 1
      if (word) {
        ed.state.doc.descendants((node, pos) => {
          if (node.isText && node.text === word) at = pos
        })
      }
      ed.chain().focus().setTextSelection(at).run()
      const view = ed.view
      const put = (text) => {
        const { from, to } = view.state.selection
        const handled = view.someProp('handleTextInput', (fn) => fn(view, from, to, text, () => {}))
        if (!handled) view.dispatch(view.state.tr.insertText(text))
      }
      if (whole) put(keys)
      else for (const ch of keys) put(ch)
    }, { word, keys, whole })
    await wait(250)
    return read()
  }
  const typed = [
    [bullet('Milk'), '- ', 'typing - on a bullet does not nest another', { has: ['bulletList'], clean: true }],
    [numbered('Milk'), '- ', 'typing - on a number becomes one bullet', { has: ['bulletList'], lacks: ['orderedList'], clean: true }],
    [bullet('Milk'), '1. ', 'typing 1. on a bullet becomes one number', { has: ['orderedList'], lacks: ['bulletList'], clean: true }],
    [checks_('Milk'), '- ', 'typing - on a checkbox becomes one bullet', { has: ['bulletList'], lacks: ['taskList'], clean: true }],
    [bullet('Milk'), '# ', 'typing # on a bullet becomes a heading', { has: ['heading:1'], lacks: ['listItem'], clean: true }],
    [bullet('Milk'), '> ', 'typing > on a bullet becomes a quote', { has: ['blockquote'], lacks: ['listItem'], clean: true }],
    [doc(para('Milk')), '- ', 'typing - on text becomes one bullet', { has: ['bulletList', 'listItem'], clean: true }],
    [doc(para('Milk')), '# ', 'typing # on text becomes a heading', { has: ['heading:1'], lacks: ['listItem'], clean: true }],
    [doc(para('')), '[] ', 'typing [] becomes one checkbox', { has: ['taskList'], clean: true }],
    [bullet('Milk'), '# ', 'pasting # on a bullet becomes a heading', { has: ['heading:1'], lacks: ['listItem'], clean: true, whole: true }]
  ]
  for (const [body, keys, name, expect] of typed) {
    const got = await typeAt(body, body.content[0].type === 'paragraph' && !body.content[0].content?.length ? '' : 'Milk', keys, expect.whole)
    const words = keys === '[] ' ? '' : 'Milk'
    check(name, want(got, { text: words || undefined, ...expect }) && (words ? (got.text ?? '').includes('Milk') : got.tree.includes('taskList')), `${(got.bad ?? []).join('; ')}\n${got.tree}`)
  }

  const put = async (keys) => {
    await h.evaluate((keys) => {
      const view = document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor.view
      for (const ch of keys) {
        const { from, to } = view.state.selection
        const handled = view.someProp('handleTextInput', (fn) => fn(view, from, to, ch, () => {}))
        if (!handled) view.dispatch(view.state.tr.insertText(ch))
      }
    }, keys)
  }
  await open(doc(para('')))
  await h.evaluate(() => document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor.commands.focus('end'))
  await put('/')
  await wait(200)
  await put('heading')
  await h.locator('.tiptap-slash-menu').first().waitFor({ timeout: 2500 }).catch(() => {})
  const slash = h.locator('.tiptap-slash-menu button', { hasText: 'Heading 1' })
  check('slash offers Heading 1', (await slash.count()) > 0, String(await slash.count()))
  if (SHOTS) await h.screenshot({ path: `${SHOTS}/slash.png` }).catch(() => {})
  if (await slash.count()) await slash.first().click()
  await wait(150)
  await h.keyboard.type('Milk')
  await wait(100)
  const headed = await read()
  check('slash Heading 1 is a heading, not a list', want(headed, { text: 'Milk', has: ['heading:1'], lacks: ['listItem'], clean: true }), headed.tree)

  await open(doc(para('')))
  await h.evaluate(() => document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor.commands.focus('end'))
  await put('/')
  await wait(200)
  await put('bullet')
  await h.locator('.tiptap-slash-menu').first().waitFor({ timeout: 2500 }).catch(() => {})
  const bullets = h.locator('.tiptap-slash-menu button', { hasText: 'Bulleted list' })
  if (await bullets.count()) await bullets.first().click()
  await wait(150)
  await h.keyboard.type('Milk')
  const slashed = await read()
  check('slash Bulleted list is one bullet', want(slashed, { text: 'Milk', has: ['bulletList'], clean: true }) && (slashed.tree.match(/bulletList/g) ?? []).length === 1, slashed.tree)

  await open(doc(para('Alpha'), para('Beta')))
  await menu('Alpha')
  await h.locator('.tiptap-slash-menu-title', { hasText: /^Duplicate$/ }).click()
  await wait(200)
  const copied = await read()
  check('duplicate makes a second Alpha', (copied.text.match(/Alpha/g) ?? []).length === 2, copied.tree)
  await menu('Alpha')
  await h.locator('.tiptap-slash-menu-title', { hasText: /^Delete$/ }).click()
  await wait(200)
  const left = await read()
  check('delete takes that block', (left.text.match(/Alpha/g) ?? []).length === 1 && left.text.includes('Beta'), left.tree)

  const paintNote = await open(doc(para('Paint')))
  const box = await h.locator('[data-open] .ProseMirror').locator('text=Paint').boundingBox()
  await h.mouse.move(box.x + 2, box.y + box.height / 2)
  await h.mouse.down()
  await h.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 6 })
  await h.mouse.up()
  const bar = h.locator('[data-selection-bar]')
  await bar.first().waitFor({ timeout: 3000 }).catch(() => {})
  if (SHOTS) await h.screenshot({ path: `${SHOTS}/selection.png` }).catch(() => {})
  check('selecting words shows the selection bar', (await bar.count()) > 0)
  const bold = h.locator('[data-selection-bar] [aria-label="Bold"]')
  if (await bold.count()) await bold.click()
  await wait(100)
  const italic = h.locator('[data-selection-bar] [aria-label="Italic"]')
  if (await italic.count()) await italic.click()
  await wait(100)
  const marks = await h.evaluate(() => {
    const ed = document.querySelector('[data-open] .tiptap:not(.is-line):not(.is-plain)').editor
    const found = []
    ed.state.doc.descendants((node) => {
      if (node.isText) found.push(...node.marks.map((mark) => mark.type.name))
    })
    return found
  })
  check('the selection bar bolds and italicizes', marks.includes('bold') && marks.includes('italic'), marks.join(','))

  // A power user right-clicks the bar to choose its buttons: every choice is a button the bar has, and unticking
  // “Keep” takes it off the bar (the owner, 17 Dec: the list named Capture and Gem, which the bar no longer had,
  // and their ticks hid nothing: "something is off here").
  {
    const keep = h.locator('[data-selection-bar] button[aria-label="Keep"]')
    await h.locator('[data-selection-bar]').first().click({ button: 'right', position: { x: 6, y: 6 } }); await wait(500)
    const listed = await h.evaluate(() => [...document.querySelectorAll('[data-bar-choice]')].map((one) => one.getAttribute('data-bar-choice')))
    const wasShown = await keep.isVisible()
    await h.locator('[data-bar-choice="keep"]').click(); await wait(300)
    const hidden = !(await keep.isVisible())
    await h.locator('[data-bar-choice="keep"]').click(); await wait(300)
    check('the bar\'s right-click lists only buttons it has, and unticking “Keep” takes it off the bar and back',
      listed.includes('keep') && !listed.includes('capture') && !listed.includes('gem') && wasShown && hidden && (await keep.isVisible()),
      JSON.stringify({ listed, wasShown, hidden }))
    await h.keyboard.press('Escape'); await wait(200)
  }

  // An everyday user keeps a line as a quote to remember (the owner, 20 Dec, "fix", on the old “Keep as…” that mixed a
  // place, a mark and two kinds): “Keep” offers the kinds (Note, Quote, Term), a Remember switch under them and, set
  // apart, “To the Inbox”; no “Capture” or “Gem” row. Remember switched on, “Quote” keeps the words at once (no card to
  // reword them first: the owner, 17 Dec, "Cut it") as one note of kind quote in Passages, marked to remember, linked
  // back to this note, the words still in the note; and the switch is still on the next time the menu opens.
  {
    const isPaint = (one) => /^Paint/.test(one.label ?? '') && one.id !== paintNote // by its words: a kept line has no title of its own
    const before = new Set((await h.evaluate(() => window.api.captures.list())).filter(isPaint).map((one) => one.id))
    await h.mouse.move(box.x + 2, box.y + box.height / 2)
    await h.mouse.down()
    await h.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 6 })
    await h.mouse.up()
    await wait(300)
    await h.locator('[data-selection-bar] button[aria-label="Keep"]').first().click(); await wait(400)
    const rows = await h.evaluate(() => [...document.querySelectorAll('[data-keep-as]')].map((one) => one.getAttribute('data-keep-as')))
    const remember = h.locator('[data-keep-remember] [role="switch"]').first()
    if ((await remember.getAttribute('aria-checked')) !== 'true') await remember.click()
    await wait(200)
    await h.locator('[data-keep-as="quote"]').first().click(); await wait(1500)
    const cards = await h.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].filter((one) => one.getClientRects().length).map((one) => one.getAttribute('aria-label')))
    const kept = (await h.evaluate(() => window.api.captures.list())).filter(isPaint).filter((one) => !before.has(one.id))
    const quote = kept[0] ? await h.evaluate((id) => window.api.captures.get(id), kept[0].id) : null
    const folder = (await v('settings')).passagesFolder
    const inPassages = folder ? await v('folders:passages', folder) : []
    check('“Keep” offers Note, Quote, Term, then To the Inbox; no Capture or Gem row', ['note', 'quote', 'term', 'inbox'].every((one) => rows.includes(one)) && !rows.includes('gem') && !rows.includes('capture')
      && rows.indexOf('term') < rows.indexOf('inbox'), JSON.stringify(rows))
    check('“Keep” › “Quote” with Remember on: one quote in Passages, remembered, linked back here, at once, the words still in the note',
      !cards.length && kept.length === 1 && quote?.kind === 'quote' && !!quote?.rememberedAt && quote?.originId === paintNote && inPassages.includes(quote?.id) && (await read()).text.includes('Paint'),
      JSON.stringify({ cards, kept: kept.length, kind: quote?.kind, rememberedAt: quote?.rememberedAt, originId: quote?.originId, paintNote, inPassages: inPassages.includes(quote?.id) }))
    // "Paint" is marked as kept now (a drag over it opens the mark, not the bar): fresh words on a new line, picked by keys.
    await h.mouse.click(box.x + box.width - 2, box.y + box.height / 2); await wait(150)
    await h.keyboard.press('End'); await h.keyboard.press('Enter'); await h.keyboard.type('Brush strokes', { delay: 20 })
    await h.keyboard.press('Shift+Home'); await wait(400)
    await h.locator('[data-selection-bar] button[aria-label="Keep"]').first().click(); await wait(400)
    check('the Remember switch is still on when “Keep” opens again', (await h.locator('[data-keep-remember] [role="switch"]').first().getAttribute('aria-checked')) === 'true')
    await h.keyboard.press('Escape'); await wait(200)
  }

  // An everyday reader picks a word's name, whole, and opens Writing help to find what it means (the owner, 19 Dec: on
  // the Inbox word "Ebbinghaus bug" the menu hung 450 px below its button in empty page, and offered “Pull the quote”
  // and a vague “Ask me about this” for one term; and "why is there no way to retroactively retrieve the definition?").
  // The menu hangs from its button and offers no quote for a term; the bar's own “Look up” is there for the two-word
  // name (one button for it, not a second in the menu); a whole sentence is offered “Pull the quote”.
  {
    // A term is its name alone: lines caught under it become its "Meaning or answer" (kept things, 19 Dec), so the
    // sentence is picked on a note of its own below.
    const id = await h.evaluate((body) => window.api.captures.create({ kind: 'word', title: 'Ebbinghaus bug', body }), doc(para('Ebbinghaus bug')))
    await c.send('capture', id); await wait(900)
    // A word with no meaning is offered one in its “Meaning or answer” once the dictionary answers, and the words under
    // it glide down to make room: a person picks words on the page they see settled, not mid-glide (the sentence's line
    // went some 15 px down as the offer came, 19 Dec gate frames, and a drag aimed at its old place showed no bar).
    await h.locator('[data-open] [data-meaning-from]').first().waitFor({ timeout: 4000 }).catch(() => {})
    await wait(400)
    // Its lines stand inside its own field: in the one-line field of a long value they stood centred on it, over the
    // Tags row above and the note's words below.
    const offerBox = await h.evaluate(() => {
      const words = document.querySelector('[data-open] [data-meaning-offer]')
      if (!words) return null
      const a = words.getBoundingClientRect(), b = words.closest('button').getBoundingClientRect()
      return { inside: a.top >= b.top - 1 && a.bottom <= b.bottom + 1, offer: [Math.round(a.top), Math.round(a.bottom)], field: [Math.round(b.top), Math.round(b.bottom)] }
    })
    if (offerBox) check('a meaning offered to a word stands inside its own field, over no row above it or words under it', offerBox.inside, JSON.stringify(offerBox))
    const pickAndOpen = async (start) => {
      const line = h.locator('[data-open] .ProseMirror p', { hasText: start }).first()
      for (let n = 0, was = null; n < 10; n++) {
        const now = (await line.boundingBox())?.y ?? null
        if (now !== null && was !== null && Math.abs(now - was) < 0.5) break
        was = now; await wait(150)
      }
      // From its first letter to its last, where they stand: broken over two lines beside the list, a drag along the
      // middle of the whole box picked half the first line (24 Dec).
      const at = await line.evaluate((one) => { const range = document.createRange(); range.selectNodeContents(one); const all = [...range.getClientRects()]; const spot = (r, x) => ({ x, y: r.top + r.height / 2 }); return { from: spot(all[0], all[0].left + 2), to: spot(all.at(-1), all.at(-1).right - 1) } })
      await h.mouse.move(at.from.x, at.from.y)
      await h.mouse.down()
      await h.mouse.move(at.to.x, at.to.y, { steps: 8 })
      await h.mouse.up()
      await wait(400)
      const sparkle = h.locator('[data-selection-bar] button[aria-label="Writing help"]').first()
      if (!(await sparkle.count())) return { noButton: true }
      await sparkle.click(); await wait(400)
      return h.evaluate(() => {
        const menu = document.querySelector('[role="menu"][aria-label="Writing help"]')
        const button = document.querySelector('[data-selection-bar] button[aria-label="Writing help"]')
        if (!menu || !button) return { noMenu: true }
        const m = menu.getBoundingClientRect()
        const b = button.getBoundingClientRect()
        return {
          lookUp: !!document.querySelector('[data-selection-bar] [data-look-up]'),
          rows: [...menu.querySelectorAll('[data-help]')].map((one) => one.getAttribute('data-help')),
          // Hung from the button: its top just under the button's foot, or (over the words, with room above) its foot just over the button's top.
          hangs: Math.abs(m.top - b.bottom) <= 12 || Math.abs(b.top - m.bottom) <= 12,
          across: m.left < b.right && m.right > b.left,
          gap: { under: Math.round(m.top - b.bottom), over: Math.round(b.top - m.bottom), left: Math.round(m.left - b.left) }
        }
      })
    }
    const term = await pickAndOpen(/^Ebbinghaus bug$/)
    check('a word\'s two-word name picked whole: the bar has “Look up”; Writing help hangs from its button, with no “Look up” or “Pull the quote” of its own',
      !!term.rows && term.lookUp && term.hangs && term.across && term.rows.includes('ask') && !term.rows.includes('look') && !term.rows.includes('quote'), term)
    await h.keyboard.press('Escape'); await wait(300)
    const said = await h.evaluate((body) => window.api.captures.create({ kind: 'note', body }), doc(para('Seeing a pattern in noise is how a busy mind keeps itself company.')))
    await c.send('capture', said); await wait(900)
    const sentence = await pickAndOpen(/^Seeing a pattern/)
    check('a whole sentence picked: Writing help offers “Pull the quote”, and the bar no “Look up”',
      !!sentence.rows && sentence.hangs && sentence.rows.includes('quote') && !sentence.lookUp, sentence)
    await h.keyboard.press('Escape'); await wait(300)
  }

  await c.go('settings')
  await h.locator('input[placeholder="Search…"]').fill('vim')
  await wait(300)
  const vimRow = h.locator('[data-setting-title="Vim keys"]')
  await vimRow.scrollIntoViewIfNeeded()
  const vimSwitch = vimRow.locator('[role="switch"]')
  if ((await vimSwitch.getAttribute('aria-checked')) !== 'true') await vimSwitch.click()
  await wait(200)
  // Written as a person writes a new note: an empty note starts in Insert (haligtree-editor.tsx, emptyAtStart), and the
  // words pasted in keep it there. Opened again from another page, a note with words in it opens in Normal.
  const vimmy = await open(doc(para('Vimmy')))
  await c.go('settings'); await wait(400)
  await c.send('capture', vimmy)
  await h.locator(`[data-open="${vimmy}"] .tiptap:not(.is-line):not(.is-plain)`).first().waitFor({ timeout: 10000 }); await wait(400)
  await caret('Vimmy')
  await wait(150)
  const normal = await read()
  check('a note opens in normal mode when Vim is on', normal.vim === 'normal', normal.vim)
  await h.keyboard.press('i')
  await wait(80)
  await h.keyboard.type('Z')
  await h.keyboard.press('Escape')
  await wait(80)
  const inserted = await read()
  check('i inserts, Escape returns to normal', inserted.text.includes('Z') && inserted.vim === 'normal', `${inserted.vim} ${inserted.text}`)
  await h.keyboard.press('x')
  await wait(80)
  const cut = await read()
  check('x in normal mode deletes a letter', !cut.text.includes('Z') && cut.text.includes('Vimmy'), cut.text)
  await c.go('settings')
  await h.locator('input[placeholder="Search…"]').fill('vim')
  await wait(300)
  const vimRow2 = h.locator('[data-setting-title="Vim keys"]')
  await vimRow2.scrollIntoViewIfNeeded()
  const vimOff = vimRow2.locator('[role="switch"]')
  if ((await vimOff.getAttribute('aria-checked')) === 'true') await vimOff.click()
  await wait(200)
  // Same path as Vim-on: open the note from Settings via home:open, then focus with caret
  // (do not Esc Settings or click the editor: both flake under QA_AWAY).
  await open(doc(para('Plain')))
  // Wait until Vim has left the editor: a letter typed while normal mode still
  // lingered was swallowed, and the check read only “Plain”.
  for (let i = 0; i < 40; i++) {
    await caret('Plain')
    const now = await read()
    if (now.vim !== 'normal' && now.text.includes('Plain')) break
    await wait(50)
  }
  await caret('Plain')
  await wait(80)
  await h.keyboard.type('Q')
  await wait(150)
  const plain = await read()
  check('with Vim off, a letter is typed', plain.text.includes('Q') && plain.vim !== 'normal', `${plain.vim} ${plain.text}`)
} catch (error) {
  check('the run finished', false, error.stack?.split('\n').slice(0, 8).join(' | '))
} finally {
  await c.close?.()
}
done()
