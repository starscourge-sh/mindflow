// Run with: node --test test/pick-files.test.ts
// Every file picker is the Mac's own Open sheet, asked from main (src/main/pick-files.ts), never the browser's
// `<input type="file">`: main never hears of the browser's, so quick capture put itself away behind it and the picked
// PDF landed nowhere (the owner, 12 Dec: "the / pdf slash command is buggy").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { filtersFor, kindOf } from '../src/main/pick-kinds.ts'

test('what each picker asks for becomes the Open sheet’s filters', () => {
  // "/PDF": PDFs only.
  assert.deepEqual(filtersFor('application/pdf,.pdf'), [{ name: 'PDF', extensions: ['pdf'] }])
  // A sticker: the picture kinds it can lift, and only those.
  assert.deepEqual(filtersFor('image/png,image/svg+xml,image/webp,image/jpeg,image/gif,image/heic'),
    [{ name: 'Pictures', extensions: ['png', 'svg', 'webp', 'jpg', 'jpeg', 'gif', 'heic', 'heif'] }])
  // Any picture: a HEIC from an iPhone and a JPEG named .jpeg are both offered.
  const any = filtersFor('image/*')[0]
  assert.equal(any.name, 'Pictures')
  for (const end of ['png', 'jpg', 'jpeg', 'heic', 'gif', 'webp', 'svg']) assert.ok(any.extensions.includes(end), end)
  assert.ok(!any.extensions.includes('pdf'))
  // A theme file: endings and kinds said together are one list, each once.
  assert.deepEqual(filtersFor('.json,.css,application/json,text/css'), [{ name: 'JSON, CSS', extensions: ['json', 'css'] }])
  // "/File": anything at all.
  assert.deepEqual(filtersFor(undefined), [])
  assert.deepEqual(filtersFor(''), [])
})

test('a picked file’s kind comes from its ending, as the browser told it', () => {
  // Pictures are refused by kind (saveImage, stickers), so a JPEG must read as one whatever its ending's case.
  assert.equal(kindOf('Holiday.JPG'), 'image/jpeg')
  assert.equal(kindOf('scan.heic'), 'image/heic')
  assert.equal(kindOf('paper.pdf'), 'application/pdf')
  assert.equal(kindOf('notes'), '')
  assert.equal(kindOf('archive.zip'), '')
})

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
})

test('no browser file picker is left in the app’s own code', () => {
  const found: string[] = []
  for (const file of files('src/renderer/src')) {
    readFileSync(file, 'utf8').split('\n').forEach((line, at) => {
      if (/^\s*(\/\/|\*)/.test(line)) return
      if (/type\s*=\s*["']file["']|\.type\s*=\s*["']file["']|type:\s*["']file["']/.test(line)) found.push(`${file}:${at + 1}`)
    })
  }
  assert.deepEqual(found, [], `pick files with pickFiles (lib/pick-files.ts), the Mac's own sheet: ${found.join(', ')}`)
})
