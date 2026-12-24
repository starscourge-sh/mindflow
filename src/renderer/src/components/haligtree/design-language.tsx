import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link2, Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { InkDot, Swatch } from './dot'
import { askSure, CloseBeside, Empty, Island, IslandRow, Kbd, Page, PanelAction, PanelRow, POP_ISLANDS, PropInput, SectionHead, Tip, toast, Typed, VirtualList } from './ui'
import { Chips } from './display'
import { Choices } from './settings-show'
import { TabChips } from './tab-chips'
import { RowMenu } from './row-menu'
import { OptionsMenu } from './options-menu'
import { Orb } from './orb'
import { SortableList, SortableRow } from './sortable'
import { PageContents } from './page-contents'
import { num } from '../../../../main/dates'
import { CardNumber, CardPanel, CardSide, DeckMark } from './card-face'
import { DayDone } from './day-done'
import { LooseWord } from './loose-word'
import { MiniStamp } from './print'
import { ReportPieces } from './design-report'
import { Key } from './key'
import { SheetCancel, SheetCheck, SheetKeys, SheetRows, TickAll } from './sheet'

/**
 * The design language, drawn from the live parts (work list 98): every shared part the app is built from, imported and
 * rendered here, never redrawn, so this page can never go stale the way a screenshot does. Each part sits in an island
 * named for the part, with the file it lives in, in the order docs/DESIGN-LANGUAGE.md lists them. It wears whatever
 * theme, style and app size are on now, so every look can be read on it. Hidden: only ⌘K's “Design language” opens it, and only in a development build (home.tsx).
 */

/** Bumped when the root's theme, style or app size changes, so every figure measured off the page is read again. */
function watchRoot(told: () => void): () => void {
  const watch = new MutationObserver(told)
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-style', 'data-light', 'data-solid'] })
  return () => watch.disconnect()
}
let rootLook = 0
const lookNow = (): number => rootLook
const watchLook = (told: () => void): (() => void) => watchRoot(() => (rootLook += 1, told()))
const useRootLook = (): number => useSyncExternalStore(watchLook, lookNow)

