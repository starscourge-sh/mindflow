import type { DatabaseSync } from 'node:sqlite'
import { forgiven, wordsOf } from './near'
import { KEPT_SQL, passes, propertyFilters } from './property-words'
import { FOUND_FEW, KIND_SHOWN, RETIRED, chipOf } from './kinds'
import { NOTE_KEY } from './name'
import { mdWords } from './md-words'
import { LABEL, LIST, MEANING, like } from './book-words'
import { IN_PICTURE, pictureHolding, type Pictures } from './picture-lines'
import { articlesToFind, highlightsToFind, mediaToFind, pdfCopiesToFind, worksToFind } from './find-files'
import { familyOf } from './wordnet'
import { frecency, readPicks } from './picks'

/**
 * Search, as a read of the book and nothing else (no Electron in it): what
 * ⌘K finds, what `@` offers by name, and what a link written by name points
 * at. It runs on the reading thread (reader.ts), on that thread's own
 * connection, so a search through every note's words never holds main; main
 * runs the same code itself only if that thread has stopped.
 *
 * `stamp` is main's count of the changes search can see (captures.ts
 * `bookStamp`): the list of everything is read again only when it moved, so a
 * note being opened, or a setting kept, reads nothing again.
 */

/** Every property name in use on a note or page: what `name:value` in a search can filter on. */
const propertyNames = (db: DatabaseSync): string[] =>
  (db.prepare(`select distinct key from (select j.key from captures, json_each(captures.fields) j where json_valid(captures.fields)
    union select j.key from nuggets, json_each(nuggets.fields) j where json_valid(nuggets.fields)) where key not in (${KEPT_SQL})`).all() as { key: string }[]).map((row) => row.key)
/** Whether a note or page passes every filter typed (`rating:5`), by its own properties; nothing else has any. */
function filtering(db: DatabaseSync, filters: { name: string; value: string }[]): (one: Searchable) => boolean {
  const fields = { capture: db.prepare('select fields from captures where id = ?'), goal: db.prepare('select fields from nuggets where id = ?') }
  // Its properties are among its words as they are stored: one without the name there is passed over without reading it.
  const names = filters.map((one) => JSON.stringify(one.name).toLowerCase())
  return (one) => {
    if ((one.type !== 'capture' && one.type !== 'goal') || !names.every((name) => one.text.includes(name))) return false
    try {
      return passes(JSON.parse((fields[one.type].get(one.id) as { fields: string | null } | undefined)?.fields ?? '{}'), filters)
    } catch {
      return false
    }
  }
}

/** How many of the newest notes a search forgiving a slip reads through. */
const NEAR_ROWS = 3000

/** `remembered`: a note marked to remember (a gem, kept-things.ts); its `kind` says a passage or a question apart from a note. */
type Found = { type: string; id: string; number: number | null; kind: string; status: string; source: string; attribution: string | null; label: string; capturedAt: string; remembered?: number }
/** `name`: its label in lower case, and `key` what a pick of it is kept by: made once as the list is read, not at every letter typed. */
type Searchable = Found & { text: string; name?: string; key?: string; raw?: string; there?: string[]; private?: number }
/** `near`: for a row found by close spellings only, the words in it that stood in for those typed (near.ts). */
/** `used`: how much ⌘K has seen it picked lately; `picked`: how much it was picked after these same words (picks.ts). */
/** `left`: on the last row of an answer cut short, how many more were found after it. */
export type FoundRow = Found & { line?: string; picture?: string; match?: 'name' | 'words' | 'picture' | 'near'; /** A name holding the words apart from each other: after every name they stand together in. */ loose?: true; near?: string[]; used?: number; picked?: number; left?: number }
/**
 * What an ask is narrowed to beside its words, all of it before any cut: a chip tested on the first 60 finds hid every
 * older one. `titles`: by name alone; `chips` and `kinds`: ⌘K's own (kinds.ts `chipOf`); `most`: how many rows come
 * back; `forOthers`: asked by another app (an assistant), so nothing private is looked through.
 */
