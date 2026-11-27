// An everyday reader with long notes: they open their longest note for the first time today, read a moment, open
// another, then come back to the first. The first screen of words must show within 150 ms of asking, every time
// (the median), none over 300 ms. Timed in the window from the ask (as quick capture, a link or ⌘K asks) to the
// first frame drawn with the note's own words on screen. Three notes: the book's longest, a made 20,000-word note,
// and the 3,100-block note of qa/long-note-doc.mjs (code, tables, cards, links).
//   qa/run-one.sh out-x long-note-open             the sandbox (its longest note, plus the two made ones)
//   qa/run-one.sh out-x long-note-open+book        a copy of a real book (its longest note: "Exam Cliff Notes")
// QA_PROFILE=1: a CPU profile of each first open, its costliest functions printed (a profiled open is slower).
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, existsSync, writeFileSync } from 'fs'
import { join } from 'path'
import { loadavg } from 'os'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
import { bigDoc, p } from './long-note-doc.mjs'

const { check, done } = checks()
const root = process.env.QA_DATA
const shelf = existsSync(join(root, 'books.json')) ? JSON.parse(readFileSync(join(root, 'books.json'), 'utf8')) : null
const book = shelf ? join(root, 'books', shelf.last, 'haligtree.db') : join(root, 'sandbox', 'haligtree.db')
const longest = () => {
  const db = new DatabaseSync(book, { readOnly: true })
  const one = db.prepare("select id, length(body) as size, body from captures where status = 'open' and kind = 'note' and body is not null order by length(body) desc limit 1").get()
  db.close()
  return { id: one.id, size: one.size, blocks: (() => { try { return JSON.parse(one.body).content.length } catch { return null } })() }
}
const WORDS = 'the quiet reader keeps a book of everything worth keeping and finds it again years later when it matters most'.split(' ')
const twentyK = () => {
  const content = []
  let words = 0
  for (let i = 0; words < 20000; i++) {
    if (i % 25 === 0) content.push({ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: `Part ${i / 25 + 1}` }] })
    const n = 40 + (i % 60)
    content.push(p(Array.from({ length: n }, (_, k) => WORDS[(i * 7 + k) % WORDS.length]).join(' ') + '.'))
    words += n
  }
  return { type: 'doc', content }
}

