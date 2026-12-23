import { useEffect, useState } from 'react'
import { keySaid, readLayout, shifted, stepOf } from '../../../main/key-press'
import { SHORTCUTS, TYPED } from './shortcuts'

/**
 * Keys you have changed. Every key is still handled where it works, under its
 * own default; this layer sits in front of all of them in every window. A key
 * you moved somewhere new is caught first and pressed again as its default,
 * so nothing else has to know, and the default itself, moved or cleared,
 * stops doing anything.
 *
 * Saved in settings as { default keys: your keys, or null for none }.
 */
type KeyChanges = Record<string, string | null>

let changes: KeyChanges = {}
const told = new Set<() => void>()
const load = (): void =>
  void (window.api.haligtree<{ keys?: KeyChanges }>('settings')).then((settings) => {
    const next = settings.keys ?? {}
    if (JSON.stringify(next) === JSON.stringify(changes)) return
    changes = next
    told.forEach((tell) => tell())
  })

/** The keys you press for something, given the keys it was made with: '' when you cleared it. */
export const keyFor = (keys: string): string => (keys in changes ? (changes[keys] ?? '') : keys)

/** A tip's label with its keys ("Settings  ⌘,") as you press them now. */
export function withKeys(label: string): string {
  const at = label.lastIndexOf('  ')
  if (at < 0) return label
  const now = keyFor(label.slice(at + 2))
  return now ? label.slice(0, at + 2) + now : label.slice(0, at)
}

/** Every change, kept fresh: for whatever draws keys. */
export function useKeyChanges(): KeyChanges {
  const [, redraw] = useState(0)
  useEffect(() => {
    const tell = (): void => redraw((n) => n + 1)
    told.add(tell)
    return () => void told.delete(tell)
  }, [])
  return changes
}

/** Resolves once the Mac has been asked for the new keys, so what it said of them can be read. */
export const saveKeys = (next: KeyChanges): Promise<unknown> => {
  changes = next
  told.forEach((tell) => tell())
  return window.api.haligtree('settings:set', { keys: next })
}

/**
 * Keys that stay as they are. Some do their job by being the key (Esc, ↵, the arrows, a task's !alert, what is typed in
 * a note: / @ [[ or Vim's > >), some are held for a click (⌥, ⇧⌥), some stand for a run (1 to 4, ⌘1 to ⌘9), some are
 * the Mac's own in every app (⌘W, ⌘C, ⌘A), ⌘, ⌘O and ⌘Q are taken before the page sees them, and the editor's own
 * formatting keys are kept so writing always behaves the same.
 */
export const fixed = (keys: string): boolean =>
  /Esc|↵|←|→|↑|↓|Space|⇥|⌫/.test(keys) || /^[⌃⌥⇧⌘]+$/.test(keys) || /^⌥⌘\d$/.test(keys) ||
  ['⌘,', '⌘O', '⌘Q', '⌘W', '⌘A', '⌘C', '⌘X', '⌘V', '⌘Z', '⇧⌘Z', '⌘1', '1', '⌘B', '⌘I', '⌘U', '⇧⌘S', '⌥⌘T', '+'].includes(keys) ||
  // Words typed in a task ("!alert") or read by quick capture, and characters typed in a note: not keys to press.
  keys.startsWith('!') || SHORTCUTS.some((one) => one.keys === keys && (TYPED.includes(one.group) || (one.where === 'In a note' && !/[⌃⌥⇧⌘]/.test(keys))))

/** Each changeable default, once, with every place it works. */
export const KEYED = [...new Set(SHORTCUTS.map((one) => one.keys))]

/**
 * Keys that now do two different things: your key landing on another one's,
 * yours or a default still in place. Keyed by the shared keys.
 */
export function clashes(list: KeyChanges = changes): Map<string, string[]> {
  const by = new Map<string, string[]>()
  for (const keys of KEYED) {
    const now = keys in list ? list[keys] : keys
    if (now) (by.get(now) ?? by.set(now, []).get(now)!).push(keys)
  }
  return new Map([...by].filter(([, all]) => all.length > 1))
}

/**
 * Two shortcuts on the same keys, set right by a swap: the one still on its own keys takes the ones the moved one left.
 * Null when that would only make another clash, or nothing was left to take (both moved there and their own are in use).
 */
export function swapped(one: string, other: string, list: KeyChanges = changes): KeyChanges | null {
  const [moved, stays] = one in list ? [one, other] : [other, one]
  if (!(moved in list) || fixed(stays)) return null
  const next = { ...list, [stays]: moved }
  return (clashes(next).get(moved)?.length ?? 0) > 1 ? null : next
}

// --- reading a key press ------------------------------------------------------

export { isKey, keySaid, zoomOf } from '../../../main/key-press'

/** How a key whose name is a word, or that is drawn another way, is written. */
const NAMED: Record<string, string> = {
  '-': '−', '=': '+', Enter: '↵', Escape: 'Esc', Tab: '⇥', ' ': 'Space', Backspace: '⌫', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→'
}

/**
 * A key press, written the way the list writes keys: ⌃⌥⇧⌘ then the key as this keyboard marks it. ? and # are their
 * own keys, ⇧ included; null for a modifier on its own.
 */
