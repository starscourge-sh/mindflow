// A student lays two ideas side by side: "/Two columns" and ↵, a line in each, then drags the gap between them to
// give the left one more room (the gap shows the resize arrows; the share lands on a rest, and ⌘Z puts it back), then
// opens the right column's grip menu and picks "Delete": the row of one left goes back to plain lines, and ⌘Z brings
// the column back. Dragging a block beside another and the column's own grip are walked in qa/block-carry.mjs.
//   QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/columns-journey.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1400, height: 900 })
const { h, v, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line)'
// The open note's own editor, never the thought bar's under it: the editor holding the note's first line.
const MINE = `${EDITOR}[data-mine]`
const mark = (first) => h.$$eval(EDITOR, (all, first) => all.forEach((one) => one.toggleAttribute('data-mine', (one.firstElementChild?.textContent ?? '').startsWith(first))), first)
const outline = () => h.$$eval(MINE, (all) => all.at(-1).editor.getJSON().content.map((one) => one.type === 'columns' ? `[${one.content.map((col) => `${col.attrs?.width ?? 1}:${col.content.map((b) => b.content?.map((t) => t.text).join('') ?? '').join('+')}`).join(' | ')}]` : (one.content?.map((t) => t.text).join('') ?? '')).filter(Boolean).join(' / '))
const boxes = () => h.$$eval(`${MINE} .mf-column`, (all) => all.map((one) => { const r = one.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width } }))
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const made = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Two readings' }] }, { type: 'paragraph' }] } }))
  await h.evaluate((one) => window.api.openInHome('capture', typeof one === 'string' ? one : one.id), made)
  await wait(1500)
  await mark('Two readings')
  await h.locator(MINE).last().click()
  await h.keyboard.press('Meta+ArrowDown')
  await h.keyboard.type('/Two columns')
  await wait(350)
  await h.keyboard.press('Enter')
  await wait(400)
  await h.keyboard.type('Book')
  const cols = await boxes()
  check('"/Two columns" makes two columns side by side', cols.length === 2 && Math.abs(cols[0].top - cols[1].top) < 2 && cols[1].left > cols[0].right, JSON.stringify(cols))
  await h.mouse.click(cols[1].left + 20, cols[1].top + 10)
  await h.keyboard.type('Film')
  check('a line in each', (await outline()).includes('Book') && (await outline()).includes('Film'), await outline())
  const before = await boxes()
  // The gap: between the two, half way down.
  const x = (before[0].right + before[1].left) / 2
  const y = (before[0].top + before[0].bottom) / 2
  await h.mouse.move(x, y)
  await wait(150)
  const cursor = await h.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [x, y])
  check('pointing at the gap shows the resize arrows', /resize/.test(cursor), cursor)
  await h.mouse.down()
  for (let i = 1; i <= 10; i++) { await h.mouse.move(x + i * 14, y); await wait(16) }
  await h.mouse.up()
  await wait(300)
  const after = await boxes()
  check('dragging the gap right gives the left column more room', after[0].width > before[0].width + 40 && after[1].width < before[1].width - 40, `${Math.round(before[0].width)}/${Math.round(before[1].width)} → ${Math.round(after[0].width)}/${Math.round(after[1].width)}`)
  check('the two still fill the row (edges kept)', Math.abs(after[0].left - before[0].left) < 1 && Math.abs(after[1].right - before[1].right) < 1)
  await h.keyboard.press('Meta+z')
  await wait(300)
  const undone = await boxes()
  check('⌘Z puts the gap back', Math.abs(undone[0].width - before[0].width) < 2, `${Math.round(undone[0].width)} vs ${Math.round(before[0].width)}`)
  // Delete the right column by its grip's menu.
  await h.mouse.move(undone[1].left + 30, undone[1].top + 8)
  await wait(300)
  const grip = h.locator('.mf-column-grip').last()
  await grip.click()
  await wait(400)
  const del = h.getByRole('menuitem', { name: /^Delete/ }).first()
  const offered = await del.count()
  check('the column\'s grip menu offers Delete', offered === 1)
  if (offered) {
    await del.click()
    await wait(400)
    check('deleting a column of two leaves the other as plain lines', (await outline()) === 'Two readings / Book', await outline())
    await h.locator(MINE).last().focus()
    await h.keyboard.press('Meta+z')
    await wait(300)
    check('⌘Z brings the column back', /\[.*Book.*\|.*Film.*\]/.test(await outline()), await outline())
  }
  check('no page error', !errors.some((one) => one.startsWith('PAGEERROR')), errors.find((one) => one.startsWith('PAGEERROR')))
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
