// A sticky on the desktop: sticky.html. The goals and today stickies are stickies too.
import '../assets/main.css'
// Faded edges off once a list is all in view (lib/fade-fits.ts).
import '../lib/fade-fits'
import { StickyNote } from '../components/haligtree/sticky-note'
import { GoalSticky, GoalsSticky } from '../components/haligtree/goal-beacon'
import { TodaySticky } from '../components/haligtree/today-sticky'
import { Toaster } from '../components/haligtree/ui'
import { params, start } from '../main'
import { clearRoom } from '../lib/clear-room'
import { keySaid } from '@/lib/keys'
import { carryOnPress } from '../lib/carry'

const type = params.get('type')
// Its quiet ink is set for the sticky's paper (sticky-note.scss).
document.documentElement.dataset.stickyWindow = ''
// A card on the desktop is never the window you are in for long: clicked (a tick) and then left, it faded to
// 0.55 as a window you have left does (main.css, data-blurred), and read as see-through over the windows behind it
// (25 Nov: "loses focus and becomes transparent"). Floating, it keeps its full strength, as the focus pill does.
document.documentElement.dataset.floating = ''
// Picked up by a press where the card says so (DRAG in sticky-note.tsx): carried by main until the button comes up.
carryOnPress()

start(
  <>
    {type === 'goal' ? <GoalSticky id={params.get('id') ?? ''} /> : type === 'goals' ? <GoalsSticky /> : type === 'today' ? <TodaySticky /> : <StickyNote type={type ?? 'capture'} id={params.get('id') ?? ''} />}
    {/* A sticky says what the menu bar did when no other Haligtree window is out to say it. */}
    <Toaster />
  </>
)

// ⌘K, ⌘P and ⌘/ from a sticky open in the main window (quick capture holds its own search in its card): a sticky is too small to hold
// them, and before they did nothing at all here (qa/every-overlay.mjs). What the sticky's own writing took (⌘K on a
// link) is left to it.
window.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || !event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  const key = keySaid(event).toLowerCase()
  if (key !== 'k' && key !== 'p' && key !== '/') return
  event.preventDefault()
  if (key === '/') window.api.openInHome('shortcuts', '')
  else window.api.openInHome('search', key === 'k' ? 'all' : 'notes')
})

// The room round a paper card lets clicks through to the app behind; the card, and anything hanging past it, takes them.
clearRoom()

// Ready once its words are in: the page has drawn and stopped changing for a moment (its reads answered, its
// dots and numbers set), with its fonts loaded. Before, a card came onto the desktop blank and filled in after.
// A new note waits for its editor too, so the first key pressed is its first letter (the owner's “+”, on a busy Mac: the
// card was out before there was anything to type in, and the keys were lost). One made ahead of the “+” (main's readyNote)
// holds nothing but that editor: ready the moment it stands, with no quiet spell to wait out for words that are not coming.
const ahead = new URLSearchParams(location.search).has('ahead')
void document.fonts.ready.then(() => {
  let quiet = 0
  const said = (): void => (watch.disconnect(), clearTimeout(quiet), clearTimeout(cap), window.api.stickyReady())
  const spell = (): number => (ahead && document.querySelector('.tiptap.ProseMirror') ? 0 : 220)
  const settle = (): void => (clearTimeout(quiet), void (quiet = window.setTimeout(() => document.querySelector('[aria-busy=true]') || said(), spell())))
  const watch = new MutationObserver(settle)
  watch.observe(document.body, { childList: true, subtree: true, characterData: true })
  const cap = window.setTimeout(said, 2500)
  settle()
})
