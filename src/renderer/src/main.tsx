import './assets/main.css'
// Faded edges off once a list is all in view (lib/fade-fits.ts).
import './lib/fade-fits'
// Every picture cut to a shape centred on its face or subject (Vision).
import './lib/picture-focus'
import './lib/freeze-notes'

declare global {
  interface Window {
    EXCALIDRAW_ASSET_PATH?: string | string[]
  }
}

// Excalidraw fetches its hand-drawn fonts at runtime and falls back to a CDN
// when it cannot find them. A CDN is a fine default for anything embedding the
// editor on the web; this app is offline, so it copies the fonts next to
// `index.html` at build time (see the vite config) and points Excalidraw at
// the page's own folder - which is the right shape in dev over http and in the
// packaged app over `file://` alike.
//
// Here rather than in the editor: where the fonts live is the host's business,
// the same way the page background and the web font are.
//
// Opened from a file (the built app), the page asks for them through the app's own address instead
// (haligtree://app/fonts/…, answered in main from that same folder): Excalidraw reads a font with fetch to put it
// inside a drawing's picture, a page from a file may not fetch a file, and it went on to its CDN, which the app's
// policy refuses and logs. Under the dev server the page's own folder is fetched as it is.
window.EXCALIDRAW_ASSET_PATH = window.location.protocol === 'file:' ? 'haligtree://app/' : new URL('./', window.location.href).href

// Excalidraw opens files through `browser-fs-access`, which uses the File
// System Access API where it finds one and a plain `<input type="file">` where
// it does not. Electron exposes `showOpenFilePicker` without the permission
// flow behind it, so the picker opened and closed again in the same breath -
// "import image" did nothing at all.
//
// Taking the name away is how that library is told to use the fallback: it
// feature-detects once, when it loads. Before the imports below, because the
// editor is fetched lazily and this has to be gone before it arrives.
//
// Nothing else here asks for it. If Electron ever implements the flow, delete
// this and the modern path comes back.
delete (window as { showOpenFilePicker?: unknown }).showOpenFilePicker
// And that plain input opens the Mac's own sheet through main, as every picker in the app does (lib/pick-files.ts):
// the browser's own went unheard there, and quick capture put itself away behind it.
routeFileInputs()

import * as React from 'react'
import { routeFileInputs } from './lib/pick-files'
import { Component, StrictMode, type ReactNode } from 'react'
import { applyTheme, currentTheme } from './lib/theme'
import { countThemesWorn } from './lib/theme-worn'
import { TitleTips } from './components/ui/title-tips'
import { PdfPeek } from './components/pdf/pdf-peek'
import { LookUpHost } from './components/pdf/look-up'
import { Talk } from './components/haligtree/talk'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { stillTransforms } from './lib/motion'
import { TooltipProvider } from './components/ui/tooltip'
import { putDetailsAway } from './lib/reading'
import { guardFrost } from './lib/frost-guard'
import { markFloats } from './lib/menu-showing'
import { installTextUndo } from './lib/text-undo'
import { APP_NAME } from '../../main/name'
import { toasters, whyFailed } from './components/haligtree/ui'
import { LandingHost } from './components/haligtree/sortable'
import { chime } from './lib/sound'
import { wearSavedFonts } from './lib/editor-setup'
import { setHost } from './lib/host'
import { rubberBand } from './lib/rubber-band'

// `npm run dev` only (React's development build; the built app has none of this). For its own warnings to name the
// component that made an element, that build records where each element was made, an Error and a console task
// apiece, for the first 10,000 elements after any second in which it drew nothing. A page change makes more than
// that, so every press paid for all 10,000: about 70ms of a press that takes 110 without it (qa/press-answers.mjs
// says how many each press recorded). React keeps a count of them and stops recording once it passes 10,000: read
// here as always past it, nothing is recorded. To chase a React warning with its owner stack, run
// `localStorage['haligtree:owner-stacks'] = 'on'` in the console and reload.
{
  const internals = (React as unknown as { __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE?: object }).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE
  if (internals && 'recentlyCreatedOwnerStacks' in internals && localStorage.getItem('haligtree:owner-stacks') !== 'on') Object.defineProperty(internals, 'recentlyCreatedOwnerStacks', { configurable: true, get: () => 1e9, set: () => undefined })
}

