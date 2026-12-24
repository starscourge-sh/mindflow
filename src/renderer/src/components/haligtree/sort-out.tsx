import { useEffect, useMemo, useRef, useState } from 'react'
import { BookA, Circle, CircleSlash, FileText, Link, Mic, Quote, SquareCheckBig, Undo2, X } from 'lucide-react'
import { chime } from '@/lib/sound'
import { haligtree } from '@/lib/haligtree'
import { useByKeys } from '@/lib/motion'
import { readingQueue } from '@/lib/reading-queue'
import { dumpOut, sortOut, suggestedTag, type Sort, type Sorted } from '../../../../main/day-lines'
import { readTask } from '../../../../main/task-words'
import { clock, dayjs, num } from '../../../../main/dates'
import { inReminders, remindersInUse } from '@/lib/reminders'
import { speakOrStop, talkInto, useTalkingInto } from './talk'
import { shiftTo } from './tasks-view'
import { LitWords } from './task-input'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tip, toast } from './ui'
import { Orb } from './orb'
import { MANY, Sheet, SheetCancel, SheetCheck, SheetKey, SheetKeys, SheetRows, many } from './sheet'
import { menuOpen } from '@/lib/menu-keys'
import { CREDIT_LETTER } from '../../../../main/import'

/**
 * Sort this out: a running page pasted in (the kind kept in Raycast Notes or
 * Apple Notes, with Now and Next, links, a word to learn, a saying, ideas)
 * shown line by line as what each is best kept as. Every line can be changed
 * or left out before anything happens, and nothing moves until “Sort them”.
 * The page itself stays as it was. One Undo takes back all of it.
 * The brain dump is the same for things to do: what is on your mind, said or
 * typed, with the tasks it holds under it as you go.
 */

const KINDS: { id: Sort; label: string; icon: typeof Circle; said: [string, string] }[] = [
  { id: 'task', label: 'Task', icon: SquareCheckBig, said: ['task', 'tasks'] },
  { id: 'link', label: 'Link', icon: Link, said: ['link to read', 'links to read'] },
  { id: 'word', label: 'Term', icon: BookA, said: ['term to learn', 'terms to learn'] },
  { id: 'saying', label: 'Saying', icon: Quote, said: ['saying', 'sayings'] },
  { id: 'note', label: 'Note', icon: FileText, said: ['note', 'notes'] },
  { id: 'skip', label: 'Leave', icon: CircleSlash, said: ['left out', 'left out'] }
]
const kindOf = (id: Sort): (typeof KINDS)[number] => KINDS.find((kind) => kind.id === id)!
/** No words of a line are kept plain here: every one is read when its task is made. */
const NONE_KEPT: [] = []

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
  const Asked = asked.dump ? Dump : Sorting
  return <Asked key={asked.text} text={asked.text} origin={asked.origin} onClose={() => setAsked(null)} />
}

/** When a task's words say it is for: "Fri 5 Dec", "by Mon 1 Jan", or nothing. Read as the task will be made. */
function whenSaid(words: string): string | null {
  const read = readTask(words)
  const day = (iso: string, timed: boolean): string => `${dayjs(iso).format('ddd D MMM')}${timed ? `, ${clock(iso)}` : ''}`
  const parts = [read.due && day(read.due, !read.allDay), read.deadline && `due by ${day(read.deadline, read.deadlineTimed)}`, read.plan === 'someday' && 'Maybe, someday', read.recurrence && read.recurrence]
  return parts.filter(Boolean).join(' · ') || null
}

