/**
 * JSON in a code block reads as a tree (work list 321; components/code/json-tree.tsx), walked as an everyday user:
 * make a ```json block, paste an order into it and step out: the tree shows with the top level open and everything
 * deeper folded. Unfold the customer and fold it again, copy a row's path from its hover button (the app's stand-in
 * clipboard, qa/pasteboard.mjs, and a notice), read the path in the tree's foot. Switch to “Code” in the header,
 * break the JSON with a comma: the switch goes. Take the comma out: the switch comes back and the block stays on its
 * words. Back on “Tree”, the keys walk it (↓ →, Esc leaves). The note's words never change from viewing. Then the
 * same tree in dark, and a 2,000-line paste: it opens folded to a page of rows and unfolds without a long frame.
 * Frames under FRAMES (a folder), light and dark.
 */
import { mkdirSync } from 'fs'
import { join } from 'path'
import { open, checks } from './harness.mjs'
import { paste, clearBoard, copiedText } from './pasteboard.mjs'

const { check, done } = checks()
const FRAMES = process.env.FRAMES
if (FRAMES) mkdirSync(FRAMES, { recursive: true })
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const BLOCK = `${EDITOR} .tiptap-code-block`
const app = await open()
const { page } = app
await page.evaluate(() => window.api.haligtree('onboarding:set', { welcomed: new Date().toISOString(), newsSeen: true, welcoming: false, pageHints: false }))
await page.setViewportSize?.({ width: 1280, height: 820 }).catch(() => {})
const shot = async (name) => FRAMES && page.screenshot({ path: join(FRAMES, `${name}.png`) })

const ORDER = JSON.stringify({
  id: 'ord_1042',
  paid: true,
  total: 84.5,
  coupon: null,
  customer: { id: 'cus_77', name: 'Ada Lovelace', email: 'ada@example.com', city: 'London', vip: false },
  items: [{ sku: 'BK-1', qty: 1 }, { sku: 'PN-4', qty: 3 }, { sku: 'NB-2', qty: 2 }],
}, null, 2)

/** The code block's words, as the note keeps them. */
const words = () => page.$eval(EDITOR, (root) => { let text = null; root.editor.state.doc.descendants((node) => { if (node.type.name === 'codeBlock' && text === null) text = node.textContent }); return text })
const viewAttr = () => page.$eval(EDITOR, (root) => { let view; root.editor.state.doc.descendants((node) => { if (node.type.name === 'codeBlock' && view === undefined) view = node.attrs.jsonView }); return view ?? null })
const state = () => page.$eval(BLOCK, (block) => ({
  json: block.hasAttribute('data-json'),
  tree: block.hasAttribute('data-json-tree'),
  preShown: getComputedStyle(block.querySelector('pre')).display !== 'none',
  rows: [...block.querySelectorAll('[data-json-row]')].filter((row) => row.offsetHeight > 0).map((row) => ({ path: row.dataset.jsonPath, open: row.getAttribute('aria-expanded'), cursor: getComputedStyle(row).cursor })),
  foot: block.querySelector('[data-json-foot]')?.textContent ?? '',
  switch: [...block.querySelectorAll('.tiptap-code-controls button[aria-pressed]')].map((one) => `${one.getAttribute('aria-label')}:${one.getAttribute('aria-pressed')}`),
}))
const row = (path) => page.locator(`${BLOCK} [data-json-path="${path}"]`).first()
const notices = () => page.evaluate(() => [...document.querySelectorAll('[role=status]')].map((one) => one.textContent.trim()).filter(Boolean).join(' / '))
const theme = async (name) => {
  await page.evaluate((t) => localStorage.setItem('theme', t), name)
  await page.reload()
  await page.waitForSelector(EDITOR)
}

// --- An everyday user, light: paste JSON in, read it, copy a path, edit it as code. ---
await theme('light')
await app.reset()
await page.keyboard.type('```json ', { delay: 30 })
await page.waitForSelector(BLOCK)
await paste(page, ORDER)
await page.waitForTimeout(200)
check('the pasted JSON is in a code block, word for word', (await words()) === ORDER, JSON.stringify((await words())?.slice(0, 80)))
let now = await state()
check('while the caret is in its words they show, not the tree', now.preShown && !now.tree, JSON.stringify(now))
// Out of the words: the block picked, as Esc in code does.
await page.keyboard.press('Escape')
await page.waitForTimeout(400)
now = await state()
await shot('light-1-tree')
const top = now.rows.map((one) => one.path)
check('stepped out, it reads as a tree: the six top keys, nothing deeper', now.tree && !now.preShown && JSON.stringify(top) === JSON.stringify(['id', 'paid', 'total', 'coupon', 'customer', 'items']), JSON.stringify(top))
check('the customer and the items start folded, each with what it holds', now.rows.find((one) => one.path === 'customer')?.open === 'false' && now.rows.find((one) => one.path === 'items')?.open === 'false', JSON.stringify(now.rows))
const summary = await row('customer').textContent()
check('a folded object shows its first keys and its count; a list its count', /\{ id, name, email, … \}/.test(summary) && /5 keys/.test(summary) && /3 items/.test(await row('items').textContent()), summary)
check('every row shows the hand', now.rows.every((one) => one.cursor === 'pointer'), JSON.stringify(now.rows.map((one) => one.cursor)))

