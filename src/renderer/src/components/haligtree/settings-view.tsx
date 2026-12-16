import { lacks, meets, useCaps } from '@/lib/needs'
import { useMinute } from '@/lib/clock'
import { TopCountChips } from './tab-chips'
import { topCount, topName } from '@/lib/tasks'
import { folders, moveFoldersAgain, putFoldersBack } from '@/lib/folders'
import { calendar } from '@/lib/mac-calendar'
import { SunSetting } from './sun-setting'
import { eveningAt } from '@/lib/sun'
import { SidePeek } from './page-peeks'
import { HabitList } from './habits'
import { WRAP_SETTING, openWrap } from './wrap-story'
import { musicSample } from './wrap-music'
import iconBronze from '@/assets/app-icon/bronze.png'
import iconGold from '@/assets/app-icon/gold.png'
import { WorkdaySample } from './week-fit'
import { lengthSaid } from '../../../../main/day-load'
import { Children, createContext, isValidElement, useContext, useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react'
import { useStepped } from '@/lib/nav'
import { PACKS, SCAPES, TICKS, scapeSample, type Scape, chime, click, setVolume, soundOn, step, tickSample, type PackName, type TickSound } from '@/lib/sound'
import { NOTE_FONTS } from '@/lib/editor-setup'
import { CalendarDays, Check, ChevronDown, FlaskConical, FolderPlus, Image as ImageIcon, Keyboard, Pin, Play, Plus, RotateCcw, Shuffle, Star, type LucideIcon } from 'lucide-react'
import { SecondZoneSetting } from './calendar-events'
import InfoCircleIcon from '@/components/ui/info-circle-icon'
import CameraIcon from '@/components/ui/camera-icon'
import CameraOffIcon from '@/components/ui/camera-off-icon'
import { allThemes, applyTheme, customThemes, importTheme, removeTheme, restoreTheme, themeName } from '@/lib/theme'
import { KeysEditor, Marked } from './shortcut-sheet'
import { keyFor } from '@/lib/keys'
import { Swatch } from '../theme/theme-picker'
import { StylePicker } from '../theme/style-picker'

import { Slider } from '@/components/ui/slider'
import { Input } from '@/components/ui/input'
import { Switch as PlainSwitch } from '@/components/ui/switch'
import { FitToMe } from './study'
import { onboarding, tryWelcome, useOnboarding } from '@/lib/onboarding'
import { useCaptures, inInboxWindow } from '../capture-list'
import { appSizeOf, call, unloaded, useLive, haligtree, windowRootSize, type BackupStatus, type GiphyMedia, type GiphyPin, type Item, type MomentKind, type Settings } from '@/lib/haligtree'
import { wearFinish } from './review-toolbar'
import { Chips } from './display'
import { BACK_KINDS, backAll, backPerWeek, backSaid, type BackKind, type BackLevel } from '../../../../main/come-back'
import { setBack } from '@/lib/come-back'
import { fromZotero } from '@/lib/cite'
import { AS_YOU_TYPE } from '@/lib/free-sites'
import { HOME_GOALS, goalsForHome, moveOnHome, openOnes, setOnHome, useHomeGoals } from './goals-view'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Avatar, markMe } from './avatar'
import { isMe, pickAvatar, setAvatar, useAvatar, useMe } from '@/lib/people'
import { pickFiles } from '@/lib/pick-files'
import { setPageWidth, widthOf, type PageWidth } from '@/lib/reading'
import { SoundPacks } from './sound-packs'
import { FontPicker } from './font-picker'
import { TEXT_SIZES } from '@/lib/editor-setup'
import { SCRUB, ScrubField } from '../pdf/scrub-field'
import { BackToTop, MoreBelow, Kbd, Rolling, Tip, ask, jumpTo, listEnd, quietly, refuse, stopJob, toast, useSmooth, waiting, whyFailed } from './ui'
import { PermissionCount, PermissionRows, usePermissions } from './permissions'
import { working } from './beam'
import { Term } from './term'
import { Button } from '@/components/ui/button'
import { Orb } from './orb'
import { LINGER } from './getting-started'
import { tryCelebration } from './celebrate'
import { drawingFor, GrainFill, PAINTED } from './grain'
import { PageContents } from './page-contents'
import { SectionSearch, SectionTabs } from './section-tabs'
import { ReaderCard, StampLedger, sinceSaid, type Facts } from './reader-card'
import { DeckFace } from './deck-shelf'
import { StartFresh } from './start-fresh'
import { BarCustomize } from './bar-choice'
import { BoxDimPreview, CentredPreview, GlancePreview, HideButtonsPreview, OneLinePreview, SidePanelPreview } from './capture-previews'
import { CoverChoice, DimPreview, FolderStrips, InFinder, isBuiltInScenery } from './settings-looks'
import { builtInScenery } from '@/lib/built-in-scenery'
import { sourceOf } from '../../../../main/moment-source'
import { byKeys, spring, still, useFirstVisit } from '@/lib/motion'
import { Highlight, useChosen, useFluidHover, Weighted } from './glide'
import { detent, falloff } from '@/lib/proximity'
import { stepTap } from '@/lib/haptics'
import { AliveIcon } from '@/components/ui/alive-icon'
import DownloadIcon from '@/components/ui/download-icon'
import UploadIcon from '@/components/ui/upload-icon'
import { ago, dayjs, num, weekdayName, plural, wrapNow } from '../../../../main/dates'
import { TomorrowPreview } from './tomorrow-lines'
import { BOX_TABS, SECTIONS as PLACES, ShowList, shownPages, startPageOf } from './places'
import { SpellLanguages } from './spell-languages'
import { isMac } from '@/lib/tiptap-utils'
import { currentVim, onVimChange, setVim, VIM_LINES } from '@/lib/vim'
import { useStoredFlag } from '@/lib/use-stored-flag'
import { cn } from '@/lib/cn'
import { RECORDING_KINDS } from '@/lib/recordings'
import { SANDBOX, enterSandbox, leaveSandbox, startSandboxOver } from '@/lib/sandbox'
import { HoldButton } from './hold-button'
import { SiteBlockField, openAutomation, useBlockRefused } from './site-block-field'
import { HUES, askBook, askCards, bookCardNow, bookCardOf, deleteBook, markInk, moveBook, newBook, renameBook, switchBook, useShelf, type Book } from '@/lib/books'
import { SortableList, SortableRow } from './sortable'
import { BookMark, bookMenu } from './books'
import { RowMenu, openFromGrip } from './row-menu'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import { NameInPlace } from './name-in-place'
import { useHere } from '@/lib/split'
import { Lead, plain } from './lead'
import { backedUpAgo, chooseBackupFolder } from '@/lib/backups'
import { ThemeDial } from './theme-dial'
import { TimeField } from './time-field'
import { LongNamesSetting, RecordingNames } from './long-names'
import { MOOD_INK } from './mood'
import { folderChoices, tocChoices, type DeskLevel, StepAsideSample, BlurSample, DatesSample, OffersSample, DayHintsSample, FoldSample, LineJumpSample, LineNumbersSample, TypePauseSample, SpellSample, TimeGoneSample, TitleTopSample, TypewriterSample, DimLinesSample, Choices, CountSample, ListPictureSample, MarksSample, MiniBubble, MotionSample, PictureSample, POSTCARD_BORDERS, TempusSample, ThemeFileGuide, ThemeTiles, barChoices, boxPlaceChoices, boxScreenChoices, bubbleChoices, highlightChoices, paperChoices, pictureSizeChoices, propsPlaceChoices, tagLookChoices, IconColourSample, menuIconChoices, linkChoices, dockChoices, LockSample, meaningChoices, pillSitsChoices, postcardChoices, handChoices, saveStarterTheme, stickyChoices, timerShowsChoices, widthChoices, TranscribeSample, TalkSample, citeStyleChoices, citeModeChoices, deskChoices, deskLevel, DESK_RULES, ThoughtBarSample, Win, Words, Column, COLUMN_OF, DarkFrame, AccentSwatches, SidebarLookChoice, SidebarSideChoice, SidebarStyleChoice, WritingViewChoice } from './settings-show'
import { useDeskAway } from '@/lib/desk-away'
import { BookOpen as BookHeart, Brain, HardDrive, CircleHelp as LifeBuoy, ListTodo as ListChecks, Camera as Mountain, Brush as Palette, Pencil as PenLine, Sparkles, Volume2, X } from '@/components/ui/icons'
import { APP_NAME, OLDER_CAPTURES } from '../../../../main/name'
import { forgives } from '@/lib/slash-rank'
import { quoted } from '../../../../main/clip'

/**
 * What the search at the top asks for, and whether the island a row sits in
 * matched it by its own heading (then every row in it shows).
 */
const Query = createContext({ query: '', all: false })
/** The title of the setting a control sits in: its name for VoiceOver, unless it is given its own. */
const SettingName = createContext<string | undefined>(undefined)
function Switch(props: React.ComponentProps<typeof PlainSwitch>): React.JSX.Element {
  const name = useContext(SettingName)
  return <PlainSwitch aria-label={name} {...props} />
}
// A slip of the keys still finds it, as in the / menu: "apperance" is Appearance.
/**
 * Whether Settings is being browsed, not searched. A search draws every page
 * at once, so the Celebrations rows wait until their page is opened before
 * reading your folder and files: typing never reads them, and never asks
 * macOS for leave to. (Scenery's folders are read by Scenery itself anyway.)
 */
const useBrowsing = (): boolean => !useContext(Query).query.trim()
const matches = (query: string, ...texts: string[]): boolean => !query.trim() || texts.join(' ').toLowerCase().includes(query.trim().toLowerCase()) || forgives(query, texts.join(' '))

/**
 * One setting, as a row in an island the way System Settings groups them: its
 * name and what it changes on the left, the control on the right. Where the
 * words would be squeezed narrower than a short line, the control drops under
 * them instead. Anything set under it (`below`) takes the full width.
 * Searched for and not matching, it is not there at all.
 */
/**
 * Only where AeroSpace is installed: it hides windows on other workspaces by
 * moving them to a corner. Haligtree brings its stickies along to the workspace
 * you switch to; this rule keeps AeroSpace from tiling them on the way.
 */
const AEROSPACE_RULE = `[[on-window-detected]]
if.app-id = 'com.starskourge.haligtree'
run = 'layout floating'`
function AeroSpaceSetting(): React.JSX.Element | null {
  const [here, setHere] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => void window.api.aerospace().then(setHere).catch(() => undefined), [])
  if (!here) return null
  return (
    <Setting title="Stickies with AeroSpace" note="Add this rule to ~/.aerospace.toml so your stickies float instead of being tiled." more="Then they follow you to each workspace." keywords="aerospace tiling window manager workspace stickies float rule toml glitch disappear"
      below={<pre data-aerospace-rule className="overflow-x-auto rounded-md border bg-accent/40 px-3 py-2 font-mono text-control leading-snug text-foreground">{AEROSPACE_RULE}</pre>}>
      <Button variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(AEROSPACE_RULE).then(() => (chime('copy'), setCopied(true), setTimeout(() => setCopied(false), 1600)))}>{copied ? 'Copied' : 'Copy the rule'}</Button>
    </Setting>
  )
}

/**
 * Quick capture's side panel (Inbox, Tasks, Review, Saved), shut to start: the box alone is quick capture.
 * The same choice ⌘\ makes in the box, kept where the box keeps it, so either way it is the one setting.
 */
function BoxPanelSetting({ oneLine }: { oneLine: boolean }): React.JSX.Element {
  const [on, setOn] = useStoredFlag('boxPanel', false, ['open', 'closed'])
  return (
    <Setting title="Side panel in quick capture" note="Your Inbox, Tasks, Review and Saved beside the writing." more="Off to start: quick capture is the box alone. ⌘\ in quick capture shows or hides it too." off={oneLine && 'With “One line to start” on, the panel opens with ⌘\\.'} keywords="side panel inbox tasks review saved recent lists beside quick capture box window wide">
      <SidePanelPreview on={on} />
      <Switch checked={on} onCheckedChange={setOn} />
    </Setting>
  )
}

/** A slider's value beside it: one width for every slider, so the sliders line up down a section. */
const SLIDER_VALUE = 'w-24 text-right tabular-nums'

/** A page's address said short: its site, then as much of its path as fits. */
const shortPage = (url: string): string => {
  try {
    const { hostname, pathname } = new URL(url)
    return `${hostname.replace(/^www\./, '')}${pathname === '/' ? '' : pathname}`
  } catch {
    return url
  }
}

/** The apps and pages notes came from, most first: shown under "Where your notes come from" while it is on. */
/**
 * Under “Keep the words you had picked”, once it is on: whether the Mac lets Haligtree read them. Asked once as it is
 * switched on (the Mac's own question); refused, a line says so with the way to allow it. Read again as you come back.
 */
function PickedAccess(): React.JSX.Element | null {
  const [allowed, setAllowed] = useState<boolean | null>(null)
  useEffect(() => {
    const look = (): void => void window.api.haligtree<boolean>('box:picked-access', 'look').then(setAllowed, () => setAllowed(false))
    look()
    window.addEventListener('focus', look)
    return () => window.removeEventListener('focus', look)
  }, [])
  if (allowed !== false) return null
  return (
    <span data-picked-access className="flex flex-wrap items-center gap-x-2 gap-y-1 animate-in fade-in-0 duration-200">
      Your Mac does not let Haligtree read picked words yet. Allow it under Privacy & Security, Accessibility.
      <Button variant="outline" size="sm" className="h-6 px-2 text-xs" onClick={() => (chime('tap'), void window.api.haligtree('box:picked-access', 'open'))}>Open Accessibility…</Button>
    </span>
  )
}

