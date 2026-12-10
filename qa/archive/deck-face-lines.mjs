// An everyday person looks over their decks in Review, at the window sizes people use (1100, 1300, 1500 wide), light
// and dark. Each deck's first question, written on its card's face, shows whole lines only: never a line cut through its
// middle with only the tops of its letters showing (item 336, seen on Greek myth, Other worlds, Painters and
// Astrophysics at 1300 wide). At 1100 a card has no room for even one line, so it draws no face at all, and that is
// fine (26f34544d); a face that is drawn shows whole lines. Then every other box on the main pages that hides what overflows is read the same way.
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 860, at: '10:30' })
const { h, go, look, close } = s
h.setDefaultTimeout(8000)
// Words cut through a line: a box hiding its overflow whose shown height is not a whole number of its lines.
const sliced = () => h.evaluate(() => {
  const found = []
  for (const el of document.querySelectorAll('body *')) {
    const style = getComputedStyle(el)
    if (style.overflowY !== 'hidden') continue
    if (!el.textContent?.trim() || el.children.length > 3) continue
    const line = parseFloat(style.lineHeight)
    const r = el.getBoundingClientRect()
    if (!line || el.clientHeight < 4 || r.bottom < 0 || r.top > innerHeight || r.width < 20) continue
    if (el.scrollHeight <= el.clientHeight + 1) continue
    const inner = el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
    const rest = inner % line
    if (rest > 2 && line - rest > 2) found.push(`"${el.textContent.trim().slice(0, 40)}" ${inner.toFixed(1)}px for ${line}px lines`)
  }
  return found
})
try {
  await go('review')
  await h.waitForTimeout(1500)
  for (const width of [1100, 1300, 1500]) {
    await s.size(width, 860)
    await h.waitForTimeout(900)
    for (const name of ['light', 'dark']) {
      await look(name)
      const faces = await h.evaluate(() => [...document.querySelectorAll('[data-deck-sample]')].map((face) => {
        const words = face.firstElementChild
        const line = parseFloat(getComputedStyle(words).lineHeight)
        return words.clientHeight / line
      }))
      check(`${width} wide, ${name}: each deck's question shows whole lines`, (width < 1300 || faces.length > 0) && faces.every((n) => Math.abs(n - Math.round(n)) < 0.08), faces.map((n) => n.toFixed(2)).join(', '))
      const cut = await sliced()
      check(`${width} wide, ${name}: nothing in Review is cut through a line`, !cut.length, cut.join(' | '))
    }
  }
  await look('light')
  await s.size(1300, 860)
  for (const view of ['home', 'feed', 'nuggets', 'articles', 'questions', 'inbox', 'goals', 'today', 'sources']) {
    await go(view)
    await h.waitForTimeout(1400)
    const cut = await sliced()
    check(`${view}: nothing cut through a line`, !cut.length, cut.join(' | '))
  }
  check('no page errors', !s.errors.some((one) => one.includes('PAGEERROR')), s.errors.filter((one) => one.includes('PAGEERROR')).join(' | '))
} finally {
  await close()
}
done()
