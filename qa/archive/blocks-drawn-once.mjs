// A student opens a note full of rich blocks (a callout, a file, an embedded note, a graph, contents, a drawing, a
// meeting, a citation and a video) and each is drawn once: one element made for it, its React view rendered once,
// not built, thrown away and built again as the note settles. Counts are taken by React's own commit hook (the one
// React DevTools uses), installed before the page loads, and by watching which block elements arrive.
//   QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/blocks-drawn-once.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

/** Runs in the page before React: counts, per block kind, the views made and the times each view is rendered. */
function countViews() {
  const made = {}
  const drawn = {}
  const seen = new WeakMap()
  const kindOf = (box) => [...(box?.classList ?? [])].find((one) => one.startsWith('node-'))?.slice(5)
  const walk = (fiber) => {
    for (let at = fiber; at; at = at.sibling) {
      if (at.tag === 4 && at.stateNode?.containerInfo?.classList?.contains('react-renderer')) {
        const box = at.stateNode.containerInfo
        const kind = kindOf(box)
        const view = at.child
        if (kind && view) {
          const last = seen.get(box)
          if (!last) made[kind] = (made[kind] ?? 0) + 1
          if (!last || last.props !== view.memoizedProps) drawn[kind] = (drawn[kind] ?? 0) + 1
          seen.set(box, { props: view.memoizedProps })
        }
      }
      if (at.child) walk(at.child)
    }
  }
  const renderers = new Map()
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers, supportsFiber: true, isDisabled: false,
    inject(renderer) { renderers.set(renderers.size + 1, renderer); return renderers.size },
    onScheduleFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
    onCommitFiberRoot(_, root) { if (window.__countViews) walk(root.current) }
  }
  window.__views = { made, drawn, reset() { for (const one of [made, drawn]) for (const key of Object.keys(one)) delete one[key] } }
}

const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 860 })
const { h, electron, v, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const text = (words) => [{ type: 'text', text: words }]
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await electron.context().addInitScript(`(${countViews.toString()})()`)
  await h.reload()
  await h.waitForLoadState('domcontentloaded')
  await wait(2500)
  check('React reports its commits to the counter', await h.evaluate(() => window.__REACT_DEVTOOLS_GLOBAL_HOOK__?.renderers?.size > 0))
  const other = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'The embedded one' }] }] } }))
  const body = {
    type: 'doc',
    content: [
      { type: 'paragraph', content: text('Every rich block, once') },
      { type: 'tableOfContents' },
      { type: 'heading', attrs: { level: 2 }, content: text('A part') },
      { type: 'callout', content: [{ type: 'paragraph', content: text('A callout') }] },
      { type: 'attachment', attrs: { href: 'file:///nowhere/reading.pdf', name: 'reading.pdf', size: 1200 } },
      { type: 'noteEmbed', attrs: { id: typeof other === 'string' ? other : other.id } },
      { type: 'graph' },
      { type: 'excalidraw' },
      { type: 'meeting', attrs: { lines: [] } },
      { type: 'paragraph', content: [...text('As said '), { type: 'citation', attrs: { work: 'Middlemarch', authors: 'George Eliot', year: '1871' } }] },
      { type: 'youtube', attrs: { src: 'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ' } },
      { type: 'paragraph', content: text('The end') }
    ]
  }
  const made = await h.evaluate((b) => window.api.captures.create({ kind: 'note', body: b }), body)
  const id = typeof made === 'string' ? made : made.id
  await h.evaluate(() => { window.__views.reset(); window.__countViews = true })
  const before = await h.evaluate(() => document.querySelectorAll('.react-renderer').length)
  await h.evaluate((one) => window.api.openInHome('capture', one), id)
  await wait(3000)
  const counts = await h.evaluate(() => ({ made: { ...window.__views.made }, drawn: { ...window.__views.drawn }, boxes: document.querySelectorAll('.ProseMirror .react-renderer').length }))
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/blocks-once.png` })
  console.log('views made', JSON.stringify(counts.made), 'drawn', JSON.stringify(counts.drawn), 'on the page', counts.boxes, 'before', before)
  const kinds = ['tableOfContents', 'callout', 'attachment', 'noteEmbed', 'graph', 'excalidraw', 'meeting', 'citation', 'youtube']
  for (const kind of kinds) {
    check(`${kind}: one view made as the note opens`, counts.made[kind] === 1, `${counts.made[kind] ?? 0}`)
    check(`${kind}: drawn once as the note opens`, counts.drawn[kind] === 1, `${counts.drawn[kind] ?? 0}`)
  }
  check('no page error', !errors.some((one) => one.startsWith('PAGEERROR')), errors.find((one) => one.startsWith('PAGEERROR')))
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
