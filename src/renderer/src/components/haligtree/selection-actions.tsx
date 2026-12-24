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
import { host, keepPicked, once, remembers, setRemembers, type Origin } from './keep-as'
import { markKept } from '@/extensions/kept'
import { Bookmark, Camera, HardDrive as Save, Inbox, ListTodo } from '@/components/ui/icons'
import { Copy, FileOutput, Sparkles } from 'lucide-react'
import { pickedBlocks, sharePicture } from '@/lib/note-picture'
import { WritingHelp, helpWith } from './writing-help'
import { BarMore } from './bar-choice'
import { BarMenu } from './sub-menu'
import { useHas } from '@/lib/needs'
import { chime } from '@/lib/sound'
import { wordsBetween } from '@/lib/words-between'
import { Island, POP_ISLANDS, toast, whyFailed } from './ui'
import { Switch } from '@/components/ui/switch'
import { CAPTURE_TYPES } from '@/components/capture-kinds/capture-kind-picker'
import { REMEMBER_HINT } from '@/lib/one-or-many'


/**
 * Select-to-anything: highlight words in a note and keep them as a note, a
 * quote or a term, send them to the Inbox, or make them a task without leaving the note. A capture is for words too raw
 * to keep yet: they go to the inbox to be worked on. The new thing remembers
 * where it came from (`from`, the note it was lifted out of), and the note's
 * source is inherited, never invented at the point of selection.
 *
 * “Keep” keeps the words at once, as they are (keep-as.tsx); ⌘↵ with the
 * words selected sends them to the Inbox.
 */
export function selectionActions(origin: Origin, { reading = false }: { reading?: boolean } = {}) {
  return (editor: Editor): React.JSX.Element => {
    // Known to the keys: ⌃⌘C, ⌃⌘I and ⌘↵ on these words lift them out of this note.
    host(editor, origin)
    const words = (): string => {
      const { from, to } = editor.state.selection
      return wordsBetween(editor.state.doc, from, to).trim()
    }
    const button = BUTTON
    return (
      <>
        <ToolbarSeparator />
        <ToolbarGroup>
          {/* One “Keep” with the kinds named inside (owner 28 Nov: the bar's lookalike buttons; "how exactly a note
              becomes a quote or term"; 20 Dec: kinds only, Remember a switch, the Inbox set apart), kept at once (no
              card to reword them first: the owner, 17 Dec, "Cut it"). Each points back to this note. */}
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
              <button type="button" className={button} aria-label="Move out to a new note" data-turn-into-page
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

/**
 * “Keep”: what the picked words are kept as, and where, each row meaning one thing (the owner, 20 Dec, kept things: a
 * kind is one choice, Remember a mark, the Inbox a place). Note, Quote and Term each keep them as a note of that kind
 * in Passages, linked back here; the Remember switch under them marks what is kept, as P does, and stays as last set.
 * Set apart, the Inbox, to sort later, and with several lines picked, a capture each.
 */
function KeepAs({ editor, origin }: { editor: Editor; origin: Origin }): React.JSX.Element {
  const [remember, setRemember] = useState(remembers)
  const line = (label: string, does: string, Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>, run: () => void, data: string, tint?: string): React.JSX.Element => (
    <button key={label} type="button" role="menuitem" tabIndex={-1} data-keep-as={data} data-keep-word
      className="flex w-full cursor-pointer items-start gap-2 px-2 py-1.5 text-left text-control transition-colors hover:bg-accent [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"
      onClick={run}>
      <Icon style={{ color: tint ?? 'var(--muted-foreground)' }} />
      <span className="min-w-0"><span className="block text-foreground">{label}</span><span className="block text-meta text-muted-foreground">{does}</span></span>
    </button>
  )
  const kind = (id: 'note' | 'quote' | 'word'): (typeof CAPTURE_TYPES)[number] => CAPTURE_TYPES.find((one) => one.id === id)!
  const { from, to } = editor.state.selection
  return (
    <BarMenu label="Keep" text="Keep" icon={Save} lit={false} column
      tip="Keep these words as a note, a quote or a term, or send them to the Inbox">
      {(close) => <div className={`w-72 p-1 ${POP_ISLANDS}`}>
        <Island compact title="Keep as">
          {line('Note', 'In Passages, linked back here', kind('note').icon, () => (close(), keepPicked('note', editor, origin, remember)), 'note', kind('note').tint)}
          {line('Quote', 'With who said it, in Passages', kind('quote').icon, () => (close(), keepPicked('quote', editor, origin, remember)), 'quote', kind('quote').tint)}
          {line('Term', 'Its meaning looked up, in Passages', kind('word').icon, () => (close(), keepPicked('term', editor, origin, remember)), 'term', kind('word').tint)}
          {/* A mark on whichever kind is picked, never a kind of its own: a remembered quote is one pick, not two. */}
          <label data-keep-remember className="flex w-full cursor-pointer items-center gap-2 px-2 py-1.5 text-control">
            <span className="min-w-0 flex-1"><span className="block text-foreground">Remember</span><span className="block text-meta text-muted-foreground">{REMEMBER_HINT}</span></span>
            <Switch size="sm" checked={remember} onCheckedChange={(on) => (setRemembers(on), setRemember(on))} aria-label="Remember what is kept" />
          </label>
        </Island>
        {/* A place, not a kind: set apart, last. */}
        <Island compact>
          {line('To the Inbox', 'Sort later', Inbox, () => (close(), keepPicked('capture', editor, origin)), 'inbox')}
          {/* Several lines picked: each its own capture, its kind and tags read from its words (lib/line-captures.ts). */}
          {linesIn(editor, from, to).length > 1 && line('Each line a capture', 'To the Inbox, a capture a line, each with its own kind and tags', Inbox, () => (close(), void makeLineCaptures(editor, from, to, origin.captureId, origin.takeOut)), 'lines')}
        </Island>
      </div>}
    </BarMenu>
  )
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
    return { lines: linesIn(editor, from, to).length, from, to, words: wordsBetween(editor.state.doc, from, to, ' ').trim() }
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
  // Several lines: nothing here; “Keep” › “Each line a capture” makes one a line (cut list #86).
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
  const text = wordsBetween(state.doc, from, to).trim()
  if (!text) return null
  const inLine = $from.sameParent($to) && $from.parent.isTextblock
  const parts = (state.doc.slice(from, to).content.toJSON() as JSONContent[] | null) ?? []
  const content: JSONContent[] = inLine ? [{ type: 'paragraph', content: parts }] : parts.filter((one) => one.type !== 'text')
  const title = text.split('\n')[0].replace(/[[\]|]+/g, ' ').trim().slice(0, 80)
  let id: string
  try {
    id = await haligtree.newPage()
    await window.api.captures.save(id, { title, body: { type: 'doc', content: content.length ? content : [{ type: 'paragraph', content: [{ type: 'text', text }] }] } })
  } catch (error) {
    chime('nope')
    toast(`Could not make the note: ${whyFailed(error)}`, undefined, 'error')
    return null
  }
  // Written in while the note was made: the words picked may have moved, so they stay and the note is only made.
  const doc = editor.isDestroyed ? null : editor.state.doc
  if (!doc || to > doc.content.size || wordsBetween(doc, from, to).trim() !== text) {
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
