import { useEffect, useRef } from 'react'
import { still } from '@/lib/motion'
import { useFocusWhenShown } from '@/lib/reads-in'
import { whenTaken } from '@/lib/field-left'

/**
 * Every word picked, the caret at the start: picked forwards, a long name in a one-line field showed its end, its start
 * out of sight (the owner, 18 Dec: "ams post plan Implementation").
 */
const pickAll = (el: HTMLInputElement): void => el.setSelectionRange(0, el.value.length, 'backward')
/** A name is one line: a line break pasted into a field that wraps is a space. */
const oneLine = (words: string): string => words.replace(/\s*\n\s*/g, ' ').trim()

/**
 * A name typed where the thing lives, as Finder names a new folder: the field
 * stands in the row or tile in that row's own type, its words picked so typing
 * replaces them. Enter keeps, a click away keeps, Esc leaves it as it was
 * (null). Answers once. Writing's folders and groups, the sidebar's folders,
 * Review's decks and Settings' books all name things with this one field.
 */
export function NameInPlace({ initial = '', suggested, placeholder, label, onDone, className, onInput, keepWithin, wrap = false, ...rest }: {
  initial?: string
  /** A better first name, arrived while the field is open: taken only if nothing has been typed; Esc still keeps `initial`. */
  suggested?: string | null
  placeholder: string
  label: string
  /** The words on Enter or a click away (maybe empty), null on Esc. */
  onDone: (words: string | null) => void
  className?: string
  /**
   * Focus taken by something matching this (the menu the field stands in, as the menu moves its focus about) is
   * given straight back, caret and words as they were: only a press or a key elsewhere ends the name.
   */
  keepWithin?: string
  /**
   * The words wrap over as many lines as they need, where a long name stands on two lines: a one-line field scrolled
   * a task's two-line name to its end, its start out of sight (the owner, 18 Dec: "is the rename ui premium and sleek").
   * ↵ still keeps the words; no line break is typed.
   */
  wrap?: boolean
} & Omit<React.ComponentProps<'input'>, 'onBlur' | 'onKeyDown' | 'defaultValue' | 'onFocus'>): React.JSX.Element {
  const settled = useRef(false)
  const field = useRef<HTMLInputElement>(null)
  // A key pressed in the field: from then the words are yours, and a suggestion arriving late is dropped, even if what
  // you typed reads as `initial` again.
  const touched = useRef(false)
  useEffect(() => {
    const el = field.current
    if (!el || !suggested || touched.current || settled.current || el.value !== initial) return
    el.value = suggested
    pickAll(el)
    if (!still()) el.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 220, easing: 'ease-in-out' })
  }, [suggested]) // eslint-disable-line react-hooks/exhaustive-deps
  // On a page still unseen as it is drawn, its autoFocus comes to nothing: it takes the focus once the page is on show.
  useFocusWhenShown(() => field.current?.focus(), () => document.activeElement === field.current, !settled.current)
  // Given back its focus (keepWithin): its words are not picked again, the caret goes back where it was.
  const back = useRef(false)
  const done = (words: string | null): void => {
    if (settled.current) return
    settled.current = true
    onDone(words)
  }
  const Field = (wrap ? 'textarea' : 'input') as 'input'
  return (
    <Field
      ref={whenTaken((el) => done(oneLine(el.value)), field)}
      {...(wrap ? { rows: 1 } : {})}
      autoFocus
      data-name-in-place
      defaultValue={initial}
      aria-label={label}
      placeholder={placeholder}
      onFocus={(event) => (back.current ? (back.current = false) : pickAll(event.currentTarget))}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      onInput={(event) => ((touched.current = true), onInput?.(event))}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Enter') (event.preventDefault(), done(oneLine(event.currentTarget.value)))
        if (event.key === 'Escape') (event.preventDefault(), done(null))
      }}
      onBlur={(event) => {
        const to = event.relatedTarget
        const el = event.currentTarget
        if (keepWithin && to instanceof Element && to.closest(keepWithin) && !to.matches('input, textarea, [contenteditable="true"]') && !settled.current) {
          const [from, end] = [el.selectionStart, el.selectionEnd]
          back.current = true
          el.focus({ preventScroll: true })
          if (from !== null && end !== null) el.setSelectionRange(from, end)
          return
        }
        done(oneLine(el.value))
      }}
      className={className}
      {...rest}
    />
  )
}

/** On a menu while one of its rows is a name being typed: the rows under the pointer never take the focus from the name. */
export const NAMING_MENU = 'mf-naming-menu'

/**
 * A menu's "New …" row turned into the new thing's name where it was chosen, as Finder names a new folder: its mark,
 * then the field in the menu's own type. Enter or a click away makes it (`onMake`), Esc leaves it unmade; either way
 * `onDone` puts the row back. The menu holds open while it is typed: its content wears NAMING_MENU and keeps Esc for
 * the name (onEscapeKeyDown prevented). The sidebar's "New book…" and the deck picker's "New deck…" name things here,
 * never in a box with a title over a field.
 */
export function NameInMenu({ mark, placeholder, label, onMake, onDone, ...rest }: {
  mark: React.ReactNode
  placeholder: string
  label: string
  onMake: (words: string) => void
  onDone: () => void
} & React.ComponentProps<'span'>): React.JSX.Element {
  const made = useRef(false)
  const row = useRef<HTMLSpanElement>(null)
  const make = (words: string): void => {
    if (made.current || !words) return
    made.current = true
    onMake(words)
  }
  // The menu shut by a press outside it: what was typed is kept, as a click away keeps a name anywhere (a dev build's
  // practice unmount finds the field empty and makes nothing).
  useEffect(() => () => make(row.current?.querySelector('input')?.value.trim() ?? ''), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span ref={row} data-name-in-menu data-takes-keys className="flex items-center gap-2 rounded-sm px-2 py-1.5" {...rest}>
      {mark}
      <NameInPlace placeholder={placeholder} label={label} keepWithin='[role="menu"]'
        className="-mx-1 min-w-0 flex-1 rounded-[4px] bg-transparent px-1 text-control text-foreground outline-none ring-1 ring-ring/45 placeholder:text-muted-foreground"
        onDone={(words) => {
          // Esc (or nothing typed) is an answer too: the row going away after it makes nothing.
          if (words) make(words)
          else made.current = true
          onDone()
        }} />
    </span>
  )
}
