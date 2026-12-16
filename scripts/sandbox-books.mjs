// Makes the sandbox's fifteen books (src/renderer/src/assets/sandbox/books/text/<slug>.json.gz) from Project Gutenberg's
// plain text, every chapter in order under its real title. Run once by hand, not in the build:
//   node scripts/sandbox-books.mjs <folder holding pg<id>.txt>   (fetched from gutenberg.org/cache/epub/<id>/pg<id>.txt)
// Only the book's own words are kept: Project Gutenberg's header, footer, licence and every mention of its name or
// trademark are cut (their terms allow any use of the public-domain text once that is done), and so are the printed
// editions' publisher pages, contents lists, illustration notes and later editors' prefaces.
// A book with `art` keeps the pictures of its illustrated edition where they stood, with their captions: the folder
// also holds pg<n>-h/ (gutenberg.org/cache/epub/<n>/pg<n>-h.zip unpacked), and each picture is saved, at most 1200 px
// on its long side, as books/pictures/<slug>/<nn>.webp (sips and cwebp, on the Mac that runs this).
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync, existsSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { parseHTML } from 'linkedom'

const OUT = new URL('../src/renderer/src/assets/sandbox/books/text/', import.meta.url).pathname
const PICTURES = new URL('../src/renderer/src/assets/sandbox/books/pictures/', import.meta.url).pathname
const ROMAN = '[IVXLC]+'
const caps = (text) => (/[a-z]/.test(text) ? text : text.toLowerCase().replace(/(^|[\s(“"'‘-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|The|And|In|On|To|A|An|With|For|By|At)\b/g, (word, _, at) => (at === 0 ? word : word.toLowerCase())).replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (one) => one.toUpperCase()).replace(/\bM\.d\b\.?/, 'M.D.'))
const bare = (text) => text.trim().replace(/\.$/, '')

/**
 * Each book: where its own words start and stop (the block that opens and the block after its last), what a chapter
 * heading looks like, and the title it is shown under. `sub` takes the block after a heading as its name. `part`
 * marks a heading above the chapters (a book's parts), drawn as the parent of the chapters under it.
 */
/** Where each of Tenniel's 42 pictures for Alice goes: after the paragraph holding these words (his frontispiece, the King and Queen at the trial, at the trial). */
const ALICE = [
  'The King and Queen of Hearts were seated on their throne', 'took a watch out of its waistcoat-pocket', 'a low curtain she had not noticed before',
  'beautifully printed on it in large letters', 'Curiouser and curiouser', 'dropped the white kid gloves and the fan', 'a large pool all round her',
  'Où est ma chatte', 'We beg your acceptance of this elegant thimble', 'Mine is a long and a sad tale', 'one arm out of the window, and one foot up the chimney',
  'spread out her hand, and made a snatch in the air', 'There goes Bill', 'An enormous puppy was looking down at her', 'smoking a long hookah',
  'incessantly stand on your head', 'turned a back-somersault in at the door', 'finished the goose, with the bones and the beak', 'balanced an eel on the end of your nose',
  'producing from under his arm a great letter', 'The only things in the kitchen that did not sneeze', 'neither more nor less than a pig',
  'sitting on a bough of a tree a few yards off', 'ending with the grin', 'a table set out under a tree in front of the house', 'Why is a raven like a writing-desk',
  'trying to put the Dormouse into the teapot', 'busily painting them red', 'Off with her head! Off', 'managing her flamingo', 'The executioner’s argument was',
  'tucked her arm affectionately into Alice’s', 'lying fast asleep in the sun', 'sitting sad and lonely on a little ledge of rock', 'solemnly dancing round and round Alice',
  'As a duck with its eyelids, so he with his nose', 'blew three blasts on the trumpet', 'for bringing these in', 'the Hatter hurriedly left the court',
  'upsetting all the jurymen on to the heads of the crowd', 'said the King triumphantly', 'nothing but a pack of cards'
]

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
  'wizard-of-oz': { id: 55, art: { id: 43936, keep: (one) => one.bytes > 95000 && /[.!?]$/.test(one.caption) }, from: [/^Introduction$/, 1], heading: new RegExp(`^(Introduction|Chapter (${ROMAN})\\n(.*))$`), title: (m) => (m[2] ? `Chapter ${m[2]}. ${m[3]}` : 'Introduction') },
  alice: { id: 11, art: { id: 114, at: ALICE }, from: [/^CHAPTER I\.\n/, 1], to: /^THE END$/, heading: new RegExp(`^CHAPTER (${ROMAN})\\.\\n(.*)$`), title: (m) => `Chapter ${m[1]}. ${m[2]}` },
  zarathustra: { id: 1998, from: [/^FIRST PART\. ZARATHUSTRA’S DISCOURSES\.$/, 1], to: /^APPENDIX\.$/, verse: 'indented', part: /^(?:THUS SPAKE ZARATHUSTRA\. )?(FIRST PART|SECOND PART|THIRD PART|FOURTH AND LAST PART)\.?(?: ZARATHUSTRA’S DISCOURSES\.)?$/, heading: new RegExp(`^(ZARATHUSTRA’S PROLOGUE\\.|(${ROMAN})\\. (.*))$`), partTitle: (m) => caps(m[1]), title: (m) => (m[2] ? `${m[2]}. ${caps(bare(m[3]))}` : 'Zarathustra’s Prologue') },
  meditations: { id: 15877, from: [/^I\.$/, 1], to: /^INDEXES\.$/, heading: new RegExp(`^(${ROMAN})\\.$`), title: (m) => `Book ${m[1]}`, notes: true },
  'pride-and-prejudice': { id: 1342, art: { id: 1342, keep: (one) => /Copyright 1894/.test(one.raw) }, fix: (text) => text.replace(/\[Illustration: ·PRIDE AND PREJUDICE·\s+Chapter I\.\]/, 'CHAPTER I.'), from: [/^CHAPTER I\.$/, 1], to: /^THE END$|^Transcriber/, heading: new RegExp(`^CHAPTER (${ROMAN})\\.$`), title: (m) => `Chapter ${m[1]}` },
  'study-in-scarlet': { id: 244, from: [/^PART I\.$/, 1], part: /^PART (I|II)\.(?:\n(.*))?$/, heading: new RegExp(`^CHAPTER (${ROMAN})\\.\\n(.*)$`), partTitle: (m) => `Part ${m[1]}${m[2] ? `. ${bare(m[2].replace(/_/g, ''))}` : ''}`, title: (m) => `Chapter ${m[1]}. ${caps(bare(m[2]))}` },
  'great-gatsby': { id: 64317, from: [/^I$/, 1], heading: /^(I|II|III|IV|V|VI|VII|VIII|IX)$/, title: (m) => `Chapter ${m[1]}` },
  // Four added for their pictures (16 Dec), each from the illustrated edition, the words and pictures together.
  'peter-and-wendy': { id: 26654, art: { id: 26654, keep: (one) => one.caption && !/BARRIE/.test(one.caption) }, from: [/^CHAPTER I$/, 1], to: /^THE END$/, heading: new RegExp(`^CHAPTER (${ROMAN})$`), sub: true, title: (m, sub) => `Chapter ${m[1]}. ${caps(sub).replace(/'S\b/, "'s")}` },
  // One tale of the edition is left out: The Jew among the Thorns, a story built on a slur, is no page for an example book.
  'grimm-fairy-tales': { id: 37381, art: { id: 37381, keep: (one) => one.bytes > 40000 }, verse: 'indented', from: [/^Snowdrop$/, 1], omit: /^The Jew among the Thorns$/, heading: /^(Snowdrop|The Pink|Briar Rose|The Jew among the Thorns|Ashenputtel|The White Snake|The Wolf and the Seven Kids|The Queen Bee|The Elves and the Shoemaker|The Wolf and the Man|The Turnip|Clever Hans|The Three Languages|The Fox and the Cat|The Four Clever Brothers|The Lady and the Lion|The Fox and the Horse|The Blue Light|The Goosegirl|The Golden Goose|The Water of Life|Clever Grethel|The King of the Golden Mountain|Doctor Know-all|The Seven Ravens|The Marriage of Mrs\\. Reynard|The Salad|The Youth who could not Shudder|King Thrushbeard|Iron Hans)$/i, title: (m) => m[1] },
  'arabian-nights': { id: 51432, art: { id: 51432, keep: (one) => /lg_pl(02|04|06|10|13|17|20|23|24|28|30|36|38|41|42|47)\./.test(one.file) }, from: [/^THE FISHERMAN AND THE GENIE$/, 1], heading: /^(THE FISHERMAN AND THE GENIE|THE STORY OF THE KING OF THE EBONY ISLES|ALI BABA AND THE FORTY THIEVES|THE STORY OF THE MAGIC HORSE|THE STORY OF THE WICKED HALF-BROTHERS|THE STORY OF THE PRINCESS OF DERYABAR)$/, title: (m) => caps(m[1]) },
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

/** Letters only, so one edition's words find another's whatever their quotes, dashes, accents or drop capitals. */
const key = (text) => text.normalize('NFKD').toLowerCase().replace(/[^a-z]/g, '')
const tidy = (text) => text.replace(/\s+/g, ' ').replace(/^[\s{[]*(?:Illustration:?\s*)?|[\s}\]]*$/g, '').replace(/^["“](.*)["”]$/, '$1').trim()

/**
 * The pictures of an illustrated edition, in its order: the file (the large one where the page links to it), its
 * caption (the edition's own, else the picture's description), and the words it stood before. With `at`, a phrase for
 * each picture (an edition of pictures alone, as Tenniel's for Alice), it goes after the paragraph holding that phrase.
 */
function picturesOf(dir, slug, art) {
  const folder = join(dir, `pg${art.id}-h`)
  const page = readFileSync(join(folder, `pg${art.id}-images.html`), 'utf8')
  const { document } = parseHTML(page)
  const order = new Map([...document.querySelectorAll('*')].map((one, at) => [one, at]))
  const paragraphs = [...document.querySelectorAll('p, div.unindent')].filter((one) => !/caption/.test(one.className) && key(one.textContent).length >= 30)
  return [...document.querySelectorAll('img')].map((img, index) => {
    // An old page's attributes in capitals (SRC, ALT) keep them.
    const attr = (one, name) => one?.getAttribute(name) ?? one?.getAttribute(name.toUpperCase()) ?? null
    const link = attr(img.closest('a'), 'href')
    const src = decodeURIComponent(link && /\.(jpe?g|png|gif)$/i.test(link) ? link : attr(img, 'src'))
    const box = img.closest('figure, div[class*="fig"], div[class*="illus"], div.center, table') ?? img.parentElement
    const after = box.nextElementSibling
    const own = box.querySelector('figcaption, [class^="caption"]')?.textContent ?? (after?.matches('[class^="caption"]') ? after.textContent : null)
    const caption = tidy(own || attr(img, 'alt') || '')
    const next = paragraphs.find((one) => order.get(one) > order.get(box) && !box.contains(one))
    const file = join(folder, src)
    return { index, file, bytes: existsSync(file) ? statSync(file).size : 0, raw: caption, caption: /^\{?\d+\}?$|^illustration$|^Chapter [IVXL]+$/i.test(caption) ? '' : tidy(caption.replace(/\s*\[?Copyright 1894 by George Allen\.?\]?|\{\d+\}|\s*H\.T Feb 94/g, '')), before: art.at ? null : next ? key(next.textContent).slice(0, 48) : null, after: art.at ? key(art.at[index] ?? '') : null }
  }).filter((one, index) => one.bytes && (art.at ? art.at[index] : art.keep(one)))
}

/** Sets each picture in the chapters, before the paragraph its edition set it before (or after the one its phrase is in). */
function place(slug, chapters, pictures) {
  const flat = chapters.flatMap((chapter, at) => chapter.paragraphs.map((words, n) => [at, n, key(words)]))
  const set = []
  let from = 0
  for (const one of pictures) {
    const probe = one.after ?? one.before.slice(3, 36)
    const at = probe.length < 12 ? -1 : flat.findIndex((row, n) => (one.after || n >= from) && row[2].includes(probe))
    if (at < 0) { console.warn(`${slug}: no place for ${one.file.split('/').pop()} (${one.caption})`); continue }
    if (!one.after) from = at
    set.push({ ...one, chapter: flat[at][0], at: flat[at][1] + (one.after ? 1 : 0) })
  }
  if (process.env.DUMP) { for (const one of set) console.log(`  ${one.chapter}:${one.at} ${one.bytes} ${one.file.split('/').pop()} | ${one.caption}`); return }
  // From the last place back, so each place is still where it was found.
  set.sort((a, b) => b.chapter - a.chapter || b.at - a.at || b.index - a.index)
  const out = join(PICTURES, slug)
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  const tmp = join(tmpdir(), `sandbox-picture-${process.pid}.png`)
  let bytes = 0
  set.forEach((one, n) => {
    const name = `${String(set.length - n).padStart(2, '0')}.webp`
    const [, w, h] = /pixelWidth: (\d+)[^]*pixelHeight: (\d+)/.exec(execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', one.file], { encoding: 'utf8' })).map(Number)
    execFileSync('sips', [...(Math.max(w, h) > 1200 ? ['-Z', '1200'] : []), '-s', 'format', 'png', one.file, '--out', tmp], { stdio: 'ignore' })
    execFileSync('cwebp', ['-quiet', '-q', '72', '-m', '6', tmp, '-o', join(out, name)])
    bytes += statSync(join(out, name)).size
    chapters[one.chapter].paragraphs.splice(one.at, 0, { picture: name, caption: caps(one.caption) })
  })
  rmSync(tmp, { force: true })
  console.log(`${slug}: ${set.length} of ${pictures.length} pictures placed, ${bytes} bytes`)
}

// Little Nemo in Slumberland (16 Dec): no text, only its Sunday pages, a scanned book. Each page, from Wikimedia Commons
// (SOURCES.txt), is books/pictures/little-nemo/<date>.webp, at most 1600 px on its long side, so its lettering reads;
// its first page is its cover. sandbox-reading.ts makes them a PDF of photos, one page per Sunday, each under its date.
//   node scripts/sandbox-books.mjs nemo <folder holding <yyyy-mm-dd>.jpg, the Commons originals>
if (process.argv[2] === 'nemo') {
  const dir = process.argv[3]
  const out = join(PICTURES, 'little-nemo')
  rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })
  const tmp = join(tmpdir(), `sandbox-nemo-${process.pid}.png`)
  let bytes = 0
  // Ten pages, as the site's picture shows (p. 3 of 10): 3 December (Commons has it only at 700 px) and 31 December are left out.
  for (const name of readdirSync(dir).filter((one) => /^\d{4}-\d\d-\d\d\.jpe?g$/.test(one) && !/^1905-12-(03|31)\./.test(one)).sort()) {
    const [, w, h] = /pixelWidth: (\d+)[^]*pixelHeight: (\d+)/.exec(execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', join(dir, name)], { encoding: 'utf8' })).map(Number)
    execFileSync('sips', [...(Math.max(w, h) > 1600 ? ['-Z', '1600'] : []), '-s', 'format', 'png', join(dir, name), '--out', tmp], { stdio: 'ignore' })
    execFileSync('cwebp', ['-quiet', '-q', '74', '-m', '6', tmp, '-o', join(out, name.replace(/\.jpe?g$/, '.webp'))])
    bytes += statSync(join(out, name.replace(/\.jpe?g$/, '.webp'))).size
  }
  const first = readdirSync(dir).filter((one) => /^\d{4}-/.test(one)).sort()[0]
  execFileSync('sips', ['--resampleWidth', '420', '-s', 'format', 'jpeg', '-s', 'formatOptions', '82', join(dir, first), '--out', join(dirname(OUT.replace(/\/$/, '')), 'little-nemo.jpg')], { stdio: 'ignore' })
  rmSync(tmp, { force: true })
  console.log(`little-nemo: ${readdirSync(out).length} pages, ${bytes} bytes`)
  process.exit(0)
}

mkdirSync(OUT, { recursive: true })
const only = process.argv[3]
for (const [slug, { id }] of Object.entries(BOOKS)) {
  if (only && only !== slug) continue
  const chapters = parse(slug, readFileSync(join(process.argv[2], `pg${id}.txt`), 'utf8'))
  if (BOOKS[slug].omit) chapters.splice(0, chapters.length, ...chapters.filter((one) => !BOOKS[slug].omit.test(one.title)))
  if (BOOKS[slug].art) place(slug, chapters, picturesOf(process.argv[2], slug, BOOKS[slug].art))
  const json = JSON.stringify(chapters)
  if (/gutenberg/i.test(json)) throw new Error(`${slug}: still names Gutenberg`)
  const gz = gzipSync(json, { level: 9 })
  writeFileSync(join(OUT, `${slug}.json.gz`), gz)
  const words = chapters.reduce((sum, one) => sum + one.paragraphs.filter((words) => typeof words === 'string').join(' ').split(/\s+/).length, 0)
  console.log(`${slug}: ${chapters.filter((one) => !one.part).length} chapters, ${words} words, ${gz.length} bytes`)
  if (only) console.log(chapters.map((one) => `${one.part ? '#' : ' '} ${one.title} (${one.paragraphs.length})`).join('\n'))
}
