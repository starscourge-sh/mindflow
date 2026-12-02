// A look, not a check: the owner's open art framed by Vision (item 306). Twelve of ~/Documents/img's pictures (six
// with faces, six without, picked from QA_FRAMES, the index script's JSON lines, else the first twelve) are copied into
// a folder of this run's, made the sandbox's scenery folder, and then:
//   art-sheet.png     each picture whole, Vision's faces boxed red and its subject boxed blue, its three colours beside
//   art-day-N.png     six past days' banners (a 4:1 strip), each the real Scenery crop through lib/picture-for.ts
// Read them by eye: no banner may cut through a face. Prints how many scenes came back framed and with faces.
//
//   qa/run-one.sh out-gate zz-art QA_SHOTS=/tmp/art QA_FRAMES=<scratchpad>/img-frames.jsonl
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'fs'
import { homedir, tmpdir } from 'os'
import { basename, join } from 'path'
import { sandbox } from './sandbox-lib.mjs'
import { checks } from './harness.mjs'
process.env.QA_ARGS ??= '--sandbox'

const shots = process.env.QA_SHOTS ?? mkdtempSync(join(tmpdir(), 'zz-art-'))
mkdirSync(shots, { recursive: true })
const art = join(homedir(), 'Documents/img')
let picks = []
if (process.env.QA_FRAMES && existsSync(process.env.QA_FRAMES)) {
  const frames = readFileSync(process.env.QA_FRAMES, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line).frame).filter(Boolean)
  picks = [...frames.filter((one) => one.faces.length).slice(0, 6), ...frames.filter((one) => !one.faces.length).slice(0, 6)].map((one) => one.path)
} else picks = readdirSync(art).filter((name) => /\.(jpe?g|png)$/i.test(name)).slice(0, 12).map((name) => join(art, name))
const folder = mkdtempSync(join(tmpdir(), 'zz-art-folder-'))
for (const path of picks) cpSync(path, join(folder, basename(path)))

const { check, done } = checks()
const c = await sandbox({ width: 1100, height: 760 })
const { h, v } = c
try {
  await v('settings:set', { scenery: true, sceneryToday: true, sceneryFolders: [folder] })
  let found = { scenes: [], scanning: true }
  for (const end = Date.now() + 150_000; Date.now() < end && found.scanning; ) (found = await v('scenery', [folder], 'scenery')), await h.waitForTimeout(1000)
  const framed = found.scenes.filter((one) => one.frame)
  const faced = framed.filter((one) => one.frame.faces.length)
  console.log(`${found.scenes.length} scenes, ${framed.length} framed, ${faced.length} with faces`)
  check('every scene came back with its framing', found.scenes.length > 0 && framed.length === found.scenes.length, `${framed.length}/${found.scenes.length}`)

  // The sheet: drawn over the page for the picture only, then taken away.
  await h.evaluate((scenes) => {
    const sheet = Object.assign(document.createElement('div'), { id: 'zz-art' })
    sheet.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#111;display:grid;grid-template-columns:repeat(4,1fr);gap:10px;padding:10px;overflow:hidden'
    for (const one of scenes) {
      const cell = document.createElement('div')
      cell.style.cssText = `position:relative;aspect-ratio:${one.width}/${one.height};max-height:170px;justify-self:center`
      cell.innerHTML = `<img src="${one.url}" style="width:100%;height:100%;display:block">` +
        one.frame.faces.map((f) => `<span style="position:absolute;left:${f.x * 100}%;top:${f.y * 100}%;width:${f.w * 100}%;height:${f.h * 100}%;border:2px solid red"></span>`).join('') +
        (one.frame.subject ? `<span style="position:absolute;left:${one.frame.subject.x * 100}%;top:${one.frame.subject.y * 100}%;width:${one.frame.subject.w * 100}%;height:${one.frame.subject.h * 100}%;border:2px dashed #4af"></span>` : '') +
        `<span style="position:absolute;right:2px;bottom:2px;display:flex">${one.frame.colours.map((col) => `<i style="width:14px;height:14px;background:${col};display:block"></i>`).join('')}</span>`
      sheet.append(cell)
    }
    document.body.append(sheet)
  }, framed)
  await h.waitForTimeout(1500)
  await h.screenshot({ path: join(shots, 'art-sheet.png') })
  await h.evaluate(() => document.getElementById('zz-art')?.remove())

  // Six past days' banners: each day takes the next picture in turn (scenery.tsx `choose`), cropped by `at`.
  const today = new Date()
  for (let back = 1; back <= 6; back++) {
    const day = new Date(today.getTime() - back * 86_400_000)
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    await c.send('day', key)
    await h.waitForSelector('[data-scene="today"][data-painted]', { timeout: 8000 }).catch(() => null)
    await h.waitForTimeout(700)
    const banner = await h.$('[data-scene="today"]')
    const at = banner && (await banner.evaluate((one) => getComputedStyle(one.querySelector('img') ?? one).objectPosition))
    console.log(`day ${key}: object-position ${at}`)
    if (banner) await banner.screenshot({ path: join(shots, `art-day-${back}.png`) })
  }
  check('no page errors', !c.errors.length, c.errors.join(' | '))
  console.log(`shots in ${shots}`)
} finally {
  await c.close()
  rmSync(folder, { recursive: true, force: true })
  done()
}
