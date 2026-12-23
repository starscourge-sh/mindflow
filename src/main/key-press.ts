/**
 * Which key a person pressed, on any keyboard: the one place that reads a key, for the windows (through lib/keys.ts)
 * and for main's own `before-input-event`.
 *
 * The character the keyboard typed is asked first, so ⌘Z is the key marked Z on a German keyboard and A the one marked A
 * on a French one. The key's place on a US keyboard answers only for a character the app has no key for: a Russian or
 * Greek letter, what ⌥ makes of a letter (∫), the & and é a French keyboard's number row types, and with ⌘, ⌥ or ⌃ held
 * an accent (⌘ü), where nobody is writing a word.
 */
export type Press = { key: string; code: string } & (
  | { metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey: boolean }
  | { meta: boolean; control: boolean; alt: boolean; shift: boolean }
)
const held = (event: Press): { meta: boolean; ctrl: boolean; alt: boolean; shift: boolean } =>
  'metaKey' in event
    ? { meta: event.metaKey, ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey }
    : { meta: event.meta, ctrl: event.control, alt: event.alt, shift: event.shift }

const SIGNS: Record<string, string> = {
  Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`',
  BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Space: ' '
}
/** What a US keyboard types with the key in this place. */
const placeOf = (code: string): string => /^(?:Key|Digit|Numpad)([A-Z\d])$/.exec(code)?.[1].toLowerCase() ?? SIGNS[code] ?? ''
/** A character the app's own keys are named with; ⌘ and a sign that is none of these (⌘# on a German keyboard) goes by its place. */
const named = (character: string | undefined): character is string => !!character && /^[a-z\d,./\\;[\]=+?-]$/.test(character)

/** What this keyboard types with each key alone (lib/keys.ts asks the system). Only ⌥ needs it: ⌥Z types “Ω” wherever Z is. */
let layout: ReadonlyMap<string, string> | null = null
export const readLayout = (map: ReadonlyMap<string, string> | null): void => void (layout = map)

/** The key by itself, in small letters. */
function read(event: Press): string {
  if (event.key.length > 1 && event.key !== 'Dead') return event.key
  const { meta, ctrl, alt, shift } = held(event)
  const typed = event.key.toLowerCase()
  if (/^[a-z\d]$/.test(typed)) return typed
  const place = placeOf(event.code)
  const own = layout?.get(event.code)?.toLowerCase()
  const byCharacter = alt ? false : meta || ctrl ? named(typed)
    // On its own, a sign or an accent is itself; the number row is its numbers, whatever it types without ⇧.
    : /^[\p{ASCII}\p{Script=Latin}]$/u.test(typed) && (shift || !/\d/.test(place))
  const key = byCharacter ? typed : (alt && named(own) ? own : place) || typed
  // ⇧ with the / key is ?, whether or not ⌘ let the keyboard say so.
  return shift && key === '/' && place === '/' ? '?' : key
}

/** The key by itself: a letter (a capital with ⇧), a digit, a sign, or its name (Enter, ArrowUp). For looking a key up; `isKey` asks for one. */
export const keySaid = (event: Press): string => {
  const key = read(event)
  return key.length === 1 && held(event).shift ? key.toUpperCase() : key
}

/** ⇧ as part of the press, not only what this keyboard needs to type the sign: ? and + on most, 1 on a French one, / on a German one. */
export function shifted(event: Press): boolean {
  const { meta, ctrl, alt, shift } = held(event)
  const key = read(event)
  if (!shift || /^[+=?]$/.test(key)) return false
  if (/^\d$/.test(key)) return meta || ctrl || alt || event.key !== key
  return key.length > 1 || /[a-z ]/.test(key) || placeOf(event.code) === key
}

const GLYPHS: Record<string, string> = {
  '−': '-', '↵': 'Enter', Esc: 'Escape', '⇥': 'Tab', Space: ' ', '⌫': 'Backspace', '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight'
}

/** Whether this is one of these keys, each written as the list of keys writes it (lib/shortcuts.ts): '⇧⌘M', 'J', '⌘−'. */
export function isKey(event: Press, ...keys: string[]): boolean {
  const { meta, ctrl, alt } = held(event)
  return keys.some((one) => {
    const base = one.replace(/^[⌃⌥⇧⌘]+(?=.)/, '')
    const mods = one.slice(0, one.length - base.length)
    const wanted = GLYPHS[base] ?? (base.length === 1 ? base.toLowerCase() : base)
    if (meta !== mods.includes('⌘') || ctrl !== mods.includes('⌃')) return false
    // A sign typed on its own is that sign, whatever it took: @ is ⌥L on a German keyboard, ! sits on a French one's 8.
    if (!mods && event.key === wanted && !/[a-z\d ]/i.test(wanted)) return true
    const key = read(event)
    return alt === mods.includes('⌥') && shifted(event) === mods.includes('⇧') && (key === wanted || (wanted === '+' && key === '='))
  })
}

/**
 * Back (-1), Forward (1) or neither. ⌘[ and ⌘] need ⌥ on most European keyboards, so ⌘← and ⌘→ do it too, as in a
 * browser: never where there are words, whose line ends those are.
 */
export const stepOf = (event: Press, inWords: boolean): -1 | 0 | 1 =>
  isKey(event, '⌘[') || (!inWords && isKey(event, '⌘←')) ? -1 : isKey(event, '⌘]') || (!inWords && isKey(event, '⌘→')) ? 1 : 0

/** Bigger (1), smaller (-1), back to its own size (0), or none of them. */
export const zoomOf = (event: Press): 1 | 0 | -1 | null => (isKey(event, '⌘+') ? 1 : isKey(event, '⌘−') ? -1 : isKey(event, '⌘0') ? 0 : null)

/**
 * The keys held back while the welcome runs: the side panel and its tabs, search,
 * a new note, back and forward, the source, Settings, focus and the window's size.
 * Typing, copying, pasting, undo, ⌘↵ and Esc are left alone, and in the box ⌘1
 * to ⌘9 still choose a kind.
 */
export function heldInWelcome(event: Press, box: boolean): boolean {
  const { meta, ctrl, alt, shift } = held(event)
  const key = read(event)
  if (meta && !ctrl && !alt) {
    if (shift) return ['y', 'r', 'd', 'f', 'c', 'k'].includes(key)
    if (/^[1-9]$/.test(key)) return !box
    return ['\\', 'k', 'p', 'n', '[', ']', 'e', 'f', ',', 'l', 'j', 'g', 't', 'w', 'm', 'h'].includes(key) || (!box && key === 'b')
  }
  // ⌃L picks the kind of what you are writing in the box: yours to use in the welcome too.
  return ctrl && !meta && (/^[0-9]$/.test(key) || ['j', 'k', 'f'].includes(key) || (!box && key === 'l'))
}

/** The same keys by the name a US keyboard gives their place, which is how the Mac takes a shortcut heard in every app. */
export function byPlace(keys: string): string {
  const base = keys.replace(/^[⌃⌥⇧⌘]+(?=.)/, '')
  const wanted = (GLYPHS[base] ?? base).toLowerCase()
  const keyOf = (sign: string): string => [...(layout ?? [])].find(([, typed]) => typed.toLowerCase() === sign)?.[0] ?? ''
  // “+” is the = key where + has none of its own.
  const place = placeOf(keyOf(wanted) || (wanted === '+' ? keyOf('=') : ''))
  return place && place !== wanted ? keys.slice(0, keys.length - base.length) + (place === '-' ? '−' : place.toUpperCase()) : keys
}
