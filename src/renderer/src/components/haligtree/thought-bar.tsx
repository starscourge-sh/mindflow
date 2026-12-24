import { dropLines, keepLines } from '@/lib/clue-lines'
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { useLive, haligtree, when, whenInLine, type Gloss } from '@/lib/haligtree'
import { Kbd, Pressed, Rolling, Tip, guarded, quietly, toast } from './ui'
import { ShowMore, useShowMore } from './show-more'
import { glossAsked, keepGloss, openGloss, putBack, useGlossKey } from './gloss-line'
import { PlainField, type PlainHandle } from './presets'
import { tellTyped } from '@/lib/same-words'
import { ArrowUp, X as Cancel, History } from '@/components/ui/icons'
import { BlurEdge, useDockRoom } from './blur-edge'
import { num } from '../../../../main/dates'

// Which items have a composer on screen, so their details panel drops its own
// add-field rather than offering the same thing twice.
const shown = new Map<string, number>()
const heard = new Set<() => void>()
/** Words begun here and not kept yet, by what they are about, while Haligtree is open. */
const begun = new Map<string, string>()
const tell = (): void => heard.forEach((one) => one())
/** Whether a composer for this item is on screen. */
export const useComposed = (id: string): boolean =>
  useSyncExternalStore((one) => (heard.add(one), () => void heard.delete(one)), () => (shown.get(id) ?? 0) > 0)

/**
 * The field for a thought, pinned under the page like a chat's: Enter keeps
 * what you wrote as a dated gloss (or, on a question, a clue). Its clock, or
 * ↑ in the empty field, opens what you wrote before, newest at the foot and
 * dated; click one to put its words right. ; and ⌘; bring the caret here.
 * Opaque, since nothing in the main window can blur what is under it.
 */
