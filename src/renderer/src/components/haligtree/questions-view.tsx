import { PlainField } from './presets'
import { notePowers } from './note-powers'
import { QuestionClues } from './offers-about'
import { PropertyStrip } from './property-strip'
import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { useReading } from '@/lib/reads-in'
import { binItem } from '@/lib/to-bin'
import type { JSONContent } from '@tiptap/core'
import { Archive, Calendar, Check, Plus, Wind } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { EASE, shift } from '@/lib/motion'

import { HaligtreeEditor } from '../haligtree'
import { PastNote } from './past-note'
import { chime } from '@/lib/sound'
import { backOf } from '../../../../main/come-back'
import { NO_TASKS, useLive, haligtree, when, shownName, splitTags, withTagsOf, type Gloss, type KeptFull, type KeptNote, type Settings } from '@/lib/haligtree'
import { flying, follow, noteLinkText } from '@/lib/capture-links'
import { archive, saveAttachments, stageOf, useOpenNote } from '@/lib/notes'
import { bringBackLine } from '@/lib/archive'
import { ISLANDS, duplicateLine, pickLines, taskLines, whereLines, type Copies, type Selecting } from '@/lib/one-or-many'
import { makeTasks } from '@/lib/tasks'
import { writeFromQuestion } from '@/lib/folders'
import { openItems } from '@/lib/open-ways'
import { queueMenu } from '@/lib/reading-queue'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { defaultFilter } from 'cmdk'
import { type Entry } from './note-list'
import { useNoteLocked } from './page-looks'
import { Lineage } from './lineage'
import { pinQuestion } from './pinned-questions'
import { NoteFoot } from './note-foot'
import { Aliases, LocalGraph, NoteHeader, WritingSpent } from './note-extras'
import { NoteSize } from '@/components/count/note-size'
import { RowMenu, copy, copyLinkItem, type MenuItem, type RowItem } from './row-menu'
import { useFullMenu } from './side-menu'
import { copyLines } from './inside-folders'
import { moveToBookItem } from '@/lib/books'
import { PICKED } from './row-shape'
import { runAt } from '@/lib/picked-run'
import { usePickLines } from '@/lib/pick-lines'
import { ActionRow, Island, Prop, Props, Rolling, Tip, Typed, ask, refuse, toast, useBarName, quietly, WRITE_BOX, WRITE_LABEL, writeHere } from './ui'
import { Term } from './term'
import { openGloss } from './gloss-line'
import { ThoughtDock } from './thought-bar'
import { age, ago, dayjs, dayMonth, daysAgo, heldFor, num, plural } from '../../../../main/dates'
import { MenuButton } from './collection-header'
import { call } from '@/lib/haligtree'
import { editorOf, readAgain, useSameWords } from '@/lib/same-words'
import { firstSentences, pageFor, pauseLine, useWiki } from '@/lib/wiki'
import type { Answer } from '../../../../main/define'
import BulbSvg from '@/components/ui/bulb-svg'
import { clipMiddle, quoted } from '../../../../main/clip'
import { cluesIn } from '../../../../main/links-in'
import { plain } from '../../../../main/card-words'
import { ArchiveRestore, Download, Eye, EyeOff, Orbit, Bookmark as Pin, Bookmark as PinOff, ArchiveRestore as RotateCcw } from '@/components/ui/icons'

/**
 * Questions: what you keep circling and cannot name yet. The tier between a
 * capture and a gem that the promotion gate ("would it make sense cold?")
 * has no room for, because half-formed thinking never passes it. A question
 * is held, not tracked: it never rots, is never reviewed and never asks for an
 * exit. It collects clues, dated, until one day you have got it and write the
 * article, or let it go. Some stay open for years, and that is the point.
 */

/** How long it has been held, in plain words and a calm colour: "held 2 years". */
export { heldFor }
const cluesSaid = (n: number): string => (n ? `${plural(n, 'clue')}` : 'no clues yet')

/**
 * Over the questions, only when it is true and one of yours is open: that they no longer come back, with the way to turn them on.
 * The tabs name each list themselves; a line restating what each holds read as text slapped on (21 Nov).
 */
export function QuestionsSaid({ open }: { /** Whether a question of yours is open. */ open: boolean }): React.JSX.Element | null {
  const settings = useLive(haligtree.settings, null as Settings | null)
  // The page waits for it, so the line below never drops in after the page shows.
  useReading(!settings)
  // Questions coming back is a whole-book setting: when it is off, said here once with the way to turn it on, not on every row.
  const why = !settings ? null : settings.hintRate === 0 ? 'hints' : !backOf(settings.comeBack, 'questions').on ? 'questions' : null
  const turnOn = (): void => {
    const was = { hintRate: settings!.hintRate, comeBack: settings!.comeBack }
    chime('on')
    void haligtree.setSettings({ ...(why === 'hints' ? { hintRate: 0.1 } : {}), comeBack: { ...settings!.comeBack, questions: { ...settings!.comeBack?.questions, on: true } } })
      .then(() => toast('Open questions can come back to you now', () => void haligtree.setSettings(was)))
  }
  if (!why || !open) return null
  return (
    <p data-questions-back-off={why} className="mb-1 flex flex-wrap items-center gap-x-2 text-body text-foreground/90">
      <span><strong className="font-semibold">Open questions don’t come back to you now:</strong> {why === 'hints' ? 'hints are off in Settings.' : 'questions are off in “What comes back” in Settings.'}</span>
      <Button variant="outline" size="sm" data-questions-back-on onClick={turnOn}>{why === 'hints' ? 'Turn hints on' : 'Turn it on'}</Button>
    </p>
  )
}


/** What a question asks about, for the dictionary and Wikipedia: "What is hubris?" asks about "hubris". */
export const askedAbout = (title: string): string =>
  shownName(title).replace(/[?.!\s]+$/, '').replace(/^(what|who|where|when)\s+(is|are|was|were)\s+(an?\s+|the\s+)?/i, '').replace(/^what\s+does\s+(.+?)\s+mean$/i, '$1').replace(/^(define|meaning of)\s+/i, '').trim()

const NOT_IT = 'questionNotIt'
const notIt = (): string[] => { try { return JSON.parse(localStorage.getItem(NOT_IT) ?? '[]') } catch { return [] } }

/**
 * On a question still without clues: what the dictionary and Wikipedia say,
 * offered as a first clue with "Use this" or "Not it", never filled in on its
 * own. Offline, one quiet line, and it asks again once the machine is back.
 */
