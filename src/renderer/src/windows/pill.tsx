// The session timer in its own window, floating or in the Mac's notch, and the glow round the screen when a session ends: pill.html.
import '../assets/main.css'
// Faded edges off once a list is all in view (lib/fade-fits.ts).
import '../lib/fade-fits'
import { FocusPill, ScreenGlow } from '../components/haligtree/focus-pill'
import { params, start } from '../main'
import { clearRoom } from '../lib/clear-room'
import { followGlass } from '../lib/glass'
import { isMac } from '../lib/tiptap-utils'

const root = document.documentElement
const glow = params.get('view') === 'glow'
// A floating window: never dimmed when another has the focus (main.css, data-floating), and only what is drawn in it is seen.
root.dataset.floating = ''
root.style.background = document.body.style.background = 'transparent'
start(glow ? <ScreenGlow /> : <FocusPill />)
if (!glow) {
  // The window is wider and taller than the timer: the room round it lets clicks through to the app behind.
  clearRoom()
  // Mac only: the Mac's blur under the pill's own shape (lib/glass.ts). Anywhere else, and in the notch, it is solid.
  followGlass(() => [...document.querySelectorAll('[data-timer-glass]')], () => !isMac())
}
