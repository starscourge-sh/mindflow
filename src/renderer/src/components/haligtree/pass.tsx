import { useEffect, useRef, useState } from 'react'
import { TagChip, tagTint } from './tag-icon'
import type { Editor, JSONContent } from '@tiptap/core'
import { AnimatePresence, motion } from 'motion/react'
import { EASE, TURN, byKeys } from '@/lib/motion'
import { Scale } from 'lucide-react'

import { HaligtreeEditor, TAGS } from '../haligtree'
import { chime, type Cue } from '@/lib/sound'
import { useSameWords } from '@/lib/same-words'
import { EXITS, exit } from '@/lib/capture-links'
import { makeTask } from '@/lib/tasks'
import { archive, changeKind, notes, refuseIfLocked } from '@/lib/notes'
import { useLive, haligtree, type PassItem, type Settings } from '@/lib/haligtree'
import { Button } from '@/components/ui/button'
import { AskKey, Island, POP_ISLANDS, Rolling, Tip, Typed, toast, Remembered, quietly, askClearWho, listEnd } from './ui'
import { CAPTURE_TYPES, asksFor, type CaptureType } from '../capture-kinds/capture-kind-picker'
import { Term } from './term'
import { HashField } from './hash-field'
import { textOf } from '../rot-cards'
import { PinnedQuestions, clueInto } from './pinned-questions'
import { dayjs, num, weekdayName, plural } from '../../../../main/dates'
import { moment } from '@/lib/clock'
import { isTagWord, tagsIn } from '../../../../main/tag-words'
import { TAGS_KEY, tagsKept } from '../../../../main/property-tags'
import { Brush, X } from '@/components/ui/icons'
import { useVim } from '@/lib/vim'
import { FLOAT } from '@/lib/float'
import { realMove } from '@/lib/real-move'

/** How old a capture is, said the way a person would: "A week", "3 weeks", "5 months", "A year". */
function ageOf(at: string, now = dayjs()): string {
  const days = now.diff(dayjs(at), 'day')
  const said = (n: number, one: string): string => (n <= 1 ? `A ${one}` : `${num(n)} ${one}s`)
  if (days < 14) return 'A week'
  if (days < 60) return said(Math.floor(days / 7), 'week')
  if (days < 365) return said(Math.floor(days / 30), 'month')
  return said(Math.floor(days / 365), 'year')
}


type PassMode = 'tidy' | 'decide'

/** Open a pass over whichever window asks: the tidy one, or the deciding one. `ids` walks just those. */
export const openPass = (mode: PassMode, ids?: string[]): void =>
  void window.dispatchEvent(new CustomEvent('haligtree:pass', { detail: { mode, ids } }))

/** The weekly day by name, "Thursday": what "come back to this" means. */
export const decideDay = (settings: Pick<Settings, 'weeklyDay'> | null): string =>
  weekdayName(settings?.weeklyDay ?? 4)

/** What each way out reads as in the closing count: "6 saved as gems". */
const SUMMED: Record<string, [string, string]> = {
  'Saved as a gem': ['saved as a gem', 'saved as gems'],
  'Done with': ['done with', 'done with'],
  'Moved to Writing': ['written out', 'written out'],
  'Moved to the Bin': ['moved to the Bin', 'moved to the Bin'],
  'Now a question': ['made a question', 'made questions'],
  'A task': ['made a task', 'made tasks'],
  Archived: ['archived', 'archived'],
  'Left open': ['left open', 'left open'],
  'A clue': ['made a clue', 'made clues']
}
/** A count and its words, "3 moved to the Bin", in the order given, the empty ones left out. */
const counted = (parts: [number, string, string][]): string =>
  parts.filter(([n]) => n > 0).map(([n, one, many]) => plural(n, one, many)).join(', ')

/** `#tags` in some words, lower-cased, once each. */

/** Mark the line under the caret whole, or just what is selected. */
function wholeLine(editor: Editor, mark: 'bold' | 'strike'): boolean {
  const { selection } = editor.state
  const toggle = (chain: ReturnType<Editor['chain']>): ReturnType<Editor['chain']> => (mark === 'bold' ? chain.toggleBold() : chain.toggleStrike())
  if (!selection.empty) return toggle(editor.chain().focus()).run()
  const { $from } = selection
  if (!$from.parent.isTextblock || !$from.parent.content.size) return false
  return toggle(editor.chain().focus().setTextSelection({ from: $from.start(), to: $from.end() })).setTextSelection(selection.from).run()
}

/** A done item crossed off: a checkbox ticked if it is one, the line struck through if not. */
function crossOff(editor: Editor): boolean {
  const { $from } = editor.state.selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth)
    if (node.type.name !== 'taskItem') continue
    const at = $from.before(depth)
    return editor.chain().focus().command(({ tr }) => (tr.setNodeMarkup(at, undefined, { ...node.attrs, checked: !node.attrs.checked }), true)).run()
  }
  return wholeLine(editor, 'strike')
}

/**
 * Where the passes open, in either window: listens for `openPass` and lays
 * the pass over everything until it is closed.
 */
