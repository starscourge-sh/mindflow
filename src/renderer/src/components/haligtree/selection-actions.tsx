import { useEffect, useState } from 'react'
import type { Editor, JSONContent } from '@tiptap/core'

import { ToolbarGroup, ToolbarSeparator } from '@/components/tiptap-ui-primitive/toolbar'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/tiptap-ui-primitive/tooltip'
import { TipText } from '@/components/ui/kbd'
import { makeTask } from '@/lib/tasks'
import { lineTasksSaid, linesIn, makeLineTasks } from '@/lib/line-tasks'
import { makeLineCaptures } from '@/lib/line-captures'
import { lookUpIn } from '@/components/turn-into/clicked'
import { PHRASE, TERM } from '@/components/pdf/look-up'
import { haligtree } from '@/lib/haligtree'
import { host, keepPicked, once, type Origin } from './keep-as'
import { markKept } from '@/extensions/kept'
import { Bookmark, Camera, Gem, Inbox, ListTodo } from '@/components/ui/icons'
import { Copy, FileOutput, Quote, Sparkles } from 'lucide-react'
import { pickedBlocks, sharePicture } from '@/lib/note-picture'
import { WritingHelp, helpWith } from './writing-help'
import { BarMore } from './bar-choice'
import { BarMenu } from './sub-menu'
import { saidBy } from '../../../../main/import'
import { call } from '@/lib/haligtree'
import { writeMeaning } from '@/lib/notes'
import { useHas } from '@/lib/needs'
import { chime } from '@/lib/sound'
import { toast } from './ui'


/**
 * Select-to-anything: highlight words in a note and make them a capture, a
 * gem or a task without leaving the note. A capture is for words too raw
 * to keep yet: they go to the inbox to be worked on. The new thing remembers
 * where it came from (`from`, the note it was lifted out of), and the note's
 * source is inherited, never invented at the point of selection.
 *
 * Capture and Gem keep the words at once, as they are (keep-as.tsx); ⌘↵ with
 * the words selected keeps them as a capture.
 */
export function selectionActions(origin: Origin, { reading = false }: { reading?: boolean } = {}) {
  return (editor: Editor): React.JSX.Element => {
    // Known to the keys: ⌃⌘C, ⌃⌘I and ⌘↵ on these words lift them out of this note.
    host(editor, origin)
    const words = (): string => {
      const { from, to } = editor.state.selection
      return editor.state.doc.textBetween(from, to, '\n').trim()
    }
    const button = BUTTON
    return (
      <>
        <ToolbarSeparator />
        <ToolbarGroup>
          {/* One "Keep as…" with the kinds named inside (owner 28 Nov: the bar's lookalike buttons; "how exactly a
              note becomes a quote or term"): a capture or a gem, kept at once (no card to reword them first: the
              owner, 17 Dec, "Cut it"), or the words exact as a quote, or a word into Lookups. Each points back to this note. */}
          <KeepAs editor={editor} origin={origin} />
          {/* Locked for reading, words are kept, never changed: no tasks or pages made out of its lines. */}
          {!reading && <>
          {/* Several lines picked: a task each, each linked to its line, which becomes a checklist line ticked with it. */}
          <TaskButton editor={editor} origin={origin} button={button} words={words} />
          {/* Dump mode: several lines picked, a capture each, kind and tags read from each line. */}
          <LinesButton editor={editor} origin={origin} button={button} />
          {/* The words given a page of their own, a link left here. A line shown live in another note is its block
              menu's "Copy as synced" (one way in, as Notion has it), never a page made behind your back. */}
          <Tooltip delay={200}>
            <TooltipTrigger asChild>
              <button type="button" className={button} aria-label="Move to a new note" data-turn-into-page
                onClick={() => void moveOut(editor)}>
                <FileOutput /> <span className="tiptap-button-text">Move out</span>
              </button>
            </TooltipTrigger>
            <TooltipContent><TipText text={`Move to a new note in Writing\nThe words go there; a link stays here`} /></TooltipContent>
          </Tooltip>
          </>}
          <CopyAsPicture editor={editor} />
          {/* Apple Intelligence on this Mac, all in one place (⌃⌘W): only the keeping ones on a note locked for reading. */}
          <WritingHelp editor={editor} reading={reading} />
          {/* What is switched off (Settings, or a right-click on the bar), still a click away. */}
          <BarMore editor={editor} />
        </ToolbarGroup>
      </>
    )
  }
}

