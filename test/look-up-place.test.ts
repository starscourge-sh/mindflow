// Run with: node --test test/look-up-place.test.ts
// Apple's Look Up badge sits over a picked picture (main/look-up.ts): an everyday user picks a photo of a painting in a
// long note at 150% (⌘+ twice), then scrolls the note so the photo slides under the window's top. The native view must
// cover the photo where it is drawn, in the window's points (the page's pixels times its zoom), show only the part still
// in sight, and go once the photo has left the pane, never hang over the words or the window's edge.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inWindow } from '../src/main/look-up-place.ts'

const page = { width: 1200, height: 800 }
// The pane the note scrolls in: under a 52px tab bar, to the window's foot.
const pane = { x: 240, y: 52, width: 960, height: 748 }

test('picked at 150%, the view covers the picture in points, scrolled under the bar it is cut there, scrolled away it goes', () => {
  // Whole and in sight: the picture's own box, scaled by the zoom.
  const whole = inWindow({ picture: { x: 300, y: 200, width: 400, height: 300 }, pane, page }, 1.5)
  assert.deepEqual(whole, { picture: { x: 450, y: 300, width: 600, height: 450 }, clip: { x: 450, y: 300, width: 600, height: 450 } })

  // Scrolled up by 250px: its top 102px are under the tab bar, out of the pane. The picture keeps its whole box (Apple's
  // marks stay on the right part of it); only what is shown is cut at the pane's top.
  const under = inWindow({ picture: { x: 300, y: -50, width: 400, height: 300 }, pane, page }, 1.5)
  assert.deepEqual(under, { picture: { x: 450, y: -75, width: 600, height: 450 }, clip: { x: 450, y: 78, width: 600, height: 297 } })

  // A wide picture running past the window's right edge is cut at the window too.
  const wide = inWindow({ picture: { x: 900, y: 200, width: 600, height: 200 }, pane: { ...pane, width: 2000 }, page }, 1)
  assert.deepEqual(wide?.clip, { x: 900, y: 200, width: 300, height: 200 })

  // Scrolled further: wholly above the pane, nothing is shown.
  assert.equal(inWindow({ picture: { x: 300, y: -400, width: 400, height: 300 }, pane, page }, 1.5), null)
  // A picture not yet drawn (no size) shows nothing either.
  assert.equal(inWindow({ picture: { x: 300, y: 200, width: 0, height: 0 }, pane, page }, 1), null)
})
