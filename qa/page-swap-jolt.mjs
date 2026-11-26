// An everyday person goes down the sidebar from one empty page to the next (the owner, 26 Nov: "a jarring jolt when
// moving from Questions to Gems"). Every frame of each switch is read: the page on show must be the one the tab names
// or the one being left whole (its picture still up), never the one being left with its picture gone, and the first
// line of words (the example's "Try it" line or the first row) never moves more than 2px from where the page it
// belongs to puts it. Three switches, light then dark: Questions → Gems, Gems → Writing, Writing → Questions.
// QA_SHOTS=<folder> keeps a picture of every frame (50 ms apart) for reading by eye; QA_PAIRS=a>b,c>d other switches.
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 860, at: '10:30' })
const { h, close } = s
h.setDefaultTimeout(8000)
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const pairs = (process.env.QA_PAIRS ?? 'Questions>Gems,Gems>Writing,Writing>Questions').split(',').map((one) => one.split('>'))
try {
  // A new book: no gems, pages or questions yet, so each page is its example under the day's painting (the owner's
  // frames). Put in the Bin through the app's own door, on this run's copy of the sandbox only.
  const emptied = await h.evaluate(async () => {
    const ids = [...(await window.api.haligtree('items', 'nugget')), ...(await window.api.haligtree('items', 'article')), ...(await window.api.haligtree('items', 'question'))].map((one) => one.id)
    await window.api.haligtree('bin:put-many', ids)
    return ids.length
  })
  await h.reload()
  await h.waitForTimeout(2500)
  console.log(`(${emptied} gems, pages and questions put in the Bin)`)
  // Questions and Gems sit under Library, folded to start: opened once, as a person opens it.
  await h.evaluate(() => document.querySelectorAll('aside nav [data-side-heading] button[aria-expanded="false"]').forEach((one) => one.click()))
  await h.waitForTimeout(500)
  const ids = { Questions: 'questions', Gems: 'nuggets', Writing: 'articles', Inbox: 'inbox', Feed: 'feed', Sources: 'sources', Goals: 'goals', Review: 'review' }
  // The sidebar's row when it is in sight, else the window's own way in to the same page (Writing's row is a folder head).
  const side = async (label) => {
    const clicked = await h.evaluate((one) => {
      const row = document.querySelector(`aside nav button[aria-label="${one}"]`)
      row?.click()
      return !!row
    }, label)
    if (!clicked && ids[label]) await s.send('view', ids[label])
    return clicked || !!ids[label]
  }
  // What a frame shows: the tab's name, the page on show, whether its picture is up, and where its first words are.
  const watch = () => h.evaluate(() => new Promise((resolve) => {
    const frames = []
    const read = () => {
      const tab = document.querySelector('[data-tab-on] [data-tab-name]')?.textContent?.trim() ?? ''
      const pages = [...document.querySelectorAll('main [data-page], [data-page]')].filter((el) => el.checkVisibility({ visibilityProperty: true }))
      const page = pages.at(-1)
      const words = page?.querySelector('[data-example-line], [data-row-id], [role="row"], [data-list-space] [data-id]')
      const scene = page?.querySelector('[data-scene]')
      frames.push({ t: Math.round(performance.now()), tab, pages: pages.map((el) => el.getAttribute('data-page')), scene: !!scene && scene.checkVisibility(), y: words ? Math.round(words.getBoundingClientRect().top) : null })
    }
    read()
    let n = 0
    const step = () => (read(), ++n < 60 ? requestAnimationFrame(step) : resolve(frames))
    requestAnimationFrame(step)
  }))
  const film = async (name) => {
    if (!shots) return
    for (let i = 0; i < 16; i++) { await h.screenshot({ path: `${shots}/${name}-${String(i).padStart(2, '0')}.png` }); await h.waitForTimeout(50) }
  }
  for (const look of ['light', 'dark']) {
    await s.look(look)
    for (const [from, to] of pairs) {
      if (!(await side(from))) throw new Error(`no sidebar row ${from}`)
      await h.waitForTimeout(1500)
      const before = await h.evaluate(() => {
        const page = [...document.querySelectorAll('[data-page]')].filter((el) => el.checkVisibility({ visibilityProperty: true })).at(-1)
        return page?.getAttribute('data-page')
      })
      const watching = watch()
      await side(to)
      const [frames] = await Promise.all([watching, film(`${look}-${from}-${to}`)])
      await h.waitForTimeout(1200)
      const after = (await watch()).at(-1)
      // A frame of the page being left must look as it did before the press; a frame of the new one as it settles.
      const start = frames[0]
      const bad = frames.filter((f) => f.pages.at(-1) === before && ((start.scene && !f.scene) || (start.y !== null && f.y !== null && Math.abs(f.y - start.y) > 2)))
      const late = frames.filter((f) => f.pages.at(-1) !== before && f.y !== null && after.y !== null && Math.abs(f.y - after.y) > 8)
      check(`${look}: ${from} → ${to}, the page being left keeps its picture and its words where they were`, !bad.length, JSON.stringify(bad.slice(0, 3)))
      check(`${look}: ${from} → ${to}, the new page comes in with its words in place (only its own 6px settle)`, !late.length && after.pages.at(-1) !== before, JSON.stringify({ late: late.slice(0, 3), after }))
      // Not a pass by having nothing to look at: Questions and Gems, empty, each stand under a painting.
      if (from === 'Questions' && to === 'Gems') check(`${look}: empty Questions and empty Gems each show their painting`, start.scene && after.scene, JSON.stringify({ start, after }))
      const held = frames.filter((f) => f.pages.at(-1) === before).length
      console.log(`${look} ${from} → ${to}: old page held ${held} frames; picture ${start.scene} → ${after.scene}; first words y ${start.y} → ${after.y}`)
    }
  }
  if (s.errors.length) console.log(s.errors.slice(0, 5).join('\n'))
} finally {
  await close()
}
done()