/** The kinds picked words can be kept as, each named, each with what it does. */
function KeepAs({ editor, origin }: { editor: Editor; origin: Origin }): React.JSX.Element {
  const picked = (): { text: string; from: number; to: number } => {
    const { from, to } = editor.state.selection
    return { text: editor.state.doc.textBetween(from, to, '\n').trim(), from, to }
  }
  const line = (label: string, does: string, Icon: React.ComponentType<{ className?: string }>, run: (event: React.MouseEvent) => void, data: string): React.JSX.Element => (
    <button key={label} type="button" role="menuitem" tabIndex={-1} data-keep-as={data} data-keep-word
      className="flex w-full cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-left text-control hover:bg-accent [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
      onClick={run}>
      <Icon />
      <span className="min-w-0"><span className="block text-foreground">{label}</span><span className="block text-meta text-muted-foreground">{does}</span></span>
    </button>
  )
  return (
    <BarMenu label="Keep as" text="Keep as…" icon={Gem} lit={false} column
      tip="Keep these words as a capture, a gem, a quote or a term">
      {(close) => <>
        {line('Capture', 'To the Inbox, to work on later', Inbox, () => (close(), keepPicked('capture', editor, origin)), 'capture')}
        {line('Gem', 'An idea to keep, back in the Feed and Home', Gem, () => (close(), keepPicked('nugget', editor, origin)), 'gem')}
        {line('Quote', 'The words exact, with who said them', Quote, () => (close(), void keepQuote(editor, origin, picked())), 'quote')}
        {line('Term', 'A word to learn, with its meaning', Bookmark, () => (close(), void keepTerm(editor, origin, picked())), 'term')}
        {/* Several lines picked: each its own capture, its kind and tags read from its words (lib/line-captures.ts). */}
        {linesIn(editor, editor.state.selection.from, editor.state.selection.to).length > 1 && line('Each line a capture', 'One capture a line, each with its own kind and tags', Inbox, () => (close(), void makeLineCaptures(editor, editor.state.selection.from, editor.state.selection.to, origin.captureId, origin.takeOut)), 'lines')}
      </>}
    </BarMenu>
  )
}

/**
 * The picked words kept exact as a Quote: who said it read from the line ("— Marcus Aurelius", "said Tom"), else the
 * note's own source, and linked back to the note. The words stay in the note, marked as kept, as a capture's are.
 */
