// Run with: node --test test/menu-icons.test.ts
// Every menu line the app can show gets a drawing: a line whose words no rule knows falls back to a blank (a quiet dot before 1 Dec),
// which the user has called out again and again ("why are there still places missing icons?").
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { menuRule } from '../src/renderer/src/components/ui/menu-icon-rules.ts'

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name)
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : []
})

test('every menu line has a drawing, never the fallback blank', () => {
  const missing = new Set<string>()
  for (const file of files('src/renderer/src')) {
    const text = readFileSync(file, 'utf8')
    // A menu line: { label: '…', … run: … } or { id: …, label: '…' } in a RowMenu / OptionsMenu list.
    // Its label may be a plain string or a choice between strings (a ? 'Stop putting it first' : 'Put it first').
    for (const m of text.matchAll(/\{\s*(?:id:\s*['"][^'"]+['"],\s*)?label:\s*([^,]+?),[^{}]*\brun:/g)) {
      if (m[0].includes('icon:')) continue
      for (const said of m[1].matchAll(/'([^'`$]+)'|"([^"`$]+)"/g)) {
        const label = said[1] ?? said[2]
        // A menu line starts with a capital; a lower-case piece is part of a sum of words, not a line.
        if (/^[A-Z]/.test(label) && !menuRule(label)) missing.add(`${label}  (${file})`)
      }
    }
  }
  assert.deepEqual([...missing], [], `give these menu lines a rule in menu-icon.tsx:\n${[...missing].join('\n')}`)
})

