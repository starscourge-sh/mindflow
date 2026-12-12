import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reindent } from '../src/renderer/src/lib/reindent.ts'

// A power user with Vim on keeps Go notes in code blocks (the owner, 12 Dec: "vim style indentation feature e.g '=='").
// `gg=G` over a mis-indented function sets each line at its bracket depth, the way gofmt lays it out: `case` and
// `default:` at the switch's level, a function passed to a call one level in, its `})` back out, a line of only
// spaces emptied. Run again on its own output, nothing moves.
test('a mis-indented Go function comes out as gofmt lays it out, and stays put when done again', () => {
  const messy = [
    'func main() {',
    'fmt.Println("hi")',
    '\t\tfor i := 0; i < 3; i++ {',
    '\tswitch i {',
    '\t\tcase 0:',
    '\tfmt.Println("zero")',
    '\t\t\tdefault:',
    'fmt.Println("other")',
    '}',
    '\t}',
    '\t \t',
    '\tt.Run("x", func(t *testing.T) {',
    '\t\tt.Log("in")',
    '\t\t\t})',
    '}',
  ].join('\n')
  const gofmt = [
    'func main() {',
    '\tfmt.Println("hi")',
    '\tfor i := 0; i < 3; i++ {',
    '\t\tswitch i {',
    '\t\tcase 0:',
    '\t\t\tfmt.Println("zero")',
    '\t\tdefault:',
    '\t\t\tfmt.Println("other")',
    '\t\t}',
    '\t}',
    '',
    '\tt.Run("x", func(t *testing.T) {',
    '\t\tt.Log("in")',
    '\t})',
    '}',
  ].join('\n')
  assert.deepEqual(reindent(messy, 'go'), { text: gofmt })
  assert.deepEqual(reindent(gofmt, 'golang'), { text: gofmt })
})

// Braces in comments and strings are words, not nesting: a `/* */` over two lines holding a `{`, a `//` line with
// one, a string with one. The comment's second line sits with its first; a raw string's second line is the string's
// own words and is never moved. A block with no indents yet takes the two spaces `>>` uses.
test('braces inside comments and strings do not count, and a raw string is never touched', () => {
  const messy = [
    'func f() {',
    '/* a comment { with',
    '    an open brace */',
    '// this is a single line comment {',
    's := "a { in a string"',
    'r := `raw {',
    '   string`',
    'return',
    '}',
  ].join('\n')
  assert.deepEqual(reindent(messy, 'go'), {
    text: [
      'func f() {',
      '  /* a comment { with',
      '  an open brace */',
      '  // this is a single line comment {',
      '  s := "a { in a string"',
      '  r := `raw {',
      '   string`',
      '  return',
      '}',
    ].join('\n'),
  })
})

// `==` on one line, `3==`, `=j`: only the lines asked for move; the ones around keep their indent, wrong or not.
test('only the lines asked for move', () => {
  const messy = ['func f() {', 'a()', 'b()', '}'].join('\n')
  assert.deepEqual(reindent(messy, 'go', { first: 1, last: 1 }), { text: ['func f() {', '  a()', 'b()', '}'].join('\n') })
})

// JSON indented by four spaces keeps four: the block's own step is read from it, and a `}` inside a string is a word.
test('JSON keeps the step it already uses', () => {
  const messy = ['{', '    "a": [', '    1,', '            2', '    ],', '"b": {"c": "}"},', '    "d": true', '}'].join('\n')
  const tidy = ['{', '    "a": [', '        1,', '        2', '    ],', '    "b": {"c": "}"},', '    "d": true', '}'].join('\n')
  assert.deepEqual(reindent(messy, 'json'), { text: tidy })
})

// Outside Go, a switch's cases sit inside it and their lines one further in, as JavaScript and C are written.
test('a JavaScript switch keeps its cases inside it', () => {
  const messy = ['switch (x) {', 'case 1:', 'go()', 'break', 'default:', 'stop()', '}'].join('\n')
  const tidy = ['switch (x) {', '  case 1:', '    go()', '    break', '  default:', '    stop()', '}'].join('\n')
  assert.deepEqual(reindent(messy, 'js'), { text: tidy })
})

// Python's indents are its meaning: moving them would change what the code does, so `=` leaves them and says why.
test('Python is left as it is, with the reason', () => {
  const code = ['def f():', '        return {', '  "a": 1}'].join('\n')
  assert.deepEqual(reindent(code, 'py'), { left: "Python's indents are its meaning: left as they are" })
})
