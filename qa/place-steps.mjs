// Places inside a page are steps of the pane's trail: Feed's Notes, Reading
// and Liked; Media's kinds; Stats' parts; Settings' sections; What Haligtree can do's tabs; the journal's
// Week, Month and Year; a tag's Read and Manage. For each: open the page, pick place A, then place B,
// go Back (⌘[) and land on A, Forward (⌘]) and land on B, Back with the
// mouse's side button and land on A again. Then a relaunch of the app on
// the same data opens on the place last shown.
//
//   npx electron-vite build --outDir out-steps
//   QA_DATA=$(mktemp -d) QA_ENTRY=$PWD/out-steps/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/place-steps.mjs
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

process.env.QA_DATA ??= mkdtempSync(join(tmpdir(), 'haligtree-steps-'))
process.env.QA_ARGS ??= '--sandbox'
const { sandbox } = await import('./sandbox-lib.mjs')

let c = await sandbox({ width: 1200, height: 800 })
const results = []
const wait = (ms = 700) => c.h.waitForTimeout(ms)
const blur = () => c.h.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
const key = async (one) => { await blur(); await c.h.keyboard.press(one); await wait() }
// Files' tabs show only for kinds the book holds: a book and a recording beside the sandbox's pictures.
const readKind = () => c.h.evaluate(() => [...document.querySelectorAll('[data-media-kinds] button[aria-pressed="true"]')].map((one) => one.textContent.trim()).filter((one) => one !== 'Deck pictures').join('|'))
const pdfBytes = (word) => {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R >>', null]
  const stream = `BT 40 300 Td (${word}) Tj ET`
  objects[3] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  let out = '%PDF-1.4\n'
  const at = []
  objects.forEach((body, i) => (at.push(out.length), (out += `${i + 1} 0 obj\n${body}\nendobj\n`)))
  const xref = out.length
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return [...Buffer.from(out)]
}
const wav = () => {
  const b = Buffer.alloc(844)
  b.write('RIFF', 0); b.writeUInt32LE(836, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(800, 40)
  for (let i = 0; i < 800; i++) b[44 + i] = 128 + (i % 40)
  return [...b]
}
// And a video and a Word file, so Pictures holds a film and Reading holds a document beside its books (a film's first box is enough to be known as one).
const film = [...Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(64)])]
const word = [...Buffer.from('PK\u0003\u0004 a Word file')]
await c.h.evaluate(([p, w, f, d]) => window.api.haligtree('media:add', [{ name: 'Walden.pdf', bytes: new Uint8Array(p) }, { name: 'Voice.wav', bytes: new Uint8Array(w) }, { name: 'Lecture.mp4', bytes: new Uint8Array(f) }, { name: 'Essay.docx', bytes: new Uint8Array(d) }]), [pdfBytes('Walden'), wav(), film, word])
const side = async (button) => { await c.h.evaluate((b) => window.dispatchEvent(new MouseEvent('mouseup', { button: b })), button); await wait() }

