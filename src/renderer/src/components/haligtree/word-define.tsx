import { Orb } from './orb'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { noteOffline, offline, whenOnline } from '@/lib/offline'
import type { Editor } from '@tiptap/core'
import { Check, Volume2 } from 'lucide-react'

import type { Answer, Defined } from '../../../../main/define'
import { chime } from '@/lib/sound'
import { Kbd, refuse, toast } from './ui'
import { RowMenu } from './row-menu'
import { menuShowing } from '@/lib/menu-keys'
import { haligtree } from '@/lib/haligtree'
import { firstSentences, pageFor, type WikiAnswer, type WikiPage } from '@/lib/wiki'
import './word-define.css'

/**
 * A word's meaning, offered while you write it, the way the Mac's Look Up
 * does: once the box holds a single word and you pause, the Mac's own
 * Dictionary is asked (the web only when it has nothing), and the meaning
 * shows quietly under the word, in room the writing already keeps, so
 * nothing you wrote moves. Saved with the word only when you take it (Tab,
 * or a click); Create alone keeps just the word. Esc puts it away for this
 * word; its right-click menu can stop it for good (Settings, “Word
 * meanings”). While it is asked, nothing shows for the first moment; a
 * longer wait shows the orb where it will appear.
 * Offline, the one shared line says so once (lib/offline.ts), and the
 * word is looked up again when the connection is back.
 */