export function ThoughtBar({ id, clue = false, className }: {
  id: string
  /** A question's: what it keeps is a clue. */
  clue?: boolean
  className?: string
}): React.JSX.Element {
  const glosses = useLive(() => haligtree.glosses(id), [] as Gloss[], [id])
  // The newest twenty, oldest of them first; earlier ones a press away above them.
  const few = useShowMore(glosses, 20, id)
  const past = [...few.shown].reverse()
  const [words, setWords] = useState('')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Gloss | null>(null)
  const field = useRef<PlainHandle>(null)
  const root = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const name = clue ? 'clue' : 'thought'

  useGlossKey(id)
  useEffect(() => {
    shown.set(id, (shown.get(id) ?? 0) + 1)
    tell()
    return () => {
      shown.set(id, (shown.get(id) ?? 1) - 1)
      tell()
    }
  }, [id])
  // What you had begun on this one is there again: going to the next note and back lost it.
  useEffect(() => (setWords(begun.get(id) ?? ''), setEditing(null), setOpen(false)), [id])
  // ; or ⌘;: the caret here, unless something held over the page (Read) has the keys.
  useEffect(() => {
    const onOpen = (event: Event): void => {
      if ((event as CustomEvent<string>).detail !== id) return
      const over = [...document.querySelectorAll('[role="dialog"]')].at(-1)
      if (over && !over.contains(root.current)) return
      if (!root.current?.querySelector('[data-plain-field]')?.contains(document.activeElement)) chime('tap')
      field.current?.focus()
    }
    window.addEventListener('haligtree:gloss', onOpen)
    if (glossAsked(id)) openGloss(id)
    return () => window.removeEventListener('haligtree:gloss', onOpen)
  }, [id])
  // Opened, the newest is in view at the foot, as a chat opens.
  useLayoutEffect(() => {
    if (open && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [open, glosses.length])
  // Earlier ones shown above: the lines you were reading stay where they were.
  const before = useRef<number | null>(null)
  useLayoutEffect(() => {
    const box = list.current
    if (box && before.current !== null) box.scrollTop += box.scrollHeight - before.current
    before.current = null
  }, [past.length])
  const showEarlier = (): void => {
    before.current = list.current?.scrollHeight ?? null
    few.onMore()
  }

  const ready = words.trim().length > 0
  const stopEditing = (): void => (setEditing(null), setWords(begun.get(id) ?? ''))
  const keep = (): void => {
    const text = words.trim()
    if (!text) return
    tellTyped('captures', id, field.current?.typed() ?? '')
    if (!editing) begun.delete(id)
    setWords(begun.get(id) ?? '')
    if (editing) {
      const was = editing
      setEditing(null)
      if (text === was.body) return
      const saving = haligtree.editGloss(was.id, text)
      void saving.then((done) => done && chime('noted'))
      // The new words show in place; ⌘Z puts the old ones back.
      quietly(guarded([{ type: 'gloss', id: was.id }], () => void haligtree.editGloss(was.id, was.body), saving))
      return
    }
    const back = (): void => putBack(field, setWords, text)
    // The count beside the field goes up: that says it was kept, so no notice (the user: "the count looks like it is enough information").
    if (!clue) return void keepGloss(id, text, back, true)
    // Written as a list: a clue a line, with one Undo.
    void keepLines(id, text).then((many) => {
      if (many) return (chime('clue'), toast(`${num(many.length)} clues, a line each`, () => (void dropLines(many), back())))
      void haligtree.addClue(id, text).then((made) => {
        chime('clue')
        // One clue: the count says it, as for a thought. ⌘Z still takes it back.
        quietly(made ? () => (void haligtree.dropClue(made), back()) : undefined)
      })
    })
  }
  const toggle = (): void => {
    if (!past.length) return chime('nope')
    chime(open ? 'fold' : 'slide')
    setOpen(!open)
  }
  const edit = (one: Gloss): void => {
    chime('tap')
    setEditing(one)
    setWords(one.body)
    requestAnimationFrame(() => {
      const box = field.current
      if (!box) return
      box.focus()
      box.setSelectionRange(box.value.length, box.value.length)
    })
  }

  return (
    <div
      ref={root}
      data-gloss
      data-composer
      onClick={(event) => event.stopPropagation()}
      className={cn('mf-composer relative z-10 mx-auto w-full max-w-[40rem] text-control', className)}
    >
      {/* At rest it lies flat and quiet, a place for a thought for later, never the page's own place to write (25 Nov, the
          owner on a gem's page: where do I start writing?); taken, it lifts with its shadow. */}
      <div className="group/composer overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-none transition-[border-color,box-shadow] duration-150 focus-within:border-foreground/25 focus-within:shadow-[0_1px_2px_color-mix(in_oklab,var(--mf-shadow-ink)_6%,transparent),0_8px_24px_-10px_color-mix(in_oklab,var(--mf-shadow-ink)_25%,transparent)]">
        {open && past.length > 0 && (
          <ol ref={list} aria-label={clue ? 'Clues so far' : 'Thoughts so far'} className="max-h-[min(18rem,40vh)] overflow-y-auto border-b px-2 py-2">
            {glosses.length > 20 && <li><ShowMore total={glosses.length} shown={past.length} few={20} onMore={showEarlier} onFewer={few.onFewer} /></li>}
            {past.map((one) => (
              <li key={one.id}>
                <button
                  type="button"
                  onClick={() => edit(one)}
                  className={cn('flex w-full flex-col items-start gap-0.5 rounded-lg px-2.5 py-1.5 text-left hover:bg-accent', editing?.id === one.id && 'bg-accent')}
                >
                  <span className="private-text w-full whitespace-pre-line wrap-break-word text-foreground">{one.body}</span>
                  <span className="text-meta text-muted-foreground tabular-nums">{when(one.createdAt)}{one.author === 'ai' ? ' · written by AI' : ''}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        {editing && (
          <div className="flex items-center gap-2 px-3.5 pt-2 text-meta text-muted-foreground">
            <span className="min-w-0 flex-1 truncate">Rewording your {name} from {whenInLine(editing.createdAt)}</span>
            <Tip label={<span className="flex items-center gap-2">Leave it as it was<Kbd>Esc</Kbd></span>}>
              <button type="button" aria-label="Stop rewording" onClick={() => (chime('fold'), stopEditing())} className="relative after:absolute after:-inset-1 after:rounded-full shrink-0 flex size-5 items-center justify-center rounded-md hover:bg-accent hover:text-foreground">
                <Cancel className="size-3" />
              </button>
            </Tip>
          </div>
        )}
        <div onClick={() => field.current?.focus()} className="flex cursor-text items-end gap-1.5 py-2 pr-2 pl-2">
          <Tip label={past.length ? (open ? `Hide your ${name}s` : `Your ${name}s so far`) : `No ${name}s yet`}>
            <button
              type="button"
              aria-label={clue ? 'Clues so far' : 'Thoughts so far'}
              aria-expanded={open}
              onClick={(event) => (event.stopPropagation(), toggle())}
              className={cn('mb-0.5 flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-meta text-muted-foreground hover:bg-accent hover:text-foreground', open && 'bg-accent text-foreground')}
            >
              <History className={cn('size-3.5', !past.length && 'opacity-50')} />
              {past.length > 0 && <Rolling text={glosses.length} className="tabular-nums" />}
            </button>
          </Tip>
          <PlainField
            handle={field}
            value={words}
            vimStart="insert"
            placeholder={editing ? `Reword your ${name}` : clue ? 'Add a clue…' : 'A thought for later…'}
            label={clue ? 'Add a clue' : 'Add a thought'}
            onChange={(text) => (editing || (text ? begun.set(id, text) : begun.delete(id)), setWords(text))}
            onKey={(event) => {
              event.stopPropagation()
              if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
                event.preventDefault()
                keep()
              }
              // ↑ in an empty field: what you wrote before.
              else if (event.key === 'ArrowUp' && !words && !open && past.length) {
                event.preventDefault()
                chime('slide')
                setOpen(true)
              } else if (event.key === 'Escape') {
                event.preventDefault()
                chime('fold')
                if (editing) return stopEditing()
                if (open) return setOpen(false)
                begun.delete(id)
                setWords('')
                field.current?.blur()
              }
            }}
            className={cn(ready && 'private-text', 'max-h-40 min-h-7 min-w-0 flex-1 self-center overflow-y-auto py-1 pl-1 text-control text-foreground')}
          />
          {!ready && <span className="mb-1.5 flex shrink-0 group-focus-within/composer:hidden"><Pressed keys=";" /></span>}
          <Tip label={<span className="flex items-center gap-2">{editing ? 'Keep the new words' : clue ? 'Keep the clue' : 'Keep it'}<Kbd>↵</Kbd></span>}>
            <button
              type="button"
              aria-label={clue ? 'Keep clue' : 'Keep thought'}
              disabled={!ready}
              onClick={(event) => (event.stopPropagation(), keep())}
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full transition-colors duration-150 active:scale-95',
                ready ? 'bg-foreground text-background hover:bg-foreground/85' : 'bg-muted text-muted-foreground/60'
              )}
            >
              <ArrowUp className="size-3.5" />
            </button>
          </Tip>
        </div>
      </div>
    </div>
  )
}

/**
 * Where the composer sits under an open note: at the foot of its column, floated over the words' foot, which blurs
 * out under it (BlurEdge), the words keeping room after their last line to scroll clear of it (main.css
 * [data-docked]). In a narrow pane, where the whole pane scrolls, it holds to the bottom of the view.
 */
export function ThoughtDock({ id, clue, hidden }: { id: string; clue?: boolean; hidden?: boolean }): React.JSX.Element | null {
  const bar = useRef<HTMLDivElement>(null)
  // Switched off in Settings (“A thought for later”, or by the “Notes first” look): the note is the page alone. A
  // question's clue bar stays: clues are what a question is for.
  const barOn = useLive(haligtree.settings, null)?.thoughtBar !== false
  const off = !clue && !barOn
  useDockRoom(bar, !hidden && !off)
  if (hidden || off) return null
  return (
    // A press on the dock's own bare edge (the room round the composer) is a press on nothing: the keys stay where
    // they are. Left to the browser it took them from the note to the page, and the next words typed went nowhere.
    <div ref={bar} data-thought-dock className="sticky bottom-0 z-10 shrink-0 px-4 pt-2 pb-3" onMouseDown={(event) => void (event.target === event.currentTarget && event.preventDefault())}>
      <BlurEdge bar />
      <ThoughtBar id={id} clue={clue} />
    </div>
  )
}
