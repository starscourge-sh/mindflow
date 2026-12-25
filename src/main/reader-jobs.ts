import type { DatabaseSync } from 'node:sqlite'
import { bookFinder, type Narrow } from './book-find'
import { bookOffers, type OffersNeeds } from './book-offers'
import type { Pictures } from './picture-lines'
import { bookFeed, type FeedAsk, type Takes } from './book-feed'
import { bookInsights, type InsightAsk } from './book-insights'
import { bookHome, type HomeAsk } from './book-home'
import { bookRepeats } from './book-repeats'
import { bookMentions } from './book-mentions'
import { lineageOf } from './book-lineage'
import { bookTags, noteTags } from './book-tags'
import { bookMap } from './book-map'
import { bookCharts, type Days, type KeptSpan } from './book-charts'
import { overLists, overTime, type Reach } from './over-time'
import { bookReport } from './report'
import { linesOf } from './kept-words'
import { firstPictures } from './first-pictures'
import { pdfIn } from './pdf-in'
import { LIST, like } from './book-words'
import { pdfsToFind } from './find-files'
import { plain } from './card-words'
import { mdWords } from './md-words'
import { changeLinks, linkTexts, type LinkLook } from './link-rename'
import { clip } from './clip'
import { cardArt, deckPictures } from './book-art'
import { everyCardInParts, everyProof, rememberedByDay, studyReadInParts } from './book-cards'

/** A turn of the event loop between two parts of a long read: the next ask waiting is answered there. */
const turn = (): Promise<void> => new Promise((done) => setImmediate(done))

/**
 * Everything the reading thread can be asked (reader.ts), by name: search,
 * what a note is offered, and the pages that read every note (Home, the
 * Feed), each a read of the book and nothing else. One
 * place, so the thread and main (which answers only if the thread has
 * stopped) run the very same code. No Electron in it.
 *
 * Each takes `gone` first: whether its asker has left since it was asked.
 */