// Unfold the customer: its five rows glide in on their own trunk.
await row('customer').click()
await page.waitForTimeout(80)
await shot('light-2-unfolding')
await page.waitForTimeout(300)
now = await state()
await shot('light-3-customer-open')
check('a click unfolds the customer: its five keys under it', now.rows.some((one) => one.path === 'customer.email') && now.rows.filter((one) => one.path.startsWith('customer.')).length === 5, JSON.stringify(now.rows.map((one) => one.path)))
check('its rows hang off a tree line', (await page.$$eval(`${BLOCK} [data-branch-level]`, (all) => all.length)) >= 1)

// Copy the email's path from the row's own button.
await clearBoard(app.electron)
await row('customer.email').hover()
await page.waitForTimeout(200)
await row('customer.email').locator('button[aria-label="Copy path"]').click()
await page.waitForTimeout(400)
check('“Copy path” copies customer.email', (await copiedText(app.electron)) === 'customer.email')
check('and says so in a notice', /Path copied: customer\.email/.test(await notices()), await notices())
now = await state()
check('the foot shows the chosen row: its path and kind', /customer\.email/.test(now.foot) && /string/.test(now.foot), now.foot)
await shot('light-4-copied')

// Fold it again.
await row('customer').click()
await page.waitForTimeout(400)
now = await state()
check('a second click folds the customer away', !now.rows.some((one) => one.path.startsWith('customer.')), JSON.stringify(now.rows.map((one) => one.path)))
check('reading, folding and copying left the note\'s words as they were', (await words()) === ORDER && (await viewAttr()) === null)

// To the words: “Code” in the header.
await page.locator(BLOCK).hover()
await page.waitForTimeout(250)
now = await state()
check('the header offers Tree and Code, on Tree', JSON.stringify(now.switch) === JSON.stringify(['Tree:true', 'Code:false']), JSON.stringify(now.switch))
await page.locator(`${BLOCK} .tiptap-code-controls button[aria-label="Code"]`).click()
await page.waitForTimeout(400)
now = await state()
await shot('light-5-code')
check('“Code” shows the words, the caret at their end', now.preShown && !now.tree && (await viewAttr()) === 'code', JSON.stringify(now))

// Break it: a comma at the end. The switch goes.
await page.keyboard.type(',')
await page.waitForTimeout(250)
await page.locator(BLOCK).hover()
now = await state()
await shot('light-6-broken')
check('no longer JSON: the switch goes and the words stay', !now.json && now.switch.length === 0 && now.preShown, JSON.stringify(now))

// Mend it. The switch comes back, still on Code.
await page.keyboard.press('Backspace')
await page.waitForTimeout(250)
await page.keyboard.press('Escape')
await page.waitForTimeout(300)
await page.locator(BLOCK).hover()
await page.waitForTimeout(250)
now = await state()
await shot('light-7-mended')
check('JSON again: the switch is back, and the block stays on its words', now.json && now.preShown && !now.tree && JSON.stringify(now.switch) === JSON.stringify(['Tree:false', 'Code:true']), JSON.stringify(now))
check('the words are the pasted JSON again', (await words()) === ORDER)

// Back to Tree; a power user's keys walk it.
await page.locator(`${BLOCK} .tiptap-code-controls button[aria-label="Tree"]`).click()
await page.waitForTimeout(400)
const focused = () => page.evaluate(() => document.activeElement?.dataset?.jsonPath ?? document.activeElement?.className ?? '')
// The tree keeps your place: the keys come back to the row you had chosen (the customer, folded), not the top.
check('“Tree” brings the tree back, the keys on the row chosen before', (await state()).tree && (await focused()) === 'customer', await focused())
await page.keyboard.press('ArrowUp')
await page.waitForTimeout(100)
check('↑ moves up a row', (await focused()) === 'coupon', await focused())
await page.keyboard.press('ArrowDown')
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(350)
check('↓ back to the customer and → unfolds it', (await row('customer').getAttribute('aria-expanded')) === 'true' && (await focused()) === 'customer', await focused())
await page.keyboard.press('ArrowRight')
await page.waitForTimeout(150)
check('→ again steps into it', (await focused()) === 'customer.id', await focused())
await page.keyboard.press('ArrowLeft')
await page.keyboard.press('ArrowLeft')
await page.waitForTimeout(350)
check('← goes up to the customer, ← again folds it', (await focused()) === 'customer' && (await row('customer').getAttribute('aria-expanded')) === 'false', await focused())
await page.keyboard.press('Escape')
await page.waitForTimeout(200)
check('Esc leaves the tree for the note, the block picked', await page.$eval(EDITOR, (root) => root.editor.isFocused && root.editor.state.selection.node?.type.name === 'codeBlock'))
check('the note\'s words never changed', (await words()) === ORDER)

