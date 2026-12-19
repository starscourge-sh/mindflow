import { openReader } from '@/lib/reader-here'
import { CameBy } from './came-by'
import { dateIt } from './dated-this-day'
import { Gutters, MarginRule, PAGE_LOOK_LABELS, PageLooksMark, pageLookLines, setNoteWidth, useNoteLocked, usePageLooks } from './page-looks'
import { ChangedLine } from './changed-line'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useReading } from '@/lib/reads-in'
import { useShowLine } from '@/lib/show-in-list'
import { layerOpen } from '@/lib/menu-keys'
import { createPortal } from 'react-dom'
import { AlignLeft, CalendarDays, ChevronDown, PenLine, Plus, Star } from 'lucide-react'
import { AliveIcon } from '@/components/ui/alive-icon'
import ClockIcon from '@/components/ui/clock-icon'
import PenIcon from '@/components/ui/pen-icon'
import UnlinkIcon from '@/components/ui/unlink-icon'

import { CAPTURE_TYPES, KIND_LIST, useKindKeyBehindDetails } from '../capture-kinds/capture-kind-picker'
import { SUPER_TAGS, type Field } from '../capture-kinds/kind-fields'
import { Search } from '../search'
import { Command, CommandInput, CommandItem, CommandList, CommandShortcut } from '@/components/ui/command'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { stepTap } from '@/lib/haptics'
import { chime, step, type Cue } from '@/lib/sound'
import { tintFor } from '@/lib/pictures'
import { notes, readFront, setNoteLock, useSmallPicture, useThumb, type GraphNode, type MapEdge, type NoteStage, type NoteTable, type Version } from '@/lib/notes'
import { useLive, haligtree } from '@/lib/haligtree'
import { CHIP, CHIP_QUIET, Chips } from './display'
import { Hinted, MenuIsland, RowMenu, copy, fits, openFromGrip, tidy, type MenuItem, type RowItem } from './row-menu'
import { fold } from '@/lib/menu-fold'
import { ISLANDS, madeLine } from '@/lib/one-or-many'
import { MENU_LINE } from '@/lib/float'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import LockIcon from '@/components/ui/lock-icon'
import LayoutSidebarRightIcon from '@/components/ui/layout-sidebar-right-icon'
import { PAGE_WIDTHS, setPageWidth as setWidthEverywhere, showDetails, useDetailsShown, widthOf, type PageWidth } from '@/lib/reading'
import { canSplit, usePane, usePaneWidth } from '@/lib/split'
import { openApart } from '@/lib/apart'
import ExternalLinkIcon from '@/components/ui/external-link-icon'
import { ISLAND, Island, POP_ISLANDS, Prop, PropInput, Rolling, Tip, Typed, ask, refuse, toast, quietly } from './ui'
import { Does, GHOST, GhostText } from './ghost'
import { cn } from '@/lib/cn'
import ExpandIcon from '@/components/ui/expand-icon'
import { GraphCanvas, showOnMap, type Graph } from './graph-canvas'
import { age, dated as datedAs, dayKey, dayMonth, dayjs, daysFromToday, noon, num, howLong } from '../../../../main/dates'
import { Switch } from './mono-card'
import { moment, when } from '@/lib/clock'
import { DatePicker } from './date-picker'
import { keyFor } from '@/lib/keys'
import { Check, Link as Link2, ListTodo as ListChecks, Tag as Tags, Type, X } from '@/components/ui/icons'
import { quoted } from '../../../../main/clip'
import { makeQuestions } from './note-questions'
import type { Editor } from '@tiptap/core'
import { showTimes, timesShown } from '@/lib/transcribe'
import { EXPORTS, exportDocument } from '@/lib/export'
import { host } from '@/lib/host'

// --- a note's first picture, small

/** A note's first picture, small, or nothing at all. Rows are only drawn in view, so this is lazy already. */
export function Thumb({ id, className = 'size-9' }: { id: string; className?: string }): React.JSX.Element | null {
  const src = useThumb(id)
  // Made small and decoded before its row is first drawn (its page waits, 150 ms at most): whole in that frame.
  const shown = useSmallPicture(src)
  if (!src) return null
  return (
    // Blurred with the words when its row is private: a picture says as much.
    // Its colour until the small copy arrives (lib/pictures.ts), which then takes its place in one frame.
    <span className={`private-text block shrink-0 overflow-hidden rounded-md border bg-accent/40 ${className}`} style={{ backgroundColor: shown ? undefined : tintFor(src) }}>
      {shown && <img src={shown} alt="" decoding="async" draggable={false} className="size-full object-cover" />}
    </span>
  )
}

// --- a new kind, asked for from a menu or ⌘K

/** The kinds as a short list over the page: arrows, a number, or the name, then Enter. */
export function KindAsker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ current: string; id?: string; answer: (kind: string | null) => void } | null>(null)
  const [row, setRow] = useState('')
  // The row it was asked for, lit while the list is up and the list set just under it (above, near the window's foot):
  // centred over the page with the page dimmed, it covered the row and nothing said which note it was for (the owner,
  // 15 Dec: "it visually loses which item i opened it for"). Asked from an open note (⌘K), there is no row: centred.
  const [at, setAt] = useState<{ left: number; top?: number; bottom?: number } | null>(null)
  useEffect(() => {
    const onAsk = (event: Event): void => {
      const detail = (event as CustomEvent).detail
      chime('open')
      setRow(CAPTURE_TYPES.find((type) => type.id === detail.current)?.job ?? '')
      const lit = detail.id ? [...document.querySelectorAll<HTMLElement>(`[data-row][data-id="${CSS.escape(detail.id)}"]`)].find((one) => one.getClientRects().length) : undefined
      const box = lit?.getBoundingClientRect()
      if (lit) lit.dataset.asking = ''
      setAt(box ? { left: Math.max(12, Math.min(innerWidth - 332, box.left + 24)), ...(box.bottom + 360 < innerHeight ? { top: box.bottom + 6 } : { bottom: innerHeight - box.top + 6 }) } : null)
      setAsked(detail)
    }
    window.addEventListener('haligtree:pick-kind', onAsk)
    return () => window.removeEventListener('haligtree:pick-kind', onAsk)
  }, [])
  if (!asked) return null
  const done = (kind: string | null): void => {
    for (const one of document.querySelectorAll<HTMLElement>('[data-asking]')) delete one.dataset.asking
    asked.answer(kind)
    setAsked(null)
    setAt(null)
  }
  return (
    <div className={`fixed inset-0 z-[60] ${at ? '' : 'flex items-start justify-center bg-black/40 pt-[22vh]'}`} onMouseDown={() => done(null)}>
      {/* The list's Sort / View popover's anatomy (display.tsx), on the marked day's panel (milestones.tsx): the search a
          field on top, the kinds under a small heading in an island, as the capture's own kind picker has them. */}
      <div role="dialog" aria-modal="true" aria-label="Make it a" style={at ? { position: 'fixed', ...at } : undefined} className={`w-80 rounded-float bg-popover p-3 text-control shadow-(--mf-panel-shadow) ${POP_ISLANDS}`} onMouseDown={(event) => event.stopPropagation()}>
        <Command
          className={KIND_LIST}
          value={row}
          onValueChange={(label) => {
            const at = CAPTURE_TYPES.findIndex((type) => type.job === label)
            if (at >= 0 && label !== row) step(at)
            setRow(label)
          }}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (event.key === 'Escape') return done(null)
            const picked = CAPTURE_TYPES[Number(event.key) - 1]
            if (!picked) return
            event.preventDefault()
            done(picked.id)
          }}
        >
          <CommandInput autoFocus placeholder="Make it a…" />
          <Island compact title="Kinds">
          <CommandList className="max-h-[min(26rem,60vh)]">
            {CAPTURE_TYPES.map((type, index) => (
              <CommandItem key={type.id} value={type.job} keywords={[type.label]} onSelect={() => done(type.id)}>
                <type.icon style={{ color: type.tint }} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs">{type.job}</span>
                  <span className="text-meta text-muted-foreground">{type.does}</span>
                </span>
                {type.id === asked.current && <Check className="ml-auto size-4" />}
                <CommandShortcut className={type.id === asked.current ? 'ml-2' : ''}>{index + 1}</CommandShortcut>
              </CommandItem>
            ))}
          </CommandList>
          </Island>
        </Command>
      </div>
    </div>
  )
}

// --- the fields a kind asks for

