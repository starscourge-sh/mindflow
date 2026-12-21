/**
 * The one rule of a carry: what letting go of a thing on a place does, or null where it does nothing. Every place in the
 * window asks it (components/haligtree/split-drop.tsx): a place lights, the words under the thing in the hand are said,
 * and letting go acts, only where it answers, so nothing is ever offered and then refused (the owner, 20 Dec: "i want
 * the best practice and efficeitn approach, that also works at scale"). A thing is what the book says it is (a note in
 * the Inbox, a task in a project, a picture), never what the row it was taken from happens to be called, so the page it
 * comes from makes no difference. Pure, no imports: test/carry-rule.test.ts reads every thing against every place.
 */
export type CarryThing =
  /** A note, a gem being a note marked to be remembered. `folder`: the folder of Writing it is in. */
  | { kind: 'note'; inbox: boolean; folder: string | null; gem: boolean }
  /** Held in Questions, never in a folder. */
  | { kind: 'question' }
  | { kind: 'task'; project: string | null }
  | { kind: 'goal' | 'card' | 'deck' }
  /** A picture or another file, and the notes it is in already. */
  | { kind: 'file'; notes: string[] }
  | { kind: 'tag'; name: string }
  /** A person, a character, a work, a book, a page of the app: opened, never kept anywhere. */
  | { kind: 'page' }

export type CarryPlace =
  /** `writing`: its top, over its folders. `tasks`: Tasks' own row, which holds the tasks of no project. `tabs`: a row of tabs. */
  | { at: 'writing' | 'tasks' | 'favorites' | 'queue' | 'bin' | 'tabs' | 'tags' }
  /** A folder of Writing, a project, one of Gems' groups (null: Gems' own top), a note's row. */
  | { at: 'folder' | 'project' | 'note'; id: string; name: string }
  | { at: 'group'; id: string | null; name: string }

export type CarryAnswer = {
  does: 'keep' | 'gather' | 'project' | 'group' | 'put' | 'favorite' | 'queue' | 'bin' | 'open'
  /** Said under the thing in the hand; null where the place itself shows what it does (the Bin's ring, a gap in a row of tabs). */
  words: string | null
}

export function carryAnswer(thing: CarryThing, place: CarryPlace): CarryAnswer | null {
  const note = thing.kind === 'note' ? thing : null
  switch (place.at) {
    case 'writing':
      if (!note || (!note.inbox && !note.folder)) return null
      return { does: 'keep', words: note.inbox ? 'Move to Writing' : 'Move to the top of Writing' }
    case 'folder':
      if (thing.kind === 'tag') return { does: 'gather', words: `Gather #${thing.name} into “${place.name}”` }
      return note && note.folder !== place.id ? { does: 'keep', words: `Move into “${place.name}”` } : null
    case 'project':
      return thing.kind === 'task' && thing.project !== place.id ? { does: 'project', words: `Move to “${place.name}”` } : null
    case 'tasks':
      return thing.kind === 'task' && thing.project ? { does: 'project', words: 'Take out of its project' } : null
    case 'group':
      return note?.gem ? { does: 'group', words: `Move to “${place.name}”` } : null
    case 'note':
      return thing.kind === 'file' && !thing.notes.includes(place.id) ? { does: 'put', words: `Put in “${place.name}”` } : null
    case 'favorites':
      // Never a note still in the Inbox (the owner, 19 Dec: "cannot be an inbox and a favourite").
      return (note && !note.inbox) || thing.kind === 'question' ? { does: 'favorite', words: 'Add to Favorites' } : null
    case 'queue':
      return note || thing.kind === 'question' ? { does: 'queue', words: 'Add to queue' } : null
    case 'bin':
      return ['note', 'question', 'task', 'goal', 'card', 'deck'].includes(thing.kind) ? { does: 'bin', words: null } : null
    case 'tabs':
      return { does: 'open', words: null }
    // The sidebar's Tags are made by the words in notes: nothing is let go there.
    case 'tags':
      return null
  }
}
