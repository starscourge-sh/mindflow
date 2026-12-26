import { useEffect, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { FileText, Flag, FolderInput, Zap, type LucideIcon } from 'lucide-react'
import { EASE } from '@/lib/motion'
import { haligtree, splitTags, useLive, type Settings } from '@/lib/haligtree'
import { useOnboarding } from '@/lib/onboarding'
import { SANDBOX } from '@/lib/sandbox'
import { keyFor, useKeyChanges } from '@/lib/keys'
import { Button } from '@/components/ui/button'
import { dayjs, plural } from '../../../../main/dates'
import { quoted } from '../../../../main/clip'
import { ReaderCard } from './reader-card'
import { Pressed } from './ui'
import type { PageProps, PageWords } from './welcome-page'
import type { Source } from './welcome-import'

/**
 * Page 8 of the welcome, the last: your book standing as you set it (its real name and cover, the reader card's own
 * book), and beside it what is waiting in it, each line only when it is true: the first note you wrote, the key that
 * catches a thought, the goal you named. The way on is the footer's “Open my book” (GO); the one other way is a look
 * round the sandbox first.
 */
export const WORDS: PageWords = { kicker: 'All set', title: 'Your commonplace book is ready.', line: '' }
/** The footer's main button on this page, in place of “Continue”. */
export const GO = 'Open my book'

export function ReadyPage({ still, onSandbox, bringing }: PageProps & {
  /** Into the sandbox, as the welcome's ending does it (welcome.tsx, leave('sandbox')). */
  onSandbox: () => void
  /** The app chosen on the page before to bring notes from: they come in as the book opens. */
  bringing: Source | null
}): React.JSX.Element {
  useKeyChanges()
  const settings = useLive(haligtree.settings, null as Settings | null)
  const setup = useOnboarding()?.setup
  const first = useFirstNote(setup?.made?.firstId ?? null)
  const key = keyFor('⌘.')
  // The goal as it was made from your answer, else as you gave it (made when the welcome ends); not one you took back.
  const goal = (setup?.undone ?? []).includes('goal') ? null : (setup?.made?.goalTitle ?? setup?.goal?.trim()) || null
  const by = setup?.made?.goalBy ?? setup?.goalBy ?? null
  const left = by ? dayjs(by).startOf('day').diff(dayjs().startOf('day'), 'day') : null
  // The same four lines every time, in the mock-up's order. What you set up says so in bold; what you left for later is
  // a quiet line saying where it waits, never a page left with one line on it (the owner, 26 Dec: "why so empty?").
  const keys = <span className="ml-1 inline-flex gap-1 align-middle"><Pressed keys="⌘N" each className="h-7 min-w-7 text-[0.875rem]" /></span>
  const rows: { id: string; icon: LucideIcon; said: ReactNode; later?: boolean }[] = [
    first
      ? { id: 'note', icon: FileText, said: <><b>Your first note is waiting:</b> {quoted(first.title, 80)}{first.tags.length ? `, tagged ${first.tags.map((tag) => `#${tag.replace(/^#/, '')}`).join(' ')}` : ''}.</> }
      : { id: 'note', icon: FileText, later: true, said: <>Start your first note in your book with {keys}</> },
    bringing
      ? { id: 'notes', icon: FolderInput, said: bringing === 'Other files' ? <><b>The files you choose come in</b> as your book opens.</> : <><b>Your {bringing} notes come in</b> as your book opens.</> }
      : { id: 'notes', icon: FolderInput, later: true, said: <>Bring notes in from Obsidian, Notion, Apple Notes or Anki any time, from “Settings”.</> },
    ...(key ? [{ id: 'catch', icon: Zap, said: <><b>Catch a thought from any app</b> with <span className="ml-1 inline-flex gap-1 align-middle"><Pressed keys="⌘." each className="h-7 min-w-7 text-[0.875rem]" /></span></> }] : []),
    goal
      ? { id: 'goal', icon: Flag, said: <><b>{goal}</b> counts down on your desktop{left !== null && left >= 0 ? `: ${plural(left, 'day')} left.` : '.'}</> }
      : { id: 'goal', icon: Flag, later: true, said: <>Name a goal any time on your Goals page, and it counts down on your desktop.</> }
  ]
  return (
    // The rows start just under the title, as the mock-up sets them; centred in the room left, they stood far below it.
    <div data-welcome-page="ready" className="grid w-full grid-cols-[minmax(0,35rem)_minmax(0,1fr)] items-start gap-12">
      <div className="flex flex-col">
        <div className="text-[0.90625rem] leading-[1.45] text-muted-foreground [&_b]:font-semibold [&_b]:text-foreground">
          {rows.map((row, i) => {
            const Icon = row.icon
            return (
              <motion.div key={row.id} data-ready={row.id} data-later={row.later || undefined} className="flex items-center gap-3.5 border-t border-foreground/15 py-3 last:border-b"
                initial={still ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE, delay: 0.15 + i * 0.08 }}>
                <span aria-hidden className={`flex size-[1.875rem] shrink-0 items-center justify-center rounded-[9px] ${row.later ? 'bg-foreground/[0.05] text-muted-foreground' : 'bg-accent text-primary'} shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--foreground)_8%,transparent)]`}><Icon className="size-4" strokeWidth={1.9} /></span>
                <p className={`min-w-0 ${row.later ? 'text-muted-foreground' : 'text-(--mf-muted-strong)'}`}>{row.said}</p>
              </motion.div>
            )
          })}
        </div>
        {/* Already in the sandbox, there is no one else's book to look round first. */}
        {!SANDBOX && (
          <motion.div className="mt-7 flex flex-col items-start gap-2.5"
            initial={still ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE, delay: 0.15 + rows.length * 0.08 }}>
            <Button variant="outline" data-ready-sandbox onClick={onSandbox} className="h-9 px-3.5 text-[0.875rem] font-semibold">Look round someone else’s book first</Button>
            <p className="text-[0.8125rem] leading-[1.45] text-muted-foreground">Someone else’s book is full of notes, cards and PDFs to try things on. Yours stays as it is.</p>
          </motion.div>
        )}
      </div>
      {/* Your book, as the reader card draws it everywhere: its name, cover and stamps, standing up as the page comes. */}
      {/* It stands beside the title (one title's height up, 6rem), as in the mock-up, not under it. */}
      <motion.div data-ready-book className="-mt-24 flex justify-center"
        initial={still ? false : { opacity: 0, y: 16, rotate: -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1], delay: 0.2 }}>
        {settings && <ReaderCard seed={settings.readerSeed} bare watching />}
      </motion.div>
    </div>
  )
}

/** The first note written in the welcome (“What's on your mind?”), its title and tags, if it is still in the book. */
function useFirstNote(id: string | null): { title: string; tags: string[] } | null {
  const [note, setNote] = useState<{ title: string; tags: string[] } | null>(null)
  useEffect(() => {
    if (!id) return void setNote(null)
    let live = true
    void window.api.captures.list().then((rows) => {
      const row = rows.find((one) => one.id === id)
      if (!live) return
      if (!row) return void setNote(null)
      const { text, tags } = splitTags(row.label.split('\n')[0].trim(), row.tagLine)
      setNote({ title: text, tags })
    })
    return () => void (live = false)
  }, [id])
  return note
}
