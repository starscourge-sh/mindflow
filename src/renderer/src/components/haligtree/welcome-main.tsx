import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BookOpen, CalendarDays, Camera, Check, CircleCheck, Clock, FileText, Gem, Heart, ImagePlus, Link2, MessageCircle, Mic, Repeat2, Sparkle, X } from 'lucide-react'
import { dayjs } from '../../../../main/dates'
import { Postmark } from './memory-postcard'
import type { PageProps, PageWords } from './welcome-page'
import './welcome-main.css'
import appIcon from '@/assets/app-icon/gold.png'
import plaque from '@/assets/sandbox/odysseus-plaque-sticker.webp'
import tablet from '@/assets/sandbox/cuneiform-tablet-sticker.webp'
import temeraire from '@/assets/scenery/fighting-temeraire.webp'
import wanderer from '@/assets/scenery-thumb/wanderer.webp'
import shelley from '@/assets/sandbox/mary-shelley.webp'
import napoleon from '@/assets/sandbox/napoleon-bonaparte.webp'
import shakespeare from '@/assets/sandbox/william-shakespeare.webp'
import wilde from '@/assets/sandbox/oscar-wilde.webp'

/**
 * Page 1 of the welcome: the welcome alone in the middle (the app's icon, what it is, its name and one line), then
 * seven examples round it, each on its own loop: a page written out with a sticker pressed on and its best line kept
 * as a gem, quick capture over four apps in turn, a postcard from a year ago, the Feed of saved lines, a person's page
 * gathering what names her, and a study card asked back. The owner approved it as drawn ("this is it", 24 Dec), so it
 * is drawn at the mock-up's own size and scaled whole to the window: nothing scrolls, nothing reflows.
 *
 * It has no header of its own: its middle is the welcome. The frame (welcome.tsx) draws the footer under it.
 */
export const WORDS: PageWords = { kicker: '', title: '', line: '' }

/** The mock-up's own size, at which every loop's path was measured. */
const W = 1022
const H = 589
/** Room the mock-up keeps above the card (the window's traffic lights) and between it and the footer. */
const TOP = 44
const GAP = 24
const SIDE = 28

export function MainPage({ still }: PageProps): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  // The whole card scaled to the room it has, measured as the window changes: the mock-up stands at 1.1 in its window.
  const [zoom, setZoom] = useState(1.1)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = (): void => setZoom(Math.min((el.clientWidth - 2 * SIDE) / W, (el.clientHeight - TOP - GAP) / H))
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return (
    <div ref={box} data-welcome-page="main" className="wm absolute inset-0" data-still={still || undefined}>
      <div className="absolute inset-x-0 flex justify-center" style={{ top: TOP }}>
        <div className="wm-grid flex-none" style={{ width: W, height: H, zoom }}>
          <Centre />
          <PageTile />
          <CaptureTile />
          <PeopleTile />
          <CardTile />
          <FeedTile />
          <PostcardTile />
        </div>
      </div>
    </div>
  )
}

/** A tile: its name on top, its example under it; `at` places it in the grid, `enter` is when it rises, `loop` when its loop starts. */
function Tile({ name, at, enter, loop, children }: { name: string; at: CSSProperties; enter: number; loop: number; children: ReactNode }): React.JSX.Element {
  return (
    <div className="wm-tile" style={{ ...at, ['--in' as string]: `${enter}s`, ['--d' as string]: `${loop}s` }}>
      <p className="wm-tt">{name}</p>
      <div className="wm-ex">{children}</div>
    </div>
  )
}

/* The main thing, in the middle, in the app's own voice. Whoever reads it has just chosen the app, so nothing here
   sells it again: its name, what a commonplace book is (writing first), and what this one does with yours. */
function Centre(): React.JSX.Element {
  return (
    <div className="wm-centre" style={{ gridColumn: '2 / 4', gridRow: '1 / 3' }}>
      <img src={appIcon} alt="Haligtree" style={{ width: 52, height: 52, filter: 'drop-shadow(0 8px 12px color-mix(in oklab, var(--mf-shadow-ink) 26%, transparent))' }} />
      <p style={{ marginTop: 16, fontSize: 13, fontWeight: 650, color: 'var(--primary)' }}>A commonplace book for your Mac</p>
      <h1 className="wm-display" style={{ margin: '6px 0 0', fontSize: 40 }}>Welcome to Haligtree.</h1>
      <p style={{ margin: '12px auto 0', maxWidth: 390, fontSize: 13, lineHeight: 1.5 }}><b className="wm-deep" style={{ fontWeight: 650 }}>A notes app where notes don’t rot.</b> Your writing, the quotes you keep, your journal, your tasks and your flashcards, in one book that connects them and quietly brings them back to you.</p>
      <p style={{ marginTop: 12, fontSize: 10, whiteSpace: 'nowrap', color: 'color-mix(in oklab, var(--primary) 75%, var(--background))' }}>write · resurface · remember</p>
    </div>
  )
}

