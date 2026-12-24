import type { HaligtreeEditorProps } from './haligtree-editor'
import { TAGS } from '../haligtree'
import { PropertyStrip, keepPropertyLine } from './property-strip'
import { MarginCard } from './source-page'
import { LinkHead } from '../bookmark/link-head'
import { CodeActions, selectionActions } from './selection-actions'
import type { Origin } from './keep-as'
import { findCaptures, findHeadings, follow } from '@/lib/capture-links'
import { NoteOffers } from './note-offers'
import { lockedNotice, setNoteLock } from '@/lib/notes'

type NoteTable = 'captures' | 'nuggets'

/**
 * One set of editor powers for a note wherever it is written in: its page in
 * Pages, the note window, unlocked reading, the side pane. The selection bar
 * with Capture, Gem and the rest, the Properties block under the title, Name::
 * value lines, tags that open their page, @ and [[ links to notes and headings.
 * Each surface passes what it is and where a link goes; none turns a power
 * off on its own, so they cannot drift apart.
 *
 * `reading`: the note locked for reading. Nothing to edit, but words can
 * still be picked and kept as a capture or a gem (a reader keeps lines).
 *
 * `locked`: the person locked it (“Lock this note”, kept with it, page-looks.tsx `useNoteLocked`). Read only as
 * `reading` is, but the page keeps its look: its properties stay in sight (the strip holds itself still), and typing
 * into it says it is locked, with the way to unlock it.
 */
export function notePowers({ table, id, kind, fields, text, body, origin, onOpen, reading = false, locked = false, titled = false, created, updated, cites, caption }: {
  table: NoteTable
  id: string
  kind: string
  fields?: string | null
  text?: string
  /** Its words as stored, so the strip under the title has the tags they hold from its first frame (property-strip.tsx). */
  body?: unknown
  /** Where words lifted out of it point back to. */
  origin: Origin
  /** Where a tag or a link leads: the tag's page, another note. */
  onOpen: (type: string, id: string, heading?: string) => void
  reading?: boolean
  locked?: boolean
  /** Its title kept apart from its words (an article's title box): the Properties block opens the words. */
  titled?: boolean
  /** When it was made and last changed, shown read-only in the Properties block. */
  created?: string | null
  updated?: string | null
  /** Who and where it is from: its source's card, beside the title (source-page.tsx, MarginCard). */
  cites?: { who?: string | null; where?: string | null }
  /** The first line's own caption, right under it and before its properties: a gem's quote signed, and the page it is on. */
  caption?: React.ReactNode
}): Partial<HaligtreeEditorProps> {
  const source = cites && (cites.who?.trim() || cites.where?.trim()) ? <MarginCard who={cites.who} where={cites.where} signed={kind === 'quote' && !!cites.who?.trim()} /> : null
  // A quote's caption and its source's card are one caption, under one hairline: never two lines of where it is from.
  const card = caption ? <div data-gem-caption className="mf-gem-caption">{caption}{source}</div> : source
  // A link note's card, from its properties, where its address is kept: over its words, which are the person's own.
  const head = table === 'captures' && kind === 'link' ? <LinkHead id={id} fields={fields} /> : null
  return {
    host: window.api,
    tokens: TAGS,
    onTokenClick: (token) => token.name === 'tag' && onOpen('tag', token.value),
    toolbar: { fixed: false, selectionExtra: selectionActions(origin, { reading: reading || locked }), selectionInCode: (editor) => <CodeActions editor={editor} /> },
    readOnly: reading || locked,
    onLockedKey: locked && !reading ? () => lockedNotice(() => void setNoteLock(table, id, false)) : undefined,
    documentId: `${table === 'captures' ? 'capture' : 'item'}-${id}`,
    writtenOn: created,
    // One quiet offer from your own notes under the words: never on a note locked for reading.
    offers: reading || locked ? undefined : (editor) => <NoteOffers table={table} id={id} editor={editor} onOpen={onOpen} />,
    // Locked, the page is words only; the block comes with the keys.
    // Its source's card goes with it, locked or not.
    belowTitle: reading ? (card || head ? <>{card}{head}</> : undefined) : <>{card}<PropertyStrip table={table} id={id} kind={kind} fields={fields} text={text} body={body} created={created} updated={updated} sourced={!!source} cited={!!cites?.where?.trim()} />{head}<div data-name-offer-slot className="empty:hidden" /></>,
    stripFirst: titled,
    // Its first line is its name, set as a title: empty (a link whose page is gone), it says the name the note goes by,
    // as an empty title does (captures-view.tsx `PageTitle`), never the hint for writing, two lines tall.
    placeholder: titled || reading ? undefined : text || 'New note',
    onPropertyLine: keepPropertyLine(table, id),
    findNotes: findCaptures,
    findHeadings,
    onOpenNote: (link, heading) => follow(link, (type, at) => onOpen(type, at), heading),
  }
}