/** Every line made into what it is kept as (`line`: its words), with one notice and one Undo for the lot. `step`: how many are made so far. */
async function make(kept: Sorted[], line: (row: Sorted) => string, how: { verb: string; origin: string | null; /** The page itself, kept as one note too. */ page?: string; reminders?: boolean; step: (done: number) => void; made: () => void }): Promise<void> {
  const { origin } = how
  const tasks: { id: string; existed: boolean }[] = []
  let reminded = 0
  let toReminders = !!how.reminders
  const captures: string[] = []
  let page: string | null = null
  // Links that were kept but could not join the Queue: said, not dropped.
  let unqueued = 0
  if (how.page) page = await window.api.captures.create({ kind: 'note', body: { type: 'doc', content: how.page.split('\n').map((words) => ({ type: 'paragraph', content: words.trim() ? [{ type: 'text', text: words }] : [] })) } })
  const from = origin ?? page ?? undefined
  for (const [at, row] of kept.entries()) {
    how.step(at + 1)
    const words = line(row)
    if (row.kind === 'task') {
      const head = (row.under ?? '').toLowerCase()
      const made = await haligtree.addTask(words, from, head === 'now' || head === 'today')
      tasks.push({ id: made.id, existed: made.existed })
      if (made.existed) continue
      if (head === 'later' || head === 'someday') await haligtree.saveTask(made.id, { plan: 'someday' })
      if (head === 'tomorrow') await haligtree.saveTask(made.id, { due: shiftTo(1) })
      // Ticked on the page already: done, and no tick of today's, as every other pasted list's done lines are. Before
      // its steps, so those left unticked close with it (main's `lightKids`).
      if (row.done) await haligtree.saveTask(made.id, { status: 'done' })
      if (row.steps.length) await haligtree.saveTask(made.id, { subtasks: row.steps })
      // Refused once (Reminders not allowed), it is said once and not asked again for the rest.
      if (toReminders && (await inReminders(made.id, words))) reminded++
      else toReminders = false
      continue
    }
    const kind = row.kind === 'saying' ? 'quote' : row.kind
    const said = row.kind === 'saying' ? saying(words) : { words }
    const id = await window.api.captures.create({ kind: kind as 'note', body: doc(said.words), origin: from, ...(said.by ? { attribution: said.by } : {}) })
    captures.push(id)
    if (row.kind === 'link') await readingQueue.add([id]).catch(() => void unqueued++)
  }
  chime('promote')
  how.made()
  const parts = counted(kept).filter(([kind]) => kind.id !== 'skip').map(([kind, n]) => many(n, kind.said))
  const missed = unqueued ? `. ${unqueued === 1 ? 'One link' : `${num(unqueued)} links`} could not join the Queue and ${unqueued === 1 ? 'waits' : 'wait'} in the Inbox` : ''
  toast(`${how.verb}: ${parts.join(', ')}${reminded ? `, ${num(reminded)} in Reminders` : ''}${missed}`, () => {
    chime('undo')
    void Promise.all([
      ...(reminded ? tasks.map((one) => window.api.haligtree('reminders:remove', one.id)) : []),
      ...tasks.map((one) => haligtree.unmakeTask(one.id, one.existed, [], [])),
      ...captures.map((id) => (origin || page ? haligtree.unmakeCapture(id, (origin ?? page)!) : window.api.captures.save(id, { status: 'discarded' }))),
      ...(page ? [window.api.captures.save(page, { status: 'discarded' })] : [])
    ])
  }, unqueued ? 'warning' : 'success')
}

/** How many of each kind, those there are none of left out. */
const counted = (rows: Sorted[]): (readonly [(typeof KINDS)[number], number])[] =>
  KINDS.map((kind) => [kind, rows.filter((row) => row.kind === kind.id).length] as const).filter(([, n]) => n)

/** The words of a line, typed over in place, however long: a task's lit as every task line lights them (task-input.tsx `LitWords`). */
function Words({ row, onChange, onStep, tidy }: { row: Sorted; onChange: (text: string) => void; /** ⌥↑ ⌥↓: the kind before or after. */ onStep?: (by: 1 | -1) => void; /** Till you are in it, the words alone, what is said beside it (its day) taken out. */ tidy?: string }): React.JSX.Element {
  const task = row.kind === 'task'
  const shape = 'whitespace-pre-wrap [overflow-wrap:anywhere]'
  return (
    <span className="group/field relative block">
      {task && <span aria-hidden data-mirror className={`pointer-events-none block ${shape} ${tidy ? 'invisible group-focus-within/field:visible' : ''}`}><LitWords value={row.text} plain={NONE_KEPT} />{'\u200b'}</span>}
      {task && tidy && <span aria-hidden className={`pointer-events-none absolute inset-0 ${shape} group-focus-within/field:invisible`}>{tidy}</span>}
      <textarea rows={1} value={row.text} aria-label="Its words" spellCheck={false}
        onKeyDown={(event) => {
          if (event.key === 'Enter') return void event.preventDefault()
          if (!onStep || !event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
          event.preventDefault()
          onStep(event.key === 'ArrowDown' ? 1 : -1)
        }}
        onChange={(event) => onChange(event.target.value.replace(/\n+/g, ' '))}
        className={`${task ? 'absolute inset-0 h-full text-transparent caret-foreground' : `field-sizing-content ${row.kind === 'skip' ? 'text-(--mf-muted-strong) line-through' : ''}`} block w-full resize-none overflow-hidden bg-transparent p-0 outline-none ${shape}`} />
    </span>
  )
}

/** Left out, or back in: one click, the line stays where it is. */
const LeaveOut = ({ id, out, onTurn }: { id: string; out: boolean; onTurn: () => void }): React.JSX.Element => (
  <Tip label={out ? 'Keep this line after all' : 'Leave this line out'}>
    <button type="button" data-leave={id} aria-label={out ? 'Keep this line after all' : 'Leave this line out'} onClick={() => (chime(out ? 'on' : 'off'), onTurn())} className="sht-icon">
      {out ? <Undo2 /> : <X />}
    </button>
  </Tip>
)

/** ⌘↵ and Esc, wherever the focus is, caught before the page sees them. An open kind menu takes its own Esc, and so does the talk key while it listens. */
function useSheetKeys(go: () => void, close: () => void, listening = false): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && (menuOpen() || listening)) return
      if (event.key === 'Escape') return void (event.preventDefault(), event.stopImmediatePropagation(), close())
      if (event.key === 'Enter' && event.metaKey) return void (event.preventDefault(), event.stopImmediatePropagation(), go())
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
}

