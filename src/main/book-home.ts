import type { DatabaseSync } from 'node:sqlite'
import { LABEL } from './book-words'
import { cardWords } from './card-words'
import { cut } from './clip'
import { dayKey, dayjs } from './dates'
import { LEARN_TAG } from './name'
import { noteTags } from './book-tags'
import { mentionsIn } from './links-in'
import { GEM_NOTE, PASSAGES_NOTE, QUESTION_NOTE } from './kept-things'
import { VISITED } from './book-insights'
import { readWithoutTags } from './tag-words'

/**
 * Home, as a read of the book and nothing else (no Electron in it): what was
 * opened and edited last, what is due, this week's notes, the tags used most
 * and a note from this day in an earlier year, each with a few of its words.
 * It reads every note, so it is asked of the reading thread (reader.ts) and
 * never holds main; what only main knows comes with the ask (quiet hours,
 * and Review's own list of what is due).
 */

/** One thing on a Home shelf: a note (a gem, a page or a question among them) or a goal. `gem`: marked to remember (a number as the database reads it). */
export type Shelved = { type: string; id: string; title: string; kind: string; private: number; at: string; gem?: boolean | number; who?: string | null; where?: string | null; year?: string | null }
/** A reminder with a question whose day has come: `at` is that day, `ask` what it asks you then, `answer` what you said last time. */
export type Returning = Shelved & { ask: string; answer: string }
/** What main knows and Home needs: quiet hours and Safe mode (`gate`), and the cards Review would ask now, in its order. */
export type HomeAsk = { blackout: boolean; hidePrivate: boolean; due: string[] }

const ago = (days: number): string => dayjs().subtract(days, 'day').toISOString()

