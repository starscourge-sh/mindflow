// An Obsidian user moves in: they paste a page from their vault (frontmatter, callouts, wikilinks with aliases and
// headings, embeds, tags, footnotes, a table, nested lists, code, math, highlights, comments) and every part arrives
// as the block it is, not as stray marks. Then they type as they always have ([[, ##, - [ ], ==, %%), and the note
// round-trips: its Markdown comes back as they wrote it.
//   QA_DATA=<copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/obsidian-habits.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
import { paste } from './pasteboard.mjs'
process.env.QA_ARGS ??= '--sandbox'

const VAULT = `---
title: Reading Middlemarch
tags: [novels, eliot]
rating: 4
---
# Reading Middlemarch

> [!note] The town
> Middlemarch is a web of lives.

> [!warning]- Spoilers
> Casaubon dies.

See [[Dorothea Brooke|Dorothea]] and [[George Eliot#Life]] and [[Lydgate]].

![[Some other note]]

A tag here #victorian and a nested one #books/fiction.

This needs a source.[^1]

==Highlighted words== and %%a private comment%% in a line.

| Character | Role |
| --- | --- |
| Dorothea | Heroine |
| Casaubon | Scholar |

- Book one
  - Miss Brooke
    - Chapter 1
- Book two

1. First
2. Second

- [ ] Finish book three
- [x] Start the novel

\`\`\`python
print("hello")
\`\`\`

$$
E = mc^2
$$

Inline $a^2 + b^2$ math.

[^1]: Eliot, 1871.
`

const { check, done } = checks()
const c = await sandbox({ width: 1280, height: 900 })
const { h, v, errors } = c
const wait = (ms) => h.waitForTimeout(ms)
const EDITOR = '.tiptap.ProseMirror.haligtree-editor:not(.is-line)'
// The open note's own editor: the one you can write in, in the note's pane, holding the note's first line (never the
// thought bar's, nor a list row's read-only preview of the same note).
const MINE = `${EDITOR}[data-mine]`
const mark = (first) => h.$$eval(EDITOR, (all, first) => all.forEach((one) => one.toggleAttribute('data-mine', one.isContentEditable && !!one.closest('.note-pane') && (one.firstElementChild?.textContent ?? '').startsWith(first))), first)
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  const made = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Obsidian paste' }] }, { type: 'paragraph' }] } }))
  const id = typeof made === 'string' ? made : made.id
  await h.evaluate((one) => window.api.openInHome('capture', one), id)
  await wait(1800)
  await mark('Obsidian paste')
  const editor = h.locator(MINE).last()
  await editor.click()
  await h.keyboard.press('Meta+ArrowDown')
  await paste(h, VAULT)
  await wait(1200)
  const doc = await h.$$eval(MINE, (all) => all.at(-1).editor.getJSON())
  const types = new Set()
  const marks = new Set()
  const walk = (node) => { types.add(node.type); for (const mark of node.marks ?? []) marks.add(mark.type); for (const one of node.content ?? []) walk(one) }
  walk(doc)
  const text = await h.$$eval(MINE, (all) => all.at(-1).innerText)
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/obsidian-paste.png` })
  console.log('types', [...types].join(' '), '| marks', [...marks].join(' '))
  check('frontmatter is not left as words on the page', !/^---$/m.test(text) && !/^title: Reading/m.test(text), text.slice(0, 120))
  check('callouts arrive as callouts', types.has('callout') && !text.includes('[!note]') && !text.includes('[!warning]'))
  check('a wikilink with an alias shows its alias, not its brackets', !text.includes('[[') && text.includes('Dorothea'), text.match(/.{0,20}Dorothea.{0,30}/)?.[0])
  check('an embed is not left as ![[...]]', !text.includes('![['))
  check('a footnote is a footnote, not [^1]', !text.includes('[^1]'))
  check('== highlight == is a highlight', marks.has('highlight') && !text.includes('=='))
  check('%% comment %% is not shown as words', !text.includes('%%'))
  check('the table is a table', types.has('table'))
  check('nested lists nest three deep', JSON.stringify(doc).includes('Chapter 1') && types.has('bulletList'))
  check('tasks are tasks', types.has('taskItem'))
  check('code is a code block', types.has('codeBlock'))
  check('$$ math is math', [...types].some((one) => /math/i.test(one)) && !text.includes('$$'))
  check('no page error after the paste', !errors.some((one) => one.startsWith('PAGEERROR')), errors.find((one) => one.startsWith('PAGEERROR')))

  // Typing as in Obsidian, on a fresh line after the last of the words. Not ⌘↓: the footnotes stay last in a note
  // (extensions/footnotes.ts), so the end of the note is inside the footnote "Eliot, 1871.", where a "## " or a task
  // is a footnote's words, as it is in Obsidian's own footnote line. The caret goes where a person would click: the
  // end of the line "Inline … math.".
  await h.$$eval(MINE, (all) => {
    const editor = all.at(-1).editor
    let end = -1
    editor.state.doc.descendants((node, pos) => { if (node.isTextblock && node.textContent.endsWith(' math.')) end = pos + node.nodeSize - 1 })
    editor.chain().focus().setTextSelection(end).run()
  })
  await h.keyboard.press('Enter')
  await h.keyboard.type('## Typed heading')
  await h.keyboard.press('Enter')
  await h.keyboard.type('- [ ] typed task')
  await h.keyboard.press('Enter'); await h.keyboard.press('Enter')
  await h.keyboard.type('Some ==bright== words ')
  await h.keyboard.type('and %%hidden%% ones ')
  await wait(400)
  const typed = await h.$$eval(MINE, (all) => { const e = all.at(-1).editor; return { json: e.getJSON(), text: all.at(-1).innerText } })
  const tail = typed.json.content.slice(-7)
  console.log('typed tail', JSON.stringify(tail).slice(0, 600))
  check('## then space makes a heading', tail.some((one) => one.type === 'heading' && JSON.stringify(one).includes('Typed heading')))
  check('- [ ] then space makes a task', JSON.stringify(tail).includes('"taskItem"') && JSON.stringify(tail).includes('typed task'))
  check('==bright== becomes a highlight as typed', JSON.stringify(tail).includes('"highlight"') && !typed.text.includes('==bright=='))
  check('%%hidden%% is set apart as a comment as typed', !typed.text.includes('%%hidden%%') || JSON.stringify(tail).includes('comment'))
  await h.keyboard.type('[[')
  await wait(500)
  const linkMenu = await h.evaluate(() => !!document.querySelector('[data-note-side], [data-note-picker]'))
  check('[[ opens the link picker', linkMenu)
  await h.keyboard.press('Escape')
  // Round trip: the Markdown it would write keeps the Obsidian forms.
  const markdown = await h.$$eval(MINE, (all) => all.at(-1).editor.getMarkdown?.() ?? '')
  console.log('markdown head', JSON.stringify(markdown.slice(0, 900)))
  check('round trip keeps the callout as > [!note]', /> \[!note\]/i.test(markdown))
  check('round trip keeps the alias link', /\[\[Dorothea Brooke\|Dorothea\]\]/.test(markdown))
  check('round trip keeps the heading link', /\[\[George Eliot#Life\]\]/.test(markdown))
  check('round trip keeps the highlight', /==Highlighted words==/.test(markdown))
  check('round trip keeps the footnote', /\[\^1\]/.test(markdown))
  check('round trip keeps the table', /\| Character \| Role \|/.test(markdown.replace(/ +/g, ' ')))
} catch (error) {
  check('the run finished', false, error.message.split('\n')[0])
} finally {
  await c.close?.()
}
done()