function Suggested({ item, asked, clues }: { item: KeptFull; asked: string; clues: number }): React.JSX.Element | null {
  const about = askedAbout(asked)
  const [gone, setGone] = useState(() => notIt().includes(item.id))
  const wanted = !gone && !item.closedAt && !clues && about.length > 1 && about.length <= 80
  const wiki = useWiki(wanted ? about : null)
  const one = /^\p{L}[\p{L}'-]{1,40}$/u.test(about)
  const [meaning, setMeaning] = useState<{ word: string; said: Answer | 'asking' } | null>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!wanted || !one) return
    let live = true
    void call<Answer>('define', about).then((said) => live && setMeaning({ word: about, said }), () => live && setMeaning({ word: about, said: { failed: true } }))
    return () => void (live = false)
  }, [wanted, one, about, tries])
  const definedOffline = !!meaning && meaning.said !== 'asking' && !!meaning.said && 'offline' in meaning.said
  const definedFailed = !!meaning && meaning.said !== 'asking' && !!meaning.said && 'failed' in meaning.said
  useEffect(() => {
    if (!definedOffline) return
    const back = (): void => setTries((n) => n + 1)
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
  }, [definedOffline])
  if (!wanted) return null
  const found = one && meaning?.word === about && meaning.said && meaning.said !== 'asking' && 'found' in meaning.said ? meaning.said.found : null
  const page = wiki.page && (one || pageFor(wiki.page, about)) ? wiki.page : null
  if (!found && !page) {
    if (wiki.state === 'offline' || definedOffline) return <div data-suggest="offline" className="mt-4 text-body text-muted-foreground">Offline: suggestions will come when you’re back.</div>
    if (wiki.resting) return <div data-suggest="resting" className="mt-4 text-body text-muted-foreground">No suggestions just now: {pauseLine(wiki.resting)}.</div>
    if (wiki.state === 'failed' || definedFailed) return <div data-suggest="failed" className="mt-4 text-body text-muted-foreground">No suggestions just now: Wikipedia or the dictionary did not answer.</div>
    return null
  }
  const text = [found && `${about}: ${found.definition}`, page && firstSentences(page.extract)].filter(Boolean).join('\n\n')
  const use = (): void => {
    const clue = page ? `${text}\n\nFrom Wikipedia, CC BY-SA: ${page.url}` : text
    void haligtree.addClue(item.id, clue).then((id) => (chime('clue'), toast('Kept as its first clue, under the question', id ? () => void haligtree.dropClue(id) : undefined)))
  }
  const no = (): void => {
    try { localStorage.setItem(NOT_IT, JSON.stringify([...notIt(), item.id].slice(-500))) } catch { /* Offered again next time, which does no harm. */ }
    chime('fold')
    setGone(true)
  }
  return (
    <section data-suggest="found" aria-label="Found for this question" className="mt-4 rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-3.5 py-3">
      <div className="text-control text-muted-foreground">Found {found && page ? 'in the dictionary and on Wikipedia' : found ? 'in the dictionary' : 'on Wikipedia'}. A first clue?</div>
      <div data-suggest-text className="mt-1.5 whitespace-pre-line text-body text-foreground text-pretty">{text}</div>
      {page && <a href={page.url} target="_blank" rel="noopener noreferrer" title="Text from Wikipedia, CC BY-SA" className="-mx-1 mt-0.5 inline-block rounded-sm px-1 py-1 text-meta text-muted-foreground hover:text-foreground hover:underline hover:underline-offset-2">From Wikipedia</a>}
      <div className="mt-2 flex items-center gap-1.5">
        <Button data-suggest-use variant="outline" size="sm" onClick={use}>Use this</Button>
        <Button data-suggest-no variant="ghost" size="sm" onClick={no}>Not it</Button>
      </div>
    </section>
  )
}

/** A new question, asked for in your own words, then opened to write in. Undoable. */
export async function startQuestion(open: (type: string, id: string) => void): Promise<void> {
  const title = await ask('What do you keep circling? Say it as a question, in your own words.', 'e.g. Why does Sunday evening feel heavy?', { action: 'Keep the question' })
  if (!title) return
  const id = await haligtree.newQuestion(title)
  chime('hold')
  toast('Kept as a question: add clues as they come', () => void haligtree.dropQuestion(id), 'success', undefined, { type: 'capture', id, title })
  // Opened on the Questions page ('question' names the page there, as 'study' names Review's), where its clues are drawn.
  open('question', id)
}

/**
 * "+Sunday evening: felt it again after the call" in the box: a first line
 * starting with + names a question you are holding, and what follows (after a
 * colon, or on the lines below) is a clue for it rather than a capture. The
 * name matches the question it is part of, or the one sharing most words.
 * Written "+name", no space: "+ " makes a bulleted list as you type.
 */
export function clueTarget<T extends { title: string }>(line: string | null | undefined, held: T[]): { name: string; rest: string; question: T | null } | null {
  const said = /^\+(?!\s)(.+)$/.exec(line?.trim() ?? '')
  if (!said) return null
  const at = said[1].indexOf(':')
  const name = (at >= 0 ? said[1].slice(0, at) : said[1]).trim()
  const rest = at >= 0 ? said[1].slice(at + 1).trim() : ''
  const lower = name.toLowerCase()
  const words = lower.split(/\W+/).filter((word) => word.length > 2)
  // Whole words, or the start of one ("relat" for "related"): "here" is not in "elsewhere".
  const score = (one: T): number => {
    const said = one.title.toLowerCase().split(/\W+/)
    return words.filter((word) => said.some((part) => part.startsWith(word))).length
  }
  const best = [...held].sort((a, b) => score(b) - score(a))[0]
  const question = (lower && held.find((one) => one.title.toLowerCase().includes(lower))) || (best && score(best) >= Math.max(1, Math.ceil(words.length / 2)) ? best : null)
  return { name, rest, question }
}

type Picked = { id: string; title: string } | { title: string; id?: undefined }
/** Ask which question, from the open ones; words that match none can start one. */
const pickQuestion = (): Promise<Picked | null> =>
  new Promise((answer) => void window.dispatchEvent(new CustomEvent('haligtree:pick-question', { detail: { answer } })))

/**
 * Notes made clues to a question: the question's words link to each, never a copy (kept things, 19 Dec). One still in
 * the Inbox is kept in Writing; one kept in Writing stays where it is (the owner, 19 Dec: a note "that should have been a
 * clue", connected afterwards "in inbox ...? or maybe even in writing?"). The one action behind “A clue to a question…”
 * on every menu and ⌘K. Undone, the links go and each note is back where it was. `kept`: the notes are kept in Writing
 * already, so nothing flies away.
 */
export async function addToQuestion(captureIds: string | string[], onUndo?: () => void, { kept = false }: { kept?: boolean } = {}): Promise<void> {
  const ids = [captureIds].flat()
  if (!ids.length) return
  const picked = await pickQuestion()
  if (!picked) return
  const go = <T,>(id: string, work: () => Promise<T>): Promise<T> => (kept || ids.length > 1 ? work() : flying(id, 'question', work))
  if (!picked.id) {
    // A new question, asking in the words typed, its first clues these notes.
    const id = await haligtree.newQuestion(picked.title)
    const made = id ? (await Promise.all(ids.map((one) => go(one, () => haligtree.addClue(id, '', one))))).filter((one): one is string => !!one) : []
    if (!id || !made.length) {
      if (id) void haligtree.dropQuestion(id)
      return refuse(ids.length === 1 ? 'That note is no longer kept, so it cannot be a clue' : 'Those notes are no longer kept, so they cannot be clues')
    }
    chime('hold')
    return toast(made.length === 1 ? 'A new question, with this note its first clue' : `A new question, with these ${num(made.length)} notes its first clues`,
      () => void (async () => { for (const clue of made.reverse()) await haligtree.dropClue(clue); await haligtree.dropQuestion(id) })().then(() => onUndo?.()), 'success', { label: 'Open', key: 'O', run: () => window.api.openInHome('question', id) })
  }
  const clues = (await Promise.all(ids.map((one) => go(one, () => haligtree.addClue(picked.id, '', one))))).filter((one): one is string => !!one)
  if (!clues.length) return refuse(ids.length === 1 ? 'That note or question is no longer kept' : 'Those notes or that question are no longer kept')
  chime('clue')
  toast(clues.length === 1 ? `A clue in ${quoted(picked.title, 40)}` : `${num(clues.length)} clues in ${quoted(picked.title, 40)}`, () => void Promise.all(clues.map((clue) => haligtree.dropClue(clue))).then(() => onUndo?.()))
}

