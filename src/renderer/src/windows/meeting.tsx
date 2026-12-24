// A meeting's live card: meeting.html.
import '../assets/main.css'
import { MeetingCard } from '../components/haligtree/meeting-card'
import { start } from '../main'
import { clearRoom } from '../lib/clear-room'
import { carryOnPress } from '../lib/carry'
import { followGlass } from '../lib/glass'
import { isMac } from '../lib/tiptap-utils'

start(<MeetingCard />)
// Mac only: the Mac's blur under the card's own shape (lib/glass.ts). Anywhere else it is solid.
followGlass(() => [...document.querySelectorAll('[data-timer-glass]')], () => !isMac())
// The room round the card, for its shadow, lets clicks through to the call behind.
clearRoom()
// Carried by Haligtree by its body or its grabber (lib/carry.ts).
carryOnPress()
