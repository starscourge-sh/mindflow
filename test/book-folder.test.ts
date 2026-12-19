// Run with: node --test test/book-folder.test.ts
// "Book as a folder" with kept things (19 Dec, the owner: "will the new format work well with this? make sure that the
// folder has the gems?"). An everyday reader keeps their book as a folder beside an Obsidian vault's own files, on a
// build that had already written it the old way, then marks, unmarks, changes a gem's kind, bins one, quits and moves
// one: the folder follows through the same layout as Export (layoutBook) and the real sync (keepFolder), each gem once
// under Gems/<Kind>/<its folders>/ with its facts in its frontmatter, every move a rename, nothing of theirs touched.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { layoutBook } from '../src/main/premium-export.ts'
import { keepFolder, kept, MANIFEST } from '../src/main/book-folder.ts'

const render = (body: unknown, nameOf: (id: string) => string | undefined): string =>
  String(body ?? '').replace(/\[\[id:([^\]]+)\]\]/g, (_, id: string) => `[[${nameOf(id) ?? id}]]`)

/** Every Markdown file in the folder, as paths from its top. */
const mdFiles = (dir: string): string[] =>
  (readdirSync(dir, { recursive: true }) as string[]).map((one) => one.split('\\').join('/')).filter((one) => one.endsWith('.md')).sort()