/** A figure read off the element as drawn now (its size in px, its corner, its colour), read again whenever the look changes. */
function Measured({ read, children }: { read: (el: HTMLElement) => string; children: (ref: (el: HTMLElement | null) => void, said: string) => ReactNode }): React.JSX.Element {
  const look = useRootLook()
  const [el, setEl] = useState<HTMLElement | null>(null)
  const [said, setSaid] = useState('')
  useLayoutEffect(() => {
    if (!el) return
    const take = (): void => setSaid(read(el))
    take()
    // A size moves the type and the corners with it: read again as the box changes.
    const sized = new ResizeObserver(take)
    sized.observe(el)
    return () => sized.disconnect()
  }, [el, look]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>{children(setEl, said)}</>
}

const px = (value: string): string => `${Math.round(parseFloat(value) * 10) / 10}px`

/** Every named type size, then the stock ones the app still uses, most used first. */
const TYPE = [
  ['text-title', 'Page titles, an empty page'], ['text-lead', 'A lead line'], ['text-reading', 'Reading a note'],
  ['text-heading', 'A heading in a panel'], ['text-body', 'Body words, an island’s title'], ['text-control', 'Buttons, menu rows, chips'],
  ['text-meta', 'Quiet lines, dates, counts'], ['text-key', 'Keycaps, tiny counts'],
  ['text-2xl', 'Stock size, still in use'], ['text-xl', 'Stock size, still in use'], ['text-lg', 'Stock size, still in use'],
  ['text-base', 'Stock size, still in use'], ['text-sm', 'Stock size, still in use'], ['text-xs', 'Tooltips; stock size, still in use']
] as const

/** The theme's colour tokens, the only colours a component names. */
const COLOURS = [
  'background', 'foreground', 'card', 'popover', 'primary', 'primary-foreground', 'secondary', 'secondary-foreground',
  'muted', 'muted-foreground', 'accent', 'accent-foreground', 'destructive', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'sidebar', 'sidebar-foreground', 'sidebar-accent'
]

const CORNERS = [
  ['rounded-tip', 'Tooltips'], ['rounded-sm', 'Menu rows, small marks'], ['rounded-float', 'Menus, popovers, hover cards'],
  ['rounded-md', 'Buttons, inputs, field boxes'], ['rounded-lg', 'Choice tiles, compact islands'], ['rounded-xl', 'An island'],
  ['rounded-full', 'Chips, switches, circles']
] as const

const SHADOWS = [
  ['shadow-sm', 'A raised tab in a track'], ['shadow-xl', 'A card lifted off the page'],
  ['shadow-(--mf-panel-shadow)', 'Every floating panel (--mf-panel-shadow)']
] as const

/** One part: an island named for it, the file it lives in at its right. */
function Part({ name, file, children }: { name: string; file: string; children: ReactNode }): React.JSX.Element {
  return (
    <Island group={name} title={name} actions={<span data-design-file className="text-meta text-muted-foreground">{file}</span>}>
      {children}
    </Island>
  )
}

/** A row of an island holding a live part, with what it is for under its name. */
const Row = ({ label, note, children }: { label: string; note?: string; children?: ReactNode }): React.JSX.Element => (
  <IslandRow label={label} note={note}>{children}</IslandRow>
)

const told = (what: string) => (): void => toast(`${what}: nothing changed, this page only shows the part`, undefined, 'info')

export function DesignLanguage(): React.JSX.Element {
  const [column, setColumn] = useState<HTMLDivElement | null>(null)
  const [tab, setTab] = useState<'one' | 'two' | 'three'>('one')
  const [chips, setChips] = useState<string[]>(['notes'])
  const [corner, setCorner] = useState('soft')
  const [on, setOn] = useState(true)
  const [small, setSmall] = useState(false)
  const [amount, setAmount] = useState(40)
  const [typed, setTyped] = useState('')
  const [who, setWho] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [order, setOrder] = useState(['Write the essay', 'Read chapter three', 'Make cards from the lecture', 'Look up the word', 'Close the week'])
  const rows = useRef(Array.from({ length: 1000 }, (_, at) => `Row ${num(at + 1)} of 1,000`)).current

  return (
    <Page title="Design language" beside={(box) => <PageContents page={column} scroller={box} label="Parts on this page" />}>
      <div ref={setColumn} data-design-page className="list-edge max-w-[62ch] pb-20">
        <Part name="Type scale" file="assets/main.css">
          {TYPE.map(([size, use]) => (
            <Measured key={size} read={(el) => px(getComputedStyle(el).fontSize)}>
              {(ref, said) => (
                <div className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                  <span ref={ref} className={`${size} min-w-0 text-balance leading-snug text-foreground`}>Did I learn it, and can I find it again?</span>
                  <span className="shrink-0 text-right text-meta text-muted-foreground"><span className="text-foreground">{size}</span> {said}<br />{use}</span>
                </div>
              )}
            </Measured>
          ))}
        </Part>

        <Part name="Colours" file="assets/main.css, assets/styles/_variables.scss">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-3 p-4">
            {COLOURS.map((name) => (
              <Measured key={name} read={(el) => getComputedStyle(el).backgroundColor}>
                {(ref, said) => (
                  <div className="flex min-w-0 items-center gap-2">
                    <span ref={ref} className="size-8 shrink-0 rounded-md border border-foreground/15" style={{ background: `var(--${name})` }} />
                    <span className="min-w-0"><span className="block text-control text-foreground [overflow-wrap:anywhere]">{name}</span><span className="block text-meta text-muted-foreground [overflow-wrap:anywhere]">{said}</span></span>
                  </div>
                )}
              </Measured>
            ))}
          </div>
        </Part>

        <Part name="Corners" file="assets/main.css">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-4 p-4">
            {CORNERS.map(([corner, use]) => (
              <Measured key={corner} read={(el) => px(getComputedStyle(el).borderTopLeftRadius)}>
                {(ref, said) => (
                  <div className="flex flex-col gap-1.5">
                    <span ref={ref} className={`block h-12 w-20 border border-foreground/20 bg-background ${corner}`} />
                    <span className="text-control text-foreground">{corner} <span className="text-muted-foreground">{said}</span></span>
                    <span className="text-meta text-muted-foreground">{use}</span>
                  </div>
                )}
              </Measured>
            ))}
          </div>
        </Part>

        <Part name="Shadows" file="assets/main.css, lib/float.ts">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-5 p-5">
            {SHADOWS.map(([shadow, use]) => (
              <div key={shadow} className="flex flex-col gap-2">
                <span className={`block h-14 rounded-lg bg-background ${shadow}`} />
                <span className="text-control text-foreground">{shadow.replace('shadow-(--mf-panel-shadow)', 'panel shadow')}</span>
                <span className="text-meta text-muted-foreground">{use}</span>
              </div>
            ))}
          </div>
        </Part>

        <Part name="Button" file="components/ui/button.tsx">
          <Row label="Variants" note="Accent fill first; destructive is a red tint, never solid">
            <span className="flex flex-wrap justify-end gap-1.5">
              {(['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const).map((variant) => (
                <Button key={variant} variant={variant} onClick={told(`“${variant}”`)}>{variant}</Button>
              ))}
            </span>
          </Row>
          <Row label="Sizes" note="xs, sm, default and lg; icon buttons are square at the same sizes">
            <span className="flex flex-wrap items-center justify-end gap-1.5">
              {(['xs', 'sm', 'default', 'lg'] as const).map((size) => <Button key={size} variant="outline" size={size} onClick={told(`Size “${size}”`)}>{size}</Button>)}
              <Tip label="Add"><Button variant="outline" size="icon" aria-label="Add" onClick={told('“Add”')}><Plus /></Button></Tip>
            </span>
          </Row>
          <Row label="Disabled" note="Half strength, and says why in words nearby"><Button disabled>Not now</Button></Row>
        </Part>

        <Part name="Close button" file="components/haligtree/ui.tsx">
          <Row label="CloseBeside" note="✕ only ever means gone; its tip says “Close  Esc”"><CloseBeside onClose={told('Closed')} /></Row>
        </Part>

        <Part name="Colour circles" file="components/haligtree/dot.tsx">
          <Row label="InkDot" note="A thing's own colour"><span className="flex gap-3">{(['red', 'yellow', 'green', 'blue', 'purple'] as const).map((one) => <InkDot key={one} ink={`var(--tt-color-text-${one})`} size={3} />)}</span></Row>
          <Row label="Swatch" note="One to pick: a tick and a stronger halo, never a ring"><span className="flex gap-2">{(['red', 'yellow', 'green', 'blue', 'purple'] as const).map((one) => <Swatch key={one} color={`var(--tt-color-text-${one})`} on={one === 'green'} />)}</span></Row>
        </Part>

        <Part name="Page tabs" file="components/haligtree/tab-chips.tsx">
          <Row label="TabChips" note="Plain pills; ← and → move along">
            <TabChips name="design-language" tabs={[{ value: 'one', label: 'Notes' }, { value: 'two', label: 'Tasks', count: 12 }, { value: 'three', label: 'Cards' }]} value={tab} onChange={setTab} />
          </Row>
        </Part>

        <Part name="Chips" file="components/haligtree/display.tsx">
          <Row label="Chips" note="Filter chips keep one width on or off">
            <Chips options={[{ id: 'notes', label: 'Notes' }, { id: 'gems', label: 'Gems' }, { id: 'tasks', label: 'Tasks' }]} on={(id) => chips.includes(id)}
              pick={(id) => setChips((now) => (now.includes(id) ? now.filter((one) => one !== id) : [...now, id]))} />
          </Row>
        </Part>

        <Part name="Choices" file="components/haligtree/settings-show.tsx">
          <div className="px-4 pb-4">
            <Choices label="Corners" on={(id) => id === corner} pick={setCorner} options={[
              { id: 'soft', label: 'Soft', show: <span className="absolute inset-3 rounded-xl border border-foreground/20 bg-accent/40" /> },
              { id: 'square', label: 'Square', show: <span className="absolute inset-3 rounded-none border border-foreground/20 bg-accent/40" /> }
            ]} />
          </div>
        </Part>

        <Part name="Switch" file="components/ui/switch.tsx">
          <Row label="On or off at once" note="Plays up for on, down for off"><Switch checked={on} onCheckedChange={setOn} aria-label="On or off at once" /></Row>
          <Row label="Small" note="Beside a compact row"><Switch size="sm" checked={small} onCheckedChange={setSmall} aria-label="Small" /></Row>
        </Part>

        <Part name="Slider" file="components/ui/slider.tsx">
          <Row label="Amount" note={`${amount}%`}>
            <Slider aria-label="Amount" className="w-40 cursor-pointer" min={0} max={100} step={1} value={[amount]} onValueChange={([value]) => setAmount(value)} />
          </Row>
        </Part>

        <Part name="Text field" file="components/ui/input.tsx, components/haligtree/ui.tsx">
          <Row label="Input" note="Focus turns the border darker; never a stock spinner"><Input className="w-48" placeholder="Type here" value={typed} onChange={(event) => setTyped(event.target.value)} /></Row>
          <Row label="PropInput" note="A property field that saves as you leave it"><PropInput icon={Tag} value={who} placeholder="Waiting on" onSave={setWho} lead="Waiting on" /></Row>
        </Part>

        <Part name="Menus" file="components/haligtree/row-menu.tsx, options-menu.tsx">
          <RowMenu items={[
            { island: 'Elsewhere', rows: [{ label: 'Open to the side', hint: 'A click opens it, so no plain “Open”', run: told('“Open to the side”') }, { label: 'Copy link', run: told('“Copy link”') }] },
            { island: 'Change', rows: [{ label: 'Rename', keys: '⌘R', run: told('“Rename”') }, { label: 'Move to the Bin', danger: true, run: told('“Move to the Bin”') }] }
          ]}>
            <div data-row className="px-4 py-2.5 hover:bg-accent/60">
              <div className="text-body text-foreground">RowMenu and MenuIsland</div>
              <p className="mt-0.5 text-meta text-muted-foreground">Right-click this row: its rows grouped in labelled islands, the danger row last in red</p>
            </div>
          </RowMenu>
          <Row label="OptionsMenu" note="A page’s “…”: switches, actions and the app’s theme, each part under its name">
            <OptionsMenu label="More" side="bottom" align="end" sections={[
              { label: 'Show', items: [{ label: 'Pictures', hint: 'Beside each row', on, set: setOn }, { label: 'Counts', on: small, set: setSmall }] },
              { label: 'Look', items: ['theme', 'sounds'] }
            ]} />
          </Row>
        </Part>

        <Part name="Popover" file="components/ui/popover.tsx">
          <Row label="A popover of islands" note="Its rows grouped in islands, PanelRow and PanelAction inside">
            <Popover>
              <PopoverTrigger asChild><Button variant="outline" size="sm">Open</Button></PopoverTrigger>
              <PopoverContent align="end" className={`w-72 gap-0 p-2 text-control ${POP_ISLANDS}`}>
                <div className="mf-panel-names">
                  <Island compact title="This example">
                    <PanelAction icon={Link2} label="Copy link" onClick={told('“Copy link”')} />
                    <PanelAction icon={Pencil} label="Rename" onClick={told('“Rename”')} />
                    <PanelRow label="Looked back"><Switch checked={on} onCheckedChange={setOn} aria-label="Looked back" className="justify-self-end" /></PanelRow>
                  </Island>
                </div>
              </PopoverContent>
            </Popover>
          </Row>
        </Part>

        <Part name="Island" file="components/haligtree/ui.tsx">
          <Row label="IslandRow" note="A row in a page’s island: its name, a quiet line under it, its control at the right"><Switch checked={on} onCheckedChange={setOn} aria-label="IslandRow" /></Row>
          <Row label="Rows divide by hairlines" note="Every island on this page is the same part" />
        </Part>

        <Part name="PanelRow" file="components/haligtree/ui.tsx">
          <div className="p-2 text-control">
            <PanelRow label="Reminder"><span className="flex min-h-7 items-center">A name column, the field on its right</span></PanelRow>
            <PanelRow label="Looked back"><Switch checked={small} onCheckedChange={setSmall} aria-label="Looked back" className="justify-self-end" /></PanelRow>
            <PanelAction icon={Trash2} label="PanelAction: an action among a panel’s rows" onClick={told('PanelAction')} />
          </div>
        </Part>

        <Part name="Section head" file="components/haligtree/ui.tsx">
          <div className="px-4 py-3"><SectionHead chip="Part" n={1} title="Heads a section on a page of several kinds" /></div>
          <Row label="Where" note="Every part of Home, the Feed, Review’s end, What Haligtree can do, and the Journal’s Week, Month and Year pages. The chip names the kind of part; the number is the page’s own count, so a hidden part leaves no gap." />
        </Part>

        <Part name="Tooltip" file="components/haligtree/ui.tsx (Tip)">
          <Row label="Tip" note="Opens after 600ms at rest; the action and its keys, two spaces apart">
            <Tip label="Close  Esc"><Button variant="outline" size="sm" onClick={told('The tip’s button')}>Point at me</Button></Tip>
          </Row>
        </Part>

        <Part name="Notice" file="components/haligtree/ui.tsx (toast)">
          <Row label="toast" note="The one notice, with Undo; its colour means that kind of event and no other">
            <span className="flex gap-1.5">
              <Button variant="outline" size="sm" onClick={() => toast('A notice, with Undo', () => toast('Undone', undefined, 'info'), 'info')}>Show a notice</Button>
              <Button variant="outline" size="sm" onClick={() => toast('Not saved: the disk is full', undefined, 'error')}>Show a failure</Button>
            </span>
          </Row>
        </Part>

        <Part name="Questions" file="components/haligtree/ui.tsx (askSure)">
          <Row label="askSure" note="Never a browser box; red when it deletes, anchored at what asked">
            <Button variant="outline" size="sm" onClick={(event) => void askSure('Delete this example?', 'Nothing is deleted: this page only shows the question.', 'Delete', { danger: true, at: event.currentTarget })}>Ask</Button>
          </Row>
        </Part>

        <Part name="Keycap" file="components/haligtree/ui.tsx (Kbd)">
          <Row label="Kbd" note="Every key drawn as a keycap, inside a sentence too"><span className="flex gap-1"><Kbd>⌘</Kbd><Kbd>K</Kbd></span></Row>
        </Part>

        <Part name="Empty" file="components/haligtree/ui.tsx">
          <Empty compact title="Nothing here yet">A page of nothing says one plain line, typed in.</Empty>
        </Part>

        <Part name="Orb" file="components/haligtree/orb.tsx">
          <Row label="Every real wait" note="The dotted orb and its shimmering words, with “Stop” where the job can be given up; never grey bars">
            {waiting ? <Orb label="Reading your library…" stop={() => setWaiting(false)} /> : <Button variant="outline" size="sm" onClick={() => setWaiting(true)}>Show the wait</Button>}
          </Row>
        </Part>

        <Part name="Hint words" file="components/haligtree/ui.tsx (Typed)">
          <div className="px-4 py-3 text-body text-muted-foreground"><Typed text="A hint sentence types in, a beat after the page appears, paced like someone writing it." /></div>
        </Part>

        <Part name="Printed things" file="components/haligtree/print.css, print.tsx, card-face.tsx, day-done.tsx, digest-ticket.tsx, lib/stock.ts">
          <div className="grid gap-5 px-4 py-4 @[44rem]/page:grid-cols-2">
            {[false, true].map((paper) => (
              <div key={`${paper}`} className="mf-card-room">
                <CardSide stock="green" paper={paper}>
                  <CardPanel print={{ name: 'Haligtree' }} stock="green" paper={paper} />
                  <div className="mf-side-head">
                    {paper ? <><p className="mf-asked mf-clear">What is it printed in?</p><p className="mf-answer" data-long="big">One ink</p></> : <p className="mf-ask" data-size={1}>A card is printed in <LooseWord />.</p>}
                    <p className="mf-of mf-clear"><DeckMark />{paper ? 'Paper, and the deck’s own colour as its ink' : 'The deck’s colour as card'}</p>
                  </div>
                  <div className="mf-side-foot"><CardNumber at={paper ? 4 : 3} of={12} /></div>
                </CardSide>
              </div>
            ))}
            <DayDone title="A stamp says something" said="cards" by="a large worn figure says how many" figure={21} cards={[]} />
            <div className="flex flex-wrap content-center items-center gap-3">
              {(['blue', 'orange', 'green', 'purple', 'red', 'yellow'] as const).map((stock, n) => <MiniStamp key={stock} stock={stock} of={{ name: stock }} mark={num(n + 1)} />)}
              <span className="mf-worn text-[4rem] leading-none text-foreground">39</span>
            </div>
            <div data-design-ticket className="mf-stockpaper bg-(--st) px-5 py-4 text-[#1a1715]" style={{ '--st': '#f8f2e6' } as React.CSSProperties}>
              <p className="mf-printed text-[2.6rem] leading-none">Week fifty one</p>
              <p className="mf-clear mt-2 text-meta">Small print stands over the flecks, whole</p>
            </div>
          </div>
          <Row label="When" note="Cut paper you look at: study cards, stamps, tickets. Never a menu, a panel, a list or a note" />
        </Part>

        <Part name="A working sheet" file="components/haligtree/sheet.tsx, sheet.css">
          <div className="flex justify-center p-6">
            <div className="sht w-full max-w-[460px]">
              <h2>1,000 rows on this sheet</h2>
              <p className="sht-say">Its heading and its keys stay; the rows scroll between them.</p>
              <SheetRows items={rows} keyOf={(row) => row}>
                {(row) => <div className="sht-row"><span className="sht-name">{row}</span><SheetCheck on={on} onChange={setOn}>Taken</SheetCheck></div>}
              </SheetRows>
              <div className="sht-foot">
                <span className="sht-left"><TickAll all={on} onAll={setOn} /></span>
                <SheetKeys><SheetCancel onClick={told('Cancel')} /><Key main cap="⌘↵" capSaid="Command Return" onClick={told('Use these')}>Use these</Key></SheetKeys>
              </div>
            </div>
          </div>
        </Part>

        <Part name="VirtualList" file="components/haligtree/ui.tsx">
          <div className="h-48 overflow-y-auto overscroll-contain px-2 py-1">
            <VirtualList items={rows} keyOf={(row) => row} estimate={32}>
              {(row) => <div data-row className="flex h-8 items-center rounded-sm px-2 text-control hover:bg-accent/60">{row}</div>}
            </VirtualList>
          </div>
        </Part>

        <Part name="SortableList" file="components/haligtree/sortable.tsx">
          <div className="py-1">
            <SortableList items={order} keyOf={(one) => one} onMove={(id, target, after) => setOrder((now) => {
              const rest = now.filter((one) => one !== id)
              const at = rest.indexOf(target) + (after ? 1 : 0)
              return [...rest.slice(0, at), id, ...rest.slice(at)]
            })}>
              {(items) => items.map((one) => (
                <SortableRow key={one} id={one} glide={`design-${one}`}>
                  <div className="flex h-8 items-center px-4 text-control">{one}</div>
                </SortableRow>
              ))}
            </SortableList>
          </div>
        </Part>
      </div>
      {/* Wider than the column: the report's pieces are made for a page, 360 to 1,900 across. */}
      <div className="list-edge"><ReportPieces /></div>
    </Page>
  )
}