/** What a status says when it is picked, and how it sounds. */
const STATUS: Record<string, { said: string; cue: Cue }> = {
  // A book's own.
  'book:Finished': { said: 'Finished: say what you will keep from it under “Takeaway”', cue: 'finding' }
}

/** The super tags a note carries: its kind's, then each #tag's (built in or given properties), each field once. */
let ownSeen: Record<string, Field[]> = {}
export function useSuperTags(table: NoteTable, id: string, kind: string, known?: string[]): [name: string, fields: Field[]][] {
  // `known`: the tags as the list already read them, so the first frame has them.
  const tagsRead = useLive(() => notes.tags(table, id).then((all) => ({ of: `${table}:${id}`, all })), null as { of: string; all: string[] } | null, [table, id], undefined, 'note-tags')
  const tags = tagsRead?.of === `${table}:${id}` ? tagsRead.all : (known ?? [])
  // The page waits for them: a #book's fields never come in under words already drawn.
  useReading(tagsRead?.of !== `${table}:${id}`)
  // The tags you gave properties, as last read: the next note opens with them already in hand.
  const own = useLive(() => notes.tagFields().then((all) => (ownSeen = all)), ownSeen, [])
  const seen = new Set<string>()
  const all: [string, Field[]][] = []
  for (const name of [kind, ...tags]) {
    if (all.some(([one]) => one === name)) continue
    const fields = (own[name] ?? SUPER_TAGS[name] ?? []).filter((field) => !seen.has(field.key))
    fields.forEach((field) => seen.add(field.key))
    if (fields.length) all.push([name, fields])
  }
  return all
}

/**
 * The fields this note's super tags bring (its kind's, a #book's), in the
 * properties column, with their own controls: stars, choices, a date.
 * Nothing is ever required: a field is there for when you want it. Every
 * other property is in the strip under the title (property-strip.tsx).
 */
export function KindFields({ table, id, kind, onOpen }: { table: NoteTable; id: string; kind: string; onOpen?: (type: string, id: string) => void }): React.JSX.Element | null {
  const groups = useSuperTags(table, id, kind)
  // Tagged with the note they belong to: until this note's own have come in,
  // a field would start from nothing (or the last note's words) and a blur
  // would write that over what is kept.
  const read = useLive(() => notes.fields(table, id).then((values) => ({ of: `${table}:${id}`, values })), { of: '', values: {} as Record<string, string | number> }, [table, id])
  const values = read.values
  if (!groups.length || read.of !== `${table}:${id}`) return null
  // `quiet`: the control already answered (a star's own note), so saving adds no second sound.
  const save = (key: string, value: string | number | null, quiet = false): void => {
    if ((values[key] ?? null) === (value === '' ? null : value)) return
    void notes.setField(table, id, key, value === '' ? null : value).then(() => quiet || chime('noted'))
  }
  // A status picked (or picked again, to clear it), taken back whole by the undo.
  const pick = (key: string, option: string, tag: string): void => {
    const next = values[key] === option ? null : option
    const was = values[key] ?? null
    void notes.setField(table, id, key, next).then(() => {
      const says = next ? STATUS[`${tag}:${next}`] : undefined
      chime(next ? says?.cue ?? 'tap' : 'off')
      toast(next ? says?.said ?? next : 'No status', () => void notes.setField(table, id, key, was).then(() => chime('undo')))
    })
  }
  const longBox = (field: Field, value: string | number | undefined): React.JSX.Element => (
    <label data-ghost-field={field.ghost && !value ? '' : undefined} key={`${id}-${field.key}-${value ?? ''}`} className="flex items-start gap-2 rounded-md px-2 py-1.5 hover:bg-accent focus-within:bg-accent">
      <AlignLeft className="mt-1 size-4 shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col">
        {/* Once filled, the placeholder that said what it was is gone: the name stays above. */}
        {value || field.ghost ? <span className="text-meta">{field.label}</span> : null}
        <Textarea rows={2} defaultValue={String(value ?? '')} placeholder={field.ghost ?? field.placeholder ?? field.label} aria-label={field.label} onBlur={(event) => save(field.key, event.target.value.trim())}
          className={cn('min-h-0 resize-none border-0 bg-transparent p-0 text-control text-foreground shadow-none focus-visible:ring-0 dark:bg-transparent', field.ghost && GHOST)} />
      </span>
    </label>
  )
  const longField = (field: Field, value: string | number | undefined): React.JSX.Element => <Does key={`${id}-${field.key}-${value ?? ''}`} does={field.does} set={!!value}>{longBox(field, value)}</Does>
  // One island of fields: a super tag's (its name, so a book's Finished says its own thing).
  const island = (tag: string, title: string, fields: Field[]): React.JSX.Element | null => !fields.length ? null : (
    <Island key={tag} compact title={title}>
      {fields.map((field) => {
        const value = values[field.key]
        if (field.type === 'hidden') return null
        // Shown only once a status is picked: until then, a faint line says when it comes.
        if (field.when && values[field.when[0]] !== field.when[1] && !value)
          return (
            <Does key={field.key} does={field.does}>
              <p className="flex items-start gap-2 px-2 py-1.5 text-control"><AlignLeft className="size-4 mt-[calc((1lh-1rem)/2)] shrink-0" /><GhostText>{field.label}: shows once you mark it {field.when[1]}</GhostText></p>
            </Does>
          )
        if (field.type === 'choice')
          return (
            <div key={field.key} className="px-2 py-1">
              <Does does={field.does} set={!!value}>
              <div className="flex items-center gap-2">
                <ListChecks className="size-4 shrink-0" />
                <Chips options={(field.options ?? []).map((option) => ({ id: option, label: option }))} on={(option) => value === option} pick={(option) => pick(field.key, option, tag)} />
              </div>
              </Does>
            </div>
          )
        if (field.type === 'date')
          return <DateField key={field.key} field={field} value={value}
            // Nothing comes back once it is answered after its day.
            settled={!!values.answeredAt && !!value && dayKey(String(values.answeredAt)) >= dayKey(String(value))} onSave={(iso) => {
            const was = value ?? null
            void notes.setField(table, id, field.key, iso).then(() => {
              chime(iso ? 'pin' : 'off')
              toast(iso ? `On ${dayMonth(iso)} it comes back and asks you` : `${field.label}: cleared`, () => void notes.setField(table, id, field.key, was).then(() => chime('undo')))
            })
          }} />
        if (field.type === 'link')
          return <LinkField key={field.key} label={field.label} placeholder={field.placeholder ?? field.label} ghost={field.ghost} does={field.does} value={value ? String(value) : null} onOpen={onOpen}
            onSave={(link) => {
              const was = value ?? null
              void notes.setField(table, id, field.key, link).then(() => {
                chime(link ? 'noted' : 'off')
                quietly(() => void notes.setField(table, id, field.key, was).then(() => chime('undo')))
              })
            }} />
        if (field.type === 'rating')
          return (
            <Does key={field.key} does={field.does} set={!!value}>
            <div data-ghost={value ? undefined : ''} className="group/stars flex items-center gap-2 px-2 py-1.5" role="group" aria-label={`${field.label}: ${value ?? 'none'} of 5`}>
              <span className="w-12 text-meta">{field.label}</span>
              {[1, 2, 3, 4, 5].map((n) => (
                // Unrated, five faint stars: there to be seen, plainly not a score.
                <button key={n} type="button" aria-label={`${n} of 5`} onClick={() => (step(n - 1), save(field.key, value === n ? null : n, true))} className={`text-muted-foreground hover:text-foreground ${value ? '' : 'opacity-45 group-hover/stars:opacity-100 motion-safe:transition-opacity'}`}>
                  <Star className="size-4" style={Number(value) >= n ? { fill: 'var(--tt-color-text-yellow)', color: 'var(--tt-color-text-yellow)' } : undefined} />
                </button>
              ))}
            </div>
            </Does>
          )
        if (field.type === 'long') return longField(field, value)
        // An example alone ("e.g. 1818") never says what the field is: its name comes first, and stays before what is
        // typed (13 Dec, read in a test's frames: "Quote details" showed only "e.g. p. 42, chapter 3" and "e.g. 1818").
        const example = field.placeholder?.startsWith('e.g.')
        return <PropInput key={`${id}-${field.key}-${value ?? ''}`} icon={Type} value={String(value ?? '')} placeholder={example ? `${field.label}, ${field.placeholder}` : field.placeholder ?? field.label} lead={example ? field.label : undefined} ghost={field.ghost} does={field.does} onSave={(text) => save(field.key, text)} />
      })}
    </Island>
  )
  return (
    <>
    {groups.map(([tag, fields]) => island(tag, tag === kind ? `${CAPTURE_TYPES.find((type) => type.id === kind)?.label ?? 'Kind'} details` : `#${tag}`, fields))}
    </>
  )
}

