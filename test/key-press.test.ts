// Run with: node --test test/key-press.test.ts
// The keys as people in Europe and Russia press them (22 Dec): on a French Mac ⌘− made the app bigger, on a German one
// it opened the list of shortcuts, and ⌘[ could not be pressed at all on either. Each press below is what that Mac's
// keyboard sends: the character it types, and the place of the key on a US one.
import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { byPlace, heldInWelcome, isKey, keySaid, readLayout, stepOf, zoomOf } from '../src/main/key-press.ts'

const press = (held: string, key: string, code: string) => ({ key, code, metaKey: held.includes('⌘'), ctrlKey: held.includes('⌃'), altKey: held.includes('⌥'), shiftKey: held.includes('⇧') })
/** The same press as main hears it (`before-input-event`). */
const inMain = (one: ReturnType<typeof press>) => ({ key: one.key, code: one.code, meta: one.metaKey, control: one.ctrlKey, alt: one.altKey, shift: one.shiftKey })
/** Of these keys, the ones a press is heard as. */
const ALL = ['⌘+', '⌘−', '⌘0', '⌘/', '⌘?', '⌘[', '⌘]', '⌘\\', '⌘1', '⌘W', '⌘Y', '⌘Z', '⇧⌘Z', '⌘A', '⌘Q', '⇧⌘M', '⇧⌘W', '⇧⌘2', '⌥⌘Y', '⌥⌘L', '⌥⌘,', '⌥⌘5', '⌥C', '⌃1', '⌃J',
  '1', '2', '3', '4', 'E', 'A', 'O', '⇧O', 'J', 'G', '⇧G', '?', '#', '!', '@', '/', ';', '.', '−']
const heard = (held: string, key: string, code: string): string => {
  const one = press(held, key, code)
  const said = ALL.filter((name) => isKey(one, name)).join(' ')
  assert.equal(ALL.filter((name) => isKey(inMain(one), name)).join(' '), said, 'main hears the same')
  return said
}
afterEach(() => readLayout(null))

test('a US keyboard: every key is where the list says', () => {
  assert.deepEqual([heard('⌘', '-', 'Minus'), heard('⌘', '=', 'Equal'), heard('⇧⌘', '+', 'Equal'), heard('⌘', '[', 'BracketLeft'), heard('⌘', '/', 'Slash'), heard('⌘', '\\', 'Backslash')], ['⌘−', '⌘+', '⌘+', '⌘[', '⌘/', '⌘\\'])
  // With ⌘ held a Mac leaves the small letter, and may leave the sign without its ⇧: ⇧ still tells the two apart.
  assert.deepEqual([heard('⇧⌘', 'z', 'KeyZ'), heard('⇧⌘', 'Z', 'KeyZ'), heard('⇧⌘', '{', 'BracketLeft'), heard('⇧⌘', '[', 'BracketLeft'), heard('⇧⌘', '/', 'Slash'), heard('⇧⌘', '@', 'Digit2')], ['⇧⌘Z', '⇧⌘Z', '', '', '⌘?', '⇧⌘2'])
  assert.deepEqual([heard('⌥⌘', '¥', 'KeyY'), heard('⌥', 'ç', 'KeyC'), heard('⌥⌘', '≤', 'Comma')], ['⌥⌘Y', '⌥C', '⌥⌘,'])
  // Plain keys in a list: a capital is its own key, and Caps Lock is not ⇧.
  assert.deepEqual([heard('', 'o', 'KeyO'), heard('⇧', 'O', 'KeyO'), heard('', 'O', 'KeyO'), heard('⇧', '?', 'Slash'), heard('⇧', ':', 'Semicolon'), heard('⇧', '!', 'Digit1')], ['O', '⇧O', 'O', '?', '', '!'])
})

test('a German keyboard: − makes it smaller, Y and Z are where they are marked, Back has a key', () => {
  assert.deepEqual([heard('⌘', '-', 'Slash'), heard('⌘', '+', 'BracketRight'), heard('⌘', '0', 'Digit0'), heard('⇧⌘', '/', 'Digit7')], ['⌘−', '⌘+', '⌘0', '⌘/'])
  assert.deepEqual([heard('⌘', 'z', 'KeyY'), heard('⌘', 'y', 'KeyZ')], ['⌘Z', '⌘Y'])
  assert.equal(heard('⌘', '#', 'Backslash'), '⌘\\', 'the split view, whose own sign takes ⌥⇧7')
  // ⌥L types @, which is a sign on its own and never what ⌥⌘L means.
  assert.deepEqual([heard('⌥', '@', 'KeyL'), heard('⌥⌘', '@', 'KeyL'), heard('⌥⌘', '[', 'Digit5')], ['@', '⌥⌘L', '⌥⌘5'])
  assert.deepEqual([stepOf(press('⌘', 'ArrowLeft', 'ArrowLeft'), false), stepOf(press('⌘', 'ArrowRight', 'ArrowRight'), false)], [-1, 1])
  // The system's own word for what each key types, for what ⌥ hides.
  readLayout(new Map([['KeyY', 'z'], ['KeyZ', 'y'], ['Slash', '-'], ['BracketRight', '+']]))
  assert.equal(heard('⌥⌘', '‡', 'KeyZ'), '⌥⌘Y')
  // A key picked in Settings for every app is named as it is marked, and the Mac is asked for the place it is in.
  assert.deepEqual([keySaid(press('⌥⌘', '‡', 'KeyZ')), ...['⌥⌘Y', '⇧⌘Z', '⌥⌘−', '⌃⌘+', '⌘.', '⌥⌘S'].map(byPlace)], ['y', '⌥⌘Z', '⇧⌘Y', '⌥⌘/', '⌃⌘]', '⌘.', '⌥⌘S'])
})

