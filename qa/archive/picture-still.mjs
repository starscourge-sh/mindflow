// Changing a picture's look never moves the page (the owner, 3 Dec: "feels pretty amateur that updating the image
// options snaps you down with a jolt"). An everyday writer scrolls a long note down to a picture, picks it, makes it
// black and white, then S, then L again. Read every 50 ms through each change: the picture's top, the page's scroll
// and the toolbar's top stay within 2px of where they were. QA_SHOTS=dir keeps the frames to read by eye.
import { readFileSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS
const s = await sandbox({ width: 1400, height: 900 })
const { h, close, send } = s
try {
  const src = await h.evaluate((b) => window.api.saveImage('image/png', new Uint8Array(b)), Array.from(readFileSync(new URL('./fixtures/notebook-page.png', import.meta.url))))
  const words = (n) => ({ type: 'paragraph', content: [{ type: 'text', text: `Line ${n} of the long note, written out so the page is far taller than the window and has to scroll to reach the picture.` }] })
  const body = { type: 'doc', content: [...Array.from({ length: 40 }, (_, n) => words(n)), { type: 'image', attrs: { src } }, ...Array.from({ length: 40 }, (_, n) => words(n + 40))] }
  const id = await h.evaluate((body) => window.api.captures.create({ kind: 'note', label: 'A long note with a picture', body }), body)
  await send('capture', id); await h.waitForTimeout(1800)
  const pic = h.locator('.note-pane .tiptap img').first()
  // The box that scrolls the note, found from the picture up.
  const scrollerOf = (img) => {
    let box = img.parentElement
    while (box && !(box.scrollHeight > box.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    return box
  }
  // Scrolled as a person scrolls: the picture's top a third of the way down, its foot below the window.
  await pic.evaluate((img, find) => {
    const box = new Function(`return (${find})`)()(img)
    box.scrollTop += img.getBoundingClientRect().top - 300
  }, scrollerOf.toString())
  await h.waitForTimeout(600)
  await pic.click(); await h.waitForTimeout(600)
  const where = () => pic.evaluate((img, find) => {
    // The page read by the line just above the picture, where the eye is: the scroller's own number can change with no
    // visible move (a long note's unseen blocks above settle their heights).
    const above = img.previousElementSibling ?? img.parentElement?.previousElementSibling
    const bar = [...document.querySelectorAll('.tiptap-toolbar')].find((one) => one.querySelector('[aria-label="Black and white"]'))
    return { top: Math.round(img.getBoundingClientRect().top), scroll: Math.round(above?.getBoundingClientRect().top ?? -1), bar: bar ? Math.round(bar.getBoundingClientRect().top) : null }
  })
  const start = await where()
  let frame = 0
  // Twelve frames, 50 ms apart, from the press on: each one read, and kept when asked.
  const watch = async (name) => {
    const seen = []
    for (let n = 0; n < 12; n++) {
      if (SHOTS) await h.screenshot({ path: `${SHOTS}/still-${String(frame++).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.png` })
      seen.push(await where())
      await h.waitForTimeout(50)
    }
    const off = seen.filter((one) => Math.abs(one.top - start.top) > 2 || Math.abs(one.scroll - start.scroll) > 2 || one.bar === null || (start.bar !== null && Math.abs(one.bar - start.bar) > 2))
    check(`${name}: the picture, the page and its toolbar stay put in every frame`, start.bar !== null && !off.length, `start ${JSON.stringify(start)}; ${off.length ? `moved ${JSON.stringify(off.slice(0, 3))}` : `last ${JSON.stringify(seen.at(-1))}`}`)
  }
  const press = (label) => h.locator(`.tiptap-toolbar [aria-label="${label}"]`).first().click()
  await press('Black and white'); await watch('black and white')
  check('...and it is in black and white', await pic.evaluate((img) => img.hasAttribute('data-mono')))
  await press('S width'); await watch('S')
  await press('L width'); await watch('L')
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
