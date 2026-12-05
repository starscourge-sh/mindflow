// An everyday person opens a question they hold (Did Frodo fail at Mount Doom?) and presses “Read the clues”, then
// turns the pages with J. A clue is read, not edited: no bar of editing tools may float over its words, on open or on
// any page (item 338: the editor's dock of headings, lists and align sat over the first clue, as if words were picked).
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 860, at: '10:30' })
const { h, v, send, close } = s
h.setDefaultTimeout(8000)
const tools = () => h.evaluate(() => [...document.querySelectorAll('.mf-read [role="toolbar"], .mf-read .tiptap-toolbar, [data-selection-layer] > *')]
  .filter((one) => { const r = one.getBoundingClientRect(); return r.height > 0 && getComputedStyle(one).visibility !== 'hidden' && getComputedStyle(one).opacity !== '0' }).length)
try {
  const frodo = (await v('items', 'question')).find((one) => /Frodo/.test(one.title))
  check('the sandbox holds the Frodo question', !!frodo)
  await send('question', frodo.id)
  await h.waitForTimeout(1800)
  await h.click('[data-question-read]')
  await h.waitForTimeout(900)
  check('the reader opens on the first clue', await h.evaluate(() => !!document.querySelector('.mf-read .ProseMirror')))
  check('no editing tools over the clue on open', (await tools()) === 0, `${await tools()} bars`)
  check('nothing picked on open', await h.evaluate(() => getSelection()?.isCollapsed !== false))
  for (let page = 2; page <= 3; page++) {
    await h.keyboard.press('j')
    await h.waitForTimeout(700)
    check(`page ${page}: still no editing tools`, (await tools()) === 0, `${await tools()} bars`)
  }
  await h.keyboard.press('Escape')
  await h.waitForTimeout(600)
  check('Escape closes the reader', !(await h.evaluate(() => !!document.querySelector('.mf-read'))))
  check('no page errors', !s.errors.some((one) => one.includes('PAGEERROR')), s.errors.filter((one) => one.includes('PAGEERROR')).join(' | '))
} finally {
  await close()
}
done()