export function Passes({ onOpen }: { onOpen?: (type: string, id: string) => void }): React.JSX.Element | null {
  const [open, setOpen] = useState<{ mode: PassMode; ids?: string[]; at: number } | null>(null)
  useEffect(() => {
    const on = (event: Event): void => setOpen({ ...(event as CustomEvent<{ mode: PassMode; ids?: string[] }>).detail, at: Date.now() })
    window.addEventListener('haligtree:pass', on)
    return () => window.removeEventListener('haligtree:pass', on)
  }, [])
  if (!open) return null
  return <Pass key={open.at} mode={open.mode} ids={open.ids} onClose={() => setOpen(null)} onOpen={onOpen} />
}

/**
 * The two passes over what you caught, kept apart because they are different
 * jobs. Tidy, most days and a few minutes: tag it, bold the line that
 * matters, fold the rest, cross off what is done, or set it aside for
 * deciding day. Nothing is decided and nothing new is written: the words take
 * marks, not keys. Deciding, once a week: what you set aside, and what has
 * gone longest untouched, each with its exits.
 */
function Pass({ mode, ids, onClose, onOpen }: { mode: PassMode; ids?: string[]; onClose: () => void; onOpen?: (type: string, id: string) => void }): React.JSX.Element {
  const tidy = mode === 'tidy'
  const settings = useLive(haligtree.settings, null as Settings | null)
  const day = decideDay(settings)
  // Read once when the pass opens: tidying one must not pull the list out from under you.
  const [items, setItems] = useState<PassItem[] | null>(null)
  useEffect(() => {
    void (ids
      ? Promise.all(ids.map((id) => Promise.all([window.api.captures.get(id), haligtree.passState(id)]))).then((found) => found.flatMap(([one, state]) => (one ? [{ ...one, backAt: state?.backAt ?? null } as unknown as PassItem] : [])))
      : tidy ? haligtree.tidyList() : haligtree.decideList()
    ).then(setItems)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [at, setAt] = useState(0)
  const vim = useVim()
  // Only what this screen is for, or every key: "?" shows the rest.
  const item = items?.[at]
  const finished = !!items && at >= items.length
  // The words as stored now, read fresh for the page in front of you; `rev`
  // opens the editor again on words changed under it (a tag put on).
  // `kept`: the tags kept in its Properties, beside those its words hold.
  const [page, setPage] = useState<{ id: string; body: JSONContent | string | null; rev: number; kept: string[] } | null>(null)
  // Come back to this, per capture, as the pass has set it.
  const [back, setBack] = useState<Record<string, string | null>>({})
  // What each capture became in the deciding pass, said on its page if you step back to it.
  const [became, setBecame] = useState<Record<string, string>>({})
  // A kind changed here, per capture: its source fields follow it at once.
  const [kinds, setKinds] = useState<Record<string, string>>({})
  const editor = useRef<Editor | null>(null)
  // Whether you have touched the words on this page: a click (a checkbox) or a key (⌘B).
  const touched = useRef(false)
  const tagField = useRef<HTMLInputElement | null>(null)
  // What the pass did, for its closing count: which pages took a tag or a mark, which went to next week.
  const tagged = useRef(new Set<string>())
  const marked = useRef(new Set<string>())
  const later = useRef(new Set<string>())
  // The next thing, offered on the closing page: today's cards, if any wait.
  const due = useLive(haligtree.dueCount, 0)

  useEffect(() => {
    if (!item) return
    let current = true
    touched.current = false
    editor.current = null
    setPage(null)
    void window.api.captures.get(item.id).then((found) => current && setPage({ id: item.id, body: (found?.body as JSONContent) ?? null, rev: 0, kept: tagsKept(found?.fields) }))
    setBack((all) => (item.id in all ? all : { ...all, [item.id]: item.backAt }))
    return () => void (current = false)
  }, [item?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Saved as every editor of writing is (lib/same-words.ts): each save says the words it was made from, so the same
  // note open in its own page or the other window is never written over, and what is written there shows here.
  const saver = useSameWords('captures', page && page.id === item?.id ? page.id : undefined, page?.body ?? null,
    (id, typed, wordsBase, markdown) => window.api.captures.save(id, { words: typed, wordsBase, markdown }))
  // Saved a moment after each mark, and at once when the page turns.
  const saving = useRef<{ timer: ReturnType<typeof setTimeout>; run: () => void } | null>(null)
  const flush = async (): Promise<void> => {
    if (!saving.current) return
    clearTimeout(saving.current.timer)
    const { run } = saving.current
    saving.current = null
    run()
  }
  const save = (doc: JSONContent, from: Editor): void => {
    if (saving.current) clearTimeout(saving.current.timer)
    const run = (): void => saver.save(doc, from)
    saving.current = { run, timer: setTimeout(() => void ((saving.current = null), run()), 400) }
  }
  useEffect(() => () => void flush(), []) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (to: number): void => {
    if (!items || to < 0 || to > items.length) return
    void flush()
    // Moving on is what tidied means: it is findable now, nothing more.
    if (item && to > at) void (tidy ? haligtree.tidied(item.id) : !became[item.id] && haligtree.passSeen(item.id))
    chime(to === items.length ? (tidy ? 'tidied' : 'sifted') : tidy && to > at ? 'tidy' : 'page')
    setAt(to)
  }

  // A tag on, kept in its Properties with the words left as they are; off, from there and from its words, the page
  // opened again on them.
  const tag = async (id: string, name: string, on: boolean, quiet = false): Promise<void> => {
    // A locked note says so and keeps its tags.
    if (await refuseIfLocked('captures', id)) return
    await flush()
    // The words and tags as they were, so a tag taken off goes back where it was
    // written (mid-sentence, a later line), not onto the end of the first line.
    const was = on ? undefined : await window.api.captures.get(id)
    const before = was?.body
    const done = await haligtree.passTag(id, name, on) as { doc: JSONContent; kept: string[] } | null
    if (done === null) return void chime('nope')
    const { doc, kept } = done
    setPage((now) => (now && now.id === id ? { ...now, kept, ...(on ? {} : { body: doc, rev: now.rev + 1 }) } : now))
    if (quiet) return
    if (on) tagged.current.add(id)
    chime(on ? 'tag' : 'untag')
    const putBack = async (): Promise<void> => {
      if (!was) return tag(id, name, !on, true)
      const keptWas = tagsKept(was.fields)
      if (keptWas.includes(name)) await notes.setField('captures', id, TAGS_KEY, keptWas)
      setPage((now) => (now && now.id === id ? { ...now, kept: keptWas } : now))
      if (JSON.stringify(before) === JSON.stringify(doc)) return
      // Only over the words the tag left (src/main/saved-words.ts): written in since, the tag stays and that is said.
      const answer = await window.api.captures.save(id, { body: before, base: doc } as never) as { conflict?: boolean } | undefined
      if (answer?.conflict) return void toast('The note was written in after the tag went, so the tag was left off', undefined, 'warning')
      setPage((now) => (now && now.id === id ? { ...now, body: before as JSONContent, rev: now.rev + 1 } : now))
    }
    quietly(() => void putBack().then(() => chime('undo')))
  }
  // Set aside for deciding day: a soft mark, said once, taken back the same way.
  const comeBack = (id: string): void => {
    const was = back[id] ?? null
    const on = !was
    const stamp = new Date().toISOString()
    setBack((all) => ({ ...all, [id]: on ? stamp : null }))
    chime(on ? 'back' : 'off')
    void haligtree.comeBack(id, on).then(() =>
      toast(on ? `Set aside for ${day}` : `Not set aside after all`, () => {
        setBack((all) => ({ ...all, [id]: was }))
        void haligtree.comeBack(id, !on, was).then(() => chime('undo'))
      }))
  }
  // In the deciding pass: not this week. It keeps (or gets) its mark and comes round again.
  const nextWeek = (id: string): void => {
    const was = back[id] ?? null
    chime('back')
    later.current.add(id)
    if (!was) void haligtree.comeBack(id, true)
    setBack((all) => ({ ...all, [id]: was ?? new Date().toISOString() }))
    toast('Back next week', was ? undefined : () => void haligtree.comeBack(id, false).then(() => (chime('undo'), setBack((all) => ({ ...all, [id]: null })))))
    go(at + 1)
  }
  // Marks on the words. Each says when there was nothing to mark.
  const mark = (run: (one: Editor) => boolean, cue: Cue): void => {
    touched.current = true
    const one = editor.current
    const done = !!one && run(one)
    if (done && item) marked.current.add(item.id)
    chime(done ? cue : 'nope')
  }
  // An exit taken here, then on to the next; undone, it is back as it was.
  const decide = (status: string): void => {
    if (!item || became[item.id]) return chime('nope')
    const id = item.id
    const here = at
    const label = EXITS.find((one) => one.status === status)?.done ?? 'Done'
    const done = (as = label): void => {
      setBecame((all) => ({ ...all, [id]: as }))
      go(here + 1)
    }
    const undo = (): void => {
      setBecame((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)))
      setAt(here)
    }
    // A note written as a list made a task a line: said as tasks.
    if (status === 'task') return void makeTask({ capture: id }, 'Now a task', { onUndo: undo }).then((made) => made && done(made.also?.length ? 'Tasks' : 'A task'))
    if (status === 'archive') return void archive('captures', [id], true, false, undo).then(() => done('Archived'))
    if (status === 'keep') {
      return void haligtree.passState(id).then((was) => haligtree.keepOpen(id).then(() => {
        chime('settled')
        toast('Left open: findable, and nothing to decide', () => void (was && haligtree.unkeepOpen(id, was).then(() => (chime('undo'), undo()))))
        done('Left open')
      }))
    }
    void exit(id, status, undo).then(() => window.api.captures.get(id)).then((now) => {
      if (now?.status !== 'open' || status === 'question') done()
    })
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      // The tag field has its own keys; a question asked over the pass has the rest.
      if (document.activeElement === tagField.current && tagField.current) return
      if (document.querySelector('[role="dialog"]:not([data-pass])')) return
      if (event.metaKey || event.ctrlKey || event.altKey) {
        // Taking words out is writing too; the marks (⌘B, ⌘Z) are welcome.
        if (tidy && event.metaKey && ['x', 'v'].includes(event.key.toLowerCase()) && !event.shiftKey) event.preventDefault()
        return
      }
      const arrows = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']
      // In tidy the arrows move the caret through the words; everything else is the pass's.
      if (tidy && arrows.includes(event.key)) return
      if (event.key === 'Shift') return
      event.preventDefault()
      event.stopPropagation()
      const key = event.key.toLowerCase()
      if (event.key === 'Escape') return onClose()
      // G and g g, with J and K: the last note of the pass, and the first.
      const end = listEnd(event)
      if (vim && end && items?.length) return go(end === 'last' ? items.length - 1 : 0)
      // J and K only for someone with vim keys on; ↵ and ⇧↵ (and the arrows in Decide) for everyone.
      const back = (vim && key === 'k') || (event.key === 'Enter' && event.shiftKey) || (!tidy && (event.key === 'ArrowUp' || event.key === 'ArrowLeft'))
      if (finished) return void (back ? go(at - 1) : event.key === 'Enter' && next && (chime('tap'), next.run()))
      if (back) return go(at - 1)
      if ((vim && key === 'j') || event.key === 'Enter' || (!tidy && (event.key === 'ArrowDown' || event.key === 'ArrowRight' || event.key === ' '))) return go(at + 1)
      if (!item) return
      if (key === 'c') return tidy ? comeBack(item.id) : nextWeek(item.id)
      if (tidy) {
        if (key === 't' || event.key === '#') return tagField.current?.focus()
        if (key === 'b') return mark((one) => wholeLine(one, 'bold'), 'noted')
        if (key === 'f') return mark((one) => one.chain().focus().toggleHeadingSection().run(), 'fold')
        if (key === 'x') return mark(crossOff, 'done')
        return
      }
      // ⌫ moves it to the Bin, as on every list; D too.
      const binKey = event.key === 'Backspace' || event.key === 'Delete'
      const exitKey = EXITS.find((one) => one.key === (binKey ? 'd' : key))
      if (exitKey) return decide(exitKey.status)
      if (key === 't') return decide('task')
      if (key === 'a') return decide('archive')
      if (key === 'o') return decide('keep')
      if (key === 'e' && onOpen) return (onClose(), onOpen('capture', item.id))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // Nothing typed lands in the words while tidying: no letters, no deleting, no
  // pasting. Marks arrive as commands, which this never sees.
  const words = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = words.current
    if (!box || !tidy) return
    const stop = (event: Event): void => event.preventDefault()
    const events = ['beforeinput', 'paste', 'cut', 'drop']
    for (const name of events) box.addEventListener(name, stop, true)
    // A click (a checkbox) or a ⌘ key (⌘B) is a mark; arrows only move the caret.
    const touch = (event: Event): void => void ((event.type === 'mousedown' || (event as KeyboardEvent).metaKey) && (touched.current = true))
    box.addEventListener('mousedown', touch, true)
    box.addEventListener('keydown', touch, true)
    return () => {
      for (const name of events) box.removeEventListener(name, stop, true)
      box.removeEventListener('mousedown', touch, true)
      box.removeEventListener('keydown', touch, true)
    }
  }, [tidy, page?.id])

  useEffect(() => {
    chime(tidy ? 'sweep' : 'sift')
    return () => chime('unread')
  }, [])

  const Icon = tidy ? Brush : Scale
  // The closing count: what this pass did, in a line. "14 tidied: 6 tagged, 2 set aside for Thursday".
  const ways = Object.values(became).reduce<Record<string, number>>((all, one) => ({ ...all, [one]: (all[one] ?? 0) + 1 }), {})
  const aside = items ? items.filter((one) => back[one.id]).length : 0
  const summary = !items?.length ? '' : tidy
    ? `${num(items.length)} tidied${(() => { const rest = counted([[tagged.current.size, 'tagged', 'tagged'], [marked.current.size, 'marked', 'marked'], [ways['A clue'] ?? 0, 'made a clue', 'made clues'], [aside, `set aside for ${day}`, `set aside for ${day}`]]); return rest ? `: ${rest}` : '' })()}`
    : `${num(items.length)} looked at${(() => { const rest = counted([...Object.entries(ways).map(([way, n]): [number, string, string] => [n, ...(SUMMED[way] ?? [way.toLowerCase(), way.toLowerCase()])]), [later.current.size, 'back next week', 'back next week']]); return rest ? `: ${rest}` : '' })()}`
  // One next thing, on Enter: the cards due today.
  const next = due > 0 ? { said: `Review ${plural(due, 'card')}`, run: () => (onClose(), window.api.openInHome('view', 'review', ':today')) } : null
  const tags = page ? [...new Set([...tagsIn(textOf(page.body)), ...page.kept])] : []
  const why = item?.why === 'back' ? `You set this aside to come back to` : item?.why === 'untidied' ? `${ageOf(item.capturedAt)} old, and not tidied yet` : item?.why === 'longest' ? 'Waiting the longest, and not opened in a while' : null
  const deciding = settings?.weeklyReview !== false && dayjs().day() === settings?.weeklyDay
  const lead = tidy
    ? 'Make each one easy to find again: add a tag, bold the line that matters, fold the rest. Nothing to decide today.'
    : `${deciding ? 'Deciding day. ' : ''}Keep each one, act on it, or let it go. Leaving it open is fine too.`
  const kind = item ? kinds[item.id] ?? item.kind : 'note'
  const setKind = (id: string, from: string): void =>
    void changeKind('captures', id, from).then(() => window.api.captures.get(id)).then((now) => now && setKinds((all) => ({ ...all, [id]: now.kind })))

  return (
    <div data-pass role="dialog" aria-label={tidy ? 'Tidy' : 'Deciding'} tabIndex={-1} className="fixed inset-0 z-[55] isolate flex flex-col bg-background outline-none">
      {/* Held by its top as the window's title bar is; only the Close button is a button there. Set past the traffic
          lights as every full-window view's bar is (84px, the drawing window's), and level with them; in the Mac's
          full screen there are none, so the room closes up. */}
      <header data-drag-strip="" data-pass-bar className="flex h-[52px] shrink-0 items-center gap-3 pr-3 pl-[84px] text-sm [-webkit-app-region:drag] [:root[data-fullscreen]_&]:pl-4">
        <span className="flex items-center gap-1.5 rounded-full border bg-accent/40 px-2.5 py-1 font-medium">
          <Icon className="size-3.5" style={{ color: `var(--tt-color-text-${tidy ? 'green' : 'purple'})` }} />
          <Term>{tidy ? 'Tidy' : 'Decide'}</Term>
        </span>
        <span className="flex-1" />
        <Tip label="Close  Esc">
          <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose} className="[-webkit-app-region:no-drag]"><X className="size-3.5" /></Button>
        </Tip>
      </header>
      {/* What this pass asks, on a line of its own over the card: a whole sentence that wraps, never cut. */}
      {/* The ask and the count together, on the card's own edges right over it, with how far along as a line under them:
          the ask sat at the window's top in small type, the count in the far corner, and one small card floated alone in
          a window of blank paper between them (3 Dec pass). */}
      {!(items && (finished || !items.length)) && (
        <div data-pass-head className="mx-auto w-full max-w-[44rem] shrink-0 px-8 pt-[max(1.5rem,calc(18vh-52px))]">
          <div className="flex items-end gap-6">
            <p data-pass-lead className="min-w-0 flex-1 text-[1.0625rem] leading-snug text-pretty text-foreground">
              <Typed key={mode} text={lead} step={28} delay={300} within={900} />
            </p>
            {items && items.length > 0 && (
              // Each count says what it counts: today's few picked from what waited, this week's untidied, or what was set aside.
              <span data-pass-progress className="shrink-0 text-body font-semibold text-foreground tabular-nums">{num(at + 1)} <span className="font-normal text-muted-foreground">of {num(items.length)}{tidy ? (ids ? ' picked for today' : ' from this week') : ' to decide'}</span></span>
            )}
          </div>
          {items && items.length > 0 && (
            <div aria-hidden className="mt-3 h-[3px] overflow-hidden rounded-full bg-foreground/[0.08]">
              <div className="h-full w-full origin-left rounded-full transition-transform duration-300 ease-(--mf-ease)" style={{ transform: `scaleX(${(at + 1) / items.length})`, background: `var(--tt-color-text-${tidy ? 'green' : 'purple'})` }} />
            </div>
          )}
        </div>
      )}

      {/* Each capture taken with its key (K, A, D...) gives way to the next at
          once; with a click, the next one rises into its place. */}
      <AnimatePresence mode="wait" initial={false} custom={byKeys()}>
        <motion.article
          key={finished ? 'end' : item?.id ?? 'none'}
          custom={byKeys()}
          variants={TURN}
          initial={byKeys() ? false : 'from'}
          animate="here"
          exit="gone"
          transition={{ duration: 0.16, ease: EASE }}
          className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto px-8 pt-5 pb-5 [--mf-padding:0] [&_.tiptap-word-count]:hidden [&_.tiptap.ProseMirror]:text-[1.1rem] [&_.tiptap.ProseMirror]:leading-[1.65]"
        >
          {items && (finished || !items.length) ? (
            <div className="m-auto max-w-sm">
              <p className="text-title font-semibold">{!items.length ? (tidy ? 'Nothing to tidy' : 'Nothing to decide') : tidy ? 'All tidy' : 'Decided for this week'}</p>
              {summary && <p data-pass-summary className="mt-3 text-heading font-medium text-pretty text-foreground">{summary}</p>}
              <p className="mt-2 text-muted-foreground">
                <Typed step={28} delay={200} text={!items.length
                  ? tidy ? 'Everything from the last week is findable already.' : 'Nothing is set aside, and nothing has waited too long. It all keeps.'
                  : tidy ? `Everything from the last few days is findable now. Nothing was decided, and nothing needed to be.` : `What you left open stays findable. Anything you set aside comes back next ${day}.`} />
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-2">
                {next && <Button data-pass-next variant="outline" size="lg" onClick={() => (chime('tap'), next.run())}>{next.said}</Button>}
                <Button variant="ghost" size={next ? "lg" : "sm"} onClick={onClose}>Close</Button>
              </div>
            </div>
          ) : item && (
            // The one in front of you as a card, drawn as the app's sheets are (Sort this out), centred in the room.
            // The ones still to come stand under it as the edges of a pile (one edge each for the next two), so the
            // paper below reads as the rest of the pass, not as an empty window (3 Dec pass). The edges are its own
            // shadows: nothing moves, and the last one stands alone.
            <div data-pass-card data-pile={items ? Math.min(2, items.length - at - 1) : 0} className="mx-auto mb-auto w-full max-w-[40rem] rounded-xl border bg-background px-6 pt-5 pb-4"
              style={{ boxShadow: [
                ...(items && items.length - at - 1 >= 1 ? ['0 9px 0 -5px var(--background)', '0 9px 0 -4px var(--border)'] : []),
                ...(items && items.length - at - 1 >= 2 ? ['0 18px 0 -10px var(--background)', '0 18px 0 -9px var(--border)'] : []),
                'var(--mf-panel-shadow)'
              ].join(', ') }}>
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>{moment(item.capturedAt, 'dddd')}</span>
                <KindChip kind={kind} onChange={() => setKind(item.id, kind)} />
                {why && <span className="text-[var(--tt-color-text-purple)]">{why}</span>}
                {became[item.id] && <span className="rounded-full bg-accent px-2 py-0.5 text-foreground"><Rolling text={became[item.id]} by="word" /></span>}
                {tidy && back[item.id] && (
                  <button type="button" onClick={() => comeBack(item.id)} className="rounded-full border border-[color-mix(in_srgb,var(--tt-color-text-orange)_35%,transparent)] px-2 py-0.5 text-[var(--tt-color-text-orange)] hover:bg-accent">
                    <Rolling text={`Back on ${day}`} by="word" />
                  </button>
                )}
              </div>
              {/* Everything shown can be put right here, in either pass: the tags, who and where. */}
              <TagRow key={item.id} tags={tags} field={tagField} onAdd={(name) => void tag(item.id, name, true)} onRemove={(name) => void tag(item.id, name, false)} onDone={() => (tidy ? editor.current?.commands.focus() : tagField.current?.blur())} />
              <Source key={`s${item.id}-${kind}`} item={{ ...item, kind }} />
              {tidy && (
                <>
                {/* Matched against what you are trying to work out, one click; undone, it is back as it was. */}
                {!became[item.id] && <PinnedQuestions className="mb-3" onPick={(question) => {
                  const id = item.id
                  // Copied in as a clue, the capture left where it is: moving it into
                  // the question would be deciding its fate, which Tidy never does.
                  void clueInto(question, { text: editor.current?.getText() ?? '' }, () => setBecame((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id))))
                    .then((ok) => ok && setBecame((all) => ({ ...all, [id]: 'A clue' })))
                }} />}
                </>
              )}
              <div ref={words} data-private={item.private ? '' : undefined} className={tidy ? '[&_.ProseMirror]:caret-[var(--tt-color-text-green)]' : ''}>
                {page && page.id === item.id && (
                  <HaligtreeEditor
                    key={`${item.id}-${page.rev}`}
                    host={window.api}
                    shape="document"
                    tokens={TAGS}
                    readOnly={!tidy}
                    // Only when the page first opens: opened again on a new tag, the tag field keeps the keys.
                    autofocus={tidy && page.rev === 0 ? 'start' : false}
                    defaultContent={page.body ?? ''}
                    onReady={(one) => (saver.ready(one), void (editor.current = one))} onGone={(gone) => void (editor.current === gone && (editor.current = null))}
                    // Only once you have marked it: the editor tidying its own copy of old words is not an edit.
                    onChange={(doc, one) => tidy && touched.current && save(doc, one)}
                    kind="box"
                    toolbar={false}
                    slash={false}
                  />
                )}
              </div>
              {/* Deciding takes single keys, so the words are not typed into here: changing them is one plain click away. */}
              {!tidy && onOpen && (
                <Tip label="Close Decide and open the note, to change its words">
                  <Button data-pass-edit variant="ghost" size="sm" className="mt-2 -ml-3 text-foreground/85" onMouseDown={(event) => event.preventDefault()} onClick={() => (onClose(), onOpen('capture', item.id))}>
                    Edit the words
                  </Button>
                </Tip>
              )}
            </div>
          )}
        </motion.article>
      </AnimatePresence>

      {/* What can be done here, each with its key. Deciding groups its ways by what they mean, as islands: keep it,
          let it go, or later; moving on and stopping stand apart at the end. */}
      {items && !finished && items.length > 0 && (
        <footer data-pass-actions className={`flex shrink-0 flex-wrap items-end justify-center gap-x-4 gap-y-3 px-6 pt-1 pb-5 ${POP_ISLANDS}`}>
          {tidy ? (
            // In an island under its name, as Deciding's ways are: loose words here read as a draft beside them (3 Dec pass).
            <Ways title="Tidy">
              <Action label="Tag" keycap="T" tip="Add a tag; ⌫ in the empty field takes the last one off" run={() => tagField.current?.focus()} />
              {item && <Action label={back[item.id] ? `Back on ${day}` : `Come back ${day}`} keycap="C" tip={back[item.id] ? 'Set aside: it waits for deciding day. Press again to take the mark off' : `Set it aside until deciding day, ${day}, and let it go until then`} tint="orange" on={!!back[item.id]} run={() => comeBack(item.id)} />}
            </Ways>
          ) : (
            <>
              <Ways title="Keep">
                <Action label="Gem" keycap="P" tip={exitWhat('promoted')} tint="purple" run={() => decide('promoted')} />
                <Action label="Writing" keycap="W" tip={exitWhat('writing')} tint="brown" run={() => decide('writing')} />
                <Action label="Task" keycap="T" tip="Make it a task: it goes into your tasks, linked to this note. A list makes a task a line" tint="blue" run={() => decide('task')} />
                <Action label="Question" keycap="H" tip={exitWhat('question')} run={() => decide('question')} />
              </Ways>
              <Ways title="Let go">
                <Action label="Done with it" keycap="R" tip={exitWhat('resolved')} tint="green" run={() => decide('resolved')} />
                <Action label="Archive" keycap="A" tip="Kept, out of sight: find it in Archived" tint="brown" run={() => decide('archive')} />
                <Action label="Bin" keycap="⌫" keyName="Delete" tip={exitWhat('discarded')} tint="red" run={() => decide('discarded')} />
              </Ways>
              <Ways title="Later">
                {item && <Action label="Next week" keycap="C" tip="Not this week: it comes round again next week" tint="orange" run={() => nextWeek(item.id)} />}
                <Action label="Leave open" keycap="O" tip="Findable is enough: it stops asking" run={() => decide('keep')} />
              </Ways>
            </>
          )}
          {/* On the islands' own line: their buttons sit inside a hairline and 2px of room, so these drop by the same. */}
          <span className="mb-[0.1765rem] flex items-center gap-1">
            <Action label="Next" keycap="↵" keyName="Return" tip={`${tidy ? 'Tidied: on to the next' : 'On to the next'}. Back is ${vim ? 'K' : '⇧↵'}`} run={() => go(at + 1)} />
            <Action label="Done" keycap="Esc" keyName="Escape" tip={tidy ? 'Stop for now: what is left waits for next time' : 'Close'} run={onClose} />
          </span>
        </footer>
      )}
    </div>
  )
}

