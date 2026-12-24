// The daily gem: gem.html. One see-through window over the screen, holding the stamp and nothing else.
import '../assets/main.css'
import { DailyGemDesk } from '../components/haligtree/daily-gem'
import { start } from '../main'
import { clearRoom } from '../lib/clear-room'

const root = document.documentElement
root.style.background = document.body.style.background = 'transparent'
// Floating, it keeps its full strength when another window has the keys, as the stickies do (main.css, data-blurred).
root.dataset.floating = ''

start(<DailyGemDesk />)
// All the room round the stamp lets clicks through to the app behind.
clearRoom()