test('a French keyboard: − is −, 1 to 4 need no ⇧, and A, W and M are where they are marked', () => {
  assert.deepEqual([heard('⌘', '-', 'Equal'), heard('⌘', '=', 'Slash'), heard('⌘', 'à', 'Digit0')], ['⌘−', '⌘+', '⌘0'])
  assert.deepEqual([heard('', '&', 'Digit1'), heard('', 'é', 'Digit2'), heard('', '"', 'Digit3'), heard('', "'", 'Digit4'), heard('⇧', '1', 'Digit1')], ['1', '2', '3', '4', '1'])
  assert.deepEqual([heard('⌘', '&', 'Digit1'), heard('⌃', '&', 'Digit1'), heard('⇧⌘', '2', 'Digit2'), heard('', '!', 'Digit8')], ['⌘1', '⌃1', '⇧⌘2', '!'])
  assert.deepEqual([heard('⌘', 'w', 'KeyZ'), heard('⌘', 'z', 'KeyW'), heard('⇧⌘', 'w', 'KeyZ'), heard('⇧⌘', 'z', 'KeyW')], ['⌘W', '⌘Z', '⇧⌘W', '⇧⌘Z'])
  assert.deepEqual([zoomOf(press('⌘', '-', 'Equal')), zoomOf(press('⌘', '=', 'Slash')), zoomOf(press('⌘', 'à', 'Digit0')), zoomOf(press('⌘', ':', 'Period'))], [-1, 1, 0, null])
  // While the welcome runs, ⌘1 is held back in the main window and picks a kind in the box; undo is the person's in both.
  assert.deepEqual([heldInWelcome(press('⌘', '&', 'Digit1'), false), heldInWelcome(press('⌘', '&', 'Digit1'), true), heldInWelcome(inMain(press('⌘', 'z', 'KeyW')), false)], [true, false, false])
  assert.deepEqual([heard('⌘', 'a', 'KeyQ'), heard('⌘', 'q', 'KeyA'), heard('⇧⌘', 'm', 'Semicolon'), heard('', ':', 'Period')], ['⌘A', '⌘Q', '⇧⌘M', ''])
})

test('a Spanish keyboard: − and + are its own, and Back is ⌘← except among words', () => {
  assert.deepEqual([heard('⌘', '-', 'Slash'), heard('⌘', '+', 'BracketRight'), heard('⇧⌘', '/', 'Digit7'), heard('', 'ñ', 'Semicolon')], ['⌘−', '⌘+', '⌘/', ''])
  const left = press('⌘', 'ArrowLeft', 'ArrowLeft')
  assert.deepEqual([stepOf(left, false), stepOf(left, true), stepOf(press('⇧⌘', 'ArrowLeft', 'ArrowLeft'), false), stepOf(press('⌘', '[', 'BracketLeft'), true)], [-1, 0, 0, -1])
})

test('a Russian keyboard: the one-letter keys of a list work, by where they are', () => {
  assert.deepEqual([heard('', 'у', 'KeyE'), heard('', 'ф', 'KeyA'), heard('', 'щ', 'KeyO'), heard('⇧', 'Щ', 'KeyO'), heard('', 'о', 'KeyJ'), heard('', 'ж', 'Semicolon'), heard('', '1', 'Digit1')], ['E', 'A', 'O', '⇧O', 'J', ';', '1'])
  assert.deepEqual([heard('⌃', 'о', 'KeyJ'), heard('⌘', 'я', 'KeyZ'), heard('⌘', 'z', 'KeyZ'), heard('⌘', 'х', 'BracketLeft')], ['⌃J', '⌘Z', '⌘Z', '⌘['])
})

test('no key is read any other way: a letter, a digit or a sign is asked of main/key-press.ts', () => {
  // Typed as words, not pressed as keys: the comma that ends a name, a site's comma, and the ? typed in the list's own search.
  const TYPED = ['calendar-events.tsx', 'site-block-field.tsx', 'shortcut-sheet.tsx']
  const src = join(import.meta.dirname, '../src')
  const found = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file) && file !== join('main', 'key-press.ts')).flatMap((file) =>
    readFileSync(join(src, file), 'utf8').split('\n').flatMap((line, at) =>
      /^\s*(\/\/|\*)/.test(line) ? []
        : /\.code [!=]== ['"](Key[A-Z]|Digit|Numpad|Bracket|Minus|Equal|Slash|Backslash|Comma|Period|Semicolon|Quote|Backquote)/.test(line) || /\b(event|raw|input|e)\.key(\.toLowerCase\(\))? [!=]== (['"])[^ ]\3/.test(line) && !TYPED.some((one) => file.endsWith(one)) || /\[[^\]]*['"][^ '"]['"][^\]]*\]\.includes\(\w+\.(key|code)\b/.test(line)
          ? [`${file}:${at + 1} ${line.trim()}`] : []))
  assert.deepEqual(found, [])
})