/** The question picker over the page: type to narrow, Enter to choose. */
export function QuestionAsker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ answer: (picked: Picked | null) => void } | null>(null)
  const [typed, setTyped] = useState('')
  const open = useLive(() => (asked ? haligtree.questions() : Promise.resolve([] as KeptNote[])), [] as KeptNote[], [!!asked], NO_TASKS)
  useEffect(() => {
    const onAsk = (event: Event): void => {
      chime('open')
      setTyped('')
      setAsked((event as CustomEvent).detail)
    }
    window.addEventListener('haligtree:pick-question', onAsk)
    return () => window.removeEventListener('haligtree:pick-question', onAsk)
  }, [])
  if (!asked) return null
  const done = (picked: Picked | null): void => {
    asked.answer(picked)
    setAsked(null)
  }
  const held = open.filter((one) => !one.closedAt && !one.archivedAt)
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 pt-[22vh]" onMouseDown={() => done(null)}>
      <div role="dialog" aria-modal="true" aria-label="Add to a question" className="w-[min(28rem,90vw)] overflow-hidden rounded-xl bg-popover shadow-(--mf-panel-shadow)" onMouseDown={(event) => event.stopPropagation()}>
        {/* A question you already hold comes before holding the words as a new one, so Enter after its words files the
            clue there: "Hold as a new question" matched the typed words best and stood first, and Enter made a second
            question of three words (19 Dec, the walk's "rain smell"). The new one is always the last line. */}
        <Command filter={(value, search, keywords) => (value.startsWith('new ') ? 0.0001 : defaultFilter(value, search, keywords))} onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') done(null)
        }}>
          <CommandInput autoFocus value={typed} onValueChange={setTyped} placeholder="Add it to which question…" />
          <CommandList className="max-h-[min(22rem,50vh)]">
            <CommandEmpty>No question holds that yet.</CommandEmpty>
            {held.map((one) => (
              <CommandItem key={one.id} value={`${one.title} ${one.id}`} onSelect={() => done({ id: one.id, title: one.title })}>
                <Orbit className="text-muted-foreground" />
                <span className="private-text min-w-0 flex-1 truncate">{clipMiddle(one.title, 44)}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{cluesSaid(one.clues)}</span>
              </CommandItem>
            ))}
            {/* Words that are not one of them yet can be the start of one. */}
            {typed.trim() && (
              <CommandItem value={`new ${typed}`} forceMount onSelect={() => done({ title: typed.trim() })}>
                <Plus className="text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">Hold as a new question: {quoted(typed.trim(), 80)}</span>
              </CommandItem>
            )}
          </CommandList>
        </Command>
      </div>
    </div>
  )
}

/**
 * A question's tile, warmer the more clues it has: grey with none, a little
 * blue with one or two, full blue from three, so the ones coming clear stand out.
 */
const clueTint = (n: number): string | undefined =>
  !n ? undefined : n < 3 ? 'color-mix(in srgb, var(--tt-color-text-blue) 55%, var(--muted-foreground))' : 'var(--tt-color-text-blue)'

/**
 * When an open question may come back to you, true to question:back: never while private or switched off in Settings,
 * and not within a fortnight of the last time it did.
 */
export const comesBack = (item: KeptNote, on = true): string | null => {
  if (item.private) return 'private, so it never comes back'
  // Off for the whole book: said once, under the tabs (QuestionsSaid), never on every row.
  if (!on) return null
  const next = item.backAt ? dayjs(item.backAt).add(14, 'day') : null
  // Any day is the usual way, and not said: "can come back any day" stood on every row of the list (22 Dec).
  return next && next.valueOf() > Date.now() ? `can come back from ${dayMonth(next.toISOString())}` : null
}

/**
 * A question as any list draws it: the question in its own words, its answer (or that it has none yet) on a line of
 * its own under it, then how long it has been held, its clues and when it may come back.
 */
export const questionEntry = (item: KeptNote, inView = false, menu?: Entry['menu'], backOn = true, oneLine = false): Entry => ({
  id: item.id,
  type: 'capture',
  // The question in its own words, its tags left out (a card said "#work" in its question).
  title: splitTags(item.title).text || item.title,
  tags: [],
  icon: Orbit,
  tint: clueTint(item.clues),
  // Its answer on a line of its own once it has one; an open question has none by being open, so that is said once,
  // under Questions' tabs, never "No answer yet" on every row.
  answer: item.answer || item.closedHow === 'let go' ? (
    <span data-question-answer={item.answer ? 'yes' : 'none'} className={`line-clamp-2 text-sm text-pretty ${item.answer ? 'text-foreground' : 'text-muted-foreground italic'}`}>
      {item.answer || 'Stopped asking, with no answer'}
    </span>
  ) : undefined,
  sub: item.closedAt ? `${item.closedHow === 'let go' ? 'Stopped asking' : 'Answered'} ${whenLower(item.closedAt)} · ${cluesSaid(item.clues)}` : `${heldFor(item.createdAt)[0].toUpperCase()}${heldFor(item.createdAt).slice(1)} · ${[cluesSaid(item.clues), comesBack(item, backOn)].filter(Boolean).join(' · ')}`,
  marks: (
    <>
      {inView ? <Pin className="size-3 shrink-0 text-muted-foreground" aria-label="Showing in quick capture" /> : null}
      {item.private ? <EyeOff className="size-3 shrink-0 text-muted-foreground" aria-label="Private" /> : null}
    </>
  ),
  // On one line (Questions' columns), its clues and its age, quietly at the right: the line under it is not drawn there.
  ...(oneLine ? { age: [item.clues ? plural(item.clues, 'clue') : '', age(item.closedAt ?? item.createdAt)].filter(Boolean).join(' · ') } : {}),
  dim: !!item.closedAt,
  private: !!item.private,
  // As a card: the question large and first, its answer under it (note-list's WordCard). Its row keeps its own two lines (`wrap`).
  head: { word: splitTags(item.title).text || item.title, ...(item.answer ? { meaning: item.answer } : item.closedHow === 'let go' ? { meaning: 'Stopped asking, with no answer' } : {}) },
  wrap: true,
  menu
})

/** What Show in quick capture does, said where it is offered. */
const QUICK_TIP = 'Shows this question in quick capture, so you can add a clue the moment one comes to you.'

/**
 * “Answered” asks for one line first, what you concluded, kept on the question above its clues (the owner, 17 Dec:
 * "since when are answers notes"). Enter keeps it, an empty line too (answered, with none); Esc leaves the question
 * open. “Keep the answer as a note” keeps the line as a note in Writing as well, listed with the question's clues.
 */
const ANSWER_ASK = 'What did you conclude? One line, kept on the question above its clues.'
const ANSWER_EG = 'e.g. Sleep, more than any method'