export function bookHome(db: DatabaseSync) {
  // Every note in view, as a shelf shows it: newest change first. A gem is a note marked to remember and a question a
  // note of its own kind (kept-things.ts); goals are the one kept thing still apart. A gem corrected shows as its correction.
  const NOTES = `select id, 'capture' as type, ${LABEL} as title, kind, private, coalesce(edited_at, captured_at) as at, captured_at as made, body, attribution as who, medium as "where", case when json_valid(fields) then nullif(cast(json_extract(fields, '$.year') as text), '') end as year, fields, status = 'filed' as filed, remembered_at is not null as gem, folder_id as folder from captures where status not in ('discarded', 'promoted') and archived_at is null and superseded_by is null
    union all select id, tier, gem_name(title, body), kind, private, coalesce(updated_at, created_at), created_at, body, attribution, medium, case when json_valid(fields) then nullif(cast(json_extract(fields, '$.year') as text), '') end, fields, 0, 0, null from nuggets where archived_at is null and tier = 'goal'`
  // Who said it, only for a quote: its card signs it, with where it is from and its year, as the capture page does.
  const strip = ({ type, id, title, kind, private: hidden, at, gem, who, where, year }: Shelved): Shelved => ({ type, id, title, kind, private: hidden, at, ...(gem ? { gem: true } : {}), ...(kind === 'quote' && who ? { who, where, year } : {}) })


  // A note whose "Remind me" carries a question, on its day and not answered since (any note or page, a question
  // page among them). Each comes back with its question, to be answered in place: the one place the app asks. Oldest
  // due first; a date said in words before dates were dates never counts.
  const returning = (): Returning[] => {
    const end = dayjs().endOf('day').toISOString()
    const rows = db.prepare(`select id, 'capture' as type, ${LABEL} as title, kind, private, fields from captures where status != 'discarded' and archived_at is null and json_valid(fields) and json_extract(fields, '$.back') is not null and json_extract(fields, '$.ask') is not null
      union all select id, tier, gem_name(title, body), kind, private, fields from nuggets where tier = 'goal' and archived_at is null and json_valid(fields) and json_extract(fields, '$.back') is not null and json_extract(fields, '$.ask') is not null`).all() as (Shelved & { fields: string })[]
    return rows.flatMap(({ fields, ...row }) => {
      let f: Record<string, string> = {}
      try { f = JSON.parse(fields) } catch { return [] }
      const at = f.back
      if (!at || !/^\d{4}-\d\d-\d\dT/.test(at) || at > end || (f.answeredAt && dayKey(f.answeredAt) >= dayKey(at))) return []
      return [{ ...row, at, ask: f.ask ?? '', answer: f.answer ?? '' }]
    }).sort((a, b) => a.at.localeCompare(b.at))
  }

  const home = ({ blackout, hidePrivate, due: dueIds }: HomeAsk) => {
    // Never the note the app wrote about its own Passages folder: Home is the person's writing (the owner, 20 Dec: "Your
    // newest in Writing" showed "About this folder").
    const passages = (db.prepare("select value from settings where key = 'passagesFolder'").get() as { value: string } | undefined)?.value ?? 'null'
    const all = (db.prepare(NOTES).all() as (Shelved & { made: string; body: string | null; fields: string | null; filed: number; folder: string | null })[])
      .filter((row) => !(row.folder && JSON.stringify(row.folder) === passages && row.title === PASSAGES_NOTE.title))
    const byId = new Map(all.map((row) => [row.id, row]))
    // Asked for, so private ones show (blurred); offered, so they wait out quiet hours.
    const offered = (row: Shelved): boolean => !(hidePrivate && row.private)
    const opened = (db.prepare('select id, at from note_opens order by at desc limit 24').all() as { id: string; at: string }[])
      .flatMap((open) => { const row = byId.get(open.id); return row && row.kind !== 'question' && row.type !== 'goal' ? [{ ...strip(row), at: open.at }] : [] })
      .filter((row, at, list) => list.findIndex((one) => one.id === row.id) === at)
    const edited = [...all].filter((row) => row.kind !== 'question' && row.type !== 'goal').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 16).map(strip)

    // A note caught on this day in an earlier year: the first of them, so it holds all day.
    const today = dayKey()
    const memory = blackout ? null : all
      .filter((row) => row.type === 'capture' && offered(row) && !row.private && dayKey(row.made).slice(5) === today.slice(5) && dayKey(row.made).slice(0, 4) < today.slice(0, 4))
      .sort((a, b) => a.made.localeCompare(b.made))[0]
    const years = memory ? dayjs().year() - dayjs(memory.made).year() : 0

    // Due for review now, and kept things longest unseen: the hints' pool, read without picking.
    // Due is Review's own list, its daily limit and paused tags kept, so Home never offers a card Review would not.
    // A card stands on the note it asks about (its capture_id): the note shows, once however many of its cards are due.
    const noteOfCard = new Map((db.prepare("select id, capture_id as note from nuggets where tier = 'card' and capture_id is not null").all() as { id: string; note: string }[]).map((one) => [one.id, one.note]))
    const due = [...new Set(dueIds.map((id) => noteOfCard.get(id) ?? id))]
      .flatMap((id) => { const row = byId.get(id); return row && offered(row) ? [strip(row)] : [] })
    // Unseen means old too: marked over three weeks ago and not opened for as long, so nothing new reads "not seen in a while".
    const unseen = blackout ? [] : (db.prepare(`select id from captures where ${GEM_NOTE} and kind != 'question' and archived_at is null and superseded_by is null and private = 0 and remembered_at < ? and coalesce(${VISITED}, '') < ? and id not in (select id from note_opens where at >= ?) order by coalesce(${VISITED}, '') limit 8`).all(ago(21), ago(21), ago(21)) as { id: string }[])
      .flatMap(({ id }) => { const row = byId.get(id); return row && !due.some((one) => one.id === id) ? [strip(row)] : [] })
    // The newest note kept in Writing: a page, never a passage, which lives there too (a question is in Questions).
    const article = all.filter((row) => row.filed && row.kind !== 'passage' && offered(row)).sort((a, b) => b.made.localeCompare(a.made))[0]

    // Questions still held, the last written to first, each with its newest clue: the last note its words link to.
    const questions = (db.prepare(`select id from captures where ${QUESTION_NOTE} and closed_at is null and archived_at is null and superseded_by is null order by coalesce(edited_at, captured_at) desc limit 12`).all() as { id: string }[])
      .flatMap((one) => {
        const row = byId.get(one.id)
        if (!row) return []
        const last = [...mentionsIn(row.body).keys()].at(-1)
        const clue = last ? (byId.get(last.slice(last.lastIndexOf(':') + 1))?.title ?? null) : null
        return [{ ...strip(row), clue }]
      })

    // The two tags used most in the last two months, each with what carries it.
    const lately = all.filter((row) => row.made >= ago(60) || row.at >= ago(60))
    const tagged = new Map<string, Shelved[]>()
    for (const row of lately) {
      for (const tag of noteTags(row.title, row.body, row.fields)) (tagged.get(tag) ?? tagged.set(tag, []).get(tag)!).push(strip(row))
    }
    const metaRows = db.prepare('select tag, color, home_hidden from tag_meta').all() as { tag: string; color: string | null; home_hidden: number }[]
    const colours = new Map(metaRows.map((row) => [row.tag, row.color]))
    // Never the app's own help deck or a #bit, and never a tag the person took off Home.
    const offHome = new Set(['bit', LEARN_TAG, ...metaRows.filter((row) => row.home_hidden).map((row) => row.tag)])
    const tags = [...tagged].filter(([tag, rows]) => !offHome.has(tag) && rows.length >= 2).sort((a, b) => b[1].length - a[1].length).slice(0, 2)
      .map(([tag, rows]) => ({ tag, color: colours.get(tag) ?? null, cards: rows.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12) }))

    const monday = dayjs().startOf('week').toISOString()
    const week = all.filter((row) => row.made >= monday && row.kind !== 'question' && row.type !== 'goal' && !(row.body ?? '').includes(`#${LEARN_TAG}`)).sort((a, b) => b.made.localeCompare(a.made)).slice(0, 16).map(strip)

    // A few words after the first line, for the cards that have no picture: only for what is shown.
    const excerpts = new Map<string, string>()
    const excerpt = <T extends Shelved>(card: T): T & { excerpt: string } => {
      if (!excerpts.has(card.id)) {
        const raw = byId.get(card.id)?.body ?? ''
        // Tags out first (the learn deck's tag): the line-marker trim below would leave one as a bare word.
        const text = readWithoutTags(cardWords(raw))
        const lines = text.split('\n').map((line) => line.replace(/^[#>*\-\s]+/, '').trim()).filter(Boolean)
        // Never the title again: drop the lines the title already says (a
        // name can be made from the first line or two), then any of its words.
        const flat = (words: string): string => words.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
        const name = flat(card.title)
        while (lines.length && name.includes(flat(lines[0]))) lines.shift()
        // A line that ends without a stop (a list's items, a title per line) keeps a quiet mark after it, so a list never
        // runs together as one sentence ("Jane Austen Frankenstein, Mary Shelley", 3 Dec pass).
        let rest = lines.map((line, at) => (at < lines.length - 1 && !/[.!?:;,…)"”']$/.test(line) ? `${line} ·` : line)).join(' ')
        if (name && flat(rest).startsWith(name)) rest = rest.slice(card.title.length).trim()
        excerpts.set(card.id, cut(rest.replace(/^[:;,.\s]+/, ''), 220))
      }
      return { ...card, excerpt: card.private ? '' : excerpts.get(card.id)! }
    }
    const each = <T extends Shelved>(list: T[]): (T & { excerpt: string })[] => list.map(excerpt)
    return {
      opened: each(opened), edited: each(edited), due: each(due), unseen: each(unseen), questions, week: each(week),
      returning: returning().filter(offered),
      tags: tags.map((one) => ({ ...one, cards: each(one.cards) })),
      memory: memory ? excerpt({ ...strip(memory), memory: years === 1 ? 'A year ago today' : `${years} years ago today` }) : null,
      article: article ? excerpt(strip(article)) : null
    }
  }

  return { returning, home }
}
