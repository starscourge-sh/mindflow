// Run with: node --test test/cite-style.test.ts
// A student brings their Zotero collection in as a Better BibTeX file, then writes the same essay for three teachers:
// one wants APA, one MLA, one Chicago with footnotes. Each cite, note and works-cited line must be the style's own.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { entry, entryText, inText, note } from '../src/main/cite-style.ts'
import { fromBibtex } from '../src/main/zotero.ts'

const BIB = `@comment{jabref-meta: databaseType:bibtex;}
@book{shelley1831,
  title = {{Frankenstein}: Or, the Modern Prometheus},
  author = {Shelley, Mary},
  year = {1831},
  publisher = {Henry Colburn},
}
@article{kuhn2012, title = "The Structure of Scientific Revolutions", author = {Kuhn, Thomas S. and Hacking, Ian},
  journaltitle = {University of Chicago Press}, date = {2012-04-30}, doi = {10.7208/chicago/9780226458144.001.0001}}
`

test('a Better BibTeX file comes in as works, then reads right in APA, MLA and Chicago', () => {
  const [shelley, kuhn] = fromBibtex(BIB)
  assert.equal(fromBibtex(BIB).length, 2, 'the @comment is not a work')
  assert.deepEqual([shelley.title, shelley.authors, shelley.year, shelley.what], ['Frankenstein: Or, the Modern Prometheus', 'Shelley, Mary', '1831', 'Book'])
  assert.deepEqual([kuhn.authors, kuhn.year, kuhn.publisher], ['Kuhn, Thomas S.; Hacking, Ian', '2012', 'University of Chicago Press'])

  const cited = { ...shelley, work: shelley.title, page: '82' }
  assert.equal(inText(cited, 'apa'), '(Shelley, 1831, p. 82)')
  assert.equal(inText(cited, 'mla'), '(Shelley 82)')
  assert.equal(inText(cited, 'chicago'), '(Shelley 1831, 82)')
  assert.equal(inText({ ...kuhn, work: kuhn.title }, 'apa'), '(Kuhn & Hacking, 2012)')

  assert.equal(entryText(cited, 'apa'), 'Shelley, M. (1831). Frankenstein: Or, the Modern Prometheus. Henry Colburn.')
  assert.equal(entryText(cited, 'mla'), 'Shelley, Mary. Frankenstein: Or, the Modern Prometheus. Henry Colburn, 1831.')
  assert.equal(entryText({ ...kuhn, work: kuhn.title }, 'chicago'),
    'Kuhn, Thomas S., and Ian Hacking. “The Structure of Scientific Revolutions.” University of Chicago Press (2012). https://doi.org/10.7208/chicago/9780226458144.001.0001')

  // Chicago's footnote is its own form, first name first, the publisher in brackets, then the page.
  assert.equal(note(cited, 'chicago').map((run) => run.text).join(''), 'Mary Shelley, Frankenstein: Or, the Modern Prometheus (Henry Colburn, 1831), 82.')
  assert.ok(note(cited, 'chicago').some((run) => run.italic && run.text.startsWith('Frankenstein')), 'the title is in italics')
})

test('an essay on a paper out of a journal: the journal is in italics and the paper is not, in every style, whichever way it came in (24 Dec: it was cited as a book, its journal as the publisher)', () => {
  // As the ACM and Elsevier export theirs: a publisher and a journal both.
  const [paper] = fromBibtex(`@article{lee2021, title = {On Two Minds}, author = {Lee, Ann and Park, Bo}, year = {2021},
    journal = {Journal of Small Things}, publisher = {Elsevier}, doi = {10.1000/pair}}
`)
  assert.equal(paper.publisher, 'Journal of Small Things', 'the journal is kept, not who prints it')
  const cited = { ...paper, work: paper.title }
  const slanted = (runs: { text: string; italic?: boolean }[]): string => runs.filter((run) => run.italic).map((run) => run.text).join('|')
  assert.equal(entryText(cited, 'apa'), 'Lee, A., & Park, B. (2021). On Two Minds. Journal of Small Things. https://doi.org/10.1000/pair')
  assert.equal(entryText(cited, 'mla'), 'Lee, Ann, and Bo Park. “On Two Minds.” Journal of Small Things, 2021, https://doi.org/10.1000/pair.')
  assert.equal(entryText(cited, 'chicago'), 'Lee, Ann, and Bo Park. “On Two Minds.” Journal of Small Things (2021). https://doi.org/10.1000/pair')
  assert.equal(note({ ...cited, page: '82' }, 'chicago').map((run) => run.text).join(''), 'Ann Lee and Bo Park, “On Two Minds,” Journal of Small Things (2021): 82.')
  for (const style of ['apa', 'mla', 'chicago'] as const) assert.equal(slanted(entry(cited, style)), 'Journal of Small Things', style)
  // A title that ends in a question keeps its own mark; an article with no journal known is written as a work of its own.
  assert.equal(entryText({ ...cited, work: 'What Is It Like?', doi: '' }, 'mla'), 'Lee, Ann, and Bo Park. “What Is It Like?” Journal of Small Things, 2021.')
  assert.equal(slanted(entry({ ...cited, publisher: '' }, 'apa')), 'On Two Minds')
})

test('a paper by twenty-three people, as physics and medicine have them: APA writes the first nineteen, three dots and the last (22 Dec: the last three were left out, the twentieth said to be the last)', () => {
  const people = Array.from({ length: 23 }, (_, n) => `Author${String.fromCharCode(65 + n)}, Ada`)
  const paper = { title: 'One Paper', year: '2020', authors: people.join('; ') }
  const said = entryText(paper, 'apa')
  assert.ok(said.startsWith('AuthorA, A., AuthorB, A.,') && said.includes('AuthorS, A., . . . AuthorW, A. (2020).'), said)
  assert.ok(!said.includes('AuthorT') && !said.includes('&'), said)
  assert.ok(entryText({ ...paper, authors: people.slice(0, 20).join('; ') }, 'apa').includes('AuthorS, A., & AuthorT, A. (2020).'), 'twenty are all named')
})

test('an essay on Beauvoir and van Gogh: a name typed as people say it keeps the small word its surname begins with (23 Dec: “Simone de Beauvoir” was cited as Beauvoir)', () => {
  const beauvoir = { work: 'The Second Sex', authors: 'Simone de Beauvoir', year: '1949' }
  assert.equal(inText(beauvoir, 'apa'), '(de Beauvoir, 1949)')
  assert.equal(entryText(beauvoir, 'apa'), 'de Beauvoir, S. (1949). The Second Sex.')
  assert.equal(entryText({ ...beauvoir, authors: 'de Beauvoir, Simone' }, 'apa'), entryText(beauvoir, 'apa'), 'typed either way round, it is the same')
  assert.equal(entryText({ work: 'The Letters', authors: 'Vincent van Gogh', year: '1914' }, 'mla'), 'van Gogh, Vincent. The Letters. 1914.')
  assert.equal(entryText({ work: 'Doctor Faustus', authors: 'Thomas Mann', year: '1947' }, 'mla'), 'Mann, Thomas. Doctor Faustus. 1947.')
  assert.equal(inText({ work: 'The Republic', authors: 'Plato', year: '1997' }, 'apa'), '(Plato, 1997)')
})
