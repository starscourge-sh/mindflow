import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BellRing, CalendarDays, Camera, Check, Contact, FolderOpen, ListTodo, Mic, MonitorUp, Speech, type LucideIcon } from 'lucide-react'
import { EASE } from '@/lib/motion'
import { chime } from '@/lib/sound'
import { calendar } from '@/lib/mac-calendar'
import { haligtree, type Settings } from '@/lib/haligtree'
import { Button } from '@/components/ui/button'
import { Rolling, Tip } from './ui'
import { num } from '../../../../main/dates'

/**
 * Every macOS permission Haligtree uses, one row each: what it is, why in a line, and "Grant…" or "Granted". The same
 * rows in Settings › Help › Permissions and in the welcome's Permissions step. Read when shown and again each time the
 * window comes back to the front (main/permissions.ts sends 'permissions:recheck'), so coming back from System Settings
 * turns "Grant…" into "Granted" by itself. The calendar and alerts hang on a setting too, so they are read here.
 */

export type Id = 'mic' | 'speech' | 'screen' | 'contacts' | 'calendar' | 'reminders' | 'alerts' | 'camera' | 'documents'
/**
 * `away`: sent to System Settings, read again when the window comes back. `off`: not on this Mac (no row). `failed`:
 * macOS could not be asked at all; the row says why (main/mac-ask.ts) and "Try again", never "Grant…" as if refused.
 */
export type Stand = 'reading' | 'unasked' | 'asking' | 'away' | 'granted' | 'restart' | 'denied' | 'failed' | 'off'
/** Each failed row's reason, and whether a refusal may be an earlier build's switch (this copy signed ad hoc). */
type Why = { why: Partial<Record<Id, string>>; unsigned: boolean }
export type Row = { id: Id; icon: LucideIcon; name: string; line: string }

/** Writing first: what you keep, then who and when, then the rest. The welcome's Permissions page groups the same rows. */
export const ROWS: Row[] = [
  { id: 'mic', icon: Mic, name: 'Microphone', line: 'Talk a thought through before it slips, or record a lecture.' },
  { id: 'speech', icon: Speech, name: 'Speech Recognition', line: 'What you say in a voice note, written under it, on this Mac.' },
  { id: 'screen', icon: MonitorUp, name: 'Screen Recording', line: 'Put a picture of your screen in a note, or record a call.' },
  { id: 'contacts', icon: Contact, name: 'Contacts', line: 'The people in your notes get their photo and email from Contacts.' },
  { id: 'calendar', icon: CalendarDays, name: 'Calendars', line: 'Today’s events, beside your notes and your journal.' },
  { id: 'reminders', icon: ListTodo, name: 'Reminders', line: 'Tasks from your notes land on your iPhone. Tick them anywhere.' },
  { id: 'alerts', icon: BellRing, name: 'Notifications', line: 'Hear when it’s time to review, or when a task or event is due.' },
  { id: 'camera', icon: Camera, name: 'Camera', line: 'Snap a picture into the log of what you are working on.' },
  { id: 'documents', icon: FolderOpen, name: 'Documents folder', line: 'Lets “Book as a folder” keep your book as plain files in Documents.' }
]
const MAIN: Id[] = ['mic', 'speech', 'screen', 'contacts', 'reminders', 'camera', 'documents']
const SPAN = (): [string, string] => [new Date().toISOString(), new Date(Date.now() + 86400000).toISOString()]
const call = <T,>(channel: string, ...args: unknown[]): Promise<T> => window.api.haligtree<T>(channel, ...args)

