// Run with: node --test test/no-conflict-marks.test.ts
// A merge's conflict marks left in a file: in a stylesheet, the browser drops the rule after the mark without a word
// (a "<<<<<<< HEAD" in reading.css took the Books page's big figures' look away, 15 Dec), and nothing else notices.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Never a run's own leftovers (qa/local.noindex): a copy of a book holds links to files that are gone.
const files = (dir: string): string[] => readdirSync(dir).filter((name) => name !== 'local.noindex').flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.(tsx?|css|mjs|md)$/.test(name) ? [path] : []
})

test('no file keeps a merge conflict mark', () => {
  const marked = ['src', 'qa', 'test', 'docs'].flatMap(files).filter((path) => !path.includes('/archive/'))
    .flatMap((path) => readFileSync(path, 'utf8').split('\n').flatMap((line, i) => (/^(<{7}|={7}|>{7})( |$)/.test(line) ? [`${path}:${i + 1}`] : [])))
  assert.deepEqual(marked, [])
})