/** A question's three endings, each with its sound, its notice and its Undo: its page's buttons and its menus share them. */
const questionEndings = (item: KeptNote): { gotIt: () => void; letGo: () => void; holdAgain: () => void } => {
  // The line kept as a note in Writing too, linked from the question: its Undo takes the note and the answer back.
  const asNote = (line: string): void => void haligtree.answerAsNote(item.id, line).then((made) => {
    if (!made) return refuse('That question no longer exists, so nothing was kept')
    chime('answered')
    toast('Answered: your answer is a note in Writing, listed with its clues', () => void haligtree.unanswerNote(item.id, made).then(() => chime('undo')), 'success',
      { label: 'Open', key: 'O', run: () => window.api.openInHome('capture', made.note) }, { type: 'capture', id: made.note })
  })
  const gotIt = (): void => void ask(ANSWER_ASK, ANSWER_EG, { action: 'Answered', skip: 'Without a line', also: { label: 'Keep the answer as a note', run: (line) => asNote(line) } }).then((line) => {
    if (line === null) return
    void haligtree.closeQuestion(item.id, 'answered', false, null, line).then((done) => {
      if (!done) return
      chime('answered')
      // Undone, the question is open again where it was.
      toast(line ? 'Answered: your answer is kept on the question' : 'Answered', () => void haligtree.reopenQuestion(item.id))
    })
  })
  const letGo = (): void => void haligtree.closeQuestion(item.id, 'let go').then(() => {
    chime('release')
    toast('Stopped asking: it waits in Questions under “Answered”, still readable', () => void haligtree.reopenQuestion(item.id))
  })
  const holdAgain = (): void => {
    const how = item.closedHow ?? 'let go'
    void haligtree.reopenQuestion(item.id).then(() => {
      chime('hold')
      toast('Open again', () => void haligtree.closeQuestion(item.id, how as 'answered' | 'let go', true, item.closedAt))
    })
  }
  return { gotIt, letGo, holdAgain }
}

/**
 * How a question ends, or opens again: “Answered” (asks what you concluded, in a line), “Stop asking”, or for one
 * already ended “Open it again”. Its note's dots and its row's right-click menu both offer them, under “Deal with it”.
 */
export const questionEnds = (item: KeptNote): MenuItem[] => {
  const { gotIt, letGo, holdAgain } = questionEndings(item)
  return item.closedAt
    ? [{ label: 'Open it again', run: holdAgain }]
    : [{ label: 'Answered…', hint: 'Say what you concluded, in a line', run: gotIt }, { label: 'Stop asking', hint: 'Kept in Questions, under “Answered”', run: letGo }]
}

/**
 * A question's right-click menu, in the islands a capture's has (capture-list.tsx `captureMenu`, item 183): how it
 * ends, what it becomes, where it goes, marks on it, opening it, sharing it, the Bin last. One builder for one question and for
 * several picked together, so both read alike (the owner, 12 Dec): with several, each line acts on all of them and says
 * how many; how one ends, its place in quick capture and its link are for one. Its lock, private and Archive are on its
 * page's “⋯” only (the owner, 20 Dec: the rare lines "only on note page"); several picked are archived together here.
 * `keep`: the list's own lines for them (grouping); `copy`: a copy of each (inside-folders.tsx `copiesOf`); `pick`:
 * picking in the list; `after`: with several, lets the picks go once something is done to them.
 */
export const questionRowMenu = (picked: KeptNote | KeptNote[], shown: boolean, { keep = [], copy: copies, pick, after = () => undefined }: { /** Taken for its callers' sake: nothing it does opens another page now. */ onOpen?: (type: string, id: string) => void; keep?: RowItem[]; copy?: Copies; pick?: Selecting; after?: () => void }): RowItem[] => {
  const all = Array.isArray(picked) ? picked : [picked]
  const item = all[0]
  const one = all.length === 1
  const n = all.length
  const ids = all.map((each) => each.id)
  const every = (test: (each: KeptNote) => boolean): boolean => all.every(test)
  const then = (work: () => unknown): (() => void) => (): void => void Promise.resolve(work()).then(() => one || after())
  return [
    // No plain “Open”: a click or ↵ on its row opens it (the owner, 19 Dec: "the most basic open (via enter) is too
    // obvious to take up space"). Its other ways in are under “Elsewhere”.
    one && { island: item.closedAt ? 'Where it went' : 'Deal with it', rows: questionEnds(item) },
    // Each island named for what is in it, as a capture's are (capture-list.tsx `captureMenu`; the owner, 19 Dec). Its
    // one task line keeps its whole name: a group of one joins its neighbour (lib/menu-fold.ts), where "A task" says nothing.
    { island: ISLANDS.make, rows: [one && writeLine(item.id), ...taskLines(n, () => void makeTasks(all.map((each) => ({ id: each.id, title: each.title, private: !!each.private }))).then((made) => made && after()))] },
    { island: ISLANDS.where, rows: [
      // No folder: a question is held in Questions, its own section, never in Writing's tree (the owner, 20 Dec).
      ...(n > 1 ? whereLines(n, { archive: { on: every((each) => !!each.archivedAt), run: then(() => archive('captures', ids, !every((each) => !!each.archivedAt))) } }) : []),
      ...keep
    ] },
    { island: ISLANDS.mark, rows: [
      one && !item.closedAt && { label: shown ? 'Hide from quick capture' : 'Show in quick capture', run: () => void pinQuestion(item.id, item.title, !shown) }
    ] },
    // Where else it opens, as Tasks' menu names it.
    { island: 'Elsewhere', rows: [
      ...(one ? openItems('question', item.id, true) : []),
      queueMenu(ids)
    ] },
    { island: ISLANDS.own, said: false, rows: [copies && duplicateLine(n, copies.duplicate)] },
    { island: ISLANDS.share, rows: [
      one && copyLinkItem(`question:${item.id}`, item.title),
      one && { label: 'Copy the question', run: () => copy(item.title) },
      moveToBookItem(ids.map((id) => ({ table: 'captures' as const, id })), ids.map((id) => ({ type: 'capture', id })))
    ] },
    ...(pick ? ['separator' as const, ...pickLines(n, pick)] : []),
    'separator',
    binItem(ids.map((id) => ({ type: 'capture', id })), one ? undefined : after)
  ]
}

/** A new note in Writing with its clues beside it, as a folder offers (the owner, 19 Dec: "make a note in writing against a specific clue or against all clues"). */
const writeLine = (question: string, clue?: string): MenuItem => ({ label: clue ? 'Write from this clue' : 'Write from this question', run: () => void writeFromQuestion(question, clue) })

/** What a question offers besides opening it and how it ends, for its note's dots, which group the lines by name. */
export const questionMenu = (item: KeptNote, shown: boolean): (MenuItem | { label: string; items: MenuItem[] })[] => [
  writeLine(item.id),
  'separator',
  ...openItems('question', item.id, true),
  queueMenu(item.id),
  'separator',
  ...(item.closedAt ? [] : [{ label: shown ? 'Hide from quick capture' : 'Show in quick capture', run: () => void pinQuestion(item.id, item.title, !shown) }]),
  { label: item.private ? 'Make it not private' : 'Make it private', run: () => void haligtree.setPrivate('captures', item.id, !item.private) },
  // Archived, its way back is the Archive's own “Bring back”, where it came from, its folder with it.
  item.archivedAt ? bringBackLine('captures', item.id, item.private ? '' : item.title) : { label: 'Archive', hint: 'Out of sight, back any time', run: () => void archive('captures', [item.id], true) },
  'separator',
  copyLinkItem(`question:${item.id}`, item.title),
  { label: 'Copy the question', run: () => copy(item.title) },
  // Its copy and web links, as a note's page has them (the row has only the copy).
  ...copyLines([{ id: item.id, list: 'question' }])
]

/** A question's clues in its words as they stand: the notes they link to, in the order written, and its own lines. */
const cluesOf = (body: unknown, item: KeptFull): ReturnType<typeof cluesIn> => {
  const { notes, lines } = cluesIn(typeof body === 'string' ? body : JSON.stringify(body ?? null), !!item.named)
  return { notes: notes.filter((id) => id !== item.id), lines }
}