/**
 * A link named after its page says what the page called itself, not what it
 * is about to you. Offered once, in place, while the two are the same: name
 * it after its topic. The page's own title stays as its source, in "Title".
 */
export function TopicName({ id }: { id: string }): React.JSX.Element | null {
  const read = useLive(() => Promise.all([window.api.captures.get(id), notes.fields('captures', id)]).then(([found, fields]) => ({ own: found?.title ?? '', source: String(fields.title ?? '') })), { own: '', source: '' }, [id])
  const { own, source } = read
  if (!source || own.trim() !== source.trim()) return null
  const name = async (): Promise<void> => {
    const text = (await ask('What is it about, in your words?', 'e.g. why sleep helps memory', { action: 'Name it' }))?.trim()
    if (!text || text === own) return
    await window.api.captures.save(id, { title: text })
    chime('noted')
    toast(`Named ${quoted(text, 80)}. The page's own title stays as its source`, () => void window.api.captures.save(id, { title: own }).then(() => chime('undo')))
  }
  return (
    <button type="button" data-topic-name onClick={() => void name()} className="flex w-full items-start gap-2 px-2 py-1.5 text-left text-control text-foreground hover:bg-accent">
      <Type className="mt-0.5 size-4 shrink-0" />
      <span>Named after the page. <span className="font-medium underline">Name it after its topic</span></span>
    </button>
  )
}

/**
 * A day that brings the note back: said in words or picked, with its name
 * beside it like a link's. A date written as words before this was a date
 * shows as it was, until one is picked.
 */
function DateField({ field, value, settled, onSave }: { field: Field; value: string | number | undefined; settled: boolean; onSave: (iso: string | null) => void }): React.JSX.Element {
  const iso = typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) ? value : null
  const due = !!iso && !settled && daysFromToday(iso) <= 0
  return (
    <Does does={field.does} set={!!value}>
    <div>
    <DatePicker value={iso} onChange={onSave} suggest={field.suggest} className="w-full rounded-none">
      <CalendarDays className="size-4 shrink-0" />
      <span className="w-16 shrink-0 truncate text-meta">{field.label}</span>
      <span className={`min-w-0 flex-1 truncate ${iso ? 'text-foreground' : 'text-muted-foreground'}`}>
        {iso ? when(iso) : value ? String(value) : field.ghost ? <GhostText>{field.ghost}</GhostText> : field.placeholder}
      </span>
      {due && <span className="shrink-0 rounded-full px-1.5 text-xs" style={{ color: 'var(--tt-color-text-orange)', background: 'color-mix(in oklab, var(--tt-color-text-orange) 12%, transparent)' }}>Due</span>}
    </DatePicker>
    </div>
    </Does>
  )
}

/** A day's page, by its date: "Mon 5 Oct". */
const dayPage = (day: string): string => datedAs(noon(day), 'ddd D MMM')

/**
 * A field that holds a link to another note or a day's page: its name, which
 * opens it, and search to pick or change it. Days are offered first, since a
 * day is what most often starts something.
 */
