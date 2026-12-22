
import { useRef, useState } from 'react'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { TIME_GRID, clock } from '@/lib/clock'
import { haligtree, type DaySession, type LogEntry } from '@/lib/haligtree'
import { keep } from './keep-as'
import { Island, Rolling, Tags, Tip } from './ui'
import { RowMenu, type RowItem } from './row-menu'
import { SessionBlocked } from './site-block-field'
import { taskName } from '@/lib/tasks'
import { Gem, Inbox, Timer } from '@/components/ui/icons'
import { ShowMore, useShowMore } from './show-more'
import { PICTURE_END } from '../../../../main/media-words'
import { LOOKABLE, lookAtPicture } from '@/components/image/image-look'
import { sessionMs, sessionTo, spanWords, spentWords } from '@/lib/session-words'
import { whenTaken } from '@/lib/field-left'

/**
 * A session's log as a timeline: what you noted, the context you gave it and
 * the pictures you added while it ran, each by the moment it was added.
 * Shown once the session is over, under it in the task's log and on the
 * day's page. One click on an entry keeps its words as a capture or a gem.
 */

/** What an entry carries besides its words: a picture to look at, or a file to open. */
function Attached({ entry, className }: { entry: LogEntry; className?: string }): React.JSX.Element | null {
  if (!entry.asset) return null
  if (PICTURE_END.test(entry.asset))
    return (
      // Opened in the viewer as a picture in a note is, rather than out in another app.
      <button type="button" onClick={(event) => lookAtPicture(event.currentTarget.querySelector('img'))} aria-label="Look at the picture" className={cn('block overflow-hidden rounded-md border bg-accent/40', LOOKABLE, className)}>
        <img data-look src={entry.asset} alt={entry.assetName ?? ''} draggable={false} className="block max-h-40 w-auto max-w-full object-contain" />
      </button>
    )
  return (
    <button type="button" onClick={() => void window.api.openFile(entry.asset!)} className={cn('inline-flex max-w-full items-center rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground hover:text-foreground', className)}>
      <span className="truncate">{entry.assetName || 'File'}</span>
    </button>
  )
}

/** How many of a session's thoughts show before "Show more". */
const TIMELINE_FEW = 12

/** The timeline itself: a time on the left of each moment, a thread down through them. */
export function SessionTimeline({ entries: every, className }: { entries: LogEntry[]; className?: string }): React.JSX.Element | null {
  // A session of a hundred thoughts shows its first few; the rest a press away.
  const few = useShowMore(every, TIMELINE_FEW)
  const entries = few.shown
  if (!entries.length) return null
  return (
    <>
    <ol data-session-log className={cn('relative ml-0.5 mt-1.5', className)}>
      {entries.map((entry, index) => (
        <li key={entry.id} data-log-entry className={`group/entry relative grid ${TIME_GRID} items-start gap-x-2 py-0.5`}>
          <time dateTime={entry.at} className="pt-px text-right text-xs text-muted-foreground tabular-nums">{clock(entry.at)}</time>
          <span aria-hidden className="relative flex h-full w-2 justify-center">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/70" />
            {index < entries.length - 1 && <span className="absolute top-3.5 -bottom-1.5 w-px bg-border" />}
          </span>
          <div className="min-w-0">
            <div className="flex items-start gap-1">
              {entry.text && <p className="private-text min-w-0 flex-1 text-control whitespace-pre-line text-foreground wrap-break-word">{entry.text}</p>}
              {entry.text && (
                <span className="flex shrink-0 opacity-0 transition-opacity duration-150 group-hover/entry:opacity-100 focus-within:opacity-100">
                  <Tip label="To the Inbox, to sort later">
                    <button type="button" aria-label="To the Inbox" onClick={(event) => void keep('capture', entry.text, { said: 'In your Inbox' }, event.currentTarget)}
                      className="relative after:absolute after:-inset-1 after:rounded-full shrink-0 flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-3.5"><Inbox /></button>
                  </Tip>
                  <Tip label="Keep as a note in Passages, marked to remember">
                    <button type="button" aria-label="Keep to remember" onClick={(event) => void keep('note', entry.text, {}, event.currentTarget, null, true)}
                      className="relative after:absolute after:-inset-1 after:rounded-full shrink-0 flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground [&_svg]:size-3.5"><Gem /></button>
                  </Tip>
                </span>
              )}
            </div>
            <Attached entry={entry} className={entry.text ? 'mt-1' : ''} />
          </div>
        </li>
      ))}
    </ol>
    <ShowMore total={every.length} shown={entries.length} few={TIMELINE_FEW} onMore={few.onMore} onFewer={few.onFewer} className="-mt-0.5 mb-1" />
    </>
  )
}

