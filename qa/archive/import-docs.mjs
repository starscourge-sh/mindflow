// Import… with a Word document, an EPUB book and a BibTeX file (asked 29 Oct), as a first-timer bringing their thesis
// folder in picks all three at once: the Word file becomes one page in Writing (its heading, its bold words), the book
// a page a chapter in a folder named after it under "Files", and the .bib file's entries works in Sources, once each
// however often it is imported. The files are made here: the Word file by the Mac's own converter from HTML, the
// book zipped with fflate; nothing is fetched.
//   QA_DATA=<a copy of the seeded sandbox> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 QA_ARGS=--sandbox node qa/import-docs.mjs
import { execFileSync } from 'child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { strToU8, zipSync } from 'fflate'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const dir = mkdtempSync(join(tmpdir(), 'haligtree-qa-docs-'))
writeFileSync(join(dir, 'draft.html'), '<html><body><h1>Thesis draft</h1><p>The <b>second chapter</b> argues that walking is a way of reading a city.</p></body></html>')
execFileSync('/usr/bin/textutil', ['-convert', 'docx', '-output', join(dir, 'Thesis draft.docx'), join(dir, 'draft.html')], { timeout: 30000 })
const chapter = (title, words) => strToU8(`<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1><p>${words}</p></body></html>`)
writeFileSync(join(dir, 'Walking.epub'), zipSync({
  mimetype: strToU8('application/epub+zip'),
  'META-INF/container.xml': strToU8('<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'),
  'OEBPS/book.opf': strToU8('<?xml version="1.0"?><package><metadata><dc:title>Walking, a History</dc:title></metadata><manifest><item id="one" href="one.xhtml" media-type="application/xhtml+xml"/><item id="two" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="one"/><itemref idref="two"/></spine></package>'),
  'OEBPS/one.xhtml': chapter('The first steps', 'People walked before they wrote, and the first roads were paths worn by feet.'),
  'OEBPS/two.xhtml': chapter('Cities on foot', 'A city read on foot is a different city from the one seen from a car window.')
}))
writeFileSync(join(dir, 'refs.bib'), '@book{solnit2000,\n  author = {Solnit, Rebecca},\n  title = {Wanderlust: A History of Walking},\n  publisher = {Viking},\n  year = {2000}\n}\n@article{gros2014, author = "Gros, Frédéric and Howe, John", title = {A {Philosophy} of Walking}, journal = {Verso}, year = 2014}\n')

const { check, done } = checks()
const s = await sandbox({ width: 1400, height: 900 })
const { h, v, electron, close } = s
const importNow = (paths) => electron.evaluate(async ({ dialog, Menu }, paths) => {
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: paths })
  const find = (menu, label = '') => { for (const one of menu?.items ?? []) { if (/^Files/.test(one.label) && /import/i.test(label)) return one; const deep = find(one.submenu, one.label); if (deep) return deep } return null }
  find(Menu.getApplicationMenu())?.click()
}, paths)
const waitFor = async (test, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await h.waitForTimeout(200)) if (await test()) return true; return false }
try {
  await v('settings:set', { sounds: false, hintRate: 0 })
  await importNow([join(dir, 'Thesis draft.docx'), join(dir, 'Walking.epub'), join(dir, 'refs.bib')])
  await waitFor(() => h.evaluate(() => !!document.querySelector('[data-import-done]')))
  const notice = await h.evaluate(() => document.querySelector('[data-import-done]')?.textContent ?? '')
  check('the notice names each file and what it made', /Thesis draft\.docx: one page/.test(notice) && /Walking\.epub: 2 chapters/.test(notice) && /refs\.bib: 2 works added to Sources/.test(notice), notice)
  const pages = await v('items', 'article')
  const draft = pages.find((one) => one.title === 'Thesis draft')
  // Bold as the page keeps it: Markdown's ** as it came in, or a bold mark once the editor has read it.
  const draftBody = draft ? JSON.stringify((await v('item', draft.id))?.body ?? '') : ''
  const bold = /\*\*second chapter\*\*/.test(draftBody) || /"marks":\[[^\]]*"bold"[^\]]*\][^}]*"text":"second chapter"|"text":"second chapter"[^}]*"marks":\[[^\]]*"bold"/.test(draftBody)
  check('the Word file is one page, its bold words kept', pages.filter((one) => one.title === 'Thesis draft').length === 1 && bold, draftBody.slice(0, 300))
  check('the book is a page a chapter', ['The first steps', 'Cities on foot'].every((title) => pages.some((one) => one.title === title)))
  const folders = await v('folders')
  const files = folders.find((one) => one.name === 'Files' && !one.parent)
  check('the book has a folder of its own under "Files"', !!files && folders.some((one) => one.name === 'Walking, a History' && one.parent === files.id))
  const works = await v('works')
  const solnit = works.find((one) => one.title === 'Wanderlust: A History of Walking')
  check('a .bib entry is a work in Sources, its author and year read', solnit?.authors === 'Rebecca Solnit' && solnit?.year === '2000', JSON.stringify(solnit))
  check('braces and two authors read right', works.some((one) => one.title === 'A Philosophy of Walking' && one.authors === 'Frédéric Gros; John Howe'))

  // Imported again by mistake: nothing twice.
  await h.evaluate(() => document.querySelector('[data-import-done] button[data-autofocus]')?.click())
  await importNow([join(dir, 'Thesis draft.docx'), join(dir, 'Walking.epub'), join(dir, 'refs.bib')])
  await waitFor(() => h.evaluate(() => /already/.test(document.querySelector('[data-import-done]')?.textContent ?? '')))
  const again = await h.evaluate(() => document.querySelector('[data-import-done]')?.textContent ?? '')
  check('a second import makes nothing twice', /Thesis draft\.docx: already here/.test(again) && /Walking\.epub: already here/.test(again) && /0 works added to Sources, 2 already there/.test(again), again)
} catch (error) {
  check('the journey ran to the end', false, String(error))
} finally {
  await close()
  rmSync(dir, { recursive: true, force: true })
}
done()