export function comboOf(event: KeyboardEvent): string | null {
  const said = keySaid(event)
  const key = NAMED[said] ?? (said.length === 1 ? said.toUpperCase() : '')
  return key && `${event.ctrlKey ? '⌃' : ''}${event.altKey ? '⌥' : ''}${shifted(event) ? '⇧' : ''}${event.metaKey ? '⌘' : ''}${key}` || null
}

/** Each sign and named key as a US keyboard sends it, so every listener knows it. */
const CODES: Record<string, [code: string, key: string, shift?: boolean]> = {
  '.': ['Period', '.'], ',': ['Comma', ','], '/': ['Slash', '/'], '[': ['BracketLeft', '['], ']': ['BracketRight', ']'], '\\': ['Backslash', '\\'], ';': ['Semicolon', ';'],
  "'": ['Quote', "'"], '`': ['Backquote', '`'], '−': ['Minus', '-'], '+': ['Equal', '='], '?': ['Slash', '?', true], '#': ['Digit3', '#', true],
  Space: ['Space', ' '], ...Object.fromEntries(Object.entries(NAMED).filter(([key]) => key.length > 1).map(([key, glyph]) => [glyph, [key, key]]))
}

/** One step of keys as the event it stands for, for pressing it again. */
function eventFor(step: string): KeyboardEventInit {
  const base = step.replace(/^[⌃⌥⇧⌘]+/, '') || step
  const mods = step.slice(0, step.length - base.length)
  const shift = mods.includes('⇧')
  const [code, key, shifted] = /^[A-Z]$/.test(base) ? [`Key${base}`, shift ? base : base.toLowerCase()] : /^\d$/.test(base) ? [`Digit${base}`, base] : (CODES[base] ?? [base, base])
  return { key, code, ctrlKey: mods.includes('⌃'), altKey: mods.includes('⌥'), shiftKey: shift || !!shifted, metaKey: mods.includes('⌘'), bubbles: true, cancelable: true, composed: true }
}

// --- the layer in front -------------------------------------------------------

/**
 * While Settings listens for a new key, every key goes to it alone, before
 * anything else in the window can act on it: ⌘K is recorded, not obeyed.
 */
let listening: ((event: KeyboardEvent) => void) | null = null
export const listen = (to: typeof listening): void => void (listening = to)

/** The caret stands in words: a field, or the editor in any of Vim's modes. */
const inWords = (): boolean => {
  const active = document.activeElement as HTMLElement | null
  return !!active && (active.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName))
}
/** Writing words, where a plain letter is a letter: fields, and the editor outside vim's normal mode. */
export const writing = (): boolean => inWords() && document.activeElement!.closest('[data-vim-mode]')?.getAttribute('data-vim-mode') !== 'normal'

/** Back (-1), Forward (1) or neither: ⌘[ and ⌘], and ⌘← and ⌘→ while the caret is in no words. */
export const wayOf = (event: KeyboardEvent): -1 | 0 | 1 => stepOf(event, inWords())

let pressing = false
let first = ''
let firstAt = 0

function onKey(event: KeyboardEvent): void {
  if (listening && !pressing) return void (event.preventDefault(), event.stopImmediatePropagation(), listening(event))
  if (pressing || !Object.keys(changes).length) return
  const combo = comboOf(event)
  if (!combo) return
  // Plain keys while writing are words: neither moved nor stopped.
  if (!/[⌃⌥⌘]/.test(combo) && writing()) return void (first = '')
  const yours = new Map(Object.entries(changes).filter(([, now]) => now).map(([was, now]) => [now as string, was]))
  const before = first
  const two = before && Date.now() - firstAt < 1500 ? `${before} ${combo}` : ''
  const take = (): void => (event.preventDefault(), event.stopImmediatePropagation(), void (first = ''))
  const press = (was: string, seen = ''): void => {
    const steps = was.split(' ')
    // The first of two keys the page already had, when it is the same one.
    if (seen && steps.length > 1 && steps[0] === seen) steps.shift()
    pressing = true
    try {
      for (const step of steps) (event.target ?? window).dispatchEvent(new KeyboardEvent('keydown', eventFor(step)))
    } finally {
      pressing = false
    }
  }
  if (two && yours.has(two)) return (take(), press(yours.get(two)!, before))
  // Two keys you moved (G I): the second stops, and a key that means nothing
  // goes in its place, so the page is not left waiting after its G.
  if (two && two in changes) return (take(), press('Unidentified'))
  // The second of two keys still as made (G I) is theirs, whatever I alone now is.
  if (two && KEYED.includes(two)) return void (first = '')
  if (yours.has(combo)) return (take(), press(yours.get(combo)!))
  if (combo in changes && !fixed(combo)) return take()
  first = combo
  firstAt = Date.now()
}

// Installed once per window, ahead of every other key listener.
if (typeof window !== 'undefined' && 'api' in window) {
  window.addEventListener('keydown', onKey, true)
  // What each key types on this keyboard, read again as the window comes to the front: a person switches keyboards.
  const { keyboard } = navigator as { keyboard?: { getLayoutMap: () => Promise<ReadonlyMap<string, string>> } }
  // Main is told too, for the shortcuts heard in every app. Not told by the system, a key goes by its place.
  const read = (): void => void keyboard?.getLayoutMap().then((map) => (readLayout(map), void window.api.haligtree('keys:layout', [...map])), () => readLayout(null))
  read()
  window.addEventListener('focus', read)
  load()
  window.api.captures.onChange(load)
}