/**
 * A brain dump: everything on your mind, said (the mic, or holding the talk key, as in any field), typed or pasted as it
 * comes, and under it the tasks it holds, each with the day it said. A task's words can be put right, or it left out; what
 * was changed on one stays while you go on writing above. Nothing is made before “Add to Tasks”.
 */
function Dump({ text: first, onClose }: { text: string; origin: string | null; onClose: () => void }): React.JSX.Element {
  // Opened by a key it is simply there, read once: a click inside never plays the entrance after.
  const keyed = useByKeys(true)
  const [text, setText] = useState(first)
  const [fixed, setFixed] = useState<Record<string, { text?: string; out?: boolean }>>({})
  // Made in your Mac's Reminders too: on when you already keep tasks there.
  const [reminders, setReminders] = useState(remindersInUse)
  const [busy, setBusy] = useState(0)
  const field = useRef<HTMLTextAreaElement>(null)
  const listening = useTalkingInto(field)
  useEffect(() => field.current?.focus(), [])
  // Known by its words, not its place: one written above another never takes the other's change.
  const read = useMemo(() => {
    const seen = new Map<string, number>()
    return dumpOut(text).map((row) => {
      const nth = (seen.get(row.text) ?? 0) + 1
      seen.set(row.text, nth)
      return { ...row, id: `${row.text}#${nth}` }
    })
  }, [text])
  const rows = read.map((row): Sorted => ({ ...row, text: fixed[row.id]?.text ?? row.text, kind: fixed[row.id]?.out ? 'skip' : 'task' }))
  const kept = rows.filter((row) => row.kind !== 'skip' && row.text.trim())
  const fix = (id: string, patch: { text?: string; out?: boolean }): void => setFixed((all) => ({ ...all, [id]: { ...all[id], ...patch } }))
  const close = (): void => (chime('fold'), onClose())
  const add = (): void => {
    if (busy || !kept.length) return chime('nope')
    void make(kept, (row) => row.text, { verb: 'Made', origin: null, reminders, step: setBusy, made: onClose }).finally(() => setBusy(0))
  }
  useSheetKeys(add, close, listening)
  return (
    <Sheet label="Brain dump" width={510} keyed={keyed} onClose={close} mark={{ 'data-brain-dump': '', 'data-sort-out': 'dump' }}>
      <h2 data-sort-counts>{kept.length ? many(kept.length, ['task', 'tasks']) : 'What is on your mind?'}</h2>
      <p data-sort-note className="sht-say">Each thing becomes a task on the day you say. With no day, it waits in Later.</p>
      <textarea ref={field} data-brain-dump-words value={text} aria-label="Everything on your mind" onChange={(event) => setText(event.target.value)}
        placeholder="Say or type it as it comes: call mum friday, pay rent by the 1st…" className="sht-field" />
      {rows.length > 0 && (
        <SheetRows items={rows} keyOf={(row) => row.id}>
          {(row) => {
            const when = whenSaid(row.text)
            return (
              <div data-sort-row={row.id} data-kind={row.kind} className="sht-row group/row">
                <Circle aria-hidden />
                <span className="sht-name"><Words row={row} tidy={when ? readTask(row.text).title : undefined} onChange={(words) => fix(row.id, { text: words })} /></span>
                {when && row.kind === 'task' && <span data-dump-when={when} className="sht-soft max-w-[45%] text-right">{when}</span>}
                <LeaveOut id={row.id} out={row.kind === 'skip'} onTurn={() => fix(row.id, { out: row.kind !== 'skip' })} />
              </div>
            )
          }}
        </SheetRows>
      )}
      <div className="sht-foot">
        <span className="sht-left flex flex-wrap items-center gap-x-3 gap-y-1">
          {busy ? <Orb label={`Adding ${num(busy)} of ${num(kept.length)}…`} /> : <>
            {/* While the box listens it says so here, lit, and pressed it stops, keeping the words (talk.tsx). */}
            <Tip label={listening ? 'Stop listening and keep the words  ↵' : 'Speak it: or hold the talk key in the box'}>
              <SheetKey bare data-brain-dump-speak="" data-talk-toggle="" data-listening={listening || undefined} aria-pressed={listening} onMouseDown={(event) => event.preventDefault()}
                onClick={() => speakOrStop(() => (field.current?.focus(), void talkInto('tap')))}>
                <Mic className={listening ? 'motion-safe:animate-pulse' : undefined} />{listening ? 'Listening…' : 'Speak'}
              </SheetKey>
            </Tip>
            <SheetCheck on={reminders} onChange={setReminders} data-dump-reminders="">In Reminders too</SheetCheck>
          </>}
        </span>
        <SheetKeys>
          <SheetCancel onClick={close} />
          <SheetKey main cap="⌘↵" capSaid="Command Return" disabled={!!busy || !kept.length} onClick={add}>Add to Tasks</SheetKey>
        </SheetKeys>
      </div>
    </Sheet>
  )
}

