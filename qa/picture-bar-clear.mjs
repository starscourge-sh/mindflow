// A reader on a gem with a picture (the sandbox's "Leonardo's Annunciation"; the user, 25 Nov: "does this make sense").
// They pick the picture: its bar (S M L, align, Live Text, save, look up, delete) floats clear of it, 12px or more
// from the picture's ring, never over the picture. Then they carry the line under the picture up by its grip: once the
// card is well into the picture, the picture glides down and the room opens above it, and letting go puts the line
// first; no card or room is left drawn over where the picture now stands. The gem's own last line of #tags is not drawn
// again under Properties, and its tag is still in Properties and still in the note's kept words.
//   qa/run-one.sh out-gate picture-bar-clear [QA_SHOTS=/some/folder]
import { mkdirSync } from 'fs'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const SHOTS = process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const c = await sandbox({ width: 1300, height: 900 })
const { h, v, send } = c
const wait = (ms) => h.waitForTimeout(ms)
h.setDefaultTimeout(5000)
const EDITOR = '[data-pane] .tiptap.ProseMirror.haligtree-editor'

try {
  await v('settings:set', { lineNumbers: true })
  const gem = (await v('items', 'nugget')).find((one) => /^Leonardo's Annunciation/.test(one.title ?? ''))
  check('set up: the sandbox has the Annunciation gem', !!gem, '')
  await send('nugget', gem.id)
  await h.waitForSelector(`${EDITOR} img`)
  await wait(1200)
  if (SHOTS) await c.both(`${SHOTS}/open`)

  // Its tags line: in Properties, not again under the words.
  const tags = await h.evaluate((sel) => {
    const strip = [...document.querySelectorAll('[data-pane] [data-property="tags"]')].map((el) => el.textContent).join(' ')
    const lines = [...document.querySelectorAll(`${sel} > p`)].filter((p) => /^#[\p{L}]/u.test(p.textContent.trim()))
    return { strip, drawn: lines.filter((p) => p.getClientRects().length).map((p) => p.textContent), kept: lines.length }
  }, EDITOR)
  check('the tag shows once: in Properties, not as a line of the words', tags.strip.includes('painters-leonardo') && !tags.drawn.length && tags.kept === 1, JSON.stringify(tags))

  // Picks the picture: the bar clear of it.
  const img = h.locator(`${EDITOR} > img`).first()
  await img.click()
  await wait(500)
  const bar = await h.evaluate((sel) => {
    const pic = document.querySelector(`${sel} > img`).getBoundingClientRect()
    const menu = [...document.querySelectorAll('.tiptap-toolbar[data-variant="floating"]')].find((el) => el.querySelector('[aria-label="S width"]'))
    const r = menu?.getBoundingClientRect()
    return r && { gapAbove: Math.round(pic.top - r.bottom), gapBelow: Math.round(r.top - pic.bottom), overlaps: r.bottom > pic.top - 2 && r.top < pic.bottom + 2 }
  }, EDITOR)
  if (SHOTS) await c.both(`${SHOTS}/picked`)
  check('the picked picture\'s bar floats clear of it, 12px or more from its ring', !!bar && !bar.overlaps && (bar.gapAbove >= 12 || bar.gapBelow >= 12), JSON.stringify(bar))

  // Carries the line under the picture up by its grip, a third of the way into the picture.
  await h.mouse.move(5, 5)
  const line = h.locator(`${EDITOR} > p`, { hasText: 'About twenty' }).first()
  await line.hover()
  await wait(250)
  const grip = await h.locator('.tiptap-drag-handle-grip').first().boundingBox()
  const pic = await img.boundingBox()
  const start = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }
  const end = { x: pic.x + 40, y: pic.y + pic.height * 0.65 }
  await h.mouse.move(start.x, start.y)
  await h.mouse.down()
  for (let i = 1; i <= 12; i++) { await h.mouse.move(start.x + ((end.x - start.x) * i) / 12, start.y + ((end.y - start.y) * i) / 12); await wait(50) }
  await wait(500)
  const held = await h.evaluate((sel) => {
    const pic = document.querySelector(`${sel} > img`).getBoundingClientRect()
    const room = document.querySelector('[data-drop-room]')?.getBoundingClientRect()
    return { room: room && { top: Math.round(room.top), bottom: Math.round(room.bottom) }, pic: { top: Math.round(pic.top), bottom: Math.round(pic.bottom) }, own: !!document.querySelector('[data-own-room]') }
  }, EDITOR)
  if (SHOTS) await h.screenshot({ path: `${SHOTS}/carried.png` })
  check('carried into the picture, the room opens above it and the picture has glided down out of the room', !!held.room && !held.own && held.room.bottom <= held.pic.top + 2, JSON.stringify(held))
  await h.mouse.up()
  await wait(700)
  const order = await h.evaluate((sel) => [...document.querySelector(sel).children].filter((el) => el.matches('p, img')).map((el) => (el.tagName === 'IMG' ? 'picture' : el.textContent.slice(0, 12))), EDITOR)
  if (SHOTS) await c.both(`${SHOTS}/landed`)
  check('let go, the line is first and the picture under it, nothing left drawn over it', order[0] === 'About twenty' && order[1] === 'picture' && !(await h.locator('[data-drop-room], [data-carried-card]').count()), order.join(' / '))
  const words = await h.$eval(EDITOR, (root) => root.editor.getText())
  check('the tag is still in the gem\'s words, only not drawn twice', words.includes('#painters-leonardo'), words.slice(-60))
} catch (error) {
  check('the journey could be driven', false, String(error.message).split('\n')[0])
}
await c.close()
done()