// The app as the page's host before anything renders, not first when an editor draws (haligtree-editor.tsx): a
// reader restored as the front tab after a restart asked the browser's host, which has no `fetchArticle`, and sat on
// "Reading the page…" for good with nothing asked of main (20 Nov 2026). A PDF from the web (`fetchPdf`) the same.
setHost(window.api)
// Under a test run, an error carries its whole stack: React's update-depth error (#185) is thrown by whatever asked
// for the last update, far from the loop that used the rest up, and ten lines stopped at the editor's own event,
// before the line that sent it (folders+owner, 18 Dec). Set here, in the page itself, before anything can throw.
if (window.api?.testRun) Error.stackTraceLimit = 80
// Before the first paint, and before anything renders: the page wears a theme
// whether or not an editor is on screen.
applyTheme(currentTheme())
// Chosen in another window, the prompt or the main one: wear it here too, at
// once, so the two never disagree.
// An imported theme added or taken away there is painted here as well.
window.addEventListener('storage', (event) => (event.key === 'theme' || event.key === 'custom-themes' || event.key === 'style') && applyTheme(currentTheme(), false))
// A call that failed in a window with no notices of its own (the pill, a goal's card, the meeting card): said on the
// nudge card with its sound, never lost. Read or write is not known here, so the card does not say "Not saved".
window.addEventListener('unhandledrejection', (event) => {
  if (toasters || !String(event.reason?.message ?? event.reason ?? '').includes('Error invoking remote method')) return
  // The card's lead already says it did not go through: its words say why, and what to do.
  const why = whyFailed(event.reason)
  const text = `${why.charAt(0).toUpperCase()}${why.slice(1)}.`
  chime('nope')
  window.api.nudge({ kind: 'failed', id: text, text })
})
// An error nothing caught is said again with where it was thrown from: the window's own line is the message alone
// ("Uncaught RangeError: Position 96 out of range", 7 Dec), which names no part of the app. main keeps both
// (main-errors.ts keeps every window line that says "Uncaught").
window.addEventListener('error', (event) => {
  if (event.error instanceof Error && event.error.stack) console.error(`Uncaught, thrown at: ${event.error.stack}`)
})
// A window you are not in steps back a little, so the one you are in is clear.
const blurred = (on: boolean) => (): void => void (document.documentElement.dataset.blurred = on ? 'on' : 'off')
// Checked a moment later: focus moving into an embed (a video in a note)
// blurs the page but not the window, and that should not dim it.
window.addEventListener('blur', () => setTimeout(() => blurred(!document.hasFocus())(), 0))
window.addEventListener('focus', blurred(false))
// The main window and a drawing's (solid windows) dim under a veil of their own background colour
// rather than by fading themselves: faded, the dark window behind showed through every pill, menu
// and toast, and they read as see-through. The box and a note's window float on see-through windows, where a veil
// would paint the corners: they keep the fade. Stickies never dim (windows/sticky.tsx, data-floating).
const opened = new URLSearchParams(window.location.search)
if (opened.get('view') === 'home' || opened.has('drawing')) document.documentElement.dataset.dim = 'veil'
// Those same solid windows are where menus and pop-ups are frosted: each one kept opaque where frost cannot draw.
if (document.documentElement.dataset.dim === 'veil') guardFrost()
// What floats over the page, and a card holding the keys, marked on it for the styles that give way (main.css).
markFloats()
document.addEventListener('focusout', () => document.documentElement.removeAttribute('data-card-focus'))
document.addEventListener('focusin', ({ target }) => void document.documentElement.toggleAttribute('data-card-focus', target instanceof Element && target.matches('[data-card]')))
// ⌘Z and ⇧⌘Z in every plain text box, a whole run of typing at a time (lib/text-undo.ts).
installTextUndo()
// A window never scrolls as a whole: each page scrolls inside itself. Something
// reaching past the edge, brought into view by focus, would otherwise slide the
// sidebar and title bar off the window; no CSS stops a scroll asked for that way.
window.addEventListener('scroll', () => (window.scrollX || window.scrollY) && window.scrollTo(0, 0))

// A window opened on one drawing says so in its own URL, which is the only
// thing a fresh renderer knows about itself before any of this has run.
const params = new URLSearchParams(window.location.search)
const drawing = params.get('drawing')
// The page's own name, not the framework's: the window bar shows it.
document.title = drawing ? 'Drawing' : params.has('sandbox') ? `${APP_NAME} sandbox` : APP_NAME
// The word count, shown or not: one choice for every window, kept in step.
const wordCount = (): void => {
  if (localStorage.getItem('word-count') === 'off') document.documentElement.dataset.wordCount = 'off'
  else delete document.documentElement.dataset.wordCount
}
wordCount()
window.addEventListener('storage', wordCount)
// The fonts last chosen, worn before the first paint (lib/editor-setup.ts).
wearSavedFonts()

