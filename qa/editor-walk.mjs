// The "/" menu walked as five people would use it, with real words, then the
// editor pushed to its worst case. Prints what each step made and where the
// typing went; frames under QA_SHOTS to be read by eye.
//   student: headings, a nested list, maths, a diagram
//   reader: a quote, a callout, a picture (typing straight after "Image"), a link
//   writer: headings, two columns, a toggle, a callout as an aside
//   researcher: an embedded note, a table, a diagram
//   planner: a checklist with dates, a table
//   worst case: 500 blocks, a list 6 deep, a 20 x 20 table, pasted Word, a web
//   page and a spreadsheet range, columns with pictures; no step may freeze.
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/editor-walk.mjs
//   QA_ONLY=picture: a first-timer takes the sample note's painting by the picture itself and carries it about
//   (`pictureCarry`, at the foot of this file); QA_ONLY=walk: everything above. Left out, both.
import { checks, paintedFrames, jumpsIn } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { reachGrip } from './grip-lib.mjs'
import { paste as pasteAs } from './pasteboard.mjs'
import { writeNote } from './write-note.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 900 })
const { h, v } = c
const shots = process.env.QA_SHOTS
const wait = (ms) => h.waitForTimeout(ms)
const sel = '[data-open] .tiptap:not(.is-line):not(.is-plain)'
const shot = async (name) => shots && h.screenshot({ path: `${shots}/walk-${name}.png` })
const p = (text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] })
const fresh = async (first) => {
  await h.evaluate(([sel, first]) => document.querySelector(sel).editor.chain().setContent({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: first }] }, { type: 'paragraph' }] }).run(), [sel, first])
  await h.evaluate((sel) => document.querySelector(sel).editor.commands.focus('end'), sel)
  await wait(150)
}
const slash = async (query) => {
  await h.keyboard.type('/', { delay: 30 }); await wait(300)
  await h.keyboard.type(query, { delay: 25 }); await wait(400)
  const picked = await h.evaluate(() => document.querySelector('.tiptap-slash-menu .is-selected .tiptap-slash-menu-title, .tiptap-slash-menu-list button.is-selected')?.textContent ?? '')
  await h.keyboard.press('Enter'); await wait(600)
  return picked
}
const type = (text) => h.keyboard.type(text, { delay: 8 })
const outline = () => h.evaluate((sel) => {
  const out = []
  document.querySelector(sel).editor.state.doc.forEach((node) => out.push(`${node.type.name}${node.attrs.level ? node.attrs.level : ''}:${node.textContent.slice(0, 40)}`))
  return out
}, sel)
const log = (who, step, made) => console.log(`WALK ${who.padEnd(10)} ${step.padEnd(28)} ${JSON.stringify(made).slice(0, 260)}`)
const ONLY = (process.env.QA_ONLY ?? 'walk,picture').split(',')

