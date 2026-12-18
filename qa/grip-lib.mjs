// Reaching a block's grip as a person does: for where it stands once it has stopped, never where it was mid-glide.
//
// The grip glides 180 ms from block to block (haligtree-editor.scss, `.tiptap-drag-handle.is-shown`, since 8d5ee9a46).
// A probe that read its box as soon as it came near its block read it on the way, still level with the block it was
// leaving; the pointer sent there told the drag handle that block was the one (it maps the pointer's height to a block),
// so the grip went back and the press lifted the neighbour, or landed where the grip no longer stood and lifted nothing
// (break-drag, 18 Dec: 59 "it did not lift", 29 "the grip lifted another block"). A person aims at where it settles.

const GRIP = '[data-open] .tiptap-drag-handle-grip'

/**
 * In the page: the grip's middle when it is shown, still (the same place two frames running, nothing of it moving),
 * level with the band and, given `under`, the thing at that point; else false.
 */
const stillThere = ([sel, band, under]) => {
  const g = document.querySelector(sel)
  const handle = g?.closest('.tiptap-drag-handle')
  const r = g?.getBoundingClientRect()
  const key = r ? `${Math.round(r.left)},${Math.round(r.top)}` : ''
  const was = window.__gripWas
  window.__gripWas = key
  if (!handle || !r?.height || getComputedStyle(handle).visibility === 'hidden') return false
  const y = (r.top + r.bottom) / 2
  if (y < band.top || y > band.bottom || key !== was) return false
  if (handle.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity)) return false
  if (under && !document.elementFromPoint(under.x, under.y)?.closest('.tiptap-drag-handle-grip')) return false
  return { x: r.left + r.width / 2, y }
}

/** What stood where, for a failure's words. */
const seen = (h, band, point) => h.evaluate(([sel, band, point]) => {
  const g = document.querySelector(sel)
  const r = g?.getBoundingClientRect()
  const el = point && document.elementFromPoint(point.x, point.y)
  const grip = !g ? 'no grip in the page' : getComputedStyle(g.closest('.tiptap-drag-handle')).visibility === 'hidden' ? 'the grip hidden' : `the grip's middle at ${Math.round((r.top + r.bottom) / 2)}`
  return `${grip}, wanted ${Math.round(band.top)} to ${Math.round(band.bottom)}${el ? `; under the pointer ${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}` : ''}`
}, [GRIP, band, point ?? null])

/**
 * Moves the pointer onto the block grip once it stands still with its middle inside `band` ({top, bottom}, screen px),
 * and checks it is still there, under the pointer, before handing back its middle {x, y} for the press. The pointer
 * must already be over the block's words, so the grip has been sent to it. Throws "no grip showed beside it (...)" if
 * it never stood still there within `timeout` ms, and "the grip went as the pointer reached it (...)" if moving onto it
 * sent it elsewhere: that one a person meets too (What the Pictures Check, 25 "Reach for it"), so it is never retried.
 */
export async function reachGrip(h, band, { timeout = 3000, from = null } = {}) {
  const box = await h.waitForFunction(stillThere, [GRIP, band, null], { timeout, polling: 'raf' }).then((one) => one.jsonValue(), () => null)
  if (!box) throw new Error(`no grip showed beside it (${await seen(h, band, null)})`)
  // Given where the pointer stands (`from`, on the block's words), across in a dozen steps, as a hand goes from the
  // words to the grip along their row: the grip must not set off at any of them. Over a formula's row, left of the
  // formula, the handle's library read a gap there and sent the grip to the block below (break-drag gaps, 18 Dec:
  // “the grip went as the pointer reached it”, middle at 651, not 625).
  for (let i = 1; from && i <= 12; i++) {
    await h.mouse.move(from.x + (box.x - from.x) * i / 12, from.y + (box.y - from.y) * i / 12)
    const moved = await h.evaluate(([sel, was]) => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => {
      const r = document.querySelector(sel)?.getBoundingClientRect()
      done(!r ? 'gone' : Math.abs((r.left + r.right) / 2 - was.x) > 1.5 || Math.abs((r.top + r.bottom) / 2 - was.y) > 1.5 ? `${Math.round((r.top + r.bottom) / 2)}` : '')
    }))), [GRIP, box])
    if (moved) throw new Error(`the grip went as the pointer reached it (step ${i} of 12, the grip's middle now at ${moved}, was ${Math.round(box.y)}; ${await seen(h, { top: box.y - 2, bottom: box.y + 2 }, null)})`)
  }
  if (!from) await h.mouse.move(box.x, box.y, { steps: 3 })
  const at = { top: box.y - 2, bottom: box.y + 2 }
  const there = await h.waitForFunction(stillThere, [GRIP, at, box], { timeout: 600, polling: 'raf' }).then((one) => one.jsonValue(), () => null)
  if (!there) throw new Error(`the grip went as the pointer reached it (${await seen(h, at, box)})`)
  return there
}