const QUOTE = ['“Be ', 'still, ', 'my ', 'heart; ', 'you ', 'have ', 'borne ', 'worse ', 'than ', 'this.”']

/* Left: a whole page, as someone keeping a commonplace book writes one, and a sticker found on the shelf and pressed
   onto it; then its best line kept as a gem. Writing leads, in the tallest tile. */
function PageTile(): React.JSX.Element {
  return (
    <Tile name="A pages to think on" at={{ gridColumn: 1, gridRow: '1 / 3' }} enter={1} loop={1.6}>
      <div className="wm-app wm-note">
        <p className="wm-serif wm-deep" style={{ fontSize: 18, lineHeight: 1.15 }}>Odysseus comes home</p>
        <p className="wm-faded" style={{ marginTop: 5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '3px 5px', fontSize: 10 }}>The Odyssey, books 17 to 23 <span className="wm-tag">#homer</span></p>
        <p className="wm-deep" style={{ marginTop: 8, fontSize: 10.5, lineHeight: 1.42 }}>
          Home as a beggar after twenty years, and he must sit still in his own hall:{' '}
          <span className="wm-gem a-gem">{QUOTE.map((word, i) => <span key={i} className={`wm-w a-w${Math.min(i, 6)}`}>{word}</span>)}</span>
          <Gem className="wm-gemic a-gemic" strokeWidth={2} aria-label="A gem" />
        </p>
        <p className="wm-deep" style={{ marginTop: 7, fontSize: 10.5, fontWeight: 650 }}>Who knows him, in order</p>
        <ol className="wm-deep" style={{ marginTop: 2, paddingLeft: 16, fontSize: 10.5, lineHeight: 1.42, listStyle: 'decimal' }}>
          <li>Argos, the old dog. Wags his tail and dies.</li>
          <li>Eurycleia, his nurse, by the scar on his leg.</li>
          <li>The suitors, when he strings the bow.</li>
          <li>Penelope, last. She tests him with the bed.</li>
        </ol>
        <p className="wm-deep wm-shade" style={{ marginTop: 7, borderRadius: 8, padding: '6px 9px', fontSize: 10.5, lineHeight: 1.42 }}><b style={{ fontWeight: 650 }}>My take:</b> the closer someone is, the more proof they need.</p>
        <span className="wm-gempill a-pill"><Gem style={{ width: 10, height: 10 }} strokeWidth={2} aria-hidden />Save as a gem</span>
        <div className="wm-deep" style={{ position: 'relative', marginTop: 7, fontSize: 10.5, lineHeight: 1.55 }}>
          Compare with{' '}
          <span className="wm-shade" style={{ borderRadius: 5, padding: '1px 5px', fontWeight: 550, WebkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone' }}>
            <FileText width={10} height={10} strokeWidth={2} aria-hidden style={{ display: 'inline', verticalAlign: -1, marginRight: 3, opacity: 0.7 }} />Who is the monster in Frankenstein
          </span>?
          <span className="a-slash" style={{ opacity: 0 }}> <span className="wm-typed a-slasht" style={{ ['--w' as string]: '50px', maxWidth: 0, verticalAlign: 'bottom' }}>/sticker</span><span style={{ display: 'inline-block', width: 1, height: 12, marginLeft: 1, verticalAlign: -2, background: 'var(--wm-ink)' }} /></span>
          <div className="a-shelf" style={{ position: 'absolute', left: -4, bottom: 22, zIndex: 2, width: 176, borderRadius: 10, background: 'var(--wm-app)', padding: 6, opacity: 0, boxShadow: '0 0 0 .5px var(--wm-hair), 0 14px 30px -12px var(--wm-drop)' }}>
            <p className="wm-faded" style={{ padding: '0 3px 4px', fontSize: 9.5 }}>Your stickers</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 3, borderRadius: 7, background: 'var(--wm-shade)', padding: 4 }}>
              <span className="a-cell" style={{ display: 'grid', placeItems: 'center', aspectRatio: 1, borderRadius: 5 }}><img src={plaque} alt="" style={{ width: '78%', rotate: '-4deg', filter: 'drop-shadow(0 .5px .5px rgb(0 0 0/.3)) drop-shadow(0 2px 3px rgb(0 0 0/.14))' }} /></span>
              <span style={{ display: 'grid', placeItems: 'center', aspectRatio: 1, borderRadius: 5 }}><img src={tablet} alt="" style={{ width: '78%', rotate: '3deg', filter: 'drop-shadow(0 .5px .5px rgb(0 0 0/.3)) drop-shadow(0 2px 3px rgb(0 0 0/.14))' }} /></span>
            </div>
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 7, borderRadius: 7, background: 'var(--wm-shade)', padding: '5px 7px' }}>
              <ImagePlus className="wm-ic" strokeWidth={1.75} aria-hidden />
              <span className="wm-deep" style={{ fontSize: 10, lineHeight: 1.25 }}>Add a picture…<span className="wm-faded" style={{ display: 'block', fontSize: 8.5 }}>A plain background is lifted off on this Mac.</span></span>
            </div>
          </div>
        </div>
        <img className="wm-stk a-stk" src={plaque} alt="A cut-out of a terracotta plaque of Odysseus coming home, stuck on the page" />
        {/* The Mac's own I-beam over text, its arrow elsewhere: drawn as they are, never one for the other. */}
        <svg className="wm-ibeam a-ib" aria-hidden viewBox="0 0 9 16">
          <path d="M1.5 1.2c1.6 0 2.4.5 3 1.3.6-.8 1.4-1.3 3-1.3M4.5 2.5v11M1.5 14.8c1.6 0 2.4-.5 3-1.3.6.8 1.4 1.3 3 1.3M3 8h3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M1.5 1.2c1.6 0 2.4.5 3 1.3.6-.8 1.4-1.3 3-1.3M4.5 2.5v11M1.5 14.8c1.6 0 2.4-.5 3-1.3.6.8 1.4 1.3 3 1.3M3 8h3" fill="none" stroke="#1d1a16" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
        <svg className="wm-pointer a-ptr" aria-hidden width="13" height="16" viewBox="0 0 20 24">
          <g className="a-press"><path d="M2 1.5v18l4.8-4.4 3.2 7.4 3-1.3-3.2-7.2H17z" fill="#1d1a16" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" /></g>
        </svg>
      </div>
    </Tile>
  )
}

