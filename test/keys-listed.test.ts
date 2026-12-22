// Run with: node --test test/keys-listed.test.ts
// Settings › Keys and the “?” list are the one place every key is read and changed (the owner, 19 Dec: "a keybind page in
// settings where users have customize this"). Both draw lib/shortcuts.ts, and ⇧⌘M, ⇧⌘T and F2 were in menus for weeks and
// in neither. This reads the keys every menu line and tip says, and names those the list leaves out.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const renderer = join(import.meta.dirname, '..', 'src/renderer/src')
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
})
/** Not the app's own keys: the drawing board's tools (Excalidraw's, with its own list), and the page of parts only the builders open. */
const NOT_OURS = /excalidraw-canvas|design-language|lib\/(shortcuts|usage)\.ts/

test('every key a menu or a tip says is in the list of keys', () => {
  const unquoted = (text: string): string => text.replace(/\\(.)/g, '$1')
  const listed = new Set([...readFileSync(join(renderer, 'lib/shortcuts.ts'), 'utf8').matchAll(/keys: '((?:[^'\\]|\\.)*)'/g)].map((one) => unquoted(one[1])))
  const missing = files(renderer).filter((path) => !NOT_OURS.test(path)).flatMap((path) => {
    const text = readFileSync(path, 'utf8')
    // What the app can do (lib/powers.ts) names several for one power.
    return [...[...text.matchAll(/\bkeys: \[([^\]\n]*)\]/g)].flatMap((all) => [...all[1].matchAll(/(['"])((?:(?!\1)[^\\]|\\.)+)\1/g)].map((one) => Object.assign(one, { index: all.index }))), ...text.matchAll(/\bkeys(?:: |=)(['"])((?:(?!\1)[^\\\n]|\\.)+)\1/g), ...text.matchAll(/(['"`])[^'"`\n]* {2}([⌃⌥⇧⌘]+[^\s'"`]|F2)\1/g)]
      // “⌘-click” is listed as ⌘, which says what a click with it does.
      .map((one) => ({ keys: unquoted(one[2]).replace(/-click$/, ''), at: `${relative(renderer, path)}:${text.slice(0, one.index).split('\n').length}` }))
      .filter((one) => !listed.has(one.keys)).map((one) => `${one.keys}  ${one.at}`)
  })
  assert.deepEqual(missing, [])
})

test('no hint asks for a key on an Inbox note that the Inbox refuses', () => {
  // P is for kept notes since 19 Dec (KEEP_FIRST), H and R are gone; six hints and Getting started's second step still
  // sent a first-timer to the Inbox to press them (22 Dec).
  const said = files(renderer).flatMap((path) => readFileSync(path, 'utf8').split('\n').flatMap((line, at) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return []
    const wrong = line.match(/(?:press|with) [PHR]\b[^.'"`“]*\bInbox\b|\bInbox\b(?:(?!press W)[^.'"`])*(?:press|with) [PHR]\b/i)?.[0]
    return wrong ? [`${relative(renderer, path)}:${at + 1}  ${wrong}`] : []
  }))
  assert.deepEqual(said, [])
})
