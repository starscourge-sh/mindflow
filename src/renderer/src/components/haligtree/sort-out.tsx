import { useEffect, useMemo, useRef, useState } from 'react'
import { chime } from '@/lib/sound'
import { haligtree } from '@/lib/haligtree'
import { useByKeys } from '@/lib/motion'
import { readingQueue } from '@/lib/reading-queue'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { dumpOut, sortOut, suggestedTag, type Sort, type Sorted } from '../../../../main/day-lines'
import { readTask } from '../../../../main/task-words'
import { dayjs } from '../../../../main/dates'
import { inReminders, remindersInUse } from '@/lib/reminders'
import { speakOrStop, talkInto, useTalkingInto } from './talk'
import { Mic } from 'lucide-react'
import { clock, num, plural } from '../../../../main/dates'
import { shiftTo } from './tasks-view'
import { LitWords } from './task-input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { AskKey, Island, PANEL_FIELD, POP_ISLANDS, Tip, toast } from './ui'
import { ChevronDown, Undo2, X } from 'lucide-react'
import { menuOpen } from '@/lib/menu-keys'
import { CREDIT_LETTER } from '../../../../main/import'

/**
 * Sort this out: a running page pasted in (the kind kept in Raycast Notes or
 * Apple Notes, with Now and Next, links, a word to learn, a saying, ideas)
 * shown line by line as what each is best kept as. Every line can be changed
 * or left out before anything happens, and nothing moves until “Sort them”.
 * The page itself stays as it was. One Undo takes back all of it.
 */

const KINDS: { id: Sort; label: string; said: [string, string] }[] = [
  { id: 'task', label: 'Task', said: ['task', 'tasks'] },
  { id: 'link', label: 'Link', said: ['link to read', 'links to read'] },
  { id: 'word', label: 'Term', said: ['term to learn', 'terms to learn'] },
  { id: 'saying', label: 'Saying', said: ['saying', 'sayings'] },
  { id: 'note', label: 'Note', said: ['note', 'notes'] },
  { id: 'skip', label: 'Leave', said: ['left out', 'left out'] }
]
/** No words of a line are kept plain here: every one is read when its task is made. */
const NONE_KEPT: [] = []
const TINT: Record<Sort, string> = {
  task: 'var(--tt-color-text-orange)', link: 'var(--tt-color-text-blue)', word: 'var(--tt-color-text-green)',
  saying: 'var(--tt-color-text-purple)', note: 'var(--muted-foreground)', skip: 'var(--muted-foreground)'
}