// A line that opens a submenu ({ label: 'Group', items: … }) has no `run:`, so the test above never saw it: Writing's
// "Group" stood blank between "Sort" and "Search in Writing" (the owner, 18 Dec: "no icon...?"). And the choices a list
// offers to sort or group by (a `Choice[]`), shown as that submenu's lines: its "None" stood blank under "Group".
/** Titles over a run of lines in ⌘K and in a task's keys, drawn with no icon of their own. */
const TITLES = new Set(['This note', 'Headings', 'Do'])
test('every line that opens a submenu, and every choice listed for a list\'s menu, has a drawing', () => {
  const missing = new Set<string>()
  for (const file of files('src/renderer/src')) {
    const text = readFileSync(file, 'utf8')
    for (const m of text.matchAll(/\{\s*label:\s*([^,]+?),[^{}]*?\bitems:/g)) {
      // A section's heading ({ label: 'This note', items: … } typed Section) is a title over lines, not a line.
      if (m[0].includes('icon:') || /Section\s*=\s*$/.test(text.slice(Math.max(0, m.index - 24), m.index))) continue
      for (const said of m[1].matchAll(/'([^'`$]+)'|"([^"`$]+)"/g)) {
        const label = said[1] ?? said[2]
        if (/^[A-Z]/.test(label) && !TITLES.has(label) && !menuRule(label)) missing.add(`${label}  (${file})`)
      }
    }
    for (const list of text.matchAll(/:\s*Choice\[\]\s*=\s*\[([^\n]*)/g)) {
      for (const said of list[1].matchAll(/label:\s*(?:'([A-Z][^']*)'|"([A-Z][^"]*)")/g)) if (!menuRule(said[1] ?? said[2])) missing.add(`${said[1] ?? said[2]}  (${file})`)
    }
  }
  assert.deepEqual([...missing], [], `give these menu lines a rule in menu-icon-rules.ts:\n${[...missing].join('\n')}`)
})

// The menus drawn line by line (a ticked choice, a switch): <DropdownMenuRadioItem>Paper pages</…>, or a list of
// { id, label } choices mapped into them, kept beside the menu or in a file of its folder it imports (the PDF
// reader's Pages menu). Missed once: their lines have no `run:`, so the test above never saw them.
const MENU_LINE = /<(?:Dropdown|Context)Menu(?:Radio|Checkbox|Sub)?(?:Item|Trigger)\b(?:[^>]|=>)*>\s*([A-Z][^<{]*)/g
const CHOICE = /\{\s*id:\s*['"][^'"]+['"],\s*label:\s*(?:'([A-Z][^']*)'|"([A-Z][^"]*)")/g
test('every menu line drawn by hand, and every choice listed for one, has a drawing', () => {
  const missing = new Set<string>()
  for (const file of files('src/renderer/src')) {
    const text = readFileSync(file, 'utf8')
    if (!/Menu(?:Radio|Checkbox)Item\b/.test(text) || file.includes('/components/ui/') || file.includes('tiptap-ui-primitive')) continue
    for (const m of text.matchAll(MENU_LINE)) if (!menuRule(m[1].trim())) missing.add(`${m[1].trim()}  (${file})`)
    // The lists mapped into its ticked lines: LOOKS.map((one) => <DropdownMenuRadioItem …>{one.label}…
    const lists = [...text.matchAll(/\b([A-Z][A-Z_]+)(?:\.filter\(.*?\))?\.map\(\(\w+\)\s*=>\s*\(?\s*<(?:Dropdown|Context)Menu(?:Radio|Checkbox)Item/g)].map((m) => m[1])
    const near = [file, ...[...text.matchAll(/from\s+['"]\.\/([\w-]+)['"]/g)].flatMap((m) => ['.ts', '.tsx'].map((end) => join(file, '..', m[1] + end)))]
    for (const list of lists) for (const one of near) {
      let source = ''
      try { source = readFileSync(one, 'utf8') } catch { continue }
      const kept = source.match(new RegExp(`const ${list}\\b[^=]*=\\s*\\[([\\s\\S]*?)\\n?\\]`))
      for (const m of kept?.[1].matchAll(CHOICE) ?? []) if (!menuRule(m[1] ?? m[2])) missing.add(`${m[1] ?? m[2]}  (${one})`)
    }
    // A list written in place: [{ label: 'Snap to the grid', … }].map(({ label }) => <DropdownMenuCheckboxItem …
    for (const m of text.matchAll(/\[((?:[^[\]]|\[[^[\]]*\])*)\]\.map\(\([^)]*\)\s*=>\s*\(?\s*<(?:Dropdown|Context)Menu(?:Radio|Checkbox)Item/g)) {
      for (const said of m[1].matchAll(/label:\s*(?:'([A-Z][^']*)'|"([A-Z][^"]*)")/g)) if (!menuRule(said[1] ?? said[2])) missing.add(`${said[1] ?? said[2]}  (${file})`)
    }
  }
  assert.deepEqual([...missing], [], `give these menu lines a rule in menu-icon-rules.ts:\n${[...missing].join('\n')}`)
})

// A ticked line or a switch draws its icon as a plain line does: the rules above are only seen if the line asks for them.
test('ticked menu lines and switches set their icon in front, as plain lines do', () => {
  for (const file of ['src/renderer/src/components/ui/dropdown-menu.tsx', 'src/renderer/src/components/ui/context-menu.tsx']) {
    const text = readFileSync(file, 'utf8')
    for (const m of text.matchAll(/function (\w+(?:Radio|Checkbox)Item)\b([\s\S]*?)\n}\n/g)) {
      assert.ok(m[2].includes('withMenuIcon(children)'), `${m[1]} in ${file} draws its words without their icon`)
    }
  }
})

// Files' first line for a file used by no note, chosen by its kind in media-view.tsx (mediaMenu), so read by no scan above.
test("every kind's first line in Files' menu has its icon", () => {
  for (const label of ['Look at it', 'Open in the reader', 'Play it', 'Preview it', 'Open in its app']) assert.ok(menuRule(label), label)
})

// One drawing, one meaning (11 Nov): "Open" and "Open in…" shared the arrow, a new tab and the side shared the two
// columns, and "Hide until…" wore private's closed eye.
test('the ways to open a thing each have a drawing of their own, and hiding until a day is not the closed eye of private', () => {
  const ways = ['Open', 'Open in…', 'Open in a new tab', 'Open to the side', 'Open in a new window', 'Read'].map(menuRule)
  assert.equal(new Set(ways).size, ways.length)
  assert.ok(!ways.includes(null))
  assert.notEqual(menuRule('Hide until…'), menuRule('Make it private'))
  assert.equal(menuRule('Hide until…'), menuRule('Hidden until Fri 13 Nov'))
  assert.ok(menuRule('Hide until…'))
})

// The block menu draws its lines with <MenuGlyph label="…" />: "Block" (the menu for the whole line a link sits on)
// had no rule and showed the quiet dot (the user, 14 Nov: "what is that 'block' icon").
test('every <MenuGlyph label="…" /> has a drawing', () => {
  const missing = new Set<string>()
  for (const file of files('src/renderer/src')) {
    const text = readFileSync(file, 'utf8')
    for (const m of text.matchAll(/<MenuGlyph\s+label=["']([^"']+)["']/g)) if (!menuRule(m[1])) missing.add(`${m[1]}  (${file})`)
  }
  assert.deepEqual([...missing], [], `give these menu lines a rule in menu-icon-rules.ts:\n${[...missing].join('\n')}`)
})

// ⌘K's Actions whose names are built from what they act on, so read by no scan above (the owner, 27 and 29 Nov: a bare
// place where "Go again: Chip at the wall for ten minutes", "What's new" and "Footer to the bottom" had no drawing).
test('⌘K actions named from what they act on have a drawing', () => {
  for (const label of ['Go again: Chip at the wall for ten minutes, 10 min', 'What’s new', 'Define ephemeral', 'I have 30 minutes', 'What can Haligtree do?', 'What Haligtree means by a gem', 'Keep “sonder” as a note', 'Mark 3 done', 'Take 2 out of the queue']) assert.ok(menuRule(label), label)
})

// A right-click menu on a row (a folder, a project, a note, a question, a book, a deck, a person, a sidebar section):
// no two of its lines wear one drawing, so each reads apart at a glance (the owner, 16 Dec: a folder's “Rename…” and
// “Change icon…” both wore the pencil). Lines read as one menu when they sit within a few lines of each other in the
// source; the words one line chooses between (a ? 'Pin' : 'Unpin') are one line, and so are lines never shown together,
// listed below with why.
const ROW_MENUS = ['side-folder-section.tsx', 'kept-groups.tsx', 'side-projects.tsx', 'projects-view.tsx', 'questions-view.tsx', 'source-page.tsx',
  'books.tsx', 'book-box.tsx', 'decks.tsx', 'deck-shelf.tsx', 'tag-read.tsx'].map((name) => join('src/renderer/src/components/haligtree', name)).concat('src/renderer/src/lib/side-sections.ts')
// One or the other, never both: a person is either made a character of a work or has one to change (source-page.tsx).
const APART = [['Change the work…', 'Make a character of a work…']]
test('no right-click menu on a row has two lines wearing one drawing', () => {
  const twins: string[] = []
  for (const file of ROW_MENUS) {
    const text = readFileSync(file, 'utf8')
    const lines = [...text.matchAll(/\{\s*(?:id:\s*['"][^'"]+['"],\s*)?label:\s*([^,]+?),[^{}]*\brun:/g)].filter((m) => !m[0].includes('icon:'))
      .map((m) => ({ at: text.slice(0, m.index).split('\n').length, words: [...m[1].matchAll(/'([^'`$]+)'|"([^"`$]+)"/g)].map((s) => s[1] ?? s[2]).filter((one) => /^[A-Z]/.test(one)) }))
    let menu: typeof lines = []
    const read = (): void => {
      for (let a = 0; a < menu.length; a++) for (let b = a + 1; b < menu.length; b++) for (const one of menu[a].words) for (const other of menu[b].words) {
        if (one === other || APART.some((pair) => pair.includes(one) && pair.includes(other))) continue
        const drawing = menuRule(one)
        if (drawing && drawing === menuRule(other)) twins.push(`${one} / ${other}  (${file}:${menu[a].at})`)
      }
      menu = []
    }
    for (const line of lines) { if (menu.length && line.at - menu[menu.length - 1].at > 4) read(); menu.push(line) }
    read()
  }
  assert.deepEqual(twins, [], `give one line of each pair its own drawing in menu-icon-rules.ts:\n${twins.join('\n')}`)
})

// A task's menu as one reads it: its lines come from four files (tasks-view.tsx, task-about.tsx, open-items, capture-links),
// so the look at one file above never met two of them together. "Mark it done" and "Add a subtask" wore one tick (22 Dec).
test('no two lines of a task\'s right-click menu wear one drawing', () => {
  const lines = ['Date: Today 10:00', 'Repeat', 'How long it takes', 'Start a focus session, 25 min', 'Try it for 5 minutes', 'Mark it done', 'Skip this time', 'Add a subtask', 'Make it a subtask of…', 'Open in…', 'Add a thought…', 'Move to…', 'Share', 'Make it private', 'Move to the Bin']
  const by = new Map<unknown, string[]>()
  for (const one of lines) by.set(menuRule(one), [...(by.get(menuRule(one)) ?? []), one])
  assert.deepEqual([...by].filter(([drawing, on]) => !drawing || on.length > 1).map(([, on]) => on), [])
})

// A ticked line in a ⋯ menu ({ label, on, set }, options-menu.tsx) has no `run:`, and a sort's turned-round order
// ({ reverse: { id, label } }) is a line of its own: both went unseen above, so "Eisenhower matrix" stood blank over
// "Your order" in Tasks' ⋯ menu and Files' "Longest" in its Sort (the owner, 18 Dec: "im getting tired of pointing this out").
test('every ticked line of a ⋯ menu, every turned-round sort and every two-way row has a drawing', () => {
  const missing = new Set<string>()
  for (const file of files('src/renderer/src')) {
    const text = readFileSync(file, 'utf8')
    for (const m of text.matchAll(/\{\s*label:\s*([^,]+?),[^{}]*?\bset:/g)) {
      if (m[0].includes('icon:')) continue
      for (const said of m[1].matchAll(/'([^'`$]+)'|"([^"`$]+)"/g)) {
        const label = said[1] ?? said[2]
        if (/^[A-Z]/.test(label) && !menuRule(label)) missing.add(`${label}  (${file})`)
      }
    }
    for (const m of text.matchAll(/reverse:\s*\{\s*id:\s*'[^']+',\s*label:\s*'([A-Z][^']*)'/g)) if (!menuRule(m[1])) missing.add(`${m[1]}  (${file})`)
    // A two-way choice on one line (row-menu.tsx's pair: "Writing as", "Sidebar look") wears its words' drawing too (the owner, 18 Dec).
    for (const m of text.matchAll(/\brow:\s*'([A-Z][^']*)'/g)) if (!menuRule(m[1])) missing.add(`${m[1]}  (${file})`)
  }
  assert.deepEqual([...missing], [], `give these menu lines a rule in menu-icon-rules.ts:\n${[...missing].join('\n')}`)
})