/** A bare session's name, typed in its line: Enter keeps it, Escape leaves it as it was. */
function BareName({ session, onDone }: { session: DaySession; onDone: () => void }): React.JSX.Element {
  const [name, setName] = useState(session.title === 'Focus' ? '' : session.title)
  // Answered by a key (↵, Esc): the field going then is not a second answer.
  const gone = useRef(false)
  const keep = (): void => {
    if (gone.current) return
    gone.current = true
    onDone()
    if (name.trim() === (session.title === 'Focus' ? '' : session.title)) return
    void haligtree.nameSession(session.id, name).then((ok) => chime(ok ? 'noted' : 'nope'))
  }
  return (
    <input autoFocus data-day-session-name aria-label="Name this session" placeholder="Name this session" value={name} onChange={(event) => setName(event.target.value)} onBlur={keep} ref={whenTaken(keep)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) (event.preventDefault(), keep())
        if (event.key === 'Escape') (event.preventDefault(), event.stopPropagation(), (gone.current = true), chime('fold'), onDone())
      }}
      className="h-7 w-full rounded-md border bg-background px-2 text-sm font-medium text-foreground outline-none focus:border-foreground/25" />
  )
}

/**
 * The day's page: each focus session that ended that day, from when to when,
 * with its timeline. Nothing worked on, nothing shown. One abandoned is
 * there too, faint and marked abandoned, and left out of the count.
 */
export function DaySessions({ sessions, onOpen, menuFor }: { /** The day's sessions, as the day's page reads them (day-view.tsx). */ sessions: DaySession[]; onOpen?: (type: string, id: string) => void; /** Its task's menu, as every other row on the page has. */ menuFor?: (taskId: string) => RowItem[] }): React.JSX.Element | null {
  const [naming, setNaming] = useState<string | null>(null)
  if (!sessions.length) return null
  // An abandoned one is shown, faint and said so, but not counted.
  const kept = sessions.filter((one) => !one.abandonedAt).length
  return (
    // Out to the page's box edge as the Weather box and "On this day" are, and its own gap kept even as the record's first
    // child (Island's first:mt-0 had it pressed under the Weather box, its box an edge further in: the owner, 13 Dec).
    <Island className="list-out mt-6 first:mt-6" title={
      <span className="flex items-center gap-2">
        <Timer className="size-4 text-muted-foreground" /> Sessions <span className="font-normal text-muted-foreground tabular-nums"><Rolling text={kept} /></span>
      </span>
    }>
      {sessions.map((one) => (
        <RowMenu key={one.id} items={one.bare ? [{ label: 'Name this session', run: () => setNaming(one.id) }] : menuFor?.(one.taskId) ?? []}>
        <div data-day-session={one.id} data-bare={one.bare ? '' : undefined} data-abandoned={one.abandonedAt ? '' : undefined} data-set-aside={one.abandonedAt ? '' : undefined} className="px-4 py-2">
          {/* A session with no task: its line is where it is named, a click away. */}
          {one.bare && naming === one.id ? (
            <BareName session={one} onDone={() => setNaming(null)} />
          ) : (
          <button type="button" onClick={() => (one.bare ? (chime('tap'), setNaming(one.id)) : (chime('tap'), onOpen?.('task', one.taskId)))} className="flex w-full items-baseline gap-2 text-left text-sm hover:underline decoration-foreground/30 underline-offset-2">
            {/* The task as every list shows it: its words, then its tags small and coloured. */}
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span dir="auto" className="private-text truncate font-medium">{taskName(one.title || 'Focus').text}</span>
              <Tags tags={taskName(one.title || '').tags} />
            </span>
            {one.bare && one.title === 'Focus' && <span className="shrink-0 text-xs font-medium text-muted-foreground">Name it</span>}
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{spanWords(clock(one.startedAt), clock(sessionTo(one)), one.abandonedAt ? 'abandoned' : spentWords(sessionMs(one)))}</span>
          </button>
          )}
          {one.recap?.trim() && <p className="private-text mt-0.5 text-control text-muted-foreground">{one.recap}</p>}
          <SessionBlocked sessionId={one.id} />
          <SessionTimeline entries={one.entries} />
        </div>
        </RowMenu>
      ))}
    </Island>
  )
}