/** A question's own words as it asks them: its name when you gave it one, else its first line, as every note's. */
const askedBy = (item: KeptFull): string => (item.named ? item.title : plain(item.body).trim().split('\n')[0]?.trim()) || item.title || 'Untitled'

/**
 * A question: a note of the kind Question (kept things, 19 Dec: "i want uniformity"). Its first line asks it, unless you
 * named it; under that, what it holds so far and how it ends; then its words, where clues are written as lines and links
 * to notes and passages. Every note and passage it links to is drawn in full under "Clues", as it is, never a copy.
 * Down the right, how long it has been held and the two ways it can end.
 */
export function QuestionDetail({ item, onOpen, top, back }: { item: KeptFull; onOpen?: (type: string, id: string) => void; top?: React.ReactNode; back?: React.ReactNode }): React.JSX.Element {
  useOpenNote({ table: 'captures', type: 'capture', id: item.id, kind: item.kind, archived: !!item.archivedAt })
  // Locked (“Lock this note”, kept with it): its words read only.
  const locked = useNoteLocked('captures', item.id)
  const [past, setPast] = useState<{ body: unknown; key: string } | null>(null)
  // The open editor, for its size in the bar and the notes its words link to.
  const [drawn, setEditor] = useState<Editor | null>(null)
  const editor = editorOf(drawn, item.id)
  const [restored, setRestored] = useState<{ body: unknown; rev: number } | null>(null)
  const reread = (id: string): void => void readAgain(haligtree.item(id), (fresh) => fresh && setRestored((was) => ({ body: fresh.body, rev: (was?.rev ?? 0) + 1 })))
  // Saved as every note's words are (lib/same-words.ts): only over the words it was opened on, so the same question
  // open in the other window is never written over.
  const words = useSameWords('captures', item.id, restored ? restored.body : item.body, (id, typed, wordsBase, markdown) => window.api.captures.save(id, { words: typed, wordsBase, markdown }), reread)
  const inView = useLive(haligtree.pinnedQuestions, [] as Awaited<ReturnType<typeof haligtree.pinnedQuestions>>).some((one) => one.id === item.id)
  const asked = askedBy(item)
  // The bar names the question, as its tab does.
  const onTitleOut = useBarName(item.id, (line) => (line && !item.private ? asked : null))
  const named = !!item.named
  // Its clues as they are written, the lines and the notes linked: read from the open words, so each counts at once.
  // Read on every change to the words, not only on typing ('update'): words written elsewhere (a clue added, an answer
  // kept as a note, the other window) are patched into the editor without an 'update' (same-words.ts `showIn`), and
  // read on 'update' alone, the note they linked never showed under "Clues" (keep-walk, 20 Dec).
  const [held, setHeld] = useState(() => cluesOf(item.body, item))
  useEffect(() => {
    setHeld(cluesOf(restored ? restored.body : item.body, item))
    if (!editor || editor.isDestroyed) return
    const read = (): void => setHeld((was) => {
      const now = cluesOf(editor.getJSON(), item)
      return now.lines === was.lines && now.notes.join() === was.notes.join() ? was : now
    })
    const changedWords = ({ transaction }: { transaction: { docChanged: boolean } }): void => void (transaction.docChanged && read())
    read()
    editor.on('transaction', changedWords)
    return () => void editor.off('transaction', changedWords)
  }, [editor, item.id, named]) // eslint-disable-line react-hooks/exhaustive-deps
  const { notes: linked } = held
  const settled = item.closedAt ? `${item.closedHow === 'let go' ? 'Stopped asking' : 'Answered'} ${whenLower(item.closedAt)}` : null
  const { gotIt, letGo, holdAgain } = questionEndings({ ...item, title: asked })
  // Clues kept before a question's clues were its words still show, under the notes it links to.
  const earlier = item.glosses
  const clueCount = linked.length + held.lines + earlier.length
  // The composer under the page takes it.
  const addClue = (): void => openGloss(item.id)
  const lastClue = earlier.at(-1)?.createdAt
  // Its kind said first, as a page's row says what it is: then what it holds so far.
  const meta = ['Question', cluesSaid(clueCount), settled ?? heldFor(item.createdAt), ...(lastClue ? [`last clue ${ago(lastClue)}`] : [])].join(' · ')
  const ends = questionEnds({ ...item, title: asked })
  const powers = notePowers({ table: 'captures', id: item.id, locked, kind: item.kind, fields: item.fields, text: asked, body: item.body, titled: named, created: item.capturedAt, updated: item.updatedAt, origin: { captureId: item.id, from: item.id }, onOpen: (type, id) => onOpen?.(type, id) })
  // What it holds so far and how it ends, right under the question, as a page's row sits under its title.
  // Its lines are the app's, never paragraphs of the note they stand in: a `<p>` here took a paragraph's size and lost its gap.
  const head = (
    <div data-question-head className="mb-2 shrink-0">
      {/* What it holds so far, quietly; then what to do with it, in the app's usual button size. */}
      <div data-question-meta className="mt-0.5 text-meta text-muted-foreground tabular-nums">{meta}</div>
      <div data-question-actions className="mt-3 flex flex-wrap items-center gap-1.5">
        <Tip label="Add a clue, in the field at the foot of the page">
          <Button data-question-add variant="outline" size="sm" aria-label="Add a clue" onClick={addClue}><Plus className="size-3.5" />{clueCount ? null : 'Add a clue'}</Button>
        </Tip>
        {/* The way it ends, always in sight: what you concluded, in a line. Settled, the same place opens it again. */}
        {item.closedAt
          ? <Tip label="Take the question back up"><Button data-question-reopen variant="outline" size="sm" onClick={holdAgain}><RotateCcw className="size-3.5" /> Open it again</Button></Tip>
          : <Tip label="Say what you concluded, in a line, kept here above its clues"><Button data-question-answered variant="outline" size="sm" onClick={gotIt}><Check className="size-3.5" /> Answered</Button></Tip>}
      </div>
      {/* What you concluded, on the question itself, above its clues: your own words, set apart in a writing box
          with its name, changed in place (the owner, 17 Dec). Answered while the page is open, it opens out under the
          buttons and the page below glides down; opened already answered, it is simply there. */}
      <AnimatePresence initial={false}>
        {item.closedHow === 'answered' && (
          <motion.div key="answer" className="overflow-hidden" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: EASE }}>
            <div data-write-box data-question-answer-box className={`mt-3 flex flex-col ${WRITE_BOX}`} onMouseDown={writeHere}>
              <span className={WRITE_LABEL}>Answer</span>
              <PlainField key={item.id} line writes={{ table: 'captures', id: item.id }} value={item.answer ?? ''} label="Answer" placeholder="What you concluded, in a line" className="text-reading text-foreground"
                onSave={(typed) => {
                  const line = typed.replace(/\s+/g, ' ').trim()
                  if (line !== (item.answer ?? '')) void haligtree.saveItem(item.id, { answer: line || null }).then(() => chime('noted'))
                }} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Suggested item={item} asked={asked} clues={clueCount} />
      {!item.closedAt && <QuestionClues id={item.id} title={asked} onOpen={(type, id) => onOpen?.(type, id)} />}
      {/* What a question is for, said once, while there is nothing on it yet. Settled with none, its line says "no clues". */}
      {!clueCount && !item.closedAt && (
        <div data-question-how className="mt-4 text-body text-muted-foreground text-pretty">
          Write each clue under it as it comes, or link the note or passage it is. “Answered” keeps what you concluded, in a line.
        </div>
      )}
    </div>
  )
  return (
    <div data-open={item.id} className="note-pane flex min-w-0 flex-[1.4] flex-col overflow-y-auto [--mf-padding:1rem_3.25rem] [--mf-foot-left:2.75rem] [--mf-foot-right:2.75rem] @[40rem]/page:flex-row @[40rem]/page:overflow-visible @[40rem]/page:[--mf-padding:1rem_4.75rem] @[40rem]/page:[--mf-foot-left:4.25rem] @[40rem]/page:[--mf-foot-right:4.25rem] @[56rem]/page:border-l [&>*:first-child]:min-h-[16rem] [&>*:first-child]:shrink-0 @[40rem]/page:[&>*:first-child]:min-h-0 @[40rem]/page:[&>*:first-child]:shrink">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-6">
        <NoteHeader className="-mt-3 mb-1" left={top} back={back} type="question" table="captures" id={item.id} copyKey={noteLinkText(`question:${item.id}`, asked)} onShow={(body, key) => setPast(body === null ? null : { body, key: key ?? '' })}
          onRestored={() => reread(item.id)}
          size={past ? undefined : <NoteSize editor={editor} body={item.body} />}
          edited={item.updatedAt} captured={item.createdAt} made="Asked" stage={stageOf({ archivedAt: item.archivedAt })} menu={[...ends, 'separator', ...questionMenu({ ...item, title: asked }, inView), 'separator', binItem([{ type: 'capture', id: item.id }])]} />
        {/* Named by you, its name is the page's title, in the words' own column (main.css); unnamed, its first line is. */}
        {named && (
          <div className="note-column mb-2 shrink-0">
            <PlainField
              key={item.id}
              line
              data-page-title
              label="The question"
              className="block w-full font-heading text-title font-semibold tracking-[-0.018em] text-balance"
              // Its name without its #tags, which show in Properties; renamed, they stay on what is stored.
              value={shownName(item.title)}
              placeholder="What do you keep circling?"
              into={() => editor}
              onSave={(typed) => {
                const title = typed && withTagsOf(typed, item.title)
                if (title && title !== item.title) void haligtree.saveItem(item.id, { title }).then(() => chime('noted'))
              }}
            />
          </div>
        )}
        {past ? (
          <PastNote past={past} powers={{ ...powers, belowTitle: <>{head}{powers.belowTitle}</> }} />
        ) : (
          <HaligtreeEditor
            key={restored?.rev ?? 0}
            kind="note"
            {...powers}
            belowTitle={<>{head}{powers.belowTitle}</>}
            caretOnOpen
            onTitleOut={onTitleOut}
            placeholder={named ? 'Write around it, however it asks to be written…' : 'What do you keep circling?'}
            defaultContent={((restored ? restored.body : item.body) as JSONContent | string | null) ?? ''}
            onOpenNote={(link, heading) => onOpen && follow(link, onOpen, heading)}
            autofocus={false}
            after={<><Clues item={item} linked={linked} onOpen={onOpen} /><NoteFoot id={item.id} editor={editor} onOpen={onOpen} /></>}
            onReady={(instance) => (words.ready(instance), setEditor(instance))}
            onGone={(gone) => setEditor((now) => (now === gone ? null : now))}
            onChange={(body, instance) => words.save(body, instance)}
          />
        )}
        {/* A clue the moment it comes, pinned under the page: written as a line of its words. */}
        <ThoughtDock id={item.id} clue />
      </div>

      <Props fold>
        {/* The question's properties head its details, as Linear's issues have them. */}
        <PropertyStrip panel table="captures" id={item.id} kind={item.kind} fields={item.fields} text={asked} created={item.capturedAt} updated={item.updatedAt} />
        <Island compact title="Open question">
          <Prop icon={Orbit} active>{settled ?? <Rolling by="word" text={heldFor(item.createdAt).replace(/^o/, 'O')} />}</Prop>
          {!item.closedAt && (
            <Tip label={QUICK_TIP}>
              <div>
                <Prop icon={inView ? Pin : PinOff} active={inView} onClick={() => void pinQuestion(item.id, asked, !inView)}>
                  {inView ? 'Showing in quick capture' : 'Show in quick capture'}
                </Prop>
              </div>
            </Tip>
          )}
          <Prop icon={Calendar}>Asked {dayMonth(item.createdAt)}</Prop>
        </Island>
        <Island compact title={item.closedAt ? 'Closed' : 'When it comes clear'}>
          {item.closedAt ? (
            <Prop icon={RotateCcw} onClick={holdAgain}>Open it again</Prop>
          ) : (
            <>
              <Prop alive={BulbSvg} onClick={gotIt} tip="Say what you concluded, in a line, kept above its clues">Answered</Prop>
              <Prop icon={Wind} onClick={letGo} tip="Kept in Questions, under “Answered”, still readable">Stop asking</Prop>
            </>
          )}
        </Island>
        <Island compact name="Surfacing" title={<Term>Surfacing</Term>}>
          <Prop icon={item.private ? EyeOff : Eye} active={!!item.private} onClick={() => void haligtree.setPrivate('captures', item.id, !item.private)}>
            {item.private ? 'Private: never comes back unasked' : 'Can come back to you'}
          </Prop>
          <Prop icon={item.archivedAt ? ArchiveRestore : Archive} active={!!item.archivedAt} onClick={item.archivedAt ? bringBackLine('captures', item.id, item.private ? '' : item.title).run : () => void archive('captures', [item.id], true)} tip={item.archivedAt ? 'Back where it came from' : 'Out of sight, back any time'}>
            {item.archivedAt ? 'Bring back' : 'Archive'}
          </Prop>
        </Island>
        <Aliases table="captures" id={item.id} />
        <Lineage id={item.id} onOpen={onOpen} />
        <LocalGraph id={item.id} title={asked} onOpen={onOpen} />
        <Island compact title="Details">
          <WritingSpent id={item.id} />
          <Prop icon={Download} onClick={() => void saveAttachments([{ table: 'captures', id: item.id }])}>Save its pictures and files…</Prop>
        </Island>
      </Props>
    </div>
  )
}

