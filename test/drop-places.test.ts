import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dropPlaces } from '../src/renderer/src/lib/drop-places.ts'

// Someone with a small window (its page 960 wide) has one, two, then three panes open and carries a tab over them:
// every place it can go is a card of one size with air round it, its words whole. At three, four cards lay over each
// other and one read "Open betwe" (22 Dec). Panes run wider than the page scroll: an edge out of sight has no card.
test('the places to drop a pane are one size and never touch, however many panes are open', () => {
  const page = (edges: number[]): string => {
    const places = dropPlaces(230, 1190, edges)
    assert.equal(new Set(places.map((one) => one.width)).size, 1)
    assert.ok(places[0].width >= 96, `${places[0].width} wide`)
    assert.ok(places[0].left >= 230 && places.at(-1)!.left + places.at(-1)!.width <= 1190)
    places.slice(1).forEach((one, i) => assert.ok(one.left - (places[i].left + places[i].width) >= 11, `${places[i].side} and ${one.side} touch`))
    return places.map((one) => `${one.side} ${one.at}`).join(', ')
  }
  assert.equal(page([]), 'left 0, right 1')
  assert.equal(page([710]), 'left 0, between 1, right 2')
  assert.equal(page([550, 870]), 'left 0, between 1, between 2, right 3')
  assert.equal(page([594, 962]), 'left 0, between 1, between 2, right 3')
  assert.equal(page([240, 608, 976]), 'left 0, between 2, between 3, right 4')
})
