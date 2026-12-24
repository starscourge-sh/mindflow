import { given, names, surname } from './cite-ids.ts'
import { clip } from './clip.ts'

/**
 * A work written out in APA (7th), MLA (9th) or Chicago (17th), for a note's works cited, its in-text citations and
 * its footnotes or endnotes. Our own few rules over the few facts a work keeps (title, authors, year, publisher, DOI,
 * ISBN, link), not citeproc-js: that is licensed CPAL or AGPL, neither of which suits an app that is sold, and the
 * style files it reads are more than these facts can fill. Shared by the page and the Word export.
 */
export type CiteStyle = 'apa' | 'mla' | 'chicago'
/** In the text "(Shelley 1831, 82)", or a number to a footnote at the page's foot, or to an endnote at the end. */
export type CiteMode = 'in-text' | 'footnote' | 'endnote'
export const STYLES: { id: CiteStyle; label: string; list: string }[] = [
  { id: 'apa', label: 'APA', list: 'References' },
  { id: 'mla', label: 'MLA', list: 'Works Cited' },
  { id: 'chicago', label: 'Chicago', list: 'Bibliography' }
]
export const MODES: { id: CiteMode; label: string }[] = [
  { id: 'in-text', label: 'In the text' },
  { id: 'footnote', label: 'Footnotes' },
  { id: 'endnote', label: 'Endnotes' }
]

export type Cited = { work?: string; title?: string; authors?: string; year?: string; publisher?: string; doi?: string; isbn?: string; url?: string; page?: string; /** 'Article', 'Book'…: an article's `publisher` is the journal it is in. */ what?: string }
/** A run of a written-out work: a book's title is in italics, and an article's journal. */
export type Run = { text: string; italic?: boolean }

const initials = (name: string): string => given(name).split(/[\s.]+/).filter(Boolean).map((one) => `${one[0].toUpperCase()}.`).join(' ')
const inverted = (name: string): string => [surname(name), given(name)].filter(Boolean).join(', ')
const straight = (name: string): string => [given(name), surname(name)].filter(Boolean).join(' ')
const end = (text: string): string => (/[.?!]$/.test(text) ? text : `${text}.`)
const titleOf = (one: Cited): string => (one.work || one.title || '').trim()
/** The journal an article came out in ('' for a book, and for an article whose journal is not known): it takes the italics, never the article's own title. */
const journalOf = (one: Cited): string => (one.what === 'Article' ? one.publisher?.trim() ?? '' : '')
/** What came out where, for the one field a work keeps it in: an article's journal before its publisher (“Elsevier” says nothing), a book's publisher first. */
export const cameOutIn = (what: string, publisher: string, journal: string): string => (what === 'Article' ? journal || publisher : publisher || journal)
/** A short work's title inside “ ”: the quotes it holds itself turn single. */
const inQuotes = (title: string, stop: string): string => `“${title.replace(/“/g, '‘').replace(/”/g, '’')}${/[.?!]$/.test(title) ? '' : stop}”`
const linkOf = (one: Cited): string => (one.doi ? `https://doi.org/${one.doi}` : one.url ?? '')

function who(one: Cited, style: CiteStyle): string {
  const all = names(one.authors ?? '')
  if (!all.length) return ''
  if (style === 'apa') {
    const each = all.map((name) => [surname(name), initials(name)].filter(Boolean).join(', '))
    // Twenty-one or more: the first nineteen, three dots, and the last, with no “&” (Publication Manual, 9.8).
    if (each.length > 20) return `${each.slice(0, 19).join(', ')}, . . . ${each.at(-1)}`
    return each.length === 1 ? each[0] : `${each.slice(0, -1).join(', ')}, & ${each.at(-1)}`
  }
  if (style === 'mla') return all.length === 1 ? inverted(all[0]) : all.length === 2 ? `${inverted(all[0])}, and ${straight(all[1])}` : `${inverted(all[0])}, et al.`
  if (all.length === 1) return inverted(all[0])
  const rest = all.slice(1, 10).map(straight)
  return all.length > 10 ? `${inverted(all[0])}, ${rest.slice(0, 6).join(', ')}, et al.` : `${[inverted(all[0]), ...rest.slice(0, -1)].join(', ')}, and ${rest.at(-1)}`
}