try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  if (ONLY.includes('walk')) {
  const target = await v('article:new')
  await writeNote(c, target, { name: 'Why Rome fell', body: { type: 'doc', content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Gibbon' }] }, p('Decline came from within.')] } })
  const id = await v('article:new')
  // Found again in the sidebar by its row, as a person knows the note they were writing in: never by its name, which is
  // its first line and changes as the walk writes over its words ("Lecture 4, Tuesday.").
  await writeNote(c, id, { name: 'Editor walk', body: { type: 'doc', content: [p('Start.')] } })
  // Back to the Journal, where the book opens, by the app's own menu.
  await c.send('view', 'day'); await wait(1200)
  // Opened as a person opens it: from the Journal, where the book opens, by its row in the sidebar. Every frame of
  // the way, nothing of the Journal stays over the note: its floating "Day Week Month Year" stood over the note's
  // "A thought for later…" bar, its dark pill torn off above it, while the Journal's page was being taken down.
  // By its own mark: the closed rail of icons beside it fades as it does (24 Dec), and was read in its place.
  const sideList = '[data-side-scroll]'
  check('the book opens on the Journal', await h.locator('[data-page="day"]').count() === 1)
  await h.evaluate(() => {
    const left = []
    let n = 0
    const look = () => {
      const day = document.querySelector('[data-page="day"]')
      const pill = document.querySelector('[data-float-switch]')
      if (pill && !day?.offsetParent) left.push(`frame ${n}: “${pill.textContent}” at y ${Math.round(pill.getBoundingClientRect().top)}`)
      if (++n < 90) requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
    window.__leftOver = left
  })
  await h.locator(`[data-side-row][data-side-thing="${id}"]`).first().click(); await wait(1500)
  const leftOver = await h.evaluate(() => window.__leftOver)
  check('opened, no frame shows the Journal’s floating switch over the note', leftOver.length === 0, leftOver.slice(0, 3).join(' · '))
  // The sidebar's round ↓ (more places below) stands on faded paper, never on a row's words ("Emmy ↓ether").
  // Read as the page draws it: the list empties a strip at its foot while the ↓ shows (main.css [data-more-room]), and
  // the ↓ stands wholly inside it, so no row's words are under it, half inked ("Kepler ↓ awn", 13 Dec). The same holds
  // for every box with a ↓ (a Calendar event's panel: "03:2↓"), which share the one MoreBelow.
  const foot = await h.evaluate((list) => {
    const box = document.querySelector(list)
    const pill = document.querySelector('[data-more-below] button')?.getBoundingClientRect()
    // Where its rows are faded to nothing, read off the mask it is drawn with, whichever rule draws it.
    const strip = Number([...getComputedStyle(box).maskImage.matchAll(/100% - ([\d.]+)px/g)].at(-1)?.[1] ?? 0)
    const bottom = box.getBoundingClientRect().bottom
    return { pill: pill ? [Math.round(pill.top), Math.round(pill.bottom)] : null, strip: [Math.round(bottom - strip), Math.round(bottom)] }
  }, sideList)
  check('the sidebar’s ↓ stands in the empty strip at the list’s foot, never on a row’s words', !!foot.pill && foot.pill[0] >= foot.strip[0] && foot.pill[1] <= foot.strip[1], JSON.stringify(foot))

  // Student.
  await fresh('Lecture 4, Tuesday.')
  await slash('heading 1'); await type('The fall of Rome')
  await h.keyboard.press('Enter'); await slash('bulleted'); await type('Causes'); await h.keyboard.press('Enter'); await h.keyboard.press('Tab'); await type('Money troubles'); await h.keyboard.press('Enter'); await type('Too many borders'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await slash('math'); await wait(400)
  const asked = await h.evaluate(() => !!document.querySelector('[data-ask] input, [data-ask] textarea'))
  // The sheet opens from the line being written, covering none of the words above it (18 Dec frames: it hung under
  // the window's top, over the heading "The fall of Rome").
  const covers = await h.evaluate((sel) => {
    const sheet = document.querySelector('[data-ask]')?.getBoundingClientRect()
    if (!sheet) return ['no sheet']
    const hit = []
    for (const line of document.querySelector(sel).querySelectorAll('h1, h2, h3, p, li')) {
      const r = line.getBoundingClientRect()
      if (!line.textContent.trim() || line.querySelector('p, li')) continue
      if (r.bottom > sheet.top + 2 && r.top < sheet.bottom - 2 && r.right > sheet.left + 2 && r.left < sheet.right - 2) hit.push(line.textContent.trim().slice(0, 30))
    }
    return hit
  }, sel)
  check('student: the formula’s sheet opens under the line being written and covers no words', asked && covers.length === 0, JSON.stringify(covers))
  await shot('math-ask')
  // The first formula of the window: its library is fetched as it lands, and its line is a line all the while.
  await h.evaluate((sel) => {
    window.__low = Infinity
    const until = performance.now() + 2000
    const look = () => {
      const one = document.querySelector(`${sel} [data-type="block-math"]`)
      if (one) window.__low = Math.min(window.__low, Math.round(one.getBoundingClientRect().height))
      if (performance.now() < until) requestAnimationFrame(look)
    }
    look()
  }, sel)
  await type('P = A(1 + r)^t'); await h.keyboard.press('Enter'); await wait(400)
  const low = await h.evaluate(() => window.__low)
  check('student: a formula takes its line from the first frame, never nothing until it is drawn', low >= 16 && low < Infinity, `${low}px at its lowest`)
  const latex = await h.evaluate((sel) => document.querySelector(sel).editor.getJSON().content.find((one) => one.type === 'blockMath')?.attrs.latex, sel)
  check('student: "/" "Math" asks for the formula at once and it lands in the maths block', asked && latex === 'P = A(1 + r)^t', JSON.stringify({ asked, latex }))
  let made = await outline()
  log('student', 'heading, list, maths', made)
  check('student: heading, nested list and maths all made', made.some((one) => one.startsWith('heading1:The fall of Rome')) && made.some((one) => one.startsWith('bulletList')) && (await h.evaluate((sel) => !!document.querySelector(`${sel} ul ul`), sel)) && (await h.evaluate((sel) => document.querySelector(sel).editor.getJSON().content.some((one) => /math/i.test(one.type)), sel)), JSON.stringify(made))
  await shot('student')

  // The owner, 13 Dec: "padding and margin of the line seems to change if its a raw line versus a bullet ... they are
  // both just lines". Two plain lines, two bullets, a plain line: each steps down by the same height, no gap round the list.
  await fresh('plain one')
  await type('plain two'); await h.keyboard.press('Enter')
  await type('- bullet one'); await h.keyboard.press('Enter'); await type('bullet two'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await type('plain three'); await wait(400)
  const steps = await h.evaluate((sel) => {
    const tops = [...document.querySelector(sel).querySelectorAll('p')].filter((p) => /^(plain|bullet) /.test(p.textContent)).map((p) => p.getBoundingClientRect().top)
    return tops.slice(1).map((top, i) => Math.round(top - tops[i]))
  }, sel)
  check('a bullet line is a line like any other: plain, bullet and plain lines all step down by the same height', steps.length === 4 && steps.every((one) => Math.abs(one - steps[0]) <= 1), JSON.stringify(steps))

  // The owner, 16 Dec: "not sure how little space there is between lines of differeing fonts ... a little bit more
  // differentiation as a default?". The second plain line, written in the person's hand: it stands a little apart from
  // the print above it and the bullet under it, and a line with only one word in a hand does not.
  const handGaps = async (words, whole) => {
    await h.evaluate(([sel, words, whole]) => {
      const editor = document.querySelector(sel).editor
      editor.state.doc.descendants((node, pos) => {
        if (!node.isTextblock || node.textContent !== words) return true
        editor.chain().setTextSelection({ from: pos + 1, to: pos + (whole ? node.nodeSize - 1 : 6) }).setHand('hand').run()
        return false
      })
    }, [sel, words, whole])
    await wait(400)
    return h.evaluate(([sel, words]) => {
      const lines = [...document.querySelector(sel).querySelectorAll('p')].filter((p) => /^(plain|bullet) /.test(p.textContent))
      const at = lines.findIndex((p) => p.textContent === words)
      const box = (p) => p.getBoundingClientRect()
      return { marked: lines[at].classList.contains('mf-hand-line'), above: Math.round(box(lines[at]).top - box(lines[at - 1]).bottom), below: Math.round(box(lines[at + 1]).top - box(lines[at]).bottom) }
    }, [sel, words])
  }
  const someHand = await handGaps('plain two', false)
  const allHand = await handGaps('plain two', true)
  check('a line written wholly in a hand stands a little apart from the print above and below it (5 to 14px each side); one word in a hand moves nothing',
    !someHand.marked && someHand.above <= 1 && someHand.below <= 1 && allHand.marked && allHand.above >= 5 && allHand.above <= 14 && allHand.below >= 5 && allHand.below <= 14, JSON.stringify({ someHand, allHand }))

  // The owner, 18 Dec, a recording: "why the inconsistent positioninig of the grip? why does it suddently move more
  // right, on the bullet item". The pointer goes down a note of a plain line, a bullet, a numbered item, a checklist
  // item and a plain line, resting on each: the grip stands in one column for all five, and held still on the bullet
  // it stays put.
  await fresh('Plain line above.')
  await type('- A bullet item'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await type('1. A numbered item'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await type('[] A checklist item'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await type('Plain line below.'); await wait(400)
  const gripX = () => h.evaluate(() => { const g = document.querySelector('[data-open] .tiptap-drag-handle.is-shown'); return g && getComputedStyle(g).opacity > 0.5 ? Math.round(g.getBoundingClientRect().left * 10) / 10 : null })
  const column = []; let lastLine = null
  for (const words of ['Plain line above', 'A bullet item', 'A numbered item', 'A checklist item', 'Plain line below']) {
    const at = await h.evaluate(([sel, words]) => { const p = [...document.querySelector(sel).querySelectorAll('p')].find((one) => one.textContent.startsWith(words)); const r = p.getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2 } }, [sel, words])
    await h.mouse.move(at.x, at.y, { steps: 4 }); await wait(450)
    column.push([words, await gripX()]); lastLine = at
  }
  const gripXs = column.map(([, x]) => x)
  check('one grip column: beside a plain line, a bullet, a numbered item, a checklist item and a plain line the grip stands at the same left (±1px)', gripXs.every((x) => x != null && Math.abs(x - gripXs[0]) <= 1), JSON.stringify(column))
  // Held still beside the bullet's words: the grip read every frame for a second never moves.
  const bullet = await h.evaluate((sel) => { const p = [...document.querySelector(sel).querySelectorAll('p')].find((one) => one.textContent.startsWith('A bullet item')); const r = p.getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2 } }, sel)
  await h.mouse.move(bullet.x, bullet.y, { steps: 4 }); await wait(450)
  await h.mouse.move(bullet.x + 1, bullet.y); await h.mouse.move(bullet.x, bullet.y)
  const held = await h.evaluate(() => new Promise((done) => { const seen = new Set(); const t0 = performance.now(); const tick = () => { const g = document.querySelector('[data-open] .tiptap-drag-handle.is-shown'); if (g) seen.add(Math.round(g.getBoundingClientRect().left)); if (performance.now() - t0 < 1000) requestAnimationFrame(tick); else done([...seen]) }; requestAnimationFrame(tick) }))
  check('held still beside the bullet, the grip stays in one place', held.length === 1, JSON.stringify(held))
  // On to the last line: it glides there, and is only seen going. Its own place in the page is written once, or the whole
  // note is laid out in every frame of a pointer moving down it (23 Dec).
  await h.evaluate(() => { window.__gripWay = new Promise((done) => { const drawn = new Set(), laid = new Set(), t0 = performance.now(); const tick = () => { const g = document.querySelector('[data-open] .tiptap-drag-handle.is-shown'); if (g) (drawn.add(Math.round(g.getBoundingClientRect().top)), laid.add(g.offsetTop)); if (performance.now() - t0 < 900) requestAnimationFrame(tick); else done({ drawn: drawn.size, laid: laid.size }) }; requestAnimationFrame(tick) }) })
  await h.mouse.move(lastLine.x, lastLine.y)
  const way = await h.evaluate(() => window.__gripWay)
  check('down to the last line, the grip glides there and its place in the page is written once', way.drawn >= 4 && way.laid <= 2, JSON.stringify(way))
  await h.mouse.move(bullet.x, bullet.y, { steps: 4 }); await wait(450)
  // The owner, 19 Dec, 12:51: from a line onto its grip and on out of the grip, away from the note (to the list or the
  // sidebar beside it), the "+ ⠿" stayed on show beside a line nobody pointed at. Out through the grip, it goes as it
  // does leaving the note anywhere else; and every grip on the page sits in a note that is drawn.
  const grip = await h.evaluate(() => { const g = document.querySelector('[data-open] .tiptap-drag-handle.is-shown'); const r = g?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
  if (grip) {
    await h.mouse.move(grip.x, grip.y, { steps: 6 }); await wait(300)
    const aside = await h.evaluate(() => { const r = document.querySelector('aside')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 4, y: 300 } })
    await h.mouse.move(aside.x, grip.y, { steps: 10 }); await wait(1400)
  }
  const gripGone = await h.evaluate(() => ({
    shown: [...document.querySelectorAll('.tiptap-drag-handle.is-shown')].filter((g) => getComputedStyle(g).opacity > 0.1).length,
    loose: [...document.querySelectorAll('.tiptap-drag-handle')].filter((g) => g.getClientRects().length).filter((g) => { const ed = g.parentElement?.parentElement?.querySelector(':scope > .ProseMirror, .ProseMirror'); return !ed || !ed.getClientRects().length }).length
  }))
  check('out of the note through its grip, the grip goes; and no grip stands without its drawn note', !!grip && gripGone.shown === 0 && gripGone.loose === 0, JSON.stringify({ grip, ...gripGone }))
  // And flicked out fast, twelve times, as a hand does on its way to the sidebar: a pointer move still waiting for its
  // frame used to run after the pointer had left, and showed the grip again (22 Dec, found by the step above).
  const stuck = []
  for (let n = 0; n < 12; n++) {
    await h.mouse.move(bullet.x + 40, bullet.y + (n % 2)); await wait(120)
    await h.mouse.move(bullet.x, bullet.y); await h.mouse.move(4, bullet.y); await wait(200)
    // Told to go (it then fades over a second), not still held on show.
    if (await h.evaluate(() => [...document.querySelectorAll('.tiptap-drag-handle')].some((g) => g.getClientRects().length && g.style.visibility !== 'hidden'))) stuck.push(n)
  }
  check('flicked out of the note fast, the grip goes every time', !stuck.length, `stayed on flicks ${stuck.join(', ')}`)
  await h.mouse.move(2, 2)

  // The owner, 13 Dec: "excessive line margin/padding" between a list, a divider and the heading after them. Typed: a
  // bullet, "/" Divider, "/" Heading 1. The room between each is about a line, never two or three.
  await fresh('Maps')
  await type('- go has several ways to make a map'); await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await slash('divider'); await wait(300)
  await slash('heading 1'); await type('Via var and'); await wait(400)
  const room = await h.evaluate((sel) => {
    const ed = document.querySelector(sel)
    const li = [...ed.querySelectorAll('li')].find((one) => /several ways/.test(one.textContent))?.getBoundingClientRect()
    const hr = ed.querySelector('hr')?.getBoundingClientRect()
    const h1 = [...ed.querySelectorAll('h1')].find((one) => /Via var/.test(one.textContent))?.getBoundingClientRect()
    const line = parseFloat(getComputedStyle(ed.querySelector('p')).lineHeight)
    return li && hr && h1 ? { line: Math.round(line), aboveRule: Math.round(hr.top - li.bottom), belowRule: Math.round(h1.top - hr.bottom) } : null
  }, sel)
  check('a list, a divider, then a heading: about a line of room above and below the divider, never two', !!room && room.aboveRule <= room.line * 1.4 && room.belowRule <= room.line * 1.6, JSON.stringify(room))

  // Reader.
  await fresh('From Meditations, book 2.')
  await slash('quote'); await type('You have power over your mind, not outside events.')
  await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await slash('callout'); await type('Read this before the exam.')
  made = await outline()
  log('reader', 'quote, callout', made)
  check('reader: quote and callout hold their words', made.some((one) => one.startsWith('blockquote:You have power')) && made.some((one) => /callout.*Read this/i.test(one)), JSON.stringify(made))
  // The grip beside the second line of a quote and of a callout, pointed at in turn: left of the words, never
  // on them, in the page's one grip column (22 Dec: it stood on a quote's first words).
  await fresh('Lines in boxes.')
  await slash('quote'); await type('A quote, line one.'); await h.keyboard.press('Enter'); await type('A quote, line two.')
  await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await slash('callout'); await type('A callout, line one.'); await h.keyboard.press('Enter'); await type('A callout, line two.'); await wait(300)
  const boxed = []
  for (const words of ['Lines in boxes', 'A quote, line two', 'A callout, line two']) {
    const at = await h.evaluate(([sel, words]) => { const p = [...document.querySelector(sel).querySelectorAll('p')].find((one) => one.textContent.startsWith(words)); const r = p?.getBoundingClientRect(); return r && { x: r.left + 30, y: r.top + r.height / 2, left: r.left } }, [sel, words])
    if (!at) { boxed.push([words, null, null]); continue }
    await h.mouse.move(at.x, at.y, { steps: 4 }); await wait(450)
    boxed.push([words, await gripX(), Math.round(at.left)])
  }
  await shot('grip-in-a-callout')
  check('the grip beside a later line of a quote and of a callout stands in the page’s own grip column, clear of the words', boxed.every(([, x, left]) => x != null && x + 40 <= left && Math.abs(x - boxed[0][1]) <= 1), JSON.stringify(boxed))
  await h.mouse.move(2, 2)
  await fresh('A picture of the Forum:')
  const picked = await slash('image')
  await wait(300)
  await shot('image-panel')
  await type('Actually, words instead.')
  await wait(300)
  made = await outline()
  log('reader', `"${picked}" then typing`, made)
  check('reader: typing straight after "Image" writes in the note, and the empty picture goes', made.some((one) => one === 'paragraph:Actually, words instead.') && !made.some((one) => /imagePlaceholder/.test(one)), JSON.stringify(made))
  await shot('reader')

  // Writer.
  await fresh('Draft, chapter one.')
  await slash('two columns'); await type('Left: the city.'); await wait(100)
  made = await outline()
  log('writer', 'two columns', made)
  check('writer: two columns, typing lands in the first', made.some((one) => one.startsWith('columns:Left: the city.')), JSON.stringify(made))
  // At rest, with the pointer away and the second column still empty, the row shows it is columns: a hairline down the
  // middle of the gap, the row's full height, seen in the light look and the dark (the owner, 16 Dec: "can you even
  // tell that i used /column on this line. i hate that there is no visual cue for it").
  await h.mouse.move(2, 2); await wait(200)
  const wasTheme = await h.evaluate(() => localStorage.getItem('theme'))
  for (const name of ['light', 'dark']) {
    await c.look(name)
    const cue = await h.evaluate((sel) => {
      const row = document.querySelector(`${sel} .mf-columns-row`)
      const [first, second] = row?.children ?? []
      if (!second) return { error: 'no second column' }
      const rule = getComputedStyle(second, '::before')
      const at = second.getBoundingClientRect().left + parseFloat(rule.left) + parseFloat(rule.width) / 2
      const alpha = (rule.backgroundColor.match(/[\d.]+/g) ?? []).map(Number)[3] ?? (rule.backgroundColor === 'transparent' ? 0 : 1)
      return { content: rule.content, width: rule.width, height: Math.round(parseFloat(rule.height)), row: Math.round(row.getBoundingClientRect().height), alpha, at: Math.round(at), gapMiddle: Math.round((first.getBoundingClientRect().right + second.getBoundingClientRect().left) / 2), empty: !second.textContent }
    }, sel)
    check(`writer: two columns show a rule down their gap at rest, the empty one too (${name})`, cue.content !== 'none' && cue.width === '1px' && cue.alpha > 0.05 && cue.height === cue.row && Math.abs(cue.at - cue.gapMiddle) <= 1 && cue.empty, JSON.stringify(cue))
  }
  // With the pointer in the row its grips stand in the gap: the rule makes way, never crossing a grip (the owner, 16 Dec: "collision").
  await h.locator(`${sel} .mf-columns-row > .mf-column`).nth(1).hover(); await wait(400)
  const away = await h.evaluate((sel) => getComputedStyle(document.querySelector(`${sel} .mf-columns-row`).children[1], '::before').opacity, sel)
  check('writer: the pointer in the row, the gap\'s rule fades so the grips stand clear', away === '0', `opacity ${away}`)
  await h.mouse.move(2, 2); await wait(300)
  await h.evaluate((theme) => { theme === null ? localStorage.removeItem('theme') : localStorage.setItem('theme', theme); window.dispatchEvent(new StorageEvent('storage', { key: 'theme' })) }, wasTheme); await wait(400)
  await h.evaluate((sel) => document.querySelector(sel).editor.commands.focus('end'), sel)
  await slash('toggle'); await type('Notes to self'); await h.keyboard.press('Enter'); await type('Cut the second scene.')
  made = await outline()
  log('writer', 'toggle', made)
  check('writer: a toggle with a hidden line', made.some((one) => one.startsWith('details:Notes to self')), JSON.stringify(made))
  await shot('writer')

  // The owner, 16 Dec ("wtf", then "you dont notice that things are misaligned there"): a card carried by its grip
  // toward its neighbour's side moved the row under the pointer. The neighbour leaned 8px into the gap, so the gaps went
  // uneven, and the carried card's place was a band drawn apart over it, inset, without the card's edge. Mid-carry, what
  // is seen at each column's place (the column, or the band over it) keeps its at-rest top, height, sides and gaps; the
  // card says the row stays three. Cards and plain columns both.
  for (const kind of ['cards', 'plain']) {
    await fresh(`Reading list, ${kind}.`)
    const q = `${sel} .mf-columns .mf-columns-row > .mf-column`
    // A row of three, made as a person makes one now: "/" has one “Columns”, of two (cut list #28), and the row's own
    // grip, which stands by the row in the gap between its columns, adds the third and shows them as cards. Before, this
    // step asked "/" for “Cards in a row” and “Three columns”, which are gone: it got two columns and stopped the walk.
    await slash('columns'); await type('To read'); await wait(300)
    const rowMenu = async (title) => {
      const two = await h.evaluate((q) => [...document.querySelectorAll(q)].slice(0, 2).map((one) => { const r = one.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }), q)
      // The row's menu from a right-click in the gap between its columns, as a person reaches it: its grip stands at the
      // row's left edge, where the first column's lines have theirs, and a pointer sliding there from the gap crosses
      // those lines and takes the grip to the line it passes (the walk stopped on "Paragraph", 18 Dec).
      const gap = { x: (two[0].right + two[1].left) / 2, y: (two[0].top + two[0].bottom) / 2 }
      await h.mouse.move(2, 2); await h.mouse.move(gap.x, gap.y, { steps: 4 }); await wait(150)
      await h.mouse.click(gap.x, gap.y, { button: 'right' })
      await h.locator('.tiptap-block-menu[data-state="open"]').first().waitFor({ timeout: 4000 }); await wait(200)
      await h.locator('.tiptap-block-menu[data-state="open"] button', { has: h.locator('.tiptap-slash-menu-title', { hasText: new RegExp(`^${title}$`) }) }).first().click(); await wait(400)
    }
    await rowMenu('Add a column')
    if (kind === 'cards') await rowMenu('Show as cards')
    await h.keyboard.press('Escape'); await h.mouse.move(2, 2); await wait(400)
    const made3 = await h.evaluate((q) => ({ columns: document.querySelectorAll(q).length, look: document.querySelector(q)?.closest('.mf-columns')?.getAttribute('data-look') ?? null }), q)
    check(`writer: “Columns”, then “Add a column”${kind === 'cards' ? ' and “Show as cards”' : ''} on the row's grip, makes a row of three ${kind === 'cards' ? 'cards' : 'columns'}`, made3.columns === 3 && (made3.look === 'cards') === (kind === 'cards'), JSON.stringify(made3))
    const seen = () => h.evaluate((q) => {
      const band = document.querySelector('[data-own-room]')
      const boxes = [...document.querySelectorAll(q)].map((one) => (getComputedStyle(one).visibility === 'visible' || !band ? one : band).getBoundingClientRect())
      return { boxes: boxes.map((b) => ({ top: Math.round(b.top), height: Math.round(b.height), left: Math.round(b.left), right: Math.round(b.right) })), gaps: boxes.slice(1).map((b, i) => Math.round(b.left - boxes[i].right)) }
    }, q)
    const rest = await seen()
    const cols = h.locator(q)
    const [first, second] = [await cols.nth(0).boundingBox(), await cols.nth(1).boundingBox()]
    await h.mouse.move(first.x + first.width / 2, first.y + first.height / 2, { steps: 4 })
    await h.waitForFunction(() => { const g = document.querySelector('.mf-column-grip'); return !!g && !g.hidden && g.getBoundingClientRect().width > 0 }, null, { timeout: 5000 })
    const grip = await h.locator('.mf-column-grip').boundingBox()
    await h.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2); await h.mouse.down()
    // Slowly along the row to the right quarter of the second column, the hand wavering 15px up and down as a hand does
    // (the owner, 16 Dec: "it was suggesting spots above and then below then repeat, while doint that it would shift the
    // actual row i am trying to stay within"): never a line above or below the row, and nothing in the row moves.
    const middle = first.y + first.height / 2
    const [fromX, toX] = [grip.x + grip.width / 2, second.x + second.width * 0.9]
    const flips = []
    let worst = null
    const same = (now) => now.boxes.length === 3 && now.boxes.every((b, i) => ['top', 'height', 'left', 'right'].every((k) => Math.abs(b[k] - rest.boxes[i][k]) <= 1)) && now.gaps.every((g, i) => Math.abs(g - rest.gaps[i]) <= 1)
    for (let i = 1; i <= 16; i++) {
      await h.mouse.move(fromX + ((toX - fromX) * i) / 16, middle + (i % 2 ? 15 : -15), { steps: 3 }); await wait(90)
      const line = await h.evaluate(() => [...document.querySelectorAll('[data-drop-line]')].map((one) => one.getAttribute('data-drop-line')).find((how) => !how.startsWith('beside:')) ?? null)
      if (line) flips.push(`${i}:${line}`)
      const now = await seen()
      if (!same(now)) worst ??= { step: i, now }
    }
    await wait(500)
    const mid = await seen()
    const said = await h.evaluate(() => document.querySelector('[data-carried-card]')?.textContent ?? '')
    const upright = await h.evaluate(() => !!document.querySelector('[data-drop-line^="beside:right"]'))
    if (shots) await shot(`carry-${kind}`)
    check(`writer: a ${kind} row's column carried along its row with a wavering hand never offers a place above or below the row`, flips.length === 0, JSON.stringify(flips))
    check(`writer: a ${kind} row's column carried beside its neighbour, the row holds still: every column's top, height, sides and the gaps as at rest, all the way`, !worst && same(mid), JSON.stringify({ rest, worst, mid }))
    check(`writer: carried within its own ${kind} row, the line stands in the gap and the card says the row stays three`, upright && /Move here, 3 side by side/.test(said), JSON.stringify({ upright, said }))
    // On along the row to the last column's right edge, near the window's: the card, its words in, rides inside the
    // window all the way, turning to the pointer's left where it would not fit. It ran off the right edge (16 Dec frames:
    // "Move here, 3 side by side" cut), placed as if it were narrower than it is.
    const third = await cols.nth(2).boundingBox()
    const out = []
    for (let x = second.x + second.width / 2; x <= third.x + third.width; x += 24) {
      await h.mouse.move(x, middle, { steps: 2 }); await wait(60)
      const card = await h.evaluate(() => { const one = document.querySelector('[data-carried-card]')?.getBoundingClientRect(); return one && { left: Math.round(one.left), right: Math.round(one.right), width: innerWidth } })
      if (card && (card.left < 0 || card.right > card.width)) out.push({ x: Math.round(x), ...card })
    }
    check(`writer: a ${kind} row's column carried to the row's right end keeps its card, words and all, inside the window`, out.length === 0, JSON.stringify(out.slice(0, 4)))
    // Well below the row and held still: only after the rest (carry.tsx DWELL, 550 ms) is a place between the lines offered.
    await h.mouse.move(toX, second.y + second.height + 90, { steps: 6 }); await wait(150)
    const early = await h.evaluate(() => !!document.querySelector('[data-drop-line^="block:"]'))
    // What the card said under it, each showing: none left half faded. "Move here, 3 side by side" stood faint under the
    // card with the note's offer drawn through it once the row was left (the lead's frames, 17 Dec).
    const tags = () => h.evaluate(() => [...document.querySelectorAll('[data-carried-card] [data-drag-label]')].map((one) => ({ words: one.textContent.trim(), shown: Math.round(Number(getComputedStyle(one).opacity) * 100) / 100 })).filter((one) => one.shown > 0.02))
    const leftRow = await tags()
    await wait(600)
    const late = await h.evaluate(() => !!document.querySelector('[data-drop-line^="block:"]'))
    const rested = await tags()
    check(`writer: a ${kind} row's column carried off its row: the row's words are gone from under the card, and once it rests one saying stands there, whole`, !leftRow.some((one) => /side by side/.test(one.words)) && rested.length <= 1 && rested.every((one) => one.shown >= 0.99), JSON.stringify({ leftRow, rested }))
    const below = await seen()
    check(`writer: a ${kind} row's column held still well below its row is offered a place there only after a rest, and nothing moves for it`, !early && late && same(below), JSON.stringify({ early, late, below }))
    await h.keyboard.press('Escape'); await h.mouse.up(); await wait(400)
  }

  // The owner, 17 Dec ("the indication comes up but somes times as soon as i let go, nothing happens"): a row of two, a
  // column carried by its grip to its neighbour's far side, the card saying "Move here, 2 side by side", and let go
  // there. The two change places, as the card said, every time: three carries back and forth with the real mouse.
  await fresh('A pair to swap.')
  await slash('columns'); await type('Left words')
  await h.locator(`${sel} .mf-columns .mf-column`).nth(1).click(); await wait(200); await type('Right words'); await h.mouse.move(2, 2); await wait(400)
  const order = () => h.evaluate((sel) => [...document.querySelectorAll(`${sel} .mf-columns .mf-column`)].map((one) => one.textContent.trim()), sel)
  const swaps = []
  for (let round = 0; round < 3; round++) {
    const was = await order()
    const pair = h.locator(`${sel} .mf-columns .mf-column`)
    const [one, two] = [await pair.nth(0).boundingBox(), await pair.nth(1).boundingBox()]
    await h.mouse.move(one.x + one.width / 2, one.y + one.height / 2, { steps: 4 }); await wait(250)
    const grip = await h.locator('.mf-column-grip:not([hidden])').boundingBox().catch(() => null)
    if (!grip) { swaps.push({ round, grip: null }); break }
    await h.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2, { steps: 3 }); await h.mouse.down()
    await h.mouse.move(two.x + two.width * 0.85, two.y + two.height / 2, { steps: 12 }); await wait(200)
    const said = await h.evaluate(() => document.querySelector('[data-carried-card]')?.textContent ?? '')
    const upright = await h.evaluate(() => !!document.querySelector('[data-drop-line^="beside:right"]'))
    // One place, one mark: the upright line where it would land, and its own place at home bare, no tint left on it
    // and no band (the lead's frames, 17 Dec: the tinted place at home beside the line read as two places).
    const marks = await h.evaluate(() => {
      const home = document.querySelector('.mf-column[data-carried]')
      const tint = home ? (getComputedStyle(home).backgroundColor.match(/[\d.]+/g) ?? []).map(Number) : []
      return { lines: [...document.querySelectorAll('[data-drop-line]')].filter((one) => Number(getComputedStyle(one).opacity) > 0.5).length, band: !!document.querySelector('body > [data-drop-room], body > [data-own-room]'), tint: tint.length === 4 ? tint[3] : tint.length ? 1 : 0 }
    })
    // The second time as a trackpad lets go: a move with no button held reaches the page before the release does.
    if (round === 1) await h.evaluate(({ x, y }) => (document.elementFromPoint(x, y) ?? document.body).dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, buttons: 0, bubbles: true, composed: true, pointerType: 'mouse' })), { x: two.x + two.width * 0.85, y: two.y + two.height / 2 })
    await h.mouse.up(); await wait(500)
    swaps.push({ round, said, upright, marks, was, now: await order() })
  }
  // Typing far up the page, then a pair further down carried and let go: the page stays where it was. It scrolled up to
  // the caret after the drop (the owner, 17 Dec: "why was i scrolled up after dropping").
  {
    const pairAt = await h.evaluate((sel) => { const content = document.querySelector(sel).closest('.haligtree-editor-content'); return content ? Math.round(content.scrollTop) : null }, sel)
    await h.evaluate((sel) => { const editor = document.querySelector(sel).editor; editor.chain().insertContentAt(0, Array.from({ length: 40 }, (_, i) => ({ type: 'paragraph', content: [{ type: 'text', text: `Far up the page, line ${i + 1}.` }] }))).setTextSelection(3).run() }, sel)
    await h.evaluate((sel) => document.querySelector(`${sel} .mf-columns`)?.scrollIntoView({ block: 'center' }), sel); await wait(400)
    const pair = h.locator(`${sel} .mf-columns .mf-column`)
    const [one, two] = [await pair.nth(0).boundingBox(), await pair.nth(1).boundingBox()]
    const before = await h.evaluate((sel) => Math.round(document.querySelector(sel).closest('.haligtree-editor-content').scrollTop), sel)
    await h.mouse.move(one.x + one.width / 2, one.y + one.height / 2, { steps: 4 }); await wait(250)
    const grip = await h.locator('.mf-column-grip:not([hidden])').boundingBox().catch(() => null)
    if (grip) {
      await h.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2, { steps: 3 }); await h.mouse.down()
      await h.mouse.move(two.x + two.width * 0.85, two.y + two.height / 2, { steps: 12 }); await wait(200); await h.mouse.up(); await wait(600)
    }
    const after = await h.evaluate((sel) => Math.round(document.querySelector(sel).closest('.haligtree-editor-content').scrollTop), sel)
    check('the caret far up the page, a column carried beside its neighbour and let go: the page stays where it was', !!grip && pairAt !== null && before > 200 && Math.abs(after - before) <= 2, JSON.stringify({ grip: !!grip, before, after }))
  }
  // A line's menu, “Duplicate” clicked with the mouse: one copy. A row drawn by its own button ran on the press and
  // again when its blink ended, so one choice was done twice (17 Dec: “Save a copy” could ask where twice).
  {
    await fresh('Copy me once.'); await wait(300)
    const line = h.locator(`${sel} p`, { hasText: 'Copy me once.' }).first()
    await line.click({ button: 'right' })
    const row = h.locator('[role="menu"] button', { hasText: /^Duplicate$/ }).first()
    const shown = await row.waitFor({ timeout: 4000 }).then(() => true, () => false)
    if (shown) await row.click()
    await wait(800)
    const copies = await h.locator(`${sel} p`, { hasText: 'Copy me once.' }).count()
    check('a line\'s “Duplicate”, clicked once with the mouse, makes one copy, never two', shown && copies === 2, JSON.stringify({ shown, copies }))
  }
  check('a row of two: a column carried by its grip to its neighbour’s far side says “Move here, 2 side by side”, and let go there the two change places, three times running', swaps.length === 3 && swaps.every((one) => one.upright && /Move here, (2|two) side by side/.test(one.said) && one.now?.join('|') === [...one.was].reverse().join('|')), JSON.stringify(swaps))
  check('…and while it is aimed at its neighbour’s far side, one mark only: the one upright line, its own place at home bare (no tint, no band)', swaps.length === 3 && swaps.every((one) => one.marks?.lines === 1 && !one.marks.band && one.marks.tint < 0.01), JSON.stringify(swaps.map((one) => one.marks)))

  // Researcher.
  await fresh('Sources.')
  await slash('embed a note'); await type('Why Rome'); await wait(700)
  // The menu's question and how to answer it, each whole on its own line (22 Dec: both broke in two, side by side).
  const asking = await h.evaluate(() => [...document.querySelectorAll('[data-ask-what], [data-ask-how]')].map((one) => {
    const words = document.createRange(); words.selectNodeContents(one)
    const tall = words.getBoundingClientRect().height, line = parseFloat(getComputedStyle(one).lineHeight) || 20
    const room = one.closest('.tiptap-slash-menu').getBoundingClientRect(), box = one.getBoundingClientRect()
    return { said: one.textContent, lines: Math.round(tall / line), inside: box.left >= room.left && box.right <= room.right }
  }))
  check('researcher: the menu that shows a note here asks its question on one line, and says how to answer on one', asking.length === 2 && asking.every((one) => one.lines === 1 && one.inside), JSON.stringify(asking))
  await h.keyboard.press('Enter'); await wait(800)
  made = await outline()
  log('researcher', 'embed a note', made)
  // The page of that name, not a second, empty note made under it: pages were left out of the list (12 Dec), so ↵ made
  // "Why Rome", and "Move to…" further down sent its line there instead of to "Why Rome fell".
  const shown = await h.evaluate((sel) => document.querySelector(sel).editor.getJSON().content.find((one) => one.type === 'noteEmbed')?.attrs ?? null, sel)
  check('researcher: a page embedded by its name is that page, not a new note of the same name', made.some((one) => /embed/i.test(one)) && String(shown?.id).endsWith(target), JSON.stringify({ made, shown, target }))
  // Its box ends under its own last line: it kept the page's room for the thought bar too, 98px of nothing (22 Dec frames).
  const shownFoot = await h.evaluate((sel) => {
    const box = document.querySelector(`${sel} .note-embed-body`), last = box?.querySelector('.tiptap > :last-child')
    return last ? Math.round(box.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null
  }, sel)
  check('researcher: a note shown inside another ends right under its last line', shownFoot !== null && shownFoot <= 40, JSON.stringify({ shownFoot }))
  await h.evaluate((sel) => document.querySelector(sel).editor.commands.focus('end'), sel)
  await slash('table'); await type('Source'); await h.keyboard.press('Tab'); await type('Year'); await h.keyboard.press('Tab'); await type('Trust')
  await slash2Safe()
  made = await outline()
  log('researcher', 'table', made)
  check('researcher: a table filled with Tab', made.some((one) => one.startsWith('table:SourceYearTrust')), JSON.stringify(made))
  await shot('researcher')

  // Planner.
  await fresh('This week.')
  await slash('checklist'); await type('Essay draft tomorrow'); await h.keyboard.press('Enter'); await type('Return library books friday')
  await wait(300)
  made = await outline()
  log('planner', 'checklist with dates', made)
  check('planner: a checklist of two', made.some((one) => one.startsWith('taskList:Essay draft')), JSON.stringify(made))
  await shot('planner')

  // Everyday user: a block's own menu from its grip, on a line and on a table. Its rows sit in labelled islands as the
  // Tasks menu's do, the delete apart at the foot in red, and each row does what its name says (the owner, 12 Dec:
  // "editor menu looking different to rest of app, especially that delete option", "honestly im doubting the rest too").
  // "Copy" is only seen, never pressed: a probe never touches the clipboard.
  const cells = (words, kind = 'tableCell') => ({ type: 'tableRow', content: words.map((one) => ({ type: kind, content: [p(one)] })) })
  await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, [p('Alpha line.'), p('Beta line.'), { type: 'bulletList', content: [{ type: 'listItem', content: [p('Gamma point.')] }] }, { type: 'table', content: [cells(['Source', 'Year']), cells(['Gibbon', '1776'])] }, p('')]])
  await wait(400)
  const openGrip = async (words) => {
    const at = await h.evaluate(([sel, words]) => { const one = [...document.querySelector(sel).children].find((el) => el.textContent.includes(words)); const r = one.getBoundingClientRect(); return { x: r.left + 24, y: r.top + Math.min(r.height / 2, 12) } }, [sel, words])
    await h.mouse.move(at.x, at.y)
    // Where it settles beside its block, never mid-glide (qa/grip-lib.mjs says why).
    const g = await reachGrip(h, { top: at.y - 30, bottom: at.y + 30 }, { timeout: 5000 })
    await h.mouse.click(g.x, g.y)
    await h.locator('.tiptap-block-menu[data-state="open"]').first().waitFor({ timeout: 4000 }); await wait(200)
    return h.evaluate(() => {
      const menu = document.querySelector('.tiptap-block-menu[data-state="open"]')
      const rows = [...menu.querySelectorAll('[role^="menuitem"]')]
      return {
        islands: [...menu.querySelectorAll('[data-menu-group]')].map((one) => one.dataset.menuGroup),
        rows: rows.map((one) => one.querySelector('.tiptap-slash-menu-title')?.textContent ?? ''),
        foot: [...menu.querySelectorAll('[data-menu-foot] [data-variant="destructive"] .tiptap-slash-menu-title')].map((one) => one.textContent),
        lastIsFoot: !!rows.at(-1)?.closest('[data-menu-foot]'),
        // In the red every menu's delete wears: its own colour, not the rows' ink.
        red: !!rows.at(-1) && rows.at(-1).dataset.variant === 'destructive' && getComputedStyle(rows.at(-1)).color !== getComputedStyle(rows[0]).color,
      }
    })
  }
  const choose = (title) => h.locator('.tiptap-block-menu[data-state="open"] button', { has: h.locator('.tiptap-slash-menu-title', { hasText: new RegExp(`^${title}$`) }) }).first().click()
  const onLine = await openGrip('Alpha line.')
  if (shots) await shot('grip-menu-line')
  check('everyday: a line\'s grip menu groups its rows in "Change" and "Copy and move" islands, Copy, Duplicate and Move to… among them, and Delete alone at the foot, last, in red',
    onLine.islands.includes('Change') && onLine.islands.includes('Copy and move') && ['Copy', 'Duplicate', 'Move to…', 'Turn into'].every((one) => onLine.rows.includes(one)) && onLine.rows.some((one) => /^Colou?r$/.test(one)) && onLine.foot.join() === 'Delete' && onLine.lastIsFoot && onLine.red, JSON.stringify(onLine))
  await h.keyboard.press('Escape'); await wait(200)
  // A bullet's menu copies as a line's does: "Copy link to block" and "Copy as synced" there too (13 Dec frames: missing on a list item).
  const onItem = await openGrip('Gamma point.')
  const copies = ['Copy link to block', 'Copy as synced']
  check('everyday: a list item\'s grip menu has the same Copy rows as a line\'s', copies.every((one) => onLine.rows.includes(one) && onItem.rows.includes(one)), JSON.stringify({ line: onLine.rows, item: onItem.rows }))
  await h.keyboard.press('Escape'); await wait(200)
  await openGrip('Alpha line.')
  await choose('Duplicate'); await wait(300)
  made = await outline()
  check('everyday: "Duplicate" puts a second copy of the line right under it', made.filter((one) => one === 'paragraph:Alpha line.').length === 2 && made.indexOf('paragraph:Alpha line.') + 1 === made.lastIndexOf('paragraph:Alpha line.'), JSON.stringify(made))
  await openGrip('Beta line.')
  await h.locator('.tiptap-block-menu[data-state="open"] [data-turn-into-sub]').hover(); await wait(250)
  // The submenu lies over its menu's rows and the note's words: its fill is whole, nothing read through it (the
  // table's "Year 1776" showed through "Turn into" ›, 13 Dec gate).
  const subFill = await h.evaluate(() => {
    const sub = document.querySelector('.tiptap-block-menu-sub[data-state="open"]')
    if (!sub) return null
    const fill = getComputedStyle(sub).backgroundColor
    const alpha = Number(/\/\s*([\d.]+)\)$/.exec(fill)?.[1] ?? /^rgba\(.*,\s*([\d.]+)\)$/.exec(fill)?.[1] ?? 1)
    return { fill, alpha, blur: getComputedStyle(sub).backdropFilter }
  })
  check('everyday: "Turn into" ›, its submenu filled whole, the note never read through it', !!subFill && subFill.alpha >= 0.999, JSON.stringify(subFill))
  await h.locator('.tiptap-block-menu-sub .tiptap-slash-menu-title', { hasText: /^Heading 1$/ }).first().click(); await wait(300)
  made = await outline()
  check('everyday: "Turn into" › "Heading 1" makes the line a heading, its words kept', made.includes('heading1:Beta line.'), JSON.stringify(made))
  await openGrip('Beta line.')
  await h.locator('.tiptap-block-menu[data-state="open"] [role="menuitem"]', { has: h.locator('.tiptap-slash-menu-title', { hasText: /^Colou?r$/ }) }).first().hover(); await wait(250)
  await h.locator('.tiptap-block-colors [data-background="yellow"]').first().click(); await wait(300)
  const tinted = await h.evaluate((sel) => JSON.stringify(document.querySelector(sel).editor.getJSON().content.find((one) => one.type === 'heading')?.attrs ?? {}), sel)
  check('everyday: "Colour" › a yellow background tints that block', /yellow/.test(tinted), tinted)
  await h.keyboard.press('Escape'); await wait(200)
  const onTable = await openGrip('Gibbon')
  if (shots) await shot('grip-menu-table')
  check('everyday: a table\'s grip menu has its header and width rows in the "Change" island and Delete alone at the foot', onTable.islands.includes('Change') && ['Header row', 'Header column', 'Fit to width'].every((one) => onTable.rows.includes(one)) && onTable.foot.join() === 'Delete' && onTable.lastIsFoot, JSON.stringify(onTable))
  await choose('Header column'); await wait(300)
  const headed = await h.evaluate((sel) => document.querySelector(sel).editor.getJSON().content.find((one) => one.type === 'table')?.content.every((row) => row.content[0].type === 'tableHeader'), sel)
  check('everyday: "Header column" makes the first cell of every row a header', headed === true, String(headed))
  await openGrip('Gibbon')
  await choose('Delete'); await wait(400)
  const gone = !(await outline()).some((one) => one.startsWith('table:'))
  await h.locator('[data-sonner-toast] button, [data-toast] button', { hasText: /^Undo/ }).first().click().catch(() => {}); await wait(500)
  made = await outline()
  check('everyday: "Delete" takes the table out of the note, and its notice\'s Undo puts it back where it was', gone && made.some((one) => one.startsWith('table:SourceYearGibbon1776')) && made.indexOf(made.find((one) => one.startsWith('table:'))) === 4, JSON.stringify({ gone, made }))
  // The table put back by Undo comes back with its cells picked, and their count shows ("4 words · 20 characters
  // selected"): above the "A thought for later…" bar, never over its foot (13 Dec frames).
  await wait(300)
  const pill = await h.evaluate(() => {
    const count = document.querySelector('[data-picked-count]')?.getBoundingClientRect()
    const dock = document.querySelector('[data-thought-dock]')?.getBoundingClientRect()
    return count && dock && dock.height ? { count: Math.round(count.bottom), dock: Math.round(dock.top) } : { count: !!count, dock: !!dock?.height }
  })
  check('everyday: the count of picked words sits above the thought bar, not over it', typeof pill.count === 'number' && pill.count <= pill.dock, JSON.stringify(pill))
  await openGrip('Alpha line.')
  await choose('Move to…'); await wait(400)
  // Typed once its search field has the keys, as a person types once they see the caret there: typed sooner, the
  // words went nowhere and ↵ sent the line to the list's first note (15 Dec, The Picture of Dorian Gray).
  const typing = await h.waitForFunction(() => document.activeElement?.closest('[role=dialog]') && document.activeElement.matches('input'), null, { timeout: 4000 }).then(() => true, () => false)
  // It offers only what can take the line (22 Dec: its first row was the note the line was in, which it then refused,
  // and tasks and events stood in the list to be refused too).
  await h.waitForFunction(() => document.querySelector('[role=dialog] [data-row-kind]'), null, { timeout: 4000 }).catch(() => {})
  const offers = await h.evaluate(() => {
    const box = document.querySelector('[role=dialog]')
    return { first: box?.querySelector('[data-row-kind]')?.closest('button')?.textContent ?? '', kinds: [...new Set([...(box?.querySelectorAll('[data-row-kind]') ?? [])].map((one) => one.textContent))],
      // From the foot of the chips to the list's first row or heading: a hint that promised tasks held 90px empty there.
      gap: Math.round((box?.querySelector('[data-island], [data-row]')?.getBoundingClientRect().top ?? 1e4) - (box?.querySelector('[data-cmdk-rows]')?.getBoundingClientRect().top ?? 0)),
      chips: [...(box?.querySelectorAll('[data-chip]') ?? [])].map((one) => one.getAttribute('aria-label')).filter((one) => ['Captures', 'Gems', 'Tasks', 'Events'].includes(one)) }
  })
  check('everyday: "Move to…" offers only what can take the line: not the note it is in, no task and no event', offers.first && !offers.first.startsWith('Alpha line.') && !offers.kinds.some((one) => ['Task', 'Event'].includes(one)) && offers.chips.join() === 'Captures,Gems', JSON.stringify(offers))
  check('everyday: "Move to…" starts its list right under its chips, no empty room over it', offers.gap <= 30, JSON.stringify({ gap: offers.gap }))
  await h.keyboard.type('Why Rome', { delay: 20 }); await wait(800)
  const first = await h.evaluate(() => document.querySelector('[role=dialog] [aria-selected="true"], [role=dialog] [data-active], [role=dialog] [data-selected="true"]')?.textContent?.slice(0, 60) ?? '')
  // A page of Writing is found under "Notes", as every note is since pages became notes (0f2c9ee62, GLOSSARY "Writing"),
  // never under "Gems" beside questions (13 Dec frames).
  const under = await h.evaluate(() => {
    let head = null
    const heads = [...document.querySelectorAll('[role=dialog] [data-island-head]')].map((one) => one.getAttribute('data-island-head'))
    for (const one of document.querySelectorAll('[role=dialog] [data-island-head], [role=dialog] [data-row-kind]')) {
      if (one.hasAttribute('data-island-head')) head = one.getAttribute('data-island-head')
      else if (one.closest('button')?.textContent?.includes('Why Rome fell')) return head
    }
    return `not found; islands: ${heads.join(', ')}`
  })
  check('everyday: a page of Writing is found under "Notes", not "Gems"', under === 'Notes', String(under))
  if (shots) await shot('move-to-list')
  await h.keyboard.press('Enter'); await wait(1200)
  made = await outline()
  // The note picked, as it is kept: a page is a note (captures), where v('item') reads only gems and so read nothing.
  const there = JSON.stringify((await h.evaluate((id) => window.api.captures.get(id), target))?.body ?? '')
  check('everyday: "Move to…" takes the line out of this note and puts it at the end of the note picked', made.filter((one) => one === 'paragraph:Alpha line.').length === 1 && there.includes('Alpha line.'), JSON.stringify({ typing, first, made, there: there.slice(-200) }))

  // A first-timer clicks just past the note's words (on the page, not in them), then presses ⌫ to mend a letter: the
  // words have no caret, and the Writing list's cursor row was this very note, so ⌫ put the whole note in the Bin.
  const beside = await h.evaluate((sel) => {
    const ed = document.querySelector(sel); const r = ed.getBoundingClientRect(); const line = ed.firstElementChild.getBoundingClientRect()
    const x = Math.min(innerWidth - 8, r.right + 24), y = line.top + line.height / 2
    const at = document.elementFromPoint(x, y)
    return { x, y, onPage: !!at && !ed.contains(at) && !at.closest('[data-row], [data-id], button, a') }
  }, sel)
  await h.mouse.click(beside.x, beside.y); await wait(250)
  await h.keyboard.press('Backspace'); await wait(900)
  // The note as it is kept: a note goes to the Bin as status 'discarded' (v('item') read only gems, so never saw it binned).
  const leftAlone = await h.evaluate((id) => window.api.captures.get(id), id)
  const stillOpen = await h.evaluate((sel) => !!document.querySelector(sel)?.checkVisibility(), sel)
  check('first-timer: ⌫ after a click just past the note\'s words leaves the note where it is, never in the Bin', beside.onPage && !!leftAlone && leftAlone.status !== 'discarded' && stillOpen, JSON.stringify({ beside, status: leftAlone?.status ?? null, stillOpen }))

  // Someone who writes fast turns on “Mark mistakes as I write” and meets blue dotted lines under their words. Pointed
  // at, a line says why it is there; a right-click on it has the fix as the menu's first line (the owner, 22 Dec: "what
  // are the underlines for?").
  await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, [p('Often I have to take a screen shot of it , and ask.')]])
  await h.locator('[data-open] button[aria-label="More"]').first().click(); await wait(400)
  await h.locator('[role="menuitem"]', { hasText: /^Writing tools/ }).first().hover(); await wait(600)
  await h.locator('[role="menuitem"]', { hasText: /^Mark mistakes as I write/ }).first().click()
  const slip = h.locator(`${sel} .mf-grammar`, { hasText: 'screen shot' }).first()
  const drawn = await slip.waitFor({ timeout: 15000 }).then(() => true, () => false)
  if (drawn) await slip.hover()
  await wait(900)
  const why = await h.evaluate(() => document.querySelector('[data-title-tips]')?.textContent ?? '')
  if (shots) await shot('slip-tip')
  if (drawn) await slip.click({ button: 'right' })
  await wait(500)
  const firstLine = await h.evaluate(() => document.querySelector('.tiptap-block-menu[data-state="open"] .tiptap-slash-menu-title')?.textContent ?? '')
  if (shots) await shot('slip-menu')
  if (drawn) await choose('Change to “screenshot”')
  await wait(400)
  const lineNow = () => h.evaluate((sel) => document.querySelector(sel).editor.state.doc.firstChild.textContent, sel)
  const putRight = await lineNow()
  // The space before the comma, a slip with no letters in it: its fix takes it out.
  const space = h.locator(`${sel} .mf-grammar`, { hasText: /^\s+$/ }).first()
  if (await space.waitFor({ timeout: 8000 }).then(() => true, () => false)) { await space.click({ button: 'right' }); await wait(500); await choose('Take out the space').catch(() => {}); await wait(400) }
  const whole = await lineNow()
  check('a word underlined as a slip says why when pointed at, and its right-click menu starts with the fix, which puts it right',
    /Word choice/.test(why) && /screenshot/.test(why) && firstLine === 'Change to “screenshot”' && /a screenshot of it , and/.test(putRight) && /a screenshot of it, and ask\./.test(whole), JSON.stringify({ drawn, why, firstLine, putRight, whole }))
  await h.evaluate(() => { localStorage.setItem('grammar-live', '0'); window.dispatchEvent(new CustomEvent('haligtree:grammar-live')) })

  // Worst case: 500 blocks.
  const big = Array.from({ length: 500 }, (_, i) => (i % 25 === 0 ? { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: `Part ${i / 25 + 1}` }] } : p(`Line ${i}: a sentence of ordinary length about the reading for this week, to fill the page.`)))
  let t = Date.now()
  await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, big]); await wait(100)
  const load500 = Date.now() - t
  await h.evaluate((sel) => document.querySelector(sel).editor.commands.focus('end'), sel)
  t = Date.now(); await type('typed at the end'); const type500 = Date.now() - t
  console.log(`WORST 500 blocks: set ${load500}ms, 16 keys ${type500}ms`)
  check('500 blocks: loads in under 2.5s and 16 keys type in under 2s', load500 < 2500 && type500 < 2000, `${load500} ${type500}`)

  // A list six deep.
  await fresh('Outline.')
  await slash('bulleted')
  for (let i = 1; i <= 6; i++) { await type(`Level ${i}`); await h.keyboard.press('Enter'); if (i < 6) await h.keyboard.press('Tab') }
  const depth = await h.evaluate((sel) => { let d = 0; let el = document.querySelector(`${sel} ul`); while (el) { d++; el = el.querySelector(':scope > li > ul') } return d }, sel)
  const deepest = await h.evaluate((sel) => { const all = [...document.querySelectorAll(`${sel} li`)]; const r = all.at(-1)?.getBoundingClientRect(); const page = document.querySelector(sel).getBoundingClientRect(); return { right: r?.right, page: page.right, left: r?.left } }, sel)
  check('a list six deep nests six times and stays inside the page', depth >= 6 && deepest.right <= deepest.page + 1, JSON.stringify({ depth, deepest }))
  await shot('deep-list')

  // Pasted junk.
  const paste = (html, text) => h.evaluate(([sel, html, text]) => {
    const data = new DataTransfer()
    if (html) data.setData('text/html', html)
    data.setData('text/plain', text)
    document.querySelector(sel).dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, [sel, html, text])
  const word = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><body><!--StartFragment--><p class=MsoNormal style='mso-margin-top-alt:auto'><b><span style='font-size:14.0pt;font-family:"Calibri Light";mso-fareast-font-family:Calibri'>Week 3 reading<o:p></o:p></span></b></p><p class=MsoListParagraphCxSpFirst style='text-indent:-.25in;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp; </span></span><![endif]>Gibbon, chapter 1<o:p></o:p></p><p class=MsoNormal><span style='color:#C00000'>Due Friday</span></p><!--EndFragment--></body></html>`
  const web = `<div class="article"><nav><a href="/">Home</a></nav><h1 style="font-size:48px;color:#333">The Roman Forum</h1><figure><img src="https://example.com/forum.jpg" width="1200"><figcaption>The Forum today</figcaption></figure><p style="font-family:Georgia;background:#fff">It was the centre of public life.<script>alert(1)</script></p><button onclick="x()">Subscribe</button><table><tr><td>ad</td></tr></table></div>`
  const sheet = `<table><tr><td>Source</td><td>Year</td><td>Pages</td></tr><tr><td>Gibbon</td><td>1776</td><td>71</td></tr><tr><td>Beard</td><td>2015</td><td>608</td></tr></table>`
  for (const [name, html, text] of [['word', word, 'Week 3 reading\nGibbon, chapter 1\nDue Friday'], ['web', web, 'The Roman Forum\nIt was the centre of public life.'], ['sheet', sheet, 'Source\tYear\tPages\nGibbon\t1776\t71\nBeard\t2015\t608']]) {
    await fresh(`Pasted from ${name}:`)
    t = Date.now()
    await paste(html, text); await wait(500)
    const took = Date.now() - t
    made = await outline()
    const junk = await h.evaluate((sel) => document.querySelector(sel).querySelectorAll('[style*="mso"], [style*="Calibri"], [style*="font-size:48"], script, nav').length, sel)
    log('paste', name, made)
    const words = made.join(' ')
    check(`pasted ${name}: words kept, no Word or web styling, no page menu or button words, no freeze`, words.length > 30 && junk === 0 && !/Subscribe|paragraph:Home|·/.test(words) && took < 2000, JSON.stringify({ made, junk, took }))
    await shot(`paste-${name}`)
    if (name === 'word') check('a Word list pastes as a list', made.some((one) => one.startsWith('bulletList:Gibbon, chapter 1')), JSON.stringify(made))
    if (name === 'web') {
      // The pasted figure's caption, added to and left with Tab: its words are kept and the keyboard is still in the
      // page, on the picture, never down among the links under the note (the same fault as a margin note's Tab).
      const caption = h.locator(`${sel} .mf-caption-text`).first()
      const there = await caption.count() === 1
      if (there) { await caption.click(); await wait(200); await h.keyboard.press('End'); await type(' now'); await h.keyboard.press('Tab'); await wait(400) }
      const after = await h.evaluate((sel) => {
        const ed = document.querySelector(sel), at = document.activeElement
        let kept = null
        ed.editor.state.doc.descendants((node) => void (node.type.name === 'image' && (kept = node.attrs.caption ?? null)))
        // Its words against its picture's left edge: the picture has no size of its own, and stands centred.
        const field = ed.querySelector('.mf-caption-text'), left = (one) => Math.round(one?.getBoundingClientRect().left ?? -1)
        return { inPage: at === ed, at: `${at?.tagName ?? ''}.${String(at?.className ?? '').slice(0, 40)}`, kept, on: ed.editor.state.selection.node?.type.name ?? null, words: left(field), picture: left(field?.closest('.mf-caption').previousElementSibling), column: left(ed.querySelector('p')) }
      }, sel)
      check('a caption left with Tab keeps its words and leaves the keyboard in the page, on its picture', there && after.inPage && after.kept === 'The Forum today now' && after.on === 'image', JSON.stringify({ there, ...after }))
      check('that caption starts at its picture\'s left edge, though the picture stands centred with no size of its own', after.picture > after.column + 20 && Math.abs(after.words - after.picture) <= 2, JSON.stringify(after))
    }
  }
  check('a spreadsheet range pastes as a table', (await outline()).some((one) => one.startsWith('table:SourceYearPages')), JSON.stringify(await outline()))

  // Columns with pictures, made as a person makes them: "Columns" from the slash menu, then a photo copied in
  // another app pasted into each column (a paste event carrying the picture, qa/pasteboard.mjs). The picture is 900 by
  // 600, wide enough to overflow a column. Set straight into the editor as HTML with a data: picture, it was dropped by
  // the picture block (it takes no data: pictures; a pasted one is saved as a file first), so no column had a picture
  // and the check read inside:null on every build (13 Dec).
  await fresh('Two pictures side by side.')
  await slash('columns'); await wait(200)
  const bytes = await h.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 900, height: 600 }); const g = c.getContext('2d')
    const fill = g.createLinearGradient(0, 0, 900, 600); fill.addColorStop(0, '#c96'); fill.addColorStop(1, '#369'); g.fillStyle = fill; g.fillRect(0, 0, 900, 600)
    const blob = await new Promise((done) => c.toBlob(done, 'image/png'))
    return [...new Uint8Array(await blob.arrayBuffer())]
  })
  const photo = { files: [{ name: 'Forum.png', type: 'image/png', bytes }] }
  await pasteAs(h, photo); await wait(1000)
  await h.locator(`${sel} .mf-column`).nth(1).click(); await wait(200)
  await pasteAs(h, photo); await wait(1000)
  await h.evaluate(() => Promise.all([...document.querySelectorAll('.mf-column img')].map((one) => one.decode().catch(() => null)))); await wait(200)
  const cols = await h.evaluate((sel) => [...document.querySelectorAll(`${sel} .mf-column`)].map((col) => { const img = col.querySelector('img')?.getBoundingClientRect(); const box = col.getBoundingClientRect(); return { img: img && Math.round(img.width), col: Math.round(box.width), inside: img ? img.right <= box.right + 1 : null } }), sel)
  check('columns with pictures: each picture fits its column', cols.length === 2 && cols.every((one) => one.img > 0 && one.inside), JSON.stringify(cols))
  await shot('columns-pictures')
  // The row's number stands at the pictures' top, as a picture's on its own line does: it stood under their feet, beside
  // the empty line each column has after its picture (22 Dec frames).
  const rowMark = await h.evaluate((sel) => {
    const row = document.querySelector(`${sel} > .mf-columns`)?.getBoundingClientRect(), img = document.querySelector(`${sel} .mf-column img`)?.getBoundingClientRect()
    const marks = [...document.querySelectorAll('[data-open] .mf-lines > .mf-line')].map((one) => one.getBoundingClientRect()).filter((one) => one.height && row && one.top >= row.top - 8 && one.top <= row.bottom)
    return { marks: marks.map((one) => Math.round(one.top)), picture: img && Math.round(img.top) }
  }, sel)
  check('columns with pictures: the row has one number, at the pictures\' top', rowMark.marks.length === 1 && Math.abs(rowMark.marks[0] - rowMark.picture) <= 8, JSON.stringify(rowMark))
  // A column's own handle stands over the column's top. An everyday user reaches for it from a line of the column, in a
  // straight line: it stays the whole way and is under the pointer at the end. It used to go as the pointer crossed
  // the few px between the column and it (the owner, 16 Dec: "weird that moving from that line to the handle. the
  // handle disappears").
  const reach = await h.evaluate((sel) => { const col = document.querySelector(`${sel} .mf-column`); const line = col?.firstElementChild?.getBoundingClientRect(); const box = col?.getBoundingClientRect(); return line && box ? { from: { x: Math.round(box.left + 30), y: Math.round(line.top + Math.min(20, line.height / 2)) }, top: Math.round(box.top) } : null }, sel)
  let gripKept = []
  let landed = false
  if (reach) {
    await h.mouse.move(reach.from.x, reach.from.y); await wait(250)
    const grip = await h.evaluate(() => { const one = document.querySelector('.mf-column-grip:not([hidden])'); const r = one?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
    if (grip) {
      for (let i = 1; i <= 12; i++) {
        await h.mouse.move(reach.from.x + ((grip.x - reach.from.x) * i) / 12, reach.from.y + ((grip.y - reach.from.y) * i) / 12); await wait(30)
        gripKept.push(await h.evaluate(() => !!document.querySelector('.mf-column-grip:not([hidden])')))
      }
      landed = await h.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.mf-column-grip'), [grip.x, grip.y])
      await shot('column-reached')
    }
  }
  check('a column’s handle, reached for in a straight line from a line of the column, stays the whole way and is under the pointer at the end', gripKept.length === 12 && gripKept.every(Boolean) && landed, JSON.stringify({ reach, gripKept, landed }))
  // And it still goes once the pointer is well clear of the column.
  await h.mouse.move(reach ? reach.from.x : 400, reach ? reach.top - 60 : 100); await wait(200)
  check('the column’s handle goes once the pointer is clear of the column and of the strip over it', await h.evaluate(() => !document.querySelector('.mf-column-grip:not([hidden])')))
  // Pressed, the handle picks its column: the tint stands clear of the words on every side, short of the next column,
  // and nothing moves (the owner, 16 Dec: "could do with a little padding").
  if (reach) {
    const edges = () => h.evaluate((sel) => [...document.querySelectorAll(`${sel} .mf-column > *`)].map((one) => { const r = one.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)}` }).join(' '), sel)
    await h.mouse.move(reach.from.x, reach.from.y); await wait(250)
    const before = await edges()
    const at = await h.locator('.mf-column-grip').boundingBox()
    if (at) { await h.mouse.move(at.x + at.width / 2, at.y + at.height / 2, { steps: 8 }); await h.mouse.down(); await h.mouse.up(); await wait(400) }
    const tint = await h.evaluate((sel) => {
      const col = document.querySelector(`${sel} .mf-column:is(.mf-block-picked, .ProseMirror-selectednode)`)
      if (!col) return null
      const room = Number(/0px 0px 0px ([\d.]+)px/.exec(getComputedStyle(col).boxShadow)?.[1] ?? 0)
      // One wash in the box and round it: a list row's own fill once lay over it, and the box stood darker than its room.
      const look = getComputedStyle(col)
      return { room, washes: (look.backgroundImage !== 'none') + (look.backgroundColor !== 'rgba(0, 0, 0, 0)'), gap: col.nextElementSibling ? col.nextElementSibling.getBoundingClientRect().left - col.getBoundingClientRect().right : null }
    }, sel)
    await shot('column-picked')
    check('a column picked by its handle wears one tint with room round the words, short of the next column, and nothing moves', !!tint && tint.room >= 8 && tint.washes === 1 && (tint.gap === null || tint.room < tint.gap / 2) && (await edges()) === before, JSON.stringify(tint))
    await h.keyboard.press('Escape'); await wait(200)
  }
  // The picture's bar, kept short (the owner, 16 Dec: "surely size and justification can be grouped into submenus and
  // surely the 'save copy' can be only seen in the context menu"): a picture clicked shows one "Size" and one "Align",
  // each opening its three under the bar, and no "Save a copy" (it is in the right-click menu).
  await h.locator(`${sel} .mf-column img`).first().click(); await wait(500)
  const barNow = () => h.evaluate(() => {
    const bar = [...document.querySelectorAll('.tiptap-toolbar')].find((one) => one.querySelector('[aria-label="Size"]') && one.checkVisibility())
    return bar ? { size: !!bar.querySelector('[aria-label="Size"]'), align: !!bar.querySelector('[aria-label="Align"]'), save: !!bar.querySelector('[aria-label="Save a copy"]'), loose: bar.querySelectorAll(':scope > [role="group"] > button, :scope > [role="group"] > span > button').length } : null
  })
  const was = await barNow()
  check('a picture\'s bar has one “Size” and one “Align”, no “Save a copy”, and at most 11 buttons (two of them mirror it, one tapes it to the page)', !!was && was.size && was.align && !was.save && was.loose <= 11, JSON.stringify(was))
  const imgWidth = () => h.evaluate((sel) => Math.round(document.querySelector(`${sel} .mf-column img`).getBoundingClientRect().width), sel)
  const wide = await imgWidth()
  await h.locator('[aria-label="Size"]').first().click(); await wait(300)
  const three = await h.locator('[data-image-choices] button').allInnerTexts()
  // Seen, not only there: the bar's clip once cut them off whole, and a click went through to the picture.
  const choicesSeen = await h.evaluate(() => { const one = document.querySelector('[data-image-choices] [aria-label="Medium"]'); if (!one) return false; const r = one.getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-image-choices]') })
  check('…and its three sizes are seen under “Size”, on top of the picture, not cut off by the bar', choicesSeen)
  const lines = await h.evaluate(() => [...document.querySelectorAll('[data-image-choices] .tiptap-button-text')].map((one) => { const words = document.createRange(); words.selectNodeContents(one); return new Set([...words.getClientRects()].map((r) => Math.round(r.top))).size }))
  check('…each size’s name on one line', lines.length === 3 && lines.every((n) => n === 1), JSON.stringify(lines))
  await h.locator('[data-image-choices] [aria-label="Small"]').click(); await wait(500)
  const small = await imgWidth()
  check('…“Size” opens Settings\' own three words, Small, Medium and Full width; “Small” makes the picture smaller and closes them', three.join('|') === 'Small|Medium|Full width' && small < wide && (await h.locator('[data-image-choices]').count()) === 0, JSON.stringify({ three, wide, small }))
  await h.keyboard.press('Escape'); await wait(200)

  // Apple's Look Up badge on a picked picture (main/look-up.ts, Mac only). Apple's badge and panel are a native view
  // over the page, which no probe can see (page.screenshot draws the page alone) and which Apple fills from its own
  // servers, which a test run never reaches: under test the bridge keeps each ask instead (globalThis.lookUpAsked).
  // An everyday user clicks the second picture: the bridge is asked with that picture's own file and the place it is
  // drawn; a click back in the words takes the badge away.
  const lookUps = () => c.electron.evaluate(() => globalThis.lookUpAsked?.slice() ?? null)
  const lookBefore = (await lookUps())?.length ?? 0
  const lookPic = await h.locator(`${sel} .mf-column img`).nth(1)
  await lookPic.click(); await wait(600)
  const want = await lookPic.evaluate((img) => { const r = img.getBoundingClientRect(); return { name: img.getAttribute('src').split('?')[0].split('/').pop(), x: r.x, y: r.y, width: r.width } })
  const zoom = await c.electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((one) => one.webContents.getURL().includes('view=home'))?.webContents.getZoomFactor() ?? 1)
  const lookedUp = ((await lookUps()) ?? []).slice(lookBefore).find((one) => one.file)
  const nearBy = (a, b) => Math.abs(a - b) < 2
  check('Look Up: a picked picture asks for Apple\'s badge with its own file and where it is drawn (zoom included)', process.platform !== 'darwin' ? !lookedUp
    : !!lookedUp && lookedUp.file.endsWith(want.name) && !lookedUp.open && nearBy(lookedUp.picture.x, want.x * zoom) && nearBy(lookedUp.picture.y, want.y * zoom) && nearBy(lookedUp.picture.width, want.width * zoom),
    JSON.stringify({ lookedUp, want, zoom }))
  // The picture's “Size” opened: its choices hang over the picture's top, so Look Up steps aside until one is picked,
  // and comes back after (the owner, 16 Dec, the bar's Size and Align: "none of these are working").
  if (process.platform === 'darwin') {
    const at = ((await lookUps()) ?? []).length
    await h.locator('button[aria-label="Size"]').first().click(); await wait(700)
    const whileOpen = ((await lookUps()) ?? []).slice(at)
    await h.locator('[data-image-choices] button').first().click(); await wait(700)
    const afterPick = ((await lookUps()) ?? []).slice(at + whileOpen.length)
    check('Look Up: the picture\'s “Size” choices open with Apple\'s view put away, never asked back while they are open, and it returns once a size is picked',
      whileOpen.at(-1)?.hide === true && !whileOpen.some((one, i) => one.file && i > whileOpen.findIndex((x) => x.hide)) && afterPick.some((one) => one.file),
      JSON.stringify({ whileOpen: whileOpen.map((one) => one.hide ? 'hide' : 'show'), afterPick: afterPick.map((one) => one.hide ? 'hide' : 'show') }))
  }
  // On its words, at the line's start: its middle is empty room, under the second picture's bar.
  await h.locator(`${sel} p`, { hasText: 'Two pictures side by side.' }).first().click({ position: { x: 40, y: 12 } }); await wait(400)
  const lookAfter = ((await lookUps()) ?? []).slice(lookBefore)
  check('Look Up: a click back in the words takes the badge away', process.platform !== 'darwin' || lookAfter.at(-1)?.hide === true, JSON.stringify(lookAfter.slice(-2)))

  // An everyday user pastes a photo into a note, right-clicks it, and goes through its looks (the owner, 17 Dec: "these
  // features have never been stress tested ... moving things around, converting things, opening context menu for
  // related options and then using them it breaks"). The menu: no “Open in the default app”, one “Caption” row, the
  // effects under one “Effects” row. “Cut out the subject” shows it is working at once, and the cut-out is still a
  // picture: the pointer finds it, not the line beside it, and its right-click is the picture's menu. ⌘Z takes back one
  // change at a time and never the picture itself.
  {
  await fresh('A photo of the bust, cut out.')
    const bust = await h.evaluate(async () => {
      // A plain light ground and one dark shape on it, as a phone photo of a thing on a table: Vision has a subject to lift.
      const c = Object.assign(document.createElement('canvas'), { width: 800, height: 600 }); const g = c.getContext('2d')
      g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 800, 600)
      g.fillStyle = '#7a2e1f'; g.beginPath(); g.ellipse(400, 330, 170, 220, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#4a1c12'; g.beginPath(); g.arc(400, 150, 90, 0, Math.PI * 2); g.fill()
      const blob = await new Promise((done) => c.toBlob(done, 'image/png'))
      return [...new Uint8Array(await blob.arrayBuffer())]
    })
    // A line under it, as a note has: the cut-out stands at the side and the words run beside it. The photo is pasted at
    // the end of the first line, so it lands between the two.
    await type('Words that run beside the cut-out, long enough to wrap round it on the page.'); await wait(200)
    await h.locator(`${sel} p`, { hasText: 'A photo of the bust' }).first().click(); await h.keyboard.press('End'); await wait(150)
    await pasteAs(h, { files: [{ name: 'Bust.png', type: 'image/png', bytes: bust }] }); await wait(1000)
    check('the pasted photo lands between the two lines', (await outline()).join(' | ').startsWith('paragraph:A photo of the bust, cut out. | image: | paragraph:Words that run'), JSON.stringify(await outline()))
    const pic = `${sel} > img`
    // Picked with a click, its bar (Size, align, caption, draw, effects, cut out, look, delete) covers no words and stands
    // inside the page: laid 14px over the picture it covered "out." of the line above it (the lead's frames, 17 Dec).
    await h.locator(pic).first().click(); await wait(700)
    const bar = await h.evaluate((sel) => {
      const one = [...document.querySelectorAll('.tiptap-toolbar[data-variant="floating"]')].find((el) => el.checkVisibility() && el.querySelector('[aria-label="Size"]'))
      if (!one) return null
      const b = one.getBoundingClientRect()
      const meets = (r) => r.width > 2 && r.height > 2 && r.bottom > b.top + 1 && r.top < b.bottom - 1 && r.right > b.left + 1 && r.left < b.right - 1
      const over = [...document.querySelectorAll(`${sel} :is(p, h1, h2, h3, figcaption)`)].filter((el) => { const range = document.createRange(); range.selectNodeContents(el); return [...range.getClientRects()].some(meets) }).map((el) => el.textContent.trim().slice(0, 30))
      const page = document.querySelector(sel).closest('.haligtree-editor-content')?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight, left: 0, right: innerWidth }
      return { over, inside: b.top >= page.top && b.bottom <= page.bottom && b.left >= page.left && b.right <= page.right, box: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] }
    }, sel)
    await shot('picture-bar')
    check('a pasted picture picked with a click: its bar covers no words and stands inside the page', !!bar && !bar.over.length && bar.inside, JSON.stringify(bar))
    // The same person makes the page their own (the owner, 23 Dec: "ability to grab a handle ‘figma-style’ and
    // tilt/reflect the image"): pulls just outside a corner and the picture turns, the words under it making way for its
    // corner; pulls a side through to the other side and it is mirrored; mirrors it again by ⌥H. ⌘Z takes back one at a
    // time. The turn is still there when the note is opened again, and a double press outside a corner sets it straight.
    {
      const seen = () => h.evaluate(([sel, pic]) => {
        const img = document.querySelector(pic)
        if (!img) return null
        const box = img.getBoundingClientRect()
        const under = [...document.querySelectorAll(`${sel} p`)].find((one) => one.textContent.startsWith('Words that run')).getBoundingClientRect()
        return { turn: parseFloat(getComputedStyle(img).rotate) || 0, mirror: img.dataset.mirror ?? '', gap: Math.round(under.top - box.bottom), width: img.offsetWidth,
          bar: Math.round((document.querySelector('[data-image-choice="size"]')?.getBoundingClientRect().left ?? 0) - box.left) }
      }, [sel, pic])
      /** One handle's middle on the screen, the pointer brought onto the picture first, as a hand comes to it. */
      const handleAt = async (which) => {
        const box = await h.locator(pic).first().boundingBox()
        await h.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 }); await wait(250)
        const at = await h.locator(`.mf-hands[data-near] ${which}`).first().boundingBox()
        return { x: at.x + at.width / 2, y: at.y + at.height / 2, box }
      }
      const pull = async (which, to) => {
        const from = await handleAt(which)
        await h.mouse.move(from.x, from.y, { steps: 4 }); await h.mouse.down()
        const [x, y] = to(from)
        await h.mouse.move(x, y, { steps: 14 }); await wait(250)
        const held = await seen()
        await shot(`picture-in-hand${which.replace(/\W+/g, '-')}`)
        await h.mouse.up(); await wait(700)
        return { held, let: await seen() }
      }
      await h.keyboard.press('Escape'); await wait(200)
      const flat = await seen()
      const turned = await pull('.mf-hand-turn[data-at="se"]', ({ x, y }) => [x - 40, y + 70])
      await shot('picture-turned')
      check('a picture pulled just outside its corner turns with the hand and stays turned; the words under it keep the same room from its lowest corner',
        !!flat && Math.abs(turned.held.turn) > 3 && Math.abs(turned.let.turn - turned.held.turn) < 0.5 && Math.abs(turned.let.gap - flat.gap) <= 2, JSON.stringify({ flat, turned }))
      const through = await pull('.mf-hand-side[data-at="e"]', ({ box, y }) => [box.x - box.width * 0.4, y])
      await h.keyboard.press('Alt+h'); await wait(900)
      const again = await seen()
      await h.keyboard.press('Meta+z'); await wait(900)
      const backOne = await seen()
      await h.keyboard.press('Meta+z'); await wait(900)
      const backTwo = await seen()
      await shot('picture-mirror-undone')
      check('a side pulled through to the other side mirrors it, its bar back over it as before; ⌥H turns it back, and each ⌘Z takes back one of them, the turn staying',
        through.let.mirror === 'x' && Math.abs(through.let.bar - turned.let.bar) <= 2 && again.mirror === '' && backOne.mirror === 'x' && backTwo.mirror === '' && Math.abs(backTwo.turn - turned.let.turn) < 0.2, JSON.stringify({ through, again, backOne, backTwo }))
      // To another note and back.
      await h.locator(`[data-side-row][data-side-thing="${target}"]`).first().click(); await wait(1500)
      await h.locator(`[data-side-row][data-side-thing="${id}"]`).first().click(); await wait(1800)
      const reopened = await seen()
      const corner = await handleAt('.mf-hand-turn[data-at="ne"]')
      await h.mouse.dblclick(corner.x, corner.y); await wait(700)
      const straight = await seen()
      await shot('picture-straight')
      check('opened again the picture is as it was turned, and a double press just outside a corner sets it straight, as it first stood',
        !!reopened && Math.abs(reopened.turn - turned.let.turn) < 0.2 && straight.turn === 0 && straight.width === flat.width && Math.abs(straight.gap - flat.gap) <= 1, JSON.stringify({ reopened, straight }))
      await h.mouse.move(5, 5)
    }
    const rightClickPicture = async () => {
      await h.keyboard.press('Escape'); await wait(200)
      const box = await h.locator(pic).first().boundingBox()
      if (!box) return null
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      await h.mouse.click(at.x, at.y, { button: 'right' })
      await h.locator('.tiptap-block-menu[data-state="open"]').first().waitFor({ timeout: 4000 }).catch(() => {})
      await wait(250)
      return h.evaluate(([x, y]) => {
        const menu = document.querySelector('.tiptap-block-menu[data-state="open"]')
        const under = document.elementFromPoint(x, y)
        return {
          heading: menu?.querySelector('[data-kind-heading]')?.getAttribute('data-kind-heading') ?? null,
          rows: [...(menu?.querySelectorAll('[role^="menuitem"] .tiptap-slash-menu-title') ?? [])].map((one) => one.textContent.trim()),
          // What the pointer is over at the picture's middle, and the pointer shown there.
          under: under?.tagName ?? null,
          cursor: under ? getComputedStyle(under).cursor : null,
        }
      }, [at.x, at.y])
  }
  const first = await rightClickPicture()
  await shot('picture-menu')
  check('a pasted picture\'s right-click: the picture\'s menu, no “Open in the default app”, one “Caption” row and no “Caption as a label”, the effects under one “Effects” row',
    first?.heading === 'Picture' && !first.rows.includes('Open in the default app') && first.rows.filter((one) => /^Caption/.test(one)).length === 1
      && first.rows.includes('Effects') && !first.rows.some((one) => ['Painted', 'Black and white', 'Cut out the subject'].includes(one)),
    JSON.stringify(first))
  const effects = async () => {
    await h.locator('.tiptap-block-menu[data-state="open"] [data-effects-sub]').first().click(); await wait(350)
    return h.evaluate(() => [...document.querySelectorAll('.tiptap-block-menu-sub [role="menuitemcheckbox"]')].filter((one) => one.checkVisibility()).map((one) => `${one.querySelector('.tiptap-slash-menu-title')?.textContent.trim()} ${one.querySelector('.tiptap-slash-menu-hint')?.textContent.trim()}`))
  }
  const inside = await effects()
  check('…“Effects” holds “Painted”, “Black and white” and “Cut out the subject”, each saying On or Off', ['Painted Off', 'Black and white Off', 'Cut out the subject Off'].every((one) => inside.includes(one)), JSON.stringify(inside))
  // “Cut out the subject”: the working sign is on the picture within 300 ms of the click, then the cut-out comes.
  const clicked = Date.now()
  await h.locator('.tiptap-block-menu-sub [data-cutout-line]').first().click()
  const signed = await h.locator('[data-picture-busy] .mf-orb-pill', { hasText: 'Cutting out' }).first().waitFor({ timeout: 300 }).then(() => Date.now() - clicked, () => null)
  await shot('cutting-out')
  check('“Cut out the subject” shows the orb and “Cutting out…” over the picture within 300 ms of the click', signed !== null, JSON.stringify({ signed }))
  // Done (or refused with its reason) within the helper's own time: the sign goes either way.
  await h.locator('[data-picture-busy]').first().waitFor({ state: 'detached', timeout: 60000 }).catch(() => {})
  await wait(400)
  const cut = await h.evaluate((pic) => { const img = document.querySelector(pic); return { on: !!img?.hasAttribute('data-cutout-on'), busy: !!document.querySelector('[data-picture-busy]'), said: document.querySelector('[data-sonner-toast], [role="status"]')?.textContent?.trim().slice(0, 120) ?? null } }, pic)
  check('…the cut-out shows once it is made, and the working sign is gone', cut.on && !cut.busy, JSON.stringify(cut))
  const second = await rightClickPicture()
  await shot('cutout-menu')
  check('the cut-out is still a picture: the pointer finds the picture, not the words beside it, no text cursor over it, and its right-click is the picture\'s menu with the same rows, not “Paragraph”',
    second?.heading === 'Picture' && second.under === 'IMG' && second.cursor !== 'text' && ['Effects', 'Look', 'Copy image', 'Remove from note'].every((one) => second.rows.includes(one)),
    JSON.stringify(second))
  // Two more changes from the menu, then ⌘Z once and once more: each takes back one change, and the picture stays.
  const picked = async (row) => { await effects(); await h.locator(`.tiptap-block-menu-sub [${row}]`).first().click(); await wait(500) }
  await picked('data-mono-line')
  await rightClickPicture(); await picked('data-cutout-line')
  const looks = () => h.evaluate((pic) => { const img = document.querySelector(pic); return img ? { mono: img.hasAttribute('data-mono'), cut: img.hasAttribute('data-cutout-on') } : 'gone' }, pic)
  const changed = await looks()
  await h.locator(`${sel} p`, { hasText: 'Words that run beside' }).first().click(); await wait(200)
  await h.keyboard.press('Meta+z'); await wait(500)
  const once = await looks()
  await h.keyboard.press('Meta+z'); await wait(500)
  const twice = await looks()
  await shot('picture-undone')
  check('⌘Z after changes to a picture takes back the last change, then the one before, and the picture stays', changed.mono && !changed.cut
    && once !== 'gone' && once.mono && once.cut && twice !== 'gone' && !twice.mono && twice.cut, JSON.stringify({ changed, once, twice }))

  // The same person takes the photo out with “Remove from note” (the owner, 18 Dec, cut list #89: when a picture leaves
  // its last note, its stored file goes to the Bin by itself). In this note only: it lands in the Bin, said so, and the
  // notice's Undo puts it back in the note and out of the Bin. Then pasted into a second note too: taken out of this
  // one, it stays out of the Bin, as the other note still has it.
  const srcOf = () => h.evaluate((sel) => { let src = null; document.querySelector(sel).editor.state.doc.descendants((node) => void (node.type.name === 'image' && (src ??= node.attrs.src))); return src }, sel)
  const inBin = async (src) => ((await v('bin:list')) ?? []).some((one) => one.type === 'media' && one.id === src)
  const said = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.textContent.trim()).join(' | '))
  const removeIt = async () => { await rightClickPicture(); await h.locator('.tiptap-block-menu[data-state="open"] [data-remove-from-note]').first().click(); await wait(1200) }
  const bustSrc = await srcOf()
  // Its block's “+” and grip leave with the picture: they stood a second more beside the empty place (22 Dec).
  await rightClickPicture(); await h.locator('.tiptap-block-menu[data-state="open"] [data-remove-from-note]').first().click(); await wait(350)
  const gripLeft = await h.evaluate((sel) => !!document.querySelector(sel).parentElement.querySelector('.tiptap-drag-handle.is-shown'), sel)
  check('a picture taken out of the note takes its “+” and grip with it at once', (await srcOf()) === null && !gripLeft, JSON.stringify({ gripLeft }))
  await wait(850)
  const alone = { said: await said(), left: (await srcOf()) === null, binned: await inBin(bustSrc) }
  await shot('picture-to-bin')
  await h.locator('[data-sonner-toast] button, [data-toast] button', { hasText: /^Undo/ }).first().click().catch(() => {}); await wait(1200)
  const undone = { back: (await srcOf()) === bustSrc, binned: await inBin(bustSrc) }
  // The picture back and picked, its bar stands over none of the note's words: narrower than the bar, with no room
  // under it, the bar stayed over "A photo of the bust" and took the clicks meant for the note's lines (18 Dec).
  const barOver = await h.evaluate((sel) => {
    const one = [...document.querySelectorAll('.tiptap-toolbar[data-variant="floating"]')].find((el) => el.checkVisibility() && el.querySelector('[aria-label="Size"]'))
    if (!one) return []
    const b = one.getBoundingClientRect()
    return [...document.querySelectorAll(`${sel} p`)].filter((p) => p.textContent.trim() && [...(() => { const r = document.createRange(); r.selectNodeContents(p); return r.getClientRects() })()].some((r) => r.bottom > b.top + 1 && r.top < b.bottom - 1 && r.right > b.left + 1 && r.left < b.right - 1)).map((p) => p.textContent.slice(0, 30))
  }, sel)
  check('the picture put back with Undo: its bar covers none of the note\'s words', barOver.length === 0, JSON.stringify(barOver))
  check('everyday: “Remove from note” on a picture no other note has puts its file in the Bin and says so; the notice\'s Undo puts the picture back and its file out of the Bin',
    !!bustSrc && alone.left && alone.binned && /moved to the Bin/.test(alone.said) && undone.back && !undone.binned, JSON.stringify({ bustSrc, alone, undone }))
  // Every way out is the same way out: the whole note picked and deleted takes the photo with it, and its file goes to the
  // Bin as “Remove from note” sends it, said, with one Undo. Vim's dd and a deleted selection left it in Files, as only
  // the menus and ⌫ on the picture itself asked (oversight, 18 Dec).
  await h.locator(`${sel} p`).last().click(); await h.keyboard.press('Meta+a'); await h.keyboard.press('Meta+a'); await h.keyboard.press('Backspace'); await wait(1500)
  const swept = { said: await said(), left: (await srcOf()) === null, binned: await inBin(bustSrc) }
  await h.locator('[data-toast] button', { hasText: /^Undo/ }).first().click().catch(() => {}); await wait(1200)
  const sweptBack = { back: (await srcOf()) === bustSrc, binned: await inBin(bustSrc) }
  check('everyday: the whole note picked and deleted sends its only picture to the Bin as “Remove from note” does, said with Undo; Undo brings both back',
    swept.left && swept.binned && /moved to the Bin/.test(swept.said) && sweptBack.back && !sweptBack.binned, JSON.stringify({ swept, sweptBack }))
  // The same photo pasted into “Why Rome fell”, opened from the sidebar, then back here to take it out of this note.
  await h.locator(`[data-side-row][data-side-thing="${target}"]`).first().click(); await wait(1500)
  await h.locator(`${sel} p`, { hasText: 'Decline came from within.' }).first().click(); await h.keyboard.press('End'); await wait(150)
  await pasteAs(h, { files: [{ name: 'Bust.png', type: 'image/png', bytes: bust }] }); await wait(1000)
  const there = await srcOf()
  await h.locator(`[data-side-row][data-side-thing="${id}"]`).first().click(); await wait(1500)
  await removeIt()
  const shared = { there, said: await said(), left: (await srcOf()) === null, binned: await inBin(bustSrc) }
  check('everyday: the same picture in a second note, removed from this one, stays out of the Bin and the notice says the other note still has it',
    there === bustSrc && shared.left && !shared.binned && /Another note still has it/.test(shared.said), JSON.stringify(shared))
  }

  // A programmer reading a long source file kept as a note (the owner, 12 Dec: "crazy that i feel im seeing 3
  // different scrollers when scrolling long files"): a few headings round a 700-line code block with long lines,
  // Relative line numbers on, scrolled with the wheel. The right edge shows ONE thing that says where you are: the
  // contents rail, standing in for the note's scroll bar, or the bar where there is no rail. The code block never
  // scrolls up and down on its own inside the page; only sideways, for its long lines.
  await v('settings:set', { lineNumbers: true, relativeLineNumbers: true, tocOpen: 'hover' })
  const code = Array.from({ length: 700 }, (_, i) => (i % 9 ? `\tvalue${i} := compute(${i}, "x")` : `func handler${i}(w http.ResponseWriter, r *http.Request) { if err := json.NewEncoder(w).Encode(map[string]any{"line": ${i}, "detail": "runs well past the column"}); err != nil { log.Fatal(err) } }`)).join('\n')
  const head = (level, text) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text }] })
  await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, [head(1, 'Notes on the server'), p('Reading the handlers.'), head(2, 'main.go'), { type: 'codeBlock', attrs: { language: 'go' }, content: [{ type: 'text', text: code }] }, head(2, 'Questions'), p('Why encode twice?'), head(2, 'Next'), p('Rewrite them.')]])
  await wait(800)
  // On dotted paper, a code block is solid: the dots never show through it (the owner, 16 Dec: "dont like how the
  // background is seen on components").
  await v('settings:set', { paper: 'dots' }); await wait(500)
  const solid = await h.evaluate((sel) => { const block = document.querySelector(`${sel} pre`); const bg = block ? getComputedStyle(block).backgroundColor : ''; const alpha = (bg.match(/[\d.]+/g) ?? []).map(Number)[3]; return { bg, alpha: alpha ?? (bg ? 1 : null) } }, sel)
  check('on dotted paper a code block is solid, the dots never through it', solid.alpha === 1, JSON.stringify(solid))
  await v('settings:set', { paper: 'plain' }); await wait(300)
  const note = await h.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.left + r.width / 2, y: Math.min(window.innerHeight - 120, r.top + 300) } }, sel)
  await h.mouse.move(note.x, note.y)
  for (let i = 0; i < 6; i++) { await h.mouse.wheel(0, 500); await wait(60) }
  await wait(500)
  const edge = await h.evaluate((sel) => {
    const wrapper = document.querySelector(sel).closest('.haligtree-editor-wrapper')
    const pane = wrapper.closest('[data-pane]') ?? wrapper.parentElement
    // The note's right edge: whatever ends there (a list or the sidebar beside the note has its own).
    const right = wrapper.getBoundingClientRect().right
    const bars = []
    for (const el of pane.querySelectorAll('*')) {
      if (!el.checkVisibility() || Math.abs(el.getBoundingClientRect().right - right) > 60) continue
      const cs = getComputedStyle(el)
      // A box that scrolls up and down and draws its own bar for it.
      if (/auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && cs.scrollbarWidth !== 'none' && el.clientHeight > 40) bars.push(String(el.className).slice(0, 40) || el.tagName)
    }
    const rails = [...pane.querySelectorAll('.tiptap-toc.mf-rail')].filter((one) => one.checkVisibility() && one.getBoundingClientRect().height > 0).length
    const pre = pane.querySelector('.tiptap-code-block pre')
    return { bars, rails, preOwnScroll: pre ? pre.scrollHeight > pre.clientHeight + 1 : null, scrolled: Math.round(wrapper.querySelector('.haligtree-editor-content')?.scrollTop ?? 0) }
  }, sel)
  check('a long code block, scrolled: one thing on the right edge says where you are (the rail or the scroll bar, never both), and the code block does not scroll up and down on its own', edge.scrolled > 0 && edge.bars.length + edge.rails === 1 && edge.preOwnScroll === false, JSON.stringify(edge))
  await shot('long-code')

  // Scrolled from the note's opening words, above its first heading, to past it: the contents beside the note stay where
  // they are. Its "Reading ..." foot came only at the first heading, and the list, centred on the page, jumped up by half
  // its height (the owner, 17 Dec: "dont like how it jolts between these forms depending on scroll").
  await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, [
    ...Array.from({ length: 14 }, (_, i) => p(`Opening words, line ${i + 1}, before any heading at all, long enough to fill the page's width as a paragraph does.`)),
    ...['The red pill', 'Cypher', 'The small version'].flatMap((name) => [head(2, name), ...Array.from({ length: 14 }, (_, i) => p(`${name}, line ${i + 1}, read slowly.`))]),
  ]])
  await wait(800)
  const railAt = () => h.evaluate((sel) => {
    const content = document.querySelector(sel).closest('.haligtree-editor-content')
    const rows = [...document.querySelectorAll('.tiptap-toc.mf-rail .mf-rail-rows')].find((one) => one.checkVisibility())
    return { scrolled: Math.round(content?.scrollTop ?? 0), top: rows ? Math.round(rows.getBoundingClientRect().top * 10) / 10 : null, lit: !!document.querySelector('.tiptap-toc.mf-rail [data-active="true"]') }
  }, sel)
  await h.evaluate((sel) => { document.querySelector(sel).closest('.haligtree-editor-content').scrollTop = 0 }, sel); await wait(500)
  const above = await railAt()
  await h.mouse.move(note.x, note.y)
  // Each turn of the wheel read where it went (what was under the pointer, and how far the note had scrolled), so a
  // turn lost or a scroll still under way is named, not read as the contents not lighting (round 8: 753 of 1,000).
  const turns = []
  for (let i = 0; i < 4; i++) {
    await h.mouse.wheel(0, 250); await wait(80)
    turns.push(await h.evaluate(([sel, x, y]) => { const at = document.elementFromPoint(x, y); return [Math.round(document.querySelector(sel).closest('.haligtree-editor-content').scrollTop), `${at?.tagName.toLowerCase()}.${String(at?.className?.baseVal ?? at?.className ?? '').split(' ')[0]}`] }, [sel, note.x, note.y]))
  }
  await wait(600)
  const past = await railAt()
  const heading = await h.evaluate((sel) => { const one = [...document.querySelectorAll(`${sel} h2`)].find((el) => el.textContent === 'The red pill'); const box = one?.closest('.haligtree-editor-content'); return one && box ? Math.round(one.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop) : null }, sel)
  check('scrolled from above the first heading to past it, the contents beside the note stay where they are', above.top !== null && !above.lit && past.lit && past.scrolled > 0 && Math.abs(past.top - above.top) <= 1, JSON.stringify({ above, past, turns, heading }))

  // The owner, 13 Dec: "when a line overflows horizontally, the code snippet loses padding", and "what if i want line
  // breaking ? ... make it one of the tool bar tolable options when it applies". Typed as a person would: "/" Code, a
  // long comment, the caret to its end and back.
  await fresh('A snippet.')
  await slash('code')
  await type('// This example shows the difference between declaring an empty map using with and without make, at length')
  await h.keyboard.press('End'); await wait(200)
  const pad = async () => h.evaluate((sel) => {
    const pre = document.querySelector(`${sel} .tiptap-code-block pre`)
    const caret = window.getSelection().getRangeAt(0).getBoundingClientRect()
    const box = pre.getBoundingClientRect()
    return { left: Math.round(caret.left - box.left), right: Math.round(box.right - caret.right), wraps: !!document.querySelector(`${sel} .tiptap-code-block [data-code-wrap]`) }
  }, sel)
  const atEnd = await pad()
  await h.keyboard.press('Home'); await wait(200)
  const atStart = await pad()
  check('a long code line: with the caret at its end or back at its start, the code keeps its padding from the box\'s edge', atEnd.right >= 12 && atStart.left >= 12, JSON.stringify({ atEnd, atStart }))
  await h.hover(`${sel} .tiptap-code-block pre`); await wait(400)
  // The header's tools stand over the code, never on it (22 Dec: they lay over the tops of the first line's letters).
  const over = await h.evaluate((sel) => {
    const block = document.querySelector(`${sel} .tiptap-code-block`), first = document.createRange()
    first.selectNodeContents(block.querySelector('pre > code'))
    const words = first.getClientRects()[0], tools = block.querySelector('.tiptap-code-controls').getBoundingClientRect(), name = block.querySelector('.tiptap-code-name').getBoundingClientRect()
    return { tools: Math.round(tools.bottom * 10) / 10, name: Math.round(name.bottom * 10) / 10, words: Math.round(words.top * 10) / 10, middles: Math.abs((tools.top + tools.bottom - name.top - name.bottom) / 2) }
  }, sel)
  check('a code block pointed at: its name and its tools stand on one line over the code, clear of the first line', over.tools <= over.words + 0.5 && over.name <= over.words + 0.5 && over.middles <= 1, JSON.stringify(over))
  const button = h.locator(`${sel} .tiptap-code-block [data-code-wrap]`)
  const offered = await button.isVisible().catch(() => false)
  if (offered) await button.click()
  await wait(300)
  const wrapped = await h.evaluate((sel) => {
    const pre = document.querySelector(`${sel} .tiptap-code-block pre`)
    return { sideways: pre.scrollWidth > pre.clientWidth + 1, tall: Math.round(pre.querySelector('code').getBoundingClientRect().height) }
  }, sel)
  check('a long code line offers "Wrap lines" in the block\'s header, and one click breaks it inside the box with nothing left to scroll sideways', offered && !wrapped.sideways, JSON.stringify({ offered, ...wrapped }))
  // A margin note, at the owner's window (1830 wide, the page's column centred with room beside it). The owner, 16 Dec:
  // "did not know the margin feature and clicking on margin note was so ugly": the page jumped 200px right, a rule ran
  // down it, the note lay on the line's grip and above its line; left empty it stayed as "Click to write a note" over
  // the title; and "i couldnt even cdm+z (undo) after it". Now the note stands in the room beside the column, level
  // with its line, the page never moves, an empty one goes, and ⌘Z takes it back.
  await c.size(1830, 1175); await wait(600)
  // A block's note: its own (a note kept from before, or code), else the first note tied to its words (since 18 Dec a
  // note is tied to the words it is written beside, lib/margin-words.ts).
  await h.evaluate(() => { window.__noteOn = (node) => { if (node.attrs?.margin) return node.attrs.margin; let m = null; node.descendants((n) => { if (m == null) for (const k of n.marks) if (k.type.name === 'marginNote') { m = k.attrs.margin; break } }); return m } })
  // A long note runs on down past its line: beside the next lines, where its words stand, the room offers no
  // "Click to write a note" over them (the owner, 16 Dec, Seneca's note under the cue).
  {
    const long = 'letter, about 65 AD, from Seneca’s Letter 84, On gathering ideas, translated by Richard M. Gummere, kept here'
    await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, [{ type: 'paragraph', attrs: { margin: long }, content: [{ type: 'text', text: 'A short line.' }] }, p('The next.'), p('And the one after.'), p('A last line well below it all, a long way down.')]])
    await wait(700)
    const under = await h.evaluate((sel) => { const one = [...document.querySelector(sel).children].find((el) => el.textContent === 'The next.'); const r = one.getBoundingClientRect(); return { left: r.left, mid: r.top + r.height / 2 } }, sel)
    await h.mouse.move(under.left - 140, under.mid); await wait(350)
    const over = await h.evaluate((sel) => {
      const cue = document.querySelector('[data-open] .mf-margin-cue:not([hidden])')
      const note = document.querySelector(`${sel} [data-margin-note]`)
      if (!cue || !note || getComputedStyle(cue).opacity === '0') return { cue: false }
      const a = cue.getBoundingClientRect(), b = note.getBoundingClientRect()
      return { cue: true, meets: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }
    }, sel)
    check('margin: beside a line where another line\'s long note stands, no "Add a note in the margin" is drawn over its words', !over.cue || !over.meets, JSON.stringify(over))
    // A list's note stands beside its first item: pointed at beside that item, still no cue over the note (the owner,
    // 17 Dec, Plato's note beside a list of quotes: "why does this still happen").
    const item = (text) => ({ type: 'listItem', content: [p(text)] })
    await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, [p('Before the list.'), { type: 'bulletList', attrs: { margin: long }, content: [item('The first quote.'), item('The second quote.')] }, p('After it.')]])
    await wait(700)
    const first = await h.evaluate((sel) => { const one = [...document.querySelectorAll(`${sel} li p`)].find((el) => el.textContent.includes('The first quote')); if (!one) return null; const r = one.getBoundingClientRect(); return { left: document.querySelector(sel).getBoundingClientRect().left, mid: r.top + 10 } }, sel)
    if (first) await h.mouse.move(first.left - 140, first.mid); await wait(350)
    const listed = await h.evaluate((sel) => {
      const cue = document.querySelector('[data-open] .mf-margin-cue:not([hidden])')
      const note = document.querySelector(`${sel} [data-margin-note]`)
      if (!note) return { note: false }
      if (!cue || getComputedStyle(cue).opacity === '0') return { note: true, cue: false }
      const a = cue.getBoundingClientRect(), b = note.getBoundingClientRect()
      return { note: true, cue: true, meets: a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom }
    }, sel)
    check('margin: beside the first item of a list with a note, no "Add a note in the margin" is drawn over the list\'s note', !!first && listed.note && (!listed.cue || !listed.meets), JSON.stringify(listed))
  }
  await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, [p('Margin walk'), p('The line with a note.'), p('After it.'), p('A long thought that runs on. '.repeat(14).trim())]])
  await wait(400)
  const lineOf = (words) => h.evaluate(([sel, words]) => { const one = [...document.querySelector(sel).children].find((el) => el.textContent === words); const r = one.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), height: Math.round(r.height), right: Math.round(r.right) } }, [sel, words])
  const marginRead = () => h.evaluate((sel) => {
    const note = document.querySelector(`${sel} [data-margin-note]`)
    const text = note?.querySelector('.mf-margin-text')
    const cue = document.querySelector('[data-open] .mf-margin-cue:not([hidden])')
    const box = (el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) } }
    const grips = [...document.querySelectorAll('[data-open] .tiptap-drag-handle, [data-open] .tiptap-drag-handle-grip')].filter((el) => el.getBoundingClientRect().width && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0').map(box)
    return { note: !!note, card: !!note?.hasAttribute('data-open'), text: text?.offsetParent ? box(text) : null, cue: cue ? { ...box(cue), words: cue.textContent } : null, grips, look: !!document.querySelector('[data-open][data-look-margin]'), attr: window.__noteOn(document.querySelector(sel).editor.state.doc.child(1)) }
  }, sel)
  const meets = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  const before = await lineOf('The line with a note.')
  const title = await lineOf('Margin walk')
  // A first-timer's pointer on its way to the line's grip passes the room beside it: the room says it can be written in.
  await h.mouse.move(before.left - 140, before.top + before.height / 2); await wait(300)
  const hinted = await marginRead()
  check('margin: the room beside a line says "Add a note in the margin" while the pointer is in it, level with that line', hinted.cue?.words === 'Add a note in the margin' && Math.abs(hinted.cue.top - before.top) <= 6, JSON.stringify({ cue: hinted.cue, line: before }))
  // The pointer goes down the room to the next line: the words go with it in a glide, on show the whole way, at some
  // level between the two lines on the way; they never blink out and in beside the new line (the owner, 16 Dec: "why
  // is it snapping in and out as i move my cursor down or up").
  const after = await lineOf('After it.')
  await h.evaluate(() => {
    // The words on show beside the first line: the one thing that is to glide. (Asked for as the first such element on
    // the page, this read another editor's, never shown: 40 frames "hidden" while the real one moved.)
    const cue = document.querySelector('[data-open] .mf-margin-cue:not([hidden])')
    const seen = (window.__cueSeen = [])
    if (!cue) return
    let n = 0
    const tick = () => { seen.push({ top: Math.round(cue.getBoundingClientRect().top), hidden: cue.hidden, faint: Number(getComputedStyle(cue).opacity) < 0.9 }); if (++n < 40) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    // What the pointer was over at each move, and the move after which the cue went hidden: the log says why, where a
    // frame count alone said only that it blinked.
    const name = (el) => (el ? `${el.tagName.toLowerCase()}.${String(el.className?.baseVal ?? el.className ?? '').split(' ').slice(0, 2).join('.')}` : 'none')
    const last = { y: null, over: null }
    const main = cue.parentElement?.querySelector('.tiptap.ProseMirror.haligtree-editor')
    const moved = (event) => { last.y = Math.round(event.clientY); last.x = Math.round(event.clientX); last.over = `${name(event.target)}${event.target === main ? ' (the page)' : ''}`; last.page = Math.round(main?.getBoundingClientRect().left ?? -1) }
    const left = (event) => { if (event.target === cue.parentElement) last.over = `left to ${name(event.relatedTarget)}` }
    document.addEventListener('mousemove', moved, true)
    cue.parentElement?.addEventListener('mouseleave', left)
    const why = (window.__cueWhy = [])
    const watch = new MutationObserver(() => { if (cue.hidden && why.length < 6) why.push({ ...last }) })
    watch.observe(cue, { attributes: true, attributeFilter: ['hidden'] })
    setTimeout(() => { watch.disconnect(); document.removeEventListener('mousemove', moved, true); cue.parentElement?.removeEventListener('mouseleave', left) }, 3000)
  })
  // In a dozen steps, as a hand moves, so the pointer crosses the gap between the two lines too: the words stayed
  // there only while level with a line, and went out in every gap (the owner, 17 Dec: "the heck is happening here?").
  await h.mouse.move(after.left - 140, after.top + after.height / 2, { steps: 12 }); await wait(1000)
  const [cueSeen, cueWhy] = await h.evaluate(() => [window.__cueSeen, window.__cueWhy])
  const cueEnd = (await marginRead()).cue
  const onTheWay = cueSeen.filter((one) => one.top > before.top + 4 && one.top < after.top - 4).length
  check('margin: the pointer moved down to the next line, the cue glides there, never hidden or faded on the way',
    !!cueEnd && Math.abs(cueEnd.top - after.top) <= 6 && cueSeen.length >= 20 && onTheWay >= 1 && cueSeen.every((one) => !one.hidden && !one.faint),
    JSON.stringify({ from: before.top, to: after.top, end: cueEnd?.top ?? null, onTheWay, hidden: cueSeen.filter((one) => one.hidden).length, faint: cueSeen.filter((one) => one.faint).length, tops: [...new Set(cueSeen.map((one) => one.top))].slice(0, 12), why: cueWhy }))
  // Beside the third line of a long block the words stand by that line, level with the pointer, not at the block's
  // top: there they stood 40 to 60px over the pointer and hopped block to block, running away (the owner, 18 Dec).
  const long = await lineOf('A long thought that runs on. '.repeat(14).trim())
  const thirdY = long.top + Math.min(long.height - 10, 70)
  await h.mouse.move(long.left - 140, after.top + after.height / 2); await wait(200)
  await h.mouse.move(long.left - 140, thirdY, { steps: 6 }); await wait(700)
  const byLine = (await marginRead()).cue
  check('margin: beside the third line of a long block the cue stands level with the pointer, not at the block\'s top',
    long.height > 60 && !!byLine && Math.abs((byLine.top + byLine.bottom) / 2 - thirdY) <= 22 && byLine.top > long.top + 20,
    JSON.stringify({ long, thirdY, cue: byLine }))
  await h.mouse.move(before.left - 140, before.top + before.height / 2, { steps: 6 }); await wait(500)
  // Clicked there, left empty, Esc: nothing stays, nothing over the title, the page where it was.
  await h.mouse.click(before.left - 140, before.top + before.height / 2); await wait(400)
  const clicked = await marginRead()
  await h.keyboard.press('Escape'); await wait(400)
  const left = await marginRead()
  const back = await lineOf('The line with a note.')
  check('margin: a note opened by a click beside the line and left empty with Esc goes, no words left over the title, no look turned on, the page where it was', clicked.note && !left.note && !meets(left.cue, title) && !left.look && back.left === before.left, JSON.stringify({ clicked: clicked.note, left, back: back.left, before: before.left }))
  // ⌥⌘M on the line: every frame of the line's left edge is read; it never moves (or glides, never a step over 40px).
  await h.evaluate((sel) => document.querySelector(sel).editor.chain().focus().setTextSelection(14).run(), sel)
  // The editor takes the keys on its next frame, not at once: on a busy Mac the key came first and went nowhere.
  await h.waitForFunction((sel) => document.querySelector(sel).contains(document.activeElement), sel, { timeout: 10_000 })
  await h.evaluate(([sel, words]) => {
    const one = [...document.querySelector(sel).children].find((el) => el.textContent === words)
    const xs = (window.__marginXs = [])
    let n = 0
    const tick = () => { xs.push(one.getBoundingClientRect().left); if (++n < 90) requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }, [sel, 'The line with a note.'])
  await h.keyboard.press('Meta+Alt+m'); await wait(1600)
  const xs = await h.evaluate(() => window.__marginXs)
  const step = Math.max(0, ...xs.slice(1).map((x, i) => Math.abs(x - xs[i])))
  await h.mouse.move(before.left + 30, before.top + before.height / 2); await wait(500)
  const open = await marginRead()
  const line = await lineOf('The line with a note.')
  check('margin: ⌥⌘M opens the note beside its line in the room by the column: level with the line (within 4px), over no grip, the page moving by 0 or gliding',
    open.note && !open.card && !!open.text && Math.abs(open.text.top - line.top) <= 4 && open.text.right <= line.left && !open.grips.some((g) => meets(g, open.text)) && step <= 40 && Math.abs(line.left - before.left) <= 1 && !open.look,
    JSON.stringify({ text: open.text, line, grips: open.grips, step, moved: line.left - before.left, look: open.look, card: open.card }))
  // Its words keep clear of the line's + and grip: they were drawn touching the note's last word, “A note in the
  // margin[+ ⠿] 2”, squeezed between the note and the line number (17 Dec frames).
  const gripRoom = await h.evaluate((sel) => {
    const ed = document.querySelector(sel); const content = ed.parentElement
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)] }
    return { content: r(content), words: Math.round(ed.getBoundingClientRect().left + parseFloat(getComputedStyle(ed).paddingLeft)), lines: r(content.closest('.haligtree-editor-wrapper')?.querySelector('.mf-lines')), handle: r([...document.querySelectorAll('.tiptap-drag-handle')].find((one) => one.getBoundingClientRect().width)), note: r(ed.querySelector('[data-margin-note] .mf-margin-text')), extra: getComputedStyle(ed).getPropertyValue('--mf-lines-extra') }
  }, sel)
  const clear = open.grips.length ? Math.min(...open.grips.map((g) => g.left)) - (open.text?.right ?? 0) : null
  check('margin: a note open beside its line keeps 8px or more clear of the line\'s + and grip', clear !== null && clear >= 8, JSON.stringify({ clear, room: gripRoom }))
  // Written, then ⌘Z twice from inside it: the words go, then the note.
  await h.locator(`${sel} [data-margin-note] .mf-margin-text`).click(); await wait(150)
  await type('pencil'); await wait(200)
  await h.keyboard.press('Meta+z'); await wait(200)
  await h.keyboard.press('Meta+z'); await wait(400)
  const undone = await marginRead()
  check('margin: a note made and written in, ⌘Z twice: gone, nothing kept on the line', !undone.note && undone.attr === null, JSON.stringify(undone))
  // Written and left with ↵, then ⌘Z in the note: the note comes off, one step, as any edit does.
  await h.evaluate((sel) => document.querySelector(sel).editor.chain().focus().setTextSelection(14).run(), sel)
  await h.keyboard.press('Meta+Alt+m'); await wait(500)
  await type('kept'); await h.keyboard.press('Enter'); await wait(400)
  const kept = (await marginRead()).attr
  await h.keyboard.press('Meta+z'); await wait(400)
  const offAgain = await marginRead()
  check('margin: a written note left with ↵ is kept, and one ⌘Z in the note takes it off', kept === 'kept' && offAgain.attr === null && !offAgain.note, JSON.stringify({ kept, after: offAgain }))
  // Tab in a note: done, the caret back in the line it stands beside. Left to the browser, Tab went to the next thing
  // that takes the keyboard, the links under the page (the owner, 16 Dec: "why does tabbing jump me to the footer?").
  await h.evaluate((sel) => document.querySelector(sel).editor.chain().focus().setTextSelection(14).run(), sel)
  await h.keyboard.press('Meta+Alt+m'); await wait(500)
  await type('tabbed'); await h.keyboard.press('Tab'); await wait(400)
  const tabbed = await h.evaluate((sel) => {
    const ed = document.querySelector(sel), at = document.activeElement
    return { inPage: at === ed, at: `${at?.tagName ?? ''}.${String(at?.className ?? '').slice(0, 40)}`, kept: window.__noteOn(ed.editor.state.doc.child(1)), caret: ed.editor.state.selection.$from.parent.textContent }
  }, sel)
  check('margin: Tab in a note keeps its words and puts the caret back in its line, the keyboard still in the page', tabbed.inPage && tabbed.kept === 'tabbed' && tabbed.caret === 'The line with a note.', JSON.stringify(tabbed))
  // ↵ at the end of a noted line: the new line is bare, the note stays beside the line it was written for (the new
  // line wore a copy of the same note, 16 Dec).
  await h.keyboard.press('End'); await h.keyboard.press('Enter'); await wait(300)
  const split = await h.evaluate((sel) => { const doc = document.querySelector(sel).editor.state.doc; return { first: window.__noteOn(doc.child(1)), next: window.__noteOn(doc.child(2)), notes: document.querySelectorAll(`${sel} [data-margin-note]`).length } }, sel)
  check('margin: ↵ after a noted line makes a bare line, the note kept once, beside its own line', split.first === 'tabbed' && split.next === null && split.notes === 1, JSON.stringify(split))
  await h.keyboard.press('Meta+z'); await wait(300)
  await h.keyboard.press('Meta+z'); await wait(300)

  // The margin as each of its people uses it (the owner, 16 Dec: "YOU KNOW WHO WE ARE BUILDING THE APP FOR, surely you
  // can guess things they will naturally expect here"): the everyday writer on ⌘Z and the arrows, the person who writes
  // beside a quote or the third item of a list, the one who joins two noted lines, the one in quick capture's box, and
  // the Vim user. Ways into a note walked here: a click in the room beside a line, a quote and a list item; a click on
  // a kept note's words; ⌥⌘M in a note's page and in quick capture's box. Looks: the room beside a wide page (1830),
  // the card where there is none (the box); Vim off and on. A note being written is the app's one editor
  // (extensions/words-field.ts); it was a bare field the page's keys never reached.
  const setDoc = async (content) => { await h.evaluate(([sel, content]) => document.querySelector(sel).editor.commands.setContent({ type: 'doc', content }), [sel, content]); await wait(400) }
  const noteState = (page = h, at = sel) => page.evaluate((sel) => {
    const ed = document.querySelector(sel)
    const active = document.activeElement
    const field = active?.closest?.('[data-words-field]') ?? null
    const inner = field?.querySelector('.tiptap.ProseMirror') ?? null
    const notes = []
    let caption = null
    const ids = new Set()
    ed.editor.state.doc.descendants((node) => { if (node.attrs.margin) notes.push(node.attrs.margin); if (node.attrs.caption) caption = node.attrs.caption; for (const m of node.marks) if (m.type.name === 'marginNote' && !ids.has(m.attrs.id)) (ids.add(m.attrs.id), notes.push(m.attrs.margin)) })
    const pill = [...document.querySelectorAll('[data-vim-status]')].find((one) => one.getBoundingClientRect().width > 0)
    return {
      inNote: !!field?.closest('[data-margin-note]'),
      inCaption: !!field?.closest('.mf-caption'),
      inPage: active === ed,
      typed: inner?.editor ? inner.editor.state.doc.textBetween(0, inner.editor.state.doc.content.size, '\n') : null,
      mode: inner?.getAttribute('data-vim-mode') ?? null,
      pageMode: ed.getAttribute('data-vim-mode'),
      pill: pill?.textContent.trim() ?? null,
      notes,
      caption,
      caret: ed.editor.state.selection.$from.parent.textContent,
      on: ed.editor.state.selection.node?.type.name ?? null,
    }
  }, at)
  const lines3 = [p('Margin walk'), p('The line with a note.'), p('After it.')]

  // The everyday writer: a note written in four bursts, ⌘Z three times takes back three of them one at a time and stays
  // in the note; then ↓ on its last line steps into its line, the words left kept. (A burst is the page's own Undo
  // step: words typed without a half-second pause. ↓ and → stopped dead at the note's edge before.)
  await setDoc(lines3)
  const wline = await lineOf('The line with a note.')
  await h.mouse.click(wline.left - 140, wline.top + wline.height / 2); await wait(500)
  for (const burst of ['see', ' also', ' page', ' forty']) { await type(burst); await wait(750) }
  const mWritten = await noteState()
  await shot('margin-writer-1-written')
  const undoSteps = []
  for (let i = 0; i < 3; i++) { await h.keyboard.press('Meta+z'); await wait(250); undoSteps.push((await noteState()).typed) }
  const mUndone = await noteState()
  await shot('margin-writer-2-undone')
  await h.keyboard.press('ArrowDown'); await wait(400)
  const mStepped = await noteState()
  await shot('margin-writer-3-in-the-line')
  check('margin, the everyday writer: ⌘Z three times in a note takes back its last three bursts of words, one each, still in the note; then ↓ lands in its line with the words left kept',
    mWritten.inNote && mWritten.typed === 'see also page forty' && undoSteps.join('|') === 'see also page|see also|see' && mUndone.inNote && mStepped.inPage && mStepped.caret === 'The line with a note.' && mStepped.notes.join('|') === 'see',
    JSON.stringify({ written: mWritten.typed, steps: undoSteps, stillIn: mUndone.inNote, stepped: mStepped }))

  // The owner, 16 Dec, a quote as line 2 of “Time, given”: "notice how clicking on it seem to push content down". The
  // note's widget was the quote's first child, so the quote's first line took the 20px every later paragraph takes.
  // Every line's top is read before the click beside the block, with the note open, and with it kept: none moves.
  await setDoc([p('Margin walk'), { type: 'blockquote', content: [p('You have power over your mind, not outside events.'), p('Realize this, and you will find strength.')] }, p('A line after the quote.'), { type: 'bulletList', content: ['First item', 'Second item', 'Third item'].map((words) => ({ type: 'listItem', content: [p(words)] })) }, p('The last line.')])
  const lineTops = () => h.evaluate((sel) => [...document.querySelectorAll(`${sel} p`)].filter((one) => !one.closest('[data-margin-note]')).map((one) => [one.textContent.slice(0, 18), Math.round(one.getBoundingClientRect().top * 10) / 10]), sel)
  const movedBy = (from, to) => from.map((one, i) => ({ line: one[0], by: Math.round(((to[i]?.[1] ?? NaN) - one[1]) * 10) / 10 })).filter((one) => !(Math.abs(one.by) <= 1))
  for (const [name, tag] of [['quote', 'blockquote'], ['list', 'ul']]) {
    const box = await h.evaluate(([sel, tag]) => { const r = document.querySelector(`${sel} > ${tag}`).getBoundingClientRect(); return { left: r.left, top: r.top } }, [sel, tag])
    const was = await lineTops()
    await h.mouse.click(box.left - 140, box.top + 14); await wait(500)
    const open = await lineTops()
    const inIt = (await noteState()).inNote
    await shot(`margin-still-${name}-1-open`)
    await type(`beside the ${name}`); await h.keyboard.press('Enter'); await wait(500)
    const after = await lineTops()
    const keptAs = (await noteState()).notes
    await shot(`margin-still-${name}-2-kept`)
    // The caret in the noted line, then on the page's last line: the note stands still (the owner, 16 Dec: "why is that
    // margin note shifting horizontally depending on whether im on its corresponding line or not").
    const noteLeft = () => h.evaluate(([sel, tag]) => Math.round(document.querySelector(`${sel} > ${tag} [data-margin-note]`)?.getBoundingClientRect().left * 10) / 10, [sel, tag])
    // The caret's line has its band with Vim on, as the owner writes.
    const vim = (on) => h.evaluate(([sel, on]) => { document.querySelector(sel).editor.commands.setVimMode(on) }, [sel, on])
    await vim(true); await wait(300)
    const onLine = await h.evaluate(([sel, tag]) => { const lit = document.querySelector(`${sel} .vim-cursor-line`); return { at: !!lit?.closest(tag) } }, [sel, tag])
    const noteOn = await noteLeft()
    const last = await lineOf('The last line.')
    await h.mouse.click(last.left + 20, last.top + last.height / 2); await wait(400)
    const noteOff = await noteLeft()
    await vim(false); await wait(200)
    check(`margin: the note beside a ${name} stands still as the caret leaves its line`, onLine.at && Math.abs(noteOn - noteOff) <= 0.5, JSON.stringify({ caretInIt: onLine.at, on: noteOn, off: noteOff }))
    check(`margin: a note opened beside a ${name}, written and kept: no line of the page moves by more than 1px`,
      inIt && keptAs.includes(`beside the ${name}`) && was.length === open.length && was.length === after.length && !movedBy(was, open).length && !movedBy(was, after).length,
      JSON.stringify({ inNote: inIt, kept: keptAs, movedOpen: movedBy(was, open), movedKept: movedBy(was, after), lines: was.length }))
  }

  // Two noted lines joined, as a writer tidying two thoughts into one does: each note written by a click beside its
  // line, then ⌫ at the start of the second line. One line, and both notes on show, the second under the first: the
  // second line's note was dropped without a word. Each note is tied to its own first word (since 18 Dec), so the
  // joined line holds two notes, each still on its word, not one note of two lines.
  await setDoc([p('Margin walk'), p('First thought.'), p('Second thought.'), p('After them.')])
  for (const [words, note] of [['First thought.', 'from Seneca'], ['Second thought.', 'check the date']]) {
    const at = await lineOf(words)
    await h.mouse.click(at.left - 140, at.top + at.height / 2); await wait(450)
    await type(note); await h.keyboard.press('Enter'); await wait(400)
  }
  await shot('margin-join-1-two-notes')
  await h.keyboard.press('Meta+ArrowLeft'); await wait(150)
  await h.keyboard.press('Backspace'); await wait(500)
  const joined = await h.evaluate((sel) => {
    const ed = document.querySelector(sel)
    const lines = []
    ed.editor.state.doc.forEach((node) => {
      const notes = []
      node.descendants((n) => { for (const k of n.marks) if (k.type.name === 'marginNote' && !notes.includes(k.attrs.margin)) notes.push(k.attrs.margin) })
      lines.push([node.textContent, notes.join('|')])
    })
    const shown = [...ed.querySelectorAll('[data-margin-note] .mf-margin-text')].filter((one) => one.offsetParent)
    return { lines, shown: shown.map((one) => one.textContent), tops: shown.map((one) => Math.round(one.getBoundingClientRect().top)) }
  }, sel)
  await shot('margin-join-2-joined')
  check('margin: two noted lines joined with ⌫ at the start of the second are one line with both notes on show, the second under the first',
    joined.lines.length === 3 && joined.lines[1][0] === 'First thought.Second thought.' && joined.lines[1][1] === 'from Seneca|check the date' && joined.shown.join('|') === 'from Seneca|check the date' && joined.tops[1] > joined.tops[0],
    JSON.stringify(joined))
  // The joined line cut in two again where it was joined (↵ there), then pushed down a line (↵ at its very start):
  // each note goes with its own words, so each half takes its own note back, none worn twice, and pushed down, the
  // note goes down with the line's first words, not left beside the empty line. (↵ inside a noted line gave both
  // halves the note; ↵ at its start left the note beside a blank line.)
  await h.keyboard.press('Enter'); await wait(400)
  const pages = () => h.evaluate((sel) => { const lines = []; document.querySelector(sel).editor.state.doc.forEach((node) => lines.push([node.textContent, window.__noteOn(node)])); return lines }, sel)
  const cut = await pages()
  // At a person's pace: ↑ is the browser's own move, read back a moment later; ⌘← pressed in the same millisecond
  // read the line from before it.
  const caretLine = () => h.evaluate((sel) => { const ed = document.querySelector(sel).editor; return ed.state.selection.$from.parent.textContent }, sel)
  const startedOn = await caretLine()
  await h.keyboard.press('ArrowUp'); await wait(80); const upOn = await caretLine(); await h.keyboard.press('Meta+ArrowLeft'); await wait(80); const homeAt = await h.evaluate((sel) => { const s = document.querySelector(sel).editor.state.selection; return [s.$from.parent.textContent, s.$from.parentOffset, s.from] }, sel); await h.keyboard.press('Enter'); await wait(400)
  const pushed = await pages()
  await shot('margin-join-3-cut-and-pushed')
  check('margin: ↵ where two noted lines were joined gives each half its own note back; ↵ at the very start of a noted line takes the note down with its words',
    cut.map((one) => one.join('=')).join('|') === 'Margin walk=|First thought.=from Seneca|Second thought.=check the date|After them.=' && pushed.map((one) => one.join('=')).join('|') === 'Margin walk=|=|First thought.=from Seneca|Second thought.=check the date|After them.=',
    JSON.stringify({ startedOn, upOn, homeAt, cut, pushed }))

  // A power user on keys: ↑ all the way up a page and ↓ all the way back, across a folded heading, a callout, a table,
  // code and a noted line; then the same with Vim on, by k and j. Each run is walked on the same lines before the note
  // is written and after, and must go line for line the same way, the caret's column within one letter (10px). ↑ at the
  // start of a noted line went two lines up (19 Dec); the page's own move there must leave every other block's move to
  // it as it was.
  {
    const long = (words) => `${words}, long enough to reach past the caret.`
    const cell = (words) => ({ type: 'tableCell', content: [p(words)] })
    const rows = [p(long('A plain line at the top')), { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: long('A heading folded away') }] }, p(long('A line folded under it')),
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: long('A heading in sight') }] }, p(long('The noted line')), { type: 'callout', content: [p(long('A line in a callout'))] },
      { type: 'table', content: [{ type: 'tableRow', content: [cell('A cell on the left side'), cell('A cell on the right side')] }, { type: 'tableRow', content: [cell('A lower cell on the left'), cell('A lower cell on the right')] }] },
      { type: 'codeBlock', content: [{ type: 'text', text: 'const line = "a line of code, long enough to reach past"' }] }, p(long('A plain line under the code')), p(long('The line the caret starts on'))]
    await setDoc([p('Margin walk'), ...rows])
    const isFolded = () => h.evaluate((sel) => !!document.querySelector(`${sel} .mf-fold-hidden`), sel)
    // Folded by its own arrow, as a person folds it, before each walk: every walk starts from the same page.
    const foldIt = async () => {
      if (await isFolded()) return
      await h.locator(`${sel} h2`, { hasText: 'A heading folded away' }).first().hover(); await wait(200)
      await h.locator(`${sel} h2`, { hasText: 'A heading folded away' }).locator('.mf-fold').first().click({ timeout: 3000 }).catch(() => {}); await wait(300)
    }
    await foldIt()
    const folded = await isFolded()
    const caret = () => h.evaluate((sel) => { const view = document.querySelector(sel).editor.view; const { head, $head } = view.state.selection; return [$head.parent.textContent.slice(0, 18), Math.round(view.coordsAtPos(head, head === $head.start() ? 1 : -1).left)] }, sel)
    const vimOn = (on) => h.evaluate(([sel, on]) => { document.querySelector(sel).editor.commands.setVimMode(on) }, [sel, on])
    const opened = []
    const walk = async (vim) => {
      await foldIt()
      const start = await lineOf(long('The line the caret starts on'))
      await h.mouse.click(start.left + 180, start.top + start.height / 2); await wait(250)
      if (vim) { await vimOn(true); await wait(250) }
      const seen = [await caret()]
      for (const key of [...Array(12).fill(vim ? 'k' : 'ArrowUp'), ...Array(12).fill(vim ? 'j' : 'ArrowDown')]) { await h.keyboard.press(key); await wait(90); seen.push(await caret()) }
      if (vim) { await vimOn(false); await wait(200) }
      // Stepping across a folded heading never opens it: the arrows step over it, and so must k and j.
      if (!(await isFolded())) opened.push(`${vim ? 'vim' : 'keys'} walk ${opened.length + 1}`)
      return seen
    }
    const bare = { keys: await walk(false), vim: await walk(true) }
    const noted = await lineOf(long('The noted line'))
    await h.mouse.click(noted.left - 140, noted.top + noted.height / 2); await wait(450)
    await type('a note to step through'); await h.keyboard.press('Enter'); await wait(400)
    const withNote = { keys: await walk(false), vim: await walk(true) }
    for (const how of ['keys', 'vim']) {
      const a = bare[how], b = withNote[how]
      const differ = a.map((one, i) => ({ step: i, without: one, with: b[i] })).filter((one) => one.without[0] !== one.with?.[0] || !(Math.abs(one.without[1] - one.with?.[1]) <= 10))
      const reached = new Set(b.map((one) => one[0])).size
      check(`margin, the power user on keys (${how === 'keys' ? '↑ and ↓' : 'Vim, k and j'}): up a page across a folded heading, a callout, a table, code and a noted line and back down goes line for line as it does with no note, the caret's column within one letter`,
        folded && !opened.length && b.length === 25 && reached >= 8 && !differ.length, JSON.stringify({ folded, opened, reached, differ: differ.slice(0, 4), withNote: b.map((one) => one.join('@')) }))
    }
  }

  // A list: the pointer beside its third item says a note can be written there, and a click writes it for that item,
  // level with it in the margin's one column. A list took one note, drawn beside its first item wherever it was clicked.
  await setDoc([p('Margin walk'), { type: 'bulletList', content: ['Bread', 'Olives', 'Cheese', 'Figs', 'Wine'].map((words) => ({ type: 'listItem', content: [p(words)] })) }, p('After the list.')])
  const third = await h.evaluate((sel) => { const list = document.querySelector(`${sel} > ul`); const r = list.children[2].getBoundingClientRect(); return { left: list.getBoundingClientRect().left, top: r.top, height: r.height } }, sel)
  await h.mouse.move(third.left - 140, third.top + third.height / 2); await wait(400)
  const listCue = (await marginRead()).cue
  await shot('margin-list-1-hint')
  await h.mouse.click(third.left - 140, third.top + third.height / 2); await wait(500)
  await type('the good kind'); await wait(150)
  await shot('margin-list-2-writing')
  await h.keyboard.press('Enter'); await wait(500)
  const listed = await h.evaluate((sel) => {
    const ed = document.querySelector(sel)
    const items = []
    ed.editor.state.doc.child(1).forEach((item) => items.push(window.__noteOn(item)))
    const r = ed.querySelector('[data-margin-note] .mf-margin-text')?.getBoundingClientRect()
    return { items, list: ed.editor.state.doc.child(1).attrs.margin ?? null, note: r ? { top: Math.round(r.top), right: Math.round(r.right) } : null, tops: [...ed.querySelectorAll(':scope > ul > li')].map((one) => Math.round(one.getBoundingClientRect().top)), caret: ed.editor.state.selection.$from.parent.textContent }
  }, sel)
  await shot('margin-list-3-kept')
  check('margin: the pointer beside a list’s third item offers a note there, and a click writes it for that item: level with the third item (within 6px), in the hint’s own column and not set in by the list (within 12px), the caret back in that item',
    !!listCue && Math.abs(listCue.top - third.top) <= 6 && listed.items.map((one) => one ?? '').join('|') === '||the good kind||' && listed.list === null && !!listed.note && Math.abs(listed.note.top - listed.tops[2]) <= 6 && Math.abs(listed.note.right - listCue.right) <= 12 && listed.caret === 'Cheese',
    JSON.stringify({ cue: listCue, third, listed }))

  // Outside a note's page: the Day page's writing draws notes too, so ⌥⌘M starts one there. It has no room beside its
  // words, so the note opens as its card; ↵ keeps the words and puts the caret back in the line. (The key, the grip's
  // “Margin note” and the “/” item worked only in a note's page; a kept note showed here and none could be started.)
  await c.go('day')
  const daySel = '[data-day-write] .tiptap.ProseMirror:not(.is-line):not(.is-plain)'
  await h.locator(daySel).first().click(); await wait(400)
  await h.keyboard.press('Meta+ArrowDown'); await h.keyboard.press('Enter'); await wait(200)
  await type('Walked to the river.'); await wait(200)
  await h.keyboard.press('Meta+Alt+m'); await wait(600)
  const dayOpen = await noteState(h, daySel)
  const dayCard = await h.evaluate((sel) => {
    const note = document.querySelector(`${sel} [data-margin-note][data-writing]`)
    const r = note?.querySelector('.mf-margin-text')?.getBoundingClientRect()
    // Whole: nothing round the card (the editor cuts off what passes its sides) starts to the right of its left edge.
    let cut = 0
    for (let up = note?.parentElement; r && up; up = up.parentElement) if (getComputedStyle(up).overflowX !== 'visible') cut = Math.max(cut, Math.round(up.getBoundingClientRect().left - r.left))
    const empty = note?.querySelector('.is-empty')
    // Under its line, none of it over the line's letters or their tails.
    const under = r ? Math.round(r.top - note.closest('p').getBoundingClientRect().bottom) : null
    return { cut, under, asks: empty ? getComputedStyle(empty, '::before').content : null, card: !!note?.hasAttribute('data-open'), box: r ? { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) } : null, seen: !!r && r.width > 40 && r.height > 10 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }
  }, daySel)
  await shot('margin-day-0-open')
  check('margin, on the Day page: the note’s card is whole, under its line and over none of its letters, none of it cut at the words’ edge, and asks for a note, not the day’s own question', dayCard.cut <= 0 && dayCard.under >= 0 && /A note in the margin/.test(dayCard.asks ?? ''), JSON.stringify(dayCard))
  await type('for tomorrow'); await wait(150)
  await shot('margin-day-1-writing')
  await h.keyboard.press('Enter'); await wait(500)
  const dayKept = await noteState(h, daySel)
  const dayMark = await h.evaluate((sel) => { const r = document.querySelector(`${sel} .mf-margin-mark`)?.getBoundingClientRect(); return !!r && !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.mf-margin-mark') }, daySel)
  await shot('margin-day-2-kept')
  check('margin, outside a note’s page: ⌥⌘M on a line of the Day page opens its note where it can be seen and written in, and ↵ keeps the words with the caret back in the line and the note’s mark in sight beside it',
    dayOpen.inNote && dayCard.seen && dayMark && dayKept.inPage && dayKept.notes.includes('for tomorrow') && dayKept.caret === 'Walked to the river.',
    JSON.stringify({ inNote: dayOpen.inNote, card: dayCard, mark: dayMark, kept: { inPage: dayKept.inPage, notes: dayKept.notes, caret: dayKept.caret } }))
  // The day is left as it was found: the note and the line taken back.
  for (let i = 0; i < 3; i++) { await h.keyboard.press('Meta+z'); await wait(200) }
  // Back by Writing, as a person goes: the Day page's own list stands where Writing's rows are.
  await c.go('articles')
  await h.locator(`[data-side-row][data-side-thing="${id}"]`).first().click(); await wait(1500)


  // The Vim user (the owner, 16 Dec: "also dont know why vim does not work there", a note reading "hey jdueajjk": every
  // key after "hey" was typed as a letter). “Vim keys” turned on in Settings, as a person does.
  const vimKeys = async (on) => {
    await c.go('settings')
    await h.locator('input[placeholder="Search…"]').fill('Vim keys'); await wait(400)
    const row = h.locator('[data-setting-title="Vim keys"]').first()
    await row.scrollIntoViewIfNeeded()
    const one = row.locator('[role="switch"]').first()
    if ((await one.getAttribute('aria-checked')) !== String(on)) await one.click()
    await wait(400)
    await h.locator(`[data-side-row][data-side-thing="${id}"]`).first().click(); await wait(1500)
  }
  await vimKeys(true)
  await setDoc(lines3)
  const vline = await lineOf('The line with a note.')
  await h.mouse.click(vline.left - 140, vline.top + vline.height / 2); await wait(500)
  const vOpen = await noteState()
  await shot('margin-vim-1-open')
  await type('hey'); await wait(200)
  const vTyped = await noteState()
  await shot('margin-vim-2-typed')
  await h.keyboard.press('Escape')
  // The second after Esc, a frame every 50 ms round the note and its line, to be read by eye: the block caret comes
  // on the note's last letter, nothing jumps, the pill turns to Normal.
  const vRound = { x: Math.max(0, vline.left - 320), y: Math.max(0, vline.top - 80), width: 900, height: 240 }
  for (let i = 0; shots && i < 20; i++) { await h.screenshot({ path: `${shots}/walk-margin-vim-esc-${String(i).padStart(2, '0')}.png`, clip: vRound }); await wait(50) }
  await wait(300)
  const vNormal = await noteState()
  await shot('margin-vim-3-normal')
  await h.keyboard.press('0'); await h.keyboard.press('x'); await wait(200)
  const vCut = await noteState()
  // The keys of the owner's picture that move: in normal mode none of them is typed into the note.
  for (const key of ['l', 'h', 'k', 'e', 'b']) await h.keyboard.press(key)
  await wait(200)
  const vMoved = await noteState()
  await shot('margin-vim-4-cut')
  await h.keyboard.press('Escape'); await wait(500)
  const vOut = await noteState()
  await shot('margin-vim-5-left')
  check('margin, Vim on: a click beside a line opens its note in insert mode; “hey”, Esc is normal mode inside the note (no mode word, Normal being the one you rest in), 0 then x take the “h”, l h k e b move and type nothing; Esc again leaves with “ey” kept, the caret back in its line, the page in normal mode',
    vOpen.inNote && vOpen.mode === 'insert' && vTyped.typed === 'hey' && vNormal.inNote && vNormal.mode === 'normal' && !vNormal.pill && vCut.typed === 'ey' && vMoved.typed === 'ey' && vMoved.inNote && vOut.inPage && vOut.notes.join('|') === 'ey' && vOut.caret === 'The line with a note.' && vOut.pageMode === 'normal',
    JSON.stringify({ open: vOpen, typed: vTyped.typed, normal: vNormal, cut: vCut.typed, moved: vMoved.typed, out: vOut }))
  // A picture's caption, with Vim on and the page resting in Normal, under a centred picture (the owner, 17 Dec:
  // "honestly captions were ruined they were fine before ... they were always justified left ... now they just feel
  // funny, the cursor is block"). It is its own plain field, not the margin note's small editor: clicked, it types at
  // once with the thin caret, “ hey” goes in as letters, its words start at the picture's left edge, and Esc leaves it
  // kept with the picture picked.
  await setDoc([p('Caption walk'), { type: 'image', attrs: { src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGOoiLI5sWUaAAnfAyHNeQadAAAAAElFTkSuQmCC', caption: 'The Forum', width: '320px', align: 'center' } }, p('After the picture.')])
  await wait(1200)
  const captionState = () => h.evaluate((sel) => {
    const ed = document.querySelector(sel)
    const at = document.activeElement
    const field = ed.querySelector('.mf-caption-text')
    const img = ed.querySelector('img')
    const words = field?.firstChild?.nodeType === 3 ? field.firstChild : null
    const range = words ? document.createRange() : null
    if (range) { range.setStart(words, 0); range.setEnd(words, 1) }
    let caption = null
    ed.editor.state.doc.descendants((node) => void (node.attrs.caption && (caption = node.attrs.caption)))
    return {
      inCaption: !!at?.classList.contains('mf-caption-text'),
      inPage: at === ed,
      caretShape: at ? getComputedStyle(at).caretShape : null,
      caretColor: at ? getComputedStyle(at).caretColor : null,
      align: field ? getComputedStyle(field).textAlign : null,
      letter: range ? Math.round(range.getBoundingClientRect().left) : null,
      picture: img ? Math.round(img.getBoundingClientRect().left) : null,
      // The boxes behind the two numbers above, to say which one stands off: the picture's width, padding and border,
      // and the caption's own left and width.
      boxes: img && field ? { img: [Math.round(img.getBoundingClientRect().width), getComputedStyle(img).padding, getComputedStyle(img).borderLeftWidth, img.naturalWidth], cap: [Math.round(field.parentElement.getBoundingClientRect().left), Math.round(field.parentElement.getBoundingClientRect().width), getComputedStyle(field).paddingLeft] } : null,
      typed: field?.textContent ?? null,
      caption,
      pageMode: ed.getAttribute('data-vim-mode'),
      on: ed.editor.state.selection.node?.type.name ?? null,
    }
  }, sel)
  const cBefore = await captionState()
  await h.locator(`${sel} .mf-caption-text`).first().click(); await wait(500)
  const cOpen = await captionState()
  await h.keyboard.press('End'); await type(' hey'); await wait(200)
  const cTyped = await captionState()
  await shot('caption-vim-1-typed')
  await h.keyboard.press('Escape'); await wait(500)
  const cOut = await captionState()
  await shot('caption-vim-2-left')
  check('a caption, Vim on and the page in Normal: clicked, its own field types at once with the thin caret, “ hey” goes in as letters, its words start at the centred picture’s left edge, and Esc leaves it kept with the picture picked',
    cBefore.pageMode === 'normal' && cOpen.inCaption && cOpen.caretShape !== 'block' && cOpen.caretColor !== 'rgba(0, 0, 0, 0)' && /^(left|start)$/.test(cOpen.align ?? '') && cOpen.letter != null && cOpen.picture != null && Math.abs(cOpen.letter - cOpen.picture) <= 2 && cTyped.typed === 'The Forum hey' && cOut.inPage && cOut.caption === 'The Forum hey' && cOut.on === 'image' && cOut.letter != null && Math.abs(cOut.letter - cOut.picture) <= 2,
    JSON.stringify({ before: cBefore.pageMode, open: cOpen, typed: cTyped.typed, out: cOut }))
  await vimKeys(false)

  await c.size(1280, 900); await wait(400)
  // An everyday user pastes a tall picture (a book cover, a phone screenshot) into a plain note: under Settings'
  // "Pictures in notes: Full width", the default, it is as wide as the note's words, however tall (the owner, 20 Dec:
  // "despite settings saying full width is the default, when i drop an image its not": a cover sat at 60%).
  await fresh('A tall cover.')
  const tall = await h.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 2800 }); const g = c.getContext('2d')
    g.fillStyle = '#5a7'; g.fillRect(0, 0, 1200, 2800)
    const blob = await new Promise((done) => c.toBlob(done, 'image/png'))
    return [...new Uint8Array(await blob.arrayBuffer())]
  })
  await pasteAs(h, { files: [{ name: 'Cover.png', type: 'image/png', bytes: tall }] }); await wait(1200)
  const cover = await h.evaluate((sel) => { const ed = document.querySelector(sel); const img = ed?.querySelector(':scope > img, img'); const line = ed?.querySelector(':scope > p'); return img && line ? { img: Math.round(img.getBoundingClientRect().width), words: Math.round(line.getBoundingClientRect().width), size: document.documentElement.dataset.pictureSize } : null }, sel)
  check('a tall picture pasted into a note is as wide as its words under "Full width"', !!cover && cover.size === 'full' && Math.abs(cover.img - cover.words) <= 2, JSON.stringify(cover))
  await shot('tall-picture-full-width')
  }
  // On the example book's own sample note, which the walk above never opens.
  if (ONLY.includes('picture')) await pictureCarry()
  check('no page errors', !c.errors.some((one) => /PAGEERROR/.test(one)), c.errors.join(' / ').slice(0, 400))
} finally {
  await c.close()
}
done()

