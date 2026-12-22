import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

/**
 * A carry puts a mark on the page's root and takes it off as the hand lets go. The browser then looks again at every
 * element the rules under that mark could mean, by the plainest thing the rule names it with. Two rules named theirs by
 * `data-slot` and by `role`, which about 170 parts of any page wear, so each drop looked at them all in the very moment it
 * should show what it did: 742 elements in 25 ms, where 152 in 5 ms do (22 Dec). A rule under such a mark names its part
 * by a mark of the part's own.
 */
const ROOT = join(import.meta.dirname, '../src/renderer/src')
const MARKS = /^(?:html|:root)[^ ]*\[data-(?:dragging|split-drag|bin-open|bin-owns|bin-hushed|preview-up)\]/
const COMMON = /\[(?:data-slot|data-state|role|title|class|style|aria-[a-z]+)(?:[~|^$*]?=[^\]]*)?\]/g
const sheets = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? sheets(path) : /\.s?css$/.test(name) ? [path] : []
})
/** Cut at `mark`, never inside brackets. */
const cut = (text: string, mark: string): string[] => {
  const parts = ['']
  let deep = 0
  for (const one of text) {
    if ('([{'.includes(one)) deep++
    if (')]}'.includes(one)) deep--
    if (one === mark && !deep) parts.push('')
    else parts[parts.length - 1] += one
  }
  return parts.map((part) => part.trim()).filter(Boolean)
}

test('a rule that a carry turns on names its part by the part\'s own mark, never by one half the page wears', () => {
  const wide: string[] = []
  let read = 0
  for (const path of sheets(ROOT)) {
    const rules = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').matchAll(/(?:^|[;{}])\s*([^;{}]+)\{/g)
    for (const [, selectors] of rules) for (const selector of cut(selectors.replace(/\s+/g, ' '), ',')) {
      if (!MARKS.test(selector)) continue
      const parts = cut(selector, ' ')
      if (parts.length < 2) continue
      read++
      const last = parts.at(-1)!
      const choices = /^:is\((.*)\)$/.exec(last)
      for (const one of choices ? cut(choices[1], ',') : [last]) if (/^\*?$/.test(cut(one, ' ').at(-1)!.replace(COMMON, ''))) wide.push(`${path.slice(ROOT.length)}: ${selector}`)
    }
  }
  assert.ok(read >= 8, `the rules are read (${read} found)`)
  assert.deepEqual(wide, [])
})