/** Every row's state, read now and at each recheck; and "Grant…" for one. */
export function usePermissions(): { stands: Record<Id, Stand>; grant: (id: Id) => void; reopen: () => void; why: Why } {
  const [stands, setStands] = useState<Record<Id, Stand>>(() => Object.fromEntries(ROWS.map((row) => [row.id, 'reading'])) as Record<Id, Stand>)
  const [why, setWhy] = useState<Why>({ why: {}, unsigned: false })
  const set = (id: Id, to: Stand): void => setStands((now) => ({ ...now, [id]: to }))
  const read = useCallback((): Promise<void> =>
    Promise.all([
      haligtree.settings(),
      calendar.events(...SPAN()).catch(() => null),
      call<Record<string, Stand> & { why?: Partial<Record<Id, string>>; unsigned?: boolean }>('permissions:read').catch(() => null)
    ]).then(([settings, said, mac]) => {
      // The calendar counts as granted only when macOS allows it AND the setting that reads it is on.
      const cal: Stand = !said || said.status === 'none' ? 'off' : said.status === 'denied' || said.status === 'failed' ? said.status : said.status === 'on' && settings.macCalendar ? 'granted' : 'unasked'
      setWhy({ why: { ...mac?.why, ...(said?.status === 'failed' ? { calendar: said.why } : {}) }, unsigned: !!mac?.unsigned })
      setStands((now) => {
        const next = { ...now, calendar: cal, alerts: settings.notify === 'alerts' ? 'granted' : 'unasked' } as Record<Id, Stand>
        // Hidden only when macOS says this Mac has no such thing; a read that failed (the main process older than this
        // window, as in a dev app not yet restarted) still lists the row, to be granted, never drops it silently.
        for (const id of MAIN) next[id] = mac?.[id] ?? 'unasked'
        // One being asked keeps saying so until macOS answers.
        for (const id of Object.keys(now) as Id[]) if (now[id] === 'asking') next[id] = 'asking'
        return next
      })
    }), [])
  useEffect(() => {
    void read()
    const again = (): void => void read()
    window.addEventListener('haligtree:permissions-recheck', again)
    return () => window.removeEventListener('haligtree:permissions-recheck', again)
  }, [read])
  const answered = (id: Id, yes: boolean): void => (set(id, yes ? 'granted' : 'denied'), chime(yes ? 'on' : 'nope'))
  // A failed ask is read again, so its row says the reason rather than a refusal.
  const failed = (id: Id): void => (set(id, 'failed'), chime('nope'), void read())
  const grant = (id: Id): void => {
    const was = stands[id]
    chime('tap')
    if (id === 'calendar') {
      // Refused once: only System Settings can give it now.
      if (was === 'denied') return (set(id, 'away'), void call('calendar:privacy'))
      set(id, 'asking')
      // As Settings' own switch does: on, then macOS asks once.
      void haligtree.setSettings({ macCalendar: true }).then(() => calendar.ask(...SPAN())).then((said) => (said.status === 'failed' ? failed(id) : answered(id, said.status === 'on')), () => answered(id, false))
    } else if (id === 'alerts') {
      set(id, 'asking')
      // macOS asks with an app's first notification: one sample, sent now.
      void haligtree.setSettings({ notify: 'alerts' as Settings['notify'] }).then(() => call('notify:sample')).then(() => answered(id, true), () => answered(id, false))
    } else {
      set(id, id === 'screen' || was === 'denied' ? 'away' : 'asking')
      void call<Stand | 'settings'>('permissions:grant', id).then((said) => {
        if (said === 'settings') return set(id, 'away')
        if (said === 'failed') return failed(id)
        answered(id, said === 'granted')
      }, () => answered(id, false))
    }
  }
  return { stands, grant, reopen: () => void call('permissions:reopen'), why }
}

/** How many of the rows on this Mac are given (of `ids`, else all), or null while any is still being read. */
export function countOf(stands: Record<Id, Stand>, ids: Id[] = ROWS.map((row) => row.id)): { given: number; shown: number } | null {
  const shown = ids.filter((id) => stands[id] !== 'off')
  if (shown.some((id) => stands[id] === 'reading')) return null
  return { given: shown.filter((id) => stands[id] === 'granted' || stands[id] === 'restart').length, shown: shown.length }
}

/** "3 of 7 granted": the rows on this Mac, and how many are given. */
export function PermissionCount({ stands }: { stands: Record<Id, Stand> }): React.JSX.Element | null {
  const count = countOf(stands)
  if (!count) return null
  const { given, shown } = count
  return (
    <span data-permit-count={`${given}/${shown}`} className="inline-flex h-6 items-center gap-1 rounded-full border border-border bg-background/60 px-2.5 text-meta tabular-nums text-muted-foreground">
      {given === shown && <Check aria-hidden className="size-3.5" strokeWidth={2.4} style={{ color: 'var(--tt-color-text-green)' }} />}
      <Rolling text={`${num(given)} of ${num(shown)} granted`} />
    </span>
  )
}

