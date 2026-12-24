// A nudge card: nudge.html.
import '../assets/main.css'
// Faded edges off once a list is all in view (lib/fade-fits.ts).
import '../lib/fade-fits'
import { NudgeCards } from '../components/haligtree/nudge-card'
import { start } from '../main'
import { clearRoom } from '../lib/clear-room'
import { followGlass } from '../lib/glass'
import { isMac } from '../lib/tiptap-utils'

// A floating window: never dimmed when another has the focus (main.css, data-floating).
document.documentElement.dataset.floating = ''
start(<NudgeCards />)
// Mac only: the Mac's blur under each card's own shape (lib/glass.ts). Anywhere else it is solid.
followGlass(() => [...document.querySelectorAll('[data-timer-glass]')], () => !isMac())
// The room round and between the cards lets clicks through to the app behind.
clearRoom()
