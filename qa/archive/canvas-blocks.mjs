// A student puts a graph and a drawing in one note, edits each, opens each full screen and comes back with Esc.
// Both are one shell (canvas-block.tsx): square frames, the islands of tools and their buttons measure the same, within
// 1px, and full screen has the same 52px strip on top, so nothing sits under the window's traffic lights. Full screen,
// the student drags the graph's slider and watches the plot change. Full screen, the frame sits on the body inside its
// own holder (`body > .contents`, useFullScreen in canvas-block.tsx), so the same canvas moves both ways (2 Dec).
//   QA_ARGS=--sandbox QA_DATA=<copy> QA_ENTRY=$PWD/out-gate/main/index.js HALIGTREE_QA_AWAY=1 node qa/canvas-blocks.mjs
//   or: qa/run-one.sh out-gate canvas-blocks   (QA_SHOTS=<folder> for pictures)
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
const SHOTS = process.env.QA_SHOTS
const c = await sandbox({ width: 1280, height: 860 })
const { h, v, send } = c
const wait = (ms) => h.waitForTimeout(ms)
const press = (key) => h.keyboard.press(key)
const ED = '.note-pane .tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)'
const editor = (fn) => h.$eval(ED, (root, code) => new Function('e', code)(root.editor), fn)
const shoot = async (name) => SHOTS && (await h.screenshot({ path: `${SHOTS}/canvas-blocks-${name}.png` }))

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const id = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph' }] } }))
  await send('capture', id)
  await wait(1300)
  await h.locator(ED).first().waitFor({ timeout: 6000 })
  await h.locator(ED).first().click()
  await h.keyboard.type('Parabolas, drawn twice', { delay: 10 })
  await press('Enter')

  // The graph, from "/": its first line waits open; a formula, then Esc back to the block.
  await h.keyboard.type('/Graph', { delay: 25 }); await wait(500)
  await press('Enter'); await wait(1200)
  await h.keyboard.type('y = a*x^2 - 2', { delay: 15 }); await wait(400)
  await press('Escape'); await wait(300)
  const drawn = await h.evaluate(() => document.querySelector('.mf-graph canvas')?.dataset.drawn ?? '')
  check('the formula is drawn on the plot', /:\d{2,}/.test(drawn), drawn)

  // A drawing under it, from "/": it opens ready to draw; a box, then "Done drawing".
  await editor('e.commands.focus("end")')
  await press('Enter')
  await h.keyboard.type('/Drawing', { delay: 25 }); await wait(500)
  await press('Enter'); await wait(2500)
  // Into view first: the page settles after the block opens, and a box measured before that is somewhere else.
  await h.locator('.tiptap-excalidraw').first().scrollIntoViewIfNeeded(); await wait(600)
  // The "Box" tool from the bar, as a first-timer picks it.
  await h.locator('.tiptap-excalidraw button[aria-label="Box"]').first().click(); await wait(200)
  const area = await h.locator('.tiptap-excalidraw-canvas canvas.interactive').first().boundingBox()
  if (area) {
    await h.mouse.move(area.x + 80, area.y + 60)
    await h.mouse.down()
    await h.mouse.move(area.x + 200, area.y + 140, { steps: 8 })
    await h.mouse.up(); await wait(300)
  }
  await shoot('drawing-editing')
  await wait(800)
  const held = await editor('let n = 0; e.state.doc.descendants((one) => { if (one.type.name === "excalidraw") n = one.attrs.scene?.elements?.length ?? -1 }); return n')
  check('the box is in the note before "Done drawing"', held > 0, `${held} shapes; canvas found: ${!!area}`)
  await h.locator('.tiptap-excalidraw button[aria-label="Finish drawing"]').first().click(); await wait(1500)
  check('the box is kept as a picture of the drawing', await h.locator('.tiptap-excalidraw-preview svg').count() > 0)

  // Both at rest, hovered: one frame, one island, one button size.
  const measure = async (block) => {
    await h.locator(block).first().scrollIntoViewIfNeeded()
    await h.locator(`${block} .mf-canvas-frame`).first().hover(); await wait(350)
    return h.evaluate((sel) => {
      const root = document.querySelector(sel)
      const one = (el) => {
        if (!el) return null
        const s = getComputedStyle(el); const r = el.getBoundingClientRect()
        return { radius: parseFloat(s.borderTopLeftRadius), border: parseFloat(s.borderTopWidth), borderColor: s.borderTopColor, bg: s.backgroundColor, h: r.height, w: r.width, opacity: Number(s.opacity) }
      }
      return { frame: one(root?.querySelector('.mf-canvas-frame')), tools: one(root?.querySelector('.mf-canvas-tools')), button: one(root?.querySelector('.mf-canvas-tools .mf-canvas-button')) }
    }, block)
  }
  const g = await measure('.mf-graph')
  await shoot('graph-hover')
  const d = await measure('.tiptap-excalidraw')
  await shoot('drawing-hover')
  const near = (a, b) => a != null && b != null && Math.abs(a - b) <= 1
  check('both frames are square, as a table in a note is', g.frame?.radius === 0 && d.frame?.radius === 0, JSON.stringify({ g: g.frame?.radius, d: d.frame?.radius }))
  check('both frames have the same corner and hairline', near(g.frame?.radius, d.frame?.radius) && near(g.frame?.border, d.frame?.border) && g.frame?.borderColor === d.frame?.borderColor && g.frame?.bg === d.frame?.bg, JSON.stringify({ g: g.frame, d: d.frame }))
  check('both islands show on hover at the same height and corner', g.tools?.opacity === 1 && d.tools?.opacity === 1 && near(g.tools?.h, d.tools?.h) && near(g.tools?.radius, d.tools?.radius), JSON.stringify({ g: g.tools, d: d.tools }))
  check('their buttons are one size', near(g.button?.h, d.button?.h) && near(g.button?.w, d.button?.w) && near(g.button?.radius, d.button?.radius), JSON.stringify({ g: g.button, d: d.button }))

  // Full screen, each, by its own button; Esc brings it back into the note.
  for (const [name, block] of [['graph', '.mf-graph'], ['drawing', '.tiptap-excalidraw']]) {
    await h.locator(`${block} .mf-canvas-frame`).first().hover(); await wait(300)
    await h.locator(`${block} button[aria-label="Open in full screen"]`).first().click(); await wait(900)
    const full = await h.evaluate(() => { const f = document.querySelector('body > .contents > .mf-canvas-frame.is-full'); const r = f?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height), W: innerWidth, H: innerHeight } : null })
    check(`the ${name} fills the window`, full && full.w >= full.W - 40 && full.h >= full.H - 40, JSON.stringify(full))
    await shoot(`${name}-full`)
    // The traffic lights sit at 20 to 72px in, 20 to 34px down: there, only the strip, and every row starts under it.
    const top = await h.evaluate(() => {
      const head = document.querySelector('body > .contents > .mf-canvas-frame.is-full .mf-canvas-head')?.getBoundingClientRect()
      const under = [[27, 27], [46, 27], [65, 27]].map(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.mf-canvas-head'))
      const rows = [...document.querySelectorAll('body > .contents > .mf-canvas-frame.is-full :is(.mf-graph-line, .mf-graph-slider, .excalidraw .App-menu_top)')].map((el) => Math.round(el.getBoundingClientRect().top))
      return { head: head && Math.round(head.height), under, first: Math.min(...rows) }
    })
    check(`the ${name}'s strip clears the traffic lights`, top.head === 52 && top.under.every(Boolean) && top.first >= 52, JSON.stringify(top))
    if (name === 'graph') {
      const plot = () => h.evaluate(() => document.querySelector('body > .contents > .mf-canvas-frame.is-full canvas')?.toDataURL() ?? '')
      const before = await plot()
      const thumb = await h.locator('body > .contents > .mf-canvas-frame.is-full [data-slider="a"] [role="slider"]').first().boundingBox()
      if (thumb) {
        await h.mouse.move(thumb.x + thumb.width / 2, thumb.y + thumb.height / 2)
        await h.mouse.down()
        await h.mouse.move(thumb.x + thumb.width / 2 + 70, thumb.y + thumb.height / 2, { steps: 8 })
        await h.mouse.up(); await wait(400)
      }
      const value = await editor('let v = null; e.state.doc.descendants((one) => { if (one.type.name === "graph") v = one.attrs.sliders?.a?.value ?? null }); return v')
      check('dragging the slider changes the plot', !!thumb && value != null && value !== 1 && (await plot()) !== before, `thumb ${!!thumb}, a = ${value}`)
      await shoot('graph-full-dragged')
    }
    await h.locator('body').click({ position: { x: 4, y: 4 }, force: true }).catch(() => {})
    await press('Escape'); await wait(900)
    check(`Esc puts the ${name} back in the note`, (await h.locator('.mf-canvas-frame.is-full').count()) === 0 && (await h.locator(`${ED} ${block} .mf-canvas-frame`).count()) === 1)
  }

  // All of it kept.
  await wait(1500)
  const kept = JSON.stringify((await h.evaluate((one) => window.api.captures.get(one), id))?.body ?? '')
  check('the note keeps the formula and the box', kept.includes('y = a*x^2 - 2') && /"type":"excalidraw"[^]*"type":"rectangle"/.test(kept), kept.slice(0, 200))
  check('no page errors', c.errors.length === 0, c.errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