function Sorting({ text, origin, onClose }: { text: string; origin: string | null; onClose: () => void }): React.JSX.Element {
  const keyed = useByKeys(true)
  const first = useMemo(() => sortOut(text), [text])
  const [rows, setRows] = useState<Sorted[]>(first)
  // Tags offered from a leading "[word]": chosen only by you.
  const [tagged, setTagged] = useState<Record<string, boolean>>({})
  // From the box there is no page yet: kept as one note too unless you say not.
  const [keepPage, setKeepPage] = useState(!origin)
  const [busy, setBusy] = useState(0)
  // Only one kind shown: the lines that were of it when its count was pressed, so one changed since stays under your hand.
  const [only, setOnly] = useState<{ kind: Sort; ids: Set<string> } | null>(null)
  const set = (id: string, patch: Partial<Sorted>): void => setRows((all) => all.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  const kept = rows.filter((row) => row.kind !== 'skip')
  const close = (): void => (chime('fold'), onClose())
  /** The next or last kind, round the list, Leave included. */
  const cycle = (row: Sorted, by: 1 | -1): void => {
    const at = KINDS.findIndex((kind) => kind.id === row.kind)
    chime('tap')
    set(row.id, { kind: KINDS[(at + by + KINDS.length) % KINDS.length].id })
  }
  /** What a line was read as, for one put back in. */
  const guess = (id: string): Sort => {
    const was = first.find((one) => one.id === id)?.kind
    return !was || was === 'skip' ? 'note' : was
  }
  /** The words a line is kept with: a chosen tag moved from its "[word]" to the end as #tag. */
  const words = (row: Sorted): string => {
    const tag = row.suggest && tagged[row.id] ? row.suggest : null
    const body = tag ? row.text.replace(/^\s*\[[^\]]+\]\s*/, '') : row.text
    return [body, tag && `#${tag}`, row.tag && row.kind === 'note' && `#${row.tag}`].filter(Boolean).join(' ')
  }
  const sort = (): void => {
    if (busy || !kept.length) return chime('nope')
    void make(kept, words, { verb: 'Sorted', origin, page: keepPage && !origin ? text : undefined, step: setBusy, made: onClose }).finally(() => setBusy(0))
  }
  useSheetKeys(sort, close)

  // Each heading the lines sat under, as the page had them, over its lines.
  const shown = only ? rows.filter((row) => only.ids.has(row.id)) : rows
  const lines = shown.flatMap((row, at): (Sorted | { id: string; head: string })[] => [
    ...(row.under && row.under !== shown[at - 1]?.under ? [{ id: `head:${row.id}`, head: row.under }] : []), row
  ])
  const pressed = rows.length > MANY
  const sums = counted(rows)
  // Its last line changed and the count gone with it: every line again.
  useEffect(() => void (only && !sums.some(([kind]) => kind.id === only.kind) && setOnly(null)), [rows]) // eslint-disable-line react-hooks/exhaustive-deps
  const press = (kind: Sort): void => {
    chime('tap')
    setOnly(only?.kind === kind ? null : { kind, ids: new Set(rows.filter((row) => row.kind === kind).map((row) => row.id)) })
  }
  return (
    <Sheet label="Sort this out" width={540} keyed={keyed} onClose={close} mark={{ 'data-sort-out': '' }}>
      <h2>{many(rows.length, ['thing', 'things'])} on this page</h2>
      <p data-sort-note className="sht-say">{origin ? 'From your note.' : 'From the page you pasted.'} Each line becomes what it says beside it, and nothing moves until you press “Sort them”.</p>
      <p data-sort-counts className="sht-sums mt-2!">
        {sums.map(([kind, n]) => {
          const said = <><b>{num(n)}</b> {kind.said[n === 1 ? 0 : 1]}</>
          return pressed
            ? <button key={kind.id} type="button" data-sort-only={kind.id} aria-pressed={only?.kind === kind.id} title={only?.kind === kind.id ? 'Show every line' : 'Show only these'} onClick={() => press(kind.id)}>{said}</button>
            : <span key={kind.id}>{said}</span>
        })}
      </p>
      {/* A list of its own for each count pressed, so it starts at its top; every line has its place back after. */}
      <SheetRows key={only?.kind ?? 'all'} items={lines} keyOf={(row) => row.id}>
        {(row) => 'head' in row ? <p className="sht-soft px-2.5 pt-2.5 pb-0.5 font-semibold">{row.head}</p> : (() => {
          const kind = kindOf(row.kind)
          const notes = [
            row.kind === 'task' && row.done && 'Ticked on the page: kept as done',
            row.kind === 'task' && row.steps.length > 0 && `${many(row.steps.length, ['subtask', 'subtasks'])}: ${row.steps.map((one) => one.text).join(', ')}`,
            row.kind === 'note' && row.tag && `Tagged #${row.tag}, from its heading`
          ].filter(Boolean)
          return (
            <div data-sort-row={row.id} data-kind={row.kind} className="sht-row">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  {/* ↑ ↓ change it without opening the list. */}
                  <button type="button" aria-label={`Keep it as: ${kind.label}. Change`} title="Change what it is kept as: ↑ ↓" data-kind-chip className="sht-kind"
                    onKeyDown={(event) => {
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                      event.preventDefault()
                      event.stopPropagation()
                      cycle(row, event.key === 'ArrowDown' ? 1 : -1)
                    }}>
                    <kind.icon aria-hidden />{kind.label}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {KINDS.map(({ id, label, icon: Icon }) => (
                    <DropdownMenuItem key={id} onSelect={() => (chime('tap'), set(row.id, { kind: id }))}><Icon aria-hidden />{label}</DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <span className="sht-name">
                <Words row={row} onStep={(by) => cycle(row, by)} onChange={(typed) => set(row.id, { text: typed, suggest: suggestedTag(typed) })} />
                {notes.map((one) => <span key={String(one)} className="sht-soft block">{one}</span>)}
              </span>
              {row.suggest && row.kind !== 'skip' && (
                <span className="sht-seg"><button type="button" aria-pressed={!!tagged[row.id]} onClick={() => (chime(tagged[row.id] ? 'untag' : 'tag'), setTagged((all) => ({ ...all, [row.id]: !all[row.id] })))}>
                  {tagged[row.id] ? `#${row.suggest}` : `Tag #${row.suggest}?`}
                </button></span>
              )}
              <LeaveOut id={row.id} out={row.kind === 'skip'} onTurn={() => set(row.id, { kind: row.kind === 'skip' ? guess(row.id) : 'skip' })} />
            </div>
          )
        })()}
      </SheetRows>
      <div className="sht-foot">
        {busy ? <span className="sht-left"><Orb label={`Sorting ${num(busy)} of ${num(kept.length)}…`} /></span>
          : !origin && <SheetCheck on={keepPage} onChange={setKeepPage} className="sht-left" data-keep-page="">Keep the page as a note too</SheetCheck>}
        <SheetKeys>
          <SheetCancel onClick={close} />
          <SheetKey main cap="⌘↵" capSaid="Command Return" disabled={!!busy || !kept.length} onClick={sort}>Sort them</SheetKey>
        </SheetKeys>
      </div>
    </Sheet>
  )
}
