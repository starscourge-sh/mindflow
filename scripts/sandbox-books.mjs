// Makes the sandbox's twelve books (src/renderer/src/assets/sandbox/books/text/<slug>.json.gz) from Project Gutenberg's
// plain text, every chapter in order under its real title. Run once by hand, not in the build:
//   node scripts/sandbox-books.mjs <folder holding pg<id>.txt>   (fetched from gutenberg.org/cache/epub/<id>/pg<id>.txt)
// Only the book's own words are kept: Project Gutenberg's header, footer, licence and every mention of its name or
// trademark are cut (their terms allow any use of the public-domain text once that is done), and so are the printed
// editions' publisher pages, contents lists, illustration notes and later editors' prefaces.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'

const OUT = new URL('../src/renderer/src/assets/sandbox/books/text/', import.meta.url).pathname
const ROMAN = '[IVXLC]+'
const caps = (text) => (/[a-z]/.test(text) ? text : text.toLowerCase().replace(/(^|[\s(“"'‘-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|In|On|To|A|An|With|For|By|At)\b/g, (word, _, at) => (at === 0 ? word : word.toLowerCase())).replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (one) => one.toUpperCase()).replace(/\bM\.d\b\.?/, 'M.D.'))
const bare = (text) => text.trim().replace(/\.$/, '')

/**
 * Each book: where its own words start and stop (the block that opens and the block after its last), what a chapter
 * heading looks like, and the title it is shown under. `sub` takes the block after a heading as its name. `part`
 * marks a heading above the chapters (a book's parts), drawn as the parent of the chapters under it.
 */
const BOOKS = {
  // Dracula's chapters are named in its contents; the line under each heading in the text is the chapter's first words.
  dracula: { id: 345, from: [/^CHAPTER I$/, 1], to: /^THE END$/, names: /^CHAPTER [IVXL]+\. (.+)$/gm, heading: new RegExp(`^CHAPTER (${ROMAN})$`), title: (m, s, name) => `Chapter ${m[1]}. ${name}` },
  frankenstein: { id: 84, from: [/^Letter 1$/, 1], heading: /^(Letter|Chapter) (\d+)$/, title: (m) => `${m[1]} ${m[2]}` },
  'moby-dick': { id: 2701, from: [/^ETYMOLOGY\.$/, 2], heading: /^(ETYMOLOGY\.|EXTRACTS\.|CHAPTER \d+\. .*|Epilogue)$/, title: (m) => (m[1].startsWith('CHAPTER') ? m[1].replace(/^CHAPTER (\d+)\. (.*?)\.?$/, 'Chapter $1. $2') : caps(bare(m[1]))) },
  // A poem's title: set flush after three blank lines (marked § here), or flush in Title Case (a line of verse set flush is a
  // sentence, in lower case or ending in a stop).
  'leaves-of-grass': {
    id: 1322, from: [/^§?BOOK I\./, 1], verse: true, fix: (text) => text.replace(/\n(?:[ \t]*\n){3,}(?=[^ \t\n])/g, '\n\n\n§'),
    part: /^§?BOOK ?([IVXL]+)\.?\s*(.*)$/, partTitle: (m) => `Book ${m[1]}${m[2] ? `. ${caps(m[2])}` : ''}`,
    heading: /^(?:§([^\n]*)(?:\n\[[^]*)?|(?![ \d§])(?!.*\s(?!(?:from|with|over|into|upon|unto|than|that|thee|thou|them|this|were|when|where|what|have)\s)[a-z]{4,})(?!.*[.,;:]$)(\S.*))$/,
    title: (m) => caps(m[1] ?? m[2]), rest: true
  },
  'wizard-of-oz': { id: 55, from: [/^Introduction$/, 1], heading: new RegExp(`^(Introduction|Chapter (${ROMAN})\\n(.*))$`), title: (m) => (m[2] ? `Chapter ${m[2]}. ${m[3]}` : 'Introduction') },
  alice: { id: 11, from: [/^CHAPTER I\.\n/, 1], to: /^THE END$/, heading: new RegExp(`^CHAPTER (${ROMAN})\\.\\n(.*)$`), title: (m) => `Chapter ${m[1]}. ${m[2]}` },
  zarathustra: { id: 1998, from: [/^FIRST PART\. ZARATHUSTRA’S DISCOURSES\.$/, 1], to: /^APPENDIX\.$/, verse: 'indented', part: /^(?:THUS SPAKE ZARATHUSTRA\. )?(FIRST PART|SECOND PART|THIRD PART|FOURTH AND LAST PART)\.?(?: ZARATHUSTRA’S DISCOURSES\.)?$/, heading: new RegExp(`^(ZARATHUSTRA’S PROLOGUE\\.|(${ROMAN})\\. (.*))$`), partTitle: (m) => caps(m[1]), title: (m) => (m[2] ? `${m[2]}. ${caps(bare(m[3]))}` : 'Zarathustra’s Prologue') },
  meditations: { id: 15877, from: [/^I\.$/, 1], to: /^INDEXES\.$/, heading: new RegExp(`^(${ROMAN})\\.$`), title: (m) => `Book ${m[1]}`, notes: true },
  'pride-and-prejudice': { id: 1342, fix: (text) => text.replace(/\[Illustration: ·PRIDE AND PREJUDICE·\s+Chapter I\.\]/, 'CHAPTER I.'), from: [/^CHAPTER I\.$/, 1], to: /^THE END$|^Transcriber/, heading: new RegExp(`^CHAPTER (${ROMAN})\\.$`), title: (m) => `Chapter ${m[1]}` },
  'study-in-scarlet': { id: 244, from: [/^PART I\.$/, 1], part: /^PART (I|II)\.(?:\n(.*))?$/, heading: new RegExp(`^CHAPTER (${ROMAN})\\.\\n(.*)$`), partTitle: (m) => `Part ${m[1]}${m[2] ? `. ${bare(m[2].replace(/_/g, ''))}` : ''}`, title: (m) => `Chapter ${m[1]}. ${caps(bare(m[2]))}` },
  'great-gatsby': { id: 64317, from: [/^I$/, 1], heading: /^(I|II|III|IV|V|VI|VII|VIII|IX)$/, title: (m) => `Chapter ${m[1]}` },
  'communist-manifesto': { id: 61, from: [/^A spectre is haunting Europe/, 1], heading: /^(I|II|III|IV)\.\n([^]*)$/, lead: 'Preamble', title: (m) => `${m[1]}. ${caps(m[2].replace(/\n/g, ' '))}` }
}

const SKIP = /^ZARATHUSTRA’S DISCOURSES\.$|^\[Illustration|^\[_?Copyright|^Transcriber’s Note/

function parse(slug, raw) {
  const book = BOOKS[slug]
  let text = raw.replace(/\r/g, '').replace(/^﻿/, '')
  text = text.slice(text.indexOf('\n', text.indexOf('*** START OF')) + 1, text.indexOf('*** END OF'))
  if (book.fix) text = book.fix(text)
  // Illustration notes, even those running over blank lines.
  text = text.replace(/\[Illustration[^\]]*\]/g, '')
  const blocks = text.split(/\n[ \t]*\n/).map((one) => one.replace(/^\n+|\s+$/g, '')).filter((one) => one.trim() && !SKIP.test(one.trim()))
  const [startAt, nth] = book.from
  let seen = 0
  const from = blocks.findIndex((one) => startAt.test(one.split("\n").map((l) => l.trim()).join("\n")) && ++seen === nth)
  if (from < 0) throw new Error(`${slug}: no start`)
  const toRel = book.to ? blocks.slice(from).findIndex((one) => book.to.test(one.trim())) : -1
  const body = blocks.slice(from, toRel < 0 ? undefined : from + toRel)
  const names = book.names ? [...text.matchAll(book.names)].map((one) => one[1]) : []
  const out = []
  const lines = (block) => block.split('\n')
  const flat = (block) => lines(block).map((one) => one.trim()).join(' ')
  for (let at = 0; at < body.length; at++) {
    const block = body[at]
    const key = lines(block).map((one) => one.trim()).join('\n')
    const part = book.part && key.match(book.part)
    if (part) {
      out.push({ title: book.partTitle(part), part: true, paragraphs: [] })
      continue
    }
    const head = (lines(block).length <= 2 || book.heading.source.includes('\\n')) && key.match(book.heading)
    if (head) {
      const sub = book.sub ? flat(body[++at]) : ''
      out.push({ title: book.title(head, sub, names[out.filter((one) => !one.part).length]).replace(/_/g, ''), paragraphs: [] })
      // A note set under a poem's title (its date, whom it is for) stays, as its first lines.
      if (book.rest && lines(block).length > 1) out.at(-1).paragraphs.push(lines(block).slice(1).map((one) => one.trim()).join('\n'))
      continue
    }
    if (!out.length) out.push({ title: book.lead ?? 'Opening', paragraphs: [] })
    if (book.notes && /^\s*\[[A-Z]{1,2}\]/.test(block)) continue
    let words
    if (book.verse === true || (book.verse === 'indented' && /^ {2,}/.test(block))) {
      // Verse: each line kept as the poet broke it; a deeper-set line is the last one run on, and joins it.
      const kept = []
      for (const line of lines(block)) {
        if (/^ {5,}\S/.test(line) && kept.length && !/^\s*\d+\s*$/.test(line)) kept[kept.length - 1] += ` ${line.trim()}`
        else kept.push(line.trim())
      }
      words = kept.join('\n')
    } else words = flat(block)
    if (book.notes) words = words.replace(/\[[A-Z]{1,2}\]/g, '')
    out.at(-1).paragraphs.push(words.replace(/^§/, '').replace(/\bProject Gutenberg\b/gi, ''))
  }
  return out.filter((one) => one.part || one.paragraphs.length)
}

mkdirSync(OUT, { recursive: true })
const only = process.argv[3]
for (const [slug, { id }] of Object.entries(BOOKS)) {
  if (only && only !== slug) continue
  const chapters = parse(slug, readFileSync(join(process.argv[2], `pg${id}.txt`), 'utf8'))
  const json = JSON.stringify(chapters)
  if (/gutenberg/i.test(json)) throw new Error(`${slug}: still names Gutenberg`)
  const gz = gzipSync(json, { level: 9 })
  writeFileSync(join(OUT, `${slug}.json.gz`), gz)
  const words = chapters.reduce((sum, one) => sum + one.paragraphs.join(' ').split(/\s+/).length, 0)
  console.log(`${slug}: ${chapters.filter((one) => !one.part).length} chapters, ${words} words, ${gz.length} bytes`)
  if (only) console.log(chapters.map((one) => `${one.part ? '#' : ' '} ${one.title} (${one.paragraphs.length})`).join('\n'))
}