/** The one word a line asks about: "serendipity", "define serendipity", "serendipity meaning". */
export const defineable = (text: string): string | null => {
  const line = text.trim()
  if (!line || line.includes('\n')) return null
  return /^(?:define\s+)?(\p{L}[\p{L}'-]{2,40})(?:\s+meaning)?$/iu.exec(line)?.[1] ?? null
}

type Definition = {
  word: string
  /** `none`: the dictionary does not know it and has no nearer spelling. `quiet`: offline, nothing said. */
  state: 'looking' | 'found' | 'fix' | 'none' | 'quiet'
  found?: Defined
  fix?: string
  /** Taken with Tab or a click: its meaning written under the word, in its words, and its example kept as a property. */
  kept: boolean
  /** Wikipedia's line on the word: 'asking' until it answers, its page, or null with none. Its room is kept from the
   * first frame, so the line fades in without growing the box again, and the meaning never waits for it. */
  wiki?: WikiPage | null | 'asking'
}

/** How long a lookup may take before the orb shows: a quick answer never flickers it. */
const WAIT_SHOWN = 300
/** The two waits, which a probe sets (window.__qaDefineWaits) to see the "Looking up" orb at once and keep it. */
const waits = (): { pause: number; shown: number } => ({ pause: 450, shown: WAIT_SHOWN, ...(window as { __qaDefineWaits?: { pause?: number; shown?: number } }).__qaDefineWaits })

export function useDefinition(word: string | null): { definition: Definition | null; keep: () => void; hide: () => void } {
  const key = word?.toLowerCase() ?? null
  const [definition, setDefinition] = useState<Definition | null>(null)
  // Put away with Esc: that word says nothing more in this capture. Emptying the box forgets it.
  const [hidden, setHidden] = useState<string | null>(null)
  useEffect(() => void (!key && setHidden(null)), [key])
  // Bumped when the connection comes back, so a word asked about offline is looked up again.
  const [back, setBack] = useState(0)
  useEffect(() => {
    if (!key) return setDefinition(null)
    let live = true
    // A pause in the typing first: a word on its way to a sentence is not looked up.
    const wait = setTimeout(() => {
      setDefinition({ word: key, state: 'looking', kept: false })
      // Wikipedia asked at the same time, never waited for: its line fades into room the meaning already keeps for it.
      let wikiNow: WikiPage | null | 'asking' = 'asking'
      void window.api.haligtree<WikiAnswer>('wiki', key).catch(() => null).then((page) => {
        wikiNow = page && 'extract' in page ? page : null
        if (live) setDefinition((now) => (now && now.word === key && now.state === 'found' ? { ...now, wiki: wikiNow } : now))
      })
      void window.api.haligtree<Answer>('define', key).then((answer) => {
        if (!live) return
        if (answer && 'found' in answer) setDefinition({ word: key, state: 'found', found: answer.found, kept: false, wiki: wikiNow })
        else if (answer && 'miss' in answer && answer.fix) setDefinition({ word: key, state: 'fix', fix: answer.fix, kept: false })
        else if (answer && 'miss' in answer) setDefinition({ word: key, state: 'none', kept: false })
        else quiet()
      }, () => live && quiet())
    }, waits().pause)
    let unwatch = (): void => undefined
    const quiet = (): void => {
      setDefinition({ word: key, state: 'quiet', kept: false })
      if (!offline()) return
      noteOffline()
      unwatch = whenOnline(() => setBack((n) => n + 1))
    }
    return () => {
      live = false
      clearTimeout(wait)
      unwatch()
    }
  }, [key, back])
  const shown = definition && definition.word === key && hidden !== key ? definition : null
  // Tab takes it, and Tab again leaves it out: what Create will keep is always one key away.
  const keep = (): void => {
    if (shown?.state !== 'found') return
    chime(shown.kept ? 'off' : 'noted')
    setDefinition({ ...shown, kept: !shown.kept })
  }
  const hide = (): void => {
    if (!shown) return
    chime('tap')
    setHidden(shown.word)
    setDefinition((now) => (now ? { ...now, kept: false } : now))
  }
  return { definition: shown, keep, hide }
}

/** The misspelt word swapped for its fix where it stands, keeping a capital it had. */
export function fixIn(editor: Editor | null, word: string, fix: string): void {
  if (!editor) return
  let at = -1
  let typed = ''
  editor.state.doc.descendants((node, pos) => {
    if (at >= 0 || !node.isText) return at < 0
    const index = (node.text ?? '').toLowerCase().indexOf(word.toLowerCase())
    if (index >= 0) (at = pos + index, (typed = (node.text ?? '').slice(index, index + word.length)))
    return false
  })
  if (at < 0) return
  const cased = /^\p{Lu}/u.test(typed) ? fix.charAt(0).toUpperCase() + fix.slice(1) : fix
  chime('tap')
  editor.chain().focus().insertContentAt({ from: at, to: at + word.length }, cased).run()
}

/** Its sound: the recording the web dictionary has, fetched by the app; otherwise the Mac's own voice says it. */
const say = async (found: Defined): Promise<void> => {
  if (!found.audio) {
    if (typeof speechSynthesis === 'undefined') return chime('nope')
    speechSynthesis.cancel()
    const line = new SpeechSynthesisUtterance(found.word)
    line.lang = 'en'
    return void speechSynthesis.speak(line)
  }
  const bytes = await window.api.haligtree<Uint8Array>('define:audio', found.audio).catch(() => null)
  if (!bytes) return chime('nope')
  const src = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/mpeg' }))
  const audio = new Audio(src)
  audio.onended = audio.onerror = () => URL.revokeObjectURL(src)
  void audio.play().catch(() => URL.revokeObjectURL(src))
}

/** The caret at the very end of the writing, nothing picked: where ↵ starts a line under the word. */
const caretAtEnd = (from: HTMLElement): boolean => {
  const prose = from.closest('.ProseMirror')
  const picked = getSelection()
  if (!prose || !picked?.rangeCount || !picked.isCollapsed) return false
  const rest = picked.getRangeAt(0).cloneRange()
  rest.setEndAfter(prose.lastChild ?? prose)
  return !rest.toString().trim()
}

/** Back to the writing after a click or a menu: the box is for typing. */
const backToWriting = (): void => document.querySelector<HTMLElement>('.tiptap.ProseMirror')?.focus()

/** Turned off from the moment itself, said where to bring it back, and undoable. */
function stopLookingUp(before: 'one-word' | 'word-kind' = 'one-word'): void {
  chime('off')
  void haligtree.setSettings({ wordMeanings: 'off' })
  toast('Word meanings are off. Undo, or turn them back on in Settings › “Word meanings”.', () => void haligtree.setSettings({ wordMeanings: before }), 'info')
}

export function DefineGhost({ definition, onKeep, onHide, onFix, picked = false, mode = 'one-word' }: {
  definition: Definition | null
  onKeep: () => void
  onHide: () => void
  onFix: (fix: string) => void
  /** Word was picked by hand: a word the dictionary does not know is said so, not passed over. */
  picked?: boolean
  mode?: 'one-word' | 'word-kind'
}): React.JSX.Element | null {
  // Tab takes it (and leaves it out again) before the editor's own Tab; Esc puts it away before the box does.
  const live = useRef<Definition | null>(null)
  live.current = definition
  const acts = useRef({ onKeep, onHide })
  acts.current = { onKeep, onHide }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const now = live.current
      if (!now || event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return
      if (!(event.target as HTMLElement | null)?.closest?.('.ProseMirror') || menuShowing('.tiptap-suggestion-popup')) return
      // ↵ at the word's end, its meaning offered: the meaning taken in and the new line started under the word, the
      // editor's own ↵ going on (the owner, 29 Nov, item 218: "all i did was hit enter to new line, thinking i could
      // also add to the generated definition").
      if (event.key === 'Enter' && now.state === 'found' && !now.kept && caretAtEnd(event.target as HTMLElement)) return void acts.current.onKeep()
      if (event.key === 'Tab' && now.state === 'found') acts.current.onKeep()
      // Esc, while a meaning (or its fix) is up: that Esc is the meaning's, not the box's.
      else if (event.key === 'Escape' && now.state !== 'quiet' && (now.state !== 'looking' || shownLate.current) && !document.querySelector('[role=menu], [role=dialog]')) acts.current.onHide()
      else return
      event.preventDefault()
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  // The orb only once the wait is long enough to notice.
  const [late, setLate] = useState(false)
  const shownLate = useRef(false)
  shownLate.current = late
  const looking = definition?.state === 'looking'
  // Wikipedia's line on the same word, under the meaning, as Look Up shows them together: only its own article.
  const page = definition?.state === 'found' && definition.wiki !== 'asking' ? definition.wiki : null
  const article = page && definition && pageFor(page, definition.word) && page.extract ? page : null
  useEffect(() => {
    if (!looking) return setLate(false)
    const timer = setTimeout(() => setLate(true), waits().shown)
    return () => clearTimeout(timer)
  }, [looking])
  // Up against the word and lined up with it, laid over the room the editor
  // keeps below its last line: placed on that room rather than after it, so
  // it takes no room of its own and the writing never moves.
  const box = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    const prose = el?.closest('.mf-faded')?.querySelector<HTMLElement>('.tiptap.ProseMirror')
    if (!el || !prose) return
    const surface = prose.parentElement!
    const place = (): void => {
      // Only under the word when it is the writing's last line: it lies over
      // the room kept below that line. With a block after it (a recording kept
      // under the word), that room is the next block and the empty line's
      // "Write a thought…", which it covered: then it shows nowhere.
      const said = definition?.word.trim().toLowerCase()
      const written = [...prose.children].filter((line) => line.textContent?.trim() || line.matches('.react-renderer'))
      const last = written.at(-1)
      // The word is the first line; lines may follow it only once its meaning is taken in (↵, or Tab), to write under.
      const first = definition?.kept ? written[0] : last
      if (!last || !first || last.matches('.react-renderer') || !said || !first.textContent?.toLowerCase().includes(said)) return void (el.style.visibility = 'hidden')
      // Lines started under the word (↵ to add to the meaning) push it down with them: it hangs under the last line of
      // all, so a new line and its "Write a thought…" are never drawn over it (the owner, 29 Nov, item 218).
      const word = { left: first.getBoundingClientRect().left, bottom: [...prose.children].at(-1)!.getBoundingClientRect().bottom }
      const box = surface.getBoundingClientRect()
      el.style.top = `${Math.round(word.bottom - box.top + surface.scrollTop + 4)}px`
      el.style.paddingLeft = `${Math.round(word.left - box.left)}px`
      el.style.visibility = ''
      // Room kept after the writing for as much of it as hangs below, so the surface holds it whole: from where the
      // writing ends as fit-box counts it (its last line and padding, two lines at least) to the meaning's foot,
      // nothing more. Counted from the last line alone, plus 40px, it gave the writing's second empty line again and
      // the 40px besides, about 80px of empty box under "Tab to save it". Never from the writing's own bottom, which
      // stretches with the window, so the box never settled. Changed only by a real amount, so it rests.
      if (room.current) {
        const style = getComputedStyle(prose)
        const [padTop, padBottom] = [parseFloat(style.paddingTop) || 0, parseFloat(style.paddingBottom) || 0]
        const line = parseFloat(getComputedStyle(prose.querySelector('p') ?? prose).lineHeight) || 26
        const top = prose.getBoundingClientRect().top
        const ends = top + Math.max(word.bottom - top + padBottom, padTop + 2 * line + padBottom)
        const height = Math.max(0, Math.round(el.getBoundingClientRect().bottom - ends))
        // Only ever more while the word is being written: each letter changed the meaning (found, looking, none), the
        // room grew and shrank with it, and the writing above scrolled up and down with every key (the owner, 9 Dec:
        // "why is the scrolling jolting me up and down as I type"). It goes with the word, when the box is emptied.
        const had = parseFloat(room.current.style.height) || 0
        if (height > had + 2) room.current.style.height = `${height}px`
      }
    }
    place()
    let frame = 0
    const later = (): void => (cancelAnimationFrame(frame), void (frame = requestAnimationFrame(place)))
    const watch = new ResizeObserver(later)
    watch.observe(prose)
    watch.observe(surface)
    return () => (watch.disconnect(), cancelAnimationFrame(frame))
  })
  if (!definition) return null
  // The room kept after the writing, the same one through every state of the word (looking, found, not found), so it
  // is never taken away between two letters: it only grows while the word is written (place, above).
  const roomKept = <div ref={room} aria-hidden />
  if (definition.state === 'quiet') return <>{roomKept}</>
  if (definition.state === 'none' && !picked) return <>{roomKept}</>
  if (definition.state === 'looking' && !late) return <>{roomKept}</>
  // Inside the writing's own surface, lined up with its words. Hidden until
  // placed, so it is never seen anywhere but under the word.
  // Clicks pass through its empty width to whatever lies under it; its own words and buttons still take them.
  // A line started under the word moves it down a line: it glides there, never jumps.
  const LINE = 'absolute inset-x-0 pr-[4.75rem] pointer-events-none [&>*]:pointer-events-auto transition-[top] duration-150 ease-in-out motion-reduce:transition-none'
  const hold = { visibility: 'hidden' } as const
  if (definition.state === 'looking') {
    return (
      // The app's one sign of something on its way, the orb, as a link card shows while it loads.
      <>{roomKept}<div ref={box} style={hold} data-define="looking" className={`${LINE} mf-define-arrive pt-1.5 text-control`}>
        <Orb label={`Looking up \u201c${definition.word}\u201d\u2026`} />
      </div></>
    )
  }
  if (definition.state === 'none') {
    return (
      <>{roomKept}<div ref={box} style={hold} data-define="none" className={`${LINE} mf-define-arrive pt-1.5 text-control text-muted-foreground`}>
        Not in the dictionary.
      </div></>
    )
  }
  if (definition.state === 'fix' && definition.fix) {
    return (
      <>{roomKept}
      <div ref={box} style={hold} data-define="fix" className={`${LINE} mf-define-arrive flex items-center gap-1.5 pt-1.5 text-control text-muted-foreground`}>
        <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => onFix(definition.fix!)}
          className="inline-flex cursor-pointer items-center rounded-full border border-foreground/10 px-2.5 py-0.5 text-(--mf-muted-strong) transition-colors hover:border-foreground/20 hover:bg-accent">
          Did you mean&nbsp;<span className="font-medium text-foreground">{definition.fix}</span>?
        </button>
      </div></>
    )
  }
  if (definition.state !== 'found' || !definition.found) return <>{roomKept}</>
  const { found, kept } = definition
  const mac = found.source === 'mac'
  const items = [
    { label: kept ? 'Leave the meaning out' : 'Save the meaning', hint: 'With the word', keys: 'Tab', run: () => (onKeep(), backToWriting()) },
    { label: 'Copy the meaning', run: () => void navigator.clipboard.writeText(`${found.word}: ${found.definition}`).then(() => (chime('copy'), toast('Meaning copied'), backToWriting()), () => (refuse('Could not copy it', 'error'), backToWriting())) },
    mac && { label: 'Open in Dictionary', run: () => void window.api.haligtree('define:open', found.word) },
    'separator' as const,
    { label: 'Hide for this word', keys: 'Esc', run: () => (onHide(), backToWriting()) },
    { label: 'Stop looking words up', run: () => (stopLookingUp(mode), backToWriting()) }
  ]
  return (
    <>{roomKept}
    <div ref={box} style={hold} data-define={kept ? 'kept' : 'ghost'} data-source={found.source ?? 'web'} className={`${LINE} mf-define-arrive pt-1 pb-3`}>
    {/* Its right-click menu marks the meaning itself, snug round its lines, not the width of the box. */}
    <RowMenu items={items}>
      <div data-meaning className="-mx-2 flex w-fit max-w-[calc(100%+1rem)] min-w-0 flex-col gap-1 px-2 py-0.5">
        {/* How it sounds and what it is: the line Look Up starts with. */}
        <div className="flex min-w-0 items-center gap-1.5 text-control text-muted-foreground">
          {found.part && <span className="italic">{found.part}</span>}
          {found.part && found.phonetic && <span aria-hidden className="opacity-50">·</span>}
          {found.phonetic && <span className="truncate">/{found.phonetic.replace(/^\/|\/$/g, '')}/</span>}
          <button type="button" aria-label={`Say ${found.word}`} onMouseDown={(event) => event.preventDefault()} onClick={() => void say(found)}
            className="-my-0.5 flex size-6 cursor-pointer items-center justify-center rounded-full shrink-0 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <Volume2 className="size-3.5" />
          </button>
          {/* Where it came from, as Look Up says it. */}
          <span className="ml-1.5 shrink-0 text-muted-foreground">{mac ? 'Dictionary' : 'Free Dictionary'}</span>
        </div>
        <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={onKeep}
          className={`min-w-0 cursor-pointer text-left text-body leading-snug text-pretty transition-colors duration-200 ${kept ? 'text-foreground' : 'text-muted-foreground hover:text-(--mf-muted-strong)'}`}>
          {found.definition}
        </button>
        {found.example && <p className="text-control leading-snug text-muted-foreground italic">{quoted(found.example, 80)}</p>}
        {found.also && <p className="text-control leading-snug text-muted-foreground"><span className="font-medium">Also:</span> {found.also}</p>}
        {/* The Mac's Thesaurus: words of nearly the same meaning (Mac only; the web dictionary gives none). */}
        {found.like?.length ? <p data-define-like className="text-control leading-snug text-muted-foreground"><span className="font-medium">Like:</span> {found.like.join(', ')}</p> : null}
        {/* The word's Wikipedia line: its room (two lines) kept from the meaning's first frame, the line fading into it
            when Wikipedia answers, so the box grew once. With no article the room stays until the meaning goes. */}
        <div data-define-wiki-room className={`mt-1 min-h-[calc(2lh+0.4375rem)] border-t pt-1.5 text-control leading-snug transition-colors duration-200 ${article ? 'border-foreground/10' : 'border-transparent'}`}>
          {article && (
            // Cut at two lines to stay in its room; the link to Wikipedia (its licence asks for it) kept whole beside it.
            <p data-define-wiki className="mf-define-arrive flex min-w-0 items-end gap-2 text-muted-foreground">
              <span className="line-clamp-2 min-w-0 text-pretty">{firstSentences(article.extract, 1)}</span>
              <a href={article.url} title="Text from Wikipedia, CC BY-SA" onMouseDown={(event) => event.preventDefault()} onClick={(event) => (event.preventDefault(), window.open(article.url))}
                className="shrink-0 cursor-pointer whitespace-nowrap text-(--mf-muted-strong) underline decoration-foreground/25 underline-offset-2 hover:text-foreground">Wikipedia</a>
            </p>
          )}
        </div>
        {/* What Create will keep, said plainly, and where the meaning came from. */}
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-control">
          <span data-define-keep className={`inline-flex items-center gap-1.5 ${kept ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>
            {kept
              ? <><Check className="size-3.5 text-[var(--tt-color-text-green)]" />Saved with the word <span className="font-normal text-muted-foreground">· <Kbd>Tab</Kbd> to leave out</span></>
              : <><Kbd>Tab</Kbd> to save it with the word, <Kbd>↵</Kbd> to save it and write under it</>}
          </span>
          {/* Off from the meaning itself, not only from its menu or Settings: undoable, and says where it comes back. */}
          <button type="button" data-define-stop onMouseDown={(event) => event.preventDefault()} onClick={() => (stopLookingUp(mode), backToWriting())}
            className="-my-0.5 cursor-pointer rounded-full px-2 py-0.5 text-(--mf-muted-strong) transition-colors hover:bg-accent hover:text-foreground">
            Stop showing these
          </button>
        </div>
      </div>
    </RowMenu>
    </div></>
  )
}

import { quoted } from '../../../../main/clip'