// Run with: node --test test/measure-before-paint.test.ts
// Something measured and then moved must be moved before the browser paints, or the person sees it drawn in one place
// and then jump (the second-biggest cause of fixes in the 12 Dec audit). A size watch (ResizeObserver) reports after
// layout and before paint, but a React state set there is drawn only after that frame is painted, unless the set goes
// through flushSync. lib/before-paint.ts (`useBeforePaint`) does both: a watch made before the first paint, its sets
// drawn in the frame they were read in.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? (name === 'vendor' ? [] : files(path)) : /\.tsx?$/.test(name) ? [path] : []
})
// A React state's setter, not the page's own (style.setProperty, setAttribute) or a timer's.
const SETS_STATE = /\bset(?!Timeout|Interval|Attribute|Property|PointerCapture|Transform|LineDash|BlendFunc|TextSelection|Start|End)[A-Z]\w*\(/

/** The text of the call opened at `from` (the index of its `(`), up to its matching `)`. */
function callAt(text: string, from: number): string {
  let depth = 0
  for (let i = from; i < text.length; i++) {
    if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0) return text.slice(from, i + 1)
  }
  return text.slice(from)
}

/** Each size watch in the renderer whose report sets React state outside flushSync, as file:line. */
function lateWatches(): string[] {
  const found: string[] = []
  for (const file of files('src/renderer/src')) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(/new ResizeObserver\(/g)) {
      let report = callAt(text, match.index! + match[0].length - 1)
      // Handed a function by name: that function's own text, from where it is made to the watch.
      const named = /^\(\s*(\w+)\s*\)$/.exec(report)?.[1]
      if (named) {
        const made = text.lastIndexOf(`const ${named} = `, match.index!)
        if (made >= 0) report = text.slice(made, match.index!)
      }
      if (SETS_STATE.test(report) && !/flushSync/.test(report)) found.push(`${file}:${text.slice(0, match.index!).split('\n').length}`)
    }
  }
  return found
}

test('the surfaces fixed on 12 Dec measure before paint: Home cards, the format bar, the word aim, the contents rail', () => {
  const fixed = ['home-view.tsx', 'selection-menu.tsx', 'word-aim.tsx', 'table-of-contents.tsx']
  const late = lateWatches().filter((one) => fixed.some((name) => one.includes(`/${name}:`)))
  assert.deepEqual(late, [], `a size watch here sets state a frame late; use useBeforePaint (lib/before-paint.ts): ${late.join(', ')}`)
})

test('no new size watch sets React state a frame late (the count only goes down)', () => {
  // Counted 12 Dec after the first surfaces moved to useBeforePaint. Lower it as more move; never raise it.
  const KNOWN = 79
  const late = lateWatches()
  assert.ok(late.length <= KNOWN, `${late.length} size watches set state a frame late, more than the ${KNOWN} known: use useBeforePaint (lib/before-paint.ts) in the new one.\n${late.join('\n')}`)
})