const whenLower = (at: string): string => {
  const said = when(at)
  return /^(Today|Tomorrow|Yesterday)$/.test(said) ? said.toLowerCase() : `on ${said}`
}

/**
 * A clue's or a log's words put right, a typo or a better way to say it: the
 * same row, the same day and source, so the order of your thinking stays as
 * it was. Undo puts the old words back.
 */
export async function reword(id: string, body: string, what: 'clue' | 'log'): Promise<void> {
  const next = (await ask(`The ${what}, in better words`, body, { initial: body, action: 'Change the words' }))?.trim()
  if (!next || next === body) return
  const was = await haligtree.cutClue(id)
  if (!was) return refuse(`That ${what} is gone, so there is nothing to change`)
  await haligtree.putClue({ ...was, body: next })
  chime('noted')
  quietly(() => void haligtree.cutClue(id).then((now) => now && haligtree.putClue({ ...now, body: was.body })))
}

/**
 * The clues: dated, newest first, one row each and never an edit, so the way
 * your thinking moved stays readable. A line at the top takes the next one.
 */
function Clues({ item, linked, onOpen }: { item: KeptFull; linked: string[]; onOpen?: (type: string, id: string) => void }): React.JSX.Element | null {
  const clues = [...item.glosses].reverse()
  // Several clues at once: ⇧- or ⌘-click, x, ⌘A, ⌫ removes them with one Undo, Esc lets go.
  const list = useRef<HTMLOListElement>(null)
  const lines = usePickLines(clues.map((clue) => clue.id), list, { one: 'clue', many: 'clues' })
  // With none yet, the page says once under its question what a clue is: no empty list here.
  if (!clues.length && !linked.length) return null
  return (
    <section data-chrome data-question-clues className="note-column mt-6 shrink-0 border-t pt-4! text-body">
      <h3 className="mb-2 flex items-baseline gap-1.5 text-meta text-muted-foreground">
        {/* The lines written under the question are clues too, and stand in its words above: here are the notes. */}
        <Term>Clues</Term>{!clues.length && <span>from your notes</span>} <Rolling text={linked.length + clues.length} className="tabular-nums" />
      </h3>
      <LinkedClues of={item.id} ids={linked} onOpen={onOpen} />
      {clues.length ? (
        <ol ref={list} className="flex flex-col">
          <AnimatePresence initial={false}>
            {clues.map((clue, index) => {
              const menu: MenuItem[] = lines.picked(clue.id) && lines.count > 1 ? [
                { label: `Copy ${num(lines.count)} clues`, run: () => copy(clues.filter((one) => lines.picked(one.id)).map((one) => one.body).join('\n')) },
                'separator',
                { label: `Remove ${num(lines.count)} clues`, keys: '⌫', danger: true, run: () => lines.remove(clues.filter((one) => lines.picked(one.id)).map((one) => one.id)) },
                'separator',
                lines.count < clues.length && { label: 'Select all', about: 'list', keys: '⌘A', run: lines.all },
                { label: 'Clear the selection', keys: 'Esc', run: lines.clear }
              ] : [
                // A clue that is a whole note is that note, pictures and all: no one line of words can stand in for it.
                !clue.doc && { label: 'Change the words…', run: () => void reword(clue.id, clue.body, 'clue') },
                { label: 'Copy the clue', run: () => copy(clue.body) },
                writeLine(item.id, clue.id),
                'separator',
                { label: 'Remove the clue', keys: '⌫', danger: true, run: () => lines.remove([clue.id]) },
                'separator',
                { label: lines.picked(clue.id) ? 'Unselect' : 'Select', about: 'list', keys: 'X', run: () => lines.toggle(clue.id) },
                lines.count < clues.length && { label: 'Select all', about: 'list', keys: '⌘A', run: lines.all }
              ]
              return (
                <RowMenu key={clue.id} items={menu}>
                  <motion.li
                    layout="position"
                    initial={{ opacity: 0, transform: shift('translateY(-4px)') }}
                    animate={{ opacity: 1, transform: shift('translateY(0px)') }}
                    exit={{ opacity: 0, transition: { duration: 0.12, ease: [0.42, 0, 0.58, 1] as const } }}
                    transition={{ duration: 0.18, ease: EASE }}
                    data-line-id={clue.id}
                    data-picked={lines.picked(clue.id) || undefined}
                    data-run={runAt(clues, index, (each) => lines.picked(each.id))}
                    tabIndex={-1}
                    onClickCapture={(event) => lines.click(event, clue.id) && event.stopPropagation()}
                    // Pointed at, its ··· shows, as in the tag's list. Its number stays a number.
                    className={`group/track relative grid grid-cols-[1.25rem_4.25rem_1fr] items-start gap-2.5 -mx-2 rounded-md px-2 py-1.5 pr-9 outline-none hover:bg-foreground/[0.055] has-[[data-state=open]]:bg-foreground/[0.055] ${lines.picked(clue.id) ? PICKED : ''}`}
                  >
                    <span className="pt-px text-right text-xs text-muted-foreground tabular-nums">{clues.length - index}</span>
                    <span className="pt-px text-xs text-muted-foreground tabular-nums">{clueDate(clue.createdAt)}</span>
                    <div className="min-w-0">
                      <ClueWords gloss={clue} />
                      {clue.sourceKey && <span className="block text-xs text-muted-foreground">from {clue.sourceKey}</span>}
                    </div>
                    <span className="absolute top-0.5 right-1 opacity-0 group-focus-within/track:opacity-100 group-hover/track:opacity-100 has-[[data-state=open]]:opacity-100"><MenuButton small items={menu} /></span>
                  </motion.li>
                </RowMenu>
              )
            })}
          </AnimatePresence>
        </ol>
      ) : null}
    </section>
  )
}