/**
 * A window whose page broke while drawing says so and offers the way back,
 * instead of going blank with no clue. Notes are saved as they are typed (the
 * box's draft too), so reloading loses nothing.
 */
class Broken extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error }
  }
  render(): ReactNode {
    if (!this.state.error) return this.props.children
    // The glow covers the whole screen and takes no clicks: nothing, rather
    // than a panel stuck over every app that cannot be pressed.
    if (params.get('view') === 'glow') return null
    return <BrokenScreen error={this.state.error} />
  }
}

/**
 * The one screen a window shows when its page broke (every window's page is drawn inside `Broken`): centred in the
 * window, clear of the window's buttons, a small drawn mark, a calm title, the one sentence, and "Reload window" first.
 * What went wrong is tucked under a quiet fold, its words selectable for the person to copy (the clipboard is theirs:
 * nothing here writes it), and the log where main kept it (main-errors.ts) one click away. Built from plain parts
 * only: what broke may be any shared part, and this screen must still draw. The owner, 12 Dec: "low effort error
 * screen" (a dark slab across the top, its title under the window's buttons).
 */
function BrokenScreen({ error }: { error: Error }): React.JSX.Element {
  const [shown, setShown] = React.useState(false)
  const [picked, setPicked] = React.useState(false)
  const [logSaid, setLogSaid] = React.useState<string | null>(null)
  const words = React.useRef<HTMLPreElement>(null)
  // The message, then where it was thrown, the app's own lines first and short: a stack of framework lines says nothing.
  const said = [error.message, ...(error.stack ?? '').split('\n').slice(1).map((line) => line.trim()).filter((line) => line.startsWith('at ')).slice(0, 6)].join('\n')
  const pick = (): void => {
    const box = words.current
    if (!box) return
    box.focus()
    window.getSelection()?.selectAllChildren(box)
    setPicked(true)
  }
  const log = (): void => void window.api.revealLogs().then((why) => setLogSaid(why || null), () => setLogSaid('The log could not be shown'))
  // The app's keys, in plain classes: the one it hopes for filled with the ink, the rest a shade of it.
  const button = 'cursor-pointer h-[30px] rounded-[7px] px-[11px] text-[13px] leading-none font-semibold transition-[background-color,scale] duration-150 active:scale-[0.97] motion-reduce:transition-none [-webkit-app-region:no-drag] focus-visible:outline-none'
  const soft = 'bg-[color-mix(in_oklab,var(--foreground)_9%,transparent)] hover:bg-[color-mix(in_oklab,var(--foreground)_17%,transparent)] focus-visible:bg-[color-mix(in_oklab,var(--foreground)_17%,transparent)]'
  return (
    <div role="alert" data-broken="" className="fixed inset-0 grid place-items-center overflow-auto bg-background p-8 text-foreground">
      {/* The window can still be moved by its top, as every window's can. */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-10 [-webkit-app-region:drag]" />
      <div className="flex w-full max-w-[340px] flex-col items-center text-center text-[14.9px]">
        {/* A twig, its last leaf still holding on: it sways, unless Motion is off or the Mac reduces motion. */}
        <style>{'@keyframes broken-sway { to { transform: translate(2px, 5px) rotate(16deg) } } [data-broken-leaf] { animation: broken-sway 3.4s ease-in-out infinite alternate; transform-origin: 33px 30px } [data-motion=off] [data-broken-leaf] { animation: none } @media (prefers-reduced-motion: reduce) { [data-broken-leaf] { animation: none } }'}</style>
        <svg aria-hidden viewBox="0 0 48 48" className="size-[92px]" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 42C17 36 25 27 28 10" />
          <path d="M21 30c5-1 9-4 12-9" />
          <path d="M15 37c-1-6-4-9-8-11" />
          <g data-broken-leaf=""><path d="M33 21c6-2 10 1 11 7-6 2-10-1-11-7z" /><path d="M35 23l6 3.6" /></g>
        </svg>
        <h1 className="mt-4 text-[18px] leading-tight font-semibold">Your notes are safe</h1>
        <p className="mt-1.5 leading-[1.45] text-pretty text-[color-mix(in_oklab,var(--foreground)_74%,var(--background))]">This window stopped. Reload it to carry on. If it stops again, restart {APP_NAME}.</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
          <button type="button" autoFocus onClick={() => location.reload()} className={`${button} bg-foreground text-background hover:bg-foreground/85 focus-visible:bg-foreground/85`}>Reload window</button>
          <button type="button" onClick={log} className={`${button} ${soft}`}>Show the log</button>
        </div>
        {logSaid && <p className="mt-2 text-[13px] text-muted-foreground">{logSaid}</p>}
        <button type="button" data-broken-fold aria-expanded={shown} onClick={() => (setShown(!shown), setPicked(false))}
          className={`${button} mt-2.5 flex items-center gap-1 font-medium! text-(--mf-muted-strong) hover:bg-foreground/10 hover:text-foreground focus-visible:bg-foreground/10`}>
          What went wrong
          <svg aria-hidden viewBox="0 0 16 16" className={`size-3 transition-transform duration-150 motion-reduce:transition-none ${shown ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4l4 4-4 4" /></svg>
        </button>
        {/* Opened, it grows from nothing and fades in; folded, the reverse: never a jump. */}
        <div className={`grid w-full transition-[grid-template-rows,opacity] duration-200 motion-reduce:transition-none ${shown ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`} inert={!shown}>
          <div className="min-h-0 overflow-hidden">
            <div className="mt-2 flex flex-col items-stretch gap-2 rounded-lg bg-muted/60 p-3 text-left">
              <pre ref={words} tabIndex={-1} data-broken-words className="max-h-40 overflow-auto font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground select-text wrap-anywhere focus:outline-none">{said}</pre>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">{picked ? <>Selected: press <kbd className="rounded border border-border/80 px-1 font-sans">⌘</kbd> <kbd className="rounded border border-border/80 px-1 font-sans">C</kbd> to copy</> : 'To send it on, select it and copy'}</span>
                <button type="button" onClick={pick} className="cursor-pointer rounded px-1.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">Select all</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Reduce motion reaches a whole `transform: '...'` too, not only x, y and scale.
stillTransforms()

// Each time Haligtree opens, a note's details start put away.
if (params.get('view') === 'home') putDetailsAway()
// The main window counts how long each theme is worn while it is in front (Settings › Appearance's tiles).
if (params.get('view') === 'home') countThemesWorn()

/**
 * Draw this window's page. Each kind of window has a page of its own (an HTML
 * file and an entry in ./windows each, picked by the main process from the
 * window's address), so the box never loads the main window's views and a
 * sticky never loads a drawing. Everything in this file is what they share.
 */
export function start(page: ReactNode): void {
  rubberBand()
  // A render that threw and was drawn again whole is said by what threw and in which part, never only by React's
  // wrapper ("Minified React error #520", keep-walk 19 Dec, at a note filed into a folder): the window still reports it.
  const onRecoverableError = (error: unknown, info: { componentStack?: string }): void => {
    const cause = error instanceof Error && error.cause !== undefined ? error.cause : error
    console.error(cause, info.componentStack)
    reportError(cause instanceof Error ? Object.assign(cause, { message: `${cause.message} (drawn again whole; in ${(info.componentStack ?? '').trim().split('\n').slice(0, 4).join(' < ')})` }) : cause)
  }
  createRoot(document.getElementById('root')!, { onRecoverableError }).render(
    <StrictMode>
      {/* What a Motion animation moves on unless it says otherwise: the app's curve (--mf-ease), at a UI pace. */}
      <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: [0.42, 0, 0.58, 1] as const }}>
        <Broken>
          {/* Every window can show a tip: one with none of its own (a sticky, the pill) took a priority mark's tip down with it. */}
          <TooltipProvider delayDuration={600} skipDelayDuration={400}>
            {page}
            {/* Every drop some place takes settles here, in whichever window (sortable.tsx Landing). */}
            <LandingHost />
            {/* Every element's title as the app's own tip, never the system's grey box. */}
            <TitleTips />
            {/* A PDF named anywhere previews its pages on hover, scrubbed with the pointer. */}
            <PdfPeek />
            {/* The one Look Up card for notes and Review (a reader shows its own in its pages). */}
            <LookUpHost />
            {/* Talk to type: hold the talk key in any text field (talk.tsx). */}
            <Talk />
          </TooltipProvider>
        </Broken>
      </MotionConfig>
    </StrictMode>
  )
}

/** What the window's address says about it: the one thing a fresh page knows about itself. */
export { params }