export type Narrow = { titles?: boolean; chips?: string[]; kinds?: string[]; most?: number; forOthers?: boolean }
/** What a link written by name, or `@`, is offered: notes by name, gems and pages by name, and the PDFs and kept articles of that name. */
export type Named = { captures: Record<string, unknown>[]; items: Record<string, unknown>[]; files: FoundRow[] }

export function bookFinder(db: DatabaseSync, pictures: Pictures): {
  find: (stamp: number, query: unknown, only?: unknown, narrow?: Narrow | null) => FoundRow[]
  search: (query: unknown) => Record<string, unknown>[]
  items: (query: unknown) => Record<string, unknown>[]
  named: (stamp: number, query: unknown, exact?: unknown) => Named
  /** New words were read in a picture: the list is read again. */
  forget: () => void
  /** A few more notes' words split for forgiving a slip, between asks; false once there are none left to split. */
  warm: () => boolean
  /** How many times the whole list was read: a probe checks a note being opened adds none. */
  reads: () => number
} {
  // A journal day: its page and its two answers (journal.ts), found as one, by its day.
  const DAYS = 'select day from day_pages union select day from journal'
  const DAY_WORDS = "(coalesce(words('day:' || d.day, (select body from day_pages p where p.day = d.day)), '') || ' ' || coalesce((select group_concat(answer, ' ') from journal j where j.day = d.day), ''))"
  // An event's words: its name, place, people and notes. The people are kept as a list (["Sam","Ada"]): read out
  // as names after the place ("Cafe Riva with Sam, Ada"), never the list as it is stored, which showed in ⌘K's line.
  const EVENT_PEOPLE = "(select group_concat(value, ', ') from json_each(case when json_valid(people) then people else '[]' end))"
  const EVENT_WORDS = `(title || ' ' || coalesce(place, '') || coalesce(' with ' || ${EVENT_PEOPLE}, '') || ' ' || coalesce(notes, ''))`
  // A goal is found by its "Why it matters" and by the words on its page (20 Dec: a goal has a body to write on). (Gems
  // and questions are notes since kept things, 19 Dec: found by their words with every note.)
  const SHOWN_WORDS = "(case when tier = 'goal' then coalesce(why, '') || ' ' || coalesce(goal_done, '') || ' ' || coalesce((select group_concat(name, ' ') from checkpoints where goal_id = nuggets.id), '') || ' ' || words(id, body) else words(id, body) end)"
  // Everything search can find, newest first, each with its words in lower case: read once and
  // kept until the book changes, so a letter typed is a pass over memory, not over the book.
  // A term's meaning is kept beside its words (its “Meaning or answer”), and is as much what it says as they are: on a
  // line of its own among them, so the row it is found by shows it, as it would a note's line (22 Dec).
  const MEANT = `coalesce(char(10) || ${MEANING}, '')`
  let everything: { at: number; rows: Searchable[] } | null = null
  let reads = 0
  const searchable = (stamp: number): Searchable[] => {
    if (everything?.at === stamp) return everything.rows
    reads++
    // Archived things are left out, but captures put away on their own ("Older captures") are still found (25 Nov).
    const rows = db.prepare(
      `select * from (
         select 'capture' as type, id, number, kind, status, source, attribution, ${LABEL} as label, captured_at as capturedAt,
           (${LABEL} || ' ' || words(id, body) || ${MEANT} || char(31) || coalesce(medium, '') || ' ' || coalesce(attribution, '') || ' ' || coalesce(fields, '') || ' ' || kept_tags_said(fields) || ' ' || coalesce(aliases, '')) as text,
           remembered_at is not null as remembered, private
           from captures where status not in ('discarded', 'promoted') and (archived_at is null or id in (select id from put_away where folder is not null))
         union all
         select tier, id, null, case when tier = 'goal' then (case when goal_at is null then 'someday' when closed_how = 'on ice' then 'iced' else 'dated' end) else kind end, 'open', '', attribution, gem_name(title, body), created_at,
           (gem_name(title, body) || ' ' || ${SHOWN_WORDS} || char(31) || coalesce(attribution, '') || ' ' || coalesce(fields, '') || ' ' || kept_tags_said(fields) || ' ' || coalesce(aliases, '')), 0, private from nuggets where tier not in ('card', 'deck') and binned_at is null and archived_at is null
         union all
         select 'task', id, number, 'todo', status, '', null, title, created_at, (title || ' ' || coalesce(words('task:' || id, notes), '')), 0, 0 from tasks where status != 'dropped'
         union all
         select 'event', id, null, 'event', 'open', '', null, title, created_at, ${EVENT_WORDS}, 0, 0 from events where binned_at is null and series_id is null
         union all
         select 'day', day, null, 'day', 'open', '', null, day, day || 'T12:00:00.000Z', ${DAY_WORDS}, 0, 0 from (${DAYS}) d
       ) order by capturedAt desc`
    ).all() as unknown as Searchable[]
    // A note whose words did not change keeps what was made of them last time (its lower case, its words one by
    // one for forgiving a slip): after a save only the saved note is read through again, not the whole book.
    const before = new Map((everything?.rows ?? []).map((one) => [`${one.type}:${one.id}`, one]))
    for (const one of rows) {
      one.raw = String(one.text ?? '')
      const was = before.get(`${one.type}:${one.id}`)
      if (was && was.raw === one.raw) (one.text = was.text), (one.there = was.there)
      else one.text = one.raw.toLowerCase()
    }
    // The PDFs kept in notes, by their titles, and files added to Media, among the rest by when their note was made.
    // The words highlighted in them too, each found by its own words.
    const pdfs = [...pdfCopiesToFind(db), ...articlesToFind(db), ...mediaToFind(db, pictures.wordsOf), ...worksToFind(db), ...highlightsToFind(db)]
    if (pdfs.length) rows.push(...pdfs), rows.sort((a, b) => (a.capturedAt < b.capturedAt ? 1 : a.capturedAt > b.capturedAt ? -1 : 0))
    for (const one of rows) (one.name = (one.label ?? '').toLowerCase()), (one.key = `${one.type}:${one.id}`)
    everything = { at: stamp, rows }
    return rows
  }

  /** The notes in the Archive whose names hold every word, the newest few. */
  const put = (words: string[]): FoundRow[] =>
    (db.prepare(
      `select 'capture' as type, id, number, kind, status, source, attribution, ${LABEL} as label, captured_at as capturedAt from captures
       where archived_at is not null and status not in ('discarded', 'promoted') and ${words.map(() => `instr(lower(${LABEL}), ?) > 0`).join(' and ')} order by captured_at desc limit 5`
    ).all(...words) as unknown as Found[]).map((one) => ({ ...one, line: 'In the Archive', match: 'name' as const }))

  // Search: every word you type must appear, in any order, in the name or the
  // words; `kind:quote` narrows to one kind. Captures, gems and tasks alike,
  // newest first, each saying what it is. Names only: the preview asks for its
  // one note (captures:peek). Nothing typed gives the most recent.
  // `only`: nothing but these types is looked through (a link finding the PDF or article of its name asks for
  // those two, and reads a few dozen names instead of every note's words).
  const find = (stamp: number, query: unknown, only?: unknown, narrow?: Narrow | null): FoundRow[] => {
    const { titles, chips, kinds, forOthers } = narrow ?? {}
    const most = Math.max(FOUND_FEW, Number(narrow?.most) || 0)
    const types = Array.isArray(only) && only.length ? new Set(only.map(String)) : null
    const said = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
    // `author:le guin`: a property filter (property-words.ts), its value running to the next filter. It is asked of the
    // properties alone, and before any cut: tested on the first 60 finds, `rating:5` missed every older note, and its
    // "5" had to stand among the words as well, so `read:yes` found nothing (22 Dec).
    const { filters, rest: words } = propertyFilters(said, said.some((word) => word.includes(':')) ? propertyNames(db) : [])
    // The kinds that went: kind:excerpt is a quote, kind:bit and kind:book their tags.
    const asked = words.find((word) => word.startsWith('kind:'))?.slice(5)
    const retired = asked ? RETIRED[asked] : undefined
    const kind = retired ? (retired.tag ? undefined : retired.kind) : asked && (KIND_SHOWN[asked] ?? asked)
    const terms = [...words.filter((word) => !word.startsWith('kind:')), ...(retired?.tag ? [`#${retired.tag}`] : [])].map((word) => word.toLowerCase())
    const fits = filters.length ? filtering(db, filters) : null
    const rows = searchable(stamp).filter((one) => (!kind || one.kind === kind) && (!types || types.has(one.type)) && (!chips?.length || chips.includes(chipOf(one))) && (!kinds?.length || kinds.includes(one.kind)) && !(forOthers && one.private) && (!fits || fits(one)))
    // What ⌘K has seen picked (picks.ts): within each tier below, what was picked after these words first, then what
    // is picked most and most lately, then the newest. Never across tiers: a note named with the words stays over one
    // that only holds them.
    const weighed = frecency(readPicks(db))
    const learned = weighed.learned(said.join(' '))
    const keyOf = (one: { type: string; id: string }): string => `${one.type}:${one.id}`
    const lift = (list: Searchable[]): Searchable[] => {
      const known = list.flatMap((one, at) => (weighed.used[one.key!] ? [{ one, at, picked: learned[one.key!] ?? 0, used: weighed.used[one.key!] }] : []))
      if (!known.length) return list
      const lifted = new Set(known.map(({ one }) => one))
      return [...known.sort((a, b) => b.picked - a.picked || b.used - a.used || a.at - b.at).map(({ one }) => one), ...list.filter((one) => !lifted.has(one))]
    }
    const marked = <T extends { type: string; id: string }>(list: T[]): (T & { used?: number; picked?: number })[] =>
      list.map((one) => (weighed.used[keyOf(one)] ? { ...one, used: weighed.used[keyOf(one)], ...(learned[keyOf(one)] ? { picked: learned[keyOf(one)] } : {}) } : one))
    /** The answer's last row says how many more there are, so whoever shows it can too. */
    const cut = (list: FoundRow[], all: number): FoundRow[] => (all > list.length && list.length ? [...list.slice(0, -1), { ...list[list.length - 1], left: all - list.length }] : list)
    // The line the words were found on, as it reads, with a little either side: so a row says why it
    // came up. None when the name alone holds them, as the name already shows it.
    const lineOf = (one: Searchable, terms: string[]): string | undefined => {
      const raw = one.raw ?? ''
      const name = (one.label ?? '').trim()
      // The words only, never the who, where and properties after them (char 31 marks where they start), nor the
      // name at their head. Looked through where they lie: a long note's words (a million characters) were copied
      // three times and cut line by line for every row a search showed.
      const mark = raw.indexOf('\u001f')
      const end = mark < 0 ? raw.length : mark
      const begin = raw.startsWith(name) ? Math.min(name.length, end) : 0
      const lower = one.text
      // Where each word looked for next stands in the words, at or after a place (-1: nowhere from there on).
      const next = terms.map(() => -2)
      const stands = (which: number, from: number): number => {
        if (next[which] === -1 || next[which] >= from) return next[which]
        const at = lower.indexOf(terms[which], from)
        return (next[which] = at >= 0 && at + terms[which].length <= end ? at : -1)
      }
      if (!terms.some((_, which) => stands(which, begin) >= 0)) return undefined
      // The line holding the most of the words looked for (the earliest of those), not just the first "the":
      // a meeting's line or a long note's sentence is found where it is really said.
      let start = begin, best = -1
      for (let from = begin; from <= end;) {
        const feed = lower.indexOf('\n', from)
        const to = feed < 0 || feed > end ? end : feed
        let score = 0
        for (let which = 0; which < terms.length; which++) {
          const at = stands(which, from)
          if (at >= 0 && at + terms[which].length <= to) score++
        }
        if (score > best) (best = score, (start = from))
        // A line holding them all is the earliest that can: no later line holds more.
        if (score === terms.length || to >= end) break
        from = to + 1
      }
      const at = Math.min(...terms.map((term) => lower.indexOf(term, start)).filter((spot) => spot >= 0))
      const stop = lower.indexOf('\n', at)
      const said = raw.slice(start, stop < 0 || stop > end ? end : stop)
      // Read as words, as every line that shows a note's text is: no "- [ ]", no link's address, no "**".
      // A link's address is kept with its words so search can find it, but the app's own (a PDF's page, a picture kept
      // in the book: "haligtree://assets/ce73…") is nobody's words and never shown.
      const line = mdWords(said.replace(IN_PICTURE, '')).replace(/\s*haligtree:\/\/\S+/g, '').trim()
      if (!line || line === name) return undefined
      // The word found again in the words shown, so the cut keeps it in sight; one only in a link's address shows the line's start.
      const lowLine = line.toLowerCase()
      const shownHits = terms.map((term) => lowLine.indexOf(term)).filter((at) => at >= 0)
      const from = shownHits.length ? Math.min(...shownHits) : 0
      // Up to 40 characters before the word, cut at a space, so the word is always in sight.
      const cut = from > 40 ? line.indexOf(' ', from - 40) + 1 || from - 40 : 0
      const shownLine = line.slice(cut, cut + 160).trim()
      return `${said.startsWith(IN_PICTURE) ? IN_PICTURE : ''}${cut > 0 ? '…' : ''}${shownLine}${cut + 160 < line.length ? '…' : ''}`
    }
    // A line read in a picture says so, and brings the picture to show beside it.
    // `near`: the words a close spelling found, the line they are on shown in place of the words typed.
    const shown = ({ text: _, there: __, raw: ___, private: ____, name: _____, key: ______, ...one }: Searchable, near = terms): Found & { line?: string; picture?: string } => {
      const line = lineOf({ text: _, raw: ___, ...one }, near)
      if (!line?.startsWith(IN_PICTURE)) return { ...one, line }
      return { ...one, line: line.slice(1), picture: pictureHolding(pictures.known(), line.slice(1)) }
    }
    const forms = new Map(terms.map((term) => [term, [term, ...(/^[a-z][a-z'-]{3,}$/.test(term) ? familyOf(term).filter((one) => one.length >= 4) : [])]]))
    // Each word typed with its family, tried on a note one after the other.
    const sought = terms.map((term) => forms.get(term) ?? [term])
    // Newest first within three tiers: the words in its name, then in its own words, then only in a
    // picture's. A note titled with the words used to sit under newer notes that had them in a screenshot,
    // and past the first 60 by date it was not shown at all. A word's family counts: "decide" finds "decision".
    // The whole book is looked through before anything is cut (a pass over memory: a rare word always was one), so a
    // note named with a common word comes first however many newer notes hold it (22 Dec: it had to be among the
    // newest 600 of them). Only the rows shown have their line read out.
    const holds = rows.filter((one) => sought.every((family) => family.some((word) => one.text.includes(word))))
    const titled: Searchable[] = [], others: Searchable[] = []
    for (const one of holds) (terms.every((term) => one.name!.includes(term)) ? titled : others).push(one)
    // The one called just what was typed before all: a note's first line is its name, so half a book can be “named” with “Rome”.
    const called = terms.join(' ')
    const byName = lift(titled)
    const isCalled = (one: Searchable): boolean => !!called && one.name!.trim() === called
    // Then those with the words as typed, together: a quote is named by all it says, and “the great g” put one of
    // Shelley's, holding “the”, “great” and a word with a g, over The Great Gatsby (24 Dec).
    const isLoose = (one: Searchable): boolean => terms.length > 1 && !one.name!.includes(called)
    if (titles) others.length = 0
    const rest = titled.length >= most ? [] : lift(others).slice(0, most * 2).map((one) => shown(one))
    const found = cut(marked(([
      ...[...byName.filter(isCalled), ...byName.filter((one) => !isCalled(one) && !isLoose(one)), ...byName.filter(isLoose)].slice(0, most)
        .map((one) => ({ ...shown(one), match: 'name' as const, ...(isLoose(one) && { loose: true as const }) })),
      ...rest.filter((one) => !one.picture).map((one) => ({ ...one, match: 'words' as const })),
      ...rest.filter((one) => one.picture).map((one) => ({ ...one, match: 'picture' as const }))
    ]).slice(0, most)), titled.length + others.length)
    // Nothing as typed: spelling forgiven (near.ts), a word a slip of the keys away standing in. Only then, as ⌘K's
    // own line says ("Nothing has … as you typed it"): with one real match, 52 notes holding "fault" and "fast" stood
    // under "faust" (17 Nov 2026). The fewest slips first, then the newest, never the longest notes; each row names
    // the words that stood in. Read over the newest 3000 only, so a slip in a big book never stalls the typing.
    const plain = words.filter((word) => !word.startsWith('kind:'))
    if (found.length || titles || filters.length) return found
    // One of that name put away: said to be in the Archive, before any guess at a slip. ⌘K said “Nothing called that yet”
    // of it, and offered to make it again (24 Dec).
    const away = plain.length && !forOthers && !kind && (!types || types.has('capture')) ? put(plain).filter((one) => (!chips?.length || chips.includes(chipOf(one))) && (!kinds?.length || kinds.includes(one.kind))) : []
    if (away.length || !plain.some((word) => word.length >= 4)) return away
    const close = rows.slice(0, NEAR_ROWS).flatMap((one, at) => {
      const by = forgiven(plain, one.text, (one.there ??= wordsOf(one.text)))
      return by ? [{ one, at, ...by }] : []
    })
    close.sort((a, b) => a.slips - b.slips || a.at - b.at)
    return cut(close.slice(0, most).map(({ one, near }) => ({ ...shown(one, [...near, ...plain.filter((word) => one.text.includes(word))]), match: 'near' as const, near })), close.length)
  }

  // What `@` offers: a title containing the text, or a handle starting with it,
  // so `@login`, `@h-3` and the old `@v-3` and `@mf-3` all find things. The one called just that first (a link written
  // by name points at it, however many newer notes have the word in theirs), then the newest, a handful at most.
  const search = (query: unknown): Record<string, unknown>[] =>
    db
      .prepare(
        `select ${LIST}, aliases from captures
         where archived_at is null and (${LABEL} like ? escape '\\' or ('${NOTE_KEY}-' || number) like ? escape '\\' or ('V-' || number) like ? escape '\\' or ('MF-' || number) like ? escape '\\' or coalesce(aliases, '') like ? escape '\\')
         order by lower(trim(${LABEL})) = lower(trim(?)) desc, captured_at desc limit 8`
      )
      .all(`%${like(String(query))}%`, `${like(String(query))}%`, `${like(String(query))}%`, `${like(String(query))}%`, `%${like(String(query))}%`, String(query)) as Record<string, unknown>[]

  // What @ offers besides notes: goals by name. (Gems and questions are notes, offered with them above.)
  const items = (query: unknown): Record<string, unknown>[] =>
    db.prepare("select id, tier, gem_name(title, body) as name, gem_name(title, body) as title, updated_at as updatedAt, goal_at as goalAt, closed_how as closedHow, aliases from nuggets where tier not in ('card', 'deck') and (name like ? escape '\\' or coalesce(aliases, '') like ? escape '\\') and superseded_by is null and archived_at is null order by lower(trim(gem_name(title, body))) = lower(trim(?)) desc, updated_at desc limit 6")
      .all(`%${like(String(query))}%`, `%${like(String(query))}%`, String(query)) as Record<string, unknown>[]

  // A link written by name, or `@` and some letters, asked the three above one after the other, each a wait on
  // main for a note of a hundred links: one ask now. Files only once something is typed; for a link resolved as
  // a note opens (`exact`), only the PDFs' and articles' names are looked through, never every note's words.
  const named = (stamp: number, query: unknown, exact?: unknown): Named => ({
    captures: search(query),
    items: items(query),
    files: String(query ?? '').trim() ? find(stamp, query, exact ? ['pdf', 'web'] : undefined).filter((one) => one.type === 'pdf' || one.type === 'web') : []
  })

  // The first search that forgave a slip split the newest 3000 notes' words then and there: 290 ms for one key on a
  // 920-note book (26 Nov). Split a few at a time while nothing is asked, so that key finds them ready.
  const warm = (): boolean => {
    const start = performance.now()
    for (const one of everything?.rows.slice(0, NEAR_ROWS) ?? []) {
      if (one.there) continue
      if (performance.now() - start > 4) return true
      one.there = wordsOf(one.text)
    }
    return false
  }

  return { find, search, items, named, forget: () => void (everything = null), reads: () => reads, warm }
}