// A paste and then a click elsewhere in the note: the tree draws there too, with its rows, never an empty panel.
// (The box is emptied through the editor: the harness's reset clicks the middle of the box, which is the tree's own rows.)
await page.$eval(EDITOR, (root) => { root.editor.commands.clearContent(true); root.editor.commands.focus() })
await page.keyboard.type('An order from the shop:', { delay: 20 })
await page.keyboard.press('Enter')
await page.keyboard.type('```json ', { delay: 30 })
await page.waitForSelector(BLOCK)
await paste(page, ORDER)
await page.waitForTimeout(200)
await page.locator(`${EDITOR} p`, { hasText: 'An order from the shop' }).click()
await page.waitForTimeout(400)
now = await state()
await shot('light-8-paste-click-away')
check('pasted, then a click on the line above: the tree with its six rows', now.tree && !now.preShown && now.rows.length === 6, JSON.stringify(now))

// --- Dark: the same tree, in the dark theme's own colours. ---
await theme('dark')
await page.$eval(EDITOR, (root) => { root.editor.commands.clearContent(true); root.editor.commands.focus() })
await page.$eval(EDITOR, (root, code) => root.editor.commands.setContent({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'An order from the shop:' }] }, { type: 'codeBlock', attrs: { language: 'json' }, content: [{ type: 'text', text: code }] }, { type: 'paragraph' }] }), ORDER)
await page.waitForTimeout(400)
await shot('dark-1-tree')
await row('customer').click()
await page.waitForTimeout(400)
await row('customer.name').hover()
await page.waitForTimeout(200)
await shot('dark-2-customer-open')
const ink = await page.$eval(BLOCK, (block) => ({ string: getComputedStyle(block.querySelector('.mf-json-string')).color, boolean: getComputedStyle(block.querySelector('.mf-json-boolean')).color, key: getComputedStyle(block.querySelector('.mf-json-key')).color }))
check('dark: words, true/false and keys each in their own colour', new Set(Object.values(ink)).size === 3, JSON.stringify(ink))

// --- A 2,000-line paste: opens folded to a page of rows, the search offered, an unfold with no long frame. ---
const BIG = JSON.stringify(Array.from({ length: 400 }, (_, at) => ({ id: at, name: `Item ${at}`, tags: ['a', 'b'], price: at * 1.5, live: at % 2 === 0 })), null, 2)
const lines = BIG.split('\n').length
const opened = await page.$eval(EDITOR, async (root, code) => {
  const start = performance.now()
  root.editor.commands.setContent({ type: 'doc', content: [{ type: 'codeBlock', attrs: { language: 'json' }, content: [{ type: 'text', text: code }] }] })
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  return performance.now() - start
}, BIG)
await page.waitForTimeout(400)
now = await state()
check(`a ${lines.toLocaleString()}-line paste opens as 50 rows and “Show more”, not ${lines.toLocaleString()} lines`, lines >= 2000 && now.rows.length === 51 && now.rows[50].path.includes('more'), `${now.rows.length} rows, ${lines} lines`)
check('a big one offers the search', (await page.locator(`${BLOCK} [data-json-search]`).count()) === 1)
console.log(`INFO big JSON drawn in ${Math.round(opened)} ms (${lines} lines)`)
const frames = await page.$eval(BLOCK, async (block) => {
  const gaps = []
  let last = performance.now()
  let live = true
  const tick = (t) => { gaps.push(t - last); last = t; if (live) requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
  block.querySelector('[data-json-path="[0]"]').click()
  await new Promise((done) => setTimeout(done, 400))
  live = false
  return Math.max(...gaps)
})
console.log(`INFO longest frame while unfolding a row of the big one: ${Math.round(frames)} ms`)
check('unfolding a row of the big one has no frame over 50 ms', frames < 50, `${Math.round(frames)} ms`)
await page.locator(`${BLOCK} [data-json-search]`).fill('Item 399')
await page.waitForTimeout(300)
check('searching “Item 399” reaches the last item, past the first page', await row('[399].name').isVisible())
await shot('dark-3-big-search')

const errors = app.drain().filter((line) => /PAGE ERROR/.test(line))
check('no page errors', errors.length === 0, errors.join(' / '))
await app.close().catch(() => {})
done()
