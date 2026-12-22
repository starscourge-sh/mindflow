// A sheet over the page (“Import a vault”, “Share as picture”) dims all under it, and what goes wrong in it is said in
// the notice: so the notice's layer is above every sheet's (main.css, --layer-notice). Said behind one, “Could not make
// a book for it” was never seen. Run with: node --test test/notice-above-sheets.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const src = join(import.meta.dirname, '../src/renderer/src')
const css = readFileSync(join(src, 'assets/main.css'), 'utf8')
const layer = (name: string): number => Number(new RegExp(`--layer-${name}: (\\d+);`).exec(css)?.[1])

test('no sheet that dims the page stands over the notice', () => {
  const sheets = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.tsx')).flatMap((name) =>
    [...readFileSync(join(src, name), 'utf8').matchAll(/fixed inset-0 z-(?:\[(\d+)\]|\(--layer-(\w+)\)|(\d+))[^"`]*bg-black\//g)]
      .map(([, number, named, step]) => ({ name, at: named ? layer(named) : Number(number ?? step) })))
  assert.ok(sheets.length > 10, 'the sheets were not found')
  assert.deepEqual(sheets.filter((one) => !(one.at < layer('notice'))), [])
  // Both notices, the wait and the toast, are drawn on that layer.
  assert.equal(readFileSync(join(src, 'components/haligtree/ui.tsx'), 'utf8').split('--toast-left,0px)] z-(--layer-notice)').length - 1, 2)
})
