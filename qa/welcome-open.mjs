// Welcome opens with the grainient background the user prefers (restored after
// F51c wrongly swapped to paper), and Skip intro lands on page 1, the welcome itself.
//   qa/run-one.sh out-gate welcome-open QA_SHOTS=/path
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

delete process.env.QA_ARGS
const SHOTS = process.argv[2] ?? process.env.QA_SHOTS ?? ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const c = await sandbox({ width: 1280, height: 800, seeded: false })
const { h, close } = c

try {
  await h.waitForSelector('.mf-welcome', { timeout: 12000 })
  await wait(200)
  if (SHOTS) await h.screenshot({ type: 'jpeg', quality: 88, path: join(SHOTS, 'welcome-open-grainient.jpg') })
  const early = await h.evaluate(() => ({
    grainient: !!document.querySelector('[data-welcome-bg="grainient"]'),
    intro: !!document.querySelector('[data-intro]')
  }))
  check('grainient background is back', early.grainient, JSON.stringify(early))
  // Skip intro (↵): page 1 at once: no intro controls, no spark; the grainient stays.
  await h.keyboard.press('Enter')
  await h.waitForSelector('[data-welcome-page="main"] h1', { timeout: 8000 })
  await wait(120)
  const rushed = await h.evaluate(() => ({
    intro: !!document.querySelector('[data-intro]'),
    spark: !!document.querySelector('[data-intro-spark]'),
    grainient: !!document.querySelector('[data-welcome-bg="grainient"]'),
    thesis: !!document.querySelector('[data-welcome-page="main"] h1')
  }))
  check('Skip intro drops mist chrome at once', !rushed.intro, JSON.stringify(rushed))
  check('Skip intro plays no spark', !rushed.spark, JSON.stringify(rushed))
  check('Skip intro lands on page 1, “Welcome to Haligtree.”, with grainient', rushed.thesis && rushed.grainient, JSON.stringify(rushed))
  await wait(400)
  if (SHOTS) await h.screenshot({ type: 'jpeg', quality: 88, path: join(SHOTS, 'welcome-open-grainient-main.jpg') })
  const after = await h.evaluate(() => {
    const root = document.querySelector('.mf-welcome')
    const thesis = document.querySelector('[data-welcome-page="main"] h1')
    const color = thesis ? getComputedStyle(thesis).color : ''
    const bg = root ? getComputedStyle(root).backgroundColor : ''
    const lum = (rgb) => {
      const [r, g, b] = (rgb.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number).map((v) => {
        const x = v / 255
        return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const ratio = (fg, b) => {
      const [hi, lo] = [lum(fg), lum(b)].sort((a, c) => c - a)
      return (hi + 0.05) / (lo + 0.05)
    }
    return {
      page: root?.getAttribute('data-page') ?? null,
      grainient: !!document.querySelector('[data-welcome-bg="grainient"]'),
      intro: !!document.querySelector('[data-intro]'),
      spark: !!document.querySelector('[data-intro-spark]'),
      thesis: thesis?.textContent?.slice(0, 40) ?? '',
      ratio: thesis && bg ? Math.round(ratio(color, bg) * 10) / 10 : 0
    }
  })
  check('page 1 still has grainient behind it', after.grainient, JSON.stringify(after))
  check('no intro controls or spark left on page 1', !after.intro && !after.spark, JSON.stringify(after))
  check('its title reads ≥ 4.5:1 on the page', after.ratio >= 4.5, JSON.stringify(after))
} finally {
  await close()
}
done()