// Each place: how to open its page, how to pick a place, and what the screen says is picked.
const PLACES = [
  {
    // The tabs float at the foot of the pane (FloatingSwitch, 1 Dec), drawn outside [data-review-tabs], which only marks their place.
    name: 'Review', view: 'review', a: 'cards', b: 'stats',
    pick: (one) => `[data-chips="review"] [data-review-tab="${one}"]`,
    read: () => c.h.evaluate(() => document.querySelector('[data-chips="review"] [aria-selected="true"]')?.getAttribute('data-review-tab') ?? '')
  },
  {
    name: 'Feed', view: 'feed', a: 'reading', b: 'liked',
    pick: (one) => `[data-chips="feed"] [data-chip="${one}"]`,
    read: () => c.h.evaluate(() => document.querySelector('[data-chips="feed"] [aria-selected="true"]')?.getAttribute('data-chip') ?? '')
  },
  // Files' tabs (All, Reading, Pictures, Audio: books and documents are one shelf since 2 Dec), by their chips, every pair of neighbours.
  ...[['All', 'Reading'], ['Reading', 'Pictures'], ['Pictures', 'Audio'], ['Audio', 'All']].map(([a, b]) => ({
    name: `Files ${a} to ${b} (tabs)`, view: 'media', a, b,
    pick: (one) => `[data-media-kinds] button:has-text("${one}")`,
    read: readKind
  })),
  // And by the piles on All, which open their kind as its tab does: from All, a pile is one step, and Back is All again.
  ...['pdf', 'picture', 'audio'].map((pile) => ({
    name: `Files All to ${pile} (pile)`, view: 'media', a: 'All', b: pile,
    act: async (one) => c.h.locator(one === 'All' ? '[data-media-kinds] button:has-text("All")' : `[data-pile="${one}"]`).first().click(),
    read: async () => ({ Reading: 'pdf', Pictures: 'picture', Audio: 'audio', All: 'All' })[await readKind()] ?? ''
  })),
  {
    name: 'Stats', view: 'stats', a: 'Your month', b: 'Your year',
    // The app's one tab switch (tab-chips.tsx).
    pick: (one) => `[data-chips="stats"] [role=tab][aria-label="${one}"]`,
    read: () => c.h.evaluate(() => document.querySelector('[data-chips="stats"] [aria-selected="true"]')?.getAttribute('aria-label') ?? '')
  },
  {
    name: 'Settings', view: 'settings', a: 'Sound', b: 'Keys',
    pick: (one) => `[data-section="${one}"]`,
    read: () => c.h.evaluate(() => document.querySelector('[data-section][aria-current="page"]')?.getAttribute('data-section') ?? '')
  },
  {
    name: 'What Haligtree can do', view: 'powers', a: 'Remembering', b: 'Days and seasons',
    pick: (one) => `[data-section="${one}"]`,
    read: () => c.h.evaluate(() => document.querySelector('[data-powers-tab]')?.getAttribute('data-powers-tab') ?? '')
  },
  {
    // A tag's page: Read and Manage are steps, as Back finds them.
    name: 'Tag', view: 'tags', a: 'Manage', b: 'Read',
    enter: async () => { await c.h.locator('[data-tag-row]').first().click(); await wait(1200) },
    pick: (one) => `[data-list-tabs] button[aria-label="${one}"]`,
    read: () => c.h.evaluate(() => [...document.querySelectorAll('[data-list-tabs] button')].find((one) => one.getAttribute('aria-selected') === 'true' || one.getAttribute('aria-pressed') === 'true')?.getAttribute('aria-label') ?? '')
  },
  {
    // Goals' tabs are what you look at, so each is a step (work list 166).
    name: 'Goals', view: 'goals', a: 'someday', b: 'settled',
    pick: (one) => `[data-chips="goals"] [data-chip="${one}"]`,
    read: () => c.h.evaluate(() => document.querySelector('[data-chips="goals"] [aria-selected="true"]')?.getAttribute('data-chip') ?? '')
  },
  {
    // The Journal's arrows step its days as the Calendar's do: the day before, then the one before that, Back to the first.
    name: 'Journal day arrows', view: 'day', a: 'one', b: 'two',
    act: async () => c.h.locator('[data-period-step="before"]').first().click(),
    // The day page names its day in an h1 in the page itself (day-view.tsx), not in the bar's header as the week's,
    // month's and year's pages do; today's is read out only, so after a step back it is the day shown.
    read: () => c.h.evaluate(() => [...document.querySelectorAll('[class*="@container/page"] h1')].map((one) => (one.textContent ?? '').trim()).find(Boolean) ?? '')
  },
  {
    name: 'Journal scales', view: 'day', a: 'weekpage', b: 'monthpage',
    pick: null,
    // The Week's and Month's names are set over their painting card in the page (3 Dec), as the Day's is, not in the bar.
    read: () => c.h.evaluate(() => [...document.querySelectorAll('[class*="@container/page"] h1')].map((one) => (one.textContent ?? '').trim()).find(Boolean) ?? '')
  }
]

