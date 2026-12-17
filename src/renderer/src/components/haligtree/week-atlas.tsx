import { useEffect, useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'

import { haligtree } from '@/lib/haligtree'
import { host } from '@/lib/host'
import { pickFiles } from '@/lib/pick-files'
import { chime } from '@/lib/sound'
import { refuse, toast } from './ui'
import './week-atlas.css'

/**
 * A week given to one subject (item 253, the owner's queens week, 29 Nov): seven columns, a day each, headed by the
 * day's number and name in small print, then a portrait or picture, a name in capitals, and that day's lines on the
 * subject. Off until asked for in the Week page's ⋯; “In black and white” turns every column's picture grey, so
 * pictures from many sources read as one set (as item 246 does for one picture). Kept in the week's own page (its
 * `atlas` field), so it stays with the week.
 */
type Day = { name?: string; picture?: string; words?: string }
export type Atlas = { subject?: string; mono?: boolean; days: Day[] }
const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

/**
 * Keeps a field's words when it is taken away with the caret still in it (Back with ⌘[, a key that changes the page): it
 * gets no blur then, so its words are read off the element itself as it goes, as PlainField keeps its own (presets.tsx).
 */
function useKeptOnRemoval<T extends HTMLInputElement | HTMLTextAreaElement>(keep: (text: string) => void): React.RefObject<T | null> {
  const field = useRef<T | null>(null)
  const kept = useRef(keep)
  kept.current = keep
  useEffect(() => {
    const element = field.current
    return () => void (element && kept.current(element.value))
  }, [])
  return field
}

/** The week's board as its page keeps it (the `atlas` field), or null when it was never started. */
export const readAtlas = (raw: string | undefined): Atlas | null => {
  if (!raw) return null
  try {
    const kept = JSON.parse(raw) as Atlas
    return kept && Array.isArray(kept.days) ? kept : null
  } catch {
    return null
  }
}

/** Keeps the week's board in its page. */
export const saveAtlas = (period: string, next: Atlas | null): void => void haligtree.savePeriod(period, { fields: { atlas: next ? JSON.stringify(next) : null } })

/**
 * Shown only while “The week's subject” is on in the Week page's ⋯ (the owner, 6 Dec: "i dont want to keep the eye sore
 * for people who did not want it at all"); “In black and white” is in that menu too. Its state is the page's, so the
 * menu and the board read the same one. Turned on, every week shows its board at once, empty until filled: the switch
 * was the ask, so no second “Start” stands in the way.
 */
export function WeekAtlas({ monday, atlas, save }: { monday: string; atlas: Atlas; save: (next: Atlas) => void }): React.JSX.Element {
  const day = (at: number, patch: Day): void => {
    const days = Array.from({ length: 7 }, (_, n) => atlas.days[n] ?? {})
    days[at] = { ...days[at], ...patch }
    save({ ...atlas, days })
  }

  const keepSubject = (text: string): void => void (text.trim() !== (atlas.subject ?? '') && save({ ...atlas, subject: text.trim() || undefined }))
  const subject = useKeptOnRemoval<HTMLInputElement>(keepSubject)
  const first = new Date(`${monday}T12:00`)
  return (
    <section data-week-atlas data-mono={atlas.mono ? '' : undefined} aria-label="The week's subject" className="list-out mt-8">
      <div className="mb-3 flex items-center gap-3">
        <input ref={subject} key={monday} data-atlas-subject aria-label="The week's subject" defaultValue={atlas.subject ?? ''} placeholder="The week's subject"
          onBlur={(event) => keepSubject(event.target.value)}
          className="min-w-0 flex-1 bg-transparent font-heading text-heading font-semibold text-foreground outline-none placeholder:text-muted-foreground" />
      </div>
      <div data-atlas-columns>
        {WEEKDAYS.map((weekday, at) => {
          const date = new Date(first)
          date.setDate(first.getDate() + at)
          return <AtlasDay key={weekday} number={date.getDate()} weekday={weekday} day={atlas.days[at] ?? {}} onChange={(patch) => day(at, patch)} />
        })}
      </div>
    </section>
  )
}

function AtlasDay({ number, weekday, day, onChange }: { number: number; weekday: string; day: Day; onChange: (patch: Day) => void }): React.JSX.Element {
  const take = async (picked: File | null | undefined): Promise<void> => {
    if (!picked || !picked.type.startsWith('image/')) return
    const src = await host().saveImage?.(picked.type, new Uint8Array(await picked.arrayBuffer())).catch(() => null)
    if (!src) return refuse('The picture could not be kept')
    chime('noted')
    onChange({ picture: src })
  }
  const keepName = (text: string): void => void (text.trim() !== (day.name ?? '') && onChange({ name: text.trim() || undefined }))
  const keepWords = (text: string): void => void (text !== (day.words ?? '') && onChange({ words: text || undefined }))
  const name = useKeptOnRemoval<HTMLInputElement>(keepName)
  const words = useKeptOnRemoval<HTMLTextAreaElement>(keepWords)
  return (
    <div data-atlas-day onDragOver={(event) => event.preventDefault()} onDrop={(event) => (event.preventDefault(), void take(event.dataTransfer.files[0]))}>
      <span data-atlas-date><b>{number}</b> {weekday}</span>
      {/* A picture can come off again, the way a card's does (context-field.tsx), with Undo (the owner, 5 Dec: "why cant i remove an image"). */}
      <span className="mf-over-host relative block">
        <button type="button" data-atlas-picture aria-label={day.picture ? 'Change the picture' : 'Add a picture'} onClick={() => void pickFiles({ title: `Choose a picture for ${weekday}`, accept: 'image/*' }).then(([one]) => take(one))}>
          {day.picture ? <img src={day.picture} alt="" draggable={false} /> : <ImagePlus className="size-4" />}
        </button>
        {day.picture && (
          <button type="button" aria-label="Take the picture off" data-atlas-picture-off
            onClick={() => {
              const before = day.picture
              onChange({ picture: undefined })
              chime('away')
              toast('Picture taken off', () => onChange({ picture: before }))
            }}
            className="mf-over absolute -top-1.5 -right-1.5 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-background text-muted-foreground hover:text-foreground">
            <X className="size-3" />
          </button>
        )}
      </span>
      <input ref={name} data-atlas-name aria-label={`${weekday}'s name`} defaultValue={day.name ?? ''} placeholder="Name"
        onBlur={(event) => keepName(event.target.value)} />
      <textarea ref={words} data-atlas-words aria-label={`${weekday}'s lines`} defaultValue={day.words ?? ''} placeholder="What the day found"
        onBlur={(event) => keepWords(event.target.value)} />
    </div>
  )
}