export function LinkField({ label, placeholder, ghost, does, value, onSave, onOpen }: {
  label: string
  placeholder: string
  /** A faint example while nothing is linked: never saved. */
  ghost?: string
  does?: string
  value: string | null
  onSave: (link: string | null) => void
  onOpen?: (type: string, id: string) => void
}): React.JSX.Element {
  const [picking, setPicking] = useState(false)
  const target = useLive(() => (value ? haligtree.linkTitle(value) : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.linkTitle>>, [value])
  const name = target ? (target.type === 'day' ? dayPage(target.id) : target.title || 'New note') : value ? 'Gone: pick again' : null
  const days = [0, 1, 2].map((back) => dayKey(dayjs().subtract(back, 'day')))
  return (
    <div className="group/link flex items-center gap-2 px-2 py-1.5 hover:bg-accent">
      <Link2 className="size-4 shrink-0" />
      <span className="w-16 shrink-0 truncate text-meta">{label}</span>
      {value ? (
        <button type="button" data-private={target?.private ? '' : undefined} onClick={() => target && (target.type === 'pdf' || target.type === 'web' ? (chime('tap'), openReader(target.type, target.id)) : onOpen && (chime('tap'), onOpen(target.type, target.id)))}
          className="private-text min-w-0 flex-1 truncate text-left text-control text-foreground underline decoration-foreground/25 underline-offset-2 hover:decoration-foreground">
          {name}
        </button>
      ) : (
        <Does does={does}>
          <button type="button" data-ghost-field={ghost ? '' : undefined} aria-label={placeholder} onClick={() => (chime('open'), setPicking(true))} className="min-w-0 flex-1 truncate text-left text-control text-muted-foreground hover:text-foreground">{ghost ? <GhostText>{ghost}</GhostText> : placeholder}</button>
        </Does>
      )}
      {value && (
        <span className="flex shrink-0 items-center opacity-0 transition-opacity group-hover/link:opacity-100 group-focus-within/link:opacity-100">
          <Tip label="Link something else">
            <button type="button" aria-label="Link something else" onClick={() => (chime('open'), setPicking(true))} className="rounded p-0.5 text-muted-foreground hover:text-foreground"><AliveIcon icon={PenIcon} size={14} /></button>
          </Tip>
          <Tip label="Take the link off">
            <button type="button" aria-label="Take the link off" onClick={() => onSave(null)} className="rounded p-0.5 text-muted-foreground hover:text-foreground"><AliveIcon icon={UnlinkIcon} size={14} /></button>
          </Tip>
        </span>
      )}
      {picking && createPortal(
        <Search
          menus={false}
          placeholder="Link a day, a page, any note…"
          actions={days.map((day, back) => ({ label: back === 0 ? "Today's page" : back === 1 ? "Yesterday's page" : `${dayPage(day)}'s page`, hint: 'Link this note to that day in your Journal', run: () => onSave(`day:${day}`) }))}
          onClose={() => setPicking(false)}
          onOpen={(type, id) => {
            setPicking(false)
            if (type === 'task') return refuse('A task cannot be linked here. Pick a day or a note')
            // A PDF by its address alone, as an @ link holds it (lib/capture-links.tsx).
            onSave(type === 'capture' ? id : `${type}:${type === 'pdf' ? id.split('|')[0] : id}`)
          }}
        />,
        document.body
      )}
    </div>
  )
}

// --- other names

/**
 * Other names a note goes by: the word you think in, not the one you titled
 * it with. Search, ⌘K and @ links all find the note by them.
 */
export function Aliases({ table, id }: { table: NoteTable; id: string }): React.JSX.Element {
  const read = useLive(() => haligtree.aliases(table, id).then((list) => ({ of: id, list })), { of: '', list: [] as string[] }, [table, id])
  const list = read.of === id ? read.list : []
  const set = (next: string[], said: string, cue: Cue): void =>
    void haligtree.setAliases(table, id, next).then((was) => {
      if (!was) return refuse('That note no longer exists, so nothing was changed')
      chime(cue)
      toast(said, () => void haligtree.setAliases(table, id, was).then(() => chime('undo')))
    })
  return (
    <Island compact title="Also called">
      {list.map((name) => (
        <div key={name} className="group/alias flex items-center gap-2 px-2 py-1.5">
          <Tags className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-control text-foreground">{name}</span>
          <Tip label="Forget this name">
            <button type="button" aria-label={`Forget the name ${name}`} onClick={() => set(list.filter((one) => one !== name), `No longer called ${quoted(name, 80)}`, 'off')}
              className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover/alias:opacity-100 focus-visible:opacity-100 hover:text-foreground">
              <X className="size-3.5" />
            </button>
          </Tip>
        </div>
      ))}
      <Does does="Other names for this note. Search, ⌘K and @ links find it by these too" set={list.length > 0}>
      <label data-ghost-field={list.length ? undefined : ''} className="flex cursor-text items-center gap-2 px-2 py-1.5 hover:bg-accent focus-within:bg-accent">
        <Plus className="size-4 shrink-0" />
        <input
          key={`${id}-${list.length}`}
          placeholder={list.length ? 'Another name…' : 'A nickname, or a short name'}
          aria-label="Another name for this note"
          onKeyDown={(event) => {
            if (event.key === 'Escape') return event.currentTarget.blur()
            if (event.key !== 'Enter') return
            const name = event.currentTarget.value.trim()
            if (!name) return
            if (list.some((one) => one.toLowerCase() === name.toLowerCase())) return refuse(`Already called ${quoted(name, 80)}`)
            set([...list, name], `Also called ${quoted(name, 80)}: search finds it by that now`, 'alias')
          }}
          className={cn('min-w-0 flex-1 bg-transparent text-control text-ellipsis text-foreground outline-none placeholder:text-muted-foreground', !list.length && GHOST)}
        />
      </label>
      </Does>
    </Island>
  )
}

// --- versions

const whenSaved = (iso: string): string => moment(iso)

/**
 * The versions a note has been, on a slider: drag back through them, read
 * the one you are on in place of the note, and bring it back if you want it.
 * `onShow` gets the words to show (and a key for them), or null for now.
 */
export function Versions({ table, id, onShow, onRestored, trigger }: {
  /** `day`, with `day:` and its date as the id, for a day's page. */
  table: NoteTable | 'day'
  id: string
  onShow: (body: unknown | null, key?: string) => void
  onRestored: () => void
  /** What stands in for the Versions button, given the way to open them. */
  trigger?: (open: () => void) => React.ReactNode
}): React.JSX.Element {
  const [list, setList] = useState<Version[] | null>(null)
  const [at, setAt] = useState(0)
  const close = (): void => {
    setList(null)
    onShow(null)
  }
  // Back to now from looking back: the editor comes back, so it is given the
  // words as they are kept now, not the ones read when the note was opened,
  // which the next keystroke would save over the latest edits.
  const back = (): void => {
    close()
    onRestored()
  }
  const show = (versions: Version[], index: number): void => {
    setAt(index)
    void notes.version(versions[index].id).then((body) => onShow(body, `v${versions[index].id}`))
  }
  const open = (): void =>
    void notes.versions(id).then((found) => {
      if (!found.length) {
        chime('nope')
        return toast('No earlier versions yet: one is kept each time you come back to change it', undefined, 'info')
      }
      chime('open')
      setList(found)
      show(found, 0)
    })
  // ⌘K's "Version history" opens this one, when it is the note open.
  useEffect(() => {
    const onAsk = (event: Event): void => void ((event as CustomEvent).detail === id && open())
    window.addEventListener('haligtree:versions', onAsk)
    return () => window.removeEventListener('haligtree:versions', onAsk)
  })
  useEffect(() => close, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Escape is back to now, and only that: taken first, so the note stays open.
  useEffect(() => {
    if (!list) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      // A menu, ⌘K or a dialog over it takes its own Escape first; the versions stay.
      if (layerOpen()) return
      event.preventDefault()
      chime('fold')
      back()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  if (!list && trigger) return <>{trigger(open)}</>
  if (!list)
    return (
      <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={open}><AliveIcon icon={ClockIcon} size={14} /> Versions</Button>
    )
  const version = list[at]
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
      {/* Oldest on the left, as time reads; the newest version is where it starts. */}
      <Slider aria-label="Version" className="w-32 shrink-0" min={0} max={Math.max(1, list.length - 1)} step={1} disabled={list.length < 2}
        value={[list.length - 1 - at]} onValueChange={([value]) => {
          const index = list.length - 1 - value
          if (index === at) return
          chime('page')
          // A light trackpad tap a version; the oldest and the newest, firmly.
          stepTap(value, 0, list.length - 1)
          show(list, index)
        }} />
      {/* Said in words, so typing into a page that will not change is never a puzzle. */}
      <span data-version-said className="truncate tabular-nums"><strong className="font-semibold text-foreground">{at === 0 ? 'The latest version' : 'An older version, to read'}</strong>, saved <Rolling text={whenSaved(version.savedAt)} by="word" /></span>
      <Button variant="ghost" size="sm" onClick={() => void notes.restore(table, id, version.id).then((undo) => {
        if (undo === null) return
        chime('rewind')
        close()
        onRestored()
        toast(`Brought back the version from ${whenSaved(version.savedAt)}`, () => void notes.restore(table, id, undo).then(onRestored))
      })}>Restore</Button>
      <Tip label="Back to now  Esc">
        <Button variant="ghost" size="icon-sm" aria-label="Back to now" onClick={() => (chime('fold'), back())}><X className="size-3.5" /></Button>
      </Tip>
    </div>
  )
}

// --- a note's header

/** How much of the page a width takes, as the share of the glyph's middle the lines fill. */
const SPAN: Record<PageWidth, number> = { narrow: 0.35, wide: 0.68, full: 1 }

/**
 * A page drawn small: its edges, and three lines of writing as wide as the
 * page's words are. The lines stretch to the new width rather than swapping,
 * so the button shows what it just did.
 */
function WidthGlyph({ width }: { width: PageWidth }): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden className="size-4">
      <path d="M1.75 3v10M14.25 3v10" />
      <g style={{ transform: `scaleX(${SPAN[width]})`, transformOrigin: '8px 8px' }} className="transition-transform duration-200 ease-in-out motion-reduce:transition-none">
        <path d="M3.75 5h8.5M3.75 8h8.5M3.75 11h8.5" />
      </g>
    </svg>
  )
}

/**
 * The note's own page width as a row of three small pages at the top of its ⋯ menu, as Notion's “Appearance & layout”
 * has one: the page now is lit, and the menu stays open so the page is seen gliding to its new width. In a split, the
 * pane keeps its own (as before); otherwise the note keeps it, and Settings keeps the width every other page has.
 */
function WidthRow({ width, pick }: { width: PageWidth; pick: (next: PageWidth) => void }): React.JSX.Element {
  return (
    <div role="radiogroup" aria-label="Page width" data-menu-group="Page width" className="my-1.5">
      <div className={cn(ISLAND, 'flex divide-y-0 gap-0.5 rounded-sm p-0.5')}>
        {PAGE_WIDTHS.map((one) => (
          <DropdownMenuItem key={one.id} asChild onSelect={(event) => event.preventDefault()}>
            <button type="button" role="radio" aria-checked={one.id === width} aria-label={`${one.label} page`} data-page-width-pick={one.id}
              onClick={() => one.id !== width && pick(one.id)}
              className={cn('flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-sm text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', one.id === width && 'bg-accent text-foreground')}>
              <WidthGlyph width={one.id} />
              {one.label}
            </button>
          </DropdownMenuItem>
        ))}
      </div>
    </div>
  )
}

/**
 * Narrow, Wide or Full, in the note's ⋯ menu: a submenu with a tick on the
 * width now. The same choice as in Settings, kept for every note and every window.
 */
function PageWidthMenu({ width: everywhere }: { width: PageWidth }): React.JSX.Element {
  // Split, each pane keeps its own: a note read beside another can sit in a column while that one runs wide.
  const pane = usePaneWidth()
  const width = pane?.width ?? everywhere
  const setPageWidth = (next: PageWidth): void => (pane ? pane.set(next) : setWidthEverywhere(next))
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger data-page-width={width}>Page width</DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-40">
        <DropdownMenuRadioGroup value={width} onValueChange={(next) => next !== width && setPageWidth(next as PageWidth)}>
          {PAGE_WIDTHS.map((one) => (
            <DropdownMenuRadioItem key={one.id} value={one.id} className="gap-2">
              <span className="text-muted-foreground"><WidthGlyph width={one.id} /></span>
              {one.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

/**
 * Where an open note is, said quietly in its header: a chip (display.tsx's, as the list's own kinds wear it) that opens
 * the places it can go in the app's own menu (row-menu.tsx), by a click or a right click. Its word is the point of it, so
 * it stays whole (cut to “I…” at 1280 wide beside a list, 19 Nov): the note's size and the day it was written give way
 * first (NoteHeader), and the word ends in “…” only when the list's ↓ ↑ and the note's tools leave it no other room, never
 * under them (7 Dec); in a pane too narrow for the word and the tools (under 21rem) the chip folds to its mark, as
 * “Details” folds to its icon.
 */
export function PlaceChip({ icon, label, tip, items }: { icon: React.ReactNode; /** Where it is now: “Inbox”, a folder's name, “Writing”. */ label: string; /** What the chip is for, as its menu's heading says it. */ tip: string; items: RowItem[] }): React.JSX.Element {
  return (
    <RowMenu items={items}>
      <Tip label={tip}>
        <button type="button" data-place-chip aria-label={`${label}. ${tip}`} aria-haspopup="menu" onClick={openFromGrip}
          className={`${CHIP} ${CHIP_QUIET} max-w-[14rem] min-w-0 !shrink !rounded-full text-control @max-[21rem]/head:w-7 @max-[21rem]/head:!shrink-0 @max-[21rem]/head:justify-center @max-[21rem]/head:px-0`}>
          {icon}
          <span data-place-name className="min-w-0 truncate @max-[21rem]/head:hidden">{label}</span>
          <ChevronDown aria-hidden className="size-3 shrink-0 opacity-60 @max-[21rem]/head:hidden" />
        </button>
      </Tip>
    </RowMenu>
  )
}

/** A note's header button, the same in every surface a note is shown in (its page, its window, a board). */
export const TOOL = 'flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-foreground [&_svg]:size-4'

/**
 * The row over an open note: where it sits in the list on the left; on the
 * right, quietly, when it last changed (a click goes back through its
 * versions), and everything else behind the dots. `looking` takes the right side while an older text is shown.
 */
export function NoteHeader({ left, place, back, type = 'capture', edited, captured, made = 'Captured', pinned, onPin, copyKey, menu, looking, board, tools, details = true, size, source, word, stage = 'kept', className = '', ...versions }: {
  /** Where the note is in its life (lib/notes.ts `stageOf`), as its row's menu reads it (capture-list.tsx `captureMenu`).
   *  In the Inbox, not settled: its “…” offers only what it is and where it goes, never Favorites, the lock, a date or
   *  Export, which are for kept notes. Put away (archived): only its way back, the Bin, and opening, reading and looking
   *  at it, and its link; nothing is made of it, marked, dated, laid out or copied until it is back. */
  stage?: NoteStage
  /** Where its words came from, for “Source in the margin” (page-looks.tsx). */
  source?: { who?: string | null; where?: string | null; year?: string | null }
  /** A kept word as a dictionary prints it, for “Dictionary entry” (page-looks.tsx). */
  word?: { word: string; phonetic?: string; part?: string; meaning?: string }
  left?: React.ReactNode
  /** How big the note is (`NoteSize`), beside when it was written. */
  size?: React.ReactNode
  /** Where the note is and where it can go (`PlaceChip`), after its place in the list: the last thing on the left, so its words changing move nothing else in the row. */
  place?: React.ReactNode
  /** In a note's own window: the way back into the main window, among the note's own tools where "Open in its own window" sits in the main one. */
  back?: React.ReactNode
  /** What it is: capture, gem, article, question. */
  type?: string
  /** When its words last changed, or null if never since it was made. */
  edited: string | null
  captured: string
  made?: string
  pinned?: boolean
  onPin?: () => void
  /** A link to this note, as `noteLinkText` writes it. */
  copyKey?: string
  /** Its lines; one with `items` opens them beside it (Hide until…), as the row's menu does. */
  menu: (MenuItem | { label: string; items: RowItem[] })[]
  looking?: React.ReactNode
  /** The switch between the note and its board; on a note that does not read as one, it says how to make it one. */
  board?: { on: boolean; toggle: () => void }
  /** A view's own tools, in the same row before the switch: the board's find, archive and new list. */
  tools?: React.ReactNode
  /** The button that brings out the note's details beside it, put away until asked for. */
  details?: boolean
  className?: string
} & Parameters<typeof Versions>[0]): React.JSX.Element {
  const inbox = stage === 'inbox'
  const away = stage === 'away'
  const at = edited && edited > captured ? edited : captured
  const old = age(at)
  const verb = edited && edited > captured ? 'Edited' : made
  const said = `${verb} ${old === 'now' ? 'just now' : `${old} ago`}`
  // In a narrow pane, "Edited 2m": shorter, never cut off mid-word.
  const short = `${verb} ${old === 'now' ? 'now' : old}`
  // The header's own lines are not said twice when the note's menu has them too.
  const OWN = ['Add to Favorites', 'Remove from Favorites', 'Version history', 'Lock this note', 'Unlock this note', ...(copyKey ? ['Copy link'] : [])]
  // Opened away from its own list (search, a link, its own window): that list, the main window's, opened on it, which shows its row.
  const show = useShowLine() ?? { label: 'Show in list', run: () => window.api.openInHome(type, String(versions.id), 'show-in-list') }
  // "Date it…": when the note is about, a year to a day (dated-this-day.tsx), on every note's menu.
  const ownTable = versions.table === 'captures' || versions.table === 'nuggets' ? versions.table : undefined
  // How its page looks, one note at a time (page-looks.tsx): each a tick under “Look”.
  const looks = usePageLooks(ownTable, String(versions.id))
  // Read only until unlocked (“Lock this note”), kept with the note: its sign beside “More”, its line under Edit.
  const locked = useNoteLocked(ownTable, String(versions.id))
  const lockTo = (on: boolean): void => void (ownTable && setNoteLock(ownTable, String(versions.id), on))
  const dating = ownTable ? [...(inbox || away ? [] : [{ label: 'Date it…', run: () => void dateIt(ownTable, String(versions.id)) }]), ...pageLookLines(ownTable, String(versions.id), looks, { word: !!word })] : []
  const all = (fits([...(show && !away ? [show, 'separator' as const] : []), ...menu, ...dating]) as typeof menu).filter((item) => item && (item === 'separator' || !OWN.includes(item.label))) as Exclude<MenuItem | { label: string; items: RowItem[] }, false | null | undefined>[]
  // The ways to look at this note, together at the top of "…", each saying how it differs from the others.
  const VIEW_SAYS: Record<string, string> = {
    'Quiet room': 'The page alone, full screen, to write',
    'Leave the quiet room': 'Back to the page as it was',
    'Open over the page': 'Floating over the page you are on',
    'Open to the side': 'Beside what is open now',
    'Open in a new window': 'A window of its own'
  }
  // The menu in a few groups, each in an island, so it reads as five choices and not twenty-seven lines (the owner,
  // 27 Nov): what is done with it first, then where to open it, how to read it and how it looks, each one line that
  // opens the rest beside it; then its own lines, its words, taking it out; the Bin last. A line is placed by its name,
  // whichever list gave it (a capture's, a gem's, a question's); one no group names goes under “This note”.
  type Line = Exclude<MenuItem, 'separator' | false | null | undefined> & { on?: boolean; keep?: boolean }
  type Nest = { label: string; items: RowItem[] }
  const given = all.filter((item): item is Line | Nest => item !== 'separator')
  const named = (test: (label: string) => boolean): (Line | Nest)[] => given.filter((item) => test(item.label))
  const OPEN_IN = ['Open over the page', 'Open in a new tab', 'Open to the side', 'Open in a new window', 'Stick on the desktop']
  const LOOK = /^(Quiet room|Leave the quiet room|(Show|Hide) the list|(Show|Hide) properties|(Show|Hide) details)/
  // The same islands, in the same order, as a row's right-click menu (capture-list.tsx `captureMenu`, lib/one-or-many.ts
  // `ISLANDS`), each named for what is in it (the owner, 19 Dec: "the group names lie"): what it becomes, its kind among
  // them; where it goes and when; marks on it that move it nowhere; then opening and looking, the note's own lines, its
  // words, copying and sharing it, the Bin. A question's ending is its own group. A line is placed by its name.
  const ENDS = /^(Answered…|Stop asking|Open it again)$/
  // What it becomes (remembering it, tasks, a goal, a clue) and its kind, said as “A quote” or “A question” in the same
  // island (the owner, 19 Dec: a submenu of what it becomes and a kind picker were two places for one choice).
  const MAKE = /^(A (gem|task|goal…|question|clue to a question…|note|quote|term|link)|A gem of each quoted passage|Make it a (task|note|quote|term|question|link)|Make \d+ tasks|Make one task|Remember this|Stop remembering|Start a note in Writing)$/
  const WHERE = /^(Keep as a permanent note|Back to the Inbox|Bring back$|Keep in folder…|Take out of |Hide until…|Hidden until |Date it…|Archive|Mark as sorted)/
  const MARK = /^((Show in|Hide from) quick capture|Add a tag…|Make it private|Make it not private)$/
  const CHANGE = /^(Proofread|See the original|Give it a title|Writing tools)/
  const says = (item: Line | Nest): Line | Nest => ('run' in item && VIEW_SAYS[item.label] ? { ...item, hint: VIEW_SAYS[item.label] } : item)
  // Where it sits in its list (the owner, 28 Nov: "where is the currently opened note in the list?"), first of its ways in.
  // Put away, a note keeps only its way back, the Bin, and the ways to open, read and look at it (`stage`): `kept` empties
  // every other group, so no line meant for a kept note is drawn, whichever list gave it.
  const kept = <T,>(lines: T[]): T[] => (away ? [] : lines)
  const finds = kept(named((label) => /^Show in (list|Files)$/.test(label)))
  const opens = named((label) => OPEN_IN.includes(label)).sort((a, b) => OPEN_IN.indexOf(a.label) - OPEN_IN.indexOf(b.label)).map(says)
  const lookLines = named((label) => LOOK.test(label) || PAGE_LOOK_LABELS.test(label)).map(says)
  // An Inbox note's queue and other book are where it goes, as its row's menu has them; a kept note reads its queue under Read.
  const queue = inbox ? [] : kept(named((label) => label === 'Reading queue'))
  const ends = kept(named((label) => ENDS.test(label)))
  const makes = kept(named((label) => MAKE.test(label)))
  const wheres = away ? named((label) => label === 'Bring back') : named((label) => WHERE.test(label) || (inbox && (label === 'Reading queue' || /^Move .*book/.test(label))))
  const marks = kept(named((label) => MARK.test(label)))
  const changes = kept(named((label) => CHANGE.test(label)))
  const exported = kept(named((label) => label === 'Export'))
  const books = inbox ? [] : kept(named((label) => /^Move .*book/.test(label)))
  const binned = given.filter((item) => 'run' in item && item.danger)
  const placed = new Set([...finds, ...ends, ...makes, ...wheres, ...marks, ...opens, ...lookLines, ...queue, ...changes, ...exported, ...books, ...binned].map((item) => item.label))
  const rest = kept(given.filter((item) => !placed.has(item.label)))
  const head = useRef<HTMLDivElement>(null)
  const detailsOut = useDetailsShown()
  const inPane = usePane()
  const pane = usePaneWidth()
  // A capture's or gem's kind is picked in its details: ⌃L with them put away brings them out, the list open.
  useKindKeyBehindDetails(details && !detailsOut && (versions.table === 'captures' || versions.table === 'nuggets'), useCallback(() => showDetails(true, inPane), [inPane]))
  const settings = useLive(haligtree.settings, null)
  const width = widthOf(settings)
  // One line of the menu: its name, at the top alone; one step in, with what it means under it.
  const line = (one: Line, hinted = false): React.ReactNode => (
    <DropdownMenuItem key={one.label} data-menu-line={one.label} variant={one.danger ? 'destructive' : 'default'}
      onSelect={(event) => (one.keep && event.preventDefault(), one.run())} {...(one.on !== undefined ? { role: 'menuitemcheckbox', 'aria-checked': one.on } : {})}>
      {hinted && one.hint && type !== 'capture' ? <Hinted label={one.label} hint={one.hint} icon={one.icon} /> : one.icon ? <>{one.icon}<span className={MENU_LINE}>{one.label}</span></> : one.label}
      {one.trail && <span className="ml-auto flex">{one.trail}</span>}
      {one.keys && keyFor(one.keys) && <DropdownMenuShortcut>{keyFor(one.keys)}</DropdownMenuShortcut>}
      {one.on !== undefined && <span className="ml-auto flex w-3.5 justify-center">{one.on && <Check />}</span>}
    </DropdownMenuItem>
  )
  const shown = (items: RowItem[]): (Line | Nest | 'separator')[] => tidy(fits(items).filter((one): one is Line | Nest | 'separator' => !!one && (one === 'separator' || 'run' in one || 'items' in one)))
  // A line that opens the rest beside it; never a submenu of one line: that one is shown in its place.
  const nest = (label: string, items: (Line | Nest | 'separator')[], extra?: React.ReactNode, hinted = true): React.ReactNode => {
    const real = items.filter((one) => one !== 'separator')
    if (!extra && !real.length) return null
    if (!extra && real.length === 1) return entry(real[0], false)
    return (
      <DropdownMenuSub key={label}>
        <DropdownMenuSubTrigger data-menu-line={label}>{label}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="min-w-56">
          {extra}
          {extra && real.length > 0 && <DropdownMenuSeparator />}
          {items.map((one, at) => (one === 'separator' ? <DropdownMenuSeparator key={`separator-${at}`} /> : entry(one, hinted)))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    )
  }
  const entry = (one: Line | Nest, hinted = false): React.ReactNode => ('items' in one ? nest(one.label, shown(one.items)) : line(one, hinted))
  // An island of lines, named over it when its name helps; nothing drawn when nothing is in it.
  type Group = { name: string; said: boolean; rows: React.ReactNode[] }
  const island = (name: string, said: boolean, children: React.ReactNode[]): Group => ({ name, said, rows: children.filter(Boolean) })
  // Never a group of one line (lib/menu-fold.ts, as every row menu folds them): one line alone joins the group above it,
  // or the one below. The Bin (`away`) is the last line of the last group, in its red, never a group of its own at the foot.
  const grouped = (groups: Group[], away: React.ReactNode[]): React.ReactNode[] =>
    fold<{ island: string; said: boolean; rows: React.ReactNode[] } | React.ReactNode>(groups.filter((one) => one.rows.length > 0).map((one, at, all) => ({ island: one.name, said: one.said, rows: at === all.length - 1 ? [...one.rows, ...away] : one.rows })))
      .map((one, at) => (one && typeof one === 'object' && 'island' in one && 'rows' in one
        ? <MenuIsland key={one.island} title={one.island} said={one.said}>{one.rows}</MenuIsland>
        : one === 'separator' ? <DropdownMenuSeparator key={`separator-${at}`} /> : one))
  // “Show with times”: offered only on a note whose recordings have their words under them (lib/transcribe.ts), read as
  // the menu opens; on, each paragraph of those words is led by when it was said. Kept with the note, never an Undo step.
  const [timed, setTimed] = useState<{ on: boolean } | null>(null)
  const readTimed = (): void => setTimed(timesShown(pageEditor()))
  const toggleTimes = (): void => {
    const editor = pageEditor()
    if (!editor || !timed) return
    showTimes(editor, !timed.on)
    setTimed({ on: !timed.on })
  }
  const readLines: Line[] = [
    { label: 'Read it to me', hint: 'Aloud, in your Mac’s voice, each word lit as it is said; Esc stops it', run: readFront },
    ...(board ? [{ label: 'Board view', hint: 'Its lines as cards on a board', run: board.toggle, keys: '⌥⌘B', on: board.on }] : []),
    ...(timed ? [{ label: 'Show with times', hint: 'Each paragraph of a recording’s words led by when it was said', run: toggleTimes, on: timed.on }] : [])
  ]
  const lookExtra = (
    <>
      {/* A note that keeps its own width has it in the row over “Open and look”, not here. */}
      {!ownTable && <PageWidthMenu width={width} />}
      {/* The contents rail beside a long note: standing open where there is room, or the line until pointed at; and
          whether it says how long is left. Every note's, as the footer is (the owner, 9 Dec). */}
      {(
        <>
          <DropdownMenuSeparator />
          <DropdownMenuRadioGroup value={settings?.tocOpen ?? 'stay'} onValueChange={(next) => (chime(next === 'stay' ? 'slide' : 'fold'), void haligtree.setSettings({ tocOpen: next as 'stay' | 'hover' }))}>
            <DropdownMenuRadioItem value="stay" data-menu-line="Contents always open" onSelect={(event) => event.preventDefault()}>Contents always open</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="hover" data-menu-line="Contents when pointed at" onSelect={(event) => event.preventDefault()}>Contents when pointed at</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuCheckboxItem checked={settings?.tocMinutes ?? true} data-menu-line="Reading time left" onSelect={(event) => event.preventDefault()} onCheckedChange={(on) => (chime(on ? 'on' : 'off'), void haligtree.setSettings({ tocMinutes: !!on }))}>Reading time left</DropdownMenuCheckboxItem>
        </>
      )}
      {/* Smooth scrolling is the whole app's, so it lives in Settings › Look, not in one note's menu (the owner, 1 Dec:
          "very weird place to put a setting that controls the whole app's behaviour"). */}
      {details && line({ label: detailsOut ? 'Hide details' : 'Show details', run: () => showDetails(!detailsOut, inPane) })}
    </>
  )
  const copyLine: Line | false = !!copyKey && { label: 'Copy link', hint: 'Paste it into any note to link here', run: () => copy(copyKey, 'Copied a link: paste it into any note') }
  // The note saved as a file, from its own page: the nearest editor round this head (never a list row's preview).
  // Here and not in "/" (the owner, 5 Dec: "thats not how notion or obsidian does it"). Only formats this host can write.
  const pageEditor = (): Editor | null => {
    for (let at = head.current?.parentElement; at; at = at.parentElement) {
      const page = at.querySelector<HTMLElement & { editor?: Editor }>('.tiptap.ProseMirror.haligtree-editor:not(.is-line)')
      if (page) return page.editor ?? null
    }
    return null
  }
  const files: Line[] = EXPORTS.filter(({ format }) => (format === 'pdf' ? host().exportPdf : format === 'docx' ? host().exportBytes : host().exportText)).map(({ format, label }) => ({
    label: `Save as ${label}…`,
    run: () => {
      const editor = pageEditor()
      if (editor) void exportDocument(editor, format, editor.state.doc.firstChild?.textContent?.trim() || 'New note')
    }
  }))
  return (
    <>
    <CameBy id={String(versions.id)} />
    <PageLooksMark looks={looks} />
    <Gutters />
    <MarginRule on={looks.margin} />
    <div ref={head} data-note-head className={`@container/head flex min-h-7 items-center justify-between gap-2 px-3 @[40rem]/page:px-[clamp(0.75rem,10%,4.25rem)] ${className}`}>
      {/* Where it lives first, then the list's stepper: the stepper comes with the list, so nothing beside it ever moves when it does. */}
      {place ? <div data-head-left className="flex min-w-0 items-center gap-2">{place}{left}</div> : left ?? <span />}
      {looking ?? (
        <Versions {...versions} trigger={(open) => (
          // On the right even when there is no list position to its left. Each part keeps its own room at every width: the
          // tools never give way; the note's size and the day it was written stand in the room the left leaves them, and
          // what does not fit there goes out of sight, the day first, never under the list's ↓ ↑ (the owner, 7 Dec: the
          // arrows sat on "2 lines"). They wrap to a second line the row's height hides: no measuring, no jump.
          // When even a short word would not fit (a 560-wide window), the day folds away by the pane's width too (31rem).
          <div className="ml-auto flex flex-1 items-center justify-end gap-0.5">
            <div data-head-facts className="flex h-7 w-0 grow flex-wrap content-start items-center justify-end gap-x-0.5 overflow-hidden">
              {/* Holds the first line at the row's height, so a fact that cannot fit beside it wraps away whole. */}
              <span aria-hidden className="h-7 w-0" />
              {size}
              <Tip label={moment(at, 'dddd')}>
                <button type="button" aria-label={said} onClick={open} className="mr-1 hidden shrink-0 rounded-md @[31rem]/head:block px-1.5 py-1 text-meta whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                  <span className="hidden @[30rem]/head:inline">{said}</span>
                  <span className="@[30rem]/head:hidden">{short}</span>
                </button>
              </Tip>
            </div>
            {tools}
            {back}
            {/* Out to a small window of its own, as Arc's Little Arc; ⌘O there brings it back. Main window only. */}
            {canSplit() && type !== 'task' && type !== 'goal' && (
              <Tip label="Open in its own window  ⌘O">
                <button type="button" aria-label="Open in its own window" data-open-apart onClick={() => openApart(type, versions.id)} className={TOOL}><AliveIcon icon={ExternalLinkIcon} size={16} /></button>
              </Tip>
            )}
            {details && (
              <Tip label={detailsOut ? 'Hide details' : 'Details'}>
                {/* Named in words where there is room: guides and examples send you to “Details”, so it says so. */}
                <button type="button" aria-label="Details" aria-pressed={detailsOut} onClick={() => showDetails(!detailsOut, inPane)} className={`${TOOL} @[34rem]/head:w-auto @[34rem]/head:gap-1.5 @[34rem]/head:px-1.5 @[34rem]/head:text-xs ${detailsOut ? 'bg-accent text-foreground' : ''}`}><AliveIcon icon={LayoutSidebarRightIcon} size={16} /><span className="hidden @[34rem]/head:inline">Details</span></button>
              </Tip>
            )}
            {/* A locked note says so where its tools are, quietly; a click unlocks it. */}
            {locked && ownTable && (
              <Tip label="Locked, read only: click to unlock">
                <button type="button" data-note-lock aria-label="Unlock this note" onClick={() => lockTo(false)} className={`${TOOL} cursor-pointer`}><AliveIcon icon={LockIcon} size={16} /></button>
              </Tip>
            )}
            <DropdownMenu modal={false} onOpenChange={(open) => open && readTimed()}>
              <Tip label="More">
                <DropdownMenuTrigger asChild>
                  <button type="button" aria-label="More" className={TOOL}><AliveIcon icon={DotsHorizontalIcon} size={16} /></button>
                </DropdownMenuTrigger>
              </Tip>
              <DropdownMenuContent align="end" className="w-64">
                {grouped([
                island(ends.some((one) => one.label === 'Open it again') ? 'Where it went' : 'Deal with it', true, ends.map((one) => entry(one))),
                // Under “Make it”, each says only what it becomes (“Make it a task” reads “A task”), as the row's menu has it.
                island(ISLANDS.make, true, makes.map((one) => entry(madeLine(one)))),
                // Out of the Inbox already (its way back among them), it is where it went, as its row's menu says.
                island(away || wheres.some((one) => one.label === 'Back to the Inbox') ? 'Where it went' : ISLANDS.where, true, wheres.map((one) => entry(one))),
                island(ISLANDS.mark, true, [
                  // Only on a kept note: Favorites and the lock are never offered in the Inbox or on a note put away.
                  onPin && stage === 'kept' && line({ label: pinned ? 'Remove from Favorites' : 'Add to Favorites', run: onPin }),
                  ...marks.map((one) => entry(one)),
                  ownTable && stage === 'kept' && line({ label: locked ? 'Unlock this note' : 'Lock this note', run: () => lockTo(!locked) })
                ])
                // Put away, the Bin stands beside “Bring back” under “Where it went”: its two ways out, together, and never
                // a heading-less line of one.
                ], away ? binned.map((one) => entry(one)) : [])}
                {/* How the page is laid out, with the ways to open and look at it: after what is done with the note. */}
                {ownTable && !away && <WidthRow width={pane?.width ?? looks.width ?? width} pick={(next) => (pane ? pane.set(next) : setNoteWidth(ownTable, String(versions.id), looks.width, next))} />}
                {grouped([
                island('Open and look', false, [
                  ...finds.map((one) => entry(one)),
                  nest('Open in…', opens),
                  // The queue's two rows sit in Read's own list, apart by a line: a list inside a list inside the menu
                  // was gone before the pointer reached it (the owner's call, 13 Dec).
                  nest('Read', [...readLines, ...queue.flatMap((one): (Line | Nest | 'separator')[] => ['separator', ...('items' in one ? shown(one.items) : [one])])]),
                  nest('Look', lookLines, lookExtra)
                ]),
                island(ISLANDS.own, false, rest.map((one) => entry(one))),
                island('Edit', true, away ? [] : [
                  ...changes.map((one) => entry(one)),
                  line({ label: 'Version history', run: open }),
                  /* Drafted from the note's own words, kept or dropped where its Details open (note-questions.tsx); ⌘K has it too. */
                  type === 'capture' && <DropdownMenuItem key="questions" data-make-questions onSelect={() => makeQuestions(inPane ?? '')}>Make cards from this note</DropdownMenuItem>
                ]),
                // Taking it elsewhere: its link with the rest of its copies, then another book, rare, last before the Bin.
                // Put away, only its link, to point to it from a note.
                island(ISLANDS.share, true, inbox ? [] : away ? [copyLine && line(copyLine)] : [
                  ...(exported.length
                    ? exported.map((one) => ('items' in one ? nest(one.label, tidy([...(copyLine ? [copyLine] : []), ...shown(one.items), 'separator', ...files])) : entry(one)))
                    : [nest('Export', tidy([...(copyLine ? [copyLine] : []), 'separator', ...files]))]),
                  ...books.map((one) => entry(one))
                ])
                ], away ? [] : binned.map((one) => entry(one)))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )} />
      )}
    </div>
    {/* A note you changed your mind on says so under its head, and opens what you think now. */}
    {type !== 'task' && type !== 'goal' && <ChangedLine id={String(versions.id)} className="mx-3 mt-1 @[40rem]/page:mx-[clamp(0.75rem,10%,4.25rem)]" />}
    {/* A word's dictionary entry is drawn over its words by CaptureLead (captures-view.tsx), wherever its page is. */}
    </>
  )
}

// --- the time a note took to write

/**
 * A line for a note's Details: the time spent writing it here, and over how
 * many days ("About 40 min over 6 days"). No count of words: the words typed
 * (485) beside the header's words in the note (478) read as one count that
 * disagreed (13 Dec long run); the header's is the note's one count. Counted as you write (word-log.ts), so a note brought in whole
 * says nothing, and nothing shows until there is a minute of it.
 */
export function WritingSpent({ id, took = 0, fallback = null }: { id: string; /** The quick capture's own time to write it, in ms, counted in. */ took?: number; /** Shown instead while there is under a minute of writing here. */ fallback?: React.ReactNode }): React.JSX.Element | null {
  const spent = useLive(() => window.api.haligtree('words:note', id) as Promise<{ words: number; seconds: number; days: number }>, null as { words: number; seconds: number; days: number } | null, [id])
  const seconds = (spent?.seconds ?? 0) + Math.round(took / 1000)
  if (!spent || spent.seconds < 60) return <>{fallback}</>
  return (
    <Prop icon={PenLine}>
      <span data-writing-spent className="min-w-0"><span className="mr-1.5 text-muted-foreground">Writing</span>About {howLong(seconds / 60)}{spent.days > 1 ? ` over ${num(spent.days)} days` : ''}</span>
    </Prop>
  )
}

// --- the map of a note's links

/**
 * A small live Map of one note: it in the middle, every note it links to or
 * is linked from around it, and the links between those, so neighbours that
 * belong together cluster. "2 steps" reaches one link further, to the notes
 * your neighbours link with (the busiest 60, said so when there are more):
 * where a note's ideas lead, as Capacities and Obsidian's local graph show. It and its busiest few are named; pointed at, a
 * dot names itself and lights up its links; clicked, it opens. Drag to move,
 * pinch or ⌘-scroll to zoom. The button opens the whole Map on this note.
 */
/** How far out a note's own map reaches, the same for every note. */
const STEPS_KEY = 'localGraph:steps'
/** Notes two steps out, at most: the busiest are kept, so the small map stays readable. */
const FURTHEST = 60

export function LocalGraph({ id, title, onOpen }: { id: string; title: string; onOpen?: (type: string, id: string) => void }): React.JSX.Element | null {
  const [graph, setGraph] = useState<(Graph & { out: number; in: number; further: number; furtherAll: number }) | null>(null)
  const [steps, setSteps] = useState<'1' | '2'>(() => (localStorage.getItem(STEPS_KEY) === '2' ? '2' : '1'))
  const pickSteps = (next: '1' | '2'): void => {
    if (next === steps) return
    chime(next === '2' ? 'zoomout' : 'zoomin')
    localStorage.setItem(STEPS_KEY, next)
    setSteps(next)
  }
  const fit = useRef<() => void>(() => undefined)
  const named = useRef(title)
  named.current = title
  useEffect(() => {
    let gone = false
    // Its own links, with each neighbour's kind, size and links to the others from the whole map.
    const load = (): void => void Promise.all([notes.graph(id), notes.map()]).then(([own, all]) => {
      if (gone) return
      const known = new Map(all.nodes.map((node) => [node.id, node]))
      const around = new Map<string, GraphNode>()
      for (const node of [...own.out, ...own.in]) around.set(node.id, node)
      // Each link weighed as on the Map, by how often the two link.
      const weight = new Map(all.edges.map(([a, b, times]) => [`${a} ${b}`, times ?? 1]))
      const edges: MapEdge[] = [...around.keys()].map((other) => [id, other, weight.get(id < other ? `${id} ${other}` : `${other} ${id}`) ?? 1])
      for (const [a, b, times] of all.edges) if (a !== id && b !== id && around.has(a) && around.has(b)) edges.push([a, b, times])
      // Two steps: the notes a neighbour links with that this one does not, from the whole map (never a private one,
      // which the map leaves off), the busiest first, and every link among all of them.
      const reach = new Map<string, number>()
      if (steps === '2') for (const [a, b] of all.edges) {
        const [near, far] = around.has(a) ? [a, b] : around.has(b) ? [b, a] : ['', '']
        if (near && far !== id && !around.has(far) && known.has(far)) reach.set(far, known.get(far)?.links ?? 1)
      }
      const further = [...reach].sort((x, y) => y[1] - x[1]).slice(0, FURTHEST).map(([other]) => known.get(other)!)
      const furtherIds = new Set(further.map((node) => node.id))
      for (const [a, b, times] of all.edges) if ((furtherIds.has(a) && (around.has(b) || furtherIds.has(b))) || (furtherIds.has(b) && around.has(a))) edges.push([a, b, times])
      const next = {
        nodes: [
          { type: 'capture', id, title: named.current, kind: known.get(id)?.kind ?? 'note', links: around.size, picture: known.get(id)?.picture },
          // With its tag's colour and its picture, as on the Map.
          ...[...around.values()].map((node) => ({ type: node.type, id: node.id, title: node.title, kind: known.get(node.id)?.kind ?? 'note', links: known.get(node.id)?.links ?? 1, private: !!node.private, tag: known.get(node.id)?.tag, tint: known.get(node.id)?.tint, picture: node.private ? undefined : known.get(node.id)?.picture })),
          // Drawn as the smallest dots, with no picture, so the notes beyond read apart from its own neighbours.
          ...further.map((node) => ({ type: node.type, id: node.id, title: node.title, kind: node.kind, links: 1, tag: node.tag, tint: node.tint }))
        ],
        edges, alone: 0, out: own.out.length, in: own.in.length, further: further.length, furtherAll: reach.size
      }
      setGraph((last) => (JSON.stringify(last) === JSON.stringify(next) ? last : next))
    })
    load()
    // After things settle, not on every keystroke of an autosave: the links
    // are read from every note's words.
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = window.api.captures.onChange(() => {
      clearTimeout(timer)
      timer = setTimeout(load, 1500)
    })
    return () => {
      gone = true
      clearTimeout(timer)
      stop()
    }
  }, [id, steps])
  if (!graph) return null
  const linked = graph.nodes.length - 1 - graph.further
  return (
    // How far it reaches sits beside the island's name, out of the footer's way in a narrow details column.
    <Island compact title="Links" filled={linked > 0} actions={linked > 0 ? <span data-local-steps className="shrink-0"><Switch options={[{ id: '1', label: '1 step' }, { id: '2', label: '2 steps' }]} value={steps} pick={pickSteps} /></span> : undefined}>
      {!linked ? (
        <p className="px-2 py-1.5 text-xs text-muted-foreground"><Typed text="No links yet. Type @ in the note to link another, and it shows here." step={25} /></p>
      ) : (
        <div data-local-graph>
          <GraphCanvas map={graph} centre={id} fit={fit} onOpen={(type, to) => onOpen?.(type, to)} className="h-[248px]" />
          <div className="flex min-h-8 items-center gap-1 border-t border-border/60 pr-1 pl-2 text-xs text-muted-foreground">
            <span data-local-count className="min-w-0 py-1 leading-snug tabular-nums"><span className="whitespace-nowrap"><Rolling text={graph.out} /> out · <Rolling text={graph.in} /> in</span>{steps === '2' && <> · <span className="whitespace-nowrap"><Rolling text={graph.further} />{graph.furtherAll > graph.further ? ` of ${num(graph.furtherAll)}` : ''} two steps away</span></>}</span>
            <Tip label="Fit">
              <button type="button" aria-label="Fit" onClick={() => (chime('tap'), fit.current())} className="ml-auto shrink-0 rounded-md p-1 transition-colors hover:bg-accent hover:text-foreground"><AliveIcon icon={ExpandIcon} size={14} /></button>
            </Tip>
            {onOpen && (
              <button type="button" onClick={() => (chime('open'), showOnMap(id), onOpen('view', 'map'))} className="shrink-0 rounded-md px-1.5 py-1 whitespace-nowrap transition-colors hover:bg-accent hover:text-foreground">See on Map</button>
            )}
          </div>
        </div>
      )}
    </Island>
  )
}
