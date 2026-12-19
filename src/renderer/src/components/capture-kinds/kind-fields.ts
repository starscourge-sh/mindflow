/**
 * What each kind asks for besides its words, in one table: shown in the
 * properties column, saved with the note, and found by search. A kind that
 * asks for nothing has an empty list.
 *
 * A quote's author and source are not here: they are the who and where every
 * capture already has (attribution and medium), asked in the kind's own words
 * by ASKS. These are only what no other kind needs.
 */
export type Field = {
  key: string
  label: string
  /**
   * Text by default; long for a sentence or more, a choice, or 1 to 5 stars.
   * A link holds where another note is (`day:2026-10-05`, `nugget:…`, a
   * capture's id); a date is a day, kept as an ISO string, that brings the
   * note back when it comes; hidden is kept by the app, never typed.
   */
  type?: 'text' | 'long' | 'choice' | 'rating' | 'link' | 'date' | 'hidden'
  options?: string[]
  placeholder?: string
  /** For a date: ways to say it, offered before you type. */
  suggest?: string[]
  /** A faint example shown while it is empty: never saved. */
  ghost?: string
  /** What it does, in a line on hover, while it is empty. */
  does?: string
  /** Shown only once this other field holds this value, or once it has words of its own. */
  when?: [key: string, value: string]
  /**
   * Shown in the property strip while empty: the field that is the point of
   * its kind. Every other one waits under "Add property" until it has words
   * (property-strip.tsx), so a note never lists a row of "Empty".
   */
  always?: boolean
}

const KIND_FIELDS: Record<string, Field[]> = {
  note: [],
  todo: [],
  // A long quote is what an excerpt was: where in the book it is.
  // Nothing always shown: the words are the quote, the page and year are extras.
  quote: [
    { key: 'location', label: 'Page or place', placeholder: 'e.g. p. 42, chapter 3' },
    { key: 'year', label: 'Year', placeholder: 'e.g. 1818', does: 'When it was said or written. It shows after who said it' }
  ],
  // The meaning always shows, and lives only here: a kind's facts are its properties, its words the person's own (the
  // owner, 19 Dec). Until it is written, the word waits as asked.
  word: [
    { key: 'definition', always: true, label: 'Meaning or answer', type: 'long', placeholder: 'What it means, or the answer', ghost: 'Feeling sad that a happy time has passed', does: 'What the word means, or the answer to the question. Until it is written, it waits in Lookups as asked' },
    { key: 'example', label: 'Example', type: 'long', placeholder: 'A sentence it is used in', ghost: 'A wistful look back at the summer', does: 'A sentence that uses it, so you remember how it sounds' },
    { key: 'language', label: 'Language', placeholder: 'e.g. French', does: 'The language it is from, when it is not English' }
  ],
  // Its address always shows, and is kept only here: its card at the top of its page is drawn from it (link-head.tsx),
  // and its words are the person's own (the owner, 19 Dec). Title and site come with it when the page gives them.
  link: [
    { key: 'url', always: true, label: 'Address', placeholder: 'https://…', does: 'The page this link keeps. Its card at the top is drawn from it' },
    { key: 'title', label: 'Title', placeholder: "The page's own title" },
    { key: 'site', label: 'Site', placeholder: 'e.g. nytimes.com' }
  ]
}

/**
 * What a tag asks for, whatever the note's kind: #book makes any note a book,
 * the way a tag marked "makes a task" makes it a todo.
 */
const TAG_FIELDS: Record<string, Field[]> = {
  // Status always shows: where you are with it is what the books page counts.
  book: [
    { key: 'author', label: 'Author', placeholder: 'Who wrote it', does: 'Who wrote it, so the books page can list them by author' },
    { key: 'status', always: true, label: 'Status', type: 'choice', options: ['Want to read', 'Reading', 'Finished', 'Dropped'], does: "Where you are with it. The year's books page counts the ones you finish" },
    { key: 'finished', label: 'Finished', type: 'date', does: 'The day you finished it', when: ['status', 'Finished'] },
    { key: 'rating', label: 'Rating', type: 'rating', does: "Rate it once you've read it" },
    { key: 'takeaway', label: 'Takeaway', type: 'long', placeholder: 'What you will keep from it', ghost: 'First impressions can be badly wrong', does: 'The one thing you will keep from it, in a line', when: ['status', 'Finished'] }
  ]
}

/**
 * Super tags: a tag that brings properties with it. These ship with the app,
 * one for each kind that asks for something, and #book; any tag can be given
 * properties of its own (stored on the tag, main/notes.ts `tags:fields`). A
 * note's kind and a tag of the same name bring the same fields.
 */
export const SUPER_TAGS: Record<string, Field[]> = {
  quote: KIND_FIELDS.quote,
  word: KIND_FIELDS.word,
  link: KIND_FIELDS.link,
  book: TAG_FIELDS.book
}

/** What the old kinds' fields are called, for a decision, experiment or Check back that became a note with a reminder: kept, and named in words. */
export const OLD_LABELS: Record<string, string> = {
  state: 'Status', call: 'The call', options: 'Options weighed', working: 'Working out', reopen: 'Reopen only if',
  status: 'Status', context: 'Started by', question: 'Main question', outcome: 'Outcome', decidedAt: 'Decided on', heldAt: 'Last said it holds',
  back: 'Asks on', ask: 'Then ask', answer: 'What you found', answeredAt: 'Answered on'
}

/** The tags that do something, and what, in a line: said in the box, the Tags page and anywhere else they are explained. */
export const TAG_DOES: Record<string, string> = {
  bit: 'Kept private: blurred in lists, never shown as a hint',
  book: 'A book: adds reading status, a 1 to 5 rating and a takeaway'
}