/** `breathe`: the pause between two parts of a whole-book read; the reading thread's waits until no short ask is left. */
export function bookJobs(db: DatabaseSync, pictures: Pictures, needs: OffersNeeds, breathe: () => Promise<void> = turn, /** The digests', which wait until nothing else is left. */ breatheLast = breathe) {
  const finder = bookFinder(db, pictures)
  const offers = bookOffers(db, needs)
  const feed = bookFeed(db)
  const insights = bookInsights(db)
  const home = bookHome(db)
  const repeats = bookRepeats(db)
  const mentions = bookMentions(db, needs.named)
  const tags = bookTags(db)
  const map = bookMap(db)
  const firstOfEach = firstPictures(db)
  // Every PDF the book keeps, read again only once the book's stamp has moved (it reads every note that holds a file).
  let pdfs: { stamp: number; found: ReturnType<typeof pdfsToFind> } | null = null
  // Each note's first lines on a card (notes:glance), remembered by its words, and the whole answer by the book's stamp.
  const glanced = new Map<string, { body: string; value: string }>()
  const glances = new Map<string, { stamp: number; all: Record<string, string> }>()
  const glance = (body: string): string => {
    let read: unknown
    try { read = JSON.parse(body ?? 'null') } catch { read = body }
    // Markdown (an import) read as words, as the editor's JSON is: no "- [ ]", no link's address.
    // Longer than a card shows, it ends in “…”: cut at its 280th letter, a gem's card stopped mid-word as if it ended there.
    return clip((typeof read === 'string' ? mdWords(read, true) : plain(read, true)).replace(/\n{2,}/g, '\n').trim(), 280)
  }
  const charts = bookCharts(db, glance)
  const report = bookReport(db, breatheLast)
  const over = overTime(db, breathe)
  const behind = overLists(db, breathe)
  type Gone = () => boolean
  return {
    jobs: {
      /** ⌘K: every word typed, in a note's name or its words (book-find.ts). */
      find: (_gone: Gone, stamp: number, query: unknown, only?: unknown, narrow?: Narrow | null) => finder.find(stamp, query, only, narrow),
      /** `@`: notes by name or handle. */
      search: (_gone: Gone, query: unknown) => finder.search(query),
      /** `@`: gems, pages and questions by name. */
      items: (_gone: Gone, query: unknown) => finder.items(query),
      /** A link written by name: the three above in one ask. */
      named: (_gone: Gone, stamp: number, query: unknown, exact?: unknown) => finder.named(stamp, query, exact),
      /** What a note, as it now reads, is offered (book-offers.ts). */
      'offers:note': (gone: Gone, need: number, key: string, text: string, linked: string[]) => offers.forNote(need, key, text, linked, gone),
      /** The notes on what a question or an event is about. */
      'offers:about': (_gone: Gone, need: number, text: string, leave?: string) => offers.about(need, text, leave),
      /** The offers' index made ahead of the first ask. */
      'offers:warm': (_gone: Gone, need: number) => offers.warm(need),
      /** Home's shelves (book-home.ts). */
      home: (_gone: Gone, asked: HomeAsk) => home.home(asked),
      /** The Feed: the day's set picked, and each post as it now reads (book-feed.ts). */
      feed: (_gone: Gone, asked: FeedAsk) => feed.feed(asked),
      /** How near the Feed is to full. */
      'feed:goal': (_gone: Gone, takes: Takes) => feed.goal(takes),
      /** How many of each kind the Feed could bring back (Settings' "What comes back"). */
      'feed:kinds': (_gone: Gone, takes: Takes) => feed.kinds(takes),
      /** The Feed's side column: who and what has gone quiet, and this week's tags. */
      'feed:side': (_gone: Gone, takes: Takes) => feed.side(takes),
      /** The passages for one of the Feed's insights (book-insights.ts). */
      'feed:insight': (_gone: Gone, asked: InsightAsk) => insights.pick(asked),
      /** The same idea, caught again and again (book-repeats.ts). */
      repeats: (_gone: Gone, ids: string[]) => repeats(ids),
      /** A note's mentions, both ways (book-mentions.ts). */
      mentions: (gone: Gone, id: string) => mentions.of(id, gone),
      /** Every tag with its counts; one tag's notes; one tag's notes to read (book-tags.ts). `stamp`: the book's. */
      tags: (_gone: Gone, stamp: number) => tags.tags(stamp),
      tag: (_gone: Gone, stamp: number, name: string) => tags.tag(stamp, name),
      'tag:read': (_gone: Gone, stamp: number, name: string) => tags.read(stamp, name),
      /** The tags most notes carry, and how many of those are out of the Inbox (Stats). */
      /** One note's own #tags. */
      'note:tags': (_gone: Gone, table: 'captures' | 'nuggets', id: string) => tags.ofNote(table, id),
      /** Every capture as the lists show it (captures.ts `captures:list`), for the book's stamp `_stamp` (so two asks of one stamp are one): its name is worked out of its words, so a big book's list is read here, never on main. */
      list: (_gone: Gone, _stamp: number) => db.prepare(`select ${LIST} from captures order by captured_at desc`).all() as Record<string, unknown>[],
      /** Every PDF kept, once each (find-files.ts), for the PDF library; `stamp`: the book's. */
      pdfs: (_gone: Gone, stamp: number) => (pdfs?.stamp === stamp ? pdfs : (pdfs = { stamp, found: pdfsToFind(db) })).found,
      /** Every note's first lines in a table, for cards (notes.ts `notes:glance`): every note's words are read, so here, never on main. */
      glance: (_gone: Gone, stamp: number, table: 'captures' | 'nuggets') => {
        const kept = glances.get(table)
        if (kept?.stamp === stamp) return kept.all
        const all: Record<string, string> = {}
        for (const row of db.prepare(`select id, body from ${table === 'nuggets' ? 'nuggets' : 'captures'}`).all() as { id: string; body: string }[]) {
          const key = `${table}:${row.id}`
          const was = glanced.get(key)
          all[row.id] = was?.body === row.body ? was.value : (glanced.set(key, { body: row.body, value: glance(row.body) }), glanced.get(key)!.value)
        }
        glances.set(table, { stamp, all })
        return all
      },
      /** Every web address a group's notes hold (or these notes'), once each, in order (groups.ts `groups:links`). */
      links: (_gone: Gone, id: string | string[]) => {
        type Row = { attribution: string | null; body: string | null; fields: string | null }
        const rows = Array.isArray(id)
          ? id.flatMap((one) => db.prepare('select attribution, body, fields from nuggets where id = ?1 union all select attribution, body, fields from captures where id = ?1').all(one) as Row[])
          // A group of Writing's (`group_id`) or of Gems' own (`gem_group_id`): its notes either way, gems being notes.
          : (db.prepare(`select attribution, body, fields from captures where group_id = ?1 or gem_group_id = ?1
              order by case when group_id = ?1 then group_order else gem_group_order end`).all(id) as Row[])
        const seen = new Set<string>()
        for (const row of rows)
          for (const found of `${row.attribution ?? ''} ${row.fields ?? ''} ${row.body ?? ''}`.matchAll(/https?:\/\/[^\s"'<>)\]\\]+/g))
            seen.add(found[0].replace(/[.,;:]+$/, ''))
        return [...seen]
      },
      /** The link cards not looked up yet as they now read (captures.ts keeps which were tried). */
      // A link note's own card is its properties (link-facts.ts), asked for when it is first drawn (link-head.tsx), never here.
      cards: (_gone: Gone) => db.prepare(`select id, body from captures where body like '%"bookmark"%'
        and not exists (select 1 from card_tries t where t.id = captures.id and t.body = captures.body)`).all() as { id: string; body: string }[],
      /** Every card as the card browser lists it (book-cards.ts, haligtree.ts `cards:all`). */
      'cards:all': (_gone: Gone) => everyCardInParts(db, false, breathe),
      /** Your own cards only (book-cards.ts), when there are many of them (haligtree.ts `cards:own`). */
      'cards:own': (_gone: Gone) => everyCardInParts(db, true, breathe),
      /** The pictures study cards are printed with, and a deck's to choose from (book-art.ts); `stamp`: the book's. */
      'cards:art': (_gone: Gone, _stamp: number) => cardArt(db),
      'decks:art': (_gone: Gone, _stamp: number, name: string, shared: boolean) => deckPictures(db, name, shared),
      /** Review's end: each card's first proof of being remembered, and how many were remembered on each day before `today` (haligtree.ts `review:grown`). */
      'grown:proofs': (_gone: Gone) => everyProof(db),
      'grown:days': (_gone: Gone, today: string) => rememberedByDay(db, today),
      /** Review's year and the Stats page's Remembering (haligtree.ts `study:stats`). */
      'study:stats': (_gone: Gone) => studyReadInParts(db, breathe),
      /** A month's or a year's week, hour by hour; where gems came from and notes went, and one part's gems in their own words (book-charts.ts). */
      'charts:week': (_gone: Gone, span: Days, prior: Days) => charts.week(span, prior),
      'charts:kept': (_gone: Gone, stamp: number) => charts.kept(stamp),
      'charts:words': (_gone: Gone, stamp: number, id: string, span: KeptSpan, many: number) => charts.words(stamp, id, span, many),
      /** The plain report of a week, a month or a year (report.ts), read a part at a time. */
      report: (_gone: Gone, id: string, today: string) => report(id, today),
      /** How things change over three months, a year or everything, and the lists behind it (over-time.ts), for Stats. */
      over: (_gone: Gone, reach: Reach, today: string) => over(reach, today),
      'over:lists': (_gone: Gone, from: string, till: string, away: string[]) => behind(from, till, away),
      /** The Map (book-map.ts). */
      map: (_gone: Gone, stamp: number) => map(stamp),
      /** The "question :: answer" lines of a note an editor has just saved, from its words as stored (line-cards.ts `lineCardsSoon`). */
      'note:lines': (_gone: Gone, table: 'captures' | 'nuggets', id: string) =>
        linesOf((db.prepare(`select body from ${table === 'nuggets' ? 'nuggets' : 'captures'} where id = ?`).get(id) as { body: string | null } | undefined)?.body),
      /** Each note's first stored picture, for the pictures in lists (first-pictures.ts). */
      thumbs: (_gone: Gone) => firstOfEach(),
      /** The PDF a note's words link into, read from its words as stored (pdf-in.ts): asked after every change of an open note. */
      'note:pdf': (_gone: Gone, id: string) => pdfIn((db.prepare('select body from captures where id = ?').get(id) as { body: string | null } | undefined)?.body ?? ''),
      /** One note's tags as it is kept now, every one its words carry, null when it is gone: for the notes related by tag, after a save of it (haligtree.ts `fresh`). */
      'related:tags': (_gone: Gone, table: string, id: string) => {
        const row = db.prepare(`select title, body, fields from ${table === 'nuggets' ? 'nuggets' : 'captures'} where id = ?`).get(id) as { title: string | null; body: string | null; fields: string | null } | undefined
        return row ? noteTags(row.title, row.body, row.fields) : null
      },
      /** The same of every note that has any, read a part at a time: what the notes related by tag are first found from, asked for once (haligtree.ts `index`). */
      'related:all': async (_gone: Gone) => {
        const all: { id: string; type: string; tags: string[] }[] = []
        for (const [table, type] of [['captures', "'capture'"], ['nuggets', 'tier']]) {
          const part = db.prepare(`select rowid as at, id, ${type} as type, title, body, fields from ${table} where rowid > ? order by rowid limit 20`)
          for (let at = 0; ;) {
            const rows = part.all(at) as { at: number; id: string; type: string; title: string | null; body: string | null; fields: string | null }[]
            if (!rows.length) break
            for (const { id, type, title, body, fields } of rows) {
              const tags = noteTags(title, body, fields)
              if (tags.length) all.push({ id, type, tags })
            }
            at = rows[rows.length - 1].at
            await breathe()
          }
        }
        return all
      },
      /** Where something came from and what it became (book-lineage.ts). */
      lineage: (_gone: Gone, id: string) => lineageOf(db, id),
      /** The notes that hold a link that is looked for (link-rename.ts `LinkLook`): every note's words are gone through, a part at a time. */
      'links:in': async (_gone: Gone, look: LinkLook) => {
        const found: { tab: 'captures' | 'nuggets'; id: string }[] = []
        const texts = linkTexts(look).map((text) => `%${like(text)}%`)
        for (const tab of ['captures', 'nuggets'] as const) {
          const last = (db.prepare(`select max(rowid) as at from ${tab}`).get() as { at: number | null }).at ?? 0
          const part = db.prepare(`select id, body from ${tab} where rowid > ? and rowid <= ? and (${texts.map(() => "body like ? escape '\\'").join(' or ')})`)
          for (let at = 0; at < last; at += 200) {
            for (const { id, body } of part.all(at, at + 200, ...texts) as { id: string; body: string }[]) if (changeLinks(body, look).count) found.push({ tab, id })
            await breathe()
          }
        }
        return found
      }
    },
    /** New words were read in a picture: search's list is read again. */
    forget: finder.forget,
    /** Search's slips made ready between asks (book-find.ts `warm`). */
    warm: finder.warm,
    /** How many times search's whole list was read. */
    reads: finder.reads
  }
}

export type Jobs = ReturnType<typeof bookJobs>['jobs']
/** What an ask of one kind carries (all but `gone`), and what it is answered. */
export type Asked<K extends keyof Jobs> = Parameters<Jobs[K]> extends [unknown, ...infer Rest] ? Rest : never
export type Answered<K extends keyof Jobs> = Awaited<ReturnType<Jobs[K]>>

/** What main sends the thread, and the thread main. */
export type ToThread =
  | { id: number; kind: keyof Jobs; args: unknown[] }
  /** The Mac's reading of some words, which the thread asked main for (`need`). */
  | { answer: number; value: Record<string, unknown> }
  /** The asker of this ask has left. */
  | { gone: number }
  /** New words were read in a picture. */
  | { forget: true }
  /** The app is quitting: let go of the book, then say so in `end`. */
  | { end: Int32Array }
  /** A test run only: stop as a fault would. */
  | { crash: true }
  /** A test run only: the clock moved by this many ms, as main's and every window's are (qa/sandbox-lib.mjs shiftClock). */
  | { clock: number }
  /** A test run only: start a CPU profile of the thread, or stop it and send it back (`profiled`). */
  | { profile: boolean }
export type FromThread =
  | { id: number; value: unknown; reads: number }
  | { id: number; error: string }
  | { need: number; op: string; body: Record<string, unknown> }
  /** Pictures search met that have no words read yet. */
  | { unread: string[] }
  /** A test run only: the thread's CPU profile, asked for with `profile: false`. */
  | { profiled: unknown }