for (const place of PLACES) {
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(place.name)) continue
  try {
    await c.send('view', place.view)
    await wait(1200)
    if (place.enter) await place.enter()
    const choose = async (one) => {
      if (place.act) await place.act(one)
      else if (place.pick) await c.h.locator(place.pick(one)).first().click()
      else await c.send('view', one)
      await wait()
      return place.read()
    }
    const a = await choose(place.a)
    const b = await choose(place.b)
    await key('Meta+BracketLeft')
    const back = await place.read()
    await key('Meta+BracketRight')
    const forward = await place.read()
    await side(3)
    const mouse = await place.read()
    const ok = a !== b && back === a && forward === b && mouse === a
    results.push({ name: place.name, ok })
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${place.name}: picked ${a}, then ${b}; ⌘[ ${back}; ⌘] ${forward}; side button ${mouse}`)
  } catch (error) {
    results.push({ name: place.name, ok: false })
    console.log(`FAIL  ${place.name}  (${String(error.message ?? error).slice(0, 200)})`)
  }
}

// Relaunched on the same data: the Feed opens on the tab its step kept.
if (!process.env.ONLY || process.env.ONLY.includes('relaunch')) {
  try {
    await c.send('view', 'feed')
    await wait(1000)
    await c.h.locator('[data-chips="feed"] [data-chip="notes"]').first().click()
    await wait()
    await c.h.locator('[data-chips="feed"] [data-chip="reading"]').first().click()
    await wait()
    // The tab the Feed remembers on its own (localStorage) is put elsewhere, so only the step can bring Reading back.
    await c.h.evaluate(() => localStorage.setItem('feedTab', 'notes'))
    await wait(1500)
    await c.close()
    c = await sandbox({ width: 1200, height: 800 })
    await wait(1500)
    const tab = await c.h.evaluate(() => document.querySelector('[data-chips="feed"] [aria-selected="true"]')?.getAttribute('data-chip') ?? '')
    await key('Meta+BracketLeft')
    const back = await c.h.evaluate(() => document.querySelector('[data-chips="feed"] [aria-selected="true"]')?.getAttribute('data-chip') ?? '')
    const ok = tab === 'reading' && back === 'notes'
    results.push({ name: 'relaunch', ok })
    console.log(`${ok ? 'PASS' : 'FAIL'}  relaunch: opens on Feed ${tab || '(not on Feed)'}, ⌘[ ${back}`)
  } catch (error) {
    results.push({ name: 'relaunch', ok: false })
    console.log(`FAIL  relaunch  (${String(error.message ?? error).slice(0, 200)})`)
  }
}

// ⌘K's "show it in Files" on a picture, with Files last left on each kind: it opens on Pictures with the keys on
// that tile, never crashes (two writers of the kind once took turns for ever, React #185), and ⌘[ is where you were.
if (!process.env.ONLY || process.env.ONLY.includes('show')) {
  const pics = (await c.h.evaluate(() => window.api.haligtree('media:list'))).filter((one) => one.kind === 'picture' && !one.deck)
  const pic = pics[0]
  // One other picture in no note, "Keep in Files" off: an attachment no note holds, so the Unlinked chip shows.
  const gif = [71, 73, 70, 56, 57, 97, 1, 0, 1, 0, 128, 0, 0, 255, 255, 255, 0, 0, 0, 33, 249, 4, 1, 0, 0, 0, 0, 44, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 68, 1, 0, 59, 7]
  const [loose] = (await c.h.evaluate((bytes) => window.api.haligtree('media:add', [{ name: 'Let go.gif', bytes: new Uint8Array(bytes) }]), gif)).added
  await c.h.evaluate((src) => window.api.haligtree('media:keep', src, false), loose.src)
  const lit = () => c.h.evaluate((src) => !!document.querySelector(`[data-cursor][data-media][data-src="${src}"], [data-cursor] [data-media][data-src="${src}"]`), pic.src)
  for (const left of ['All', 'Pictures', 'Audio', 'Books', 'Documents', 'Unlinked', 'already on Audio']) {
    try {
      c.errors.length = 0
      await c.send('view', 'media')
      await wait(900)
      const chip = c.h.locator(`[data-media-kinds] button:has-text("${left.replace('already on ', '')}")`).first()
      if (!(await chip.count())) { console.log(`SKIP  show in Files from ${left}: no such chip in this book`); continue }
      await chip.click()
      await wait()
      if (!left.startsWith('already')) { await c.send('view', 'home'); await wait(900) }
      await c.h.evaluate((src) => window.api.haligtree('media:show', src), pic.src)
      await wait(1500)
      const kind = await readKind(), on = await lit()
      await key('Meta+BracketLeft')
      const back = left.startsWith('already') ? await readKind() : await c.h.evaluate(() => document.querySelector('[data-page]')?.dataset.page)
      const ok = kind === 'Pictures' && on && !c.errors.length && back === (left.startsWith('already') ? 'Audio' : 'home')
      results.push({ name: `show in Files from ${left}`, ok })
      console.log(`${ok ? 'PASS' : 'FAIL'}  show in Files from ${left}: on ${kind}, tile lit ${on}, ⌘[ ${back}${c.errors.length ? `, errors: ${c.errors.slice(0, 2).join(' | ')}` : ''}`)
    } catch (error) {
      results.push({ name: `show in Files from ${left}`, ok: false })
      console.log(`FAIL  show in Files from ${left}  (${String(error.message ?? error).slice(0, 200)})`)
    }
  }
}

// Relaunched on Files: it opens on the kind its step kept (Audio, reached by a pile), and Back is All, then Pictures.
if (!process.env.ONLY || process.env.ONLY.includes('relaunch')) {
  try {
    await c.send('view', 'media')
    await wait(1200)
    await c.h.locator('[data-media-kinds] button:has-text("Pictures")').first().click()
    await wait()
    await c.h.locator('[data-media-kinds] button:has-text("All")').first().click()
    await wait()
    await c.h.locator('[data-pile="audio"]').click()
    await wait(1500)
    await c.close()
    c = await sandbox({ width: 1200, height: 800 })
    await wait(2000)
    const kind = await readKind()
    await key('Meta+BracketLeft')
    const back = await readKind()
    await key('Meta+BracketLeft')
    const again = await readKind()
    const ok = kind === 'Audio' && back === 'All' && again === 'Pictures'
    results.push({ name: 'relaunch Files', ok })
    console.log(`${ok ? 'PASS' : 'FAIL'}  relaunch Files: opens on ${kind || '(not on Files)'}, ⌘[ ${back}, ⌘[ ${again}`)
  } catch (error) {
    results.push({ name: 'relaunch Files', ok: false })
    console.log(`FAIL  relaunch Files  (${String(error.message ?? error).slice(0, 200)})`)
  }
}

await c.close()
const failed = results.filter((one) => !one.ok)
console.log(`\n${results.length - failed.length} of ${results.length} passed.`)
process.exit(failed.length ? 1 : 0)
