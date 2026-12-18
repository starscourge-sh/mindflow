// The notch at the screen's edge: notch.html. One window for its glass, its rings and the goal open in it.
import '../assets/main.css'
import { Notch } from '../components/haligtree/notch'
import { start } from '../main'
import { clearRoom } from '../lib/clear-room'
import { followGlass } from '../lib/glass'
import { isMac } from '../lib/tiptap-utils'

const root = document.documentElement
root.dataset.notchWindow = ''
root.style.background = document.body.style.background = 'transparent'
// Floating, it keeps its full strength when another window has the keys, as the stickies do (main.css, data-blurred).
root.dataset.floating = ''

start(<Notch />)

// Mac only: the Mac's blur under the notch's own shape and the name out beside it (lib/glass.ts). Anywhere else it is solid.
followGlass(() => [...document.querySelectorAll('[data-notch], [data-notch-pill]')], () => !isMac())
// All the room round it lets clicks through to the app behind.
clearRoom()
void document.fonts.ready.then(() => window.api.stickyReady())