/** A note's words as the editor keeps them: one paragraph. */
const doc = (text: string): unknown => ({ type: 'doc', content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }] })
const SAYING = new RegExp(String.raw`^["“'‘]?(.+?)["”'’]?\s*[-–—]\s*(${CREDIT_LETTER}{2,60})$`, 'u')
/** "Slow is smooth. - Navy SEALs": the words and who said them. */
const saying = (text: string): { words: string; by?: string } => {
  const found = SAYING.exec(text)
  return found ? { words: found[1].trim(), by: found[2].trim() } : { words: text.replace(/^["“'‘]|["”'’]$/g, '').trim() }
}

export function SortSheet(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ text: string; origin: string | null; dump?: boolean } | null>(null)
  useEffect(() => {
    const open = (event: Event): void => {
      chime('open')
      setAsked((event as CustomEvent<{ text: string; origin: string | null; dump?: boolean }>).detail)
    }
    window.addEventListener('haligtree:sort-out', open)
    return () => window.removeEventListener('haligtree:sort-out', open)
  }, [])
  if (!asked) return null
  if (asked.dump && !asked.text.trim()) return <DumpField onClose={() => setAsked(null)} onSplit={(text) => setAsked({ text, origin: null, dump: true })} />
  return <Sheet key={asked.text} text={asked.text} origin={asked.origin} dump={asked.dump} onClose={() => setAsked(null)} />
}

/** When a task's words say it is for: "Fri 5 Dec", "by Mon 1 Jan", or nothing. Read as the task will be made. */
function whenSaid(words: string): string | null {
  const read = readTask(words)
  const day = (iso: string, timed: boolean): string => `${dayjs(iso).format('ddd D MMM')}${timed ? `, ${clock(iso)}` : ''}`
  const parts = [read.due && day(read.due, !read.allDay), read.deadline && `due by ${day(read.deadline, read.deadlineTimed)}`, read.plan === 'someday' && 'Maybe, someday', read.recurrence && read.recurrence]
  return parts.filter(Boolean).join(' · ') || null
}

/**
 * A brain dump's first step: everything on your mind, said (the mic, or holding the talk key, as in any field) or
 * pasted as it comes; ⌘↵ splits it into tasks to check in the sheet. Nothing is made here.
 */
function DumpField({ onClose, onSplit }: { onClose: () => void; onSplit: (text: string) => void }): React.JSX.Element {
  const keyed = useByKeys(true)
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const listening = useTalkingInto(field)
  const close = (): void => (chime('fold'), onClose())
  const split = (): void => (text.trim() ? (chime('tap'), onSplit(text)) : chime('nope'))
  useEffect(() => field.current?.focus(), [])
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[5vh]" onMouseDown={close}>
      <div role="dialog" aria-label="Brain dump" data-brain-dump
        className={`flex w-[min(44rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-background shadow-(--mf-panel-shadow) ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 duration-200'}`}
        onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b px-5 py-3">
          <h2 className="font-heading text-heading font-semibold text-foreground">Brain dump</h2>
          <p className="basis-full text-body text-foreground">Say or paste everything on your mind, as it comes. <strong className="font-semibold">Each thing becomes a task</strong>, with the day you said read from its words.</p>
        </div>
        <div className="px-5 py-4">
          <textarea ref={field} data-brain-dump-words value={text} rows={6} aria-label="Everything on your mind"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && event.metaKey) (event.preventDefault(), split())
              else if (event.key === 'Escape') (event.preventDefault(), event.stopPropagation(), close())
            }}
            placeholder="call mum friday, pay rent by the 1st, book the dentist…"
            className="mf-ruled w-full resize-none border-0 bg-transparent p-0 text-body text-foreground outline-none placeholder:italic placeholder:text-muted-foreground" />
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t px-5 py-3">
          {/* While the box listens it says so here, lit, and pressed it stops, keeping the words (talk.tsx). */}
          <Tip label={listening ? 'Stop listening and keep the words  ↵' : 'Speak it: or hold the talk key in the box'}>
            <Button type="button" variant="ghost" size="sm" data-brain-dump-speak data-talk-toggle data-listening={listening || undefined} aria-pressed={listening}
              className={`cursor-pointer hover:text-foreground ${listening ? 'bg-accent text-foreground' : 'text-(--mf-muted-strong)'}`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => speakOrStop(() => (field.current?.focus(), void talkInto('tap')))}>
              <Mic className={listening ? 'text-[var(--tt-color-text-red)] motion-safe:animate-pulse' : undefined} />{listening ? 'Listening…' : 'Speak'}
            </Button>
          </Tip>
          <span className="flex-1" />
          <Button type="button" variant="ghost" size="sm" className="cursor-pointer text-(--mf-muted-strong) hover:text-foreground" onClick={close}>Cancel<AskKey label="Escape">Esc</AskKey></Button>
          <Button size="sm" className="cursor-pointer" disabled={!text.trim()} onClick={split}>Split into tasks<AskKey label="Command Return">⌘↵</AskKey></Button>
        </div>
      </div>
    </div>
  )
}

