// An everyday user opens a picture gem on its page (26 Nov, the owner's shots of Primavera, the Melos plaque, the
// Trinity, the Tribute Money and the Delphic Sibyl): the picture, then the gem's words, then what the app adds under
// them ("Why I kept this", "Also in Review", "Related, by shared tags"). Wide, tall and very tall pictures, at a wide
// window and a narrow one: nothing ever lies over anything else (every box under the words starts below the words'
// last box), the "Also in Review" row is the app's own small type, never the words' size, and every related card
// shows a picture or words, never an empty box. QA_SHOTS=dir keeps each page, light and dark.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/gem-picture-page.mjs
import { checks } from './harness.mjs'
import { sandbox, CALM_HOUR } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1440, height: 900, at: CALM_HOUR })
const { h, v } = c
const shots = process.env.QA_SHOTS
const PICTURES = [['primavera', /Botticelli's Primavera/], ['tribute', /Tribute Money/], ['melos', /Melos/], ['trinity', /Masaccio's Trinity/], ['sibyl', /Sibyl/]]
const textOf = (g) => `${g.title ?? ''} ${g.prompt ?? ''} ${g.line ?? ''}`
// Every box on the page, from the picture to the related cards, read once the page has settled.
const read = () => h.evaluate(() => {
  const pane = document.querySelector('.note-pane[data-open]')
  const editor = pane?.querySelector('.tiptap.ProseMirror')
  if (!editor) return null
  const box = (one) => { const r = one.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right } }
  // The words' boxes: each block and each picture in the note (a picture can stand past its own line's box).
  const words = [...editor.children, ...editor.querySelectorAll('img')].filter((one) => one.getBoundingClientRect().height > 0).map(box)
  const lowest = Math.max(...words.map((one) => one.bottom))
  const under = [...(pane.querySelectorAll('[data-kept-why], [data-gem-or-card], [data-mentions] h3, [data-related-card]'))].map((one) => ({ what: one.getAttribute('data-gem-or-card') !== null ? 'meta row' : one.closest('[data-kept-why]') ? 'why I kept this' : one.tagName === 'H3' ? 'related heading' : 'related card', ...box(one) }))
  // The row's own words (its icon is a span too, sized by the column) and the gem's own words (a line of the note
  // itself, never the "No source yet" caption inside the property strip).
  const meta = [...pane.querySelectorAll('[data-gem-or-card] span')].find((one) => /Review/.test(one.textContent ?? '') && !one.querySelector('span'))
  const body = [...editor.children].find((one) => one.matches('p') && !one.matches('[data-body-hint], .mf-tags-twice') && (one.textContent ?? '').trim())
  const cards = [...pane.querySelectorAll('[data-related-card]')].map((one) => ({ title: one.querySelector('span.truncate')?.textContent, picture: !!one.querySelector('img, .private-text[style*="background"]'), words: (one.querySelector('.line-clamp-4')?.textContent ?? '').trim() }))
  return { lowest, under, meta: meta && parseFloat(getComputedStyle(meta).fontSize), body: body && parseFloat(getComputedStyle(body).fontSize), cards }
})
try {
  await v('settings:set', { sounds: false, hintRate: 0, motion: false })
  const gems = await v('items', 'nugget')
  for (const width of [1440, 900]) {
    await c.size(width, 900)
    for (const [name, re] of PICTURES) {
      const gem = gems.find((g) => re.test(textOf(g)))
      if (!gem) { check(`${name}: the picture gem is in the sandbox`, false, ''); continue }
      await c.send('nugget', gem.id); await h.waitForTimeout(2500)
      // Scrolled through once, so the related row and every picture are drawn, then back to the top.
      await h.evaluate(async () => { const s = document.querySelector('.note-pane[data-open] [data-placed]') ?? document.querySelector('.note-pane[data-open] .haligtree-editor-content'); if (!s) return; s.scrollTop = s.scrollHeight; await new Promise((r) => setTimeout(r, 600)); s.scrollTop = 0 })
      await h.waitForTimeout(800)
      const look = await read()
      if (!look) { check(`${name} at ${width}: the page opened`, false, ''); continue }
      const over = look.under.filter((one) => one.top < look.lowest - 1)
      check(`${name} at ${width}: nothing under the words lies over the picture or the words`, over.length === 0, JSON.stringify({ lowest: look.lowest, over }))
      if (look.meta != null) check(`${name} at ${width}: "Also in Review" is the app's small type, not the words' size`, look.meta < look.body - 2, `${look.meta} vs ${look.body}`)
      const blank = look.cards.filter((one) => !one.picture && !one.words)
      check(`${name} at ${width}: every related card shows a picture or words`, look.cards.length > 0 && blank.length === 0, JSON.stringify(blank))
      if (shots) await c.both(`${shots}/${name}-${width}`)
    }
  }
} finally {
  await c.close()
}
done()
