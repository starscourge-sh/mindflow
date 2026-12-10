// A user with a long Upcoming on a mid-sized window scrolls to the end: the last task comes clear of the floating tab bar (the owner, 9 Dec: "why cant i scroll here, there is a task under there").
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'
const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 1000 })
const { h, v, go } = c
try {
  await v('settings:set', { sounds: false })
  await go('upcoming'); await h.waitForTimeout(1500)
  for (const height of [700, 760, 820, 880, 940, 1000]) {
    await h.setViewportSize({ width: 1280, height }); await h.waitForTimeout(700)
    const info = await h.evaluate(async () => {
      const rows = [...document.querySelectorAll('[data-task-row]')]
      const last = rows[rows.length - 1]
      let box = last?.parentElement
      while (box && !/auto|scroll|hidden/.test(getComputedStyle(box).overflowY)) box = box.parentElement
      box.dispatchEvent(new WheelEvent('wheel', { deltaY: 4000, bubbles: true }))
      await new Promise((r) => setTimeout(r, 1200))
      const tab = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Upcoming')
      let bar = tab; for (let i = 0; i < 3; i++) bar = bar?.parentElement
      return { over: box.style.overflowY, sh: box.scrollHeight, ch: box.clientHeight, st: Math.round(box.scrollTop), lastBottom: Math.round(last.getBoundingClientRect().bottom), barTop: Math.round(tab.getBoundingClientRect().top) }
    })
    check(`h${height}: last task clear of the tab bar`, info.lastBottom <= info.barTop - 4, JSON.stringify(info))
    if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/up-${height}.png` })
  }
} catch (error) { check('ran', false, String(error).slice(0, 300)) } finally { await c.close(); done() }
