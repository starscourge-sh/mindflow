import { chime, step } from '@/lib/sound'
import { openItems } from '@/lib/open-ways'
import { toggleSideTag } from '@/lib/side-tags'
import { TagColourPick } from './tag-colour-pick'
import { ReadsIn } from '@/lib/reads-in'
import { useLayoutEffect, useMemo, useState } from 'react'
import { Count, toast, VirtualList, quietly, undoably } from './ui'
import { RowMenu } from './row-menu'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'

const COLORS = ['gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const
/** Where a tag's tasks land: no date (the default), or that many days from today. */
const LANDS = [
  { id: 'none', label: 'No date', said: 'with no date' },
  { id: '0', label: 'Today', said: 'in Today' },
  { id: '1', label: 'Tomorrow', said: 'tomorrow' },
  { id: '7', label: 'In a week', said: 'a week from the day' }
] as const

import { NO_TASKS, unloaded, useLive, haligtree, type Pin, type Task, type TagRead } from '@/lib/haligtree'
import { taskName, useEvery } from '@/lib/tasks'
import { tagHolds } from '@/lib/tag-picks'
import { useHere } from '@/lib/split'
import { usePickMixed } from './pick-mixed'
import { PICKED } from './row-shape'
import { runAt } from '@/lib/picked-run'
import { sideMenu, useFullMenu } from './side-menu'
import { useTaskNow } from './tasks-view'
import { DOT_IN_MARGIN, SessionDot, SpentTip, useTaskTime } from './task-time'
import { useOpened, useStepped } from '@/lib/nav'
import { typeSaid } from '@/lib/capture-links'
import { Kbd, Page, Tags, useListKeys } from './ui'
import { recordMeeting } from '@/lib/meeting'
import { Tip } from '@/components/haligtree/ui'
import { DatePicker } from './date-picker'
import { INPUT_FRAME, TagEntry } from './hash-field'
import { Readiness } from './review-view'
import { openApart } from '@/lib/apart'
import { Entry, TagStream, prefetchTag, renameTag, tagLines, useLiveFor } from './tag-read'
import { useMadeDecks } from './decks'
import { DeckSettings } from './deck-shelf'
import { tagTint } from './tag-icon'
import { BookOpen, EyeOff, Star, SquareCheck } from 'lucide-react'
import { ago, dayMonth, num } from '../../../../main/dates'
import { TAG_DOES } from '../capture-kinds/kind-fields'
import { signOf } from '../capture-kinds/capture-kind-picker'
import { Blurt } from './study'
import { PractiseTag } from './learn-mode'
import { LANGUAGES, preview } from '@/lib/read-aloud'
import { Chips, Display, useView } from './display'
import { EXAMPLE, exampleTags } from '@/lib/examples'
import { ListSearch } from './note-list'
import { tagFound } from '../../../../main/tag-words'
import { Example } from './example'
import { ArrowLeft, Gem, ListTodo } from '@/components/ui/icons'
import { quoted } from '../../../../main/clip'
import { Swatch } from './dot'

const ICON = { nugget: Gem, task: ListTodo }

/** The orders Tags offers: what someone comes to the page to see. */
const ORDERS = [
  { id: 'count', label: 'Most used', tip: 'The tags you write most, first' },
  { id: 'recent', label: 'Lately', tip: 'The tags you wrote into most recently, first' },
  { id: 'name', label: 'A to Z' }
] as const
type Order = (typeof ORDERS)[number]['id']
/** How wide the list must be to take two tags side by side, each keeping its name, its mark and its counts. */
const TWO_UP = 560

/** What a tag does, if anything: an icon and a word for its row, and a line for its tooltip. */
const does = (tag: string, action: boolean): { icon: typeof EyeOff; short: string; long: string } | null =>
  TAG_DOES[tag] ? { icon: tag === 'bit' ? EyeOff : BookOpen, short: tag === 'bit' ? 'Private' : 'Book', long: TAG_DOES[tag] }
    : action ? { icon: SquareCheck, short: 'Makes a task', long: 'Makes a task: anything tagged with it goes to your tasks' } : null

/** What a tag does, as a small mark in the tag's own colour beside its name, its words in the tip. */
function DoesChip({ tag, color, action }: { tag: string; color?: string | null; action: boolean }): React.JSX.Element | null {
  const what = does(tag, action)
  if (!what) return null
  const tint = tagTint(tag, color)
  const Icon = what.icon
  return (
    <Tip label={what.long}>
      <span data-does={what.short} role="img" aria-label={what.long} className="grid size-5 shrink-0 place-items-center rounded-full"
        style={{ color: tint, background: `color-mix(in oklab, ${tint} 13%, transparent)` }}>
        <Icon className="size-3" strokeWidth={2.2} />
      </span>
    </Tip>
  )
}

/**
 * Every `#tag` in use, with how often: the retrospective index the plan asks
 * for, kept from the words themselves so it can never disagree with them. How
 * often a tag comes up is shown, never acted on: no threshold, no nagging.
 */
/** Made-up calls and lectures for the first look at #meeting: what a recorded one leaves, its words and who said them. */
const exampleCalls = (): TagRead[] => {
  const call = (n: number, daysAgo: number, body: string): TagRead => {
    const at = new Date(Date.now() - daysAgo * 86400000).toISOString()
    return { id: `${EXAMPLE}call-${n}`, type: 'capture', kind: 'note', status: 'open', title: '', label: body.split('\n')[0], body, private: false, at, changed: at, tags: ['meeting'], later: false, maybe: false, gem: false }
  }
  return [
    call(1, 1, 'Lecture: Vasari’s Lives, week 3\nDr. Hale: Vasari starts everything with Giotto so Florence can own the story. Me: is he fair to Siena and Duccio?\nTo take away: read the Life of Duccio before Thursday.'),
    call(2, 3, 'Call with Maya about the Frankenstein reading group\nMaya: start with the 1818 text, not the 1831 one, the creature is kinder in it. She takes the letters, I take chapters 1 to 5.\nNext call on Sunday.'),
    call(3, 6, 'Hamlet seminar, Act 3\nDr. Okafor: the play within the play is Hamlet writing his own proof. Question for next week: does Claudius ever see the dumb show?')
  ]
}

export function TagsView({ onOpen, focus }: { onOpen: (type: string, id: string) => void; focus?: string }): React.JSX.Element {
  const real = useLive(haligtree.tags, [] as Awaited<ReturnType<typeof haligtree.tags>>)
  const sideSaved = useLive(haligtree.settings, null)?.sideTags
  const decks = useMadeDecks()
  // No tags yet: a few made-up ones show what the list holds, dimmed and out of reach.
  const example = !unloaded(real) && !real.length
  const examples = useMemo(exampleTags, [])
  const tags = example ? examples : real
  const [chosen, setChosen] = useState<string | null>(focus ?? null)
  // A tag opens to be read; looking after it (colour, alias, exam date) is the other tab.
  const [tab, setTab] = useState<'read' | 'manage'>('read')
  // A blurt on the open tag: a blank page in place of its notes, until done.
  const [blurting, setBlurting] = useState<string | null>(null)
  // Its cards gone through without counting, in place of its notes.
  const [practising, setPractising] = useState<string | null>(null)
  // A tag picked is a step Back returns from, and so is Read or Manage: ⌘[ from Manage comes back to Read.
  useOpened(chosen ?? undefined, focus, setChosen, () => setChosen(null))
  useStepped(tab, setTab)
  // The open tag's notes, for Manage; never the tag before's while the next is read.
  const loaded = useLiveFor(chosen ?? '', () => (chosen ? haligtree.tag(chosen) : Promise.resolve([]))).value
  const items = loaded ?? []
  // Manage's rows answer as every list does: the row's own menu, ⇧-click, x, ⌘A, ⌫ to the Bin, Esc.
  // Maybe's with them: one waiting there had no menu of its own among a tag's rows.
  const allTasks = useEvery(useLive(haligtree.tasks, [] as Task[]))
  const pins = useLive(haligtree.pins, [] as Pin[])
  const fullMenu = useFullMenu()
  const taskNow = useTaskNow()
  // The time on the tasks a tag holds and the session running on one (task-time.tsx).
  const taskTime = useTaskTime()
  const managing = !!chosen && tab !== 'read'
  const several = usePickMixed(managing ? items.map((item) => ({ type: item.type, id: item.id, title: item.title, private: item.private, status: item.type === 'task' ? allTasks.find((task) => task.id === item.id)?.status : undefined })) : [], { here: useHere(), keys: managing })
  // A long list can be narrowed by typing: inside words and across hyphens.
  const [query, setQuery] = useState('')
  // In the order you come for: the biggest, the ones written into lately, or by name. Kept for next time.
  // Its order is chosen where every list's is, "Sort:" on the page's top line (Display).
  const [view, setView] = useView('tags', { sort: 'count', group: 'none' })
  const order: Order = ORDERS.some((one) => one.id === view.sort) ? view.sort as Order : 'count'
  const found = query ? tags.filter((one) => tagFound(one.tag, query)) : tags
  const topics = order === 'count' ? found : [...found].sort(order === 'name' ? (a, b) => a.tag.localeCompare(b.tag) : (a, b) => (b.last ?? '').localeCompare(a.last ?? '') || b.count - a.count)
  // Two side by side where the page is wide enough, as Sources lays its short rows; one under another beside an open tag or on a phone.
  const [wide, setWide] = useState(0)
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  useLayoutEffect(() => {
    if (!box) return
    const fit = (): void => setWide(box.clientWidth)
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(box)
    return () => watch.disconnect()
  }, [box])
  const across = !chosen && wide >= TWO_UP ? 2 : 1
  const lines = useMemo(() => Array.from({ length: Math.ceil(topics.length / across) }, (_, at) => topics.slice(at * across, at * across + across)), [topics, across])
  // A tag open to read has the keys for its own notes (↑ ↓ ↵, tag-read.tsx); the list of tags is clicked meanwhile.
  const [cursor, setCursor] = useListKeys(example ? 0 : topics.length, { onOpen: (index) => setChosen(topics[index].tag), across, enabled: !(chosen && tab === 'read') })
  const speaking = useLive(haligtree.tagSpeak, {} as Record<string, string>, [], NO_TASKS)
  // The deck's own settings sheet, opened from the Manage tab's link, beside it.
  const [deckSheet, setDeckSheet] = useState<HTMLElement | null>(null)
  const study = useLive(haligtree.tagStudy, { sides: {}, timer: {}, place: {}, typed: {}, newPerDay: {}, retention: {} } as Awaited<ReturnType<typeof haligtree.tagStudy>>, [], NO_TASKS)
  const current = tags.find((one) => one.tag === chosen)
  // How ready each tag with an exam date is, for the open tag's bar.
  const exams = useLive(haligtree.exams, [] as Awaited<ReturnType<typeof haligtree.exams>>)
  const exam = exams.find((one) => one.tag === chosen)
  // An exam date set, moved or cleared, with the way back.
  const examOn = (tag: string, at: string | null, was: string | null): void => {
    if (at) chime('pin')
    void haligtree.setTag(tag, { examAt: at }).then(() =>
      toast(at ? `#${tag}: review now paces it to be ready by ${dayMonth(at)}` : `#${tag} has no exam date now`,
        () => void haligtree.setTag(tag, { examAt: was }).then(() => chime('undo'))))
  }

  return (
    // The list of tags and the tag open beside it come in together, once both are read (lib/reads-in.tsx).
    <ReadsIn className="contents">
      {/* With a tag open, the list narrows to a column and the tag takes the rest. */}
      {/* Narrow, the tag being read takes the whole page; the list is a step back. */}
      <div className={chosen ? 'hidden w-72 shrink-0 border-r @[56rem]/page:flex' : 'contents'}>
      {/* Find and Sort on the top line, where Gems, Sources and every other list keep them; they sat in the page's body here (3 Dec). */}
      <Page title="Tags" count={example ? undefined : found.length} unit={['tag', 'tags']}
        search={!example && tags.length > 12 && (
          <ListSearch fold value={query} placeholder="Find a tag" className="w-40"
            onChange={(to) => (setQuery(to), setCursor(to ? 0 : -1))}
            onStep={(by) => setCursor(Math.max(0, Math.min(topics.length - 1, cursor + by * across)))}
            onDone={() => topics[Math.max(0, cursor)] && setChosen(topics[Math.max(0, cursor)].tag)} />
        )}
        actions={!example && tags.length > 1 ? <Display view={view} onChange={setView} facets={[]} count={tags.length} sorts={ORDERS.map((one) => ({ id: one.id, label: one.label, hint: 'tip' in one ? one.tip : undefined }))} /> : undefined}>
        {/* The tags that do something, said before you need them: they work from the first time you write one. */}
        {!chosen && (
          <p className="mx-5 mb-2 text-control text-muted-foreground">
            <strong className="text-foreground">Some tags do something.</strong> #bit keeps a note private; #book adds a reading status and a rating; one marked <SquareCheck role="img" aria-label="with a tick" className="inline size-3.5 -translate-y-px" /> makes a task.
          </p>
        )}
        {topics.length ? (
          <Example on={example} tryIt={<><strong>write a #word anywhere in a note, a gem or a task.</strong> It shows up here, counted, with a page of its own.</>}>
          <div ref={setBox} data-tags-list={across} className="mx-3 mb-2">
          <VirtualList items={lines} keyOf={(line) => line.map((one) => one.tag).join(' ')} holds={(line, id) => line.some((one) => one.tag === id)} cursor={cursor < 0 ? -1 : Math.floor(cursor / across)} estimate={36}>
            {(line, row) => (
              <div className={across > 1 ? 'grid grid-cols-2 gap-x-6' : undefined}>
              {line.map(({ tag, count, maybe, later, color, examAt, action, recent, last }, at) => {
                const index = row * across + at
                return (
              <RowMenu key={tag} items={() => tagLines(tag, {
                onNow: (now) => chosen === tag && setChosen(now), saved: sideSaved, all: real.map((one) => one.tag), color: color ?? null, decks,
                // The date itself is picked in the open tag's bar.
                exam: examAt ? { label: 'Clear the exam date', run: () => examOn(tag, null, examAt) } : { label: 'Set an exam date…', run: () => setChosen(tag) }
              })}>
              <button
                type="button"
                data-row
                data-tag-row={tag}
                data-cursor={index === cursor || undefined}
                onClick={() => setChosen(tag)}
                onPointerEnter={() => prefetchTag(tag)}
                className={`group/tagrow relative isolate flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent/50 ${chosen === tag ? 'bg-accent' : index === cursor ? 'bg-accent/50' : ''}`}
              >
                <TagColourPick tag={tag} color={color} />
                {/* A tag that does something wears its mark beside its name, in its own colour, its words in the tip. */}
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="min-w-0 truncate">{tag}</span>
                  <DoesChip tag={tag} color={color} action={!!action} />
                </span>
                {/* Growing: how many of it came in the last 30 days, when that is not all of it (a tag all new says nothing
                    by it); else, in "Lately", when it was last written. */}
                {!chosen && (recent > 0 && recent < count ? <span data-tag-recent className="shrink-0 text-xs text-muted-foreground tabular-nums">+{num(recent)} this month</span>
                  : order === 'recent' && last ? <span className="shrink-0 text-xs text-muted-foreground">{ago(last)}</span> : null)}
                {/* A star, on pointing, to star it (kept in the sidebar); a starred one keeps it filled. */}
                {!example && (() => {
                  const fav = (sideSaved ?? []).includes(tag)
                  // Reached by Tab too, shown while it or its row has the keys; Enter or Space stars it, not the row under it.
                  return (
                    <Tip label={fav ? 'Unstar this tag' : 'Star this tag, in the sidebar'}>
                      <span role="button" tabIndex={0} aria-label={fav ? `Unstar #${tag}` : `Star #${tag}, in the sidebar`} aria-pressed={fav} data-tag-fav={tag}
                        onClick={(event) => (event.stopPropagation(), void toggleSideTag(tag, real.map((one) => one.tag)))}
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter' && event.key !== ' ') return
                          event.preventDefault()
                          event.stopPropagation()
                          void toggleSideTag(tag, real.map((one) => one.tag))
                        }}
                        className={`flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-[opacity,color,scale] duration-80 hover:text-foreground focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 active:scale-[0.9] ${fav ? '' : 'opacity-0 group-hover/tagrow:opacity-100 group-focus-visible/tagrow:opacity-100 focus-visible:opacity-100'}`}>
                        <Star className={`size-3.5 ${fav ? 'fill-current' : ''}`} />
                      </span>
                    </Tip>
                  )
                })()}
                {/* Nothing live: what waits in Maybe, or that all it holds is done, never a bare 0 (22 Dec, after Start fresh). */}
                {!count && (maybe || later) ? <span data-tag-count className="shrink-0 text-xs text-muted-foreground tabular-nums">{tagHolds({ count, maybe, later })}</span>
                  : <span data-tag-count className="min-w-8 shrink-0 text-right text-sm font-semibold text-foreground tabular-nums"><Count n={count} /></span>}
              </button>
              </RowMenu>
                )
              })}
              </div>
            )}
          </VirtualList>
          </div>
          </Example>
        ) : unloaded(tags) || !query ? null : (
          // With no tags at all, the made-up ones above stand in (Example), so the only list left empty is a search.
          <p className="mx-5 my-4 text-control text-muted-foreground">No tag has {quoted(query, 80)} in it.</p>
        )}
      </Page>
      </div>
      {chosen && (
        // Reading, the band under it names the tag and counts; the bar keeps only the way back and the tabs.
        // The bar: the way back on a narrow window, and the tag's two tabs on the left, where they stay put. Everything
        // done to the tag lives in the band under it (Study, ⋯), so each action has one home.
        <Page title={tab === 'read' ? 'Tag' : `#${chosen}`} count={tab === 'read' ? undefined : current?.count ?? items.length} unit={['note', 'notes']} lead={
          <div data-list-tabs className="flex shrink-0 items-center gap-1" style={{ marginLeft: 'calc(var(--list-edge) - var(--list-ink))' }}>
            <Tip label="All tags">
              <Button variant="ghost" size="icon-sm" aria-label="All tags" className="cursor-pointer @[56rem]/page:hidden" onClick={() => (chime('tap'), setChosen(null))}><ArrowLeft className="size-3.5" /></Button>
            </Tip>
            <Chips className="shrink-0" options={[{ id: 'read', label: 'Read', tip: 'Its notes, to read' }, { id: 'manage', label: 'Manage', tip: 'Its colour, alias, exam date and how Review treats its cards; its notes as rows to tidy' }]}
              on={(id) => id === tab && !blurting && !practising} pick={(id) => (setBlurting(null), setPractising(null), setTab(id as 'read' | 'manage'))} />
          </div>
        }>
          {practising === chosen ? <PractiseTag key={chosen} tag={chosen} onClose={() => (chime('fold'), setPractising(null))} /> : blurting === chosen ? <Blurt key={chosen} tag={chosen} onClose={() => (chime('fold'), setBlurting(null))} /> : tab === 'read' && chosen === 'meeting' && loaded && !loaded.length ? (
            // Calls and lectures are every note tagged #recording: before the first, what they are for and the way to make one.
            // Made-up ones, drawn as the tag's own stream draws its notes, so a first look shows what a recorded call leaves behind.
            <Example acts={[{ label: 'New recording', run: () => void recordMeeting(), attrs: { 'data-meeting-first': '' } }]} tryIt={<><strong>record a call or a lecture, in an app, the browser or the room.</strong> The words land here as they are said, with who said what. It stays on this Mac. <Kbd>⌃⌥⌘M</Kbd> from anywhere.</>}>
              <div className="px-[var(--list-ink)]">
                <div className="list-edge list-ink">
                  {exampleCalls().map((item) => <Entry key={item.id} tag="meeting" item={item} ahead onOpen={() => undefined} picked={false} onPick={() => false} menu={() => []} differs={{ tags: [], kind: false }} />)}
                </div>
              </div>
            </Example>
          ) : tab === 'read' ? <TagStream key={chosen} tag={chosen} color={current?.color} onOpen={onOpen} onTag={setChosen} onStudy={(how) => how === 'review' ? onOpen('study', chosen) : how === 'blurt' ? (setPractising(null), setBlurting(chosen)) : (setBlurting(null), setPractising(chosen))} /> : (<>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-5 pb-3">
            {/* A colour, and whether writing this tag makes a task, the way
                #bug does. Labels, not kinds: a colour and one behaviour. */}
            <span className="flex items-center gap-0.5">
              {COLORS.map((one, index) => (
                <Tip key={one} label={one}>
                <button
                  type="button"
                
                  // Each colour its own note, like the themes; picking lands with the chord.
                  onMouseEnter={() => step(index)}
                  // Picked again, the colour comes off: a tag can go back to plain.
                  onClick={() => { const was = current?.color ?? null; const next = was === one ? null : one; void undoably(haligtree.setTag(chosen, { color: next }), () => void haligtree.setTag(chosen, { color: was })).then(() => chime('settled')) }}
                  className="grid size-6 cursor-pointer place-items-center rounded-md transition-colors hover:bg-accent"
                >
                  <Swatch color={`var(--tt-color-text-${one})`} on={current?.color === one} />
                </button>
                </Tip>
              ))}
            </span>
            {/* The switch and the day its tasks land on, one unit that wraps whole: the day never strays from the switch it belongs to. */}
            <span data-tag-becomes className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <label className="flex items-center gap-1.5 text-xs">
              <Switch checked={!!current?.action} onCheckedChange={(action) => void undoably(haligtree.setTag(chosen, { action }), () => void haligtree.setTag(chosen, { action: !action }))} />
              <span className="whitespace-nowrap">Tagged notes become tasks</span>
            </label>
            {/* Where those tasks land: no date (as always), or a day from now. A date written with it wins. */}
            {current?.action && (
              <span data-tag-lands className="flex items-center gap-1.5 text-xs">
                <span className="whitespace-nowrap font-medium text-foreground">dated:</span>
                <Chips options={LANDS.map(({ id, label }) => ({ id, label }))}
                  on={(id) => id === (('lands' in current ? current.lands : null) ?? 'none')}
                  pick={(id) => { const was = (('lands' in current ? current.lands : null) ?? null) as string | null; void undoably(haligtree.setTag(chosen, { lands: id === 'none' ? null : id }), () => void haligtree.setTag(chosen, { lands: was })).then(() => chime('settled')) }} />
              </span>
            )}
            </span>
            {TAG_DOES[chosen] && <span className="text-xs text-muted-foreground">#{chosen}: {TAG_DOES[chosen]}</span>}
            {/* An exam or deadline: everything with this tag is paced to be ready by then. */}
            <DatePicker key={`exam-${chosen}`} value={current?.examAt ?? null} placeholder="Exam date" onChange={(at) => examOn(chosen, at, current?.examAt ?? null)} />
            {/* How Review treats its cards: learning new ones, keeping what you know, or resting all of it. */}
            <span data-tag-priority className="flex items-center gap-1.5 text-xs">
              {/* Named, so the three read as what Review does with its cards, not as a state of the tag. */}
              <span className="whitespace-nowrap font-medium text-foreground">In Review:</span>
              <Chips options={[
                { id: 'learning', label: 'Learning', tip: 'New cards with this tag start in Review, a few a day' },
                { id: 'maintaining', label: 'Maintaining', tip: 'Cards you have started keep coming back; no new ones start' },
                { id: 'paused', label: 'Paused', tip: 'None of its cards come up in Review until you choose again' }
              ]}
                on={(id) => id === ((current && 'priority' in current ? current.priority : null) ?? 'learning')}
                pick={(id) => { const was = (current && 'priority' in current ? current.priority : null) ?? null; void haligtree.setTag(chosen, { priority: id === 'learning' ? null : (id as 'maintaining' | 'paused') }).then(() =>
                  (chime('settled'), quietly(() => void haligtree.setTag(chosen, { priority: was as 'maintaining' | 'paused' | null }))))}} />
            </span>
            {/* Its answers read aloud as they show in Review, by the Mac's own voice for the language: choosing one says a line in it. */}
            <span data-tag-speak className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="whitespace-nowrap font-medium text-foreground">Read the back aloud:</span>
              <Chips options={LANGUAGES} on={(id) => id === (speaking[chosen] ?? '')}
                pick={(id) => { const was = speaking[chosen] ?? null; void undoably(haligtree.setTag(chosen, { speak: id || null }), () => void haligtree.setTag(chosen, { speak: was })).then(() => void (id && preview(id))) }} />
            </span>
            {/* Its new cards a day, how much to remember, its timer and typed answers: the deck's own settings, the one place
                they are set (Review › Decks has the same sheet on the deck's ⋯). */}
            <button type="button" data-tag-deck-settings onClick={(event) => (chime('open'), setDeckSheet(event.currentTarget))}
              className="cursor-pointer rounded-sm text-xs font-medium text-primary underline-offset-2 hover:underline">Deck settings…</button>
            {deckSheet && <DeckSettings key={chosen} tag={chosen} name={`#${chosen}`} at={deckSheet} study={study} onClose={() => setDeckSheet(null)} />}
            {/* An alias: this tag counts as another without the words changing. */}
            <TagEntry
              key={`alias-${chosen}`}
              placeholder="counts as…"
              aria-label="Counts as another tag"
              className={`${INPUT_FRAME} h-8 w-32 text-control`}
              onEnter={(to) => {
                const was = ((current && 'aliasOf' in current ? current.aliasOf : null) as string | null | undefined) ?? null
                const self = chosen
                void haligtree.setTag(chosen, { aliasOf: to || null }).then(() => {
                  toast(to ? `#${chosen} now counts as #${to}` : `#${chosen} counts as itself again`, () => void haligtree.setTag(self, { aliasOf: was }).then(() => setChosen(self)))
                  if (to) setChosen(to)
                })
              }}
            />
            {/* Rename everywhere at once; renaming onto a tag that exists merges them. */}
            <TagEntry
              key={chosen}
              placeholder="rename or merge into…"
              aria-label="Rename or merge into"
              className={`${INPUT_FRAME} h-8 w-44 text-control`}
              onEnter={(to) => void (to && renameTag(chosen, setChosen, to))}
            />
            </div>
          {exam && <div className="border-b px-5 py-3"><Readiness exam={exam} named={false} /></div>}
          {several.bar && <div data-pick-bar className="flex min-h-11 items-center border-b px-5 py-1.5">{several.bar}</div>}
          <VirtualList items={items} keyOf={(item) => `${item.type}-${item.id}`} estimate={36} className="mx-3 mb-2">
            {(item, at) => {
              const Icon = ICON[item.type as keyof typeof ICON] ?? signOf(item.type, item.kind, item.id)
              const task = item.type === 'task' ? allTasks.find((one) => one.id === item.id) : undefined
              // The shared title: words without tags, then the other tags small and coloured (this tag goes without saying).
              const name = taskName(item.title)
              return (
                <RowMenu items={() => several.menu(item) ?? [...(item.type === 'task' && !task ? openItems(item.type, item.id) : fullMenu(item.type, item.id, () => onOpen(item.type, item.id)) ?? sideMenu(item.type, item.id, name.text, { onOpen, pinned: pins.some((one) => one.id === item.id), task, now: taskNow })), ...several.rowItems(item)]}>
                <button
                  type="button"
                  data-pick={`${item.type}:${item.id}`}
                  data-picked={several.picked(item) || undefined}
                  data-run={runAt(items, at, several.picked)}
                  // ⌘-click and ⇧-click pick as Finder does; ⌥⌘-click: a note in a window of its own; a task opens where tasks live.
                  onClick={(event) => (event.metaKey && event.altKey && item.type !== 'task' ? openApart(item.type, item.id) : several.click(event, item) || onOpen(item.type, item.id))}
                  data-private={item.private ? '' : undefined}
                  className={`relative flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent/60 ${several.picked(item) ? PICKED : ''}`}
                >
                  {/* A task in a focus session: the dot in the page's margin; its time in its name's tip, the row being one line. */}
                  {item.type === 'task' && <SessionDot id={item.id} time={taskTime} className={`${DOT_IN_MARGIN} inset-y-0`} />}
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="flex min-w-0 flex-1 items-center gap-1.5">
                    {item.type === 'task'
                      ? <SpentTip task={{ id: item.id, estimate: task?.estimate ?? null, status: task?.status ?? 'open' }} time={taskTime}><span className="private-text truncate">{name.text || 'New note'}</span></SpentTip>
                      : <span className="private-text truncate">{name.text || 'New note'}</span>}
                    <Tags tags={name.tags.filter((one) => one !== chosen)} />
                  </span>
                  <span className="text-xs text-muted-foreground">{typeSaid(item.type, item.id, item.kind)}</span>
                </button>
                </RowMenu>
              )
            }}
          </VirtualList>
          </>)}
        </Page>
      )}
    </ReadsIn>
  )
}
