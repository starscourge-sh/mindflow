// Run with: node --test test/code-guess.test.ts
// A code block with no language set is guessed at (lib/lowlight.ts). Someone jotting down how a language writes its
// comments gets a block of only comments: it is coloured as code. A table pasted from a terminal is not guessed at
// (it was painted as Python, every apostrophe opening a string), and a web address or a path's star does not change that.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lowlight, wantGrammars, whenGrammars } from '../src/renderer/src/lib/lowlight.ts'

type Tree = { value?: string; children?: Tree[]; properties?: { className?: string[] } }
/** The words lowlight coloured as a comment, each run as one string. */
const comments = (code: string): string[] => {
  const found: string[] = []
  const text = (part: Tree): string => part.value ?? (part.children ?? []).map(text).join('')
  const walk = (part: Tree): void => {
    if (part.properties?.className?.some((name) => /comment/.test(name))) found.push(text(part))
    else for (const child of part.children ?? []) walk(child)
  }
  walk(lowlight.highlightAuto(code) as unknown as Tree)
  return found
}
const painted = (code: string): boolean => JSON.stringify(lowlight.highlightAuto(code)).includes('hljs-')

test('the grammars come in', async () => {
  await new Promise<void>((done) => (whenGrammars(done), wantGrammars()))
})

test('a block of only comments is coloured as comments, each way of writing one', () => {
  assert.deepEqual(comments('// this is a single line comment\n\n/*\n*/'), ['// this is a single line comment', '/*\n*/'])
  assert.ok(comments('# a note to self\n# and another').length, 'a hash comment')
  assert.ok(comments('-- a note to self\n-- and another').length, 'a double dash comment')
  assert.ok(comments('<!-- a note to self -->').length, 'a page comment')
})

test('a table pasted from a terminal stays plain, web addresses and paths included', () => {
  const table = ["Mother's Day Cards                             336", "    MC01   Mother's Day Counterline                  335", '-----------------------------------------------', "Valentine's Day Cards   https://example.com/cards   299", "    VP01   Valentine Promotion   src/*.ts      2"]
  assert.equal(painted(table.join('\n')), false)
})