const c = await sandbox({ width: 1300, height: 900, seeded: !shelf })
const { h } = c
const load = () => loadavg()[0].toFixed(1)
try {
  await c.v('settings:set', { sounds: false, hintRate: 0, countIn: false }).catch(() => {})
  const real = longest()
  // The two made notes, through the app's own door.
  const made = await h.evaluate(async ([a, b]) => Promise.all([a, b].map((body) => window.api.captures.create({ body }).then((one) => (typeof one === 'string' ? one : one?.id)))), [twentyK(), bigDoc()])
  const notes = [[`the book's longest (${Math.round(real.size / 1024)} KB, ${real.blocks} blocks)`, real.id, real.blocks], ['a 20,000-word note', made[0], twentyK().content.length], ['the 3,100-block note', made[1], bigDoc().content.length]]
  // The window restarted, so nothing it read before is kept: each first open below is a cold one.
  await h.reload(); await h.waitForLoadState('domcontentloaded'); await h.waitForTimeout(4000)
  await c.go('captures'); await h.waitForTimeout(1500)

  // Asked in the window; done at the first frame drawn after the note's words are on screen.
  const openTimed = (id, blocks) => h.evaluate(([id, blocks]) => new Promise((resolve) => {
    const long = []
    const seen = new PerformanceObserver((list) => list.getEntries().forEach((one) => long.push(Math.round(one.duration))))
    seen.observe({ type: 'longtask' })
    const t0 = performance.now()
    const shows = () => {
      // The note's own editor: the one holding as many blocks as it has. Or, before it is made, the long note's first
      // screen of words, drawn read-only where the editor will draw them (first-screen.tsx).
      const ed = document.querySelector('[data-first-screen]') ?? [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)')].find((one) => one.editor && (blocks == null ? one.editor.state.doc.childCount > 50 : Math.abs(one.editor.state.doc.childCount - blocks) <= Math.max(3, blocks * 0.05)))
      if (!ed) return false
      const view = ed.getBoundingClientRect()
      if (view.height < 40) return false
      // Words of its own on screen: a drawn block with text, inside the window.
      for (const block of ed.children) {
        const box = block.getBoundingClientRect()
        if (box.top > innerHeight) break
        if (box.bottom > 0 && box.height > 0 && block.textContent.trim().length > 20) return true
      }
      return false
    }
    const look = () => {
      // Timed in the frame the words are drawn in: the browser paints it as this callback ends. (Timed at the frame
      // after, a long note's editor, made in the task after its first screen is painted, was counted as the wait.)
      if (shows()) { const ms = Math.round(performance.now() - t0); return requestAnimationFrame(() => setTimeout(() => { seen.disconnect(); resolve({ ms, long }) }, 0)) }
      if (performance.now() - t0 < 15000) requestAnimationFrame(look)
      else resolve({ ms: 99999, long, saw: [...document.querySelectorAll('.tiptap.ProseMirror')].map((one) => one.editor?.state.doc.childCount ?? -1) })
    }
    window.api.openInHome('capture', id)
    requestAnimationFrame(look)
  }), [id, blocks])

  const profiled = async (run) => {
    if (!process.env.QA_PROFILE) return run()
    const cdp = await c.electron.context().newCDPSession(h)
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start')
    const got = await run()
    const { profile } = await cdp.send('Profiler.stop')
    console.log(`(profile: ${profile.nodes.length} functions, ${profile.samples?.length ?? 0} samples)`)
    if (process.env.QA_PROFILE_DIR) writeFileSync(join(process.env.QA_PROFILE_DIR, `open-${Date.now()}.cpuprofile`), JSON.stringify(profile))
    const byId = new Map(profile.nodes.map((node) => [node.id, node]))
    const parent = new Map()
    for (const node of profile.nodes) for (const child of node.children ?? []) parent.set(child, node.id)
    const where = (node) => `${node.callFrame.functionName || '(anon)'} ${node.callFrame.url.split('/').pop()}:${node.callFrame.lineNumber + 1}:${node.callFrame.columnNumber}`
    const self = new Map(), total = new Map()
    profile.samples.forEach((id, at) => {
      const us = profile.timeDeltas[at] ?? 0
      self.set(where(byId.get(id)), (self.get(where(byId.get(id))) ?? 0) + us)
      const once = new Set()
      for (let up = id; up; up = parent.get(up)) { const key = where(byId.get(up)); if (!once.has(key)) (once.add(key), total.set(key, (total.get(key) ?? 0) + us)) }
    })
    const top = (map, n) => [...map].filter(([k]) => !/^\((idle|program|root)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, us]) => `  ${(us / 1000).toFixed(1).padStart(7)}ms  ${k}`).join('\n')
    console.log(`--- self\n${top(self, 25)}\n--- inclusive\n${top(total, 60)}`)
    return got
  }

  // The read alone, the old way (parsed in main, copied as a tree) beside the new (copied as text, parsed here).
  const reads = await h.evaluate(async (id) => {
    const t = async (run) => { const t0 = performance.now(); await run(); return Math.round(performance.now() - t0) }
    const out = { tree: [], text: [] }
    for (let i = 0; i < 3; i++) {
      out.tree.push(await t(() => window.api.captures.get(id)))
      out.text.push(await t(async () => { const raw = await window.api.captures.getRaw(id); JSON.parse(raw.body) }))
    }
    return out
  }, real.id)
  console.log(`reading the longest note: as a tree ${reads.tree.join(', ')} ms; as text, parsed in the window ${reads.text.join(', ')} ms`)
  const times = new Map(notes.map(([name]) => [name, []]))
  // Each note opened cold, then the others between, then each again: first opens and comings back.
  // QA_RESTYLE=1: every change, as the longest note first opens, to a box the note is inside (html, body and each box
  // round the note): each such change has the browser work out the styles of all under it, the whole window for most.
  // Its attribute, old and new, and when; and where it was asked from, for those asked through setAttribute and the like.
  const restyles = async () => {
    if (!process.env.QA_RESTYLE) return
    await h.evaluate(() => {
      const t0 = performance.now()
      const seen = (window.__restyle = { t0, records: [], asks: [] })
      const where = () => (new Error().stack ?? '').split('\n').slice(3, 7).map((one) => one.trim().replace(/^at /, '').replace(/\(.*[/\\]/, '(')).join(' < ')
      seen.observer = new MutationObserver((list) => list.forEach((one) => seen.records.push({ ms: Math.round(performance.now() - t0), el: one.target, attr: one.attributeName, was: one.oldValue, now: one.target.getAttribute(one.attributeName) })))
      seen.observer.observe(document.documentElement, { attributes: true, attributeOldValue: true, subtree: true })
      const wrap = (proto, name) => {
        const was = proto[name]
        proto[name] = function (...args) { if (this === document.documentElement || this === document.body || this.childElementCount > 2) seen.asks.push({ ms: Math.round(performance.now() - t0), el: this, what: `${name}(${String(args[0]).slice(0, 40)})`, from: where() }); return was.apply(this, args) }
        seen.undo = [...(seen.undo ?? []), () => (proto[name] = was)]
      }
      for (const name of ['setAttribute', 'removeAttribute', 'toggleAttribute']) wrap(Element.prototype, name)
      const setProperty = CSSStyleDeclaration.prototype.setProperty
      CSSStyleDeclaration.prototype.setProperty = function (...args) { if (this === document.documentElement.style || this === document.body.style) seen.asks.push({ ms: Math.round(performance.now() - t0), el: document.documentElement, what: `style.setProperty(${args[0]})`, from: where() }); return setProperty.apply(this, args) }
      seen.undo.push(() => (CSSStyleDeclaration.prototype.setProperty = setProperty))
    })
  }
  const restyled = async () => {
    if (!process.env.QA_RESTYLE) return
    const lines = await h.evaluate(() => {
      const seen = window.__restyle
      seen.observer.disconnect()
      seen.undo.forEach((one) => one())
      const ed = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)')].sort((a, b) => b.editor.state.doc.childCount - a.editor.state.doc.childCount)[0]
      const round = (el) => el === document.documentElement || el === document.body || (ed && el !== ed && el.contains(ed))
      const name = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ').slice(0, 2).join('.')}` : ''}[${el.childElementCount} in]`
      const out = seen.records.filter((one) => round(one.el)).map((one) => `+${one.ms}ms ${name(one.el)} ${one.attr}: ${String(one.was).slice(0, 60)} -> ${String(one.now).slice(0, 60)}`)
      const asks = seen.asks.filter((one) => round(one.el)).map((one) => `+${one.ms}ms ${name(one.el)} ${one.what} from ${one.from}`)
      return [`${out.length} changes to boxes round the note:`, ...out.slice(0, 60), `${asks.length} asked through setAttribute and the like:`, ...asks.slice(0, 60)]
    })
    console.log(lines.join('\n'))
  }
  for (const round of ['first', 'again']) {
    for (const [name, id, blocks] of notes) {
      if (round === 'first' && id === real.id) await restyles()
      const got = round === 'first' ? await profiled(() => openTimed(id, blocks)) : await openTimed(id, blocks)
      if (round === 'first' && id === real.id) await restyled()
      console.log(`${name}, ${round} open: ${got.ms} ms; long tasks ${JSON.stringify(got.long)}  [load ${load()}]${got.saw ? ` (editors held ${got.saw.join(', ')} blocks, wanted ${blocks})` : ''}`)
      times.get(name).push(got.ms)
      // The editor itself in place of the first screen before the next open.
      await h.waitForFunction(() => !document.querySelector('[data-first-screen]'), null, { timeout: 15000 }).catch(() => {})
      await h.waitForTimeout(1500)
    }
  }
  for (const [name, list] of times) check(`${name}: its first screen of words within 150 ms, first open and coming back`, list.every((ms) => ms <= 150), `${list.join(', ')} ms; the Mac's load ${load()}, its one-minute average (a timing taken above 8 is too slow to count and is run again)`)

  // Then, on the longest note, a right-click on its words: its menu drawn within 100 ms, three times.
  await openTimed(real.id, real.blocks); await h.waitForTimeout(2500)
  // What every change of the window's look costs with the longest note open: a value every box inherits, changed at
  // the root, and the page asked where something is. The far blocks of a long note are off the page and cost nothing.
  const restyle = await h.evaluate(() => {
    const out = []
    for (let i = 0; i < 7; i++) {
      document.documentElement.style.setProperty('--mf-probe-restyle', String(i))
      const t0 = performance.now()
      void document.body.getBoundingClientRect()
      out.push(Math.round(performance.now() - t0))
    }
    document.documentElement.style.removeProperty('--mf-probe-restyle')
    return { all: out, median: [...out].sort((a, b) => a - b)[3], onPage: document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor > *').length }
  })
  console.log(`a whole-window restyle with the longest note open: ${restyle.all.join(', ')} ms (median ${restyle.median}); ${restyle.onPage} of its elements on the page`)
  const menus = []
  for (let i = 0; i < 3; i++) {
    const box = await h.evaluate(() => {
      const ed = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor:not(.is-line):not(.is-plain)')].sort((a, b) => b.editor.state.doc.childCount - a.editor.state.doc.childCount)[0]
      const p = [...ed.querySelectorAll(':scope > p, :scope > :is(ul, ol) > li > p, :scope > :is(h2, h3, h4)')].find((one) => { const r = one.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 80 && one.textContent.trim().length > 10 })
      const r = p.getBoundingClientRect()
      window.__menu = null
      document.addEventListener('contextmenu', () => {
        const t0 = performance.now()
        const look = () => (document.querySelector('[role="menu"]') ? requestAnimationFrame(() => setTimeout(() => (window.__menu = Math.round(performance.now() - t0)))) : performance.now() - t0 < 5000 && requestAnimationFrame(look))
        requestAnimationFrame(look)
      }, { capture: true, once: true })
      return { x: r.left + 20, y: r.top + r.height / 2 }
    })
    const press = async () => { await h.mouse.click(box.x, box.y, { button: 'right' }); await h.waitForFunction(() => window.__menu !== null, null, { timeout: 6000 }).catch(() => {}) }
    if (i === 0) await profiled(press); else await press()
    await h.waitForFunction(() => window.__menu !== null, null, { timeout: 6000 }).catch(() => {})
    menus.push(await h.evaluate(() => window.__menu ?? 99999))
    await h.keyboard.press('Escape'); await h.waitForTimeout(800)
  }
  console.log(`a right-click's menu on the longest note: ${menus.join(', ')} ms`)
  check('a right-click on the longest note shows its menu within 100 ms (the median)', [...menus].sort((a, b) => a - b)[1] <= 100, `${menus.join(', ')} ms`)
  // A copy of a real book holds its notes without every file they show (pictures, PDFs): those not found are the
  // copy's, not the app's, and are not counted there. On the sandbox every one counts.
  const errors = shelf ? c.errors.filter((one) => !/Failed to load resource: (.*404|net::ERR_FILE_NOT_FOUND)/.test(one)) : c.errors
  check('no page errors', !errors.length, errors.slice(0, 3).join(' | '))
} finally {
  await c.close()
}
done()