const APPLE = 'M16.4 12.6c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.3.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.8-1-2.8-4.1zM13.9 5.1c.7-.9 1.2-2 1-3.1-1 0-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.6 2.9-1.4z'

/** One app on the desktop: the menu bar with its name and menus, and its window. */
function Desk({ n, app, menus, title, children }: { n: number; app: string; menus: string[]; title: ReactNode; children: ReactNode }): React.JSX.Element {
  return (
    <div className={`wm-lay wm-lay${n} a-lay${n} dk`}>
      <div className="dk-menu">
        <svg viewBox="0 0 24 24" width="7" height="7" fill="currentColor" aria-hidden><path d={APPLE} /></svg>
        <b>{app}</b>{menus.map((one) => <span key={one}>{one}</span>)}<span style={{ marginLeft: 'auto' }}>Thu 24 Dec&nbsp;&nbsp;21:58</span>
      </div>
      <div className="dk-win">
        <div className="dk-bar"><i style={{ background: '#ee6a5f' }} /><i style={{ background: '#f5be4f' }} /><i style={{ background: '#62c554' }} />{title}</div>
        <div className="dk-body">{children}</div>
      </div>
    </div>
  )
}

/** Quick capture's foot, as the box draws it: what it will be kept as, the camera, the voice, and “Create”. */
function BoxFoot({ kind, icon }: { kind: string; icon: ReactNode }): React.JSX.Element {
  return (
    <div style={{ position: 'absolute', left: 12, right: 12, bottom: 9, display: 'flex', alignItems: 'center', gap: 4, fontSize: 9.5, whiteSpace: 'nowrap' }}>
      <span className="wm-kind wm-mat">{icon}{kind}<Sparkle width={9} height={9} strokeWidth={2} aria-hidden style={{ opacity: 0.6 }} /></span>
      <span className="wm-btn wm-mat"><Camera width={11} height={11} strokeWidth={2} aria-hidden /></span>
      <span className="wm-btn wm-mat"><Mic width={11} height={11} strokeWidth={2} aria-hidden /></span>
      <span className="a-hit wm-go wm-mat">Create <kbd>⌘↵</kbd></span>
    </div>
  )
}