test('the book as a folder keeps every gem once under Gems, and follows marking, kind, the Bin and a restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'haligtree-book-folder-'))
  const db = new DatabaseSync(':memory:')
  try {
    db.exec(`
      create table settings (key text primary key, value text not null);
      create table note_groups (id text, list text, name text, parent_id text, folder integer);
      create table captures (id text, title text, body text, kind text, status text, private integer, captured_at text, attribution text, medium text, fields text, folder_id text, remembered_at text, origin_id text);
    `)
    const group = db.prepare('insert into note_groups values (?, ?, ?, ?, 1)')
    group.run('films', 'folders', 'Films', null)
    group.run('seen', 'folders', 'Seen', 'films')
    group.run('passages', 'folders', 'Passages', null)
    db.prepare("insert into settings values ('passagesFolder', ?)").run(JSON.stringify('passages'))
    const add = db.prepare('insert into captures values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    add.run('page', 'On colour', 'Colour is a sensation.', 'note', 'filed', 0, '2026-11-02', null, null, null, 'seen', null, null)
    add.run('index', 'Film index', 'Start at [[id:page]].', 'note', 'filed', 0, '2026-11-02', null, null, null, 'films', null, null)
    add.run('quote', 'Stay hungry', 'Stay hungry.', 'quote', 'filed', 0, '2026-11-05', 'Steve Jobs', null, '{"location":"p. 42","_kept":1}', 'seen', '2026-11-05', null)
    add.run('term', 'petrichor', 'petrichor', 'word', 'filed', 0, '2026-11-06', null, null, '{"definition":"The smell of rain on dry earth."}', null, '2026-11-06', null)
    add.run('link', 'A good read', 'null', 'link', 'filed', 0, '2026-11-07', null, null, '{"url":"https://example.com/read"}', null, '2026-11-07', null)
    add.run('secret', 'My secret', 'Only mine.', 'quote', 'filed', 1, '2026-11-08', null, null, null, 'seen', '2026-11-08', null)
    add.run('line', 'A kept line', 'Colour is a sensation.', 'passage', 'filed', 0, '2026-11-09', null, null, null, 'passages', '2026-11-09', 'page')

    // The folder as the build before kept things left it: the passage was a gem row, its file at Gems/<name>.md. And the
    // vault's own files beside the book's: one in a folder the app writes to, and Obsidian's settings.
    mkdirSync(join(dir, 'Gems'), { recursive: true })
    writeFileSync(join(dir, 'Gems', 'A kept line.md'), '# A kept line\n\nOld words.\n')
    writeFileSync(join(dir, MANIFEST), JSON.stringify({ files: ['Gems/A kept line.md'], ids: { 'Gems/A kept line.md': 'line' } }))
    mkdirSync(join(dir, 'Films', 'Seen'), { recursive: true })
    writeFileSync(join(dir, 'Films', 'Seen', 'mine.md'), 'my own words')
    mkdirSync(join(dir, '.obsidian'))
    writeFileSync(join(dir, '.obsidian', 'app.json'), '{}')

    let state = kept()
    const sync = () => {
      const { files, owners } = layoutBook(db, render, { folder: true })
      return keepFolder(dir, files, owners, null, state)
    }
    const read = (path: string): string => readFileSync(join(dir, path), 'utf8')

    // First pass: every gem under Gems/<Kind>/<its folders>/, saying so in its first lines with its facts as properties.
    const first = await sync()
    assert.equal(first.moved, 1, "the old build's passage file is renamed into its new place, not written beside it")
    assert.deepEqual(mdFiles(dir), [
      'Films/Film index.md', 'Films/Seen/On colour.md', 'Films/Seen/mine.md',
      'Gems/Links/A good read.md', 'Gems/Passages/A kept line.md', 'Gems/Quotes/Films/Seen/Stay hungry.md', 'Gems/Terms/petrichor.md', 'People/Steve Jobs.md',
      'README.md'
    ])
    assert.match(read('Gems/Quotes/Films/Seen/Stay hungry.md'), /^---\ngem: true\nkind: "quote"\nfolder: "Films\/Seen"\n[\s\S]*\nwho: "Steve Jobs"\n[\s\S]*\nlocation: "p\. 42"\n[\s\S]*---\n/)
    assert.doesNotMatch(read('Gems/Quotes/Films/Seen/Stay hungry.md'), /_kept/)
    assert.match(read('Gems/Terms/petrichor.md'), /^---\ngem: true\nkind: "word"\n[\s\S]*\ndefinition: "The smell of rain on dry earth\."\n[\s\S]*---\n/)
    assert.match(read('Gems/Links/A good read.md'), /^---\ngem: true\nkind: "link"\n[\s\S]*\nurl: "https:\/\/example\.com\/read"\n[\s\S]*---\n/)
    // The book's Passages folder is Gems/Passages itself, and its frontmatter still names it, so bringing it back puts it there.
    assert.match(read('Gems/Passages/A kept line.md'), /^---\ngem: true\nkind: "passage"\nfolder: "Passages"\n/)
    assert.match(read('Gems/Passages/A kept line.md'), /Kept from \[\[On colour\]\]/)
    assert.ok(!mdFiles(dir).some((one) => one.includes('My secret')), 'a private gem is never written')

    // Marked to remember: its file moves from Films/Seen to Gems/Notes/Films/Seen under the same name, so [[On colour]] holds.
    db.prepare("update captures set remembered_at = '2026-12-19' where id = 'page'").run()
    const marked = await sync()
    assert.equal(marked.moved, 1)
    assert.ok(!existsSync(join(dir, 'Films', 'Seen', 'On colour.md')))
    assert.equal(mdFiles(dir).filter((one) => one.endsWith('/On colour.md')).join(), 'Gems/Notes/Films/Seen/On colour.md')
    assert.match(read('Gems/Notes/Films/Seen/On colour.md'), /^---\ngem: true\nkind: "note"\nfolder: "Films\/Seen"\n/)
    assert.match(read('Films/Film index.md'), /\[\[On colour\]\]/)
    assert.equal(read('Films/Seen/mine.md'), 'my own words', 'the folder it left still holds their own file, untouched')

    // Unmarked: back where it was, no longer saying gem; Gems/Notes, now empty, goes.
    db.prepare("update captures set remembered_at = null where id = 'page'").run()
    assert.equal((await sync()).moved, 1)
    assert.doesNotMatch(read('Films/Seen/On colour.md'), /gem: true/)
    assert.ok(!existsSync(join(dir, 'Gems', 'Notes')))

    // A quote made a term: from Quotes to Terms, its kind said anew; the emptied Quotes folders go.
    db.prepare("update captures set kind = 'word' where id = 'quote'").run()
    assert.equal((await sync()).moved, 1)
    assert.match(read('Gems/Terms/Films/Seen/Stay hungry.md'), /\nkind: "word"\n/)
    assert.ok(!existsSync(join(dir, 'Gems', 'Quotes')))

    // A gem binned leaves the folder.
    db.prepare("update captures set status = 'discarded' where id = 'link'").run()
    assert.equal((await sync()).removed, 1)
    assert.ok(!existsSync(join(dir, 'Gems', 'Links')))

    // After a restart (this run's memory gone, only the folder's list left), a gem moved to another folder is renamed too.
    state = kept()
    db.prepare("update captures set folder_id = 'films' where id = 'quote'").run()
    const after = await sync()
    assert.equal(after.moved, 1)
    assert.ok(existsSync(join(dir, 'Gems', 'Terms', 'Films', 'Stay hungry.md')))
    assert.equal(mdFiles(dir).filter((one) => one.includes('Stay hungry')).length, 1, 'one file for one gem, never a copy')
    assert.equal(mdFiles(dir).filter((one) => one.includes('On colour')).length, 1)

    // Nothing the app did not write was touched.
    assert.equal(read('Films/Seen/mine.md'), 'my own words')
    assert.equal(read('.obsidian/app.json'), '{}')
  } finally {
    db.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
