import type { DatabaseSync } from 'node:sqlite'

/**
 * When the database keeps a version of a note: the rule its `…_versions` triggers are made with (notes.ts), on its
 * own so a test can make the same trigger (test/version-rule.test.ts). No Electron in it.
 *
 * A version is the words as they were before a sitting's edits: kept by the database, so every way a body changes
 * is covered, and at most one every ten minutes, so autosave does not keep a copy per keystroke. Except when a
 * lot goes at once (under 60% of what it was, or a paragraph or more cut, a paste over the lot, say): that is kept
 * whatever the clock says, or the words written since the last version would be gone for good.
 *
 * "A lot" is counted in letters, as it always was, for a note under LETTERS_UNDER bytes as kept, where counting
 * costs nothing. Past that it is counted in bytes, which the database knows without reading the words: counted in
 * letters, every save of a 4 MB note read it through four times (9 ms of each keystroke's save). A cut of 40% of
 * such a note is tens of thousands of letters, far past the paragraph, in bytes as in letters; the two can only
 * differ there for a save that takes out more than 240 letters while putting in wider ones (emoji for plain
 * letters), which bytes count as smaller than it is.
 */
export const LETTERS_UNDER = 200_000

/** The most versions a note holds. Its history thins out past it; it never loses its beginning. */
export const VERSIONS = 100
/**
 * Which version goes when one more is kept than a note holds: the one whose going leaves the smallest hole for its age,
 * so all of the last day's stay, then fewer the older they
 * are. Never the first draft, nor the one just kept. Only the oldest went before, so a page written on every day for
 * a month had lost its first draft, and nothing said so (22 Dec).
 */
const thinned = (key: string): string => `
        delete from versions where id = (
          select id from (
            select id, julianday(saved_at) as at, lag(julianday(saved_at)) over (order by saved_at, id) as before,
              lead(julianday(saved_at)) over (order by saved_at, id) as after, count(*) over () as held
            from versions where item_id = ${key})
          where held > ${VERSIONS} and before is not null and after is not null
          order by at > julianday('now') - 1, (after - before) / max(julianday('now') - at, 0.0001) limit 1);`

const stamp = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
const bytes = (words: string): string => `length(cast(${words} as blob))`
const lot = (size: (words: string) => string): string =>
  `coalesce(${size('new.body')}, 0) < ${size('old.body')} * 0.6 or ${size('old.body')} - coalesce(${size('new.body')}, 0) > 240`

/** The trigger's `when … begin … end;`, for the note or day page named by `key` (`old.id`, `'day:' || old.day`). */
export const versionRule = (key: string): string => `
      when old.body is not new.body and old.body is not null and old.body not in ('null', '""')
        and (coalesce((select max(saved_at) from versions where item_id = ${key}), '') < strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-10 minutes')
          or case when ${bytes('old.body')} < ${LETTERS_UNDER} then ${lot((words) => `length(${words})`)} else ${lot(bytes)} end)
      begin
        insert into versions (item_id, body, saved_at) values (${key}, old.body, ${stamp});
${thinned(key).slice(1)}
      end;`

/**
 * The version triggers on notes and day pages, as every start makes them (notes.ts), and again after the one-time
 * move of Writing's pages into notes (one-note.ts), which drops them so its rewrite keeps no versions and loses none.
 */
export function versionTriggers(db: DatabaseSync): void {
  const keep = versionRule
  // Made again each start, so a change to when they keep one reaches files made before it.
  for (const name of ['captures', 'nuggets']) {
    db.exec(`drop trigger if exists ${name}_versions`)
    db.exec(`create trigger ${name}_versions before update of body on ${name} ${keep('old.id')}`)
  }
  db.exec('drop trigger if exists day_pages_versions')
  db.exec(`create trigger day_pages_versions before update of body on day_pages ${keep("'day:' || old.day")}`)
  // A day's page emptied goes, but never without its words kept first.
  db.exec(`create trigger if not exists day_pages_versions_gone before delete on day_pages
    when old.body is not null and old.body not in ('null', '""')
    begin insert into versions (item_id, body, saved_at) values ('day:' || old.day, old.body, ${stamp}); end;`)
  // A note deleted for good takes its versions with it; and any left behind
  // by notes deleted before this was here go now.
  for (const name of ['captures', 'nuggets'])
    db.exec(`create trigger if not exists ${name}_versions_gone after delete on ${name} begin delete from versions where item_id = old.id; end;`)
}