/** Words typed into the box, a line at a time, the caret following. */
function Typed({ first, second, w = 250 }: { first: string; second?: string; w?: number }): React.JSX.Element {
  return (
    <p className="wm-deep" style={{ fontSize: 13.5, lineHeight: 1.4 }}>
      <span className="wm-typed a-ty1" style={{ ['--w' as string]: `${w}px`, ['--n' as string]: first.length }}>{first}</span><span className={`wm-caret ${second ? 'a-car1' : 'a-car3'}`} />
      {second && <><br /><span className="wm-typed a-ty2" style={{ ['--w' as string]: `${w}px`, ['--n' as string]: second.length }}>{second}</span><span className="wm-caret a-car2" /></>}
    </p>
  )
}

/* Caught over any app: a Mac desktop with the app you were in, the box opening over it, typed in and put away. A note
   from Books, a quote from Preview, a link from Safari and a task from Mail, in turn. */
function CaptureTile(): React.JSX.Element {
  const ic = (icon: typeof FileText): ReactNode => { const Icon = icon; return <Icon className="wm-ic" strokeWidth={2} aria-hidden /> }
  return (
    <Tile name="Caught over any app" at={{ gridColumn: 4, gridRow: 1 }} enter={1.24} loop={1.84}>
      <div className="wm-screen" style={{ backgroundImage: `url(${temeraire})` }}>
        <Desk n={1} app="Books" menus={['File', 'Edit', 'View', 'Controls', 'Window']} title={<span className="dk-title">The Odyssey</span>}>
          <div className="dk-book"><p className="dk-h">BOOK XVII</p><p>As soon as Argos saw Ulysses standing there, he dropped his ears and wagged his tail, but he could not get close up to his master. When Ulysses saw the dog on the other side of the yard, he dashed a tear from his eyes without Eumaeus seeing it.</p></div>
        </Desk>
        <Desk n={2} app="Preview" menus={['File', 'Edit', 'View', 'Go', 'Tools']} title={<span className="dk-title">Essays.pdf <span style={{ opacity: 0.55 }}>· Page 212</span></span>}>
          <div className="dk-pdf"><p className="dk-h">OF BOOKS</p><p className="dk-blur">and the more he thought of it the less he liked the look of the house, for there was no one to be seen, and the dogs that had known him lay about the </p><p><mark>I quote others only the better to express myself.</mark></p><p className="dk-blur">the house, for there was no one to be seen, and the dogs that had known him lay about the yard as though the place were nobody&apos;s, waiting for a master who did not come </p></div>
        </Desk>
        <Desk n={3} app="Safari" menus={['File', 'Edit', 'View', 'History', 'Bookmarks']} title={<span className="dk-url">en.wikipedia.org</span>}>
          <div className="dk-web"><p className="dk-wt">Commonplace book</p><p className="dk-ws">From Wikipedia, the free encyclopedia</p><p>Commonplace books are a way to compile knowledge, usually by writing information into books. They have been kept from antiquity, and were kept particularly during the Renaissance.</p></div>
        </Desk>
        <Desk n={4} app="Mail" menus={['File', 'Edit', 'View', 'Mailbox', 'Message']} title={<span className="dk-title">Inbox <span style={{ opacity: 0.55 }}>· 3 messages</span></span>}>
          <div className="dk-mail"><div className="dk-list"><p className="on"><b>The library</b>Your loan is due Friday</p><p><b>Book club</b>Sunday at seven</p><p><b>Anna</b>The Hamlet notes</p></div><div className="dk-msg"><b>Your loan is due Friday</b><p>Middlemarch, by George Eliot, is due back on Friday 27 December. You can renew it once online.</p></div></div>
        </Desk>
        <div className="wm-float a-float">
          <div className="wm-qcwin"><span className="wm-grip" aria-hidden />
            <div className="wm-lay wm-lay1 a-lay1" style={{ padding: '11px 12px 9px' }}>
              <Typed first="Odysseus is known by a scar." second="What would I be known by?" />
              <div style={{ marginTop: 9, display: 'flex', gap: 5, fontSize: 11 }}><span className="wm-chip wm-tag">#homer</span><span className="wm-from">from Books</span></div>
              <BoxFoot kind="Note" icon={ic(FileText)} />
            </div>
            <div className="wm-lay wm-lay2 a-lay2" style={{ padding: '11px 12px 9px' }}>
              <Typed first="“I quote others only the better" second="to express myself.”" />
              <div style={{ marginTop: 9, display: 'flex', gap: 5, fontSize: 11 }}><span className="wm-deep wm-chip">Montaigne</span><span className="wm-deep wm-chip">Essays</span><span className="wm-from">from Preview</span></div>
              <BoxFoot kind="Quote" icon={ic(MessageCircle)} />
            </div>
            <div className="wm-lay wm-lay3 a-lay3" style={{ padding: '11px 12px 9px' }}>
              <p className="wm-deep" style={{ fontSize: 12, lineHeight: 1.4 }}><span className="wm-typed a-ty1" style={{ ['--w' as string]: '262px', ['--n' as string]: 37 }}>en.wikipedia.org/wiki/Commonplace_book</span><span className="wm-caret a-car3" /></p>
              <div className="a-pop" style={{ marginTop: 6, display: 'flex', height: 56, borderRadius: 8, overflow: 'hidden', background: 'var(--wm-app)', boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--foreground) 14%, transparent)' }}>
                <div style={{ flex: 1, minWidth: 0, padding: '5px 8px 5px 9px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <p className="wm-deep" style={{ fontSize: 11, fontWeight: 650, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Commonplace book</p>
                  <p className="wm-faded" style={{ fontSize: 9.5, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Books of the lines readers kept</p>
                  <p className="wm-faded" style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 9 }}><span style={{ display: 'grid', placeItems: 'center', width: 11, height: 11, borderRadius: 2, background: 'var(--foreground)', color: 'var(--background)', font: '700 8px/1 Georgia, serif' }}>W</span>en.wikipedia.org<span className="wm-from">from Safari</span></p>
                </div>
              </div>
              <BoxFoot kind="Link" icon={ic(Link2)} />
            </div>
            <div className="wm-lay wm-lay4 a-lay4" style={{ padding: '11px 12px 9px' }}>
              <Typed first="Return Middlemarch to the library" second="on Friday" />
              <div className="a-pop" style={{ marginTop: 9, display: 'flex', gap: 5, fontSize: 11 }}><span className="wm-chip" style={{ gap: 4, color: 'var(--primary)' }}><CalendarDays className="wm-ic" strokeWidth={2} aria-hidden />Friday</span><span className="wm-from">from Mail</span></div>
              <BoxFoot kind="Task" icon={ic(CircleCheck)} />
            </div>
          </div>
        </div>
      </div>
    </Tile>
  )
}

/* Foot: it all connects. A person's page gathers what names her. */
function PeopleTile(): React.JSX.Element {
  const row = (Icon: typeof BookOpen, name: string, what: string, n: number): ReactNode => (
    <div className={`a-l${n}`} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 22 }}>
      <Icon width={12} height={12} strokeWidth={2} aria-hidden style={{ flex: 'none', color: 'var(--primary)' }} />
      <span className="wm-deep" style={{ whiteSpace: 'nowrap' }}>{name}</span><span className="wm-faded" style={{ marginLeft: 'auto', fontSize: 10 }}>{what}</span>
    </div>
  )
  return (
    <Tile name="People and sources get their own page" at={{ gridColumn: '2 / 4', gridRow: 3 }} enter={1.16} loop={1.76}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
        <div className="wm-app" style={{ width: 84, flex: 'none', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '12px 3px 10px', textAlign: 'center' }}>
          <img src={shelley} alt="Mary Shelley" style={{ display: 'block', width: 50, height: 50, margin: '0 auto', borderRadius: '50%', objectFit: 'cover', objectPosition: '50% 20%', boxShadow: '0 0 0 1px color-mix(in oklab, var(--foreground) 14%, transparent)' }} />
          <p className="wm-deep" style={{ marginTop: 7, fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>Mary Shelley</p>
          <p className="wm-faded" style={{ marginTop: 1, fontSize: 10, whiteSpace: 'nowrap' }}>1797 to 1851</p>
        </div>
        <div className="wm-app" style={{ flex: 1, minWidth: 0, padding: '9px 10px 7px' }}>
          <p className="wm-deep" style={{ fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>On her page <span className="wm-faded" style={{ fontWeight: 500 }}>· 3</span></p>
          <div style={{ marginTop: 4, borderTop: '1px solid color-mix(in oklab, var(--foreground) 10%, transparent)', paddingTop: 3, fontSize: 10.5 }}>
            {row(BookOpen, 'Frankenstein, 1818', 'Book · 2 quotes', 1)}
            {row(CalendarDays, 'Book club, Sunday', 'Event · 19:00', 2)}
            {row(FileText, 'Villa Diodati, 1816', 'Note', 3)}
          </div>
        </div>
      </div>
    </Tile>
  )
}

/* Right: it cares that you remember what you wrote about. The four answers as Review draws them, in their own colours;
   “Good” is pressed and the card is due again in a week. */
const GRADES = [['Again', 'in 10 min', 'red'], ['Hard', 'in 4 days', 'orange'], ['Good', 'in 1 week', 'green'], ['Easy', 'in 2 weeks', 'blue']] as const
function CardTile(): React.JSX.Element {
  return (
    <Tile name="Asked back as a card" at={{ gridColumn: 4, gridRow: 3 }} enter={1.4} loop={2}>
      <div className="wm-card">
        <p className="wm-faded" style={{ fontSize: 10 }}>The Odyssey · 3 due today</p>
        <p className="wm-serif wm-deep" style={{ marginTop: 3, fontSize: 13, lineHeight: 1.28 }}>Who knows Odysseus first when he comes home?</p>
        <p className="wm-deep a-rev" style={{ marginTop: 5, paddingTop: 5, borderTop: '1px dashed color-mix(in oklab, var(--foreground) 20%, transparent)', fontSize: 12 }}>Argos, his old dog.</p>
      </div>
      <div style={{ marginTop: 13, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
        {GRADES.map(([grade, when, tone]) => {
          const good = grade === 'Good'
          return (
            <div key={grade} className={`wm-grade wm-mat ${good ? 'a-good' : ''}`} style={good ? { backgroundColor: 'var(--tt-color-text-green)' } : undefined}>
              <b className={good ? 'a-goodB' : ''} style={{ color: good ? 'var(--background)' : `var(--tt-color-text-${tone})` }}>{grade}</b>
              <i className={good ? 'a-goodI' : ''} style={good ? { color: 'var(--background)' } : undefined}>{when}</i>
            </div>
          )
        })}
      </div>
    </Tile>
  )
}

/** A post's four actions, as the Feed draws them; the last post's heart is the one liked on the way down. */
function Acts({ liked = false }: { liked?: boolean }): React.JSX.Element {
  return (
    <div className="wm-acts">
      <span><MessageCircle className="wm-ic" strokeWidth={2} aria-hidden />Add a thought</span>
      <span><Repeat2 className="wm-ic" strokeWidth={2} aria-hidden />Say it again</span>
      {liked
        ? <Heart className="wm-ic a-heart" strokeWidth={2} aria-label="Liked" style={{ fill: 'var(--wm-gem-ink)', stroke: 'var(--wm-gem-ink)' }} />
        : <Heart className="wm-ic" strokeWidth={2} aria-hidden />}
      <span><Clock className="wm-ic" strokeWidth={2} aria-hidden />Read later</span>
    </div>
  )
}

function Post({ face, who, what, liked, children }: { face: ReactNode; who: string; what: string; liked?: boolean; children: ReactNode }): React.JSX.Element {
  return (
    <div className="wm-post">
      {face}
      <div>
        <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', whiteSpace: 'nowrap' }}><span><b className="wm-deep" style={{ fontWeight: 600 }}>{who}</b> <span className="wm-faded">{what}</span></span><X className="wm-faded" style={{ width: 10, height: 10 }} strokeWidth={2} aria-label="Done with it" /></p>
        {children}
        <Acts liked={liked} />
      </div>
    </div>
  )
}

function Quote({ line, from }: { line: string; from: string }): React.JSX.Element {
  return (
    <div className="wm-shade" style={{ marginTop: 3, borderRadius: 7, boxShadow: 'inset 0 0 0 1px color-mix(in oklab, var(--foreground) 8%, transparent)', padding: '4px 7px' }}>
      <p className="wm-deep" style={{ fontFamily: 'Georgia, serif', fontSize: 11, lineHeight: 1.28 }}>{line}</p>
      <p className="wm-faded" style={{ marginTop: 2, fontSize: 9.5 }}>{from}</p>
    </div>
  )
}

/* The Feed: the day's posts one under another (lines kept from Napoleon, Shakespeare and Wilde, and a note of your own
   from a year ago), scrolling down to the end of the day. */
function FeedTile(): React.JSX.Element {
  return (
    <Tile name="Your saved lines (gems), in a Feed" at={{ gridColumn: 1, gridRow: 3 }} enter={1.08} loop={1.68}>
      <div className="wm-app" style={{ height: 132, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '7px 10px 6px', borderBottom: '1px solid color-mix(in oklab, var(--foreground) 10%, transparent)', fontSize: 9.5, whiteSpace: 'nowrap' }}>
          <span className="wm-faded wm-shade" style={{ borderRadius: 999, padding: '2px 8px' }}>Search today’s Feed</span>
          <span className="wm-faded">7 quotes and 13 more</span>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', maskImage: 'linear-gradient(to bottom, #000 82%, transparent)' }}>
          <div className="a-scroll" style={{ padding: '0 10px' }}>
            <Post face={<img className="wm-face" src={napoleon} alt="" />} who="Napoleon Bonaparte" what="Quote · 27 Nov"><Quote line="Never interrupt your enemy when he is making a mistake." from="Napoleon Bonaparte" /></Post>
            <Post face={<span className="wm-you">Y</span>} who="You" what="Note · a year ago">
              <p className="wm-deep" style={{ marginTop: 2, fontWeight: 600 }}>On reading slowly</p>
              <p style={{ marginTop: 1 }}>Read one page twice instead of ten once. What I copy out by hand is what I still know a month later.</p>
            </Post>
            <Post face={<img className="wm-face" src={shakespeare} alt="" />} who="William Shakespeare" what="Quote · 28 Nov"><Quote line="There is nothing either good or bad, but thinking makes it so." from="Hamlet" /></Post>
            <Post face={<img className="wm-face" src={wilde} alt="" />} who="Oscar Wilde" what="Quote · 19 Nov" liked><Quote line="The only way to get rid of a temptation is to yield to it." from="The Picture of Dorian Gray" /></Post>
            <p className="wm-faded" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '12px 0 30px', fontSize: 10 }}><Check className="wm-ic" strokeWidth={2} aria-hidden />That’s all for today</p>
          </div>
        </div>
      </div>
    </Tile>
  )
}

/* A year on, a kept line comes back as a postcard from your past self, franked with the app's own postmark. */
function PostcardTile(): React.JSX.Element {
  const yearAgo = dayjs().subtract(1, 'year').format('YYYY-MM-DD')
  return (
    <Tile name="A postcard from a year ago" at={{ gridColumn: 4, gridRow: 2 }} enter={1.32} loop={1.92}>
      <div className="wm-pcwrap a-land">
        <span className="wm-pcshadow a-shad" aria-hidden />
        <div className="a-bob">
          <div className="wm-postcard">
            <div>
              <div aria-hidden style={{ position: 'relative', height: 34, margin: '-2px -4px 0 0' }}>
                <Postmark at={yearAgo} className="absolute top-0 right-[18px] h-[35px] w-[92px]" />
                <span style={{ position: 'absolute', right: 0, top: 0, width: 29, height: 34, boxSizing: 'border-box', rotate: '4deg', borderRadius: 3, background: '#fff', padding: 2.5, boxShadow: '0 1px 3px color-mix(in oklab, var(--mf-shadow-ink) 25%, transparent)' }}>
                  <img src={wanderer} alt="" style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', borderRadius: 1 }} />
                </span>
              </div>
              <p className="wm-faded" style={{ fontSize: 10 }}>Saved a year ago today</p>
              <p className="wm-serif wm-deep" style={{ marginTop: 1, fontSize: 13, lineHeight: 1.25 }}>Welcome to my house! Enter freely and of your own will!</p>
              <p className="wm-faded" style={{ marginTop: 4, display: 'flex', alignItems: 'baseline', gap: 5, fontSize: 10, whiteSpace: 'nowrap' }}>said by <span aria-hidden style={{ alignSelf: 'center', display: 'inline-grid', placeItems: 'center', width: 13, height: 13, borderRadius: '50%', background: 'var(--wm-line)', color: 'var(--wm-body)', fontSize: 7.5, fontWeight: 700 }}>C</span><span className="wm-sig">Count Dracula</span> in Dracula</p>
            </div>
          </div>
        </div>
      </div>
    </Tile>
  )
}