/** What an exit does, said in its tip. */
const exitWhat = (status: string): string => EXITS.find((one) => one.status === status)?.what ?? ''

/** A group of the deciding pass's ways, under its name, in an island: its buttons side by side on one row. */
function Ways({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <Island compact title={title} className="mt-0" name={`pass-${title}`}>
      <div data-pass-ways={title} className="flex items-center gap-0.5 p-0.5">{children}</div>
    </Island>
  )
}

/** One thing the pass can do, as a quiet button: its word, then its key, and the tip says what it does. */
function Action({ label, keycap, keyName, tip, tint, on, run }: { label: string; keycap: string; keyName?: string; tip: string; tint?: string; on?: boolean; run: () => void }): React.JSX.Element {
  return (
    <Tip label={tip}>
      <Button variant="ghost" size="sm" onMouseDown={(event) => event.preventDefault()} onClick={run} aria-pressed={on}
        className={`cursor-pointer font-medium text-foreground/85 transition-colors hover:text-[var(--tint)] ${on ? 'bg-accent text-[var(--tint)]' : ''}`}
        style={{ '--tint': tint ? `var(--tt-color-text-${tint})` : 'var(--foreground)' } as React.CSSProperties}>
        <Rolling text={label} by="word" />
        <AskKey label={keyName ?? keycap}>{keycap}</AskKey>
      </Button>
    </Tip>
  )
}

