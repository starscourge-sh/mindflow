// The year's strokes and a book's page strip (lib/stroke-places.ts), as a person sees them at any window width, on any
// screen and at any pinch: every gap inside a month the same, every space between two months the same, nothing past the
// card, and the day under the pointer the day that is drawn there (the owner, 16 Dec: "why do weird gaps appear
// sometimes, + inconsistent width and cert zooms"). Screen pixels throughout, so nothing here can hide in rounding.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FAN_REACH, bands, fan, fit, strip, zoomed, type Places } from '../src/renderer/src/lib/stroke-places.ts'

const year = (days: number): number[] => [31, days - 337, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
/** The Journal's deepest pinch: a day 84 CSS px from the next (year-zoom.ts DEEP). */
const DEEP = 84

/** What is wrong with a row as drawn, in words, or null: read off its strokes' own places. */
const wrong = (row: Places, room: number | null): string | null => {
  const inside = new Set<number>()
  const between = new Set<number>()
  let g = 0
  let next = row.groups[0]
  for (let i = 1; i < row.count; i++) {
    const gap = row.px(i) - row.px(i - 1) - row.stroke
    if (i === next) (between.add(gap), (next += row.groups[++g]))
    else inside.add(gap)
    if (gap < 1) return `strokes ${i - 1} and ${i} touch`
  }
  if (inside.size > 1) return `gaps inside a month of ${[...inside].join(' and ')} px`
  if (between.size > 1) return `spaces between months of ${[...between].join(' and ')} px`
  if (between.size && [...between][0] < [...inside][0] + row.pitch) return `months only ${[...between][0]} px apart, less than an empty place`
  if (!Number.isInteger(row.pitch) || !Number.isInteger(row.space) || !Number.isInteger(row.px(row.count - 1))) return 'a stroke off the screen\'s pixels'
  if (room !== null && row.span > Math.floor(room * row.scale)) return `the last stroke ends at ${row.span} px, past a card of ${Math.floor(room * row.scale)}`
  for (let i = 0; i < row.count; i++) {
    // The pointer on a stroke's left edge, its middle and its last pixel finds that stroke.
    for (const on of [0, row.stroke / 2, row.stroke - 0.01]) if (row.at((row.px(i) + on) / row.scale) !== i) return `the pointer on stroke ${i} finds ${row.at((row.px(i) + on) / row.scale)}`
  }
  if (row.at(-row.pitch / row.scale) !== null || row.at((row.span + row.pitch) / row.scale) !== null) return 'the pointer past an end still finds a stroke'
  return null
}

test('the year at rest: one gap inside the months, one space between them, the card filled and never passed, at every width on every screen', () => {
  for (const scale of [1, 2, 3]) for (const days of [365, 366]) for (let room = 300; room <= 1600; room++) {
    const rows = bands(year(days), room, scale)
    // In bands of months (a narrow window), no band is drawn denser than the next.
    assert.equal(new Set(rows.map((row) => row.pitch)).size, 1, `${days} days, ${room} px wide, screen ×${scale}: bands at pitches of ${rows.map((row) => row.pitch).join(' and ')}`)
    for (const row of rows) {
      const said = wrong(row, room)
      assert.equal(said, null, `${days} days, ${room} px wide, screen ×${scale}, pitch ${row.pitch}: ${said}`)
      // The year still spans its card: what could not be shared between the months is under a pixel a space.
      assert.ok(Math.floor(room * scale) - row.span < row.groups.length - 1, `${room} px ×${scale}: the row ends ${Math.floor(room * scale) - row.span} px short of its card`)
      // And the months never stand further apart than the arithmetic needs: an empty place, the strokes there are to a
      // space, and in bands the few days a shorter band lacks.
      assert.ok(row.space - row.pitch <= Math.ceil(row.count / (row.groups.length - 1)) + 1 + (rows.length > 1 ? row.pitch : 0), `${room} px ×${scale}: months ${row.space} px apart at a pitch of ${row.pitch}`)
    }
  }
})

test('the year pinched: the same at every pitch a pinch rests at or passes through', () => {
  for (const scale of [1, 2, 3]) for (const days of [365, 366]) for (const room of [300, 419, 612, 733, 944, 980, 1211, 1600]) {
    for (const rest of bands(year(days), room, scale)) {
      let pitch = 0
      // The pinch in steps finer than a pixel of pitch, past the deepest, and a little under the whole year (its give).
      for (let z = 0.8; rest.step * z <= DEEP + 2; z += 0.4 / rest.pitch) {
        const row = zoomed(rest, z)
        if (row.pitch === pitch) continue
        assert.ok(row.pitch - pitch === 1 || !pitch, `${room} px ×${scale}: the pitch jumped from ${pitch} to ${row.pitch}`)
        pitch = row.pitch
        const said = wrong(row, null)
        assert.equal(said, null, `${days} days, ${room} px wide, screen ×${scale}, pinched to a pitch of ${pitch}: ${said}`)
      }
      assert.ok(pitch >= DEEP * scale, `${room} px ×${scale}: the pinch stopped at a pitch of ${pitch}`)
    }
  }
})

test('a book\'s page strip: one gap all along, at most a stroke a page, ending less than one pitch short of its card', () => {
  for (const scale of [1, 2, 3]) for (const pages of [1, 2, 12, 30, 97, 250, 336, 1200]) for (let room = 200; room <= 1200; room += 7) {
    // Pinched too: the strip asks for the same row in a wider room.
    for (const z of [1, 1.37, 2.2, 5]) {
      const row = strip(pages, room * z, scale)
      const said = wrong(row, room * z)
      assert.equal(said, null, `${pages} pages, ${room} px ×${z}, screen ×${scale}: ${said}`)
      assert.ok(row.count <= pages && row.count >= 1, `${pages} pages drawn as ${row.count} strokes`)
      if (pages > 1) assert.ok(Math.floor(room * z * scale) - row.span < row.pitch, `${pages} pages, ${room} px ×${z}, screen ×${scale}: ends ${Math.floor(room * z * scale) - row.span} px short at a pitch of ${row.pitch}`)
    }
  }
})

test('under the pointer: the row spreads from the pointed-at stroke, what a gap gains only ever falls going outward, and far strokes stay', () => {
  let spread = 0
  for (const scale of [1, 2, 3]) for (const room of [612, 733, 944, 980, 1211, 1600]) for (const rest of bands(year(365), room, scale)) {
    // At rest and a few pitches into a pinch, as the swell comes in (a from 0 to 1) and at full.
    for (const row of [rest, zoomed(rest, 1.3), zoomed(rest, 2)]) for (const a of [0, 0.2, 0.55, 1]) for (let c = 0; c < row.count; c += 10) {
      const { first, by } = fan(row, c, a)
      const said = `${room} px ×${scale}, pitch ${row.pitch}, pointer on stroke ${c}, ${a} in`
      assert.equal(by[c - first], 0, `${said}: the pointed-at stroke moved`)
      assert.ok(first >= 0 && first + by.length <= row.count, `${said}: a stroke that is not there was moved`)
      assert.ok(c - first <= FAN_REACH && first + by.length - 1 - c <= FAN_REACH, `${said}: moved strokes ${first} to ${first + by.length - 1}`)
      assert.ok(by[0] === 0 && by[by.length - 1] === 0, `${said}: the first stroke left alone would be passed`)
      // Each way from the pointer: what a gap gains never rises, and no gap closes to nothing.
      for (const way of [-1, 1]) {
        let gain = Infinity
        for (let i = c + way; i >= first && i < first + by.length; i += way) {
          const more = (by[i - first] - by[i - way - first]) * way
          assert.ok(more <= gain, `${said}: the gap before stroke ${i} gains ${more} px, the one nearer the pointer ${gain}`)
          assert.ok(row.pitch - row.stroke + more >= 1, `${said}: strokes ${i - way} and ${i} touch`)
          gain = more
        }
      }
      if (by.length > 1) spread++
    }
  }
  // And it does spread, where there is a pixel to give: on a 2x screen at the resting pitch.
  assert.ok(spread > 0, 'nothing spread anywhere')
  assert.ok(fan(fit(year(365), 980, 2), 180, 1).by.length > 9, 'a 980 px card on a 2x screen does not spread')
})