/** One entry of the works cited, as its runs: "Shelley, M. (1831). *Frankenstein*. Henry Colburn." */
export function entry(one: Cited, style: CiteStyle): Run[] {
  const people = who(one, style)
  const title = titleOf(one)
  const link = linkOf(one)
  const year = one.year?.trim() ?? ''
  const publisher = one.publisher?.trim() ?? ''
  const journal = journalOf(one)
  const runs: Run[] = []
  const plain = (text: string): void => void (text && runs.push({ text }))
  // "Lee, A., & Park, B. (2021). On two minds. *Journal of Small Things*. https://…": the article plain or in quotes, its journal in italics.
  if (journal) {
    plain(style === 'apa' ? `${people ? `${end(people)} ` : ''}(${year || 'n.d.'}). ${end(title)} ` : `${people ? `${end(people)} ` : ''}${inQuotes(title, '.')} `)
    runs.push({ text: journal, italic: true })
    if (style === 'apa') plain(link ? `. ${link}` : '.')
    else if (style === 'mla') plain(`${year ? `, ${year}` : ''}${link ? `, ${link}` : ''}.`)
    else plain(`${year ? ` (${year})` : ''}.${link ? ` ${link}` : ''}`)
    return runs
  }
  if (style === 'apa') {
    plain(`${people ? `${end(people)} ` : ''}(${year || 'n.d.'}). `)
    runs.push({ text: title, italic: true })
    const rest = [publisher && end(publisher), link].filter(Boolean).join(' ')
    plain(rest ? `. ${rest}` : '.')
  } else {
    // MLA and Chicago share a bibliography's shape: who, the title, then the publisher and the year.
    plain(people ? `${end(people)} ` : '')
    runs.push({ text: title, italic: true })
    const tail = [publisher, year].filter(Boolean).join(', ')
    plain(`.${tail ? ` ${tail}.` : ''}${link ? ` ${link}${style === 'mla' ? '.' : ''}` : ''}`)
  }
  return runs.filter((run) => run.text)
}

export const entryText = (one: Cited, style: CiteStyle): string => entry(one, style).map((run) => run.text).join('')

/** "(Shelley, 1831, p. 82)" in APA, "(Shelley 82)" in MLA, "(Shelley 1831, 82)" in Chicago's author-date. */
export function inText(one: Cited, style: CiteStyle): string {
  const all = names(one.authors ?? '')
  const join = style === 'apa' ? ' & ' : ' and '
  const title = titleOf(one)
  const lead = all.length > 2 ? `${surname(all[0])} et al.` : all.length === 2 ? `${surname(all[0])}${join}${surname(all[1])}` : all.length ? surname(all[0]) : clip(title, 28)
  const page = one.page?.trim() ?? ''
  if (style === 'apa') return `(${[lead, one.year || 'n.d.', page && `${/[-–]/.test(page) ? 'pp.' : 'p.'} ${page}`].filter(Boolean).join(', ')})`
  if (style === 'mla') return `(${[lead, page].filter(Boolean).join(' ')})`
  return `(${[lead, one.year].filter(Boolean).join(' ')}${page ? `, ${page}` : ''})`
}

/** A footnote or endnote: Chicago's own note form, "Mary Shelley, *Frankenstein* (Henry Colburn, 1831), 82."; APA and MLA notes are the entry with its page. */
export function note(one: Cited, style: CiteStyle): Run[] {
  const page = one.page?.trim() ?? ''
  if (style !== 'chicago') {
    const runs = entry(one, style)
    if (!page || !runs.length) return runs
    const last = runs.at(-1)!
    runs[runs.length - 1] = { ...last, text: `${last.text.replace(/\.$/, '')}, ${style === 'apa' ? `${/[-–]/.test(page) ? 'pp.' : 'p.'} ` : ''}${page}.` }
    return runs
  }
  const all = names(one.authors ?? '').map(straight)
  const people = all.length > 3 ? `${all[0]} et al.` : all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? ''
  const facts = [one.publisher?.trim(), one.year?.trim()].filter(Boolean).join(', ')
  // "Ann Lee and Bo Park, “On Two Minds,” *Journal of Small Things* (2021): 82."
  if (journalOf(one)) return [
    { text: `${people ? `${people}, ` : ''}${inQuotes(titleOf(one), ',')} ` },
    { text: journalOf(one), italic: true },
    { text: `${one.year?.trim() ? ` (${one.year.trim()})` : ''}${page ? `: ${page}` : ''}.` }
  ]
  return [
    ...(people ? [{ text: `${people}, ` }] : []),
    { text: titleOf(one), italic: true },
    { text: `${facts ? ` (${facts})` : ''}${page ? `, ${page}` : ''}.` }
  ]
}