/** A note's words without the first line that is its name, where the name stands over them: said once, not twice (24 Dec). */
function underName(body: JSONContent | string | null, name: string): JSONContent | string {
  const first = typeof body === 'object' ? body?.content?.[0] : undefined
  const plain = (first?.type === 'paragraph' || first?.type === 'heading') && !!first.content?.length && first.content.every((one) => one.type === 'text' && !one.marks?.some((mark) => mark.type === 'link'))
  if (!plain || first.content!.map((one) => one.text).join('').trim() !== name.trim()) return body ?? ''
  return { ...(body as JSONContent), content: (body as JSONContent).content!.slice(1) }
}

/**
 * The notes and passages a question's words link to, each drawn in full as it is now (the owner, 19 Dec: "its clues
 * are links to the notes and passages themselves, listed in full on its page, never copies"), read only, its name a
 * way to open it. Changed there, it reads changed here. One gone to the Bin or deleted says so, so its link is not
 * taken for a clue still kept.
 */
function LinkedClues({ of, ids, onOpen }: { of: string; ids: string[]; onOpen?: (type: string, id: string) => void }): React.JSX.Element | null {
  // By id: a clue put in or taken out is read with the rest, and those here already stand as they were till then. Kept
  // by the whole list, one more clue emptied every card to a bare box until all were read again (22 Dec).
  const notes = useLive(() => Promise.all(ids.map((id) => window.api.captures.get(id).catch(() => null))).then((found) => Object.fromEntries(ids.map((id, at) => [id, found[at]]))),
    {} as Record<string, Awaited<ReturnType<typeof window.api.captures.get>> | null>, [ids.join()], ['capture'])
  const fullMenu = useFullMenu()
  if (!ids.length) return null
  return (
    <ol data-question-linked className="mb-3 flex flex-col gap-3">
      {/* Drawn once its note is read, never as an empty card first. */}
      {ids.filter((id) => id in notes).map((id) => {
        const note = notes[id]
        const gone = !note || note.status === 'discarded'
        return (
          <RowMenu key={id} items={() => gone ? [] : [writeLine(of, id), 'separator', ...fullMenu('capture', id, () => onOpen?.('capture', id)) ?? openItems('capture', id)]}>
          <li data-clue-link={id} className="rounded-lg border border-foreground/10 px-3 py-2">
            <button type="button" disabled={gone} onClick={() => (chime('open'), onOpen?.('capture', id))}
              className="mb-1 flex w-full min-w-0 cursor-pointer items-baseline gap-1.5 text-left text-meta text-muted-foreground hover:text-foreground disabled:cursor-default disabled:hover:text-muted-foreground">
              <span className="private-text min-w-0 truncate font-medium text-foreground">{note ? shownName(note.label || 'Untitled') : 'A note no longer kept'}</span>
              {note && !gone && <span className="shrink-0">{note.kind === 'note' ? 'note' : note.kind}</span>}
            </button>
            {note && !gone && (
              <div data-clue-note className="private-text">
                <HaligtreeEditor key={`${id}-${note.editedAt ?? note.capturedAt}`} defaultContent={underName(note.body as JSONContent | string | null, note.label)} kind="preview" />
              </div>
            )}
          </li>
          </RowMenu>
        )
      })}
    </ol>
  )
}