async function keepQuote(editor: Editor, origin: Origin, { text, from, to }: { text: string; from: number; to: number }): Promise<void> {
  if (!text || !once('capture', `quote:${text}`)) return
  const said = saidBy(text)
  const words = said.said ? text.slice(0, said.from).trim() : text
  const who = said.said ? said.who : origin.attribution ?? ''
  const kept = words.replace(/^[“"']|[”"']$/g, '').trim()
  // Named by its own words, as a quote from quick capture is; who said it kept as given (main's create no longer lets
  // the note's own source overwrite it).
  const id = await window.api.captures.create({ kind: 'quote', title: kept, body: kept, ...(who ? { attribution: who } : {}), ...(said.where ? { medium: said.where } : {}), ...(origin.from ? { origin: origin.from } : {}) })
  chime('promote')
  const unmark = markKept({ editor, from, to }, 'capture', id)
  toast(who ? `Kept as a quote by ${who}` : 'Kept as a quote; add who said it on its page', () => (unmark?.(), void haligtree.unlift('capture', id)),
    'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) })
}

/** The picked word kept as a Term: its meaning from the dictionary when it has one, else asked on its page. */
async function keepTerm(editor: Editor, origin: Origin, { text, from, to }: { text: string; from: number; to: number }): Promise<void> {
  const word = text.replace(/\s+/g, ' ').trim()
  if (!word || word.length > 80 || !once('capture', `term:${word}`)) return
  const id = await window.api.captures.create({ kind: 'word', title: word, body: word, ...(origin.from ? { origin: origin.from } : {}) })
  chime('promote')
  const unmark = markKept({ editor, from, to }, 'capture', id)
  const answer = await call<{ found?: { definition: string; example?: string } } | null>('define', word).catch(() => null)
  const meaning = answer && 'found' in answer ? answer.found : null
  // Under the word, in its words, as every term's meaning is.
  if (meaning) await writeMeaning(id, meaning.definition, null)
  toast(meaning ? `Kept “${word}” in Lookups, with its meaning` : `Kept “${word}” in Lookups; write its meaning on its page`, () => (unmark?.(), void haligtree.unlift('capture', id)),
    'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', id) })
}

const BUTTON = 'flex h-8 items-center gap-1.5 rounded-md px-2 text-control text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-4'

/**
 * Whether the picked words sit where shape matters, as a picture keeps it and pasted words lose it: a code block, a
 * table, or lines of numbers set out in columns (spaced or tabbed). Anywhere else a picture of one word's paragraph
 * only puzzled ("Scaling" copied its whole paragraph), so it is not offered.
 */
function shapeMatters(editor: Editor): boolean {
  const { from, to } = editor.state.selection
  let found = false
  editor.state.doc.nodesBetween(from, to, (node) => {
    if (found) return false
    if (node.type.name === 'codeBlock' || node.type.name === 'table') return void (found = true)
    if (!node.isTextblock) return true
    // Lined up: a line with a number on it, its columns set apart by a tab or a run of spaces.
    found = node.textContent.split('\n').some((line) => /\d/.test(line) && /\S(\t| {2,})\S/.test(line))
    return false
  })
  return found
}

/**
 * "Copy as picture": the whole block the words are in (code, a table, lined-up numbers), drawn on the note's own
 * paper, off screen (lib/note-picture.ts). Offered only where shape matters (shapeMatters), named in words.
 */
function CopyAsPicture({ editor, always = false }: { editor: Editor; always?: boolean }): React.JSX.Element | null {
  const [fits, setFits] = useState(() => always || shapeMatters(editor))
  useEffect(() => {
    if (always) return
    const read = (): void => setFits(shapeMatters(editor))
    editor.on('selectionUpdate', read)
    return () => void editor.off('selectionUpdate', read)
  }, [editor, always])
  if (!fits) return null
  return (
    <Tooltip delay={200}>
      <TooltipTrigger asChild>
        <button type="button" className={BUTTON} aria-label="Copy as picture" data-copy-image data-keep-word
          onClick={() => void sharePicture(editor.view.dom, pickedBlocks(editor))}>
          <Camera /> <span className="tiptap-button-text">Copy as picture</span>
        </button>
      </TooltipTrigger>
      <TooltipContent><TipText text={`Copy as picture\nThe whole block, not only the words picked, drawn on the note's own paper: its shape kept, to paste in a chat`} /></TooltipContent>
    </Tooltip>
  )
}

/**
 * The bar over words picked in a code block: the code's own few actions, each with its word. Copy (the words as
 * text), Copy as picture (the whole block), and Make a question from it (Writing help's question, on a Mac with Apple
 * Intelligence).
 */
export function CodeActions({ editor }: { editor: Editor }): React.JSX.Element {
  const ask = useHas('ai')
  return (
    <ToolbarGroup>
      <Tooltip delay={200}>
        <TooltipTrigger asChild>
          <button type="button" className={BUTTON} aria-label="Copy" data-code-copy data-keep-word
            onClick={() => {
              editor.view.focus()
              if (document.execCommand('copy')) (chime('copy'), toast('Copied the code'))
            }}>
            <Copy /> <span className="tiptap-button-text">Copy</span>
          </button>
        </TooltipTrigger>
        <TooltipContent><TipText text={`Copy  ⌘C\nThe words picked, as text`} /></TooltipContent>
      </Tooltip>
      <CopyAsPicture editor={editor} always />
      {ask && (
        <Tooltip delay={200}>
          <TooltipTrigger asChild>
            <button type="button" className={BUTTON} aria-label="Make a question from it" data-code-ask data-keep-word
              onClick={() => helpWith('ask', editor)}>
              <Sparkles /> <span className="tiptap-button-text">Make a question from it</span>
            </button>
          </TooltipTrigger>
          <TooltipContent><TipText text={`Make a question from it\nThe question this code raises, held in Questions with the code as its first clue: Hal AI, on this Mac`} /></TooltipContent>
        </Tooltip>
      )}
    </ToolbarGroup>
  )
}

/** A term of one to three words, a phrase or a question picked: "Look up", kept in Lookups. */
function LinesButton({ editor, origin, button }: { editor: Editor; origin: Origin; button: string }): React.JSX.Element | null {
  // Kept with the selection's own words, not read as the bar draws: the editor no longer draws its
  // bars again on every keystroke, so two one-line picks in a row must still tell "Look up" apart.
  const count = (): { lines: number; from: number; to: number; words: string } => {
    const { from, to } = editor.state.selection
    return { lines: linesIn(editor, from, to).length, from, to, words: editor.state.doc.textBetween(from, to, ' ').trim() }
  }
  const [picked, setPicked] = useState(count)
  useEffect(() => {
    const read = (): void => setPicked(count())
    editor.on('selectionUpdate', read)
    return () => void editor.off('selectionUpdate', read)
  })
  const { lines, from, to, words } = picked
  // A phrase of two to four words is offered only when WordNet holds it ("dry run", "rule of thumb"), read as it is
  // picked; one it does not hold keeps the bar as it was, never a card with nothing in it (owner 28 Nov, "i cant 'define'?").
  const [phrase, setPhrase] = useState<string | null>(null)
  useEffect(() => {
    if (lines > 1 || !PHRASE.test(words)) return
    let live = true
    void haligtree.defineWord(words).then((entry) => live && setPhrase(entry?.senses.length ? words : null), () => undefined)
    return () => void (live = false)
  }, [words, lines])
  // Several lines: nothing here; "Keep as…" › "Each line a capture" makes one a line (cut list #86).
  if (lines > 1) return null
  // A term of one to three words (the owner, 19 Dec, of "Ebbinghaus bug": "why is there no way to retroactively retrieve
  // the definition?"), a phrase WordNet holds, or a question: what is looked up. Other words keep the bar as it was.
  if (!words || words.length > 200 || !(TERM.test(words) || /\?$/.test(words) || phrase === words)) return null
  return (
    <Tooltip delay={200}>
      <TooltipTrigger asChild>
        <button type="button" className={button} aria-label="Look up" data-look-up
          onClick={() => lookUpIn(editor, from, to, words, origin.captureId)}>
          <Bookmark /> <span className="tiptap-button-text">Look up</span>
        </button>
      </TooltipTrigger>
      <TooltipContent><TipText text={`Look it up\nIts meaning and Wikipedia, here; Keep puts it in Lookups, a question kept as asked`} /></TooltipContent>
    </Tooltip>
  )
}

/**
 * Task, or with several lines picked "3 tasks": read again as the selection
 * changes, since the bar stays up while you widen it.
 */
function TaskButton({ editor, origin, button, words }: { editor: Editor; origin: Origin; button: string; words: () => string }): React.JSX.Element {
  // Read as Today's page reads lines: indented ones are steps of the line above.
  const count = (): { tasks: number; said: string } => lineTasksSaid(editor, editor.state.selection.from, editor.state.selection.to)
  const [plan, setPlan] = useState(count)
  const lines = plan.tasks
  useEffect(() => {
    const read = (): void => setPlan(count())
    editor.on('selectionUpdate', read)
    return () => void editor.off('selectionUpdate', read)
  })
  if (lines > 1 || plan.said !== 'a task')
    return (
      <Tooltip delay={200}>
        <TooltipTrigger asChild>
          <button type="button" className={button} aria-label={`Make ${plan.said}`} data-make-tasks
            onClick={() => void makeLineTasks(editor, editor.state.selection.from, editor.state.selection.to, origin.captureId, origin.takeOut)}>
            <ListTodo /> <span className="tiptap-button-text first-letter:uppercase">{plan.said}</span>
          </button>
        </TooltipTrigger>
        <TooltipContent><TipText text={`Make ${plan.said}\nEach line a task; an indented line is a subtask of the line above`} /></TooltipContent>
      </Tooltip>
    )
  return (
    <button
      type="button"
      className={button}
      aria-label="Task"
      onClick={() => {
        const text = words()
        if (!text || !once('task', text)) return
        // The words stay, marked as a task too: their mark opens it, and Undo takes both back.
        const { from, to } = editor.state.selection
        let unmark: (() => void) | null = null
        void makeTask({ text, origin: origin.captureId }, 'Added to your tasks; the line is marked in your note', { onUndo: () => unmark?.() })
          .then((made) => void (made && (unmark = markKept({ editor, from, to }, 'task', made.id))))
      }}
    >
      <ListTodo /> <span className="tiptap-button-text">Task</span>
    </button>
  )
}

/**
 * "Move out": the words picked become a note of their own in Writing (kept, not waiting in the Inbox), named by their
 * first line, and a link to it is left where they were. Words inside one line make a note of that line's words;
 * several lines make a note of those lines. ⌘Z here puts the words back; the new note stays, as one made by hand would.
 */
async function moveOut(editor: Editor): Promise<string | null> {
  const { state } = editor
  const { from, to, empty, $from, $to } = state.selection
  if (empty) return null
  const text = state.doc.textBetween(from, to, '\n').trim()
  if (!text) return null
  const inLine = $from.sameParent($to) && $from.parent.isTextblock
  const parts = (state.doc.slice(from, to).content.toJSON() as JSONContent[] | null) ?? []
  const content: JSONContent[] = inLine ? [{ type: 'paragraph', content: parts }] : parts.filter((one) => one.type !== 'text')
  const title = text.split('\n')[0].replace(/[[\]|]+/g, ' ').trim().slice(0, 80)
  let id: string
  try {
    id = await haligtree.newPage()
    await window.api.captures.save(id, { title, body: { type: 'doc', content: content.length ? content : [{ type: 'paragraph', content: [{ type: 'text', text }] }] } })
  } catch {
    chime('nope')
    toast('Could not make the note', undefined, 'error')
    return null
  }
  // Written in while the note was made: the words picked may have moved, so they stay and the note is only made.
  const doc = editor.isDestroyed ? null : editor.state.doc
  if (!doc || to > doc.content.size || doc.textBetween(from, to, '\n').trim() !== text) {
    chime('settled')
    toast('Made into a note; the words stay here, since this one changed meanwhile', undefined, 'success', undefined, { type: 'capture', id, title })
    return id
  }
  const link = { type: 'noteLink', attrs: { id, label: title } }
  editor.chain().focus().insertContentAt({ from, to }, inLine ? link : { type: 'paragraph', content: [link] }).run()
  chime('settled')
  toast('Moved to a new note in Writing: the link takes you there', undefined, 'success', undefined, { type: 'capture', id, title })
  return id
}
