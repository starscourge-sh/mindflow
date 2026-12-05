// Stickers, walked as an everyday writer decorates a page (the owner, 5 Dec: "the commonplace pretty book ... can open
// slash commands and bring in a sticker ... and they can drag it within (over any element) and it is like position
// fixed to it"). "/sticker" opens the shelf; "Add a picture…" takes a cut-out PNG from a file; it lands over the line
// the caret was on; carried by the pointer it lifts, follows, and is let go where it was dropped without a jump; it
// is still there, beside its line, after the note is opened again; it stays beside its line when lines are added above;
// ⌫ peels it off with Undo. Frames every 50 ms through grab, carry and drop under QA_SHOTS.
//   QA_DATA=<copy of the seed> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/stickers.mjs
import { mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const here = dirname(fileURLToPath(import.meta.url))
const picture = join(here, '..', 'src/renderer/src/assets/sandbox/odysseus-plaque-sticker.webp')
const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 800 })
const { h, v, errors } = c
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const wait = (ms) => h.waitForTimeout(ms)
const sel = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const shot = async (name) => shots && h.screenshot({ path: `${shots}/stk-${name}.png` })
const p = (text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })
const ed = (fn, arg) => h.evaluate(([sel, fn, arg]) => new Function('editor', 'arg', `return (${fn})(editor, arg)`)(document.querySelector(sel).editor, arg), [sel, fn.toString(), arg])
const toastText = () => h.evaluate(() => [...document.querySelectorAll('[role="status"][aria-live]')].map((one) => one.textContent).join(' | '))
const toastAction = (label) => h.evaluate((label) => { const button = [...document.querySelectorAll('[role="status"][aria-live] button')].find((one) => one.textContent.includes(label)); button?.click(); return !!button }, label)
/** The sticker on the page: its box, and the line it is kept on with that line's box. */
const where = () => h.evaluate((sel) => {
  const sticker = document.querySelector(`${sel} .hg-sticker`)
  if (!sticker) return null
  const line = sticker.closest('p, h1, h2, h3, h4, h5, h6')
  const box = sticker.getBoundingClientRect()
  const lineBox = line?.getBoundingClientRect()
  return { left: box.left, top: box.top, width: box.width, height: box.height, line: line?.textContent ?? '', fromLine: lineBox ? box.top - lineBox.top : null }
}, sel)
const kept = () => ed((editor) => { const out = []; editor.state.doc.descendants((node) => void (node.attrs?.stickers && out.push(...node.attrs.stickers.map((one) => ({ ...one, line: node.textContent }))))); return out })

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const id = await v('article:new')
  await v('item:save', id, { title: 'A page to decorate', body: { type: 'doc', content: [p('Odysseus comes home after twenty years.'), p('His old dog Argos knows him first, and dies.'), p('Then Eurycleia, by the scar on his leg.')] } })
  await c.send('article', id); await wait(1500)

  // 1. "/sticker" on the second line opens the shelf; "Add a picture…" takes a cut-out from a file.
  await ed((editor) => { let at = 0; editor.state.doc.descendants((node, pos) => { if (!at && node.textContent.startsWith('His old dog')) at = pos + node.nodeSize - 1 }); editor.chain().focus().setTextSelection(at).run() })
  await h.keyboard.type(' /sticker', { delay: 20 }); await wait(400)
  const picked = await h.evaluate(() => document.querySelector('.tiptap-slash-menu .is-selected')?.textContent ?? '')
  check('"/sticker" picks "Sticker"', /Sticker/.test(picked), picked)
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-sticker-shelf]', { timeout: 3000 }).catch(() => null)
  await shot('shelf')
  const shelf = await h.evaluate(() => ({ open: !!document.querySelector('[data-sticker-shelf]'), add: document.querySelector('[data-sticker-add]')?.textContent ?? '' }))
  check('the shelf opens with "Add a picture…"', shelf.open && /Add a picture/.test(shelf.add), JSON.stringify(shelf))
  check('the "/sticker" typed is gone from the line', !(await ed((editor) => editor.state.doc.textContent)).includes('/sticker'))
  await h.setInputFiles('[data-sticker-shelf] input[type=file]', picture)
  await h.waitForSelector(`${sel} .hg-sticker`, { timeout: 5000 }).catch(() => null)
  await wait(700)
  await shot('placed')
  const first = await where()
  check('the sticker lands over the line the caret was on', first?.line.startsWith('His old dog'), JSON.stringify(first))
  check('the shelf closed', !(await h.evaluate(() => !!document.querySelector('[data-sticker-shelf]'))))
  check('it is not in the words: the line reads as before', (await ed((editor) => editor.state.doc.child(1).textContent)).trim() === 'His old dog Argos knows him first, and dies.')

  // 2. Carried by the pointer to the third line: it follows the pointer 1:1, and is let go exactly where it was dropped.
  const start = { x: first.left + first.width / 2, y: first.top + first.height / 2 }
  const third = await h.evaluate((sel) => { const line = [...document.querySelectorAll(`${sel} p`)].find((one) => one.textContent.startsWith('Then Eurycleia')); const box = line.getBoundingClientRect(); return { x: box.left + 120, y: box.top + box.height / 2 } }, sel)
  await h.mouse.move(start.x, start.y)
  await h.mouse.down()
  const frames = []
  const steps = 14
  for (let i = 1; i <= steps; i++) {
    await h.mouse.move(start.x + ((third.x - start.x) * i) / steps, start.y + ((third.y - start.y) * i) / steps)
    await wait(16)
    frames.push(await where())
    if (shots && i % 3 === 0) await shot(`carry-${String(i).padStart(2, '0')}`)
  }
  const lifted = await h.evaluate((sel) => { const one = document.querySelector(`${sel} .hg-sticker`); return !!one?.hasAttribute('data-held') && getComputedStyle(one).visibility === 'visible' && document.elementsFromPoint(one.getBoundingClientRect().left + one.offsetWidth / 2, one.getBoundingClientRect().top + one.offsetHeight / 2).includes(one) }, sel)
  check('carried, it is lifted and still in sight under the pointer', lifted)
  const held = frames.at(-1)
  const follows = held && Math.abs(held.left + held.width / 2 - third.x) < 4 && Math.abs(held.top + held.height / 2 - third.y) < 4
  check('it follows the pointer 1:1 while carried', follows, JSON.stringify({ held, third }))
  await h.mouse.up()
  const dropFrames = []
  for (let i = 0; i < 10; i++) { dropFrames.push(await where()); if (shots) await shot(`drop-${String(i).padStart(2, '0')}`); await wait(50) }
  const jumps = dropFrames.map((one, n) => (n && one && dropFrames[n - 1] ? Math.hypot(one.left + one.width / 2 - (dropFrames[n - 1].left + dropFrames[n - 1].width / 2), one.top + one.height / 2 - (dropFrames[n - 1].top + dropFrames[n - 1].height / 2)) : 0))
  check('let go, it settles where it was dropped: no frame moves its middle more than 3 px', Math.max(...jumps) <= 3 && dropFrames.every(Boolean), JSON.stringify(jumps.map((one) => Math.round(one))))
  const moved = await kept()
  check('it is now kept on the third line', moved.length === 1 && moved[0].line.startsWith('Then Eurycleia'), JSON.stringify(moved))
  await wait(400)

  // 3. Opened again: still there, on its line, in the same place beside it.
  const before = await where()
  await c.send('home'); await wait(800)
  await c.send('article', id); await wait(1500)
  await h.waitForSelector(`${sel} .hg-sticker`, { timeout: 4000 }).catch(() => null)
  const reopened = await where()
  check('opened again, it is still there beside its line', reopened?.line.startsWith('Then Eurycleia') && Math.abs(reopened.fromLine - before.fromLine) < 2, JSON.stringify({ before, reopened }))
  await shot('reopened')

  // 4. Lines written above it push its line down, and the sticker goes with it.
  await ed((editor) => editor.chain().focus().setTextSelection(1).run())
  await h.keyboard.type('Book 23 of the Odyssey.', { delay: 10 })
  await h.keyboard.press('Enter')
  await h.keyboard.type('Penelope does not believe him at first.', { delay: 10 })
  await h.keyboard.press('Enter')
  await wait(400)
  const after = await where()
  check('lines added above: it moved down with its line and stays beside it', after && after.top > reopened.top + 20 && Math.abs(after.fromLine - reopened.fromLine) < 2 && after.line.startsWith('Then Eurycleia'), JSON.stringify({ reopened, after }))
  await shot('text-above')

  // 5. Picked and ⌫: peeled off, with Undo in its notice.
  const now = await where()
  await h.mouse.click(now.left + now.width / 2, now.top + now.height / 2)
  await wait(200)
  check('a click picks it', await h.evaluate((sel) => document.querySelector(`${sel} .hg-sticker`)?.hasAttribute('data-picked'), sel))
  await shot('picked')
  await h.keyboard.press('Backspace')
  await h.waitForFunction((sel) => !document.querySelector(`${sel} .hg-sticker`), sel, { timeout: 3000 }).catch(() => null)
  check('⌫ peels it off', (await kept()).length === 0)
  check('the words are untouched by ⌫', (await ed((editor) => editor.state.doc.textContent)).includes('Then Eurycleia, by the scar on his leg.'))
  check('a notice says "Sticker peeled off"', /Sticker peeled off/.test(await toastText()), await toastText())
  check('its Undo puts it back', (await toastAction('Undo')) && (await h.waitForSelector(`${sel} .hg-sticker`, { timeout: 3000 }).then(() => true).catch(() => false)))
  const back = await kept()
  check('back on the same line', back.length === 1 && back[0].line.startsWith('Then Eurycleia'), JSON.stringify(back))
  await shot('undone')

  check('no page errors', errors.length === 0, errors.join(' / '))
} catch (error) {
  check('the journey ran to the end', false, error?.stack ?? String(error))
} finally {
  await c.close?.()
  done()
}