async function slash2Safe() { await wait(200) }

/**
 * The owner, 16 Dec, eight pictures of the sample note “Mnemosyne's problem: how memory fades” while pulling its
 * painting about by the picture itself: "you've got some work to do here"; 17 Dec: "there were more than 1 issue in
 * what i gave you". A first-timer with Vim on (as the owner has it) finds the note with ⌘K, clicks into its last
 * paragraph and presses i, takes the painting by itself near its top and moves it in small steps: down over its caption, up between
 * the bulleted quotes (two fingers on the trackpad bring them into view, the picture still in hand), on up past the
 * top of the words towards the note's title, down to the foot, lets go between the row and the paragraph under it,
 * takes it back with ⌘Z; takes it again and presses Esc; takes it again and carries it out of the window. At every
 * stop the page itself is read as if it were at rest:
 *   - nothing of the page has moved since the picture was taken: no block, no caption sliding into its empty place
 *     (fault 1), no band as tall as the painting at home or where it is aimed (fault 2), nothing slid onto the row's
 *     other column (fault 4);
 *   - the one line, where the hand is, crosses no line of words (fault 3);
 *   - what is in hand is the picture the note shows, at the size it stands at, see-through enough that the line and the
 *     words under it read (the owner, 18 Dec: "make things a little more see through"), and the Mac's own drag has not
 *     begun (faults 5 and 6: main's `drag-out` is a recorder here, as a test never begins the Mac's drag);
 *   - the picture in hand never stands above the top of the note's words, over its title (fault 7);
 *   - Vim's pill (“Insert”) has stood down (fault 9);
 * and once let go: the picture is set down from where it was held, gliding, its top where the line was (fault 8),
 * nothing left on it or the page, Vim's pill back and on no words.
 * Then taken again near its foot and carried beside the last paragraph: the place follows the hand, not the picture's
 * top (the owner, 18 Dec: "if i drag the image from the bottom...nothing?"), so the upright line and “Side by side”
 * show, and letting go makes the row.
 * Then the same places are read once more for a drag the app does not draw, the Mac's own once the picture has left
 * the window and is brought back in: the `dragover` the page would hear, every 50 ms while the pointer rests, made up
 * here as qa/archive/block-carry.mjs `hear` made them (the Mac's drag cannot run off screen). There the blocks make way
 * for a room as for any block carried by its grip.
 * Seams, each a stand-in for something outside the app: the recorder for main's `drag-out`; those made-up `dragover`s;
 * and the cut-out, which the Mac's Vision makes: a see-through picture already in the note (a sticker's) is set as the
 * painting's cut-out by the editor's own command.
 */
