// A note in a window of its own: note.html.
import '../assets/main.css'
// Faded edges off once a list is all in view (lib/fade-fits.ts).
import '../lib/fade-fits'
import { NoteWindow } from '../components/haligtree/note-window'
import { CollectPill } from '../components/haligtree/collect-pill'
import { params, start } from '../main'

// Collecting what you copy shows in every window, this one too (collect-pill.tsx).
start(<><NoteWindow link={params.get('note') ?? ''} /><CollectPill /></>)