/** A row's line as its state has it: the reason a failed ask gave, a restart to come, or what it is for. */
export function lineOf(row: Row, stand: Stand, why?: Why): string {
  return stand === 'restart' ? 'Granted. macOS lets Haligtree use it once Haligtree opens again.'
    : stand === 'failed' ? `Haligtree could not ask macOS${why?.why[row.id] ? `: ${why.why[row.id]}` : ''}. Try once more.`
    : stand === 'denied' && why?.unsigned && (row.id === 'contacts' || row.id === 'reminders' || row.id === 'calendar') ? `${row.line} Turned on but still refused? This build is not signed by a developer yet, so the switch may be an earlier build’s: remove Haligtree there with “−” and grant it again.`
    : row.line
}

/** A row's one control: "Grant…", "Granted", "Try again" or "Reopen Haligtree", each fading into the next in one place. */
export function GrantControl({ row, stand, grant, reopen }: { row: Row; stand: Stand; grant: (id: Id) => void; reopen: () => void }): React.JSX.Element {
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span key={stand === 'away' || stand === 'denied' ? 'unasked' : stand} className="[grid-area:1/1]"
        initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.18, ease: EASE }}>
        {stand === 'granted' ? (
          <span data-granted className="flex h-8 items-center gap-1.5 text-control font-medium" style={{ color: 'var(--tt-color-text-green)' }}>
            <Check className="size-4" strokeWidth={2.6} />Granted
          </span>
        ) : stand === 'restart' ? (
          <Button size="sm" variant="outline" data-grant-reopen onClick={reopen}>Reopen Haligtree</Button>
        ) : stand === 'failed' ? (
          <Button size="sm" variant="outline" data-grant-again onClick={() => grant(row.id)}>Try again</Button>
        ) : stand === 'unasked' || stand === 'denied' || stand === 'away' ? (
          <Tip label={stand === 'unasked' && row.id !== 'screen' ? 'macOS asks, in its own words' : 'Opens System Settings at its page'}>
            <Button size="sm" variant="outline" data-grant-ask onClick={() => grant(row.id)}>Grant…</Button>
          </Tip>
        ) : (
          <span className="flex h-8 items-center text-control text-muted-foreground">{stand === 'asking' ? 'Waiting for macOS…' : ''}</span>
        )}
      </motion.span>
    </AnimatePresence>
  )
}

/** The rows: icon, name, why, and its one control, the same width whatever it says so nothing shifts as it changes. */
export function PermissionRows({ stands, grant, reopen, why, shows = () => true, setting = false }: {
  stands: Record<Id, Stand>
  grant: (id: Id) => void
  reopen: () => void
  /** The checked reasons (usePermissions): a failed row says its own, a refused one whether a build's switch may be stale. */
  why?: Why
  /** Settings' search: whether a row's words are looked for. */
  shows?: (name: string, line: string) => boolean
  /** In Settings, each row counts as one of its settings (data-setting). */
  setting?: boolean
}): React.JSX.Element {
  return (
    <>
      {ROWS.filter((row) => stands[row.id] !== 'off' && shows(row.name, row.line)).map((row) => {
        const Icon = row.icon
        const stand = stands[row.id]
        return (
          <div key={row.id} data-grant={row.id} data-state={stand} data-setting={setting ? '' : undefined} className="flex items-start gap-3 py-3 pr-4 pl-4">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background/70 text-foreground/75"><Icon className="size-4" strokeWidth={1.8} /></span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body leading-snug font-medium text-foreground">{row.name}</span>
              <span className={`${setting ? 'mf-prose ' : ''}text-meta leading-snug text-muted-foreground`}>{lineOf(row, stand, why)}</span>
            </span>
            <span className="grid min-w-[8.5rem] shrink-0 self-center justify-items-end">
              <GrantControl row={row} stand={stand} grant={grant} reopen={reopen} />
            </span>
          </div>
        )
      })}
    </>
  )
}