/**
 * The tags on one capture, and a field to add another with the ones you
 * already use offered as you type. Enter, Tab, a space or a comma keeps it;
 * ⌫ in the empty field takes the last one off; Escape goes back to the words.
 */
export function TagRow({ tags, field, onAdd, onRemove, onDone, autoFocus = false, bare = false }: {
  /**
   * In a row of a popover (the Calendar popover's tags row): the field wears no pill and sits flush, at the row's own
   * size, with no room kept under it; and the tags it offers are listed under it in the row's own flow, as the names an
   * event's people field offers are, never floated: a list floated inside a popover that scrolls is cut by it.
   */
  bare?: boolean
  tags: string[]
  /** Takes the keys as soon as it shows, as it does when asked for from a card. */
  autoFocus?: boolean
  field: React.RefObject<HTMLInputElement | null>
  onAdd: (tag: string) => void
  onRemove: (tag: string) => void
  onDone: () => void
}): React.JSX.Element {
  const all = useLive(haligtree.tags, [] as Awaited<ReturnType<typeof haligtree.tags>>)
  const [text, setText] = useState('')
  const [pick, setPick] = useState(0)
  const [focused, setFocused] = useState(false)
  // In a popover's row, why something typed was left out is said under the field in the row's own flow, where the
  // popover's other lines say theirs: floated, it was cut by the popover's scroller and scrolled with it.
  const [why, setWhy] = useState<string | null>(null)
  const typed = text.replace(/-+$/, '')
  // Starting with what you typed first, then containing it; most used first within each.
  const offered = typed
    ? [...all.filter((one) => one.tag.startsWith(typed)), ...all.filter((one) => !one.tag.startsWith(typed) && one.tag.includes(typed))].filter((one) => !tags.includes(one.tag)).slice(0, 6)
    : all.filter((one) => !tags.includes(one.tag)).slice(0, 6)
  useEffect(() => setPick(0), [typed])
  const keep = (name: string): void => {
    if (!isTagWord(name)) return void (name && chime('nope'))
    onAdd(name)
    setText('')
  }
  return (
    <div className={`relative flex flex-wrap items-center gap-1.5 ${bare ? 'min-w-0 flex-1 text-control' : 'mb-3 text-xs'}`}>
      {tags.map((one) => (
        <TagChip key={one} tag={one} color={all.find((other) => other.tag === one)?.color} className="group/tag">
          <button type="button" aria-label={`Take #${one} off`} onMouseDown={(event) => event.preventDefault()} onClick={() => onRemove(one)}
            className="relative after:absolute after:-inset-1 after:rounded-full shrink-0 flex size-4 items-center justify-center rounded-full text-current opacity-50 transition-opacity group-hover/tag:opacity-100 hover:bg-background">
            <X className="size-3" />
          </button>
        </TagChip>
      ))}
      {/* The "#" is drawn before the caret, never typed: a "#" typed or pasted is dropped (hash-field.tsx). */}
      <HashField
        ref={field}
        autoFocus={autoFocus}
        value={text}
        onChange={setText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={tags.length ? 'another tag' : 'add a tag'}
        aria-label="Add a tag"
        hint={bare ? setWhy : true}
        className={bare ? '' : 'rounded-full px-2 py-0.5 hover:bg-accent/50 focus-within:bg-accent/60'}
        inputClassName="field-sizing-content min-w-20"
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') {
            event.preventDefault()
            setText('')
            return onDone()
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            return setPick((n) => Math.max(0, Math.min(offered.length - 1, n + (event.key === 'ArrowDown' ? 1 : -1))))
          }
          if (event.key === 'Backspace' && !text && tags.length) return onRemove(tags[tags.length - 1])
          if (event.key === 'Enter' && !typed) {
            event.preventDefault()
            return onDone()
          }
          if (['Enter', 'Tab', ',', ' '].includes(event.key) && typed) {
            event.preventDefault()
            // Enter and Tab take the one offered; a space or a comma keeps what you typed.
            keep(['Enter', 'Tab'].includes(event.key) ? offered[pick]?.tag ?? typed : typed)
          }
        }}
      />
      {bare && why && text && <p role="status" data-tag-hint className="basis-full text-control text-muted-foreground">{why}</p>}
      {focused && offered.length > 0 && (
        <div data-tag-offers className={bare ? 'flex basis-full flex-col' : `absolute top-full left-0 z-30 mt-1 min-w-48 overflow-hidden rounded-float p-1 text-control ${FLOAT}`}>
          {offered.map((one, index) => (
            <button key={one.tag} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => keep(one.tag)}
              // One lit row: the pointer chooses once it moves, and at rest under the list it lights nothing of its own.
              onMouseMove={(event) => realMove(event) && setPick(index)}
              className={`flex min-h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left ${index === pick ? 'bg-accent' : ''}`}>
              <span className="flex-1 truncate" style={{ color: tagTint(one.tag, one.color) }}>#{one.tag}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{one.count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Who said it and where it came from, for a kind that asks (a quote, a link,
 * a word): put right in passing, as Tidy is for, saved as you type.
 */
function Source({ item }: { item: PassItem }): React.JSX.Element | null {
  const asks = asksFor(item.kind as CaptureType, item.label)
  const [who, setWho] = useState(item.attribution ?? '')
  const [where, setWhere] = useState(item.medium ?? '')
  // A kind that does not ask still shows what it already holds, so it can be put right.
  if (!asks.who && !asks.where && !item.attribution && !item.medium) return null
  const field = 'field-sizing-content min-w-28 max-w-72 rounded-md px-2 py-1 text-control hover:bg-accent focus:bg-accent'
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {(asks.who || item.attribution) && <Remembered field="attribution" value={who} placeholder={asks.who ?? 'Who'} className={field} onChange={(value) => {
        setWho(value)
        if (item.kind === 'quote' && !value.trim() && item.attribution?.trim()) return
        void haligtree.setCapture(item.id, 'attribution', value.trim() || null)
      }} onBlur={() => {
        if (item.kind === 'quote' && !who.trim() && item.attribution?.trim()) askClearWho(item.attribution.trim(), () => haligtree.setCapture(item.id, 'attribution', null), () => setWho(item.attribution ?? ''))
      }} />}
      {(asks.where || item.medium) && <Remembered field="medium" value={where} placeholder={asks.where ?? 'Where from'} className={field} onChange={(value) => {
        setWhere(value)
        void haligtree.setCapture(item.id, 'medium', value.trim() || null)
      }} />}
    </div>
  )
}

/** What kind it is, said plainly, and a click to change it: its source fields follow. */
function KindChip({ kind, onChange }: { kind: string; onChange: () => void }): React.JSX.Element {
  const type = CAPTURE_TYPES.find((one) => one.id === kind) ?? CAPTURE_TYPES[0]
  const Icon = type.icon
  return (
    <Tip label={`A ${type.label.toLowerCase()}: ${type.does.charAt(0).toLowerCase()}${type.does.slice(1)}. Click to change what kind it is`}>
      <button type="button" data-pass-kind aria-label={`Kind: ${type.label}`} onMouseDown={(event) => event.preventDefault()} onClick={onChange}
        className="flex items-center gap-1 rounded-full px-2 py-0.5 text-foreground/85 transition-colors hover:bg-accent hover:text-foreground">
        <Icon className="size-3.5" style={{ color: type.tint }} />
        <Rolling text={type.label} by="word" />
      </button>
    </Tip>
  )
}