async function pictureCarry() {
  const say = (step, made) => console.log(`PIC  ${step.padEnd(26)} ${JSON.stringify(made).slice(0, 420)}`)
  await c.size(1400, 1000); await wait(400)
  await c.electron.evaluate(({ ipcMain }) => {
    ipcMain.removeAllListeners('drag-out')
    globalThis.__outs = []
    ipcMain.on('drag-out', (_event, src, name) => globalThis.__outs.push({ src: String(src), name: String(name) }))
  })
  const outs = () => c.electron.evaluate(() => globalThis.__outs.slice())
  // Vim on, through Settings, as the owner has it: its mode's pill stands at the note's foot.
  const vim = async (on) => {
    await c.go('settings')
    await h.locator('input[placeholder="Search…"]').fill('Vim keys'); await wait(400)
    const row = h.locator('[data-setting-title="Vim keys"]').first()
    await row.scrollIntoViewIfNeeded()
    const one = row.locator('[role="switch"]').first()
    if ((await one.getAttribute('aria-checked')) !== String(on)) await one.click()
    await wait(400)
  }
  await vim(true)
  await h.keyboard.press('Meta+k'); await wait(500); await h.keyboard.type('Mnemosyne'); await wait(900)
  const row = h.locator('div[aria-label="Search"] button[data-row]', { hasText: /Mnemosyne.s problem/ }).first()
  if (await row.count()) await row.click()
  else await h.keyboard.press('Escape')
  await h.waitForFunction(() => [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].some((one) => one.checkVisibility() && one.textContent.includes('Pieria')), null, { timeout: 12000 }).catch(() => {})
  await wait(1500)

  /** The page as it stands: every block of words by its lines, the room, the line, what is in hand, the painting, the pill. */
  const read = () => h.evaluate(() => {
    const ed = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Pieria'))
    if (!ed) return null
    const box = (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height })
    const seen = (el) => getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length > 0
    const img = [...ed.querySelectorAll('img')].find((one) => /^Mnemosyne/.test(one.alt))
    // A block's words by their own lines. A note in the margin beside it, or a sticker on it, is not its words.
    const APART = '.mf-margin-note, .hg-sticker-host'
    const linesOf = (el) => {
      const lines = []
      let said = ''
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(), n = 0; node && n < 200; node = walker.nextNode(), n++) {
        if (!node.textContent.trim() || node.parentElement.closest(APART)) continue
        said += node.textContent
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const r of range.getClientRects()) if (r.width > 3 && r.height > 3) lines.push(box(r))
      }
      return { words: said.trim().slice(0, 24), lines }
    }
    // What stands in the page outside its blocks (the offer under the last line) is words too, by its whole box; the
    // mode's pill is read on its own below.
    const widgets = [...ed.children].filter((el) => el.getAttribute('contenteditable') === 'false' && !el.matches('img') && !el.querySelector('.tiptap-word-count') && el.textContent.trim() && seen(el))
    const blocks = [...ed.querySelectorAll('p, h1, h2, h3, h4, h5, h6')].filter((el) => seen(el) && !el.closest(APART) && !widgets.some((one) => one.contains(el))).map(linesOf)
      .concat(widgets.map((el) => ({ words: `[${el.textContent.trim().slice(0, 22)}]`, lines: [box(el.getBoundingClientRect())] })))
      .filter((one) => one.lines.length && one.words)
    let scroller = ed.parentElement
    while (scroller && !(/(auto|scroll)/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight + 1)) scroller = scroller.parentElement
    const view = scroller ? scroller.getBoundingClientRect() : { top: 0, bottom: innerHeight }
    const line = document.querySelector('[data-drop-line]')
    const room = document.querySelector('body > [data-drop-room], body > [data-own-room]')
    const hand = document.querySelector('[data-carried-picture]')
    // The mode's pill stands under the page, beside the editor (components/count/word-count.tsx), not in it.
    const pill = ed.closest('[data-document]')?.querySelector('.tiptap-word-count')
    // The note's picture and what holds it: the landing glides the block that holds the picture.
    const motion = (el) => { let n = 0; for (let at = el; at && at !== ed; at = at.parentElement) n += at.getAnimations().length; return n }
    const look = img ? getComputedStyle(img) : null
    const outline = []
    ed.editor.state.doc.forEach((node) => {
      if (node.type.name !== 'columns') return void outline.push(node.type.name === 'image' ? 'PICTURE' : `${node.type.name}:${node.textContent.slice(0, 8)}`)
      const columns = []
      node.forEach((column) => { const names = []; column.forEach((one) => names.push(one.type.name === 'image' ? 'PICTURE' : one.type.name)); columns.push(names.join(',')) })
      outline.push(`columns(${columns.join(' | ')})`)
    })
    return {
      blocks, outline: outline.join(' / '), edTop: ed.getBoundingClientRect().top, viewTop: view.top,
      // Well inside the page: its top and foot scroll it while something is held near them.
      safe: { top: view.top + 120, bottom: view.bottom - 120 },
      line: line ? { ...box(line.getBoundingClientRect()), shown: Number(getComputedStyle(line).opacity) } : null,
      room: room ? { ...box(room.getBoundingClientRect()), own: room.hasAttribute('data-own-room'), shown: Number(getComputedStyle(room).opacity) } : null,
      // How solid it is drawn: the painting's own strength, inside its holder.
      hand: hand ? { ...box(hand.getBoundingClientRect()), wide: hand.offsetWidth, tall: hand.offsetHeight, src: hand.querySelector('img')?.getAttribute('src') ?? '', shown: Number(getComputedStyle(hand.firstElementChild ?? hand).opacity) } : null,
      upright: [...document.querySelectorAll('[data-drop-line^="beside:"]')].map((one) => ({ ...box(one.getBoundingClientRect()), how: one.getAttribute('data-drop-line'), shown: Number(getComputedStyle(one).opacity) }))[0] ?? null,
      said: document.querySelector('[data-drag-label]')?.textContent.trim() ?? null,
      lastWords: (() => { const one = [...ed.querySelectorAll(':scope > p')].find((el) => /^He wrote/.test(el.textContent)); return one ? box(one.getBoundingClientRect()) : null })(),
      picture: img ? { ...box(img.getBoundingClientRect()), wide: img.offsetWidth, tall: img.offsetHeight, hidden: look.visibility === 'hidden', src: img.getAttribute('src') ?? '', on: [look.transform, look.translate, look.scale].filter((one) => one && one !== 'none').join(' '), moving: motion(img), inColumn: !!img.closest('.mf-column'), asked: parseFloat(img.style.width) || 0 } : null,
      column: img?.closest('.mf-column') ? box(img.closest('.mf-column').getBoundingClientRect()) : null,
      pill: pill ? { ...box(pill.getBoundingClientRect()), words: pill.textContent.trim(), shown: Number(getComputedStyle(pill).opacity) } : null,
      left: { marks: ed.querySelectorAll('[data-carried], [data-carry-piece], [data-carry-held]').length, slid: [...ed.querySelectorAll('[style*="transform"]')].filter((el) => el.style.transform && el.style.transform !== 'none' && !el.closest(APART)).length, carrying: document.documentElement.hasAttribute('data-block-carry'), landing: document.documentElement.hasAttribute('data-block-landing') },
      viewer: !!document.querySelector('.mf-look'),
    }
  })
  const meets = (a, b, wide = 3, tall = 3) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > wide && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > tall
  /** Blocks of words drawn on top of each other. */
  const overlaps = (s) => {
    const found = []
    for (let i = 0; i < s.blocks.length; i++) for (let j = i + 1; j < s.blocks.length; j++) {
      if (s.blocks[i].lines.some((a) => s.blocks[j].lines.some((b) => meets(a, b)))) found.push(`“${s.blocks[i].words}” over “${s.blocks[j].words}”`)
    }
    return found
  }
  /** The blocks whose words the line runs through, and those the room stands over, once each is drawn. */
  const struck = (s) => (!s.line || s.line.shown < 0.5 ? [] : s.blocks.filter((one) => one.lines.some((l) => meets(s.line, l, 4, 0.5))).map((one) => one.words))
  const covered = (s) => (!s.room || s.room.own || s.room.shown < 0.5 ? [] : s.blocks.filter((one) => one.lines.some((l) => meets(s.room, l))).map((one) => one.words))
  const block = (s, starts) => {
    const one = s.blocks.find((each) => starts.test(each.words))
    return one ? { top: Math.min(...one.lines.map((l) => l.top)), bottom: Math.max(...one.lines.map((l) => l.bottom)) } : null
  }
  /** Each block's first line, from the note's own top: the same at rest and mid-carry wherever the note is scrolled. */
  const tops = (s) => Object.fromEntries(s.blocks.filter((one) => !one.words.startsWith('[')).map((one) => [one.words, Math.round((one.lines[0].top - s.edTop) * 10) / 10]))
  /** The blocks that have moved between two looks. */
  const moving = (a, b) => { const [was, now] = [tops(a), tops(b)]; return Object.keys(now).filter((key) => key in was && Math.abs(now[key] - was[key]) > 0.6).map((key) => `“${key}” ${was[key]} → ${now[key]}`) }
  const NAMED = { quote1: /^.?Left to itself/, quote2: /^.?Facts crammed/, quote3: /^.?People in whom/, caption: /^painting, 1881/, beside: /^The forgetting curve/, keep: /^What I keep/, after: /^He wrote/ }

  // Into the note's last paragraph and i, so the note has the keys and Vim's word stands at its foot: Normal, the mode
  // you rest in, says nothing (the owner, 16 Dec), Insert does.
  await h.locator('.tiptap.ProseMirror.haligtree-editor p', { hasText: /^He wrote/ }).first().click().catch(() => {})
  await wait(400); await h.keyboard.press('i'); await wait(600)
  const start = await read()
  // Where each block lies at rest, from the note's top. A place is aimed at where its block lies, as nothing moves.
  const home = start ? Object.fromEntries(Object.entries(NAMED).map(([name, starts]) => { const at = block(start, starts); return [name, at && { top: at.top - start.edTop, bottom: at.bottom - start.edTop }] })) : {}
  if (!start?.picture || !start.column || Object.values(home).some((one) => !one)) return void check(`picture: the sample note “Mnemosyne's problem” is open, its painting in a column, its quotes and paragraphs found`, false, JSON.stringify({ open: !!start, picture: start?.picture ?? null, home }))
  const base = new Set(overlaps(start))
  const before = start.outline
  const x = start.column.left + start.column.width / 2
  say('at rest', { outline: before, picture: [start.picture.wide, start.picture.tall], column: Math.round(start.column.width), pill: start.pill })
  check('picture: at rest the painting stands in the left column of its row, its caption under it, Vim\'s “Insert” at the foot', /columns\(PICTURE,paragraph \| /.test(before) && /Insert/.test(start.pill?.words ?? '') && start.pill.shown > 0.5, JSON.stringify({ before, pill: start.pill }))

  /** Two fingers on the trackpad until the place is well inside the page, away from the edges that scroll it. */
  const bring = async (name, part) => {
    let s = await read()
    let last = null
    for (let turn = 0; turn < 5; turn++) {
      const at = name === 'picture' ? { top: s.picture.top - s.edTop, bottom: s.picture.bottom - s.edTop } : home[name]
      const y = s.edTop + at.top + (at.bottom - at.top) * part
      // Inside, or as far as the note scrolls.
      if ((y > s.safe.top && y < s.safe.bottom) || (last !== null && Math.abs(last - y) < 1 && y > s.safe.top - 100 && y < s.safe.bottom + 100)) return { s, x, y, found: true }
      last = y
      await h.mouse.wheel(0, Math.round(y - (s.safe.top + s.safe.bottom) / 2)); await wait(450)
      s = await read()
    }
    return { s, x, y: 0, found: false }
  }
  /** Where the pointer holds the painting, below its top, as the last take found it. */
  let grip = 40
  /** Takes the painting by itself: pressed a little below its top (or above its foot) and moved a few pixels, as a hand does. */
  const take = async (foot = false) => {
    const mid = await read()
    await h.mouse.move(x, (mid.safe.top + mid.safe.bottom) / 2); await wait(120)
    const place = await bring('picture', foot ? 0.95 : 0.05)
    const y = foot ? place.s.picture.bottom - 30 : place.s.picture.top + 30
    await h.mouse.move(place.x, y); await wait(120)
    await h.mouse.down(); await wait(80)
    await h.mouse.move(place.x + 3, y + 3); await h.mouse.move(place.x + 6, y + 7); await h.mouse.move(place.x + 8, y + 10); await wait(350)
    const now = await read()
    if (now.hand) grip = y + 10 - now.hand.top
    return { x: place.x + 8, y: y + 10 }
  }
  /** Nothing of the page moved since the lift, no band anywhere: read against the page at rest. */
  const still = (s) => !moving(start, s).length && !s.room && s.left.slid === start.left.slid
  const stillSays = (s) => JSON.stringify({ moved: moving(start, s).slice(0, 3), room: s.room, slid: [start.left.slid, s.left.slid] })
  /**
   * One stop of the carry: the pointer brought in small steps to `part` of a block (the hand says the place, wherever
   * the picture was taken by), the page read once it should be at rest, and again.
   */
  const stop = async (name, where, part, expect) => {
    const place = await bring(where, part)
    if (!place.found) return void check(`picture, ${name}: its place is on the page`, false, where)
    await h.mouse.move(place.x, place.y, { steps: 8 }); await wait(450)
    const s = await read()
    await wait(300)
    const later = await read()
    if (shots) await h.screenshot({ path: `${shots}/pic-stop-${name.replace(/\W+/g, '-')}.png` })
    const rest = start.picture
    const over = overlaps(later).filter((one) => !base.has(one))
    const gone = await outs()
    say(name, { line: later.line && Math.round(later.line.top), hand: later.hand && [Math.round(later.hand.top), later.hand.wide, later.hand.tall], over, struck: struck(later), moved: moving(start, later), pill: later.pill?.shown })
    check(`picture, ${name}: no two blocks of words are drawn on top of each other`, !over.length, over.slice(0, 3).join(' · '))
    check(`picture, ${name}: nothing of the page has moved since the picture was taken, no band drawn at home or where it is aimed`, still(s) && still(later), stillSays(later))
    check(`picture, ${name}: the line is drawn where the hand is, and crosses no line of words`, !!later.line && later.line.shown > 0.5 && !struck(later).length, JSON.stringify({ line: later.line, struck: struck(later) }))
    check(`picture, ${name}: in hand is the painting itself, the size it stands at in the note, see-through (about 0.7) so the line and the words under it read; the Mac's drag has not begun`, !!later.hand && Math.abs(later.hand.wide - rest.wide) <= 1 && Math.abs(later.hand.tall - rest.tall) <= 1 && later.hand.src === rest.src && Math.abs(later.hand.shown - 0.7) <= 0.06 && gone.length === 0, JSON.stringify({ hand: later.hand, rest: [rest.wide, rest.tall], outs: gone }))
    // Taking the picture picks it, which may put Vim back in Normal and the pill away: either way it is not seen.
    check(`picture, ${name}: Vim's pill has stood down while the picture is carried`, !later.pill || later.pill.shown < 0.05, JSON.stringify(later.pill))
    if (expect) {
      // A block not found there is said, not thrown: the walk goes on to its other stops.
      let holds = false
      let shown = ''
      try { holds = !!expect.holds(later); shown = JSON.stringify(expect.shows(later)) } catch (error) { shown = `${shown} ${String(error)}` }
      check(`picture, ${name}: ${expect.says}`, holds, shown)
    }
    return later
  }
  /** Nothing of a carry left: no room, no line, nothing in hand, no slide on any block, the picture at its own size with nothing on it. */
  const clean = (s) => !s.room && !s.line && !s.hand && s.left.marks === start.left.marks && s.left.slid === start.left.slid && !s.left.carrying && !s.left.landing && !s.picture.hidden && s.picture.on === start.picture.on && !s.picture.moving && Math.abs(s.picture.width / s.picture.wide - start.picture.width / start.picture.wide) < 0.01
  const cleanSays = (s) => JSON.stringify({ room: s.room, line: s.line, hand: s.hand, left: s.left, picture: s.picture })
  /** The landing is over, and Vim's pill, if its mode says anything now, is back and on no words. */
  const pillBack = (s) => !s.left.landing && (!s.pill || (s.pill.shown > 0.95 && !s.blocks.some((one) => one.lines.some((l) => meets(s.pill, l, 1, 1)))))

  // 1. Taken by itself: it is in hand as itself, exactly over where it stood, and its place is left bare.
  await take()
  let s = await read()
  const first = await outs()
  if (shots) await h.screenshot({ path: `${shots}/pic-stop-taken.png` })
  check(`picture, taken by itself: it lifts into the hand as itself where it stood, the note's own out of sight, no band and no line drawn, nothing moved`,
    !!s.hand && s.picture.hidden && Math.abs(s.hand.top + s.hand.height / 2 - (s.picture.top + s.picture.height / 2)) <= 12 && Math.abs(s.hand.wide - start.picture.wide) <= 1 && s.hand.src === start.picture.src && !s.line && still(s) && first.length === 0,
    JSON.stringify({ hand: s.hand, picture: s.picture, line: s.line, moved: stillSays(s), outs: first }))
  // 2. Down over its caption: the caption stays where it is, nothing slid; the line under it, in its own column.
  await stop('over its caption', 'caption', 0.8, {
    says: 'the line is under the caption, inside its own column, clear of the words beside it',
    holds: (now) => now.line.left >= start.column.left - 8 && now.line.right <= start.column.right + 8 && now.line.top >= block(now, NAMED.caption).bottom - 1,
    shows: (now) => ({ line: now.line, caption: block(now, NAMED.caption), column: start.column }),
  })
  // 3. Up between the last two quotes: the line in the gap between them.
  await stop('between the last two quotes', 'quote3', 0.2, {
    says: 'the line stands in the gap between the two quotes',
    holds: (now) => now.line.top >= block(now, NAMED.quote2).bottom - 1 && now.line.top <= block(now, NAMED.quote3).top + 1,
    shows: (now) => ({ line: now.line, quote2: block(now, NAMED.quote2), quote3: block(now, NAMED.quote3) }),
  })
  // The three places a hand passes on its way up, every painted frame read: nothing jumps (nothing moves at all).
  let near = await bring('quote3', 0.5)
  await h.mouse.wheel(0, Math.round(near.y - (near.s.safe.top + near.s.safe.bottom) / 2)); await wait(450)
  near = await bring('quote3', 0.5)
  const spot = (name, part) => ({ x, y: near.s.edTop + home[name].top + (home[name].bottom - home[name].top) * part })
  const places = [spot('quote2', 0.2), spot('quote3', 0.85), spot('quote3', 0.2)]
  const frames = paintedFrames(h, 110, '.tiptap.ProseMirror.haligtree-editor')
  for (const place of places) { await h.mouse.move(place.x, place.y, { steps: 6 }); await wait(380) }
  const jumps = jumpsIn(await frames)
  check('picture, through three places: nothing on the page jumps in one frame', near.found && jumps.length === 0, JSON.stringify(jumps.slice(0, 4)))
  if (shots) {
    // The strip: a picture every 50 ms through the same three places, to be read by eye.
    let n = 0
    for (const place of [...places].reverse()) {
      await h.mouse.move(place.x, place.y, { steps: 4 })
      for (let i = 0; i < 6; i++) { await h.screenshot({ path: `${shots}/pic-drag-${String(n++).padStart(2, '0')}.png` }); await wait(50) }
    }
  }
  await stop('over the first quote, the top', 'quote1', 0.2)
  // 4. On up past the words' top, the pointer over the note's title: the painting stays under the title.
  s = await read()
  await h.mouse.move(x, s.viewTop - 30, { steps: 10 }); await wait(300)
  s = await read()
  if (shots) await h.screenshot({ path: `${shots}/pic-stop-over-the-title.png` })
  check('picture, carried up past the top of the words: it stays under the note\'s title, its top no higher than the words\' top',
    !!s.hand && s.hand.top >= s.viewTop - 1, JSON.stringify({ hand: s.hand, wordsTop: s.viewTop }))
  // Back into the page, away from its top edge, so the note stops scrolling under the hand.
  await h.mouse.move(x, (s.safe.top + s.safe.bottom) / 2, { steps: 10 }); await wait(300)
  // 5. Down to the foot, between the row and the paragraph under it, and let go there.
  const foot = await stop('at the foot, before the last paragraph', 'after', 0.2, {
    says: 'the line stands under the whole row, below both its columns, over the paragraph under it',
    holds: (now) => now.line.top >= block(now, NAMED.caption).bottom - 1 && now.line.top >= block(now, NAMED.keep).bottom - 1 && now.line.top <= block(now, NAMED.after).top + 1,
    shows: (now) => ({ line: now.line, caption: block(now, NAMED.caption), keep: block(now, NAMED.keep), after: block(now, NAMED.after) }),
  })
  await h.mouse.up(); await wait(60)
  const landing = await read()
  await wait(900)
  s = await read()
  if (shots) await h.screenshot({ path: `${shots}/pic-let-go.png` })
  say('let go', { outline: s.outline, picture: s.picture, hand: foot?.hand, landing: landing.picture })
  check('picture, let go between two blocks: it stands there, out of its column, before the paragraph it was let go over; its caption stays in the column',
    /columns\(paragraph \| [^)]*\) \/ PICTURE \/ paragraph:He wrote/.test(s.outline), s.outline)
  // Set down from where it was held, as a sticker is: it glides from the hand, and its top lands where the line said.
  // 60 ms after letting go it is still nearer where it was held than where it lands (it stood small in a tall empty
  // panel there, the owner's last picture); it lands at the width the note gives it outside its column.
  const middle = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
  const apart = (a, b) => Math.hypot(middle(a).x - middle(b).x, middle(a).y - middle(b).y)
  const settledFrom = (hand, early, landed) => apart(landed, hand) < 10 || apart(early, hand) < apart(landed, hand)
  check('picture, let go: it is set down from where it was held, gliding, its top landing where the line was',
    !!foot?.hand && !!foot.line && landing.picture.moving > 0 && settledFrom(foot.hand, landing.picture, s.picture) && Math.abs(s.picture.top - foot.line.top) <= 24,
    JSON.stringify({ hand: foot?.hand, line: foot?.line, landing: landing.picture, landed: s.picture }))
  check('picture, let go: it stands at its own size, nothing left on it or on the page (no slide, no scale, no band)', clean(s), cleanSays(s))
  check('picture, let go: no two blocks of words are on top of each other, and its picture viewer did not open', !overlaps(s).filter((one) => !base.has(one)).length && !s.viewer, JSON.stringify({ over: overlaps(s).slice(0, 3), viewer: s.viewer }))
  check('picture, let go: Vim\'s pill is back once it has landed, on no words', pillBack(s), JSON.stringify(s.pill))
  await h.keyboard.press('Meta+z'); await wait(900)
  s = await read()
  check('picture, ⌘Z: one step puts it back in its column over its caption', s.outline === before && s.picture.inColumn && clean(s), `${s.outline} ${cleanSays(s)}`)

  // 5b. An everyday user takes it near its foot and carries it beside the last paragraph, the hand on that paragraph's
  // right end: the place follows the hand, wherever the picture was taken by. Read at the picture's top, held by its
  // foot it aimed far above the hand, and no line and no “Side by side” ever showed (the owner, 18 Dec: "if i drag the
  // image from the bottom...nothing?").
  await take(true)
  const low = await bring('after', 0.5)
  const words = low.s.lastWords
  if (!words) check('picture, taken near its foot: the last paragraph is on the page', false, JSON.stringify(low.s.outline))
  else {
    await h.mouse.move(words.right - 24, words.top + words.height / 2, { steps: 10 }); await wait(500)
    const beside = await read()
    if (shots) await h.screenshot({ path: `${shots}/pic-stop-beside-from-the-foot.png` })
    say('beside, from the foot', { upright: beside.upright, said: beside.said, hand: beside.hand && [Math.round(beside.hand.top), Math.round(beside.hand.bottom)], words })
    check('picture, taken near its foot and carried to the right end of the last paragraph: the upright line stands beside that paragraph, “Side by side” is said, and the line reads through the picture',
      !!beside.upright && beside.upright.how === 'beside:right' && beside.upright.shown > 0.5 && Math.abs(beside.upright.top - beside.lastWords.top) <= 12 && beside.said === 'Side by side' && !!beside.hand && Math.abs(beside.hand.shown - 0.7) <= 0.06,
      JSON.stringify({ upright: beside.upright, said: beside.said, words: beside.lastWords, hand: beside.hand }))
    // The picture in the frame it lands in: whole and solid, never a dark box with its colours to fade in over, nor
    // left see-through (the lead's frames, 18 Dec: a dark square, then half the painting, then a faded ghost).
    await h.mouse.up()
    const ED = '[data-open] .ProseMirror'
    const landing = await h.evaluate((ED) => new Promise((done) => requestAnimationFrame(() => {
      const img = [...document.querySelectorAll(`${ED} img`)].find((one) => !one.closest('[data-sticker], .ProseMirror-widget') && one.getBoundingClientRect().width >= 40 && one.closest('.mf-column'))
      done(img ? { drawn: img.complete && img.naturalWidth > 0, standIn: img.dataset.waiting !== undefined } : null)
    })), ED)
    await wait(900)
    const solid = await h.evaluate((ED) => { const img = [...document.querySelectorAll(`${ED} .mf-column img`)].find((one) => one.getBoundingClientRect().width >= 40 && !one.closest('[data-sticker], .ProseMirror-widget')); let o = 1; for (let at = img; at && at !== document.body; at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return img ? o : null }, ED)
    check('picture, let go beside the paragraph: in the frame it lands it is drawn whole, with no stand-in, and settled it is solid', !!landing?.drawn && !landing.standIn && solid != null && solid > 0.98, JSON.stringify({ landing, solid }))
    s = await read()
    check('picture, let go there: it stands side by side with that paragraph in a new row', /columns\(paragraph \| PICTURE\)/.test(s.outline) && !/paragraph:He wrote/.test(s.outline) && !s.hand && !s.upright, s.outline)
    await h.keyboard.press('Meta+z'); await wait(900)
    s = await read()
    check('picture, ⌘Z: one step puts it back in its column over its caption, from the row', s.outline === before && s.picture.inColumn && clean(s), `${s.outline} ${cleanSays(s)}`)
  }

  // 6. Taken again and Esc: back where it was, as it was.
  await take()
  const was = await read()
  const up = await bring('quote3', 0.5)
  await h.mouse.move(up.x, up.y + grip, { steps: 6 }); await wait(400)
  const held = await read()
  await h.keyboard.press('Escape'); await wait(900)
  await h.mouse.up(); await wait(400)
  s = await read()
  check('picture, taken again and Esc: it is in hand until Esc, then back in its place at its own size with nothing left on it, the note as it was, no viewer opened, Vim\'s pill back',
    !!held.hand && s.outline === before && clean(s) && Math.abs((s.picture.top - s.edTop) - (was.picture.top - was.edTop)) <= 1.5 && Math.abs(s.picture.left - was.picture.left) <= 1.5 && !s.viewer && pillBack(s), `${cleanSays(s)} was ${JSON.stringify([was.picture.left, was.picture.top - was.edTop])} pill ${JSON.stringify(s.pill)}`)

  // 7. A cut-out is carried as its cut-out (the cut-out itself is the seam named above).
  const cut = await h.evaluate(() => {
    const ed = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Pieria'))
    const sticker = (ed.querySelector('.hg-sticker-body')?.style.getPropertyValue('--src') ?? '').trim().replace(/^url\("?/, '').replace(/"?\)$/, '')
    let at = -1
    ed.editor.state.doc.descendants((node, pos) => void (node.type.name === 'image' && /^Mnemosyne/.test(node.attrs.alt ?? '') && (at = pos)))
    if (!sticker || at < 0) return ''
    ed.editor.chain().setNodeSelection(at).updateAttributes('image', { cutout: sticker, cutoutOn: true }).run()
    return sticker
  })
  await wait(900)
  await take()
  s = await read()
  check('picture, shown as a cut-out and taken by itself: the cut-out is what is in hand, not the whole picture', !!cut && !!s.hand && s.hand.src === cut && s.picture.src === cut && cut !== start.picture.src, JSON.stringify({ cut, hand: s.hand?.src, shown: s.picture.src }))
  await h.keyboard.press('Escape'); await wait(700)
  await h.mouse.up(); await wait(300)
  if (cut) await h.evaluate(() => [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Pieria'))?.editor.commands.undo())
  await wait(900)

  // 8. Carried out of the window: everything is at home, and only now is the real file handed to the Mac's drag.
  const from = await take()
  const inside = (await outs()).length
  await h.mouse.move(-40, from.y, { steps: 10 }).catch(() => {}); await wait(500)
  let by = 'the pointer'
  if ((await outs()).length === inside) {
    // Should the driven pointer report no place past the window's edge, the move the page would hear is made up.
    by = 'a made-up pointer move, the driven pointer having reported no place past the edge'
    await h.evaluate((y) => window.dispatchEvent(new PointerEvent('pointermove', { clientX: -40, clientY: y, buttons: 1, bubbles: true })), from.y); await wait(500)
  }
  const gone = await outs()
  s = await read()
  say('out of the window', { by, inside, gone })
  check(`picture, carried out of the window (by ${by}): nothing went to the Mac's drag while inside, one real file goes once it is out, under the picture's name, and the note is as it was`,
    inside === 0 && gone.length === 1 && /^haligtree:\/\/assets\//.test(gone[0].src) && /Mnemosyne/.test(gone[0].name) && s.outline === before && !s.hand && !s.room && !s.picture.hidden, JSON.stringify({ inside, gone, hand: s.hand, room: s.room, hidden: s.picture.hidden }))
  await h.mouse.move(x, (s.safe.top + s.safe.bottom) / 2); await h.mouse.up(); await wait(400)

  // 9. Brought back in by the Mac's drag: the page hears `dragover`, again and again while the pointer rests. The app
  // does not draw what is in hand there, so the blocks make way for a room as for a block carried by its grip.
  const hear = (px, py, kind = 'dragover') => h.evaluate(([px, py, kind]) => {
    window.__carried ??= new DataTransfer()
    const target = kind === 'dragleave' || kind === 'dragend' ? document.body : document.elementFromPoint(px, py) ?? document.body
    target.dispatchEvent(new DragEvent(kind, { bubbles: true, cancelable: true, dataTransfer: window.__carried, clientX: px, clientY: py, relatedTarget: null }))
  }, [px, py, kind])
  /** Taken by itself and out of the window at once, as the page hears it: the Mac's drag has it from here. */
  const away = () => h.evaluate(() => {
    const ed = [...document.querySelectorAll('.tiptap.ProseMirror.haligtree-editor')].find((one) => one.checkVisibility() && one.textContent.includes('Pieria'))
    const img = [...ed.querySelectorAll('img')].find((one) => /^Mnemosyne/.test(one.alt))
    const at = img.getBoundingClientRect()
    window.__carried = new DataTransfer()
    img.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: window.__carried, clientX: at.left + at.width / 2, clientY: at.top + at.height / 2 }))
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: -40, clientY: at.top + 40, buttons: 1, bubbles: true }))
  })
  /** The pointer resting at one place for 800 ms, a `dragover` every 50 ms, the page read at about 450 ms and at the end. */
  const rest = async (name, where, part) => {
    const place = await bring(where, part)
    await away()
    let early = null
    for (let i = 0; i < 16; i++) {
      await hear(place.x, place.y); await wait(50)
      if (i === 8) early = await read()
    }
    const later = await read()
    if (shots) await h.screenshot({ path: `${shots}/pic-back-${name.replace(/\W+/g, '-')}.png` })
    const over = overlaps(later).filter((one) => !base.has(one))
    const pic = start.picture
    // As tall as it will stand there: outside its narrow column, at the width it asks for.
    const roomMost = pic.tall * Math.max(1, Math.min(pic.asked || pic.wide, later.room?.width ?? pic.wide) / pic.wide) + 4
    say(`back in, ${name}`, { room: later.room && [Math.round(later.room.top), Math.round(later.room.height)], over, struck: struck(later), covered: covered(later), moving: moving(early, later) })
    check(`picture, brought back in, ${name}: no two blocks of words are drawn on top of each other`, place.found && !over.length, over.slice(0, 3).join(' · '))
    check(`picture, brought back in, ${name}: the room is there, no taller than the picture will stand in it, the line crosses no line of words, and the room stands over none`, !!later.room && !later.room.own && later.room.height <= roomMost && !struck(later).length && !covered(later).length, JSON.stringify({ room: later.room, most: Math.round(roomMost), line: struck(later), over: covered(later) }))
    check(`picture, brought back in, ${name}: the blocks are at rest by 450 ms and still there at 800 ms, the pointer never having moved`, !moving(early, later).length, moving(early, later).slice(0, 3).join(' · '))
    return place
  }
  // Between two quotes (the quotes slid down onto the row's other column), just after the last quote (the room stood a
  // picture's height too low, over words and the offer), and over its own caption (the caption crawled).
  await rest('between the last two quotes', 'quote3', 0.2)
  await hear(2, 2, 'dragleave'); await hear(2, 2, 'dragend'); await wait(600)
  await rest('after the last quote, over the row', 'quote3', 0.85)
  await hear(2, 2, 'dragleave'); await hear(2, 2, 'dragend'); await wait(600)
  const last = await rest('over its caption', 'caption', 0.8)
  await hear(last.x, last.y, 'drop'); await hear(2, 2, 'dragend'); await wait(900)
  s = await read()
  check('picture, brought back in and let go under its caption: it stands there in its column, nothing left on it or on the page', /columns\(paragraph,PICTURE \| /.test(s.outline) && clean(s), `${s.outline} ${cleanSays(s)}`)
  await h.keyboard.press('Meta+z'); await wait(700)
  s = await read()
  check('picture, ⌘Z after that: back over its caption, the note as it was', s.outline === before && clean(s), `${s.outline} ${cleanSays(s)}`)
  await vim(false)
}