function Sheet({ text, origin, dump = false, onClose }: { text: string; origin: string | null; /** A brain dump: every piece a task, each with its date read out. */ dump?: boolean; onClose: () => void }): React.JSX.Element {
  // Opened by a key it is simply there, read once: a click inside never plays the entrance after.
  const keyed = useByKeys(true)
  const first = useMemo(() => (dump ? dumpOut(text) : sortOut(text)), [text, dump])
  // Made in your Mac's Reminders too: on when you already keep tasks there.
  const [reminders, setReminders] = useState(() => dump && remindersInUse())
  const [rows, setRows] = useState<Sorted[]>(first)
  // Tags offered from a leading "[word]": chosen only by you.
  const [tagged, setTagged] = useState<Record<string, boolean>>({})
  // From the box there is no page yet: kept as one note too unless you say not.
  const [keepPage, setKeepPage] = useState(!origin && !dump)
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const set = (id: string, patch: Partial<Sorted>): void => setRows((all) => all.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  const counts = KINDS.map((kind) => [kind, rows.filter((row) => row.kind === kind.id).length] as const).filter(([, n]) => n)
  const kept = rows.filter((row) => row.kind !== 'skip')
  const close = (): void => (chime('fold'), onClose())
  /** The next or last kind, round the list, Leave included. */
  const cycle = (row: Sorted, by: 1 | -1): void => {
    const at = KINDS.findIndex((kind) => kind.id === row.kind)
    chime('tap')
    set(row.id, { kind: KINDS[(at + by + KINDS.length) % KINDS.length].id })
  }

  /** The words a line is kept with: a chosen tag moved from its "[word]" to the end as #tag. */
  const words = (row: Sorted): string => {
    const tag = row.suggest && tagged[row.id] ? row.suggest : null
    const body = tag ? row.text.replace(/^\s*\[[^\]]+\]\s*/, '') : row.text
    return [body, tag && `#${tag}`, row.tag && row.kind === 'note' && `#${row.tag}`].filter(Boolean).join(' ')
  }

  const sort = async (): Promise<void> => {
    if (busy || !kept.length) return chime('nope')
    setBusy(true)
    const tasks: { id: string; existed: boolean }[] = []
    let reminded = 0
    let toReminders = reminders
    const captures: string[] = []
    let page: string | null = null
    // Links that were kept but could not join the Queue: said, not dropped.
    let unqueued = 0
    try {
      if (keepPage && !origin) page = await window.api.captures.create({ kind: 'note', body: { type: 'doc', content: text.split('\n').map((line) => ({ type: 'paragraph', content: line.trim() ? [{ type: 'text', text: line }] : [] })) } })
      const from = origin ?? page ?? undefined
      for (const row of kept) {
        const line = words(row)
        if (row.kind === 'task') {
          const head = (row.under ?? '').toLowerCase()
          const made = await haligtree.addTask(line, from, head === 'now' || head === 'today')
          tasks.push({ id: made.id, existed: made.existed })
          if (made.existed) continue
          if (head === 'later' || head === 'someday') await haligtree.saveTask(made.id, { plan: 'someday' })
          if (head === 'tomorrow') await haligtree.saveTask(made.id, { due: shiftTo(1) })
          // Ticked on the page already: done, and no tick of today's, as every other pasted list's done lines are. Before
          // its steps, so those left unticked close with it (main's `lightKids`).
          if (row.done) await haligtree.saveTask(made.id, { status: 'done' })
          if (row.steps.length) await haligtree.saveTask(made.id, { subtasks: row.steps })
          // Refused once (Reminders not allowed), it is said once and not asked again for the rest.
          if (toReminders && (await inReminders(made.id, line))) reminded++
          else toReminders = false
          continue
        }
        const kind = row.kind === 'saying' ? 'quote' : row.kind
        const said = row.kind === 'saying' ? saying(line) : { words: line }
        const id = await window.api.captures.create({ kind: kind as 'note', body: doc(said.words), origin: from, ...(said.by ? { attribution: said.by } : {}) })
        captures.push(id)
        if (row.kind === 'link') await readingQueue.add([id]).catch(() => void unqueued++)
      }
    } finally {
      setBusy(false)
    }
    chime('promote')
    onClose()
    const parts = KINDS.filter((kind) => kind.id !== 'skip').map((kind) => [kind, kept.filter((row) => row.kind === kind.id).length] as const).filter(([, n]) => n)
      .map(([kind, n]) => `${num(n)} ${kind.said[n === 1 ? 0 : 1]}`)
    const missed = unqueued ? `. ${unqueued === 1 ? 'One link' : `${num(unqueued)} links`} could not join the Reading queue and ${unqueued === 1 ? 'waits' : 'wait'} in the Inbox` : ''
    toast(`${dump ? 'Made' : 'Sorted'}: ${parts.join(', ')}${reminded ? `, ${num(reminded)} in Reminders` : ''}${missed}`, () => {
      chime('undo')
      void Promise.all([
        ...(reminded ? tasks.map((one) => window.api.haligtree('reminders:remove', one.id)) : []),
        ...tasks.map((one) => haligtree.unmakeTask(one.id, one.existed, [], [])),
        ...captures.map((id) => (origin || page ? haligtree.unmakeCapture(id, (origin ?? page)!) : window.api.captures.save(id, { status: 'discarded' }))),
        ...(page ? [window.api.captures.save(page, { status: 'discarded' })] : [])
      ])
    }, unqueued ? 'warning' : 'success')
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      // An open kind menu takes its own Escape: only that closes, every choice kept.
      if (event.key === 'Escape' && menuOpen()) return
      if (event.key === 'Escape') return void (event.preventDefault(), event.stopImmediatePropagation(), close())
      if (event.key === 'Enter' && event.metaKey) return void (event.preventDefault(), void sort())
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // Under the heading each line sat under, as the page had them.
  const groups = rows.reduce<{ under: string | null; rows: Sorted[] }[]>((all, row) => {
    const last = all[all.length - 1]
    if (last && last.under === row.under) last.rows.push(row)
    else all.push({ under: row.under, rows: [row] })
    return all
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-[5vh]" onMouseDown={close}>
      <div ref={box} role="dialog" aria-label="Sort this out" data-sort-out
        className={`flex max-h-[88vh] w-[min(44rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-background shadow-(--mf-panel-shadow) ${keyed ? '' : 'animate-in fade-in-0 slide-in-from-bottom-2 duration-200'}`}
        onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b px-5 py-3">
          <h2 className="font-heading text-heading font-semibold text-foreground">{dump ? 'Brain dump' : 'Sort this out'}</h2>
          <p data-sort-note className="basis-full text-body text-foreground">{dump ? `${plural(rows.length, 'thing')}. Fix any words or days; ` : `${num(rows.length)} lines. Change any guess; `}<strong className="font-semibold">{dump ? 'nothing is made until you say so' : 'nothing moves until you say so'}</strong>.</p>
        </div>
        {/* Each heading the lines sat under, small over an island of its lines, as Display's popover groups its rows. */}
        <div className={`overflow-y-auto px-5 py-4 ${POP_ISLANDS}`}>
          {groups.map((group, at) => (
            <Island key={at} compact title={group.under ?? undefined} name={`${group.under ?? ''}${at}`}>
                {group.rows.map((row) => (
                  <div key={row.id} data-sort-row={row.id} data-kind={row.kind} className="flex flex-col gap-1 px-2 py-1.5">
                    <div className="flex items-center gap-2">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          {/* A choice, and looks it: a chevron, a hover, and ↑ ↓ change it without opening the list. */}
                          <button type="button" aria-label={`Keep it as: ${KINDS.find((kind) => kind.id === row.kind)!.label}. Change`} data-kind-chip
                            onKeyDown={(event) => {
                              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                              event.preventDefault()
                              event.stopPropagation()
                              cycle(row, event.key === 'ArrowDown' ? 1 : -1)
                            }}
                            className={`${PANEL_FIELD.replace("w-full ", "")} w-[5.5rem] shrink-0 cursor-pointer font-semibold transition-colors hover:bg-accent/50 data-[state=open]:border-ring`} style={{ color: TINT[row.kind] }}>
                            {KINDS.find((kind) => kind.id === row.kind)!.label}
                            <ChevronDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          {KINDS.map((kind) => (
                            <DropdownMenuItem key={kind.id} onSelect={() => (chime('tap'), set(row.id, { kind: kind.id }))}>
                              <span className="font-semibold" style={{ color: TINT[kind.id] }}>{kind.label}</span>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                      {/* A task's words lit as every task line lights them (task-input.tsx `LitWords`): the day, the #tag it will be made with. */}
                      <span className="group/field relative min-w-0 flex-1 rounded-md focus-within:bg-accent/50">
                        {row.kind === 'task' && <span aria-hidden data-mirror className="pointer-events-none absolute inset-0 overflow-hidden px-1.5 py-0.5 text-body text-ellipsis whitespace-pre text-foreground group-focus-within/field:text-clip"><LitWords value={row.text} plain={NONE_KEPT} /></span>}
                        <input value={row.text}
                          // ⌥↑ ⌥↓ change what it is kept as from the words themselves.
                          onKeyDown={(event) => {
                            if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
                            event.preventDefault()
                            cycle(row, event.key === 'ArrowDown' ? 1 : -1)
                          }} onChange={(event) => set(row.id, { text: event.target.value, suggest: suggestedTag(event.target.value) })} aria-label="Its words"
                          onScroll={(event) => void (event.currentTarget.previousElementSibling && (event.currentTarget.previousElementSibling.scrollLeft = event.currentTarget.scrollLeft))}
                          className={`relative block w-full bg-transparent px-1.5 py-0.5 text-body outline-none ${row.kind === 'skip' ? 'text-muted-foreground line-through' : row.kind === 'task' ? 'text-transparent caret-foreground' : 'text-foreground'}`} />
                      </span>
                      {row.suggest && row.kind !== 'skip' && (
                        <button type="button" aria-pressed={!!tagged[row.id]} onClick={() => (chime(tagged[row.id] ? 'untag' : 'tag'), setTagged((all) => ({ ...all, [row.id]: !all[row.id] })))}
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-control transition-colors ${tagged[row.id] ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}>
                          {tagged[row.id] ? `#${row.suggest}` : `Tag #${row.suggest}?`}
                        </button>
                      )}
                      {/* Left out, or back in: one click, the line stays where it is. */}
                      <Tip label={row.kind === 'skip' ? 'Keep this line after all' : 'Leave this line out'}>
                        <button type="button" data-leave={row.id} aria-label={row.kind === 'skip' ? 'Keep this line after all' : 'Leave this line out'}
                          onClick={() => (chime(row.kind === 'skip' ? 'on' : 'off'), set(row.id, { kind: row.kind === 'skip' ? (first.find((one) => one.id === row.id)?.kind ?? 'note') === 'skip' ? 'note' : first.find((one) => one.id === row.id)!.kind : 'skip' }))}
                          className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                          {row.kind === 'skip' ? <Undo2 className="size-3.5" /> : <X className="size-3.5" />}
                        </button>
                      </Tip>
                    </div>
                    {dump && row.kind === 'task' && (() => {
                      const when = whenSaid(words(row))
                      return <p data-dump-when={when ?? ''} className={`pl-[6.375rem] text-control ${when ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{when ?? 'No day said: it waits in Later with no day yet'}</p>
                    })()}
                    {row.kind === 'task' && row.done && <p className="pl-[6.375rem] text-control font-medium text-[var(--tt-color-text-green)]">Ticked on the page: kept as done</p>}
                    {row.kind === 'task' && row.steps.length > 0 && (
                      <p className="pl-[6.375rem] text-control text-muted-foreground">{num(row.steps.length)} {row.steps.length === 1 ? 'subtask' : 'subtasks'}: {row.steps.map((one) => one.text).join(', ')}</p>
                    )}
                    {row.kind === 'note' && row.tag && <p className="pl-[6.375rem] text-control text-muted-foreground">Tagged #{row.tag}, from its heading</p>}
                  </div>
                ))}
            </Island>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t px-5 py-3">
          <p data-sort-counts className="min-w-0 flex-1 text-body text-foreground">
            {counts.filter(([kind]) => kind.id !== 'skip').map(([kind, n], at) => (
              <span key={kind.id}>{at ? ', ' : ''}<strong className="font-semibold tabular-nums" style={{ color: TINT[kind.id] }}>{num(n)}</strong> {kind.said[n === 1 ? 0 : 1]}</span>
            ))}
          </p>
          {dump && (
            <label data-dump-reminders className="flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-control whitespace-nowrap text-foreground/85 hover:bg-accent/60">
              <Switch checked={reminders} onCheckedChange={(on) => (chime(on ? 'on' : 'off'), setReminders(on))} />
              In Reminders too
            </label>
          )}
          {!origin && !dump && (
            // The app's own switch, set as the Inbox's "Show dealt with too" is: the switch, then its words.
            <label data-keep-page className="flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-control whitespace-nowrap text-foreground/85 hover:bg-accent/60">
              <Switch checked={keepPage} onCheckedChange={(on) => (chime(on ? 'on' : 'off'), setKeepPage(on))} />
              Keep the page as a note too
            </label>
          )}
          <Button type="button" variant="ghost" size="sm" className="cursor-pointer text-(--mf-muted-strong) hover:text-foreground" onClick={close}>Cancel<AskKey label="Escape">Esc</AskKey></Button>
          <Button size="sm" className="cursor-pointer" disabled={busy || !kept.length} onClick={() => void sort()}>{dump ? `Make ${kept.length === 1 ? 'it' : `${num(kept.length)} tasks`}` : 'Sort them'}<AskKey label="Command Return">⌘↵</AskKey></Button>
        </div>
      </div>
    </div>
  )
}
