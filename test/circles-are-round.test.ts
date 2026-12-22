// Run with: node --test test/circles-are-round.test.ts
// Every rounded thing in the app wears Apple's continuous corner (main.css, `corner-shape: superellipse(1.4)`), under
// which a circle made by a rule of its own stands 9% proud at its four corners: the Bin's orbit never read as an arc of
// a circle for it (the owner, 19 and 20 Dec). Tailwind's `rounded-full` is given the round corner back once, for all; a
// stylesheet that rounds something whole says `corner-shape` itself. This reads every one and names those that do not.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const renderer = join(import.meta.dirname, '..', 'src/renderer/src')
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.(css|scss)$/.test(name) ? [path] : []
})

test('a circle or a capsule drawn by a stylesheet has round corners, not the app\'s continuous ones', () => {
  const bent = files(renderer).flatMap((path) => {
    const css = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (all) => all.replace(/[^\n]/g, ' '))
    return [...css.matchAll(/border-radius:\s*(?:50%|9{3,}px)\s*;/g)].flatMap(({ index }) => {
      const rule = css.slice(css.lastIndexOf('{', index), css.indexOf('}', index))
      return /corner-shape/.test(rule) ? [] : [`${relative(renderer, path)}:${css.slice(0, index).split('\n').length}`]
    })
  })
  assert.deepEqual(bent, [])
})
