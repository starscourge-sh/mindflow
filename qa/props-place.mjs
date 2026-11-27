// A writer who keeps many properties wants them out of the way of the words: in Settings › Writing they pick
// "Properties: Beside the page" (its tile shows the strip moving to the margin), open a note with properties in a
// wide window, and the properties stand in the right margin, level with the first line of the words, which now start
// right under the title. In a narrow window they sit above the text again. "Above the text" puts them back.
//   QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/props-place.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1800, height: 1000 })
const { h, v, go, errors, size } = c
const wait = (ms) => h.waitForTimeout(ms)
const shots = process.env.QA_SHOTS
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line)'
// The open note's own editor: the one you can write in, in the note's pane, holding the note's first line (never the
// thought bar's, nor a list row's read-only preview of the same note).
const MINE = `${EDITOR}[data-mine]`
const mark = (first) => h.$$eval(EDITOR, (all, first) => all.forEach((one) => one.toggleAttribute('data-mine', one.isContentEditable && !!one.closest('.note-pane') && (one.firstElementChild?.textContent ?? '').startsWith(first))), first)
const measure = () => h.$$eval(MINE, (all) => {
  const root = all.at(-1)
  const strip = root.querySelector(':scope > .mf-property-holder > .mf-property-strip')
  const title = root.firstElementChild
  const words = [...root.children].find((one) => one !== title && !one.classList.contains('mf-property-holder') && one.textContent.trim())
  const box = (el) => { const r = el?.getBoundingClientRect(); return r && { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) } }
  return { strip: box(strip), title: box(title), words: box(words), column: box(words) }
})
try {
  await v('settings:set', { sounds: false, hintRate: 0, pageWidth: 'narrow' })
  // Settings shows one section at a time: Writing's tab first.
  await go('settings')
  await h.locator('[data-section="Writing"]').first().click()
  await wait(600)
  await h.locator('[data-choices="Properties"]').scrollIntoViewIfNeeded().catch(() => {})
  const tile = h.locator('[data-choices="Properties"] [data-choice="beside"]')
  check('Settings › Writing offers Properties: Beside the page', (await tile.count()) === 1)
  if (shots) await h.locator('[data-choices="Properties"]').screenshot({ path: `${shots}/props-place-choices.png` }).catch(() => {})
  if (await tile.count()) await tile.click()
  else await v('settings:set', { propsPlace: 'beside' })
  await wait(400)
  check('picking it marks the page', (await h.evaluate(() => document.documentElement.dataset.propsPlace)) === 'beside')
  const made = await h.evaluate(() => window.api.captures.create({ kind: 'note', fields: { Author: 'George Eliot', Year: '1871' }, body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Middlemarch' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'A study of provincial life, and of what a town makes of its people.' }] }] } }))
  await h.evaluate((one) => window.api.openInHome('capture', typeof one === 'string' ? one : one.id), made)
  await wait(1500)
  await mark('Middlemarch')
  let at = await measure()
  if (shots) await h.screenshot({ path: `${shots}/props-place-beside.png` })
  console.log('beside', JSON.stringify(at))
  check('beside: the properties stand right of the words, 1.5rem (24px) past the column', at.strip && at.strip.left - at.words.right >= 20 && at.strip.left - at.words.right <= 30, JSON.stringify(at))
  check('beside: their top is level with the first line of the words', at.strip && Math.abs(at.strip.top - at.words.top) <= 4, JSON.stringify(at))
  check('beside: the words start right under the title', at.words.top - at.title.bottom < 40, `${at.words.top - at.title.bottom}px`)
  await size(1000, 800)
  await wait(500)
  at = await measure()
  check('narrow: the properties sit above the text again', at.strip && at.strip.top >= at.title.bottom - 2 && at.strip.bottom <= at.words.top + 2, JSON.stringify(at))
  await size(1800, 1000)
  await v('settings:set', { propsPlace: 'above' })
  await wait(500)
  at = await measure()
  check('"Above the text": the properties are under the title, before the words', at.strip && at.strip.bottom <= at.words.top + 2 && at.strip.left < at.words.right, JSON.stringify(at))
  check('no page error', !errors.some((one) => one.startsWith('PAGEERROR')), errors.find((one) => one.startsWith('PAGEERROR')))
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
