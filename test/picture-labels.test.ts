// “Make cards from a picture” on a phone's upright photo, which is stored on its side, with labels in English and
// Japanese (native/labels.swift). The photo is drawn: a leaf 480 by 640 with four labels.
// Run with: node --test test/picture-labels.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

type Line = { label?: { text: string; x: number; y: number; w: number; h: number } }

test('an upright photo’s labels are read the way up it is seen, each in its own language and where it stands', { skip: process.platform !== 'darwin' }, () => {
  const helper = process.env.HALIGTREE_LABELS_HELPER ?? join(import.meta.dirname, '../resources/labels')
  const said = execFileSync(helper, [join(import.meta.dirname, 'fixtures/upright-photo.jpg')], { encoding: 'utf8', timeout: 60_000 })
  const labels = said.trim().split('\n').flatMap((line) => (JSON.parse(line) as Line).label ?? [])
  // Down the page as a person sees it, each on its own side of the leaf and wider than it is tall.
  assert.deepEqual(labels.sort((a, b) => a.y - b.y).map((one) => [one.text, one.x < 0.5 ? 'left' : 'right', one.w > one.h]), [
    ['Petiole', 'left', true], ['葉緑体', 'right', true], ['Stomata', 'left', true], ['細胞壁', 'right', true]
  ])
})