function FromStat(): React.JSX.Element {
  const stat = useLive(haligtree.captureFromStat, null as { apps: { name: string; n: number }[]; pages: { url: string; n: number }[] } | null, [], ['capture'])
  if (!stat) return <div className="h-6" />
  if (!stat.apps.length && !stat.pages.length) {
    return <p data-from-stat="empty" className="animate-in fade-in text-meta text-muted-foreground">No note has an app or page kept with it yet. The next one saved in quick capture counts here.</p>
  }
  const column = (title: string, rows: { key: string; label: string; n: number; href?: string }[]): React.JSX.Element => (
    <div className="min-w-0">
      <div className="mb-1 text-meta font-medium text-(--mf-muted-strong)">{title}</div>
      {rows.length ? (
        <ol className="flex flex-col">
          {rows.map((row) => (
            <li key={row.key} className="flex items-baseline justify-between gap-3 py-0.5">
              <span className="min-w-0 truncate text-body text-foreground" title={row.href ?? row.label}>{row.label}</span>
              <span className="shrink-0 text-meta tabular-nums text-muted-foreground">{row.n.toLocaleString()} {row.n === 1 ? 'note' : 'notes'}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-meta text-muted-foreground">None yet: a page is kept only from a browser you let quick capture read.</p>
      )}
    </div>
  )
  return (
    <div data-from-stat className="animate-in fade-in grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {column('Apps', stat.apps.map((app) => ({ key: app.name, label: app.name, n: app.n })))}
      {column('Pages', stat.pages.map((page) => ({ key: page.url, label: shortPage(page.url), n: page.n, href: page.url })))}
    </div>
  )
}

export function Setting({ title, aka, children, note, more, below, beside, keywords = '', under = false, off, anchor }: {
  title: string
  /** A name for its row on the page (data-setting-anchor), to bring it into view when it is asked for from elsewhere. */
  anchor?: string
  /** What the one-line note had no room for, behind a “?” beside the title. Searched too. */
  more?: string
  /** Why its control is greyed out now, or why it has no effect yet, said under it in plain words (“Turn “Sounds” on to change this”). */
  off?: ReactNode
  /** Haligtree's own word for it, after the plain name: clicked, it opens what the word means. */
  aka?: string
  children?: ReactNode
  note: string
  below?: ReactNode
  /**
   * Something large set beside the words instead of under them (the reader
   * card): the words keep to the top, it takes the right, and on a narrow
   * pane it drops under them, centred.
   */
  beside?: ReactNode
  /** More words it is found by: the names of what it offers, a theme's or a font's. */
  keywords?: string
  /** A choice within the row above it, set in a little under it. */
  under?: boolean
}): React.JSX.Element | null {
  const { query, all } = useContext(Query)
  if (!all && !matches(query, title, plain(note), `${keywords} ${aka ?? ''} ${more ?? ''}`)) return null
  const shown = all ? '' : query
  return (
    // Found by its own name, not only by a word in its lines: such a setting's group is listed first (main.css
    // [data-listing]), so "line num" gives Line numbers before Handwriting, whose words say "lines" (13 Dec frames).
    // A choice that belongs to the row above hangs off it on a tree line, as every nested thing in the app does, with no
    // divider between them (the owner, 15 Dec, of “Jump by line numbers” set in under “Vim keys”: "is this a tree not
    // following our tree standard"). Two or more in a row share one line down to the last.
    <div data-setting data-setting-title={title} data-setting-anchor={anchor} data-title-hit={(!all && !!query.trim() && title.toLowerCase().includes(query.trim().toLowerCase())) || undefined} data-setting-under={under || undefined}
      className={`relative py-3 pr-4 ${under ? 'pl-9' : 'pl-4'} [&:has(+[data-setting-under])]:border-b-0`}>
      {under && (
        <>
          <span aria-hidden data-tree-line className="pointer-events-none absolute -top-1 left-[1.375rem] h-[1.625rem] w-2.5 rounded-bl-[6px] border-b border-l border-foreground/20" />
          <span aria-hidden className="pointer-events-none absolute -top-1 bottom-0 left-[1.375rem] hidden border-l border-foreground/20 [[data-setting-under]:has(+[data-setting-under])>&]:block" />
        </>
      )}
      <div className={`flex flex-wrap justify-between gap-x-6 ${beside ? 'items-start gap-y-4' : 'items-center gap-y-2'}`}>
        <div className="min-w-0 flex-[1_1_13rem]">
          <div className="text-body font-medium text-foreground"><Marked text={title} query={shown} />{aka && <span className="ml-1.5 font-normal text-muted-foreground">(<Term>{aka}</Term>)</span>}
            {more && (
              <Tip label={more}>
                <button type="button" data-setting-more aria-label={`More about ${quoted(title, 80)}`} className="relative after:absolute after:-inset-1 after:rounded-full shrink-0 ml-1.5 inline-grid size-4 translate-y-[-1px] place-items-center rounded-full border border-border align-middle text-[0.625rem] leading-none font-semibold text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">?</button>
              </Tip>
            )}
          </div>
          {/* Dia's way: the lead-in in bold says it, the rest is there for whoever wants it. */}
          <p className="mf-prose mt-0.5 max-w-md text-meta leading-snug text-muted-foreground [&_strong]:font-medium [&_strong]:text-(--mf-muted-strong)"><Lead text={note} show={(words) => <Marked text={words} query={shown} />} /></p>
          {off && <p data-setting-off className="mt-1 text-meta text-muted-foreground">{off}</p>}
          {/* With something large beside the words (the reader card), what goes under them stays in their column, filling it, not under the book. */}
          {beside && below}
        </div>
        {beside && <div className="mx-auto shrink-0">{beside}</div>}
        {children && <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2 text-control"><SettingName.Provider value={title}>{children}</SettingName.Provider></div>}
      </div>
      {!beside && below}
    </div>
  )
}

/**
 * The sections down the left, the way Raycast's settings list them, one on
 * the right at a time. Each icon is drawn like the main sidebar's: the
 * theme's own hue, softened until it is the one you are on. A Group names its
 * section; one whose section is not listed here would never show, so a new
 * section goes in this list too.
 */
const SECTIONS: { title: string; icon: LucideIcon; tint: string }[] = [
  { title: 'Your book', icon: BookHeart, tint: 'orange' },
  { title: 'Appearance', icon: Palette, tint: 'purple' },
  { title: 'Writing', icon: PenLine, tint: 'orange' },
  { title: 'What comes back to you', icon: Sparkles, tint: 'yellow' },
  { title: 'Review', icon: Brain, tint: 'pink' },
  { title: 'Tasks', icon: ListChecks, tint: 'green' },
  { title: 'Calendar', icon: CalendarDays, tint: 'blue' },
  { title: 'Scenery', icon: Mountain, tint: 'green' },
  { title: 'Sound', icon: Volume2, tint: 'red' },
  { title: 'Import and backups', icon: HardDrive, tint: 'gray' },
  { title: 'Keys', icon: Keyboard, tint: 'purple' },
  { title: 'Help', icon: LifeBuoy, tint: 'blue' }
]
/** The section on show, unless a search shows every section's matches. */
const Shown = createContext('')

/** Settings that belong together, in one rounded island under a heading (or straight on the page, `bare`, for one that is a picture of its own, the reader card). Gone while a search leaves none of them, or while another section is on show. */
function Group({ title, section = title, bare = false, aside, children }: { title: string; section?: string; bare?: boolean; /** Beside the heading, on the right: a count (Permissions' "3 of 7 granted"). */ aside?: ReactNode; children: ReactNode }): React.JSX.Element | null {
  const { query } = useContext(Query)
  const shown = useContext(Shown)
  if (!query.trim() && section !== shown) return null
  return (
    <Query.Provider value={{ query, all: !!query.trim() && matches(query, title, section) }}>
      <GroupIsland title={title} section={section} query={query} bare={bare} aside={aside}>{children}</GroupIsland>
    </Query.Provider>
  )
}

/** A group as it appears: a section picked with a click brings its groups in one after another; one reached by keys or a search is simply there. */
/** Searching, the rows found by their own name come first in their island, each with the choices set in under it
 * (`under`), so "line num" gives Line numbers (and its Relative) before Math as you type, found only by its words. */
function nameFirst(children: ReactNode, query: string): ReactNode {
  const q = query.trim().toLowerCase()
  if (!q) return children
  const bundles: { hit: boolean; rows: ReactNode[] }[] = []
  for (const one of Children.toArray(children)) {
    const props = isValidElement(one) ? (one.props as { title?: unknown; under?: boolean }) : {}
    if (props.under && bundles.length) bundles[bundles.length - 1].rows.push(one)
    else bundles.push({ hit: typeof props.title === 'string' && props.title.toLowerCase().includes(q), rows: [one] })
  }
  return [...bundles.filter((one) => one.hit), ...bundles.filter((one) => !one.hit)].flatMap((one) => one.rows)
}
function GroupIsland({ title, section, query, bare, aside, children }: { title: string; section: string; query: string; bare: boolean; aside?: ReactNode; children: ReactNode }): React.JSX.Element {
  const first = useFirstVisit(`settings:${section}`)
  const [enter] = useState(() => first && !byKeys())
  return (
    <section data-group={title} className={`mt-6 first:mt-0 [&:not(:has([data-setting]))]:hidden ${enter ? 'mf-rise' : ''}`}>
      {/* Searching, rows from every section show at once, so each island says whose it is. */}
      <div className="mb-2 flex items-center gap-2 px-1">
        <h3 className="text-body font-semibold text-foreground">{query.trim() && <span className="font-normal text-muted-foreground">{section} · </span>}<Marked text={title} query={query} /></h3>
        {aside && <div className="ml-auto flex items-center">{aside}</div>}
      </div>
      <div className={bare ? '' : 'mf-island divide-y divide-border/60 overflow-hidden rounded-xl border bg-accent/25'}>{nameFirst(children, query)}</div>
    </section>
  )
}


/**
 * Settings › Help › Permissions: every macOS permission Haligtree uses, the welcome's own rows (permissions.tsx), with
 * how many are granted beside the heading. A search finds a row by its name or its line, or all by "permission".
 */
function PermissionsGroup(): React.JSX.Element {
  const { stands, grant, reopen, why } = usePermissions()
  const { query } = useContext(Query)
  const all = !query.trim() || matches(query, 'Permissions', 'Help', 'permission privacy allow access macos system settings grant')
  return (
    <Group section="Help" title="Permissions" aside={<PermissionCount stands={stands} />}>
      <PermissionRows setting stands={stands} grant={grant} reopen={reopen} why={why} shows={(name, line) => all || matches(query, name, line)} />
    </Group>
  )
}

/**
 * What a review setting costs, said while it moves: the next 30 days of your
 * own cards run through the scheduler (main's review:cost) at these values.
 * The newest answer wins, so a fast drag never shows an older one last.
 */
export function ReviewCost({ newPerDay, retention, compare = false }: { newPerDay: number; retention: number; compare?: boolean }): React.JSX.Element | null {
  const [cost, setCost] = useState<{ reviews: number; month: number; minutes: number; usual: number } | null>(null)
  const asked = useRef(0)
  useEffect(() => {
    const ask = ++asked.current
    void haligtree.reviewCost(newPerDay, retention).then((found) => ask === asked.current && setCost(found))
  }, [newPerDay, retention])
  if (!cost) return null
  const percent = Math.round(retention * 100)
  const times = cost.usual ? cost.reviews / cost.usual : 1
  return (
    <p data-review-cost data-reviews={cost.reviews} data-minutes={cost.minutes} data-times={compare && percent !== 90 ? times.toFixed(1) : undefined} className="mt-2 text-body text-foreground/90 tabular-nums">
      About <Rolling text={`${plural(cost.month, 'review')}`} /> over the next month, <Rolling text={cost.minutes ? `about ${plural(cost.minutes, 'minute')}` : 'under a minute'} /> a day
      {compare && percent !== 90 && cost.usual > 0 && <>. {percent}%: about <Rolling text={`${times.toFixed(1)}×`} /> the reviews of 90%</>}
    </p>
  )
}

/**
 * A slider that holds its own value while it moves and saves a moment after:
 * read back from the saved settings, quick presses arrived before the last
 * save had, and each one started from the old value.
 *
 * `rest`, the value it comes set to, is a small mark on the track that grows
 * clearer as the thumb comes near. A drag is drawn into it from a little
 * further than the steps either side of it, and a soft tick says it has
 * landed, so the default is easy to find again. The steps beside it can still
 * be reached by hand, and keys step past it like any other value.
 */
function SettingSlider({ value, onSave, onLive, rest, sample, ...props }: { value: number; onSave: (value: number) => void; /** Heard on letting go, at the new value: a sound setting plays itself. */ sample?: (value: number) => void; /** Told each value as the thumb moves, for a preview that follows it. */ onLive?: (value: number) => void; min: number; max: number; step: number; disabled?: boolean; rest?: number }): React.JSX.Element {
  const [held, setHeld] = useState<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  // Let go once the save has come back, so it never flicks to the old value.
  useEffect(() => void (held === value && setHeld(null)), [value, held])
  const shown = held ?? value
  const { min, max, step } = props
  const span = max - min
  // Only a slider of many steps pulls: with a handful, each step is already a detent.
  // One that pulls is tracked in quarter steps underneath, so the pull can be wider than half a step.
  const pulls = rest !== undefined && span / step >= 10
  const fine = pulls ? step / 4 : step
  const snap = (one: number): number => Math.min(max, Math.max(min, Number((min + Math.round((one - min) / step) * step).toFixed(6))))
  const at = (one: number): boolean => rest !== undefined && Math.abs(one - rest) < step / 100
  const place = rest === undefined ? 0 : ((rest - min) / span) * 100
  const near = rest === undefined ? 0 : falloff(shown - rest, span / 4)
  const name = useContext(SettingName)
  return (
    <span data-setting-slider className="relative flex w-40 max-w-full min-w-20 shrink items-center">
      {rest !== undefined && (
        // Where the thumb's middle sits at this value: Radix keeps the thumb inside the track, 6px in at either end.
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-0 h-2 w-0.5 rounded-full bg-foreground"
          style={{ left: `calc(${place}% + ${6 - 0.12 * place}px)`, opacity: (0.22 + 0.5 * near) * (props.disabled ? 0.5 : 1), transform: `translate(-50%, -50%) scaleY(${1 + 0.35 * near})` }} />
      )}
      <Slider
        aria-label={name}
        {...props}
        step={fine}
        className="w-full"
        value={[shown]}
        onValueChange={([raw]) => {
          const keyed = byKeys()
          // A key moves a whole step (the quarter steps are only for the hand).
          const next = keyed
            ? snap(Math.abs(raw - shown) < step ? shown + Math.sign(raw - shown) * step : raw)
            : pulls ? snap(detent(raw, rest!, step * 0.75)) : snap(raw)
          if (next === shown) return
          if (!keyed && at(next)) click('tick')
          // A light trackpad tap a step; the ends and the value it comes set to, firmly.
          stepTap(next, min, max, rest === undefined ? undefined : new Set([snap(rest)]))
          setHeld(next)
          onLive?.(next)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => onSave(next), 250)
        }}
        onValueCommit={([raw]) => (sample ? sample(snap(raw)) : chime('tap'))}
      />
    </span>
  )
}

/**
 * How big the words in notes are, as ⌥⌘+ and ⌥⌘− set it: the same slider as "App size", a stop for each size,
 * the words below growing as it moves, the size beside it and a way back to 100%.
 */
function TextSizeSetting({ value, onSave }: { value: number; onSave: (value: number) => void }): React.JSX.Element {
  const nearest = (size: number): number => TEXT_SIZES.reduce((best, one, index) => (Math.abs(one - size) < Math.abs(TEXT_SIZES[best] - size) ? index : best), 0)
  const [live, setLive] = useState<number | null>(null)
  useEffect(() => void (live === value && setLive(null)), [value, live])
  const shown = Math.round((live ?? value) * 100)
  const preview = (size: number): void => (setLive(size), document.documentElement.style.setProperty('--mf-text-scale', String(size)))
  return (
    <Setting title="Text size" note="How big the words in notes are; ⌥⌘+ and ⌥⌘− do the same." more="Only the words you write grow; “Text and controls size” grows everything." keywords="font text bigger smaller zoom" below={<Sample text />}>
      <SettingSlider min={0} max={TEXT_SIZES.length - 1} step={1} rest={TEXT_SIZES.indexOf(1)} value={nearest(value)} onSave={(at) => onSave(TEXT_SIZES[at])} onLive={(at) => preview(TEXT_SIZES[at])} />
      <span data-text-size={shown} className="w-10 text-right tabular-nums"><Rolling text={`${shown}%`} /></span>
      <Tip label="Back to 100%">
        <Button variant="ghost" size="icon-sm" aria-label="Text back to 100%" disabled={shown === 100} onClick={() => (preview(1), chime('tap'), onSave(1))}><RotateCcw /></Button>
      </Tip>
    </Setting>
  )
}

/**
 * How big the whole app is, as ⌘+ and ⌘− set it: a slider that grows the app
 * as it moves (this window at once, every other window a moment later, when it
 * saves), the size beside it, and a way back to 100%.
 */
function AppSize({ value, onSave }: { value: number; onSave: (value: number) => void }): React.JSX.Element {
  const [live, setLive] = useState<number | null>(null)
  // Let go once the save has come back.
  useEffect(() => void (live === value && setLive(null)), [value, live])
  const shown = live ?? value
  return (
    // Named for what people who find it all too small look for: the words and the buttons, not "the app".
    <Setting title="Text and controls size" note="How big everything is, words and buttons, in every window; ⌘+ and ⌘− do the same." more="⌘0 puts it back. Quick capture, the focus pill and stickies keep their size." keywords="app size zoom scale interface bigger smaller ui font size too small hard to read accessibility large"
      below={<ControlsSample />}>
      <SettingSlider min={80} max={150} step={5} rest={100} value={value} onSave={onSave} onLive={(size) => {
        setLive(size)
        document.documentElement.style.fontSize = windowRootSize(size)
      }} />
      <span data-app-size={shown} className="w-10 text-right tabular-nums"><Rolling text={`${shown}%`} /></span>
      <Tip label="Back to 100%  ⌘0">
        <Button variant="ghost" size="icon-sm" aria-label="Back to 100%" disabled={shown === 100} onClick={() => {
          setLive(100)
          document.documentElement.style.fontSize = windowRootSize(100)
          chime('tap')
          onSave(100)
        }}><RotateCcw /></Button>
      </Tip>
    </Setting>
  )
}

/** A sidebar row and a button as the app draws them, in its own sizes: they grow and shrink with the slider beside them. */
function ControlsSample(): React.JSX.Element {
  return (
    <div data-controls-sample aria-hidden className="mt-3 mb-1 flex items-center gap-3 rounded-lg border border-border/60 bg-background/60 px-4 py-3 text-foreground">
      <span className="inline-flex h-8 items-center gap-2 rounded-md bg-accent px-2.5 text-control"><span className="size-2 rounded-full shrink-0 bg-[var(--tt-color-text-blue)]" />Inbox<span className="text-muted-foreground tabular-nums">12</span></span>
      <span className="text-body">The quick brown fox jumps over the lazy dog.</span>
      <span className="ml-auto inline-flex h-8 items-center rounded-md border border-border px-3 text-control">Keep</span>
    </div>
  )
}

/** A number box that saves a number, never the empty field you pass through on the way to one. */
function NumberSetting({ value, onSave, label }: { value: number; onSave: (value: number) => void; label: string }): React.JSX.Element {
  // Every number in Settings is the one scrub field: drag sideways, ↑ ↓, click to type, sums too (+5, 20*2).
  return <ScrubField label={label} min={0} max={9999} value={value} onChange={onSave} className={SCRUB} />
}

/** Said on a bubble setting while the session timer shows in the note alone: it has no bubble to change until it does. */
/**
 * What a setting waits on, said quietly with the one click that turns it on in place: “Needs “Blurring”. Turn on
 * Blurring”. Never an error's look: nothing is wrong, one thing is just off.
 */
function Needs({ what, turnOn }: { what: string; turnOn: () => void }): React.JSX.Element {
  return (
    <span data-needs={what}>
      Works with “{what}”, now off.{' '}
      <button type="button" data-needs-on className="cursor-pointer font-medium text-foreground underline decoration-foreground/25 underline-offset-2 transition-colors hover:decoration-foreground/60"
        onClick={() => (chime('on'), turnOn())}>Turn on {what}</button>
    </span>
  )
}

function BubbleOff({ set }: { set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  return (
    <span data-bubble-off className="flex flex-wrap items-center gap-x-2 gap-y-1">
      Shows when “Session timer shows in” is “The bubble” or “Both”.
      <Button variant="outline" size="sm" className="h-6 px-2 text-xs" onClick={() => (chime('settled'), set({ focusShows: 'both' }))}>Show both</Button>
    </span>
  )
}

/**
 * The settings. Each one is a value read in one place, and each says what it
 * changes in a sentence, so a setting never needs looking up.
 */
/** The pages Haligtree can open to, Home first. */
const START_PAGES = ['day', 'home', 'articles', 'inbox', 'today', 'review', 'calendar']

/** A small window with its sidebar on one side, for the side's tiles. */

/**
 * The window with its sidebar hidden, which slides out as a card over the page while the sample is pointed at, as the
 * real one does at the window's edge.
 */
function PeekSample({ side, on }: { side: 'left' | 'right'; on: boolean }): React.JSX.Element {
  return (
    <span data-peek-sample className="group/peek relative block h-12 w-24 shrink-0">
      <Win side={false} tabs className="absolute inset-0"><Words width="80%" /></Win>
      {on && (
        <span className={`absolute inset-y-[3px] flex w-[30%] flex-col gap-[0.1765rem] rounded-[3px] bg-background p-[0.1765rem] shadow-md ring-1 ring-foreground/10 transition-[translate,opacity] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-opacity ${side === 'right' ? 'right-[3px] translate-x-3 group-hover/peek:translate-x-0' : 'left-[3px] -translate-x-3 group-hover/peek:translate-x-0'} opacity-0 group-hover/peek:opacity-100`}>
          <span className="-mx-[1px] block rounded-[2px] bg-foreground/10 px-[1px] py-[1.5px]"><span className="block h-[2px] w-[80%] rounded-full bg-foreground/60" /></span>
          {[70, 85, 60].map((w) => <span key={w} className="block h-[2px] rounded-full bg-foreground/25" style={{ width: `${w}%` }} />)}
        </span>
      )}
    </span>
  )
}

/**
 * Writing and Gems with a folder under each: Writing is the page open, and
 * pointing at the sample goes to Gems. With the setting on, Gems' folder
 * unfolds as its page opens and Writing's stays open; off, both stay as left.
 */
function FoldersFollowSample({ on }: { on: boolean }): React.JSX.Element {
  const line = (name: string, first: boolean): React.JSX.Element => (
    <>
      <span className={`rounded-sm px-1.5 transition-colors duration-200 motion-reduce:transition-none ${first ? 'bg-accent group-hover/follow:bg-transparent' : 'group-hover/follow:bg-accent'}`}>{name}</span>
      <span className={`ml-2 overflow-hidden border-l border-foreground/20 pl-2 text-muted-foreground transition-[opacity,max-height] duration-200 motion-reduce:transition-none ${!on || first ? 'max-h-5 opacity-100' : 'max-h-0 opacity-0 group-hover/follow:max-h-5 group-hover/follow:opacity-100'}`}>📁 {first ? 'Money' : 'Quotes'}</span>
    </>
  )
  return (
    <span data-follow-sample className="group/follow inline-flex w-28 flex-col rounded-md border border-border bg-background p-1 text-control text-foreground">
      {line('Writing', true)}
      {line('Gems', false)}
    </span>
  )
}

export function SettingsView({ focus: asked, nonce }: { /** 'reader-card', from ⌘K's “Your reader card”: its section, and the card brought into view. 'book:<id>' and 'book-rename:<id>', from a book's own menu: “Your book”, with that book's row in view and, to rename it, its name ready to type. */ focus?: string; nonce?: number } = {}): React.JSX.Element {
  const settings = useLive(haligtree.settings, null as Settings | null)
  // What “Step away in meetings” sees this moment, said under its row as it changes.
  const desk = useDeskAway()
  // The search at the top: rows that do not match go, and the words are marked.
  const [query, setQuery] = useState('')
  // Vim keys here too: j and k move between the controls, h and l turn a
  // slider down and up, and Enter or Space presses what has the focus.
  const page = useRef<HTMLDivElement | null>(null)
  // The column, for the contents beside it to read.
  const [column, setColumn] = useState<HTMLDivElement | null>(null)
  const holdColumn = useRef((element: HTMLDivElement | null) => {
    page.current = element
    setColumn(element)
  }).current
  // One section at a time. Its section outlives a reload, but Settings left and opened again starts on "Your book".
  const [section, setSectionState] = useState(() => {
    try {
      const kept = localStorage.getItem('settings:section')
      return SECTIONS.some((one) => one.title === kept) ? kept! : SECTIONS[0].title
    } catch {
      return SECTIONS[0].title
    }
  })
  useEffect(() => () => {
    try {
      localStorage.removeItem('settings:section')
    } catch {
      // Nothing was remembered.
    }
  }, [])
  // Back and Forward bring a section with their own sound; a click or key plays its note too.
  const showSection = (title: string): void => {
    setSectionState(title)
    // Through its smooth scrolling (jumpTo): set by hand, a glide still under way carried the new section on to where the
    // old one was heading.
    if (scroller) jumpTo(scroller, 0)
    try {
      localStorage.setItem('settings:section', title)
    } catch {
      // Not remembered, but still shown.
    }
  }
  const setSection = (title: string): void => {
    if (title === section) return
    // Each section has its own note, so moving down the list is a scale.
    step(SECTIONS.findIndex((one) => one.title === title))
    showSection(title)
  }
  useStepped(section, showSection)
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null)
  useSmooth(scroller)
  // Split, only the pane in front answers keys.
  const here = useHere()
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here()) return
      const active = document.activeElement as HTMLElement | null
      // In the section list, j and k move between sections instead.
      if (event.metaKey || event.ctrlKey || event.altKey || ['INPUT', 'TEXTAREA'].includes(active?.tagName ?? '') || active?.closest('[data-sections]')) return
      // Only what you can see and reach: the hidden file input behind "Import a
      // theme…" would otherwise take the focus and keep it.
      const controls = [...(page.current?.querySelectorAll<HTMLElement>('button, [role="slider"], input') ?? [])].filter(
        (one) => one.tabIndex >= 0 && !one.matches(':disabled') && one.checkVisibility() && !one.matches('input:not([type]), input[type="text"], input[type="search"]')
      )
      const at = controls.indexOf(active as HTMLElement)
      // G and g g: the page's last control, and its first.
      const end = listEnd(event)
      if (end) {
        event.preventDefault()
        ;(end === 'last' ? controls.at(-1) : controls[0])?.focus()
      } else if (event.key === 'j' || event.key === 'k') {
        event.preventDefault()
        controls[Math.max(0, Math.min(controls.length - 1, at + (event.key === 'j' ? 1 : -1)))]?.focus()
      } else if ((event.key === 'h' || event.key === 'l') && active?.getAttribute('role') === 'slider') {
        event.preventDefault()
        active.dispatchEvent(new KeyboardEvent('keydown', { key: event.key === 'h' ? 'ArrowLeft' : 'ArrowRight', bubbles: true }))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  // Vim keys live with the editors, not here, so the box's menu and this switch move together.
  const [vim, setVimOn] = useState(currentVim)
  useEffect(() => onVimChange(setVimOn), [])
  // The app icons: one light glides between them, along a line.
  const iconRow = useRef<HTMLDivElement>(null)
  const iconHover = useFluidHover(iconRow, { items: ':scope > button', axis: 'x' })
  const iconChosen = useChosen(iconRow, ':scope > button[aria-checked="true"]', settings?.appIcon ?? 'bronze')
  const [typewriter, setTypewriter] = useStoredFlag('typewriter')
  const [dimLines, setDimLines] = useStoredFlag('dim-line')
  const [vimLines, setVimLines] = useStoredFlag(VIM_LINES)
  // Asked for the reader card or a book, or for what Home shows of your goals: its section, with no search hiding
  // it, and for the goals the row brought into view.
  useEffect(() => {
    const row = asked === 'reader-card' || asked?.startsWith('book') ? ['Your book', ''] : asked === 'goals-home' ? ['What comes back to you', 'Goals on Home'] : asked === 'come-back' ? ['What comes back to you', 'Gems'] : asked === 'start-fresh' ? ['Your book', 'Archive almost everything'] : asked === 'selection-bar' ? ['Appearance', 'Buttons'] : asked === 'long-names' ? ['Writing', 'Name long notes for me'] : asked === 'recording-names' ? ['Review', 'Hal AI'] : null
    if (!row) return
    setQuery('')
    setSection(row[0])
    if (!row[1]) return
    const frame = requestAnimationFrame(() => document.querySelector(`[data-setting-title="${row[1]}"]`)?.scrollIntoView({ block: 'center' }))
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked, nonce])
  // The rows a search finds are drawn behind the letters, never before them: the field shows each letter at once, and the
  // first letters (which match rows from every section, all drawn anew) draw in the gaps between frames, giving way to the
  // next letter as it comes. Asked before the wait for settings, so every draw asks the same hooks in the same order.
  const found = useDeferredValue(query)
  if (!settings) return <section className="flex-1" />
  const set = (patch: Partial<Settings>): void => void haligtree.setSettings(patch)
  // The focus timer and site blocking turned off: their rows are not here, only the switch (Tasks).
  const focus = settings.focusTools === true
  // Which windows show in screen recordings, each kind on its own; ⌘K turns them all at once.
  const recorded = settings.inRecordings
  const searching = !!query.trim()
  const listing = !!found.trim()

  // The section list and the search over it on the left, the section on the
  // right. Under 44rem of page (a window under about 1000px with the sidebar open) the list folds to its tiles, like the main
  // sidebar, and the search moves over the settings. Not in the page column,
  // so Full width changes nothing here.
  return (
    <section className={`grid min-h-0 min-w-0 flex-1 grid-cols-[3.5rem_1fr] grid-rows-[auto_1fr] @[44rem]/page:grid-cols-[12.5rem_1fr] @[52rem]/page:grid-cols-[14rem_1fr]`}>
      <SectionTabs
        sections={SECTIONS}
        section={section}
        searching={searching}
        label="Settings sections"
        className="col-start-1 row-span-2 row-start-1 pt-4 pb-4 @[44rem]/page:row-span-1 @[44rem]/page:row-start-2 @[44rem]/page:pt-0"
        pick={(title) => {
          setSection(title)
          if (searching) (chime('fold'), setQuery(''))
        }}
      />
      <SectionSearch query={query} setQuery={setQuery} className="col-start-2 row-start-1 mx-5 mt-4 mb-2 @[44rem]/page:col-start-1 @[44rem]/page:mx-2" />
      <div className={`relative col-start-2 row-start-2 flex min-h-0 min-w-0 flex-col @[44rem]/page:row-span-2 @[44rem]/page:row-start-1`}>
      <PageContents page={column} scroller={scroller} label="Settings on this page" />
      {/* A page's own scroller (data-page-scroll): it ends above the floating "New", as every page does (main.css), so no
          row stands under it, scrolled or not: at 110% text "New" sat on "+ New book" (13 Dec, the long run). */}
      <div ref={setScroller} data-page-scroll="" data-new-room="no" className="mf-more min-h-0 flex-1 overflow-y-auto">
      <Query.Provider value={{ query: found, all: false }}>
      <Shown.Provider value={section}><DarkFrame.Provider value={settings.darkFrame !== false}>
      <div ref={holdColumn} data-settings-column data-listing={listing || undefined} className="w-full max-w-2xl px-6 pt-4 pb-16 [&:has([data-setting])>[data-none]]:hidden">
        {!listing && <h2 className="px-1 text-lg font-semibold text-foreground"><Term>{section}</Term></h2>}
        <p data-none className="px-1 text-body text-muted-foreground">Nothing here matches {quoted(found, 80)}. Try fewer letters, or what it changes.</p>
        <Group section="Appearance" title="Colours">
          <Setting title="Theme" note={settings.themePreview ? 'Point at one to try it on, click to keep it.' : 'Click one to wear it.'} below={<ThemeTiles preview={settings.themePreview === true} />} keywords={`${allThemes().map(themeName).join(' ')} preview hover try worn used rarely never`}>
            <span className="text-muted-foreground">Preview on hover</span>
            <Switch aria-label="Preview on hover" checked={settings.themePreview === true} onCheckedChange={(themePreview) => set({ themePreview })} />
          </Setting>
          <Setting under title="Turn the dial" note="The same themes on a dial: drag it round, or use ← and →." more="The one at the top is kept when you stop." below={<ThemeDialRow />} keywords={allThemes().map(themeName).join(' ') + ' theme dial turn wheel'} />
          <AccentRow />
          <Setting title="Dark frame" note="The strip round the sidebar and the page goes dark, in your theme’s own colour, so the page stands out." keywords="frame backdrop border window dark edge">
            <Switch aria-label="Dark frame" checked={settings.darkFrame !== false} onCheckedChange={(darkFrame) => set({ darkFrame })} />
          </Setting>
          <Setting title="Smooth scrolling" note="The wheel and trackpad glide a page to a stop." more="Off, pages move as the Mac moves them. Either way a link or a key takes you straight there." keywords="scroll smooth glide wheel trackpad ease">
            <Switch aria-label="Smooth scrolling" checked={settings.smoothScroll !== false} onCheckedChange={(smoothScroll) => set({ smoothScroll })} />
          </Setting>
          <Setting under off={settings.darkFrame === false && <Needs what="Dark frame" turnOn={() => set({ darkFrame: true })} />} title="How dark" note="From a deep shade of your theme to all but black." keywords="frame backdrop dark darkness depth black">
            <SettingSlider min={0} max={100} step={5} rest={75} value={settings.frameDepth ?? 75} onSave={(frameDepth) => set({ frameDepth })}
              onLive={(depth) => document.querySelector<HTMLElement>('[data-frame]')?.style.setProperty('--mf-frame-depth', String(depth))} />
          </Setting>
          <Setting under off={settings.darkFrame === false && <Needs what="Dark frame" turnOn={() => set({ darkFrame: true })} />} title="Grain" note="A fine grain on the dark frame, like a notebook’s cover; the pages stay clean." keywords="frame grain texture noise paper notebook cover film">
            <Switch aria-label="Grain" checked={settings.frameGrain !== false} onCheckedChange={(frameGrain) => set({ frameGrain })} />
          </Setting>
          <Setting title="Style" note="How things are drawn in any theme: shape, lines, shadows and type." more="“Soft” is rounded and lifted on soft shadows. “Brutal” is square, outlined in the theme's ink, and stands on hard shadows. “Paper” is square, ruled with fine lines, with no shadows and serif headings." keywords="style brutal soft paper neobrutalism editorial grid serif square corners outline hard shadow">
            <StylePicker className="-mr-1" />
          </Setting>
          <Setting title="App icon" note={`The icon ${APP_NAME} shows in the Dock.`} more="“Leaves” and “Gold leaves” are a gathering of leaves, as a commonplace book gathers the best lines." keywords="app icon dock logo mark gold leaves">
            <div ref={iconRow} {...iconHover.handlers} role="radiogroup" aria-label="App icon" className="relative isolate -mr-1 flex gap-2">
              <Highlight chosen={iconChosen} travel={spring.moderate} className="rounded-lg bg-accent" />
              <Highlight light={iconHover.light} className="rounded-lg" />
              {([['bronze', 'Leaves', iconBronze], ['gold', 'Gold leaves', iconGold]] as const).map(([id, label, src]) => {
                const on = (settings.appIcon ?? 'bronze') === id
                return (
                  <button key={id} type="button" role="radio" aria-checked={on} aria-label={label} onClick={() => set({ appIcon: id })}
                    className={`flex w-24 flex-col items-center gap-1 rounded-lg p-1.5 text-control transition-colors duration-80 ${on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground data-[fluid-hover-active]:text-foreground'}`}>
                    <img src={src} alt="" draggable={false} className="size-11" />
                    {/* Bolder when chosen without growing, so its neighbours never shift. */}
                    <Weighted on={on}>{label}</Weighted>
                  </button>
                )
              })}
            </div>
          </Setting>
          {/* Mac only: the Dock and its number are Apple's; on Linux the setting is not offered. */}
          {isMac() && (
            <Setting title="Dock number" note={`One number on the Dock icon: the cards due now, the tasks due today, or none.`} more="Counted as the sidebar counts them. It disappears at zero, and 10,000 or more reads “10k”." keywords="dock badge number count icon red cards review due tasks today notification"
              below={<Choices label="Dock number" options={dockChoices} on={(id) => id === (settings.dockBadge ?? 'cards')} pick={(dockBadge) => set({ dockBadge: dockBadge as Settings['dockBadge'] })} />} />
          )}
          <ImportedThemes />
        </Group>
        <Group section="Appearance" title="Layout">
          <Setting title="Page width" note="How wide notes and pages are, also set from a note's ⋯ menu." keywords="full width wide narrow column page layout"
            below={<Choices label="Page width" options={widthChoices} on={(id) => id === widthOf(settings)} pick={(id) => setPageWidth(id as PageWidth)} />} />
          <Setting title="Articles in the reader" note="How wide a page read from a link is: as wide as your notes, or a book's narrow column." keywords="reader article web page width wide narrow column"
            below={<Choices label="Articles in the reader" options={[{ id: 'notes', label: 'As wide as notes', show: <Column width={COLUMN_OF[widthOf(settings)]} title="On Walking" />, said: 'Follows Page width above' }, { id: 'book', label: 'A book’s width', show: <Column width="36%" title="On Walking" />, said: 'About 60 letters a line' }]} on={(id) => id === (settings.readerWidth ?? 'notes')} pick={(id) => set({ readerWidth: id as 'notes' | 'book' })} />} />
          <Setting title="Motion" note="Things ease in and out; point at these cards to see." more="Off, everything appears at once.">
            <MotionSample on={settings.motion} />
            <Switch checked={settings.motion} onCheckedChange={(motion) => set({ motion })} />
          </Setting>
          <Setting title="Blurring" note="Private notes stay blurred in lists until you point at them." more="New words fade in from a blur. Off, all is sharp." keywords="blur private soft">
            <BlurSample />
            <Switch checked={settings.blur !== false} onCheckedChange={(blur) => set({ blur })} />
          </Setting>
          {/* Mac only: Touch ID is Apple's (native/unlock.swift); on Linux a private note opens as it always did. */}
          {isMac() && (
            <Setting title="Lock private notes" note="A private note opens only after Touch ID, or your Mac’s password." more="Checked once, then every private note stays open until your Mac’s screen locks or sleeps, or you quit. Turning it off asks first." keywords="touch id fingerprint password lock private notes secure protect biometric unlock">
              <LockSample on={settings.privateLock === true} />
              <Switch checked={settings.privateLock === true} onCheckedChange={(privateLock) => {
                // Turned off only by you: anyone at an open Mac could otherwise take the lock away.
                if (privateLock) return set({ privateLock })
                void window.api.haligtree<{ ok: boolean }>('private:open', 'turn off the lock on private notes').then((answer) => (answer.ok ? set({ privateLock }) : refuse('The lock stays on: your Mac did not check it was you', 'error')))
              }} />
            </Setting>
          )}
          <Setting title="Dim when you leave" note="Haligtree fades a little when you click into another app." more="So the window you are in stands out. Off to start: Haligtree stays as bright as when you use it." keywords="dim fade unfocused focus away leave another app" off>
            <Switch disabled={settings.blur === false} checked={settings.dimAway === true} onCheckedChange={(dimAway) => set({ dimAway })} />
          </Setting>
          <Setting title="Highlights" note="The colours you mark words with: “Soft” pastels, or “Rich”, deeper and fuller." keywords="highlight colour color marker pastel rich pale saturated vivid mark"
            below={<Choices label="Highlights" options={highlightChoices(!document.documentElement.hasAttribute('data-light'))} on={(id) => id === (settings.highlights ?? 'soft')} pick={(highlights) => set({ highlights: highlights as Settings['highlights'] })} />} />
          <Setting title="Tag look" note="How a #tag is drawn: “Solid”, filled with its colour, or “Dot”, an outline with a dot of its colour." keywords="tag tags chip badge pill dot outline solid filled hashtag"
            below={<Choices label="Tag look" options={tagLookChoices} on={(id) => id === (settings.tagLook ?? 'solid')} pick={(tagLook) => set({ tagLook: tagLook as Settings['tagLook'] })} />} />
          <Setting title="Paper" note="What your pages are written on, as a notebook's: plain, dots or a grid." more="Notes, the Journal, the week's notes and the quiet room." keywords="paper dots dotted grid squared graph notebook page background lines"
            below={<Choices label="Paper" options={paperChoices} on={(id) => id === (settings.paper ?? 'plain')} pick={(paper) => set({ paper: paper as Settings['paper'] })} />} />
          <Setting under title="Rule under the title" note="A fine printed line under a note's title, as a ruled notebook's head." keywords="paper rule ruled line header head title notebook printed">
            <span aria-hidden data-paper-rule-sample={settings.paperRule ? '' : undefined} className="relative block h-9 w-14 shrink-0 overflow-hidden rounded-md border bg-background"><span className="absolute top-2 left-2 h-1.5 w-7 rounded-full bg-foreground/45" /><span className={`absolute top-[1.15rem] right-2 left-2 h-px bg-foreground/40 transition-opacity duration-200 ${settings.paperRule ? 'opacity-100' : 'opacity-0'}`} /><span className="absolute top-6 left-2 h-1 w-9 rounded-full bg-foreground/15" /></span>
            <Switch aria-label="Rule under the title" checked={!!settings.paperRule} onCheckedChange={(paperRule) => set({ paperRule })} />
          </Setting>
          <Setting under off={(settings.paper ?? 'plain') === 'plain' && <Needs what="Grid" turnOn={() => set({ paper: 'grid' })} />} title="Pictures on film" note="Pictures sit as if printed on film, the paper's dots or squares showing faintly through." more="With Dots or Grid paper." keywords="picture pictures image film print translucent paper grid dots through">
            <Switch aria-label="Pictures on film" checked={!!settings.filmPictures} onCheckedChange={(filmPictures) => set({ filmPictures })} />
          </Setting>
          <Setting title="Pictures in notes" note="The size every picture starts at, new ones included, until you size it yourself. A picture's own menu (S, M, L) still sizes that one alone." keywords="picture pictures image images photo size small medium full width smaller"
            below={<Choices label="Pictures in notes" options={pictureSizeChoices} on={(id) => id === (settings.pictureSize ?? 'full')} pick={(pictureSize) => set({ pictureSize: pictureSize as Settings['pictureSize'] })} />} />
          <Setting title="Icons" note="The sidebar's pages and tags, and the Map's dots: “Lines”, or each one's own emoji; menus keep their lines." keywords="icons emoji lines symbols sidebar tags pages map"
            below={<Choices label="Icons" options={menuIconChoices()} on={(id) => id === (settings.menuIcons ?? 'lines')} pick={(menuIcons) => set({ menuIcons: menuIcons as Settings['menuIcons'] })} />} />
          <Setting title="Folders" note="How a folder is drawn in the sidebar and in lists: the Mac's own, a line, or Haligtree's drawing. An unfolded folder shows open." keywords="folder folders icon icons mac finder obsidian line outline drawn blue open"
            below={<Choices label="Folders" options={folderChoices} on={(id) => id === (settings.folderLook ?? 'mac')} pick={(folderLook) => set({ folderLook: folderLook as Settings['folderLook'] })} />} />
          <Setting title="Contents style" note="How a long note's or page's headings are listed at its side: “Rail”, one line lit down to where you are reading with how long is left, or “Lines”, a short rule a heading." keywords="contents table of contents toc outline headings rail lines on this page reading minutes left"
            below={<Choices tall label="Contents style" options={tocChoices} on={(id) => id === (settings.tocStyle ?? 'rail')} pick={(tocStyle) => set({ tocStyle: tocStyle as Settings['tocStyle'] })} />} />
          <Setting title="Coloured icons" note="The sidebar's pages and tags each in their own colour; off, all in one colour, emoji greyed too." keywords="monochrome icons colour color grey gray sidebar vivaldi plain tint"
            ><IconColourSample />
            <Switch checked={settings.iconColour !== false} onCheckedChange={(iconColour) => set({ iconColour })} />
          </Setting>
          <Setting title="“New” button" note="“New” floats at the window's bottom right, beside “Top”; off, ⌘N and ⌘K still make a new one." keywords="new button floating corner bottom right plus add create fab notion todoist hide"
            ><span aria-hidden className="relative block h-9 w-14 shrink-0 rounded-md border bg-background"><span className={`absolute right-1 bottom-1 h-2.5 w-5 rounded-full border bg-popover shadow-sm transition-[opacity,translate] duration-200 ${settings.newButton !== false ? 'opacity-100' : 'translate-y-1 opacity-0'}`} /></span>
            <Switch checked={settings.newButton !== false} onCheckedChange={(newButton) => set({ newButton })} />
          </Setting>
          <Setting title="Postcards" note="Pictures in notes and memories in the Journal get a border and shadow, like a print on a desk." more="Videos too. A page's banner stays unframed, like every page's picture." keywords="images pictures photos border frame white memories memory">
            <PictureSample caption={null} frame={settings.postcards ? POSTCARD_BORDERS[settings.postcardBorder ?? 'auto']() : undefined} />
            <Switch checked={!!settings.postcards} onCheckedChange={(postcards) => set({ postcards })} />
          </Setting>
          <Setting under off={!settings.postcards && <Needs what="Postcards" turnOn={() => set({ postcards: true })} />} title="Postcard border" note="The border's colour, where “Auto” follows your theme." keywords="postcard border frame colour color white cream black accent paper print"
            below={<Choices label="Postcard border" min="5.5rem" options={postcardChoices()} on={(id) => id === (settings.postcardBorder ?? 'auto')} pick={(postcardBorder) => set({ postcardBorder: postcardBorder as Settings['postcardBorder'] })} />} />
          <Setting title="Tilt pictures in notes" note="A picture leans toward the pointer; point at this one to see." keywords="tilt picture image photo hover move 3d motion">
            <PictureSample tilt={!!settings.tiltPictures} caption={null} />
            <Switch checked={!!settings.tiltPictures} onCheckedChange={(tiltPictures) => set({ tiltPictures })} />
          </Setting>
          <Setting title="Link pictures" note="The picture on a link card: “Fill” crops it, “Whole” shows all of it." keywords="bookmark link card youtube video thumbnail image picture crop cover contain fit"
            below={<Choices label="Link pictures" options={linkChoices} on={(id) => id === (settings.linkPictures ?? 'fill')} pick={(linkPictures) => set({ linkPictures: linkPictures as Settings['linkPictures'] })} />} />
          <Setting title="Margin marks" note="A few marks drawn by hand, like a line through a finished task." more="A circle round today, too. Off, every line is straight." keywords="hand drawn handwritten sketch doodle pen ink circle tick strike arrow personal">
            <MarksSample on={settings.marks !== false} />
            <Switch checked={settings.marks !== false} onCheckedChange={(marks) => set({ marks })} />
          </Setting>
          <Setting title="Progress bars" note="How every bar that fills is drawn, from goals to Getting started." keywords="progress bar line plain lightsaber saber dino dinosaur run fun playful style"
            below={<Choices label="Progress bars" options={barChoices} on={(id) => id === (settings.progressBars ?? 'line')} pick={(progressBars) => set({ progressBars: progressBars as Settings['progressBars'] })} />} />
          {focus && <>
          <Setting off={settings.focusShows === 'note' && <BubbleOff set={set} />} title="Session bubble" note="The bubble that floats while you focus, its circle filling as time goes." more="The dinosaur can run beside it, or along a line that ends with the time. The lightsaber is a blade that fills as the time goes." keywords="focus session pill bubble timer circle ring dino dinosaur runner run progress fun playful"
            below={<Choices label="Session bubble" min="10rem" options={bubbleChoices} on={(id) => id === (settings.focusBubble ?? 'circle')} pick={(focusBubble) => set({ focusBubble: focusBubble as Settings['focusBubble'] })} />} />
          <Setting title="Session timer shows in" note="Where a focus session's time shows." more="In the note, it is a quiet line at its foot: time left, dots that light up, words written. With the note alone, there is no bubble and no count in." keywords="focus session timer footer note foot dots words count bubble pill where"
            below={<Choices label="Session timer shows in" options={timerShowsChoices} on={(id) => id === (settings.focusShows ?? 'bubble')} pick={(focusShows) => set({ focusShows: focusShows as Settings['focusShows'] })} />} />
          <Setting title="Count in a session" note="A session counts down from 5, a tick each, before its clock starts." more="Off, it starts at once." keywords="five second rule count countdown 5 4 3 2 1 start session focus tick launch" below={<CountSample on={settings.countIn !== false} />}>
            <Switch checked={settings.countIn !== false} onCheckedChange={(countIn) => set({ countIn })} />
          </Setting>
          {/* With the time in the note alone there is no bubble to place, but it stays here to find and set, saying so. */}
          <Setting off={settings.focusShows === 'note' && <BubbleOff set={set} />} title="Bubble sits" note="On a Mac with a notch, the bubble can wrap round it as a slim black band." more="It opens when you point at it." keywords="focus session pill bubble notch island menu bar top dynamic where place"
            below={<Choices label="Bubble sits" options={pillSitsChoices} on={(id) => id === (settings.pillSits ?? 'free')} pick={(pillSits) => set({ pillSits: pillSits as Settings['pillSits'] })} />} />
          </>}
          {/* The bubble and the corner's cards get out of the way of a pointer at rest (main/step-aside.ts): shown on the small screen as the switch turns. */}
          <Setting title="Steps aside for the pointer" note="When the pointer rests beside the session bubble or a corner card, it glides out of the way." more="Point at it and it stays. Drag the bubble and it stays where you put it for that session. It is back in its place at the next session, or from “Back to its place” in its right-click menu." keywords="pill bubble card corner move out of the way step aside yield pointer cursor mouse rest dodge glide typing cover covers hide">
            <StepAsideSample on={settings.pillYields !== false} />
            <Switch checked={settings.pillYields !== false} onCheckedChange={(pillYields) => set({ pillYields })} />
          </Setting>
          <Setting title="Pictures in lists" note="A note's first picture, small, at the end of its row and on its card.">
            <ListPictureSample on={settings.thumbnails !== false} />
            <Switch checked={settings.thumbnails !== false} onCheckedChange={(thumbnails) => set({ thumbnails })} />
          </Setting>
          <Setting title="Covers" note="What a note with no picture of its own wears on its card and tile. A row shows its kind, its site or its source instead." more="Each is tinted to the note's colour." keywords="covers cover drawings paper sketch gradients tiles thumbnails grid cards placeholder folder grain" below={<CoverChoice settings={settings} set={set} />} />
          <Setting title="Torn edges" note="Every cover's tile torn round its edge, as if pulled from an old book." more="For whichever covers you choose. Off, the tiles are square." keywords="torn tear edges ragged covers tiles paper rough cut">
            <span data-torn-sample className="relative h-12 w-16"><GrainFill cover={PAINTED[3]} shade="none" deep={3} /></span>
            <Switch aria-label="Torn edges" checked={settings.coverTorn !== false} onCheckedChange={(coverTorn) => set({ coverTorn })} />
          </Setting>
          <Setting title="Shapes on decks" note="In Review, each deck wears a coloured shape drawn from its name." more="Off, every deck is a plain box in your theme's tone, its due count large." keywords="decks deck covers shapes coolshapes stacks review cards colour plain">
            <span data-deck-shapes-sample className="flex items-center gap-1.5"><DeckFace name="Biology" due={12} fresh={30} shapes={settings.deckShapes === true} small /></span>
            <Switch aria-label="Shapes on decks" checked={settings.deckShapes === true} onCheckedChange={(deckShapes) => set({ deckShapes })} />
          </Setting>
          <Setting title="Your photo" note="Your face in the Feed, on your replies and on your own card in People." more="Choose who you are here, or with “This is me” on their page." keywords="profile photo picture avatar face me you owner portrait upload this is me shown as person myself"
            below={<YourProfile bio={settings.bio ?? ''} setBio={(bio) => set({ bio })} />} />
          <Setting title="Avatars" note="The face a source, or you, wears in the Feed and on a source's page until it has a picture." more="“Initials” sets them on a darkened corner of an engraving by Giacomo Franco (about 1600). “Shapes” gives each name its own shape from Coolshapes, tinted by your theme; the same name always wears the same one." keywords="avatars faces initials shapes coolshapes circles people sources feed accounts"
            below={<Choices label="Avatars" options={(['shapes', 'initials'] as const).map((look) => ({ id: look, label: look === 'shapes' ? 'Shapes' : 'Initials', show: <AvatarSample look={look} /> }))}
              on={(id) => id === (settings.avatars ?? 'initials')} pick={(avatars) => set({ avatars: avatars as Settings['avatars'] })} />} />
        </Group>
        {/* The bar over selected words, its two settings side by side in one island. */}
        <Group section="Appearance" title="Selection bar">
          <Setting title="Buttons" note="The bar over words you select." keywords="selection bar toolbar buttons customize customise hide show order reorder drag labels words icons text bold italic link capture gem task sync card picture writing help"
            below={<BarCustomize words={!!settings.barWords} setWords={(barWords) => set({ barWords })} />} />
        </Group>
        <Group section="Appearance" title="Window placement">
          <Setting title="Keep quick capture centred" note="When its panel opens, quick capture grows on both sides and stays centred." more="Off, it grows to the right." keywords="box window centre center grow panel expand position place">
            <CentredPreview on={settings.boxCentred !== false} />
            <Switch checked={settings.boxCentred !== false} onCheckedChange={(boxCentred) => set({ boxCentred })} />
          </Setting>
          <Setting title="Auto-close quick capture" note="Quick capture puts itself away when you click into another app." more="Like Raycast. What you wrote is kept. On to start; off, it stays open and steps aside when you click near it, until Esc or the key again. Also in quick capture's gear menu, as “Close when you click away”." keywords="close when you click away box window close hide blur focus click away raycast auto">
            <Switch checked={settings.boxAutoHide !== false} onCheckedChange={(boxAutoHide) => set({ boxAutoHide })} />
          </Setting>
          <Setting title="Dim quick capture" note="Quick capture fades to half strength when you click into another app." more="So the window you are in is clear. Off, it stays as bright as when you write in it." off={settings.blur === false && <Needs what="Blurring" turnOn={() => set({ blur: true })} />} keywords="dim when you click away box window dim fade faded transparent opacity blur focus click away lose">
            <BoxDimPreview on={settings.boxDim !== false} blur={settings.blur !== false} />
            <Switch disabled={settings.blur === false || settings.dimAway !== true} checked={settings.boxDim !== false} onCheckedChange={(boxDim) => set({ boxDim })} />
          </Setting>
          <Setting title="Hide capture buttons" note="Quick capture's buttons stay hidden until you point at them." more="⌥⌘, switches it from quick capture. Either way, they fade while you type." keywords="hide buttons in quick capture box window hide buttons zen quiet minimal clean distraction free chrome toolbar footer format raycast">
            <HideButtonsPreview on={settings.boxHideButtons === true} />
            <Switch checked={settings.boxHideButtons === true} onCheckedChange={(boxHideButtons) => set({ boxHideButtons })} />
          </Setting>
          <BoxPanelSetting oneLine={settings.boxOneLine === true} />
          <Setting title="One line to start" note="Quick capture opens as one line, like Spotlight, and grows when it needs to." more="Off to start: quick capture opens as the whole box. On, a second line, what sending it will do, or the kind picker (its icon on the left) grows it, and Esc folds a grown one back. No side panel while it is on." keywords="one line pill minimal minimalist small compact single line spotlight raycast grow box window">
            <OneLinePreview on={settings.boxOneLine === true} />
            <Switch checked={settings.boxOneLine === true} onCheckedChange={(boxOneLine) => set({ boxOneLine })} />
          </Setting>
          <Setting title="Glance tabs" note="Write, Notes, Today, Calendar and Review as tabs on the one line, with a glance under it." more="On to start. Notes finds a note by name or starts one; Today shows today’s events and tasks, and its line adds a task for today; Calendar shows the week ahead’s events and Review the cards due today, each opening in the main window. ⇧⌘] and ⇧⌘[ step through the tabs, ⌃⌥1 to ⌃⌥5 pick one, and Esc goes back to Write." off={settings.boxOneLine !== true && <Needs what="One line to start" turnOn={() => set({ boxOneLine: true })} />} keywords="glance tabs at a glance quick look notes today tasks events one line pill launcher peek">
            <GlancePreview on={settings.boxGlance !== false} oneLine={settings.boxOneLine === true} />
            <Switch disabled={settings.boxOneLine !== true} checked={settings.boxGlance !== false} onCheckedChange={(boxGlance) => set({ boxGlance })} />
          </Setting>
          <Setting title="Where quick capture appears"note="Where quick capture opens when you call it up." more="⌃⌘C puts it in the middle of the screen whenever it is up." keywords="box window summon open position place top middle centre center last shortcut"
            below={<Choices label="Where quick capture appears" options={boxPlaceChoices} on={(id) => id === (settings.boxPlace ?? 'last')} pick={(boxPlace) => set({ boxPlace: boxPlace as Settings['boxPlace'] })} />} />
          <Setting title="Which screen" note="With two or more screens: the one the pointer is on, or the last one." keywords="box window display monitor screen pointer second"
            below={<Choices label="Which screen" options={boxScreenChoices} on={(id) => id === (settings.boxScreen ?? 'pointer')} pick={(boxScreen) => set({ boxScreen: boxScreen as Settings['boxScreen'] })} />} />
        </Group>
        <Group section="Appearance" title="Sidebar and tabs">
          <Setting title={`Open ${APP_NAME} to`} note={`The page the main window shows when ${APP_NAME} starts.`} more="Any other page is a G and its letter, or ⌘K, away." keywords="start page open first launch home today inbox map default landing"
            below={<div data-start-page><Chips options={START_PAGES.filter((id) => shownPages(settings).includes(id)).map((id) => ({ id, label: PLACES.find((one) => one.id === id)?.label ?? id }))} on={(id) => id === startPageOf(settings, START_PAGES)} pick={(startPage) => (chime('tap'), set({ startPage }))} className="mt-3 flex-wrap" /></div>} />
          <Setting title="Page tabs" note="How the tabs at the top of a page look: Tasks', the Journal's, Questions', Review's." keywords="tabs tab bar pills boxed segmented look style compact"
            below={<Choices label="Page tabs" min="6rem" options={(['plain', 'boxed'] as const).map((look) => ({ id: look, label: look === 'plain' ? 'Plain' : 'Boxed', show: <TabLookSample look={look} /> }))}
              on={(id) => id === (settings.tabLook ?? 'plain')} pick={(tabLook) => set({ tabLook: tabLook as Settings['tabLook'] })} />} />
          {/* The sidebar's look: where every place lives (place-homes.tsx). Picking one sets every place's home; a place
              moved by hand afterwards keeps its own until a look is picked again. */}
          <Setting title="Tabs fade into the bar" note="Tabs not on show take the open tab's shape, their colour fading down into the bar." more="Off, each is a pill on the bar's middle line." keywords="tabs tab pill fade shape bar chrome">
            <Switch aria-label="Tabs fade into the bar" checked={settings.tabsFade !== false} onCheckedChange={(tabsFade) => set({ tabsFade })} />
          </Setting>
          <Setting title="Sidebar look" note="Where your places live: all as rows in the sidebar, or the sidebar given to your notes with the places in a ribbon of icons." more="Right-click any place to move it to the ribbon, the sidebar or the top yourself. Picking a look again puts every place back where that look keeps it." keywords="sidebar look layout ribbon top tabs icons notes first vault places move"
            below={<SidebarLookChoice settings={settings} />} />
          {(settings.sidebarLook ?? 'haligtree') === 'notes' && (
            <Setting title="Writing in the sidebar" note="In Notes first, Writing as a file tree of its folders and pages, or as its own list: each page with its picture, age and folder, its groups, sort and filters." more="Also in the sidebar's right-click menu, and in the list's ⋯." keywords="writing sidebar tree list view pictures thumbnails groups filter notes first obsidian"
              below={<WritingViewChoice settings={settings} set={set} />} />
          )}
          <Setting title="Sidebar side" note="Which side of the main window the sidebar sits on." keywords="sidebar left right side swap flip mirror position"
            below={<SidebarSideChoice settings={settings} set={set} />} />
          <Setting title="Sidebar style" note="Inset sits flush on the window, the page the one sheet raised on it. Island floats the sidebar as a rounded panel of its own." keywords="sidebar style island inset card flat window background frame panel floating rounded"
            below={<SidebarStyleChoice settings={settings} set={set} />} />
          <Setting title="Peek the hidden sidebar" note="With the sidebar hidden (⌘B), point at the window's edge and it slides out; move away and it goes." more="Point at the edge of this sample to see it." keywords="peek sidebar hover edge slide out reveal hidden dia arc auto hide">
            <PeekSample side={settings.sidebarSide ?? 'left'} on={settings.sidebarPeek !== false} />
            <Switch checked={settings.sidebarPeek !== false} onCheckedChange={(sidebarPeek) => set({ sidebarPeek })} />
          </Setting>
          <Setting title="Page previews" note="Point at a sidebar row, or a row of the Haligtree menu, and a card shows what that page is." more="Point at the sample row to see it." keywords="preview peek hover card tooltip sidebar menu explain page">
            <SidePeek id="inbox"><span data-previews-sample className="inline-flex h-8 items-center rounded-md border border-border bg-background px-2.5 text-control text-foreground">Inbox</span></SidePeek>
            <Switch checked={settings.pagePreviews !== false} onCheckedChange={(pagePreviews) => set({ pagePreviews })} aria-label="Page previews" />
          </Setting>
          {(['article', 'nugget'] as const).map((list) => {
            const name = list === 'article' ? 'Writing' : 'Gems'
            // "Gems's" was wrong, and two titles cut to the same "Show groups in the sid..." in the contents list: the
            // list's own name leads, with its possessive right.
            const owner = list === 'article' ? 'Writing’s' : 'Gems’'
            const on = settings.sidebarFolders?.[list] !== false
            return (
              <Setting key={list} title={`${owner} groups in the sidebar`} note={`${owner} groups as folders under its sidebar row, each with its count; a click opens the group alone.`} keywords="folders groups tree sidebar nest notion apple notes">
                {/* Its sample: the row, and a folder under it that comes and goes with the switch. */}
                <span data-folders-sample={list} className="inline-flex flex-col rounded-md border border-border bg-background px-2.5 py-1 text-control text-foreground">
                  <span>{name}</span>
                  <span className={`ml-1 overflow-hidden border-l border-foreground/20 pl-2 transition-[opacity,max-height] duration-200 ${on ? 'max-h-6 text-(--mf-muted-strong)' : 'max-h-0 opacity-0'}`}>📁 Money</span>
                </span>
                <Switch checked={on} onCheckedChange={(shown) => set({ sidebarFolders: { ...(settings.sidebarFolders ?? { article: true, nugget: true }), [list]: shown } })} aria-label={`${owner} groups in the sidebar`} />
              </Setting>
            )
          })}
          <Setting title="Open folders on their page" note="Writing's and Gems' folders, and your tags, unfold when their page opens." more="Going elsewhere leaves them open; only the arrow folds them. Point at the sample to see it." keywords="folders tags fold unfold follow auto open close collapse expand sidebar page">
            <FoldersFollowSample on={!!settings.foldersFollow} />
            <Switch checked={!!settings.foldersFollow} onCheckedChange={(foldersFollow) => set({ foldersFollow })} aria-label="Open folders on their page" />
          </Setting>
          <Setting title="Sidebar" note="The sections in the main window's sidebar; drag one to move it." more="One switched off leaves the sidebar; G with its letter, or ⌘K, still opens it." keywords="customize sections menu more hide show order reorder move drag" below={<div className="-mx-2 mt-2"><ShowList places={PLACES} setting="sidebarShown" /></div>} />
          <Setting title="Quick capture tabs" note="The tabs beside quick capture; drag one to move it." more="A hidden one is still ⌃ and its number away, and shows while it is open." keywords="prompt panel inbox tasks review kept recent hide show order reorder move drag" below={<div className="-mx-2 mt-2"><ShowList places={BOX_TABS} setting="boxTabs" /></div>} />
        </Group>
        <Group section="Appearance" title="Text">
          <Setting title="Text font" note="What notes, lists and menus are written in." more="The Mac's own font to start, Fraunces, a few others or any font on this Mac; OpenDyslexic is easier for some to read." keywords={`note text body font ${NOTE_FONTS.map((font) => font.label).join(' ')}`}>
            <FontPicker value={settings.noteFont} />
          </Setting>
          <Setting title="Heading font" note="A font of its own for headings and page titles." more="Fraunces over the Mac's font to start, the way Dia pairs a characterful serif with plain text; Instrument Serif is nearest Dia's own, or the same as the text. With the “Brutal” style, titles and note headings are in Archivo Black instead and with “Paper”, in Fraunces." below={<Sample />} keywords={`headings titles pairing ${NOTE_FONTS.map((font) => font.label).join(' ')}`}>
            <FontPicker value={settings.headingFont} setting="headingFont" same="Same as text" />
          </Setting>
          <Setting title="Handwriting" note="The pen's hand your saved lines are written in." more="In your digests and under a note's thoughts. A quote's signature keeps its own hand." keywords="handwriting hand pen script cursive wrapped lines thoughts caveat dancing kalam patrick nanum belle aurore"
            below={<Choices label="Handwriting" min="8rem" options={handChoices()} on={(id) => id === (settings.handFont ?? 'caveat')} pick={(handFont) => set({ handFont: handFont as Settings['handFont'] })} />} />
          <Setting title="Notes only" note="The font above is only for your writing; the app's own words stay in Fraunces.">
            <Switch checked={!!settings.fontNotesOnly} onCheckedChange={(fontNotesOnly) => set({ fontNotesOnly })} />
          </Setting>
          <AppSize value={appSizeOf(settings)} onSave={(interfaceSize) => set({ interfaceSize })} />
          <TextSizeSetting value={settings.textSize} onSave={(textSize) => set({ textSize })} />
        </Group>

        <Group section="Scenery" title="Pictures at rest">
          <Setting title="Scenery" note="Haligtree’s paintings, or pictures from your own folders, in the places where you rest." more="An empty Inbox, a finished review, the top of today's page, and dimmed behind Focus if you let it." keywords="pictures images photos wallpaper background landscape scenes art">
            <Switch checked={settings.scenery} onCheckedChange={(scenery) => set({ scenery })} />
          </Setting>
          <SceneryFolders folders={settings.sceneryFolders} on={settings.scenery} onSave={(sceneryFolders) => set({ sceneryFolders })} />
          <Setting off={!settings.scenery && <Needs what="Scenery" turnOn={() => set({ scenery: true })} />} title="Another picture" note="A different picture in every place at once." more="Otherwise they stay put: one a day, the same all day." keywords="show another shuffle next change picture random">
            <Button variant="outline" size="sm" disabled={!settings.scenery} onClick={() => {
              const was = settings.sceneryShuffle ?? 0
              set({ sceneryShuffle: was + 1 })
              chime('scene')
              toast('Another set of pictures', () => set({ sceneryShuffle: was }))
            }}>Show another</Button>
          </Setting>
        </Group>
        <Group section="Scenery" title="Celebrations">
          <Setting title="Celebrate milestones" note="A small card on the rare days worth marking, like your 100th capture." more="The Inbox emptied, a week in a row; never for an everyday tick, at most one in ten minutes, and a sticky's finished list gets its own." keywords="celebrate celebration milestone gif meme party confetti fun">
            <Button variant="outline" size="sm" onClick={() => tryCelebration()}>Try a celebration</Button>
            <Switch checked={settings.celebrate !== false} onCheckedChange={(celebrate) => set({ celebrate })} />
          </Setting>
          <CelebrationsFolder folder={settings.celebrationsFolder ?? ''} on={settings.celebrate !== false} onSave={(celebrationsFolder) => set({ celebrationsFolder })} />
          <CelebrationPicks settings={settings} on={settings.celebrate !== false} set={set} />
          <GiphySettings settings={settings} on={settings.celebrate !== false} set={set} />
        </Group>
        <Group section="Scenery" title="Where they show">
          {([
            ['sceneryRest', 'When there is nothing to do', 'A wide picture when the Inbox is empty, review is done and nothing is due.', 'empty inbox zero review done'],
            ['sceneryToday', 'Journal', "A painted picture at the top of each day's, week's and month's page.", 'banner header day daily'],
            ['sceneryRecap', 'Recaps', 'Each page of a month or year recap over its own picture.', 'wrapped month year'],
            ['sceneryFocus', 'Focus', 'Behind ⇧⌘F Focus, dimmed so the words read as well as on a plain page.', 'read mode focus backdrop']
          ] as const).map(([key, title, note, keywords]) => (
            <Setting key={key} off={!settings.scenery && <Needs what="Scenery" turnOn={() => set({ scenery: true })} />} title={title} note={note} keywords={`scenery pictures ${keywords}`}>
              <Switch disabled={!settings.scenery} checked={settings[key] !== false} onCheckedChange={(on) => set({ [key]: on })} />
            </Setting>
          ))}
        </Group>
        <Group section="Scenery" title="How they look">
          <Setting off={!settings.scenery && <Needs what="Scenery" turnOn={() => set({ scenery: true })} />} title="Match the hour" note="Pictures follow the hour: golden by day, dusk in the evening, candlelight after dark." more="Where you rest and behind Focus. Off, any picture at any hour. The Journal keeps one picture all day, and recaps pick their own." keywords="match the time of day scenery morning evening night dusk golden hour mood">
            <Switch disabled={!settings.scenery} checked={settings.sceneryTime} onCheckedChange={(sceneryTime) => set({ sceneryTime })} />
          </Setting>
          <DimSetting settings={settings} set={set} />
          <Setting off={!settings.scenery && <Needs what="Scenery" turnOn={() => set({ scenery: true })} />} title="Film grain" note="A fine moving grain over the pictures, as on a film still." more="Over the picture only, never the words. It holds still with Motion off." keywords="scenery grain noise film texture analog"
            below={<DimPreview dim={settings.sceneryDim} on={settings.scenery} folders={settings.sceneryFolders} grain={settings.sceneryGrain !== false} words={false} height="h-20" />}>
            <Switch disabled={!settings.scenery} checked={settings.sceneryGrain !== false} onCheckedChange={(sceneryGrain) => set({ sceneryGrain })} />
          </Setting>
        </Group>

        <Group section="Writing" title="As you write">
          <Setting title="Math as you type" note="End a line with = to see its answer, and Tab or → writes it in." more="lunch = 25 names a number for the lines below, and units, time and money work too: 5 km in mi, 3h 20m + 45m, $40 * 3 in EUR.">
            <Switch checked={settings.calc} onCheckedChange={(calc) => set({ calc })} />
          </Setting>
          <Setting title="Pause the video while I type" note="Start writing in a note with a playing video and it pauses, then plays on two seconds after you stop." more="A new line gets the time, [4:05]. For video files in the note. ⌥K plays or pauses, ⌥J and ⌥L go back or on five seconds." keywords="video pause typing time stamp mote">
            <TypePauseSample on={settings.typePause !== false} />
            <Switch checked={settings.typePause !== false} onCheckedChange={(typePause) => set({ typePause })} />
          </Setting>
          <Setting title="Fold headings" note="Click the arrow beside a heading to fold away what is under it." more="Up to the next heading as big, and nothing in the note changes; ⌥⌘[ folds the one you are in." keywords="fold collapse heading section outline hide">
            <FoldSample on={settings.foldHeadings !== false} />
            <Switch checked={settings.foldHeadings !== false} onCheckedChange={(foldHeadings) => set({ foldHeadings })} />
          </Setting>
          <Setting title="Line numbers" note="Each line of a note numbered in its left margin: a paragraph is one however it wraps." more="A list counts each item, a column layout counts once. “Relative” comes with them." keywords="line numbers gutter margin obsidian count paragraphs relative">
            <LineNumbersSample on={settings.lineNumbers !== false} relative={settings.relativeLineNumbers ?? vim} />
            <Switch checked={settings.lineNumbers !== false} onCheckedChange={(lineNumbers) => set({ lineNumbers })} />
          </Setting>
          {settings.lineNumbers !== false && (
            <Setting under title="Relative" note="The line you are on keeps its number; the others show how far away they are, as in Vim." keywords="relative line numbers relativenumber distance vim count away">
              <LineNumbersSample on both relative={settings.relativeLineNumbers ?? vim} />
              <Switch aria-label="Relative" checked={settings.relativeLineNumbers ?? vim} onCheckedChange={(relativeLineNumbers) => set({ relativeLineNumbers })} />
            </Setting>
          )}
          <Setting title="Title at the top" note="A note's first line shows faintly at the top once it scrolls away." keywords="title in the top bar">
            <TitleTopSample on={!!settings.topTitle} />
            <Switch checked={settings.topTitle} onCheckedChange={(topTitle) => set({ topTitle })} />
          </Setting>
          <Setting title="Properties" note="Where a note's properties sit: under its title, above the text, or beside the page, in its right margin." more="Beside the page needs a wide window; narrower, they sit above the text." keywords="properties fields metadata frontmatter margin side beside above top strip"
            below={<Choices label="Properties" options={propsPlaceChoices} on={(id) => id === (settings.propsPlace ?? 'above')} pick={(propsPlace) => set({ propsPlace: propsPlace as Settings['propsPlace'] })} />} />
          <LongNamesSetting on={settings.nameLong === true} set={(nameLong) => set({ nameLong })} suggest={settings.nameOffers !== false} setSuggest={(nameOffers) => set({ nameOffers })} />
          <Setting title="Dates and times lit" note="A date or time in a note is lit as you write it; rest on one to see its day." more="Read as on the day the note was written, so “tomorrow” in an old note says which day it was." keywords="date time day highlight lit tomorrow friday calendar when detect" data-mac-needs="every">
            <DatesSample on={settings.datesLit !== false} />
            <Switch checked={settings.datesLit !== false} onCheckedChange={(datesLit) => set({ datesLit })} />
          </Setting>
          <Setting title="Files in the / menu" note="Pictures and files no note uses yet show under the blocks in the / menu, found by name." more="Off, the / menu lists blocks only; type /files to see them there all the same." keywords="slash menu pictures images files media picture rows insert">
            <Switch checked={settings.slashFiles === true} onCheckedChange={(slashFiles) => set({ slashFiles })} />
          </Setting>
          <Setting title="Spellcheck" note="Underline misspelt words; right-click one for what it might be." more={isMac() ? 'The Mac picks the language from what you type.' : 'The gear picks the languages.'} keywords="spelling spell check dictionary language typo">
            {/* On a Mac the system checks in whatever language you type, and ignores a list. */}
            {!isMac() && <SpellLanguages picked={settings.spellLanguages ?? []} disabled={settings.spellcheck === false} />}
            <Switch checked={settings.spellcheck !== false} onCheckedChange={(spellcheck) => set({ spellcheck })} />
          </Setting>
          {([['spellJournal', 'Spellcheck in the Journal', 'Squiggles and the suggestion under a word on your day pages.', 'Dear jornal'], ['spellWriting', 'Spellcheck in Writing', 'Squiggles on the pages you write in Writing.', 'Chapter ownee']] as const).map(([key, title, note, sample]) => (
            <Setting key={key} off={settings.spellcheck === false && <Needs what="Spellcheck" turnOn={() => set({ spellcheck: true })} />} title={title} note={note} keywords="spelling spell check squiggle journal day writing article">
              <SpellSample on={settings.spellcheck !== false && settings[key] !== false} words={sample} />
              <Switch disabled={settings.spellcheck === false} checked={settings[key] !== false} onCheckedChange={(on) => set({ [key]: on })} />
            </Setting>
          ))}
          <Setting title="Word meanings" note="Write one word in quick capture and pause to see its meaning under it." more="From your Mac's own Dictionary, so it works offline. Nothing moves and nothing is saved unless you press Tab. Esc hides it for that word. “Only for Word” waits until you pick the Word kind." keywords="define definition dictionary meaning look up lookup word vocabulary pronunciation quick capture box"
            below={<Choices label="Word meanings" options={meaningChoices} on={(id) => id === (settings.wordMeanings ?? 'one-word')} pick={(wordMeanings) => set({ wordMeanings: wordMeanings as Settings['wordMeanings'] })} />} />
          <Setting title="Vim keys" note="Move and edit with Vim's keys as you write." more="Not in reading mode, while you tidy or decide, or in a board's cards. With them on, “Jump by line numbers” shows under them." keywords="vim keys keyboard bindings modal normal insert count jump line numbers 4j">
            <Switch checked={vim} onCheckedChange={setVim} />
          </Setting>
          {vim && (
            <Setting under title="Jump by line numbers" note="A count before j or k moves by numbered lines: 4j lands on the line marked 4, however the paragraphs wrap." more="7G and 7gg go to line 7, and d3j or V3j take those lines, with the numbers shown or hidden. A j or k on its own still moves one row on the screen. Pairs well with “Relative” line numbers." keywords="vim count jump line numbers relative 4j 12k gg G motion">
              <LineJumpSample on={vimLines} />
              <Switch aria-label="Jump by line numbers" checked={vimLines} onCheckedChange={setVimLines} />
            </Setting>
          )}
          <Setting title="Typewriter scrolling" note="The line you type on stays near the middle, and the page moves instead." more="Clicking, selecting and scrolling leave it alone; not in quick capture, and also in ⌘K." keywords="typewriter scroll scrolling center centre caret cursor line focus writing">
            <TypewriterSample on={!!typewriter} />
            <Switch checked={typewriter} onCheckedChange={setTypewriter} />
          </Setting>
          <Setting title="Dim all but the current line" note="While you write, every paragraph but the one you are in fades back." more="Click away, select a stretch or read, and the whole page is back. Everywhere you write more than one line: notes, the Journal and quick capture." keywords="dim focus mode current line paragraph fade iA writer concentrate writing distraction">
            <DimLinesSample on={dimLines} />
            <Switch aria-label="Dim all but the current line" checked={dimLines} onCheckedChange={setDimLines} />
          </Setting>
          <Setting title="Words to write today" note="Today shows a line that fills as you write toward it." more="Counted as Stats counts your writing: only words you add here, never an import. Starts again each morning. At 0, no line." keywords="session target word count goal words today write writing daily target progress">
            <SettingSlider min={0} max={3000} step={50} rest={0} value={settings.writeTarget ?? 0} onSave={(writeTarget) => set({ writeTarget })} />
            <span className={SLIDER_VALUE}><Rolling text={settings.writeTarget ? `${num(settings.writeTarget)} words` : 'None'} /></span>
          </Setting>
        </Group>
        <Group section="Writing" title="Search">
          <Setting title="Look things up as I search" note="In ⌘K, under your own results, each site ticked below says what it found as you type." more="Off at first: while it is on, the words typed in ⌘K go to those sites, and nothing of your notes. Only sites whose terms let an app search them as you type can be ticked; Project Gutenberg and the Stanford Encyclopedia keep their “Search … for” lines." keywords="wikipedia wiktionary look up lookup online web internet as you type fandom gutenberg stanford results">
            <Switch checked={settings.lookAsYouSearch === true} onCheckedChange={(lookAsYouSearch) => set({ lookAsYouSearch })} />
          </Setting>
          <Setting under off={!settings.lookAsYouSearch && <Needs what="Look things up as I search" turnOn={() => set({ lookAsYouSearch: true })} />} title="Sites asked" note="Each one that found something shows as one folded row: “Wikipedia · 5 results”." keywords="look things up as i search wikipedia wiktionary sites sources">
            <div inert={!settings.lookAsYouSearch} className={settings.lookAsYouSearch ? '' : 'opacity-50'}>
              <Chips className="shrink-0" options={AS_YOU_TYPE.map((site) => ({ id: site.id, label: site.word }))} on={(id) => (settings.lookSources ?? []).includes(id)}
                pick={(id) => set({ lookSources: (settings.lookSources ?? []).includes(id) ? (settings.lookSources ?? []).filter((one) => one !== id) : [...(settings.lookSources ?? []), id] })} />
            </div>
          </Setting>
        </Group>

        <Group section="Writing" title="Books">
          <GenreSetting on={settings.suggestGenres !== false} set={(suggestGenres) => set({ suggestGenres })} forMe={settings.genresForMe === true} setForMe={(genresForMe) => set({ genresForMe })} />
        </Group>
        <Group section="Writing" title="Citations">
          <Setting title="Style" note="How a citation reads in your words, and its entry in the list at the note's foot." more="APA calls the list “References”, MLA “Works Cited”, Chicago “Bibliography”. Every note follows it, and so does “Export as Word”." keywords="citation cite style apa mla chicago references works cited bibliography academic"
            below={<Choices label="Citation style" min="9rem" options={citeStyleChoices} on={(id) => id === (settings.citeStyle ?? 'apa')} pick={(citeStyle) => set({ citeStyle: citeStyle as Settings['citeStyle'] })} />} />
          <Setting title="Cite as" note="In the text as “(Shelley, 1831)”, or a small number to a note." more="Footnotes stand at the foot of each page once exported to Word, endnotes at its end; in a note both are listed at its foot, above the works cited." keywords="citation footnote endnote in text in-text parenthetical notes number"
            below={<Choices label="Cite as" min="9rem" options={citeModeChoices} on={(id) => id === (settings.citeMode ?? 'in-text')} pick={(citeMode) => set({ citeMode: citeMode as Settings['citeMode'] })} />} />
          <Setting title="Zotero" note="Every work in your Zotero library, kept here as a source to cite by its title." more="Read from Zotero while it is open, else from its library file; never changed. Or a collection Better BibTeX exported, as Better CSL JSON or BibTeX." keywords="zotero better bibtex bib csl json library import references works">
            <Button variant="outline" size="sm" onClick={() => void fromZotero()}>Bring in</Button>
            <Button variant="outline" size="sm" onClick={() => void fromZotero(undefined, 'file')}>Better BibTeX file…</Button>
          </Setting>
        </Group>
        <Group section="Sound" title="What you hear">
          <Setting title="Sounds" note="A soft click as you point and scroll, and a sound for each thing you do.">
            <Switch checked={settings.sounds} onCheckedChange={(sounds) => {
              // The switch plays its own "on" once sound is back on.
              soundOn(sounds)
              set({ sounds })
            }} />
          </Setting>
          {/* Its own switch, never under Sounds: the app's sounds off still leaves the digest's music. */}
          <Setting title="Music in your digest" note="A quiet piece of music under the pages of your digest, a different one each time; turn it on to hear a little." more="The speaker at the foot of the digest is the same switch. “Sounds” and “Volume” above leave it alone. “A Singular Perversion” by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0." keywords="music digest wrapped score piano strings classical soundtrack background song speaker credits">
            <Switch aria-label="Music in your digest" checked={settings.wrapMusic !== false} onCheckedChange={(wrapMusic) => (musicSample(wrapMusic), set({ wrapMusic }))} />
          </Setting>
          <Setting title="Haptic taps" note="A trackpad tap as a number steps, a slider clicks into place or a page comes into view." more="A light tap, on a Force Touch trackpad." keywords="haptic haptics force touch trackpad tap vibration feel feedback">
            <Switch checked={settings.haptics} onCheckedChange={(haptics) => set({ haptics })} />
          </Setting>
          {/* Shown with sounds off too, greyed, so a search still finds them. */}
          <Setting off={!settings.sounds && <Needs what="Sounds" turnOn={() => set({ sounds: true })} />} title="Volume" note="How loud every sound is; let go of the slider to hear it.">
            <SettingSlider disabled={!settings.sounds} min={0} max={1} step={0.05} value={settings.volume} onSave={(volume) => set({ volume })} sample={(volume) => (setVolume(volume), chime('tap'))} />
          </Setting>
          <Setting off={!settings.sounds && <Needs what="Sounds" turnOn={() => set({ sounds: true })} />} title="While you write" note="A soundscape on today's page and in the quiet room; pick one to hear it." more="It comes in slowly once you start writing and goes when you leave or stop for two minutes. Never the same twice. Also under “Sound” at the foot of the page." keywords="soundscape ambience ambient writing sound shore sea surf rain hearth fire crackle chord">
            <div inert={!settings.sounds} className={settings.sounds ? '' : 'opacity-50'}>
              <Chips className="shrink-0" options={SCAPES} on={(id) => id === (settings.writingSound ?? 'off')} pick={(id) => (scapeSample(id as Scape), set({ writingSound: id as Scape }))} />
            </div>
          </Setting>
          {focus && <>
          <Setting off={!settings.sounds && <Needs what="Sounds" turnOn={() => set({ sounds: true })} />} title="Session ticking" note="A clock ticks quietly while you focus, and goes quiet for breaks." more="A little tenser in the last ten seconds. The alarm rings at the end either way. Also in the bubble's right-click menu." keywords="tick while a session runs tick ticking clock focus session timer countdown alarm">
            <Switch disabled={!settings.sounds} checked={settings.sessionTick === true} onCheckedChange={(sessionTick) => {
              if (sessionTick) tickSample(settings.sessionTickSound ?? 'wall', settings.sessionTickVolume ?? 0.5)
              set({ sessionTick })
            }} />
          </Setting>
          <Setting under off={!settings.sounds ? <Needs what="Sounds" turnOn={() => set({ sounds: true })} /> : !settings.sessionTick && <Needs what="Session ticking" turnOn={() => set({ sessionTick: true })} />} title="Session sound volume" note="How loud the session's sound is; let go to hear it.">
            <SettingSlider disabled={!settings.sounds || !settings.sessionTick} min={0} max={1} step={0.05} value={settings.sessionTickVolume ?? 0.5} onSave={(sessionTickVolume) => set({ sessionTickVolume })} sample={(level) => tickSample(settings.sessionTickSound ?? 'wall', level, settings.sessionTickUnder === true)} />
          </Setting>
          <Setting under off={!settings.sounds ? <Needs what="Sounds" turnOn={() => set({ sounds: true })} /> : !settings.sessionTick && <Needs what="Session ticking" turnOn={() => set({ sessionTick: true })} />} title="Session sound" note="A clock, or something tenser, while you focus; pick one to hear it." keywords="tick ticking clock sound watch wall desk focus session heartbeat drone tense pulse ominous braam grandfather mantel">
            <div inert={!settings.sounds || !settings.sessionTick} className={settings.sounds && settings.sessionTick ? '' : 'opacity-50'}>
              <SessionSounds chosen={settings.sessionTickSound ?? 'wall'} pick={(sessionTickSound) => {
                tickSample(sessionTickSound, settings.sessionTickVolume ?? 0.5, settings.sessionTickUnder === true)
                set({ sessionTickSound })
              }} />
            </div>
          </Setting>
          {/* Only for a cinematic sound: the clocks are a clock already. */}
          {TICKS.find((one) => one.id === (settings.sessionTickSound ?? 'wall'))?.kind === 'cinematic' && (
            <Setting under off={!settings.sounds ? <Needs what="Sounds" turnOn={() => set({ sounds: true })} /> : !settings.sessionTick && <Needs what="Session ticking" turnOn={() => set({ sessionTick: true })} />} title="Clock under cinematic sounds" note="A quiet tick under the tenser sounds, so time is heard passing." keywords="clock tick under cinematic tense sound time passing seconds session">
              <Switch disabled={!settings.sounds || !settings.sessionTick} checked={settings.sessionTickUnder === true} onCheckedChange={(sessionTickUnder) => {
                // Heard as it will be: the chosen sound, with the clock under it when on.
                tickSample(settings.sessionTickSound ?? 'wall', settings.sessionTickVolume ?? 0.5, sessionTickUnder)
                set({ sessionTickUnder })
              }} />
            </Setting>
          )}
          <Setting off={settings.focusShows === 'note' && <BubbleOff set={set} />} title="Gleam on the bubble" note="Now and then a light glides across the bubble, so you don't forget it." more="About every 45 seconds, faster near the end. With “Motion” off, a soft glow instead." keywords="gleam on the session bubble gleam shine reflection sweep glint focus session bubble pill timer attention remind">
            <MiniBubble gleam={settings.sessionGleam !== false} goal="Essay" className="w-44" />
            <Switch checked={settings.sessionGleam !== false} onCheckedChange={(sessionGleam) => set({ sessionGleam })} />
          </Setting>
          <Setting off={settings.focusShows === 'note' && <BubbleOff set={set} />} title="Smoke in the bubble" note="A faint smoke drifts inside the bubble all session; point at this one." more="Stronger under the pointer. Off, only at the start and the end." keywords="smoke on the session bubble smoke glow breathe beam focus session bubble pill timer attention remind">
            <MiniBubble smoke={settings.sessionSmoke !== false} goal="Essay" className="w-44" />
            <Switch checked={settings.sessionSmoke !== false} onCheckedChange={(sessionSmoke) => set({ sessionSmoke })} />
          </Setting>
          </>}
          <Setting
            off={!settings.sounds && <Needs what="Sounds" turnOn={() => set({ sounds: true })} />}
            title="Sound pack"
            note="Ten characters for the same sounds; point at one to hear it." more="Click to make it yours; the pieces on the right play the one you have."
            keywords={Object.values(PACKS).map((one) => `${one.label} ${one.feel}`).join(' ')}
            below={<div inert={!settings.sounds} className={settings.sounds ? '' : 'opacity-50'}><SoundPacks chosen={settings.soundPack as PackName} /></div>}
          />
        </Group>

        <Group section="What comes back to you" title="What comes back">
          <ComeBackRows settings={settings} />
          <Setting title="Private ones too" note="Your private notes and gems come back in the Feed too, each with its lock mark." more="Off to start. A private one is never shared, made a picture or used in the Feed's cards from Hal AI, and stays out during quiet hours. The Feed has the same switch at its top." keywords="feed private locked gems notes include come back">
            <Switch checked={settings.feedPrivate === true} onCheckedChange={(feedPrivate) => set({ feedPrivate })} />
          </Setting>
          <Setting title="“Start here” on Home" note="The card at the top of Home: the day's one thing, your Inbox and today's Feed." more="Its × hides it until tomorrow; this turns it off until you turn it back on." keywords="home start here today card sticker inbox feed morning hide">
            <Switch checked={settings.homeStartHere !== false} onCheckedChange={(homeStartHere) => set({ homeStartHere })} aria-label="“Start here” on Home" />
          </Setting>
          <Setting title="On your desk" note="How much your goal cards come out onto the desktop, beside your sticky notes." more="Balanced brings a card out at a pause: when you come back to the Mac, open Haligtree, or stop typing for a moment every few hours; it goes again after a minute, and in a goal's last week it stays. Present keeps them out, folded to pills at the screen's edge from 9 to 5 and during a focus session; point at a pill to open it. Every card steps away in meetings. A goal can choose its own." keywords="goals beacon on screen desk desktop cards stack calm balanced present always sometimes off tuck away hide peek pill edge work hours focus session"
            below={<Choices label="On your desk" options={deskChoices} on={(id) => id === deskLevel(settings)} pick={(id) => set({ ...DESK_RULES[id as DeskLevel] })} />} />
        </Group>
        <Group section="What comes back to you" title="Hints and cards">
          <Setting title="Hints" note="How often quick capture shows you something you kept." more="Rare is the point: a hint every time is one you learn to ignore.">
            <SettingSlider min={0} max={0.5} step={0.05} rest={0.1} value={settings.hintRate} onSave={(hintRate) => set({ hintRate })} />
            <span className={SLIDER_VALUE}><Rolling text={settings.hintRate ? `1 in ${Math.round(1 / settings.hintRate)}` : 'never'} /></span>
          </Setting>
          <HintTuning />
          {/* Both come as hints: with hints set to never, they say so and rest. */}
          <Setting off={!settings.hintRate && 'Memories come as hints, and “Hints” is set to never. Move it up to change this.'} title="Memories" note="Some hints are memories, the way Photos brings them back." more="A year ago today, this week in an earlier year, more from one source, each saying which.">
            <Switch disabled={!settings.hintRate} checked={settings.memories} onCheckedChange={(memories) => set({ memories })} />
          </Setting>
          <Setting title="Questions in view" note="Questions you keep in view show small while you capture, ready for a clue." more="Up to twelve, from Questions; also while you tidy.">
            <Switch checked={settings.pinnedQuestions !== false} onCheckedChange={(pinnedQuestions) => set({ pinnedQuestions })} />
          </Setting>
          <Setting title="Newest reaches back" note="How many days the Newest panel lists." more="Newest first, every kind of thing; ⇧⌘Y opens it beside any page.">
            <SettingSlider min={1} max={30} step={1} rest={7} value={settings.recentDays ?? 7} onSave={(recentDays) => set({ recentDays })} />
            <span className={SLIDER_VALUE}><Rolling text={(settings.recentDays ?? 7) === 1 ? '1 day' : `${settings.recentDays ?? 7} days`} /></span>
          </Setting>
        </Group>
        <Group section="What comes back to you" title="Goals">
          <Setting title="Goals on Home" note="Your goals in a slim strip at the top of Home and of today in the Journal." more="Off to start. “Nearest” shows the next few by their day. “Chosen” shows only the goals you pick, in the order you put them: right-click any goal and choose “Show on Home”, or add one here. Each says its days left, a line of the time gone, and when you last logged." keywords="goals strip home journal today countdown hide show visibility at the top nearest closest chosen pick order opt in">
            <Chips className="shrink-0" options={[{ id: 'off', label: 'Off' }, { id: 'nearest', label: 'Nearest' }, { id: 'chosen', label: 'Chosen' }]}
              on={(id) => id === (settings.goalsOnHome ?? 'off')} pick={(goalsOnHome) => set({ goalsOnHome: goalsOnHome as Settings['goalsOnHome'] })} />
          </Setting>
          {settings.goalsOnHome === 'nearest' && (
            <Setting under title="How many" note="The nearest by their day, soonest first." keywords="goals home nearest closest count how many">
              <Chips className="shrink-0" options={[{ id: '1', label: '1' }, { id: '2', label: '2' }, { id: '3', label: '3' }]}
                on={(id) => Number(id) === (settings.goalsNearest ?? 2)} pick={(id) => set({ goalsNearest: Number(id) as Settings['goalsNearest'] })} />
            </Setting>
          )}
          {settings.goalsOnHome === 'chosen' && <HomeGoalRows settings={settings} />}
          <Setting title="Time as dots" note="How far through the day, week, month and year you are, in the menu bar." more="As beads, or as plain bars." keywords="tempus menu bar day week month year dots bars progress">
            <TempusSample dots={settings.tempusDots === true} />
            <Switch checked={settings.tempusDots === true} onCheckedChange={(tempusDots) => set({ tempusDots })} />
          </Setting>
          <Setting title="Marked days" note="The next three marked days in the menu bar's menu, with the days to go." more="A day is marked from its page, a right-click on any day, or !milestone in quick capture." keywords="marked days in the menu bar milestones marked days exam launch birthday menu bar countdown">
            <Switch checked={settings.milestonesInMenu !== false} onCheckedChange={(milestonesInMenu) => set({ milestonesInMenu })} />
          </Setting>
          <Setting title="Goal nudges" note="A goal with no progress logged for a week says so in quick capture." more="More often as the quiet goes on or the day comes near; never in quiet hours." keywords="goals nudge reminder log">
            <Switch checked={settings.goalNudges !== false} onCheckedChange={(goalNudges) => set({ goalNudges })} />
          </Setting>
        </Group>
        <Group section="What comes back to you" title="Every day">
          <Setting title="Top tasks" note={`Today starts with “${topName(topCount(settings))}”: the tasks the day is for, picked each morning from the top of Today.`} more="Drag a task onto them, or off; one ticked stays, so they can be finished." keywords="top three today's three five most important tasks day">
            <TopCountChips value={topCount(settings)} onChange={(topTasks) => set({ topTasks })} />
          </Setting>
          <Setting title="Close the day" note={`After this time each evening, ${APP_NAME} offers to close the day.`} more="What got done, where each open task goes, anything on your mind for tomorrow, a line for today's page and tomorrow's first task. ⌘K has it any time." keywords="evening close day shutdown wrap up review plan tomorrow frog first task">
            {(settings.closeDay !== false || settings.tomorrowBox !== false) && (settings.closeDayAt === 'sunset' ? <span className="text-control text-muted-foreground">At sunset, {eveningAt(settings)}</span> : <TimeField label="Offer it after" value={settings.closeDayAt ?? '18:00'} onChange={(closeDayAt) => set({ closeDayAt })} />)}
            <Switch checked={settings.closeDay !== false} onCheckedChange={(closeDay) => set({ closeDay })} />
          </Setting>
          <Setting under title="Habits this season" note="Each one gets a tick on Close the day, and Stats shows how they went." more="No reminders and no streak to keep. A day not ticked shows what you wrote that night, so it keeps its reason." keywords="habit habits tracker tick checkbox daily season streak routine"
            below={<HabitList />} />
          <Setting under title="For tomorrow, at night" note="After that time, Today ends with a “For tomorrow” box for what is on your mind." more="Until 4 in the morning, on Tasks' Today and in the Journal; each line becomes a task for tomorrow. Writing it down helps you sleep." keywords="tomorrow bedtime worry list night evening sleep to-do brain dump"
            below={<TomorrowPreview at={eveningAt(settings)} on={settings.tomorrowBox !== false} />}>
            <Switch checked={settings.tomorrowBox !== false} onCheckedChange={(tomorrowBox) => set({ tomorrowBox })} />
          </Setting>
          <SunSetting settings={settings} set={set} />
          <Setting title="Welcome back" note="Back after four hours or more locked or asleep, one line says what came due while you were away." more="Nothing is said when nothing came due. And a day your Mac was locked or asleep for (20 hours or more) never breaks a streak in Review or Focus: it neither counts nor ends one, while this app was running." keywords="away lock locked sleep asleep back return catch up streak pause holiday welcome">
            <Switch checked={settings.backLine !== false} onCheckedChange={(backLine) => set({ backLine })} />
          </Setting>
          <MacCalendarSetting on={!!settings.macCalendar} set={(macCalendar) => set({ macCalendar })} />
          <Setting title="Offers from your notes" note="One quiet line under a note: a note it names or nearly repeats, a fitting folder or tags, the people it names." more="Also notes that may answer a question, the notes for your next event on Today, and, for a note in another language, the tag read aloud in it. Found by the words they share, on this Mac. Nothing changes until you choose; × puts one away for good." keywords="suggest suggestions related link folder duplicate repeat people tag tags clue question event calendar offers language deck" data-mac-needs="every">
            <OffersSample on={settings.noteOffers !== false} />
            <Switch checked={settings.noteOffers !== false} onCheckedChange={(noteOffers) => set({ noteOffers })} />
          </Setting>
          <Setting title="A thought for later" note="A bar at the foot of each note, to jot a thought that comes back to you with it." more="Off, a note is the page alone. A question's page keeps its bar for clues." keywords="thought for later bar foot composer gloss margin note minimal plain page clean">
            <ThoughtBarSample on={settings.thoughtBar !== false} />
            <Switch aria-label="A thought for later" checked={settings.thoughtBar !== false} onCheckedChange={(thoughtBar) => set({ thoughtBar })} />
          </Setting>
          <Setting title="Your notes in Spotlight" note="⌘Space finds your notes by their words, and opens them here." more={`Kept on this Mac, in Spotlight's own index. Private and #bit notes are never in it; turned off, every note is taken out. Once ${APP_NAME} is in your Applications folder.`} keywords="spotlight search command space mac find system index" data-mac-needs="every">
            <Switch checked={settings.spotlight !== false} onCheckedChange={(spotlight) => set({ spotlight })} />
          </Setting>
          {/* Seen as it is, from here: last month's cards a click away. */}
          <Setting title={WRAP_SETTING.title} note={WRAP_SETTING.note} more={WRAP_SETTING.more} keywords="wrapped weekly digest sunday summary caught kept reviewed finished month year recap story spotify review cards end of month offer"
            below={<Button size="sm" variant="ghost" className="h-7 px-2 text-control" onClick={() => openWrap(wrapNow('month'))}>Show it now</Button>}>
            <Switch checked={settings.wrapOffer !== false} onCheckedChange={(wrapOffer) => set({ wrapOffer })} />
          </Setting>
          <DigestDraftsSetting on={settings.digestDrafts !== false} set={(digestDrafts) => set({ digestDrafts })} />
          <Setting title="Morning sort" note="Each morning, Home offers about ten minutes sorting your Inbox." more="“Sort this out” over the Inbox, a line a capture, with a gentle ten-minute timer. Stop any time: what is left waits. ⌘K has it any time." keywords="morning sort inbox ten minutes triage process daily timer">
            <Switch checked={settings.morningSort !== false} onCheckedChange={(morningSort) => set({ morningSort })} />
          </Setting>
          <InboxShowsSetting days={settings.inboxDays ?? 7} set={(inboxDays) => set({ inboxDays })} />
          <PutAwaySetting days={settings.autoArchive ?? 30} />
          <PutAwayBefore />
          <Setting title="Day ends at" note="Today counts the hours left until then, beside the hours your tasks will take." more="Write ~30m or ~1h on a task to give it a length." keywords="day end evening hours left planned estimate length time budget">
            <TimeField label="Day ends at" value={settings.dayEnd ?? '22:00'} onChange={(dayEnd) => set({ dayEnd })} />
          </Setting>
          <WorkHoursSetting hours={settings.workHours ?? 8} set={(workHours) => set({ workHours })} />
          <Setting title="Back after a while" note={`Away this long, ${APP_NAME} opens with only the Inbox, Journal and Tasks: not a wall of everything.`} more="The rest stays out of sight until the next start, and “Show everything”, at the foot of the sidebar or in ⌘K, brings it back at once." keywords="return away gap long break holiday quiet calm come back fresh">
            <SettingSlider min={2} max={30} step={1} rest={7} value={settings.gapDays ?? 7} onSave={(gapDays) => set({ gapDays })} />
            <span className={SLIDER_VALUE}><Rolling text={`${settings.gapDays ?? 7} days`} /></span>
          </Setting>
          <Setting title="Daily tidy" note="Once a day, a few minutes tidying your latest captures, deciding nothing." more="Add tags, bold a line, fold a section, cross off what is done; never in quiet hours.">
            <Switch checked={settings.dailyTidy} onCheckedChange={(dailyTidy) => set({ dailyTidy })} />
          </Setting>
        </Group>
        <Group section="What comes back to you" title="Once a week">
          <Setting title="Habits and goals together" note="Past this many routines and goals going at once, the week's and month's pages say so, softly." more="Each habit and goal is asked “Keep or drop” once: daily habits on the week's page, the rest on the month's. Nothing is ever stopped." keywords="cap limit active habits routines goals areas keep drop review too many">
            <Chips className="shrink-0" options={[{ id: '5', label: '5' }, { id: '7', label: '7' }, { id: '10', label: '10' }, { id: '0', label: 'No limit' }]}
              on={(id) => Number(id) === (settings.activeCap ?? 7)} pick={(cap) => set({ activeCap: Number(cap) })} />
          </Setting>
          <Setting title="Deciding day" note="On the day you pick, choose what waited: keep it, finish it or move it to the Bin." more="What you set aside and what has waited longest. Old captures that come back only ask for a tidy, and never in quiet hours.">
            {settings.weeklyReview && (
              <div className="flex rounded-md border p-0.5">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((letter, day) => (
                  <button
                    key={day}
                    type="button"
                    aria-label={weekdayName(day)}
                    onMouseEnter={() => step(day)}
                    onClick={() => {
                      chime('settled')
                      set({ weeklyDay: day })
                    }}
                    className={`w-6 rounded-sm py-1 transition-colors ${settings.weeklyDay === day ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    {letter}
                  </button>
                ))}
              </div>
            )}
            <Switch checked={settings.weeklyReview} onCheckedChange={(weeklyReview) => set({ weeklyReview })} />
          </Setting>
        </Group>
        <Group section="What comes back to you" title="Keeping it quiet">
          <Setting title="Quiet hours" note="No private notes, old captures, nudges or alerts come up unasked." more="Goal cards wait to come out, unless set to “Always” or in their last week; other pins stay, unless the switch below sends them away too. Search and lists still show everything.">
            <TimeField label="Quiet hours start" value={settings.quietStart} onChange={(quietStart) => set({ quietStart })} />
            <span className="text-muted-foreground">to</span>
            <TimeField label="Quiet hours end" value={settings.quietEnd} onChange={(quietEnd) => set({ quietEnd })} />
          </Setting>
          <Setting under title="Sticky notes and goal cards step away too" note="In quiet hours every sticky note and goal card leaves the desktop, and is back when the hours end." more="Off, quiet hours leave them as they are. On, they all go, “Always” and last-week goal cards too; one you stick in those hours shows, and “Show anyway” in the menu bar and ⌘K brings them all out." keywords="quiet hours night sticky notes goal cards hidden away step away do not disturb"
            off={<span data-quiet-seen>Now: {desk?.quiet ?? 'Outside quiet hours'}</span>}>
            <Switch checked={settings.quietDesk === true} onCheckedChange={(quietDesk) => set({ quietDesk })} />
          </Setting>
          <Setting title="Safe mode" note="Nothing comes up unasked at all, for screen shares; ⌥⌘S in any Haligtree window." more="No hints, old captures coming back or pins on Home, and sticky notes, goal cards, the session bubble and notes in their own windows hide.">
            <Switch checked={settings.safeMode} onCheckedChange={(safeMode) => {
              set({ safeMode })
              // The switch and its note say it; ⌥⌘S keeps its toast.
              quietly(() => set({ safeMode: !safeMode }))
            }} />
          </Setting>
          <Setting title="Step away in meetings" note="Sticky notes and goal cards hide while a call may be on, and come back when it ends." more="A call may be on when a camera is on, another app has the microphone, the screen is mirrored, a Calendar event with other people is on, or Haligtree is recording. Only whether they are in use is read. Alerts and reminders you set still come. “Show anyway” is in the menu bar and ⌘K." keywords="step away in meetings meeting call zoom teams facetime camera microphone screen share mirrored hide sticky notes goal cards presentation projector"
            off={<span data-desk-seen>Now: {desk?.seen ?? 'Nothing is on'}</span>}>
            <Switch checked={settings.stepAway !== false} onCheckedChange={(stepAway) => set({ stepAway })} />
          </Setting>
          <Setting title="Open at login" note={`${APP_NAME} starts quietly with your Mac, in the Dock and the menu bar.`} more={`No window opens. ⌘. works straight away, and your sticky notes are back where you left them. Opening ${APP_NAME} yourself, or clicking it in the Dock, shows the main window.`}>
            <Switch checked={settings.openAtLogin !== false} onCheckedChange={(openAtLogin) => set({ openAtLogin })} />
          </Setting>
          <Setting title="Sticky note material" note="What sticky notes and goal cards look like on the desktop." keywords="sticky notes are made of paper glass sticky notes frosted glass blur wallpaper desktop transparent see-through solid opaque vibrancy"
            below={<Choices label="Sticky note material" options={stickyChoices} on={(id) => id === (settings.stickiesFrosted !== false && settings.stickiesGlass ? 'glass' : 'paper')}
              pick={(id) => set({ stickiesFrosted: id === 'glass', stickiesGlass: id === 'glass' })} />} />
          <AeroSpaceSetting />
          <Setting title="Hide from recordings" note="Leaves a window out of a shared screen, while you still see it." more="Screenshots and some recorders still show it, so try yours once. All show to start; turn one on before you share your screen. ⌘K hides or shows them all at once." keywords="hide from screen recordings and shares record recording screen share sharing zoom loom demo screenshot capture hide show main window quick capture sticky notes goal cards session bubble">
            {/* What the windows are now: all seen, or some blank to a camera. */}
            <AliveIcon icon={RECORDING_KINDS.some((kind) => !recorded[kind]) ? CameraOffIcon : CameraIcon} size={16} className="text-muted-foreground" />
          </Setting>
          {([
            ['main', 'The main window', 'Notes and drawings in windows of their own too.'],
            ['box', 'Quick capture', 'The box you write in, from ⌘. or the menu bar.'],
            ['stickies', 'Sticky notes and goal cards', 'And a picture opened from a sticky.'],
            ['bubble', 'The session bubble', 'And the glow round the screen when a session ends.']
          ] as const).map(([kind, title, note]) => (
            <Setting key={kind} under title={title} note={note} keywords="record recording screen share sharing hide show blank zoom loom demo">
              <Switch data-recording={kind} checked={!recorded[kind]} onCheckedChange={(hide) => set({ inRecordings: { ...recorded, [kind]: !hide } })} />
            </Setting>
          ))}
        </Group>

        <Group section="Review" title="Remembering">
          <Setting title="Finish" note="What Review's decks, panels and cards are made of." more="Also on Review's own toolbar, beside Stacks and List." keywords="finish satin metal paper card stock look decks cards review surface material"
            below={<Choices label="Finish" min="6rem" options={(['satin', 'paper'] as const).map((look) => ({ id: look, label: look === 'satin' ? 'Satin' : 'Paper', show: <FinishSample look={look} /> }))}
              on={(id) => id === (settings.reviewFinish ?? 'paper')} pick={(reviewFinish) => (wearFinish(reviewFinish as Settings['reviewFinish']), set({ reviewFinish: reviewFinish as Settings['reviewFinish'] }))} />} />
          <Setting title="How much to remember" note="How much you want to still know when a card comes back." more="Higher means more reviews; 90% is where most land. Drag the number, or click it and type (a sum works too: +2)." keywords="desired retention"
            below={<ReviewCost newPerDay={settings.newPerDay} retention={settings.retention} compare />}>
            <ScrubField label="How much to remember" min={80} max={97} value={Math.round(settings.retention * 100)} onChange={(percent) => set({ retention: percent / 100 })} className={SCRUB} />%
          </Setting>
          {/* The cost is said once, under the setting above, and moves with this one too: two of the same line, one over
              the other, read as a mistake. */}
          <Setting title="New cards a day" note="Fewer new cards is how to make a day lighter; the minutes a day above move as you change it." more="Your own cards come before an imported deck's, so a big deck never holds back what you wrote today. Cards for a tag with an exam date are paced by the date instead. Drag the number, or click it and type (a sum works too: +5, 20*2)." keywords="daily limits new cards a day">
            <ScrubField label="New cards a day" min={0} max={999} value={settings.newPerDay} onChange={(newPerDay) => set({ newPerDay })} className={SCRUB} /> new
          </Setting>
          <Setting title="Limit reviews a day" note="Off: every card due today comes today." more="A capped review waits past its day and fades, so the next one is harder. Lower new cards instead." keywords="daily limits reviews a day cap maximum"
            below={settings.reviewsPerDay > 0 && settings.reviewsPerDay < settings.newPerDay * 10 ? (
              <p data-review-cap-low className="mt-3 text-body leading-relaxed text-[var(--tt-color-text-orange)]">
                {settings.reviewsPerDay} reviews is under 10 times your {settings.newPerDay} new cards. Keep it at {settings.newPerDay * 10} or more, or cards will pile up past their day.
              </p>
            ) : undefined}>
            {settings.reviewsPerDay > 0 && <><NumberSetting label="Reviews a day" value={settings.reviewsPerDay} onSave={(reviewsPerDay) => set({ reviewsPerDay: Math.max(1, reviewsPerDay) })} /> reviews</>}
            <Switch checked={settings.reviewsPerDay > 0} onCheckedChange={(on) => set({ reviewsPerDay: on ? Math.max(200, settings.newPerDay * 10) : 0 })} />
          </Setting>
          <CapTuning />
          <Setting title="Lighter days" note="Cards coming back in 3 days or more move to a nearby day, off the days you pick." more="Every card is also put on the lightest day near its own, so no day piles up. Only by a day or so, and only as far as 5% of its gap: none is put off for long." keywords="load balance balancer easy days weekend lighter spread heavy days"
            below={<div className="mt-3"><Chips options={['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, n) => ({ id: String((n + 1) % 7), label }))}
              on={(id) => (settings.lighterDays ?? []).includes(Number(id))}
              pick={(id) => { const day = Number(id); const was = settings.lighterDays ?? []; set({ lighterDays: was.includes(day) ? was.filter((one) => one !== day) : [...was, day].sort() }) }} /></div>} />
          <Setting title="Cards made while reading" note="A card made in a PDF or an article, or with Ask another way or Add many at once." more="In the reader: C, Snip and Make your marked cards. Study only: it comes up in Review and nowhere else. Also keep as gems: it is in Gems, the Feed and Home as well. Hold ⌥ as you make one to keep that one as a gem too; any card's menu moves it either way." keywords="cards made while reading study only gems keep as gem flashcards pdf article snip card later mark for a card marked cards feed home"
            below={<Choices label="Cards made while reading" options={readCardChoices} on={(id) => id === (settings.readCards ?? 'study')} pick={(id) => set({ readCards: id as 'study' | 'gem' })} />} />
          <Setting title="Grades" note="How you answer once a card is turned over." more="Four out of the box, as Anki shows them. Two is what many people end up using: Forgot when you hesitated at all, Got it when it came. With two, the keys 2 and 4 still give Hard and Easy, as in Anki." keywords="grade buttons again hard good easy forgot got it two four anki"
            below={<Choices label="Grades" options={gradeChoices} on={(id) => id === String(settings.grades ?? 4)} pick={(id) => set({ grades: Number(id) as 2 | 4 })} />} />
          <StudyAiSetting on={settings.aiStudy !== false} set={(aiStudy) => set({ aiStudy })} />
          <Setting title="Review reminder" note="A reminder at the time you pick, when cards are due." more="A small card in the corner, like “12 cards, about 6 minutes” (a Mac notification when the screen is locked). Clicking it opens Review. Once a day, never in quiet hours or safe mode. Miss a day and nothing is owed: the cards wait." keywords="review reminder notification study time daily">
            {settings.reviewReminder && (
              <TimeField label="Reminder time" value={settings.reviewReminder} onChange={(reviewReminder) => set({ reviewReminder })} />
            )}
            <Switch aria-label="Review reminder" checked={!!settings.reviewReminder} onCheckedChange={(on) => set({ reviewReminder: on ? '09:00' : null })} />
          </Setting>
          <Setting title="Fit to my memory" note={`After a thousand reviews, ${APP_NAME} can learn how long cards last for you.`} more="From whether you remembered each one next time, after each first grade. Put back to the defaults whenever you like." keywords="fit to how I remember fsrs optimise optimize fit parameters scheduler memory">
            <FitToMe />
          </Setting>
        </Group>
        <Group section="Review" title="Exams">
          <Setting title="Exam nudges" note="A tag with an exam date says so in quick capture when its cards fall behind." more="Set the date on its page in Tags; once a day at most for each tag, never in quiet hours.">
            <Switch checked={settings.examNudges} onCheckedChange={(examNudges) => set({ examNudges })} />
          </Setting>
        </Group>

        <Group section="Tasks" title="Today">
          <Setting title="Day progress and planning hints" note="Over Today's list: how many are done, the hours planned and left, and a note on a too-full day."
            more="Off, Today's list starts right under the box you add tasks in, and the Day page's “open · done” count goes too."
            keywords="day progress done bar dino planned hours left today short day too many hints coaching budget">
            <DayHintsSample on={settings.dayHints === true} />
            <Switch checked={settings.dayHints === true} onCheckedChange={(dayHints) => set({ dayHints })} aria-label="Day progress and planning hints" />
          </Setting>
          {settings.dayHints === true && (
            <Setting title="A short Today" note="Today holds one big thing and this many more before it says the day is full." more="Only a nudge: past it, Today says how many over, and you can still add as many as you like." keywords="today cap limit few tasks one big thing short day too many">
              <SettingSlider min={3} max={6} step={1} rest={3} value={settings.todayCap ?? 3} onSave={(todayCap) => set({ todayCap })} />
              <span className={SLIDER_VALUE}><Rolling text={`1 + ${settings.todayCap ?? 3} tasks`} /></span>
            </Setting>
          )}
          <Setting title="Carried over too often" note="Carried over this many times, a task asks: pick a date, drop it, or move it to Someday." more="Each day a task is left undone past its day counts once, and so does each time it is moved later. Its row shows the count." keywords="carry over rollover rolled moved again postponed reschedule someday drop">
            <SettingSlider min={2} max={10} step={1} rest={5} value={settings.carryAsk ?? 5} onSave={(carryAsk) => set({ carryAsk })} />
            <span className={SLIDER_VALUE}><Rolling text={`${settings.carryAsk ?? 5} times`} /></span>
          </Setting>
        </Group>

        <Group section="Tasks" title="Reminders">
          <Setting title="At a task's time" note={settings.notify === 'pull' ? 'Pull: the task moves to the top of Today when its time comes.' : settings.notify === 'alerts' ? 'Alerts: a notification comes at the task’s time, and the menu bar counts it.' : 'Quiet: the menu bar counts the task at its time, silently.'} more="“Pull” moves the task to the top of Today. “Quiet” counts it in the menu bar, silently. “Alerts” also sends a notification at its time. A task can choose its own; nothing comes in quiet hours." keywords="when a task's time comes">
            <Chips className="shrink-0" options={[{ id: 'pull', label: 'Pull' }, { id: 'quiet', label: 'Quiet' }, { id: 'alerts', label: 'Alerts' }]}
              on={(id) => id === settings.notify} pick={(notify) => set({ notify: notify as Settings['notify'] })} />
          </Setting>
        </Group>
        <Group section="Tasks" title="Focus timer">
          <Setting title="Focus timer and site blocking" note="Focus sessions on a task, timers like “5m tea”, rounds like “4x25”, and websites blocked while you focus."
            more="Off, none of it shows anywhere: no session bubble, no ⌘K commands, no timers in quick capture, nothing to start on a task. What you did before is kept, and comes back when you turn it on."
            keywords="focus timer session pomodoro rounds bubble pill break website blocker block sites distraction tea">
            <Switch checked={focus} onCheckedChange={(focusTools) => set({ focusTools })} aria-label="Focus timer and site blocking" />
          </Setting>
        </Group>
        {focus && <SiteBlockGroup settings={settings} set={set} />}

        <Group section="Calendar" title="In the Journal">
          <Setting title="Show the time gone in the Journal" note="The Journal shows how much of today, this week, this month and this year has gone." more="The same four bars as “Time gone” in the menu bar." keywords="home memento mori time gone percent day week month year progress">
            <TimeGoneSample on={settings.homeTimeGone === true} />
            <Switch checked={settings.homeTimeGone === true} onCheckedChange={(homeTimeGone) => set({ homeTimeGone })} aria-label="Show the time gone in the Journal" />
          </Setting>
          <MoodSetting on={settings.dayMood !== false} set={set} />
          <Setting title="Where you wrote it" note="Each Journal entry keeps the town it was written in, from this Mac's own location." more="Off to start. Turning it on, macOS asks once whether Haligtree may use your location. The town is kept in your book and its name goes nowhere; the ✕ beside it on a day forgets it. With “Fill in the weather” on, today's weather is then asked for this rough spot (to about a kilometre) instead of your time zone's city; nothing else is sent. Only on a Mac." keywords="place location town where journal map day one">
            <Switch data-journal-place checked={settings.journalPlace === true} onCheckedChange={(journalPlace) => (set({ journalPlace }), journalPlace && void call('place:ask'))} aria-label="Where you wrote it" />
          </Setting>
          {/* On from the start, on Linux too: the area comes from the computer's time zone unless the Mac's own location is on. */}
          <Setting title="Fill in the weather" note="Today's page fills in its own weather for your area. Weather data from MET Norway."
            more={`Your area is the main city of your time zone${isMac() ? ", or the Mac's own location when “Where you wrote it” is on" : ''}. Only that rough area (to about a kilometre) is sent to MET Norway, for today only and a few times a day at most; nothing else. A weather you pick yourself on a day always wins and is never changed.`}
            keywords="weather forecast sun rain cloud snow storm met norway journal day automatic time zone">
            <Switch data-journal-weather checked={settings.journalWeather !== false} onCheckedChange={(journalWeather) => (set({ journalWeather }), journalWeather && void call('sky:fill'))} aria-label="Fill in the weather" />
          </Setting>
          <Setting title="What your journal shows about you" note="The digest notices what you keep returning to, what you wrote about against what you did, and this time last year." more="Counted on this Mac from your own journal and tasks, and shown with the lines it came from. No model writes it, no label is put on you, and it is never offered to outside tools." keywords="insights patterns about you returning themes digest journal tasks last year">
            <Switch data-about-you checked={settings.aboutYou !== false} onCheckedChange={(aboutYou) => set({ aboutYou })} aria-label="What your journal shows about you" />
          </Setting>
          <Setting title="What the Week page shows" note="The same switches as the Week page's ⋯ menu." more="“The week's subject” gives the week to one thing, a column a day with a picture and a name. Turning a part off only hides it: what you wrote there stays. “Hal AI’s read of the week” is the line a week with no summary carries on the Calendar too." keywords="week page subject board atlas goals due tasks hal ai read hide show calendar">
            <span className="flex flex-col items-end gap-1.5">
              {([['weekSubject', 'The week’s subject', settings.weekSubject === true], ['weekGoals', 'Goals due', settings.weekGoals !== false], ['weekTasks', 'This week’s tasks', settings.weekTasks !== false], ['weekRead', 'Hal AI’s read of the week', settings.weekRead !== false]] as const).map(([id, label, on]) => (
                <label key={id} data-week-setting={id} className="flex cursor-pointer items-center gap-2 text-control text-muted-foreground">{label}<Switch checked={on} onCheckedChange={(next) => set({ [id]: next })} aria-label={label} /></label>
              ))}
            </span>
          </Setting>
        </Group>
        <Group section="Calendar" title="Time zones">
          <Setting title="Show a second time zone" note="The Calendar's day and week get a second column of hours, for another place's time." more="Labelled with the zone's short name, like EDT or CEST, in quieter ink beside your own hours. Pick it by city." keywords="time zone timezone second clock world abroad travel utc gmt hours column calendar">
            <SecondZoneSetting value={settings.secondZone ?? null} set={(zone) => set({ secondZone: zone ?? '' })} />
          </Setting>
        </Group>

        {focus && <>
        <Group section="Tasks" title="Breaks and sleep">
          <Setting title="Start the next round by itself" note="When a break ends, the session before it starts again, with no click." more="Off, the bubble asks with “Go again”. On, it still asks if nobody has touched the Mac for two minutes as the break ends. Rounds set as “4x25” go on by themselves the same way, and ask the same way when nobody is there." keywords="auto start next round session after break pomodoro automatic again focus continue">
            <Switch checked={settings.autoNextRound === true} onCheckedChange={(autoNextRound) => set({ autoNextRound })} />
          </Setting>
          <Setting title="When the Mac sleeps" note="What happens to a focus session if the Mac goes to sleep during it." more={`“Finish” counts it up to the moment the Mac slept. “Abandon” keeps it in the log but counts it nowhere. “Do nothing” keeps the timer on real time, so a lid closed overnight counts the night. ${APP_NAME} says which once the Mac wakes.`} keywords="sleep mac lid close suspend wake focus session timer abandon finish end">
            <Chips className="shrink-0" options={[{ id: 'finish', label: 'Finish the session' }, { id: 'abandon', label: 'Abandon the session' }, { id: 'nothing', label: 'Do nothing' }]}
              on={(id) => id === (settings.sessionSleep ?? 'finish')} pick={(sessionSleep) => set({ sessionSleep: sessionSleep as Settings['sessionSleep'] })} />
          </Setting>
        </Group>
        </>}

        <Group section="Writing" title="Talk to type">
          <Setting title={`Talk to type: ${settings.talkTaps ? 'tap' : 'hold'} ${settings.talkKey === 'right-alt' ? 'right ⌥' : '⌥Space'}`} note={`In any field, ${settings.talkTaps ? 'tap the key, talk, then tap it again' : 'hold the key and talk, let go to stop'}; your words appear faint at the caret.`} more="Esc takes them back. Made on this Mac by its own speech recognition, offline; nothing is sent anywhere. Say “full stop”, “comma”, “question mark” or “new line” for the marks. Also “Dictate” in the / menu. Fn can't be used: macOS keeps it for its own dictation and emoji." keywords="talk type dictate dictation speech voice microphone mic speak hold key whisper flow"
            below={<>
              <div className="mt-3 flex flex-wrap gap-2">
                <Chips options={[{ id: 'alt-space', label: '⌥Space' }, { id: 'right-alt', label: 'Right ⌥ alone' }]} on={(id) => id === (settings.talkKey ?? 'alt-space')} pick={(talkKey) => set({ talkKey: talkKey as Settings['talkKey'] })} />
                <Chips options={[{ id: 'hold', label: 'Hold to talk' }, { id: 'tap', label: 'Tap to start and stop' }]} on={(id) => id === (settings.talkTaps ? 'tap' : 'hold')} pick={(how) => set({ talkTaps: how === 'tap' })} />
              </div>
              <TalkSample on={settings.talkToType !== false} keys={settings.talkKey === 'right-alt' ? 'right ⌥' : '⌥Space'} taps={settings.talkTaps === true} />
            </>}>
            <Switch checked={settings.talkToType !== false} onCheckedChange={(talkToType) => set({ talkToType })} />
          </Setting>
        </Group>

        <Group section="Writing" title="Voice notes">
          <Setting title="Transcribe voice notes as you record them" note="A recording's words are written under it as soon as you keep it, as plain paragraphs, a new one at each long pause." more="Made on this Mac by its own speech recognition; nothing is sent anywhere. “Show with times” in the note's menu puts when each paragraph was said beside it. Off, “Transcribe” on a recording (its cc button, its right-click menu, or ⌘K) does it when you ask." keywords="voice note recording audio transcribe transcript words speech dictation dictate speech to text speech recognition captions"
            below={<TranscribeSample on={settings.transcribeAsYouRecord === true} />}>
            <Switch checked={settings.transcribeAsYouRecord === true} onCheckedChange={(transcribeAsYouRecord) => set({ transcribeAsYouRecord })} />
          </Setting>
          <Setting title="Keep the recording with the words" note="When you speak on a Journal day, the sound is kept too, as one quiet line after what you said." more="Off, only your words are kept: what you said is written on the page and the sound is let go. On, “Recording · 2:14” follows the words and plays them back when clicked." keywords="speak journal recording audio keep voice sound dictation spoken entry"
            below={<p data-keep-recording-sample className="mt-2 text-sm text-muted-foreground">{settings.keepSpokenRecording === true ? 'Recording · 2:14' : 'Only the words'}</p>}>
            <Switch data-keep-spoken-recording checked={settings.keepSpokenRecording === true} onCheckedChange={(keepSpokenRecording) => set({ keepSpokenRecording })} />
          </Setting>
        </Group>

        <Group section="Writing" title="With each capture">
          <Setting title="Where your notes come from" note="Counts which app and web page each note saved in quick capture came from." more="Off to start. Each note keeps the app and page on its chip already, and × in quick capture leaves them off that note. A private browser window is never read, so its pages are never kept or counted. Nothing leaves this Mac." keywords="apps links pages websites sites stat statistics source from capture where browser private incognito count"
            below={settings.captureApps === true && <FromStat />}>
            <Switch checked={settings.captureApps === true} onCheckedChange={(captureApps) => set({ captureApps })} />
          </Setting>
          <Setting title="Keep the words you had picked" note="A note saved in quick capture keeps the words you had picked in the app or page you were in, shown in its details." more="Off to start. It needs your Mac's Accessibility permission, asked once as you switch it on. A private browser window is never read, and × in quick capture leaves the app, the page and the words off that note. The page's saved address then opens at those words, lit. For a video (YouTube, Vimeo, Twitch) it also opens at the second you were at, when your browser lets Haligtree ask the player: in Chrome, Arc and Dia turn on “Allow JavaScript from Apple Events” under View, then Developer; in Safari, under Develop. Nothing leaves this Mac." keywords="selection selected picked highlighted words text context capture from app page browser accessibility private incognito video moment time youtube javascript apple events"
            below={settings.captureSelection === true && <PickedAccess />}>
            <Switch checked={settings.captureSelection === true} onCheckedChange={(captureSelection) => {
              set({ captureSelection })
              if (captureSelection) void window.api.haligtree('box:picked-access', 'ask')
            }} />
          </Setting>
        </Group>

        {/* The card is the face of the book, so it leads. The shelf (this book, then the others) sits under it. */}
        <Group section="Your book" title="Your card" bare>
          <Setting title="Reader card" note="Your book on a card: a title drawn for you, the day it began, and a stamp for each milestone." more="“Randomize” draws another title, colours and shape; the card is kept until you do. Stamps come at 100 and 1,000 notes, a first link, a first gem reviewed, 30 days of Journal and a year in." keywords="reader card member profile name title stamps milestones share picture image randomize arc shape coolshapes"
            below={<StampLedger />}
            beside={<ReaderCard seed={settings.readerSeed} point={asked === 'reader-card' ? nonce : undefined} />} />
        </Group>
        <Group section="Your book" title="Books" bare>
          <BookRows asked={asked} nonce={nonce} />
        </Group>
        {/* The part named, the row saying what it does, the button its one word: "Start fresh" was all three. */}
        <Group section="Your book" title="A clean slate">
          <StartFresh point={asked === 'start-fresh' ? nonce : undefined} />
        </Group>
        <Group section="Help" title="Getting started">
          <WelcomeRow />
          <Setting title="Tour" note="The places to know, each lit up in turn." more="The Inbox, Review, quick capture, search and Getting started." keywords="tour coach marks show me around where things are">
            <Button variant="outline" size="sm" onClick={() => window.dispatchEvent(new CustomEvent('haligtree:tour-stops'))}>Show me around</Button>
          </Setting>
          <Setting title="Sandbox" note={SANDBOX ? "You're in it now: a peek into someone else's book." : "A peek into someone else's book, to try anything on."} more="Their reading, films, questions and goals. Your own notes stay exactly as they are." keywords="sandbox practice examples demo try sample playground peek someone">
            {SANDBOX ? (<>
              <Button variant="outline" size="sm" onClick={() => void leaveSandbox()}>Back to my notes</Button>
              <HoldButton hint="Every example back to how it began" done="Resetting…" onHold={() => void startSandboxOver()}>Hold to reset</HoldButton>
            </>) : (
              <Button variant="outline" size="sm" onClick={() => void enterSandbox()}>Open the sandbox</Button>
            )}
          </Setting>
          <OnboardingRows />
          <Setting title="Shortcut sheet" note="Every shortcut over the window you are in, whenever you are not typing.">
            <Kbd>{keyFor('?') || 'None'}</Kbd>
          </Setting>
        </Group>

        <PermissionsGroup />

        <Group section="Import and backups" title="Import and export">
          <Setting title="Import" note="Notes from Apple Notes, Obsidian or Notion, highlights and cards." more="Apple Notes and an Obsidian vault folder by folder, into Writing, to sort. An unzipped Notion export, Readwise or Kindle highlights, Markdown files, bookmarks or Anki cards." keywords="import apple notes obsidian vault notion export readwise kindle markdown bookmarks anki flashcard flashcards apkg bring move">
            <ImportButton what="apple-notes">Apple Notes…</ImportButton>
            <ImportButton what="vault">Obsidian or Notion…</ImportButton>
            <ImportButton what="files">Files…</ImportButton>
            {!SANDBOX && <Button variant="outline" size="sm" onClick={() => askBook('import')}>Into another book…</Button>}
          </Setting>
          <MarkdownDefault />
          <BookFolder on={settings.bookFolder === true} turn={(bookFolder) => set({ bookFolder })} />
          <Setting title="Export everything" note="A look at the copy first, then a folder of Markdown: your folders, gems, decks and highlights, and a readme." more="Yours to read without this app. The JSON beside it is the whole book.">
            <ExportButton />
          </Setting>
          <Setting title="Other apps" note="Off until you turn it on. An app on this Mac can then read this book. Private notes are never read." more={settings.mcp ? 'Listening on this Mac at 127.0.0.1:47321.' : 'Nothing is listening.'} keywords="mcp server apps connected read only private">
            <Switch aria-label="Let other apps read this book" checked={!!settings.mcp} onCheckedChange={(mcp) => set({ mcp })} />
          </Setting>
          {settings.mcp && <McpReads />}
          <SavedPagePictures />
          <SmallerPictures />
          <Setting title="Unused pictures and files" note="Pictures and files no note points at any more and not added to Files, to move to the Bin." more="Nor any old version or page. You see them first and keep any you like; the rest go to the Bin, never deleted outright." keywords="clear clean space disk images attachments trash bin">
            <Button variant="outline" size="sm" onClick={() => window.dispatchEvent(new CustomEvent('haligtree:unused'))}>Find them</Button>
          </Setting>
        </Group>
        <Group section="Import and backups" title="Backups">
          {/* Always on: there is no switch, so the row says so and where the copies go. */}
          <Setting title="Daily backup" note="Every day, a full copy of everything goes to the folder below." more="Always on, private notes, pictures and files included; the last 5 daily copies are kept, and pictures and files are never removed." below={<BackupPlace />} keywords="backup backups icloud copy daily database safe" />
          {!SANDBOX && <Setting title="Restore from a backup" note={`Go back to one of those daily copies. What you have now is saved first, **then ${APP_NAME} starts again** on the copy you chose.`} more="So a restore can be undone the same way. Also in ⌘K." keywords="restore backup undo go back copy recover">
            <Button variant="outline" size="sm" onClick={() => void window.api.restoreBackup()}>Restore…</Button>
          </Setting>}
          <Setting title="Markdown copies" note="Each capture is also kept there as a plain Markdown file, **removed within the hour if you turn this off**." more="Never a private one or one in the Bin; the daily backup goes on either way." keywords="backup markdown copies plain text files icloud">
            <Switch checked={settings.markdownCopies !== false} onCheckedChange={(markdownCopies) => set({ markdownCopies })} />
          </Setting>
        </Group>

        <Group section="Keys" title="Every key">
          <ShortcutRows />
        </Group>
      </div>
      </DarkFrame.Provider></Shown.Provider>
      </Query.Provider>
      </div>
      <MoreBelow target={scroller} />
      <BackToTop target={scroller} />
      </div>
    </section>
  )
}

/** The ask from a book's own menu already answered here: Settings left and come back to (Back, another section) does not start its name again. */
let bookAsked = 0

/**
 * The goals chosen for Home, in their order: each moved a place or taken off, and one more added (three at most, as
 * the strip is a glance). The same choice as “Show on Home” on a goal anywhere; kept in Settings (goalsChosen).
 */
function HomeGoalRows({ settings }: { settings: Settings }): React.JSX.Element {
  const all = useLive(() => haligtree.items('goal'), [] as Item[], [], ['item'])
  const home = useHomeGoals(settings)
  const open = openOnes(all)
  const shown = goalsForHome(open, home)
  const rest = open.filter((one) => !shown.includes(one))
  // A private goal is not named here in plain words: Settings is often on a shared screen.
  const nameOf = (goal: Item): string => (goal.private ? 'A private goal' : goal.title)
  const full = shown.length >= HOME_GOALS
  return (
    <>
      {shown.map((goal, at) => (
        <Setting key={goal.id} under title={nameOf(goal)} note={`${at === 0 ? 'First' : at === 1 ? 'Second' : 'Third'} on Home.`} keywords="goals home chosen order move up down take off">
          {/* Always there, greyed at the ends: the buttons never shift as a goal moves. */}
          <Button variant="ghost" size="sm" data-home-goal-up={goal.id} disabled={at === 0} onClick={() => moveOnHome(goal, -1)}>Up</Button>
          <Button variant="ghost" size="sm" data-home-goal-down={goal.id} disabled={at === shown.length - 1} onClick={() => moveOnHome(goal, 1)}>Down</Button>
          <Button variant="ghost" size="sm" data-home-goal-off={goal.id} onClick={() => setOnHome(goal, false)}>Take off</Button>
        </Setting>
      ))}
      <Setting under title={shown.length ? 'Another goal' : 'No goal chosen yet'} keywords="goals home chosen add pick"
        note={full ? `Home shows ${HOME_GOALS} at most: take one off to add another.` : rest.length ? 'Pick one here, or right-click a goal anywhere and choose “Show on Home”.' : open.length ? 'Every open goal with a day is on Home already.' : 'You have no open goal with a day yet.'}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" data-home-goal-add disabled={full || !rest.length}>Add a goal…</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-72 w-72 overflow-y-auto">
            {rest.map((goal) => (
              <DropdownMenuItem key={goal.id} data-home-goal-pick={goal.id} onSelect={() => setOnHome(goal, true)}>
                <span className="min-w-0 flex-1 truncate">{nameOf(goal)}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </Setting>
    </>
  )
}

/** A book's row, as System Settings lists users: its mark, its name over one quiet fact, and at the right only “Open” and its “…”. */
const BOOK_ROW = 'flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 py-1.5 pr-3 pl-4'
const BOOK_KEYS = 'book books rename delete open switch colour color accent tint hue space arc vault workspace'

/**
 * Your books, under “Your book”: one list, as System Settings lists users and Finder its sidebar, in main's order (the
 * open one first, then the one you were in last). Each a compact row: its mark in its colour, its name, one quiet fact
 * (“Open now”, “Kept since 4 May 2026”: the line its reader card ends with, from its oldest note), and at the right “Open” (not on the open one) and a “…” holding
 * Colour, Rename and Delete, the same menu as its right-click and the sidebar's (a row of it under 56px tall, so it fills, never rings, while open) (books.tsx bookMenu). Delete asks in the book's own row,
 * held, its warning said there and nowhere else. “New book” once, at the list's foot, named in place as Finder names
 * a folder. (The user, 20 Nov, of the old rows, each with nine swatches, a paragraph and three buttons: "something
 * feels busy about this and un-Apple/Dia like".)
 */
function BookRows({ asked, nonce = 0 }: { /** 'book:<id>', 'book-rename:<id>' or 'book-delete:<id>', from a book's own menu. */ asked?: string; nonce?: number }): React.JSX.Element | null {
  const shelf = useShelf()
  const { query, all } = useContext(Query)
  const shown = all ? '' : query
  // A book named where it is listed, as Finder names a folder: a new one on its own row at the foot, or one renamed in its row.
  const [naming, setNaming] = useState<string | null>(null)
  // The book whose deleting is being asked about, in its own row.
  const [asking, setAsking] = useState<string | null>(null)
  const loaded = !!shelf
  // Each book's "Kept since", the same words its reader card ends with: the open one's as its card reads it, every
  // other's from its own file (main/books.ts cardOf), as the shelf reads them.
  const facts = useLive(() => call<Facts>('reader:card'), null as Facts | null, [], undefined, 'reader:card')
  const [, cardsCame] = useState(0)
  const otherIds = shelf?.books.filter((book) => !book.current).map((book) => book.id).join('\n') ?? ''
  useEffect(() => {
    if (!otherIds) return undefined
    const ids = otherIds.split('\n')
    askCards(ids)
    let live = true
    void Promise.all(ids.map(bookCardOf)).then(() => live && cardsCame((count) => count + 1))
    return () => void (live = false)
  }, [otherIds])
  useEffect(() => {
    const [, what, id] = /^(book|book-rename|book-delete):(.+)$/.exec(asked ?? '') ?? []
    if (!what || !loaded || nonce === bookAsked) return
    bookAsked = nonce
    if (what === 'book-rename' && !SANDBOX) setNaming(id)
    // Delete… from the book's menu in the sidebar: asked here, in its own row, as its own "…" asks.
    if (what === 'book-delete' && !SANDBOX) (chime('open'), setAsking(id))
    document.querySelector(`[data-setting-anchor="book:${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [asked, nonce, loaded])
  if (!shelf) return null
  // In a span that takes the keys: a rename chosen in the book's menu keeps them here as the menu shuts (row-menu.tsx).
  const nameField = (book: { id: string; name: string } | null): React.JSX.Element => (
    <span data-takes-keys className="block">
      <NameInPlace initial={book?.name ?? ''} placeholder="Name the book" label="Book name"
        className="w-full max-w-72 rounded-[4px] bg-transparent px-1 -mx-1 text-body font-medium text-foreground outline-none ring-1 ring-ring/45 placeholder:font-normal placeholder:text-muted-foreground"
        onDone={(words) => {
          setNaming(null)
          if (!words || words === book?.name) return
          if (!book) return void newBook(words)
          void renameBook(book.id, words).then((ok) => ok && (chime('settled'), toast(`Now called ${words}`)))
        }} />
    </span>
  )
  const remove = async (id: string, name: string): Promise<void> => {
    setAsking(null)
    const kept = await deleteBook(id).catch(() => null)
    // The open one: another book opens now, and its run deletes this one and says so.
    if (kept === 'leaving') return
    // Nothing goes until its whole copy is safe with the backups: that is the one way it fails.
    if (!kept) return refuse(`${name} wasn't deleted: its copy couldn't be made with your backups, so it was left as it was. Check the backup folder under “Import and backups”, then try again`, 'error')
    chime('away')
    const folder = kept.split(/[/\\]/).pop() ?? ''
    toast(`${name} is deleted. A whole copy of it is kept with your backups, under deleted books`, () => void haligtree.bringDeleted(folder), 'info')
  }
  // Until its card has come, a space holds the line, so the row never grows under the pointer.
  const factOf = (book: Book): string => {
    const card = book.current ? facts && { facts } : bookCardNow(book.id)
    // What waits to come in, said beside it: copied in, it is not in the book until the book opens (main/books.ts arrivingIn).
    const coming = card && 'arriving' in card.facts ? card.facts.arriving ?? 0 : 0
    const waiting = coming ? `${num(coming)} waiting to come in as it opens` : ''
    return [book.current && 'Open now', card !== undefined && (card?.facts.since || !waiting) && sinceSaid(card?.facts.since), waiting].filter(Boolean).join(' · ') || '\u00a0'
  }
  const fact = 'block truncate text-meta text-(--mf-muted-strong)'
  const books = shelf.books.filter((book) => matches(query, book.name, factOf(book), BOOK_KEYS))
  // The open book stands above the list, out of its panel, as the 3D book Settings shows (the lead, 22 Nov); the panel
  // lists only the others, each with its “Open”.
  const open = SANDBOX ? undefined : books.find((book) => book.current)
  const others = books.filter((book) => !book.current)
  const more = (book: Book): React.JSX.Element => (
    <Tip label="More">
      <button type="button" data-book-more={book.id} aria-label={`${book.name} menu`} onClick={openFromGrip}
        className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
        <AliveIcon icon={DotsHorizontalIcon} size={16} />
      </button>
    </Tip>
  )
  const ask = (book: Book): React.JSX.Element => (
    <span data-book-ask data-takes-keys className="flex basis-full flex-wrap items-center gap-2 rounded-[6px] bg-destructive/10 px-3 py-2"
      onKeyDown={(event) => event.key === 'Escape' && (event.stopPropagation(), chime('off'), setAsking(null))}>
      <span className="mr-auto min-w-0 text-control font-medium text-foreground">
        Delete {quoted(book.name, 60)} and everything in it? A whole copy is kept with your backups first.
        {book.current && <> You are in it now, so {quoted(others[0]?.name ?? 'another book', 60)} opens first.</>}
      </span>
      <HoldButton variant="destructive" hint={`${book.name} and everything in it`} done="Deleting…" onHold={() => void remove(book.id, book.name)}>Hold to delete</HoldButton>
      <Button size="sm" variant="ghost" onClick={() => (chime('off'), setAsking(null))}>Keep it</Button>
    </span>
  )
  const sandboxShown = SANDBOX && matches(query, 'Sandbox', 'open now', BOOK_KEYS)
  const footShown = !SANDBOX && matches(query, 'New book', 'books book new another vault workspace')
  return (
    <>
      {open && (
        <RowMenu items={bookMenu(open, { rename: () => (setAsking(null), setNaming(open.id)), remove: () => (chime('open'), setAsking(open.id)), only: shelf.books.length < 2 })}>
          <div data-setting data-setting-title={open.name} data-setting-anchor={`book:${open.id}`} data-book-row={open.id} data-book-lead aria-current="true"
            className="mb-3 flex min-h-16 items-center gap-3 px-1">
            {/* A small cover drawn as a cover, not the card shrunk: the card's words at 44px were a blur nobody could read (the
                owner, 16 Dec: "either remove or improve the look of this"). Its cloth in the book's colour, a darker spine
                down the left, and its mark, the one every other book's row wears. "Your card" above stands it in 3D. */}
            <span aria-hidden data-book-thumb className="relative flex h-11 w-8 shrink-0 items-center justify-center overflow-hidden rounded-r-[4px] rounded-l-[2px] shadow-[0_0_0_0.5px_rgb(0_0_0/0.28),0_1px_3px_rgb(0_0_0/0.22)]"
              style={{ background: `color-mix(in oklab, ${markInk(open.color)} 22%, var(--background))` }}>
              <span className="absolute inset-y-0 left-0 w-[5px]" style={{ background: `color-mix(in oklab, ${markInk(open.color)} 55%, var(--background))` }} />
              <BookMark hue={open.color} className="ml-[5px] size-4" />
            </span>
            <span className="min-w-0 flex-1">
              {naming === open.id ? nameField(open) : <span title={open.name} className="block text-title font-semibold text-foreground"><Marked text={open.name} query={shown} /></span>}
              <span data-book-fact className={fact}>{factOf(open)}</span>
            </span>
            {more(open)}
          </div>
        </RowMenu>
      )}
      {open && asking === open.id && <div className="mb-3">{ask(open)}</div>}
      <div className="mf-island divide-y divide-border/60 overflow-hidden rounded-xl border bg-accent/25">
      {sandboxShown && (
        // The sandbox: someone else's book, open now, with no name or colour of yours to change.
        <div data-setting data-setting-title="Sandbox" data-setting-anchor="book:sandbox" aria-current="true" className={BOOK_ROW}>
          <FlaskConical aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body font-medium text-foreground"><Marked text="Sandbox" query={shown} /></span>
            <span data-book-fact className={fact}>Open now: someone else’s book, so it has no name or colour of yours to change</span>
          </span>
        </div>
      )}
      {/* Carried into an order of your own, the shelf's order: one order for your books wherever they are listed. Not
          while the list is narrowed by a search, where a book's neighbours are not its neighbours on the shelf. */}
      <SortableList items={others} keyOf={(book) => book.id} onMove={SANDBOX || shown ? undefined : (id, target) => moveBook(shelf.books.map((one) => one.id), id, target)}>
      {(order) => order.map((book) => (
        <SortableRow key={book.id} id={book.id}>
        <RowMenu items={bookMenu(book, { rename: () => (setAsking(null), setNaming(book.id)), remove: () => (chime('open'), setAsking(book.id)), only: shelf.books.length < 2 })}>
          <div data-setting data-setting-title={book.name} data-setting-anchor={`book:${book.id}`} data-book-row={book.id} aria-current={book.current || undefined} className={BOOK_ROW}>
            <BookMark hue={book.color} className="size-4" />
            <span className="min-w-0 flex-1">
              {naming === book.id ? nameField(book) : <span title={book.name} className="block truncate text-body font-medium text-foreground"><Marked text={book.name} query={shown} /></span>}
              <span data-book-fact className={fact}>{factOf(book)}</span>
            </span>
            {asking !== book.id && (
              <span className="flex shrink-0 items-center gap-1">
                {/* No "Show in Finder": a book is the app's own files deep in the system's folders, nothing to open by hand. */}
                {!book.current && <Button variant="ghost" size="sm" data-book-open={book.id} onClick={() => void switchBook(book.id)}>Open</Button>}
                {!SANDBOX && more(book)}
              </span>
            )}
            {/* Deleting asked in the book's own row, as the Bin asks (bin-view.tsx): what goes and what is kept, said once, here. */}
            {asking === book.id && ask(book)}
          </div>
        </RowMenu>
        </SortableRow>
      ))}
      </SortableList>
      {naming === 'new' && (
        <div data-setting data-setting-title="New book" data-book-row="new" className={BOOK_ROW}>
          <BookMark hue={null} className="size-4" />
          <span className="min-w-0 flex-1">
            {nameField(null)}
            <span data-book-fact className={fact}>An empty book of its own. It opens once it has a name</span>
          </span>
        </div>
      )}
      {footShown && naming !== 'new' && (
        <div data-setting data-setting-title="New book" className={BOOK_ROW}>
          <span className="min-w-0 flex-1 text-control text-(--mf-muted-strong)">Each book keeps its own notes and settings. Your look comes along.</span>
          <Button variant="outline" size="sm" data-book-new onClick={() => (chime('open'), setNaming('new'))}><Plus className="size-3.5" /> New book</Button>
        </div>
      )}
      </div>
    </>
  )
}

/**
 * The welcome's theme dial, here too: drag it round, or ← and
 * → once it is picked; each theme is worn as it comes to the top, with a tick
 * per detent, and kept once the dial rests for half a second.
 */
/**
 * “Accent”, right under the theme (item 264): the theme's own first, then the hues a book can wear. Pointed at, a hue
 * is tried on the theme tiles' accent and the dial's (main.css, data-accent-try), so it is seen before it is chosen;
 * picked, it is the open book's colour, the one setting Your book's “…” colour also sets, so the two never fight.
 */
function AccentRow(): React.JSX.Element | null {
  const shelf = useShelf()
  const book = shelf?.books.find((one) => one.current)
  if (SANDBOX || !book) return null
  return (
    <Setting title="Accent" note="The colour of links, ticks, the caret and what is chosen. This book wears it; each book can have its own."
      keywords={`accent colour color hue tint book ${HUES.join(' ')}`}
      below={<AccentSwatches book={book} className="mt-3" />} />
  )
}

function ThemeDialRow(): React.JSX.Element {
  const keep = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(keep.current), [])
  return (
    <div data-theme-dial className="mt-2 flex justify-center py-3">
      <ThemeDial calm size={168} onPick={(theme) => {
        clearTimeout(keep.current)
        keep.current = setTimeout(() => {
          applyTheme(theme)
          // The picker beside it, and the other windows, follow.
          window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }))
        }, 500)
      }} />
    </div>
  )
}

/**
 * Where the backups go (iCloud Drive when there is one, otherwise beside the
 * app's data, or a folder you chose), when the last one was made, and, when
 * they are failing, why, on a line of its own you cannot miss.
 */
type CopyDay = { day: string; notes: number; pages: number; said: string }
type CopyRow = { id: string; table: 'captures' | 'nuggets'; title: string }
type RemovedBook = { name: string; day: string | null; bytes: number; folder: string }

/** Daily copies you can open and restore, and books already deleted, with a way back. */
function DailyCopies(): React.JSX.Element {
  const [copies, setCopies] = useState<CopyDay[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [rows, setRows] = useState<CopyRow[]>([])
  const [reading, setReading] = useState<{ title: string; text: string } | null>(null)
  const [removed, setRemoved] = useState<RemovedBook[]>([])
  const load = (): void => {
    void haligtree.snapshots().then(setCopies)
    void haligtree.deletedBooks().then(setRemoved)
  }
  useEffect(() => { load() }, [])
  const look = (day: string): void => {
    setOpen(day)
    setReading(null)
    void haligtree.snapshotRows(day).then(setRows)
  }
  const bring = (row: CopyRow): void => {
    if (!open) return
    void haligtree.snapshotBring(open, row.table, row.id).then((made) => {
      if (!made) return refuse('That note could not be brought back')
      chime('done')
      toast('Brought back into this book', () => void haligtree.snapshotUnbring(row.table, made.id))
    })
  }
  return (
    <div className="space-y-2 pt-1" data-snapshots>
      {copies.length > 0 && (
        <div className="space-y-1">
          {copies.map((copy) => (
            <div key={copy.day} className="flex flex-wrap items-center gap-1.5" data-snapshot={copy.day}>
              <span className="min-w-0 flex-1 text-sm text-foreground">{copy.said}</span>
              <Button variant="ghost" size="sm" data-snapshot-open={copy.day} onClick={() => look(copy.day)}>Open</Button>
              <Button variant="outline" size="sm" data-snapshot-restore={copy.day} onClick={() => void haligtree.snapshotRestore(copy.day).then((got) => typeof got === 'string' ? (chime('done'), toast('Restored as a new book beside this one')) : got ? refuse(`That copy wasn't restored: ${got.failed}`, 'error') : refuse('That copy stays a copy. It is not written over this book.'))}>Restore as a new book</Button>
            </div>
          ))}
        </div>
      )}
      {open && (
        <div className="rounded-lg border border-border p-2" data-snapshot-look={open}>
          <p className="text-xs text-muted-foreground">Looking at {open}. Nothing here is written until you bring one note back.</p>
          <div className="mt-1 max-h-40 space-y-0.5 overflow-auto">
            {rows.map((row) => (
              <button key={row.id} type="button" className="flex w-full cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-left text-sm hover:bg-accent" data-snapshot-row={row.id} onClick={() => void haligtree.snapshotRead(open, row.table, row.id).then(setReading)}>
                <span className="min-w-0 flex-1 truncate">{row.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground" onClick={(event) => { event.stopPropagation(); bring(row) }}>Bring back</span>
              </button>
            ))}
          </div>
          {reading && (
            <div className="mt-2 text-sm" data-snapshot-reading>
              <p className="font-semibold">{reading.title}</p>
              <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{reading.text || 'No words in this one.'}</p>
            </div>
          )}
        </div>
      )}
      {removed.length > 0 && (
        <div className="space-y-1 pt-1" data-deleted-books>
          <p className="text-xs font-semibold text-muted-foreground">Deleted books</p>
          {removed.map((book) => (
            <div key={book.folder} className="flex flex-wrap items-center gap-1.5" data-deleted-book={book.folder}>
              <span className="min-w-0 flex-1 text-sm">{book.name} · {saidBytes(book.bytes)}</span>
              <Button variant="ghost" size="sm" data-deleted-bring={book.folder} onClick={() => void haligtree.bringDeleted(book.folder).then((got) => typeof got === 'string' ? (chime('done'), toast(`${book.name} is back on the shelf`)) : got ? refuse(`${book.name} wasn't brought back: ${got.failed}`, 'error') : refuse('That book stays in Deleted books. It is not written over this one.'))}>Bring back</Button>
              <HoldAway label="Hold to delete" onDone={() => void haligtree.dropDeleted(book.folder).then((ok) => ok && (load(), toast(`${book.name} is gone for good`)))} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function saidBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** A control that acts only after it is held, so a tap cannot throw a book away. */
function HoldAway({ label, onDone }: { label: string; onDone: () => void }): React.JSX.Element {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [held, setHeld] = useState(false)
  const stop = (): void => {
    setHeld(false)
    if (timer.current) clearTimeout(timer.current)
  }
  return (
    <button
      type="button"
      data-hold-delete
      className="cursor-pointer rounded px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
      onPointerDown={() => {
        setHeld(true)
        timer.current = setTimeout(() => { setHeld(false); onDone() }, 700)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
    >{held ? 'Keep holding…' : label}</button>
  )
}

/** What a checked copy held: "137 notes, 20 pages, 12 gems, 40 cards". */
const heldIn = (held: NonNullable<BackupStatus['checked']>): string =>
  ([[held.notes, 'note'], [held.pages, 'page'], [held.gems, 'gem'], [held.cards, 'card']] as const).map(([n, word]) => plural(n, word)).join(', ').replace(/^./, (first) => first.toUpperCase())

function BackupPlace(): React.JSX.Element {
  const [where, setWhere] = useState('')
  const [status, setStatus] = useState<BackupStatus | null>(null)
  const moveState = useLive(folders.moveState, null as 'moved' | 'undone' | null, [], undefined, 'folders:move-state')
  // Read again when a backup is chosen elsewhere or main says how they are going, and each minute for the "ago".
  useMinute()
  useEffect(() => {
    const read = (): void => {
      void haligtree.backupsWhere().then(setWhere)
      void haligtree.backupStatus().then(setStatus)
    }
    read()
    window.addEventListener('haligtree:backups', read)
    return () => window.removeEventListener('haligtree:backups', read)
  }, [])
  const choose = async (usual = false): Promise<void> => {
    const next = await chooseBackupFolder(usual)
    if (next) setStatus(next)
  }
  return (
    <div className="mt-1.5 space-y-1.5" data-backup-status={status?.failing ? 'failing' : status?.at ? 'ok' : 'none'}>
      {status?.failing && (
        <p className="flex items-start gap-1.5 text-sm font-medium text-[var(--tt-color-text-red)]">
          <AliveIcon play icon={InfoCircleIcon} size={16} className="mt-px shrink-0" />
          <span><b className="font-semibold">Backups have stopped:</b> {status.failing}.{status.at ? ` The last good one was ${backedUpAgo(status.at)}.` : ''}</span>
        </p>
      )}
      {!status?.failing && (
        <p className="text-sm text-foreground">{status?.at ? <><b className="font-semibold">Last backup {backedUpAgo(status.at)}.</b> </> : status ? <b className="font-semibold">No backup yet. The first one is on its way. </b> : null}</p>
      )}
      {/* Only what was proven: the newest copy read back and counted when it was made (main/copy-worker.ts). */}
      {status?.at && (
        <p className="text-sm text-foreground" data-backup-checked={status.checked ? (status.checked.matched ? 'matched' : 'whole') : 'no'}>
          {status.checked
            ? `Checked ${backedUpAgo(status.checked.at)}: it opens, and ${status.checked.matched ? 'holds every row the book had' : 'is whole (the book was being written to, so it was not counted row for row)'}. ${heldIn(status.checked)}.`
            : 'Not checked: this copy was made before copies were read back. The next backup makes one and checks it.'}
        </p>
      )}
      <p className="text-xs text-muted-foreground">Backups go to <span className="font-mono break-all text-(--mf-muted-strong)">{where.includes('CloudDocs') ? 'iCloud Drive › haligtree' : where || '…'}</span></p>
      {!SANDBOX && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          <Button variant="outline" size="sm" data-backup-now onClick={() => void working(haligtree.backupNow()).then((next) => { setStatus(next); if (next.failing) refuse(`That backup did not work: ${next.failing}`); else chime('done') })}>Back up now</Button>
          <Button variant="outline" size="sm" onClick={() => void choose()}>Choose another folder…</Button>
          {status?.chosen && <Button variant="ghost" size="sm" onClick={() => void choose(true)}>Use the usual place</Button>}
        </div>
      )}
      <DailyCopies />
      {/* The one-time move of Writing's and Gems' folders into Folders (folders.ts), undone or made again from here. */}
      {moveState && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1" data-folder-move-state={moveState}>
          <Button variant="outline" size="sm" data-folders-put-back="" onClick={() => void (moveState === 'moved' ? putFoldersBack() : moveFoldersAgain())}>
            {moveState === 'moved' ? 'Put the old folders back' : 'Move the old folders into Writing'}
          </Button>
          {/* What the button does, at the row's own size (never small grey): it is the one thing this line is for. */}
          <span className="text-sm text-foreground">{moveState === 'moved' ? 'Writing’s and Gems’ folders, as they were before.' : 'They are Writing’s and Gems’ groups, as before.'}</span>
        </div>
      )}
    </div>
  )
}

/** The keys, as an island, each changeable: those matching the search, or all of them with their own filter. */
function ShortcutRows(): React.JSX.Element | null {
  const { query, all } = useContext(Query)
  return <KeysEditor search={all ? '' : query} />
}

/**
 * Themes from a file: JSON of the colours (bg, ink, accent and the nine hues,
 * or CSS variables by name) or a CSS file of variables. Each joins the theme
 * list, and can be taken out again here.
 */
/** A theme file picked in the Mac's sheet, joined to the themes and switched to. */
async function loadThemeFile(refresh: () => void): Promise<void> {
  const [picked] = await pickFiles({ title: 'Load a theme file', accept: '.json,.css,application/json,text/css' })
  if (!picked) return
  const made = importTheme(picked.name, await picked.text())
  if (typeof made === 'string') return refuse(made, 'error')
  // Worn before the tiles are told: told first, they read the old theme as yours, so its tile stayed lit and leaving
  // the tiles with "Preview on hover" put the old one back over the new.
  applyTheme(made.id)
  refresh()
  chime('settled')
  toast(`Imported ${made.name} and switched to it`, () => (made.undo(), refresh()))
}

function ImportedThemes(): React.JSX.Element {
  const [themes, setThemes] = useState(customThemes)
  // The theme tiles above read the list again too.
  const refresh = (): void => {
    setThemes(customThemes())
    window.dispatchEvent(new StorageEvent('storage', { key: 'custom-themes' }))
  }
  return (
    <Setting
      title="Colours from a file"
      keywords="imported themes json css bg ink accent"
      note="Make your own theme in a small JSON or CSS file and load it here." more="It joins the themes above."
      below={<>
        <ThemeFileGuide />
        {themes.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {themes.map((one) => (
            <span key={one.id} className="flex items-center gap-1.5 rounded-full border py-0.5 pr-1 pl-2 text-control">
              <Swatch theme={one.id} />
              {themeName(one.id)}
              <button type="button" aria-label={`Remove ${one.name}`} className="relative rounded-full p-0.5 text-muted-foreground after:absolute after:-inset-1 hover:bg-accent hover:text-foreground" onClick={() => {
                const gone = removeTheme(one.id)
                refresh()
                chime('away')
                if (gone) toast(`Removed ${gone.name}`, () => (restoreTheme(gone), refresh()))
              }}>
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
        )}
      </>}
    >
      <Button variant="ghost" size="sm" onClick={saveStarterTheme}>Get a starter file…</Button>
      <Button variant="outline" size="sm" onClick={() => void loadThemeFile(refresh)}>Load a theme file…</Button>
    </Setting>
  )
}

/**
 * A heading over a line of text, set the way a note sets them, under the font
 * settings (the line alone under the size): they mostly change notes, so
 * without it a pick would show little here.
 */
function Sample({ text = false }: { text?: boolean }): React.JSX.Element {
  return (
    // A small page of its own, set apart from the words about it: the sample
    // reads as a sample, not as more of the setting's description.
    <div className="mt-3 mb-1 rounded-lg border border-border/60 bg-background/60 px-4 py-3 text-foreground" style={{ fontSize: 'calc(1rem * var(--mf-text-scale, 1))' }}>
      {!text && <p className="truncate text-[1.4375em] leading-tight font-semibold tracking-[-0.018em] [font-variation-settings:'SOFT'_50,'WONK'_1]" style={{ fontFamily: 'var(--mf-heading-font, var(--mf-font))' }}>How the system holds up</p>}
      <p className={`truncate ${text ? '' : 'mt-1.5'}`} style={{ fontFamily: 'var(--mf-font, "Fraunces Variable", Georgia, serif)' }}>The quick brown fox jumps over the lazy dog.</p>
    </div>
  )
}

/** Said out loud when the app has lowered the new-item cap itself, and why. */
function CapTuning(): React.JSX.Element | null {
  const tuning = useLive(haligtree.reviewTuning, null as Awaited<ReturnType<typeof haligtree.reviewTuning>> | null)
  if (!tuning?.tuned) return null
  return (
    <p className="px-4 py-3 text-meta leading-relaxed text-[var(--tt-color-text-orange)]">
      {tuning.behind} reviews are more than a day overdue, so new cards are halved to {tuning.cap} a day. It goes back up once the queue is being finished.
    </p>
  )
}

/** The two ways to answer a card, each shown as its buttons. */
/** Where a card made while reading shows, drawn as the places it goes: Review alone, or Gems, the Feed and Home too. */
const readCardChoices = ([['study', 'Study only', ['Review']], ['gem', 'Also keep as gems', ['Review', 'Gems', 'Feed', 'Home']]] as const).map(([id, label, places]) => ({
  id, label, show: (
    <span className="flex h-full w-full flex-wrap content-center items-center justify-center gap-1 px-2">
      {places.map((place) => <span key={place} className="flex h-6 items-center rounded border px-1.5 text-[0.6rem] font-semibold text-muted-foreground">{place}</span>)}
    </span>
  )
}))

const gradeChoices = ([['2', 'Two', [['Forgot', 'var(--tt-color-text-red)'], ['Got it', 'var(--tt-color-text-green)']]], ['4', 'Four', [['Again', 'var(--tt-color-text-red)'], ['Hard', 'var(--tt-color-text-orange)'], ['Good', 'var(--tt-color-text-green)'], ['Easy', 'var(--tt-color-text-blue)']]]] as const).map(([id, label, buttons]) => ({
  id, label, show: (
    <span className="flex h-full w-full items-center gap-1 px-2">
      {buttons.map(([word, tone]) => <span key={word} className="flex h-9 min-w-0 flex-1 items-center justify-center truncate rounded border px-1 text-center text-[0.6rem] font-semibold" style={{ color: tone }}>{word}</span>)}
    </span>
  )
}))

/** Said out loud when the app has turned the hints down itself, and why. */
/** Each kind's row in "What comes back": what it is, in a line. */
const BACK_ROWS: Record<BackKind, { title: string; note: string; keywords: string }> = {
  gems: { title: 'Gems', note: 'Ideas you kept in your own words, back in the Feed.', keywords: 'gems ideas feed resurface' },
  notes: { title: 'Notes', note: 'Notes from your Inbox and old Journal days, back in the Feed.', keywords: 'notes captures journal days feed resurface' },
  quotes: { title: 'Quotes', note: 'Lines you kept from someone else, back in the Feed.', keywords: 'quotes quotations feed resurface' },
  highlights: { title: 'Highlights', note: 'Lines you highlighted in a PDF or a web page, back in the Feed.', keywords: 'highlights pdf web reader feed resurface' },
  pages: { title: 'Pages', note: 'Your longer pieces from Writing, back in the Feed. Reading has them either way.', keywords: 'pages writing articles feed include' },
  questions: { title: 'Questions', note: 'Questions you hold, back in the Feed and now and then as a hint.', keywords: 'questions open hints feed come back clue' },
  captures: { title: 'Old captures', note: 'Captures you never dealt with, offered to tidy at the top of the Inbox.', keywords: 'old captures that come back rot cards inbox tidy' },
  goals: { title: 'Someday goals', note: 'A goal with no day to it asks “Still want this?” in the Feed.', keywords: 'someday goals life list still want this keep real goal' }
}
const LEVELS: { id: BackLevel; label: string }[] = [{ id: 'rarely', label: 'Rarely' }, { id: 'sometimes', label: 'Sometimes' }, { id: 'often', label: 'Often' }]

/**
 * "What comes back": a row for each kind of thing the app brings back, each a switch and a three-step dial (Rarely,
 * Sometimes, Often), with about how many a week beside it, worked out from the book's own counts (come-back.ts).
 * Cards due in Review are not on it (their spacing is the memory), nor the Feed's likes (they still pick which).
 */
function ComeBackRows({ settings }: { settings: Settings }): React.JSX.Element {
  const counts = useLive(() => call<Record<BackKind, number>>('feed:kinds'), null as Record<BackKind, number> | null, [], ['capture', 'item'], 'come-back-counts')
  const dials = backAll(settings.comeBack)
  const week = counts && backPerWeek(dials, counts)
  return (
    <>
      {BACK_KINDS.map((kind) => {
        const dial = dials[kind]
        const row = BACK_ROWS[kind]
        return (
          <Setting key={kind} anchor={`back:${kind}`} title={row.title} note={row.note} keywords={`${row.keywords} what comes back resurface how often rarely sometimes often dial`}>
            {/* How often is the one thing that differs from row to row: in the body's size and the ink, never the
                smallest grey words in a row of eleven alike (3 Dec). "None yet" and "none while off" stay quiet. */}
            <span data-back-week={kind} className={`w-36 text-right tabular-nums ${dial.on && week && counts && counts[kind] ? 'text-body font-semibold text-foreground' : 'text-control text-muted-foreground'}`}>{week && counts ? <Rolling text={backSaid(week[kind], counts[kind])} /> : ''}</span>
            <div inert={!dial.on} className={dial.on ? '' : 'opacity-50'}>
              <Chips options={LEVELS} on={(id) => id === dial.level} pick={(level) => void setBack(settings, kind, { level: level as BackLevel })} />
            </div>
            <Switch checked={dial.on} aria-label={row.title} onCheckedChange={(on) => void setBack(settings, kind, { on })} />
          </Setting>
        )
      })}
    </>
  )
}

function HintTuning(): React.JSX.Element | null {
  const tuning = useLive(haligtree.hintRate, null as Awaited<ReturnType<typeof haligtree.hintRate>> | null)
  if (!tuning?.tuned) return null
  return (
    <p className="px-4 py-3 text-meta leading-relaxed text-[var(--tt-color-text-orange)]">
      Only {tuning.stopped} of the {tuning.shown} hints this past month stopped you, so half as many are being shown: 1 in {Math.round(1 / tuning.rate)}. It goes back up when they start landing again.
    </p>
  )
}

/**
 * The folders Scenery takes its pictures from, each shown with how many are
 * ready and a strip of a few of them, and a way to add another.
 */
function SceneryFolders({ folders, on, onSave }: { folders: string[]; on: boolean; onSave: (folders: string[]) => void }): React.JSX.Element {
  // Asked again every second or two while a scan runs, since nothing else
  // says when it is done: the count climbs and the orb goes when it ends.
  const [ask, setAsk] = useState(0)
  const found = useLive(() => (on && folders.length ? haligtree.scenery(folders) : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.scenery>> | null, [on, JSON.stringify(folders), ask])
  useEffect(() => {
    if (!found?.scanning) return
    const timer = setTimeout(() => setAsk((n) => n + 1), 1500)
    return () => clearTimeout(timer)
  }, [found, ask])
  return (
    <Setting
      title="Folders"
      note="Where the pictures come from; new ones you add show up on their own." more="The pictures stay where they are; small copies are kept to show them quickly. One you take out of the folder goes from here too."
      keywords="scenery folder pictures images add remove choose"
      below={<FolderStrips folders={folders} scenes={on ? (found?.scenes ?? null) : []} scanning={!!found?.scanning} onSave={onSave} />}
    >
      {/* The first look through a folder makes its small copies: a real wait,
          said by the bare orb beside the button. */}
      {on && found?.scanning && <Tip label="Making smaller copies of new pictures"><span role="status" aria-label="Making copies" className="flex size-7 items-center justify-center"><Orb /></span></Tip>}
      <Button variant="outline" size="sm" onClick={() => void haligtree.sceneryFolder().then((folder) => {
        if (!folder) return
        if (folders.includes(folder)) return refuse('That folder is already in the list')
        onSave([...folders, folder])
        chime('settled')
        toast(`Added ${folder.split('/').pop()}`, () => onSave(folders))
      })}>
        <FolderPlus className="size-4" /> Add a folder…
      </Button>
      {/* Haligtree's own paintings, taken out by mistake (or never added): back with one press, never lost. */}
      {!folders.some(isBuiltInScenery) && (
        <Button variant="outline" size="sm" onClick={() => void builtInScenery().then((folder) => {
          onSave([...folders, folder])
          chime('settled')
          toast('Haligtree’s paintings are back', () => onSave(folders))
        })}>
          Add Haligtree’s paintings
        </Button>
      )}
    </Setting>
  )
}

/** Dimness, with a strip of a real picture under it that dims as the slider moves. */
function DimSetting({ settings, set }: { settings: Settings; set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  const [live, setLive] = useState<number | null>(null)
  useEffect(() => setLive(null), [settings.sceneryDim])
  const dim = live ?? settings.sceneryDim
  return (
    <Setting off={!settings.scenery && <Needs what="Scenery" turnOn={() => set({ scenery: true })} />} title="Dimness" note="How far the pictures fade toward the page colour." more="Under words they fade further, as below." keywords="scenery dim darken fade brightness opacity preview"
      below={<DimPreview dim={dim} on={settings.scenery} folders={settings.sceneryFolders} grain={settings.sceneryGrain !== false} />}>
      <SettingSlider disabled={!settings.scenery} min={0} max={0.9} step={0.05} rest={0.5} value={settings.sceneryDim} onLive={setLive} onSave={(sceneryDim) => set({ sceneryDim })} />
      <span className={SLIDER_VALUE}><Rolling text={`${Math.round(dim * 100)}%`} /></span>
    </Setting>
  )
}

/**
 * The folder celebrations play from. Unlike Scenery and Covers nothing is
 * copied: the files are played as they are, so a GIF keeps moving.
 */
function CelebrationsFolder({ folder, on, onSave }: { folder: string; on: boolean; onSave: (folder: string) => void }): React.JSX.Element {
  const browsing = useBrowsing()
  const found = useLive(() => (browsing && on && folder ? haligtree.celebrations(folder) : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.celebrations>> | null, [browsing, on, folder])
  return (
    <Setting
      off={!on && 'Turn “Celebrate milestones” on to change this.'}
      title="Celebrations folder"
      note={`GIFs, pictures and short clips for a moment set to “Your file”${on && found ? `, ${num(found.length)} ready` : ''}.`}
      more="New files you add to the folder count at once. One at random, for a moment with no file of its own, and when Giphy cannot be reached. Under 25 MB and 20 seconds, left where they are, unchanged; a see-through one comes without a card."
      keywords="celebrations celebrate folder gif memes videos clips pictures choose remove"
      below={folder && (
        <div className="mt-2 flex flex-col gap-1">
          <span className="flex items-center gap-2 rounded-md border py-1 pr-1 pl-2.5 text-control">
            <span className="min-w-0 flex-1 truncate" title={folder}>{folder.split('/').slice(-2).join('/')}</span>
            <InFinder folder={folder} />
            <button type="button" disabled={!on} aria-label={`Remove ${folder}`} className="relative rounded-full p-0.5 text-muted-foreground after:absolute after:-inset-1 hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50" onClick={() => {
              onSave('')
              chime('away')
              toast(`Removed ${folder.split('/').pop()}`, () => onSave(folder))
            }}>
              <X className="size-3" />
            </button>
          </span>
        </div>
      )}
    >
      <Button variant="outline" size="sm" disabled={!on} onClick={() => void haligtree.sceneryFolder().then((chosen) => {
        if (!chosen) return
        if (chosen === folder) return refuse('That folder is already chosen')
        onSave(chosen)
        chime('settled')
        toast(`Celebrating with ${chosen.split('/').pop()}`, () => onSave(folder))
      })}>
        <FolderPlus className="size-4" /> {folder ? 'Choose another…' : 'Choose a folder…'}
      </Button>
    </Setting>
  )
}

/** Page hints and Getting started, with what the main process says of them. */
/** The welcome, to see again: shown in the sandbox, so trying it never adds to your own book. */
function WelcomeRow(): React.JSX.Element {
  return (
    <Setting title="Welcome" note="The two-minute film: the one key, your first capture, and how things come back."
      more="“Show it” plays it in the sandbox, so your own notes stay as they are." keywords="tour welcome onboarding start intro replay">
      <Button variant="outline" size="sm" onClick={() => void tryWelcome()}>Show it</Button>
    </Setting>
  )
}

function OnboardingRows(): React.JSX.Element | null {
  const state = useOnboarding()
  if (!state) return null
  return (
    <>
      <Setting title="What pages are for" note="One line the first time you reach most pages, saying what it is for." keywords="page hints tips help first time page introductions">
        {state.hintsSeen.length > 0 && <Button variant="outline" size="sm" onClick={() => void onboarding.set({ hintsSeen: [], pageHints: true }).then(() => toast('Each page will say what it is for again'))}>Show them again</Button>}
        <Switch checked={state.pageHints} onCheckedChange={(on) => void onboarding.set({ pageHints: on })} />
      </Setting>
      {!state.sandbox && state.welcomed && !(state.doneAt && Date.now() - new Date(state.doneAt).getTime() > LINGER) && (
        <Setting title="Getting started" note="A short list of first steps in the Journal that tick themselves as you go." more="The list goes a few days after the last." keywords="getting started checklist onboarding">
          {state.hidden ? <Button variant="outline" size="sm" onClick={() => void onboarding.set({ hidden: false }).then(() => toast('Getting started is back on Home'))}>Show it</Button> : <span className="text-control text-muted-foreground">On Home</span>}
        </Setting>
      )}
    </>
  )
}

const MOMENT_NAMES: [MomentKind, string][] = [
  ['taskDone', 'A task done'],
  ['stickyDone', "A sticky's list done"],
  ['tasks', "Today's tasks done"],
  ['inbox', 'Inbox empty'],
  ['kept', '100th capture and other counts'],
  ['streak', 'Days in a row'],
  ['year', 'A note from a year ago'],
  ['answered', 'A question answered'],
  ['goalHalf', 'A goal halfway'],
  ['goal30', 'A goal 30 days away'],
  ['goal7', 'A goal a week away'],
  ['goalDay', "A goal's day"],
  ['started', 'Getting started, all done']
]
/** What a moment's Giphy search starts with, before you type your own words. */
const MOMENT_WORDS: Record<MomentKind, string> = {
  taskDone: 'nailed it', stickyDone: 'all done', tasks: 'done for the day', inbox: 'clean sweep', kept: 'celebrate',
  streak: 'on fire', year: 'throwback', answered: 'eureka', goalHalf: 'halfway there', goal30: 'countdown',
  goal7: 'almost there', goalDay: 'its time', started: 'lets go'
}
type Picks = Partial<Record<MomentKind, string[]>>
type Pins = Settings['giphyPins']
type Source = 'drawing' | 'file' | 'giphy'
type Shown = { url: string; video: boolean; name: string; sprite?: boolean; still?: string }
/** Motion off or Reduce motion on: pictures hold still. */

/**
 * What plays for each kind of moment, chosen in its row: Haligtree's paper
 * drawing, your own files (one at random), or Giphy (the GIF you pin, else a
 * random one for your search words). The small picture at the start of the
 * row is what will play, moving; “Preview” plays exactly that, in a card.
 * Files and a pinned GIF are kept when another choice is made, so going back
 * finds them again.
 */
function CelebrationPicks({ settings, on, set }: { settings: Settings; on: boolean; set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  const picks: Picks = settings.celebrationPicks ?? {}
  const pins: Pins = settings.giphyPins ?? {}
  const sources = settings.celebrationSources ?? {}
  // Searching, nothing is read from disk (useBrowsing): the rows say what is saved, unchecked.
  const browsing = useBrowsing()
  const found = useLive(() => (browsing ? haligtree.celebrationPicks() : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.celebrationPicks>> | null, [browsing, JSON.stringify(picks)])
  // Each pinned GIF ready to show: from the cache, downloaded again if it went missing.
  const pinned = useLive(async () => Object.fromEntries(await Promise.all((Object.keys(pins) as MomentKind[]).map(async (kind) => [kind, await haligtree.giphyPinned(kind).catch(() => null)] as const))),
    {} as Partial<Record<MomentKind, GiphyMedia | null>>, [JSON.stringify(pins)])
  const folder = useLive(() => (browsing && settings.celebrationsFolder ? haligtree.celebrations() : Promise.resolve([])), [] as Awaited<ReturnType<typeof haligtree.celebrations>>, [browsing, settings.celebrationsFolder])
  // A moment playing a random GIF shows one of today's, so its picture is a real one.
  const anyRandom = MOMENT_NAMES.some(([kind]) => sourceOf(kind, settings) === 'giphy' && !pins[kind])
  const today = useLive(() => (on && anyRandom ? haligtree.giphyList() : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.giphyList>> | null, [on, anyRandom, settings.giphyWords])
  // The one row searching Giphy, if any.
  const [searching, setSearching] = useState<MomentKind | null>(null)
  const was = { celebrationPicks: picks, giphyPins: pins, celebrationSources: sources }
  const words = settings.giphyWords?.trim() || 'ed edd n eddy celebrate'
  const tile = 'relative size-9 shrink-0 overflow-hidden rounded-sm bg-muted text-muted-foreground'
    return (
    <Setting
      off={!on && 'Turn “Celebrate milestones” on to change this.'}
      title="What plays for each"
      note={`${APP_NAME}'s paper drawing, a file of your own, or a GIF from Giphy.`} more="Giphy plays the GIF you pin, or a random one for your search words below. The picture at the start of each row is what comes; “Preview” plays it. A task done gets just its tick unless you choose otherwise."
      keywords="celebrations celebrate pick choose file gif giphy pin preview drawing meme clip per moment milestone task done sticky"
      below={
        <div data-celebration-picks className="mt-2 flex flex-col gap-1">
          {MOMENT_NAMES.map(([kind, label]) => {
            const source = sourceOf(kind, settings) as Source
            const paths = picks[kind] ?? []
            const media = found?.[kind] ?? []
            const pin = pins[kind]
            const missing = found ? paths.filter((path) => !media.some((one) => one.path === path)).length : 0
            const tick = kind === 'taskDone' && source === 'drawing'
            const choose = (next: Source, says: string): void => {
              if (next !== source) {
                set({ celebrationSources: { ...sources, [kind]: next } })
                toast(`${label}: ${says}`, () => set(was))
              }
            }
            const addFiles = (): void => void haligtree.celebrationFiles().then((chosen) => {
              if (!chosen.length) return
              const fresh = [...new Set(chosen)].filter((path) => !paths.includes(path))
              if (!fresh.length) return refuse(chosen.length === 1 ? 'That file is already chosen' : 'Those files are already chosen')
              set({ celebrationPicks: { ...picks, [kind]: [...paths, ...fresh] }, celebrationSources: { ...sources, [kind]: 'file' } })
              chime('settled')
              toast(`${label}: ${fresh.length === 1 ? `plays ${fresh[0].split('/').pop()}` : `plays one of ${paths.length + fresh.length} files`}`, () => set(was))
            })
            // What comes, as a picture and in words.
            const random = today?.gifs[MOMENT_NAMES.findIndex(([one]) => one === kind) % Math.max(1, today?.gifs.length ?? 1)]
            const shown: Shown | null = source === 'file' ? media[0] ?? folder[0] ?? null
              : source === 'giphy' ? pinned[kind] ?? (random ? { url: random.still, video: false, name: random.title } : null) : null
            const status = tick ? 'Just the tick, no card'
              : source === 'drawing' ? `${APP_NAME}’s paper drawing`
                : source === 'file'
                  ? media.length ? `${media.length === 1 ? media[0].name : `${num(media.length)} files, one at random`}${missing ? `, ${missing} not found` : ''}`
                    : !found && paths.length ? (paths.length === 1 ? paths[0].split('/').pop()! : `${num(paths.length)} files, one at random`)
                    : folder.length || (!browsing && settings.celebrationsFolder) ? 'Any from your Celebrations folder' : paths.length ? `Not found, so ${APP_NAME}’s drawing` : `No file yet, so ${APP_NAME}’s drawing`
                  : pin ? `${quoted(pin.title || 'A GIF', 80)}, pinned from Giphy` : `A random GIF for ${quoted(words, 80)}`
            return (
              <div key={kind} data-moment={kind} data-source={source} className="rounded-md border text-control">
                <div className="flex items-center gap-3 py-2 pr-2 pl-2">
                  {/* What comes: moving, as it will in the card. */}
                  <span data-moment-thumb className={`${tile} size-16 rounded-md`}>
                    {tick ? <Check className="absolute inset-0 m-auto size-7" strokeWidth={2.5} style={{ color: 'var(--tt-color-text-green)' }} />
                      : shown ? (
                        <FileThumb media={shown} moving />
                      ) : <img src={drawingFor(kind).url} alt="" draggable={false} className="absolute inset-0 size-full scale-110 object-cover opacity-90" />}
                    {/* A hairline round it, so a pale picture still reads as a picture. */}
                    <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-foreground/10 ring-inset" />
                    {source === 'giphy' && !pin && shown && (
                      <Tip label="A different one each time">
                        <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full shrink-0 bg-neutral-900 text-white"><Shuffle className="size-3" /></span>
                      </Tip>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    {/* The name and Preview on one line, so the words and the choices under it have the card's whole width: nothing cut short in a narrow window. */}
                    <div className="flex items-start gap-2">
                      <span className="min-w-0 flex-1 pt-0.5 font-medium text-pretty text-foreground">{label}</span>
                      <Button variant="outline" size="sm" disabled={!on} aria-label={`Preview ${label}`} className="shrink-0 gap-1 px-2"
                        onClick={() => (tick ? chime('done') : tryCelebration(kind))}>
                        <Play className="size-3" fill="currentColor" /> Preview
                      </Button>
                    </div>
                    <span data-moment-status className="block text-meta text-pretty text-muted-foreground hyphens-auto [overflow-wrap:break-word]">{status}</span>
                    <div className={`-ml-2 mt-1 ${on ? '' : 'pointer-events-none opacity-50'}`} aria-disabled={!on}>
                      <Chips className="flex-wrap" options={[{ id: 'drawing', label: kind === 'taskDone' ? 'Just the tick' : `${APP_NAME}’s drawing` }, { id: 'file', label: 'Your file' }, { id: 'giphy', label: 'Giphy' }]}
                      on={(id) => id === source}
                      pick={(id) => {
                        if (id === 'drawing') return (setSearching(null), choose('drawing', kind === 'taskDone' ? 'just the tick' : `${APP_NAME}’s drawing`))
                        if (id === 'file') {
                          setSearching(null)
                          // Nothing to play yet: straight to choosing one.
                          if (!paths.length && !folder.length) return addFiles()
                          return choose('file', 'your file')
                        }
                        setSearching((now) => (now === kind && source === 'giphy' ? null : kind))
                        choose('giphy', pin ? `${quoted(pin.title || 'the pinned GIF', 80)}` : 'a random GIF from Giphy')
                      }} />
                    </div>
                  </div>
                </div>
                {source === 'file' && on && (
                  <div data-moment-files className="flex flex-wrap items-center gap-1.5 border-t px-2.5 py-2">
                    {/* Each file by name, with its own small picture, to see or take off. */}
                    {paths.map((path) => {
                      const one = media.find((each) => each.path === path)
                      const name = path.split('/').pop() ?? path
                      return (
                        <span key={path} data-moment-file className="flex h-7 max-w-56 items-center gap-1.5 rounded-md border bg-background pr-0.5 pl-0.5">
                          <Tip label={one ? `See it: ${one.name}` : `${name} not found`}>
                            <button type="button" aria-label={`See ${label} with ${name}`} disabled={!one} onClick={() => one && tryCelebration(kind, one)}
                              className="flex min-w-0 items-center gap-1.5 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 enabled:hover:text-foreground">
                              <span className="relative size-6 shrink-0 overflow-hidden rounded-sm bg-muted text-muted-foreground">
                                {one ? <FileThumb media={one} /> : <FileKind name={name} missing />}
                              </span>
                              <span className={`truncate ${one ? 'text-foreground' : 'text-muted-foreground line-through'}`}>{name}</span>
                            </button>
                          </Tip>
                          <button type="button" aria-label={`Remove ${name} from ${label}`} className="relative after:absolute after:-inset-1 after:rounded-full grid size-5 shrink-0 place-items-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground" onClick={() => {
                            set({ celebrationPicks: { ...picks, [kind]: paths.filter((each) => each !== path) } })
                            chime('away')
                            toast(`${label}: removed ${name}`, () => set(was))
                          }}>
                            <X className="size-3" />
                          </button>
                        </span>
                      )
                    })}
                    <Button variant="outline" size="sm" onClick={addFiles}>{paths.length ? 'Add more…' : 'Choose files…'}</Button>
                  </div>
                )}
                {searching === kind && source === 'giphy' && on && (
                  <GiphySearch label={label} kind={kind} pin={pin} words={words} onClose={() => setSearching(null)}
                    onRandom={() => {
                      const { [kind]: _, ...rest } = pins
                      set({ giphyPins: rest })
                      chime('away')
                      toast(`${label}: a random GIF each time`, () => set(was))
                    }}
                    onPin={(next, title) => {
                      set({ giphyPins: { ...pins, [kind]: next }, celebrationSources: { ...sources, [kind]: 'giphy' } })
                      chime('settled')
                      toast(`${label}: plays ${quoted(title, 80)}`, () => set(was))
                    }} />
                )}
              </div>
            )
          })}
        </div>
      }
    />
  )
}

/**
 * A file's own picture, small: a GIF or a picture as itself, a clip's first
 * frame (or the clip, moving, where `moving`). One that cannot be read shows
 * what kind of file it is instead, never an empty box.
 */
function FileThumb({ media, moving = false }: { media: Shown; moving?: boolean }): React.JSX.Element {
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [media.url])
  if (broken) return <FileKind name={media.name || media.url} />
  return media.video
    ? <video src={moving ? media.url : `${media.url}#t=0.1`} autoPlay={moving && !still()} loop={moving} muted playsInline preload="metadata" onError={() => setBroken(true)} className="absolute inset-0 size-full object-cover" />
    : <img src={media.url} alt="" draggable={false} onError={() => setBroken(true)} className={`absolute inset-0 size-full ${media.sprite ? 'object-contain p-0.5' : 'object-cover'}`} />
}

/** In place of a picture that cannot be shown: the kind of file, as a word (GIF, MP4), or a question mark for one not found. */
function FileKind({ name, missing = false }: { name: string; missing?: boolean }): React.JSX.Element {
  const kind = /\.([a-z0-9]{2,4})$/i.exec(name)?.[1]?.toUpperCase()
  return (
    <span data-file-kind className={`absolute inset-0 grid place-items-center text-[0.5625rem] font-semibold tracking-wide ${missing ? 'border border-dashed' : ''}`}>
      {missing ? '?' : kind ?? <ImageIcon className="size-3.5" />}
    </span>
  )
}

/**
 * Giphy searched right in a moment's row: its own words to start, a small
 * grid of what came back, each to see in a card or pin for this moment.
 */
function GiphySearch({ label, kind, pin, words: random, onPin, onRandom, onClose }: { label: string; kind: MomentKind; pin?: GiphyPin; words: string; onPin: (pin: GiphyPin, title: string) => void; onRandom: () => void; onClose: () => void }): React.JSX.Element {
  const pinnedId = pin?.id
  const [words, setWords] = useState(MOMENT_WORDS[kind])
  const [list, setList] = useState<Awaited<ReturnType<typeof haligtree.giphySearch>> | null>(null)
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState<string | null>(null)
  const asked = useRef(0)
  const search = (text: string): void => {
    const ask = ++asked.current
    setBusy(true)
    void haligtree.giphySearch(text).then((found) => ask === asked.current && setList(found), () => ask === asked.current && setList({ gifs: [], why: 'failed' }))
      .finally(() => ask === asked.current && setBusy(false))
  }
  // The moment's own words, looked for as it opens; then as you type, after a short pause.
  useEffect(() => search(words), []) // eslint-disable-line react-hooks/exhaustive-deps
  const typed = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(typed.current), [])
  const why = list?.why === 'key' ? 'Giphy needs a key: add yours under “Giphy key” below.'
    : list?.why === 'offline' ? 'Giphy could not be reached: this Mac is offline. Try again when you are online.'
    : list?.why === 'failed' ? 'Giphy did not answer just now. Try again in a moment.'
      : list?.why === 'none' ? `Nothing found for ${quoted(words.trim(), 80)}. Try other words.` : ''
  const get = (id: string): Promise<{ pin: GiphyPin; media: GiphyMedia } | null> => {
    setPicking(id)
    return haligtree.giphyPick(id).finally(() => setPicking(null))
  }
  return (
    <div data-giphy-search className="border-t px-2.5 pt-2 pb-2.5">
      {/* What plays now, plainly, and the way back to a random one. */}
      <p className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-control text-muted-foreground">
        {pin ? <><span><strong className="font-medium text-foreground">Pinned:</strong> {quoted(pin.title || 'a GIF', 80)}, every time.</span>
          <Button variant="outline" size="sm" className="h-6 px-2" onClick={onRandom}>Use a random one</Button></>
          : <span><strong className="font-medium text-foreground">A random GIF for {quoted(random, 80)}</strong> each time. Pin one below to keep it.</span>}
      </p>
      <div className="flex items-center gap-2">
        <Input autoFocus value={words} spellCheck={false} autoComplete="off" aria-label={`Search Giphy for ${label}`} placeholder="Search Giphy" className="h-7 min-w-0 flex-1"
          onChange={(event) => {
            const text = event.target.value
            setWords(text)
            clearTimeout(typed.current)
            typed.current = setTimeout(() => search(text), 450)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') (clearTimeout(typed.current), search(words))
            if (event.key === 'Escape') (event.preventDefault(), event.stopPropagation(), onClose())
          }} />
        {busy && <Orb label="Looking…" />}
        <Button variant="ghost" size="sm" onClick={onClose}>Done</Button>
      </div>
      {why ? <p className="mt-2 text-control text-muted-foreground">{why}</p> : list && list.gifs.length > 0 && (
        <div className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1.5">
          {list.gifs.map((gif) => {
            const isPinned = gif.id === pinnedId
            return (
              <span key={gif.id} className="group/gif relative">
                <button type="button" aria-label={`See ${gif.title || 'this GIF'}`} title={gif.title} className={`block aspect-[4/3] w-full overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring/50 hover:opacity-85 ${isPinned ? 'ring-2 ring-ring' : ''}`}
                  onClick={() => void get(gif.id).then((one) => one && tryCelebration(kind, one.media))}>
                  <img src={gif.still} alt="" draggable={false} className="size-full object-cover" />
                </button>
                <Tip label={isPinned ? 'Pinned' : `Pin for ${label}`}>
                  <button type="button" data-giphy-pin={gif.id} aria-pressed={isPinned} aria-label={isPinned ? 'Pinned' : `Pin for ${label}`} disabled={!!picking}
                    className={`absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-neutral-900 text-white transition-opacity hover:bg-black ${isPinned || picking === gif.id ? '' : 'opacity-0 group-hover/gif:opacity-100 focus-visible:opacity-100'}`}
                    onClick={() => {
                      if (isPinned) return
                      void get(gif.id).then((one) => (one ? onPin(one.pin, gif.title || 'a GIF') : refuse('That GIF could not be downloaded')))
                    }}>
                    <Pin className="size-3.5" style={isPinned ? { fill: 'currentColor' } : undefined} />
                  </button>
                </Tip>
              </span>
            )
          })}
        </div>
      )}
      <p className="mt-1.5 text-meta font-semibold text-muted-foreground">Powered by GIPHY</p>
    </div>
  )
}

/** A line of text that saves as you type, and never has a save coming back undo a key. */
function TextSetting({ value, onSave, ...rest }: { value: string; onSave: (value: string) => void } & Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'>): React.JSX.Element {
  const [text, setText] = useState(value)
  const typing = useRef(false)
  useEffect(() => void (!typing.current && setText(value)), [value])
  return (
    <Input {...rest} value={text} spellCheck={false} autoComplete="off"
      onChange={(event) => (setText(event.target.value), onSave(event.target.value))}
      onFocus={() => void (typing.current = true)}
      onBlur={() => void (typing.current = false)} />
  )
}

/**
 * Giphy, for the moments set to “Giphy” with no GIF pinned: the words it
 * searches with, your own key if you would rather (kept in your settings on
 * this Mac, nowhere else), and the day's results to star the ones you like
 * best. No switch of its own: each moment's row says whether it plays Giphy.
 */
function GiphySettings({ settings, on, set }: { settings: Settings; on: boolean; set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  // Each row says why it rests: celebrations off, or no moment set to Giphy.
  const used = MOMENT_NAMES.some(([kind]) => sourceOf(kind, settings) === 'giphy')
  const off = !on ? 'Turn “Celebrate milestones” on to change this.' : !used && 'No moment uses Giphy now. Choose “Giphy” for one above and these apply.'
  return (
    <>
      <Setting off={off} title="Giphy search words" note="What “Giphy” looks for when a moment has no GIF pinned." more="One of the day's results plays at random; a new list comes once a day." keywords="giphy gif search words query random meme ed edd eddy">
        <TextSetting placeholder="ed edd n eddy celebrate" className="h-8 w-56" disabled={!on} value={settings.giphyWords ?? ''} onSave={(giphyWords) => set({ giphyWords })} />
      </Setting>
      {/* Its own row, not under the search words: a key is not a kind of search. */}
      <Setting off={off} title="Giphy key" note={`Optional: paste your own key to use instead of ${APP_NAME}'s built-in one.`} more="Free from developers.giphy.com, kept in your settings and their backups and sent only to Giphy." keywords="giphy key api token">
        <TextSetting type="password" placeholder="Optional: your own key" className="h-8 w-56" disabled={!on} value={settings.giphyKey ?? ''} onSave={(giphyKey) => set({ giphyKey: giphyKey.trim() })} />
      </Setting>
      <GiphyFavourites stars={settings.giphyStars ?? []} live={on} onSave={(giphyStars) => set({ giphyStars })} />
    </>
  )
}

/** The day's results, small, each with a star: starred ones play more often. Click one to see it in a card. */
function GiphyFavourites({ stars, live, onSave }: { stars: string[]; live: boolean; onSave: (stars: string[]) => void }): React.JSX.Element {
  const [list, setList] = useState<Awaited<ReturnType<typeof haligtree.giphyList>> | null>(null)
  const [busy, setBusy] = useState(false)
  const load = (): void => {
    setBusy(true)
    void haligtree.giphyList().then(setList, () => setList({ gifs: [], why: 'failed' })).finally(() => setBusy(false))
  }
  const why = list?.why === 'key' ? 'Add a key first.' : list?.why === 'offline' ? 'Giphy could not be reached: this Mac is offline.' : list?.why === 'failed' ? 'Giphy did not answer just now; try again in a moment.' : ''
  return (
    <Setting
      under
      title="Pick favorites"
      note={`Star the ones you like and they come up most${stars.length ? `; ${num(stars.length)} starred` : ''}.`}
      more="The rest still play now and then."
      keywords="giphy favourites favorites star pick gif"
      below={list && (
        <div data-giphy-picker className="mt-2">
          {why ? <p className="text-control text-muted-foreground">{why}</p> : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1.5">
              {list.gifs.map((gif) => {
                const starred = stars.includes(gif.id)
                return (
                  <span key={gif.id} className="group/gif relative">
                    <button type="button" aria-label={`See ${gif.title || 'this GIF'}`} title={gif.title} className="block aspect-[4/3] w-full overflow-hidden rounded-sm bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring/50 hover:opacity-85"
                      onClick={() => void haligtree.giphyOne(gif.id).then((one) => one && tryCelebration('kept', one))}>
                      <img src={gif.still} alt="" draggable={false} className="size-full object-cover" />
                    </button>
                    <button type="button" data-giphy-star={gif.id} aria-pressed={starred} aria-label={starred ? 'Unstar' : 'Star'}
                      className={`absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-neutral-900 text-white transition-opacity hover:bg-black ${starred ? '' : 'opacity-0 group-hover/gif:opacity-100 focus-visible:opacity-100'}`}
                      onClick={() => {
                        onSave(starred ? stars.filter((id) => id !== gif.id) : [...stars, gif.id])
                        chime(starred ? 'away' : 'settled')
                      }}>
                      <Star className="size-3.5" style={starred ? { fill: 'var(--tt-color-text-yellow)', color: 'var(--tt-color-text-yellow)' } : undefined} />
                    </button>
                  </span>
                )
              })}
            </div>
          )}
          <p className="mt-1.5 text-meta font-semibold text-muted-foreground">Powered by GIPHY</p>
        </div>
      )}
    >
      {busy ? <Orb label="Looking…" /> : (
        <Button variant="outline" size="sm" disabled={!live} onClick={load}>{list ? 'Look again' : 'Show them'}</Button>
      )}
    </Setting>
  )
}

type FolderStatus = { folder: string | null; chosen: boolean; refused: string | null; at: number | null; count: number; failing: string | null }
/**
 * "Book as a folder": the open book kept as a real folder of Markdown files,
 * ~/Documents/Haligtree/<book>/ or a folder chosen with “Change…”, as you write
 * (main/book-folder.ts). Off until turned on; the row says exactly where and
 * what it writes. It took the place of “Keep a Markdown copy”.
 */
function BookFolder({ on, turn }: { on: boolean; turn: (on: boolean) => void }): React.JSX.Element {
  // Read again as the book changes (each write it mirrors) and as it is turned on or off, never on a timer: it asked
  // every 4 seconds while Settings stood open.
  const [chosen, setChosen] = useState(0)
  const status = useLive(() => window.api.haligtree<FolderStatus>('book-folder').catch(() => null), null as FolderStatus | null, [on, chosen])
  const where = status?.folder?.replace(/^\/Users\/[^/]+/, '~') ?? '~/Documents/Haligtree'
  return (
    <Setting title="Book as a folder" note="This book, written as Markdown files in the folder below and kept up to date as you write." more="Pages at the top in their folders, then Journal by date, People, Library, Gems, Decks and Attachments; links stay links. Never a private note. The book stays the one to trust: edits made there are not read back, and a file deleted there is written again." keywords="folder markdown obsidian files file over app mirror vault documents plain text export"
      below={
        <p data-book-folder className={`mt-2 text-control [overflow-wrap:anywhere] ${on && (status?.failing || status?.refused) ? 'text-destructive' : 'text-foreground'}`}>
          {where}
          {on && status ? ` · ${status.refused ? `Not written: ${status.refused}` : status.failing ? `Not kept up to date: ${status.failing}` : status.at ? `${plural(status.count, 'file')} · updated ${ago(new Date(status.at).toISOString())}` : 'Writing it now'}` : ''}
        </p>
      }>
      <Button variant="ghost" size="sm" onClick={() => void window.api.haligtree<FolderStatus>('book-folder:choose').then((now) => (setChosen((n) => n + 1), now.folder && !now.failing && !now.refused && (turn(true), chime('settled'))))}>{on ? 'Change…' : 'Choose and turn on…'}</Button>
      {on && status?.at ? <Button variant="ghost" size="sm" onClick={() => void window.api.haligtree('book-folder:show').then((why) => (why ? refuse(String(why)) : chime('open')))}>Show in Finder</Button> : null}
      <Switch aria-label="Keep this book as a folder" checked={on} onCheckedChange={(next) => (turn(next), chime(next ? 'settled' : 'off'), next ? undefined : toast('No longer kept up to date. The files already there stay', undefined, 'info'))} />
    </Setting>
  )
}

/**
 * Everything into a folder you choose, said where once written: this button's, and the menu bar's File > Export everything…
 * From the menu bar, with no button to stand in, the wait and its “Stop” show where toasts come up.
 */
export const exportEverything = (inPlace = false): Promise<void> => (inPlace ? haligtree.exportAll() : waiting('Exporting…', 'working', haligtree.exportAll(), 'export')).then((done) => {
  if (!done) return
  // “Stop”: the folder it had begun is gone again (main/haligtree.ts).
  if ('stopped' in done) return toast('Stopped: nothing was exported', undefined, 'info')
  // A full disk or a folder that refuses: said plainly, and nothing half-written left behind (main took it away).
  if ('failed' in done) return refuse(`Nothing was exported: ${done.failed}`, 'error')
  const where = done.folder.split('/').slice(-2).join('/')
  if (done.pictures === false) return refuse(`Exported to ${where}, but the pictures and files could not all be copied`)
  chime('send')
  // Said only once the folder was counted: every note file there before it got its name.
  toast(`Exported to ${where}: ${done.checked.files.toLocaleString("en")} Markdown files and ${done.checked.pictures.toLocaleString("en")} pictures and files, all there`)
})

/** Who has read this book since other apps were allowed, newest first. */
function McpReads(): React.JSX.Element | null {
  const rows = useLive(() => call<{ at: string; client: string; what: string }[]>('mcp:log'), [] as { at: string; client: string; what: string }[], [])
  if (!rows.length) return <p data-mcp-log className="px-1 text-meta text-muted-foreground">No app has read this book yet.</p>
  return (
    <ul data-mcp-log className="flex flex-col gap-1 px-1 text-meta">
      {rows.map((row, at) => <li key={`${row.at}-${at}`}>{row.client} {row.what}</li>)}
    </ul>
  )
}

/** Export, an orb saying so in its place for as long as it takes. */
function ExportButton(): React.JSX.Element {
  return (
    <Button variant="outline" size="sm" onClick={() => window.dispatchEvent(new Event('haligtree:export-preview'))}>
      <AliveIcon icon={DownloadIcon} size={16} /> Export
    </Button>
  )
}

/** The copy, shown before it is saved: what it holds, and the start of the readme. */
export function ExportPreview(): React.JSX.Element | null {
  const [on, setOn] = useState(false)
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof haligtree.exportPreview>> | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const open = (): void => {
      setOn(true)
      setPlan(null)
      setBusy(false)
      void haligtree.exportPreview().then((next) => setPlan(next))
    }
    window.addEventListener('haligtree:export-preview', open)
    return () => window.removeEventListener('haligtree:export-preview', open)
  }, [])
  useEffect(() => {
    if (!on) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOn(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [on])
  if (!on) return null
  const readme = plan?.sample.find((one) => one.path === 'README.md')
  return (
    <div data-export-preview className="fixed bottom-8 left-1/2 z-[70] w-[min(36rem,calc(100%-2rem))] -translate-x-1/2 rounded-lg border border-border bg-popover p-4 text-control shadow-(--mf-panel-shadow)">
      <h2 className="text-title">Export your book</h2>
      {!plan ? <p className="mt-2 text-muted-foreground">Reading the book…</p> : (
        <>
          <p className="mt-2">{plan.pages} pages, {plan.gems} gems, {plan.notes} notes, {plan.decks} decks, {plan.highlights} sources with highlights. {plan.files} files.</p>
          <ul className="mt-2 max-h-24 overflow-auto text-meta text-muted-foreground">
            {plan.sample.map((one) => <li key={one.path}>{one.path}</li>)}
          </ul>
          {readme && <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-md bg-foreground/[0.04] p-3 text-meta">{readme.text}</pre>}
        </>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" data-export-cancel onClick={() => setOn(false)}>Not now</Button>
        {busy ? <Orb label="Exporting…" stop={() => stopJob('export')} /> : (
          <Button type="button" size="sm" data-export-save disabled={!plan} onClick={() => {
            setBusy(true)
            void exportEverything(true).finally(() => (setBusy(false), setOn(false)))
          }}>Save to a folder…</Button>
        )}
      </div>
    </div>
  )
}

/** An import, an orb saying so in its button's place until the notes are in. */
function ImportButton({ what, children }: { what: 'vault' | 'files' | 'apple-notes'; children: ReactNode }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  if (busy) return <Orb state="weaving" label="Importing…" />
  return (
    <Button variant="outline" size="sm" onClick={() => {
      chime('open')
      setBusy(true)
      void window.api.importFrom(what).finally(() => setBusy(false))
    }}>
      <AliveIcon icon={UploadIcon} size={16} />{children}
    </Button>
  )
}

/** A working day's length, for whether a day fits; the sample day beside it shows free or over as it moves. */
function WorkHoursSetting({ hours, set }: { hours: number; set: (hours: number) => void }): React.JSX.Element {
  const [live, setLive] = useState<number | null>(null)
  const shown = live ?? hours
  return (
    <Setting title="A working day" note="About how many hours a day holds, meetings and tasks together." more="The week and “Close the week” weigh each day against it and say when one is over-full." keywords="working day hours work length fit over full meetings calendar capacity week">
      <WorkdaySample hours={shown} />
      <SettingSlider min={2} max={14} step={0.5} rest={8} value={hours} onLive={setLive} onSave={(next) => (setLive(null), set(next))} />
      <span className={SLIDER_VALUE}><Rolling text={lengthSaid(shown * 60)} /></span>
    </Setting>
  )
}

/**
 * Your Mac's calendar on Today and the week, read only. Turned on, macOS asks
 * once, in its own words; refused, the row says so and offers the way to
 * Privacy settings.
 */
function MacCalendarSetting({ on, set }: { on: boolean; set: (on: boolean) => void }): React.JSX.Element {
  const [status, setStatus] = useState<string | null>(null)
  const [why, setWhy] = useState<string | undefined>()
  const span = (): [string, string] => [new Date().toISOString(), new Date(Date.now() + 86400000).toISOString()]
  useEffect(() => {
    if (on) void calendar.events(...span()).then((said) => (setStatus(said.status), setWhy(said.why)))
  }, [on])
  const turn = (next: boolean): void => {
    set(next)
    if (!next) return setStatus(null)
    setStatus('asking')
    void calendar.ask(...span()).then((said) => (setStatus(said.status), setWhy(said.why), chime(said.status === 'on' ? 'on' : 'nope')))
  }
  const line = status === 'asking' ? 'Waiting for macOS to ask you…' : status === 'denied' ? `macOS has not let ${APP_NAME} read your calendar.` : status === 'failed' ? `${APP_NAME} could not ask for your calendar: ${why ?? 'it gave no reason'}. Turn it off and on to try again.` : status === 'on' ? 'Reading your calendar: today’s events show in the brief and the week.' : null
  return (
    <Setting title="Your Mac's calendar" note="Your calendar's events on Today's report and the week, read only." more={`macOS asks once before ${APP_NAME} can see them; nothing is ever changed or sent.`} keywords="calendar mac apple ical events meetings eventkit today week">
      <span className="flex items-center gap-2">
        {on && line && <span data-calendar-status className="text-control text-muted-foreground">{line}</span>}
        {on && status === 'denied' && <Button size="sm" variant="outline" onClick={() => void window.api.haligtree('calendar:privacy')}>Open Privacy settings</Button>}
        <Switch checked={on} onCheckedChange={turn} />
      </span>
    </Setting>
  )
}

/**
 * Websites blocked in a focus session (site-block.ts): the switch, the sites
 * as chips, and, when the Mac refused, which browser and the way to the
 * Privacy pane that allows it. Firefox is said in the “?”: it cannot be read.
 */
const said = (names: string[]): string => new Intl.ListFormat('en', { type: 'conjunction' }).format(names)
function SiteBlockGroup({ settings, set }: { settings: Settings; set: (patch: Partial<Settings>) => void }): React.JSX.Element {
  const refused = useBlockRefused()
  const on = settings.siteBlock
  const none = !settings.blockOnly && !settings.alwaysBlock && !settings.blockSites.some((one) => !one.startsWith('-'))
  const hours = settings.blockHours
  const flipDay = (day: number): void => {
    const days = hours.days.includes(day) ? hours.days.filter((one) => one !== day) : [...hours.days, day]
    if (days.length) set({ blockHours: { ...hours, days } })
    else chime('nope')
  }
  return (
    <Group section="Tasks" title="Blocking websites">
      <Setting title="Block websites in focus sessions" note="While a round runs, a blocked site's tab says until when; sites open again on breaks."
        more={`After a round, the tab goes on to the page you asked for. It works in Safari, Chrome, Arc, Dia, Brave, Edge, Vivaldi, Opera and Chromium. Not in Firefox: it does not let other apps read its address. The first time, your Mac asks whether ${APP_NAME} may read that browser's address.`}
        off={(!on && 'Off, every site stays open in sessions.') || (none && 'Add a site below to start.') || undefined}
        keywords="website blocker block sites social media distraction focus session browser safari chrome arc firefox youtube x twitter instagram reddit tiktok">
        <Switch checked={on} onCheckedChange={(siteBlock) => set({ siteBlock })} />
      </Setting>
      <Setting under title="Block the big three" note="YouTube, Twitter and LinkedIn, blocked in every session whatever the list below says."
        more="For the three that pull hardest. Off, they are blocked only if they are in the list below."
        off={!on && <Needs what="Block websites in focus sessions" turnOn={() => set({ siteBlock: true })} />}
        keywords="always block youtube x twitter linkedin worst sites every session default">
        <Switch disabled={!on} checked={settings.alwaysBlock === true} onCheckedChange={(alwaysBlock) => set({ alwaysBlock })} />
      </Setting>
      <Setting under title="Sites to block" note="Blocked in every session: type a site and press Return, or add “Social media” in one click."
        keywords="website blocker block sites social media list add remove youtube x instagram" below={<SiteBlockField settings={settings} />} />
      <Setting under title="Only allow some sites" note="Every other site is blocked in a session. Wikipedia and Google are allowed to start, so a search and its summaries still show."
        more="On, the list above is set aside: only the sites below open, and every other one is sent away. Off, the list above is what is blocked."
        off={!on && <Needs what="Block websites in focus sessions" turnOn={() => set({ siteBlock: true })} />}
        keywords="allow only whitelist allowlist strict block everything except wikipedia google search"
        below={settings.blockOnly ? <SiteBlockField settings={settings} allow /> : undefined}>
        <Switch aria-label="Only allow some sites" disabled={!on} checked={settings.blockOnly === true} onCheckedChange={(blockOnly) => set({ blockOnly })} />
      </Setting>
      <Setting under title="Work hours" note="Blocking runs on its own on the days and hours you set, with no session started."
        more="Through these hours the sites above (or only the allowed ones) stay blocked, as in a session. A session you start is blocked as always."
        off={!on && <Needs what="Block websites in focus sessions" turnOn={() => set({ siteBlock: true })} />}
        keywords="work hours schedule block automatically days times office nine to five"
        below={hours.on ? (
          <div data-work-hours className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex gap-1" role="group" aria-label="On these days">
              {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                <button key={day} type="button" data-work-day={day} aria-pressed={hours.days.includes(day)} aria-label={dayjs().day(day).format('dddd')} onClick={() => flipDay(day)}
                  className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-control font-medium hover:bg-accent aria-pressed:bg-foreground aria-pressed:text-background">{'SMTWTFS'[day]}</button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-control text-muted-foreground">
              <TimeField label="Work hours start" value={hours.from} onChange={(from) => set({ blockHours: { ...hours, from } })} />
              <span>to</span>
              <TimeField label="Work hours end" value={hours.to} onChange={(to) => set({ blockHours: { ...hours, to } })} />
            </div>
          </div>
        ) : undefined}>
        <Switch aria-label="Work hours" disabled={!on} checked={hours.on} onCheckedChange={(next) => set({ blockHours: { ...hours, on: next } })} />
      </Setting>
      {refused.length > 0 && (
        <Setting title="Browser access" note={`**Your Mac did not let ${APP_NAME} read ${said(refused)}.** Sites stay open there.`}
          off={`Turn on ${APP_NAME} for ${said(refused)} in Privacy & Security, under Automation.`} keywords="permission automation privacy apple events browser access">
          <Button variant="outline" size="sm" onClick={openAutomation}>Open Privacy settings</Button>
        </Setting>
      )}
    </Group>
  )
}


/**
 * “Inbox shows”, with what it means right now under it: how many captures the
 * Inbox lists at the chosen days, and how many wait behind its line.
 */
function InboxShowsSetting({ days, set }: { days: number; set: (days: number) => void }): React.JSX.Element {
  const all = useCaptures(true)
  const open = all.filter((one) => one.status === 'open' && !one.archivedAt)
  const listed = open.filter((one) => inInboxWindow(one, days)).length
  const behind = open.length - listed
  const said = (n: number): string => (n === 1 ? '1 capture' : `${num(n)} captures`)
  return (
    <Setting title="Inbox shows" note="Captures from this far back; older ones wait behind one line at the end of the Inbox." more="Favorites always show. Search, tags, ⌘K and the Map still find every note, and quick capture's Inbox shows the same days." keywords="inbox recent days window older calm hide old captures arc everything"
      below={unloaded(all) ? null : <p data-inbox-shows-preview className="text-body text-(--mf-muted-strong)">
        {days ? <>The Inbox lists <strong className="font-semibold text-foreground">{said(listed)}</strong> now{behind ? <>, and <strong className="font-semibold text-foreground">{num(behind)}</strong> older wait behind its line.</> : ', and none are older.'}</> : <>The Inbox lists all <strong className="font-semibold text-foreground">{said(open.length)}</strong> still waiting.</>}
      </p>}>
      <Chips className="shrink-0" options={[{ id: '7', label: '7 days' }, { id: '14', label: '14 days' }, { id: '30', label: '30 days' }, { id: '0', label: 'Everything' }]}
        on={(id) => Number(id) === days} pick={(id) => set(Number(id))} />
    </Setting>
  )
}

/**
 * “Put away captures I haven't sorted after”, with what it means under it: the
 * day before which untouched captures go. Chosen, it runs at once, once the
 * new days are saved, not at the next quarter hour.
 */
function PutAwaySetting({ days }: { days: number }): React.JSX.Element {
  const pick = (id: string): void => void haligtree.setSettings({ autoArchive: Number(id) }).then(() => call('putaway:now'))
  const since = dayjs().subtract(days, 'day').format('dddd D MMMM')
  // How many each choice would move now, said before it is picked: all on the line under it.
  // Null in the example book (the sandbox), where nothing moves on its own.
  const said = useLive(() => call<Record<string, number> | null>('putaway:would', [1, 7, 30]), {} as Record<string, number> | null, [days], ['capture'])
  const example = said === null
  const would = said ?? {}
  const many = (n: number | undefined): string => (n === undefined ? '' : n === 1 ? '1 capture' : `${num(n)} captures`)
  // The other choices' counts, on the same line, so the difference is read before one is picked (a tip only shows to a pointer).
  const others = [1, 7, 30].filter((one) => one !== days && would[one] !== undefined).map((one) => `${one === 1 ? '1 day' : `${one} days`}: ${num(would[one])}`)
  return (
    <Setting title="Put away captures I haven't sorted after" note={`Untouched captures go to “${OLDER_CAPTURES}”, a folder in Archived, **never favorites or any with a reminder, a date or a thought**.`} more="Nor a task's source. At the start of a day, as Arc tidies old tabs. The Inbox says how many went, with Undo; each one has “Bring back”, and nothing is deleted. Search still finds them, and the Feed still offers them. One you archive yourself stays outside the folder." keywords="archive auto old captures inbox tidy put away stale untouched sorted older resting folder"
      below={<p data-put-away-preview className="text-body text-(--mf-muted-strong)">
        {example ? <>In this example book nothing moves on its own; in your own book, captures untouched for the days chosen go to “{OLDER_CAPTURES}”.</> : days ? <>Captures untouched since <strong className="font-semibold text-foreground">{since}</strong> go next, at the start of a day{would[days] === undefined ? '.' : would[days] ? <>: <strong data-put-away-would className="font-semibold text-foreground tabular-nums">{many(would[days])}</strong> would move now.</> : ': none would move now.'}{others.length > 0 && <span data-put-away-others> At {others.join(', ')}.</span>}</> : <>Nothing goes on its own. “Put away everything before” does it by hand.</>}
      </p>}>
      <Chips className="shrink-0" options={[{ id: '1', label: '1 day' }, { id: '7', label: '7 days' }, { id: '30', label: '30 days' }, { id: '0', label: 'Never' }]}
        on={(id) => Number(id) === days} pick={pick} />
    </Setting>
  )
}
/**
 * Put away everything before a day: every open capture from before it goes,
 * unsorted, into one folder in Archived named for that day. Still found by
 * search, never deleted; the toast's Undo brings the whole folder back.
 */
function PutAwayBefore(): React.JSX.Element {
  const choices = [1, 3, 12].map((months) => dayjs().subtract(months, 'month').format('YYYY-MM-DD'))
  const [day, setDay] = useState(choices[0])
  const go = (): void =>
    void call<{ at: string; moved: number; folder: string }>('putaway:before', day).then(({ at, moved, folder }) => {
      if (!moved) return void (chime('nope'), toast(`Nothing open from before ${dayjs(day).format('D MMMM YYYY')}`))
      chime('away')
      toast(`${moved === 1 ? '1 capture' : `${num(moved)} captures`} put away in ${quoted(folder, 80)}, in Archived`, () => void call('putaway:undo', at).then(() => chime('unshelve')))
    })
  return (
    <Setting title="Put away everything before" note="Every open capture from before this day goes into one dated folder in Archived, unsorted." more="Favorites and ones with a reminder stay. Search still finds them, nothing is deleted, and Undo brings them all back." keywords="archive old captures backlog bankruptcy folder dated put away before inbox">
      <Chips className="shrink-0" options={choices.map((id) => ({ id, label: dayjs(id).format(dayjs(id).year() === dayjs().year() ? 'D MMM' : 'D MMM YYYY') }))} on={(id) => id === day} pick={setDay} />
      <Button variant="secondary" size="sm" onClick={go}>Put away</Button>
    </Setting>
  )
}

/** A few faces as they would look: the names a Feed is likely to hold. */
/** Your own face and a line about you: a photo cut to a circle (kept in the book), or your shape; and a bio of up to 160 letters. */
/** Which person is you, asked by name (completing from People); “No one” leaves no one as you. */
async function chooseMe(me: string, at: Element): Promise<void> {
  const said = await ask('Which person is you? They wear your photo wherever their face is shown.', 'e.g. Reed', { field: 'attribution', initial: me || undefined, skip: me ? 'No one' : undefined, action: 'This is me', at })
  if (said === null) return
  const who = said.trim()
  // Choosing them again changes nothing; "No one" turns off whoever it was.
  if (who ? !isMe(who) : !!me) await markMe(who || me)
}

function YourProfile({ bio, setBio }: { bio: string; setBio: (bio: string) => void }): React.JSX.Element {
  const photo = useAvatar('You')
  const me = useMe()
  const [text, setText] = useState(bio)
  useEffect(() => setText(bio), [bio])
  return (
    <div data-your-profile className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Avatar name="You" size={56} />
        <Button variant="outline" size="sm" data-your-photo className="min-w-[8.5rem]" onClick={() => void pickAvatar('You')}>{photo ? 'Change photo…' : 'Add a photo…'}</Button>
        {/* Always there, so the button beside it never moves; it does nothing without a photo. */}
        <Button variant="ghost" size="sm" data-remove-photo disabled={!photo} onClick={() => void setAvatar('You', null)}>Remove photo</Button>
      </div>
      {/* Which person in People is you (“This is me” on their page): they wear this photo wherever their face is shown. */}
      <div data-shown-as={me || undefined} className="flex min-h-8 items-center gap-2 text-body text-foreground">
        {me
          ? <><span className="shrink-0">Shown as</span><Avatar name={me} size={20} /><span data-shown-as-name className="min-w-0 truncate font-medium">{me}</span></>
          : <span>Not anyone in People yet</span>}
        <Button variant="ghost" size="sm" data-choose-me className="shrink-0" onClick={(event) => void chooseMe(me, event.currentTarget)}>{me ? 'Change…' : 'Choose who you are…'}</Button>
      </div>
      <label className="flex flex-col gap-1">
        <span className="flex items-baseline justify-between text-body text-foreground">
          About you
          <span data-bio-count className={`text-body tabular-nums ${text.length >= 160 ? 'text-destructive' : 'text-foreground'}`}>{text.length} of 160</span>
        </span>
        <textarea data-your-bio value={text} maxLength={160} rows={2} placeholder="A line about you, if you like: what you read, what you keep"
          onChange={(event) => setText(event.target.value)} onBlur={() => text !== bio && setBio(text.trim())}
          className="block w-full resize-none rounded-md bg-accent/50 px-3 py-2 text-body outline-none [field-sizing:content] placeholder:text-muted-foreground focus:bg-accent" />
      </label>
    </div>
  )
}

function AvatarSample({ look }: { look: 'shapes' | 'initials' }): React.JSX.Element {
  return (
    <span data-preview="avatars" data-avatar-look={look} className="flex h-full items-center justify-center gap-2">
      {['You', 'Seneca', 'Mary Oliver', 'Paul Graham'].map((name) => <Avatar key={name} name={name} size={30} look={look} />)}
    </span>
  )
}

/** A deck and a card in one finish, as Review draws them. */
function FinishSample({ look }: { look: Settings['reviewFinish'] }): React.JSX.Element {
  return (
    <span data-review-finish={look} data-finish-sample={look} className="absolute inset-0 flex items-center justify-center gap-2.5">
      <span className="mf-pile w-9"><span className="mf-pile-room" /><span className="mf-pile-card mf-pile-edge" style={{ '--n': 1 } as React.CSSProperties} /><span className="mf-pile-top mf-metal" /></span>
      <span data-finish-face className="h-9 w-12 rounded-[6px] border" />
    </span>
  )
}

/**
 * "Each day's mood". An Intel Mac before macOS 13 has no language tool for it (main/needs.ts `macos13`; the owner,
 * 11 Dec: "yes but say so"): one quiet line says so, with no switch, and a dot set by hand still counts.
 */
function MoodSetting({ on, set }: { on: boolean; set: (patch: { dayMood: boolean }) => void }): React.JSX.Element {
  const caps = useCaps()
  if (caps && !meets(caps, 'macos13')) return (
    <div data-mac-needs="macos13" data-mac-lacking="">
      <Setting title="Each day's mood" note={`${lacks(caps, 'macos13')}. This Mac cannot read a day's words for its mood; a dot you set yourself still counts.`} keywords="mood feeling journal pattern" />
    </div>
  )
  return (
    <div data-mac-needs="macos13">
      <Setting title="Each day's mood" note="Each day's page is read on this Mac and placed from low to bright. A dot sets your own, which always wins." more="Read on this Mac; nothing leaves it. With Hal AI it adds one word for the feeling; on every other Mac the words are weighed by the Mac's own language tools, a gentler read with no word. The Week and Month pages show a dot a day, and the digest says what stands out once there are 20 days with a mood." keywords="mood feeling journal ai hal pattern">
        <span aria-hidden data-mood-sample className="flex items-center gap-1" style={{ opacity: !on ? 0.35 : 1 }}>
          {MOOD_INK.map((ink, at) => <span key={ink} className="block rounded-full" style={{ width: at === 3 ? 12 : 7, height: at === 3 ? 12 : 7, background: at === 3 ? ink : `color-mix(in oklab, ${ink} 35%, transparent)` }} />)}
        </span>
        <Switch checked={on} onCheckedChange={(dayMood) => set({ dayMood })} aria-label="Each day's mood" />
      </Setting>
    </div>
  )
}

/**
 * Hal AI's read of each week whose summary was never kept, in the digest (wrap-story.tsx DraftWeeks; the owner, 13 Dec:
 * "i do want the ai drafts in digest. we can have a switch to turn it off in the settings"). Only where Hal AI is on this
 * Mac: elsewhere the digest never has them, so there is nothing to turn off and nothing is drawn. Its sample is a digest
 * page: your line, and under it, on, Hal AI's labelled in its quiet panel.
 */
function DigestDraftsSetting({ on, set }: { on: boolean; set: (on: boolean) => void }): React.JSX.Element | null {
  if (!meets(useCaps(), 'ai')) return null
  return (
    <div data-mac-needs="ai">
      <Setting title="Hal AI’s read, in the digest" note="A week whose summary you never kept shows Hal AI’s read of it in the digest, labelled as Hal AI’s, with “Keep it as the summary” beside it."
        more="The same paragraph the Week page shows, written on this Mac from your notes. Off, the digest has only your own words. The Calendar still shows each week’s line, as the Week page does."
        keywords="hal ai digest week summary draft read paragraph wrapped keep calendar">
        <span aria-hidden data-preview="digest-drafts" data-on={on || undefined} className="flex h-9 w-40 flex-col justify-center gap-1 rounded-md border bg-background px-2">
          <span className="block h-[2px] w-[70%] rounded-full bg-foreground/30" />
          <span className={`flex items-center gap-1 rounded-[4px] bg-foreground/[0.05] px-1 text-[0.5294rem] leading-[0.7647rem] text-muted-foreground italic transition-opacity duration-200 ${on ? '' : 'opacity-0'}`}>
            <b className="font-medium not-italic">Hal AI</b> A week of reading…
          </span>
        </span>
        <Switch aria-label="Hal AI’s read, in the digest" checked={on} onCheckedChange={set} />
      </Setting>
    </div>
  )
}

/**
 * Hal AI (Apple Intelligence on this Mac) in Review and the reader: one switch for all three. On a Mac without it (the user, 20 Nov: "let's
 * not even advertise such features"), one quiet line: it is not on this Mac, and what it would add. Nothing else of it
 * is drawn anywhere in the app.
 */
function StudyAiSetting({ on, set }: { on: boolean; set: (on: boolean) => void }): React.JSX.Element {
  const caps = useCaps()
  const has = meets(caps, 'ai')
  if (!has) return (
    <div data-mac-needs="ai" data-mac-lacking="">
      <Setting title="Hal AI" keywords="hal ai apple intelligence"
        note={`Hal AI runs on Apple Intelligence, ${caps?.ai === 'not-ready' ? 'still being set up on this Mac' : 'not on this Mac'}. Where it is on, it checks typed answers by meaning, gives hints, writes cards, names things and finds insights in your notes for the Feed. Without it, the Feed still brings your own lines back.`} />
    </div>
  )
  return (
    <div data-mac-needs="ai">
      <Setting title="Hal AI" note="Runs on this Mac, with Apple Intelligence: it checks typed answers by meaning, gives a hint (H), makes cards from a chapter, names groups and recordings, and finds insights in your notes for the Feed."
        more="Five cards from a chapter, in the reader. A recording is named after its event, or by what was said in its first minutes, its day and time kept after a dot. Nothing is sent anywhere. It only ever suggests: the grade is yours, a hint is never the answer, no card is made until you keep it, and a name is yours to type over, with Undo on its notice. An insight in the Feed is made only from your own notes, names the ones it came from, and becomes a gem only when you keep it."
        keywords="hal ai apple intelligence meaning hint cards chapter typed answer check group name recording meeting name foundation model insights feed connect stretch surprise"
        below={on && <RecordingNames on />}>
        <Switch aria-label="Hal AI" checked={on} onCheckedChange={set} />
      </Setting>
    </div>
  )
}

/**
 * “Suggest a genre for books” (main/reading-genres.ts), beside Hal AI's own switch: Hal AI guesses a genre for each book
 * with none, shown on the Books page as its guess, never as the person's. On to start (the owner, 16 Dec). Paired, as
 * “Suggest names for long notes” is with “Name long notes for me”, with “Set the genre for me” (off to start): the guess
 * written as the book's genre itself, marked as set by Hal AI, never over one the person gave. Mac only, and only where
 * Hal AI is on this Mac: anywhere else nothing of it is drawn. Each sample is a book's details row as it would show.
 */
function GenreSetting({ on, set, forMe, setForMe }: { on: boolean; set: (on: boolean) => void; forMe: boolean; setForMe: (on: boolean) => void }): React.JSX.Element | null {
  if (!meets(useCaps(), 'ai') || !isMac()) return null
  return (
    <div data-mac-needs="ai">
      <Setting title="Suggest a genre for books" note="A book with no genre of its own gets Hal AI’s guess in its details on the Books page, for you to use or put aside."
        more="Read on this Mac from the book’s title, author and first pages; nothing is sent anywhere. Each book is asked about once. Unless “Set the genre for me” is on, a guess is never your genre until you press “Use it”. When three or more books share a guess, the Books page offers to make them a collection, once."
        keywords="genre books suggest guess hal ai apple intelligence collection shelf reading library">
        <span aria-hidden data-preview="genre-guess" className="flex h-9 w-40 items-center gap-1.5 rounded-md border bg-background px-2">
          <span className="text-[0.5294rem] text-muted-foreground">Genre</span>
          <span className={`flex min-w-0 items-baseline gap-1 rounded-[4px] bg-foreground/[0.05] px-1 py-0.5 text-[0.5294rem] leading-[0.7647rem] transition-opacity duration-200 ${on ? '' : 'opacity-0'}`}>
            <b className="font-medium text-muted-foreground">Suggested</b><span className="truncate italic text-(--mf-muted-strong)">Gothic novel</span>
          </span>
        </span>
        <Switch aria-label="Suggest a genre for books" checked={on} onCheckedChange={set} />
      </Setting>
      <Setting title="Set the genre for me" note="A book or document with no genre gets Hal AI’s genre as its own, marked as set by Hal AI. One you gave is never changed."
        more="Guesses already waiting are taken too. On the Books page each genre is a filter. To take one back, press “Not this” in the book’s details; that book is not asked about again."
        keywords="genre books set auto automatic hal ai apple intelligence filter shelf reading library document pdf">
        <span aria-hidden data-preview="genre-set" className="flex h-9 w-40 items-center gap-1.5 rounded-md border bg-background px-2">
          <span className="text-[0.5294rem] text-muted-foreground">Genre</span>
          <span className={`flex min-w-0 items-baseline gap-1 rounded-[4px] px-1 py-0.5 text-[0.5294rem] leading-[0.7647rem] transition-colors duration-200 ${forMe ? 'bg-foreground/[0.05]' : ''}`}>
            {forMe ? <><b className="shrink-0 font-medium text-muted-foreground">Set by Hal AI</b><span className="truncate italic text-(--mf-muted-strong)">Gothic novel</span></> : <span className="text-muted-foreground">Add a genre</span>}
          </span>
        </span>
        <Switch aria-label="Set the genre for me" checked={forMe} onCheckedChange={setForMe} />
      </Setting>
    </div>
  )
}

/**
 * Haligtree as what a Markdown file opens in on a double-click in Finder. One press asks the Mac; after that it
 * says so, and how to give it back to another app (Finder's Get Info), since the Mac keeps one default per kind.
 */
function MarkdownDefault(): React.JSX.Element {
  const [mine, setMine] = useState<boolean | null>(null)
  useEffect(() => void call<boolean>('markdown-default').then(setMine), [])
  const make = (): void => void call<boolean>('markdown-default:set').then((ok) => (setMine(ok), ok ? chime('noted') : refuse('The Mac would not change it. In Finder, pick a .md file, Get Info, then “Open with” and “Change All…”.')))
  return (
    <Setting title="Open Markdown files here" note="A .md file double-clicked in Finder opens in Haligtree, as a note you can keep." more="To give them back to another app: pick a .md file in Finder, Get Info, “Open with”, then “Change All…”." keywords="markdown md default app open with finder double click">
      {mine ? <span data-markdown-default="on" className="text-control text-muted-foreground">Haligtree opens them</span>
        : <Button size="sm" variant="outline" className="h-8 cursor-pointer px-3" data-markdown-default="off" disabled={mine === null} onClick={make}>Make Haligtree the default</Button>}
    </Setting>
  )
}

/**
 * The session's sounds: the clocks as chips, side by side; the cinematic ones folded into one more chip, "Cinematic ⌄",
 * that names the one chosen. Its menu stays open as you pick, so you can hear one after another; Esc or a click away
 * closes it.
 */
function SessionSounds({ chosen, pick }: { chosen: TickSound; pick: (sound: TickSound) => void }): React.JSX.Element {
  const clocks = TICKS.filter((one) => one.kind === 'clock')
  const cinematic = TICKS.filter((one) => one.kind === 'cinematic')
  const picked = cinematic.find((one) => one.id === chosen)
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
      <Chips options={clocks} on={(id) => id === chosen} pick={(id) => pick(id as TickSound)} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" data-session-cinematic aria-pressed={Boolean(picked)}
            className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs transition-colors duration-80 ${picked ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
            {picked?.label ?? 'Cinematic'}
            <ChevronDown aria-hidden className="size-3 opacity-70" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-52">
          {cinematic.map((one) => (
            <DropdownMenuItem key={one.id} data-session-sound={one.id} onSelect={(event) => (event.preventDefault(), pick(one.id))}>
              <span className="min-w-0 flex-1 truncate">{one.label}</span>
              {one.id === chosen && <Check aria-hidden className="size-3.5 shrink-0" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** "Page tabs" shown as itself: three small tabs in each look, the first chosen. */
function TabLookSample({ look }: { look: 'plain' | 'boxed' }): React.JSX.Element {
  return (
    <span aria-hidden className={cn('flex items-center gap-0.5 text-[0.625rem]', look === 'boxed' ? 'rounded-md border border-foreground/10 bg-accent/40 p-0.5' : 'pl-1.5')}>
      {/* Plain: the last word's own room is empty, so the same room before the lit first one keeps the drawing centred. */}
      {['Day', 'Week', 'Month'].map((word, n) => (
        <span key={word} className={cn('px-1.5 py-0.5', look === 'boxed' ? 'rounded' : 'rounded-full', n === 0 ? (look === 'boxed' ? 'border border-foreground/15 bg-background text-foreground shadow-sm' : 'bg-accent text-foreground') : 'text-muted-foreground')}>{word}</span>
      ))}
    </span>
  )
}

/**
 * "Saved pages' pictures": the room the pictures kept with pages read in the reader take, and clearing them. Each
 * cleared picture leaves a quiet line in its place, and the page brings its pictures back the next time it is read
 * online. Pictures a note also uses stay; the rest go to the Bin.
 */
function SavedPagePictures(): React.JSX.Element {
  const [room, setRoom] = useState<{ pages: number; pictures: number; bytes: number } | null>(null)
  const [clearing, setClearing] = useState(false)
  const read = (): void => void call<{ pages: number; pictures: number; bytes: number }>('web:pictures').then(setRoom, () => setRoom(null))
  useEffect(read, [])
  const mb = (bytes: number): string => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`)
  const clear = async (): Promise<void> => {
    setClearing(true)
    const done = await call<{ pages: number; pictures: number; bytes: number }>('web:pictures:clear').catch(() => null)
    setClearing(false)
    read()
    if (!done) return toast('The pictures could not be cleared', undefined, 'error')
    chime('away')
    toast(done.pictures ? `${plural(done.pictures, 'picture')} moved to the Bin, ${mb(done.bytes)} freed. Each page brings its pictures back when read again online` : 'Cleared from the pages. The pictures are still used by your notes, so they stay')
  }
  return (
    <Setting title="Saved pages’ pictures" note={room?.pictures ? `${plural(room.pictures, 'picture')} kept with ${plural(room.pages, 'saved page')}, ${mb(room.bytes)}.` : `Pages read in the reader keep their pictures here, to read offline.${room ? ' None are kept yet, so there is nothing to clear.' : ''}`}
      more="Cleared, each picture leaves a quiet line in its place, and the page brings its pictures back the next time you read it online. A picture a note also uses stays. The rest go to the Bin, never deleted outright."
      keywords="clear saved pages pictures images reader articles web space disk offline fandom wiki">
      <Button variant="outline" size="sm" disabled={!room?.pictures || clearing} onClick={() => void clear()}>{clearing ? 'Clearing…' : 'Clear'}</Button>
    </Setting>
  )
}

/**
 * “Make pictures smaller” (main/smaller-pictures.ts, item 313): pictures pasted before new ones were kept as WebP,
 * turned now, only when asked. The row says first how many and about how much it saves; a backup is made before
 * anything changes, and the notice's Undo (or the row's “Put them back”) brings the PNGs back from it.
 */
function SmallerPictures(): React.JSX.Element {
  const [room, setRoom] = useState<{ count: number; bytes: number; saves: number; undo: boolean } | null>(null)
  const [working, setWorking] = useState<'measuring' | 'turning' | 'undoing' | null>('measuring')
  const read = (): void => void haligtree.smallerMeasure().then(setRoom, () => setRoom(null)).finally(() => setWorking(null))
  useEffect(read, [])
  const mb = (bytes: number): string => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${Math.round(bytes / 1e6).toLocaleString()} MB`)
  const undo = async (): Promise<void> => {
    setWorking('undoing')
    const done = await haligtree.smallerUndo().catch((error: unknown) => ({ error: whyFailed(error) }))
    read()
    if ('error' in done) return toast(`The pictures were not put back: ${done.error}`, undefined, 'error')
    chime('done')
    toast(`${plural(done.restored, 'picture')} put back as they were`)
  }
  const run = async (): Promise<void> => {
    setWorking('turning')
    const done = await haligtree.smallerRun().catch((error: unknown) => ({ error: whyFailed(error) }))
    read()
    if ('error' in done) return toast(done.error, undefined, 'error')
    chime('done')
    toast(done.turned ? `${plural(done.turned, 'picture')} made smaller: ${mb(done.before)} is now ${mb(done.after)}` : 'Nothing was made smaller: every picture is as small as it gets', done.turned ? () => void undo() : undefined)
  }
  const note = !room
    ? 'Pictures you pasted before are kept as PNG. New ones are kept as WebP, about a fifth the size.'
    : room.count
      ? `${plural(room.count, 'picture')} kept as PNG, ${mb(room.bytes)}. **Made smaller, they save about ${mb(room.saves)}.**`
      : 'Every picture is already kept small.'
  return (
    <Setting title="Make pictures smaller" note={note}
      more="A backup of the book is made first. Each picture is kept as WebP, which looks the same, and every note that shows it still does. Undo puts the old ones back from the backup."
      keywords="smaller pictures images webp png compress space disk shrink size">
      <span className="flex gap-2">
        {room?.undo && <Button variant="ghost" size="sm" disabled={!!working} onClick={() => void undo()}>{working === 'undoing' ? 'Putting back…' : 'Put them back'}</Button>}
        <Button variant="outline" size="sm" data-smaller-pictures disabled={!room?.count || !!working} onClick={() => void run()}>{working === 'turning' ? 'Making smaller…' : working === 'measuring' ? 'Measuring…' : 'Make smaller'}</Button>
      </span>
    </Setting>
  )
}