/**
 * A clue's or a goal's log's words: a note made a clue or a log is drawn as the note was, its headings, pictures and
 * links (the owner, 19 Dec: "maintain question content"); words alone, as words.
 */
export function ClueWords({ gloss }: { gloss: Gloss }): React.JSX.Element {
  return gloss.doc ? (
    <div data-clue-note className="private-text">
      <HaligtreeEditor defaultContent={gloss.doc as JSONContent | string} kind="preview" />
    </div>
  ) : (
    <span className="private-text block whitespace-pre-line">{gloss.body}</span>
  )
}

/** A clue's date: the day, and the year once it is not this one. */
const clueDate = (at: string): string => dayMonth(at)

/**
 * A question still open, come back as a hint: things come back to you. Open
 * it, or drop a clue into it right here, or let it pass.
 */
export function QuestionBack({ back, onOpen, onDone, again = '', onUndone }: {
  back: { id: string; title: string; createdAt: string; clues: number }
  onOpen: (type: string, id: string) => void
  onDone: () => void
  /** A clue taken back: its words, in the field again. */
  again?: string
  /** The clue kept here was undone: the card is wanted back, with these words. */
  onUndone?: (words: string) => void
}): React.JSX.Element {
  const [adding, setAdding] = useState(!!again)
  return (
    <>
      <p className="text-body">
        <Typed text={`Still open: ${shownName(back.title)}`} step={28} delay={120} />
      </p>
      {adding ? (
        <Input
          autoFocus
          placeholder="A clue: what you have noticed since. Enter keeps it"
          defaultValue={again}
          onFocus={(event) => event.currentTarget.setSelectionRange(again.length, again.length)}
          onBlur={() => setAdding(false)}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (event.key === 'Escape') return setAdding(false)
            const text = event.currentTarget.value.trim()
            if (event.key !== 'Enter' || !text) return
            void haligtree.addClue(back.id, text).then((clue) => {
              chime('clue')
              quietly(clue ? () => (void haligtree.dropClue(clue), onUndone?.(text)) : undefined)
              onDone()
            })
          }}
          className="mt-2 h-8 w-full"
        />
      ) : (
        // The fact on the left; the three buttons beside it, or under it together where the card is too narrow.
        <ActionRow className="mt-2 text-muted-foreground"
          lead={<span className="flex items-center gap-1.5 text-control"><Orbit className="size-3.5 shrink-0" /><Rolling by="word" text={`${heldFor(back.createdAt)} · ${cluesSaid(back.clues)}`} /></span>}>
          <Button variant="ghost" size="sm" onClick={() => (chime('open'), onOpen('question', back.id), onDone())}>Open</Button>
          <Button variant="ghost" size="sm" onClick={() => (chime('tap'), setAdding(true))}>Add a clue</Button>
          <Button variant="ghost" size="sm" onClick={() => (chime('fold'), onDone())}>Not now</Button>
        </ActionRow>
      )}
    </>
  )
}

/** Which question Home showed as still wondered about, and on which day. */
const WONDER = 'stillWondering'
const today = (): string => new Date().toLocaleDateString('en-CA')
const WEEK_MS = 7 * 86_400_000

/**
 * Once a week, on Home, the oldest question you are still holding comes back:
 * "Still wondering: Is Hamlet mad, or acting? 3 clues so far." An old
 * question should not look like a new one. It stays that whole day, until Not
 * now; then a week passes before the next. Never a private one, and never one
 * asked this week.
 */
export function StillWondering({ onOpen, className = '' }: { onOpen: (type: string, id: string) => void; className?: string }): React.JSX.Element | null {
  const questions = useLive(() => haligtree.questions(), null as KeptNote[] | null, [], NO_TASKS)
  useReading(!questions)
  const [gone, setGone] = useState(false)
  const [adding, setAdding] = useState(false)
  // A clue taken back with Undo: its words, in the field again.
  const [again, setAgain] = useState('')
  if (!questions || gone) return null
  let record: { id: string; day: string; gone?: boolean } | null = null
  try {
    record = JSON.parse(localStorage.getItem(WONDER) ?? 'null')
  } catch {
    record = null
  }
  const open = questions.filter((one) => !one.closedAt && !one.archivedAt && !one.private && Date.now() - new Date(one.createdAt).getTime() >= WEEK_MS)
  const oldest = open.reduce<KeptNote | null>((first, one) => (!first || one.createdAt < first.createdAt ? one : first), null)
  // Today's, still: the same one all day. A week on from the last: the oldest now.
  const shownToday = record?.day === today() ? open.find((one) => one.id === record!.id) : undefined
  const due = !record || daysAgo(record.day) >= 7
  const back = shownToday ?? (due ? oldest : null)
  if (!back || (shownToday && record?.gone)) return null
  if (!shownToday) {
    try {
      localStorage.setItem(WONDER, JSON.stringify({ id: back.id, day: today() }))
    } catch {
      // Shown again on the next visit, which does no harm.
    }
  }
  const away = (): void => {
    try {
      localStorage.setItem(WONDER, JSON.stringify({ id: back.id, day: today(), gone: true }))
    } catch {
      // As above.
    }
    chime('fold')
    setGone(true)
  }
  const ask = back.title.trim().replace(/[?.\s]+$/, '')
  return (
    <section data-still-wondering aria-label="A question you are still holding" className={`flex flex-col gap-1.5 rounded-xl border bg-[color-mix(in_oklab,var(--foreground)_2.5%,transparent)] px-3.5 py-2.5 ${className}`}>
      <p className="flex items-start gap-2 text-body">
        <Orbit className="mt-1 size-4 shrink-0 text-[var(--tt-color-text-blue)]" />
        <span><strong className="font-semibold">Still wondering:</strong> <button type="button" onClick={() => (chime('open'), onOpen('question', back.id))} className="text-left text-foreground underline decoration-foreground/20 underline-offset-4 hover:decoration-foreground/60">{ask}?</button> <span className="text-muted-foreground">{back.clues ? `${cluesSaid(back.clues)} so far.` : 'No clues yet.'}</span></span>
      </p>
      {adding ? (
        <Input autoFocus placeholder="A clue: what you have noticed since. Enter keeps it" defaultValue={again}
          onFocus={(event) => event.currentTarget.setSelectionRange(again.length, again.length)}
          onBlur={() => (setAdding(false), setAgain(''))}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (event.key === 'Escape') return setAdding(false)
            const text = event.currentTarget.value.trim()
            if (event.key !== 'Enter' || !text) return
            void haligtree.addClue(back.id, text).then((clue) => {
              chime('clue')
              quietly(clue ? () => (void haligtree.dropClue(clue), setAgain(text), setAdding(true)) : undefined)
              setAdding(false)
            })
          }}
          className="ml-6 h-8 w-auto" />
      ) : (
        <ActionRow className="ml-6 text-control text-muted-foreground" lead={<span className="mr-2">{heldFor(back.createdAt)[0].toUpperCase()}{heldFor(back.createdAt).slice(1)}</span>}>
          <Button variant="ghost" size="sm" onClick={() => (chime('tap'), setAdding(true))}>Add a clue</Button>
          <Button variant="ghost" size="sm" onClick={away}>Not now</Button>
        </ActionRow>
      )}
    </section>
  )
}
