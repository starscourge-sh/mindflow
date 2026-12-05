import { Button } from '@/components/ui/button'
import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'

import { haligtree } from '@/lib/haligtree'
import { host } from '@/lib/host'
import { chime } from '@/lib/sound'
import { Switch } from '@/components/ui/switch'
import { Tip, refuse, toast } from './ui'
import './week-atlas.css'

/**
 * A week given to one subject (item 253, the owner's queens week, 29 Nov): seven columns, a day each, headed by the
 * day's number and name in small print, then a portrait or picture, a name in capitals, and that day's lines on the
 * subject. A choice on a week's page, off until asked; “In black and white” turns every column's picture grey, so
 * pictures from many sources read as one set (as item 246 does for one picture). Kept in the week's own page (its
 * `atlas` field), so it stays with the week.
 */
type Day = { name?: string; picture?: string; words?: string }
type Atlas = { subject?: string; mono?: boolean; days: Day[] }
const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

const read = (raw: string | undefined): Atlas | null => {
  if (!raw) return null
  try {
    const kept = JSON.parse(raw) as Atlas
    return kept && Array.isArray(kept.days) ? kept : null
  } catch {
    return null
  }
}

export function WeekAtlas({ period, monday, raw, theme }: { period: string; monday: string; raw?: string; theme?: string }): React.JSX.Element {
  const [atlas, setAtlas] = useState<Atlas | null>(() => read(raw))
  const save = (next: Atlas | null): void => {
    setAtlas(next)
    void haligtree.savePeriod(period, { fields: { atlas: next ? JSON.stringify(next) : null } })
  }
  const day = (at: number, patch: Day): void => {
    if (!atlas) return
    const days = Array.from({ length: 7 }, (_, n) => atlas.days[n] ?? {})
    days[at] = { ...days[at], ...patch }
    save({ ...atlas, days })
  }

  if (!atlas)
    return (
      <div data-week-atlas-offer className="list-out mt-8">
        {/* An offer set as one: a quiet panel with its lead-in, what it makes, and its button, on the page's box edge. A
            lone grey line floated in a wide empty band and read as left over (3 Dec pass). */}
        <div className="flex w-full items-center gap-4 rounded-xl border border-foreground/[0.07] bg-[color-mix(in_oklab,var(--foreground)_3%,transparent)] px-4 py-3">
          <p className="min-w-0 flex-1 text-body text-(--mf-muted-strong) text-pretty">
            <span className="mr-2 font-semibold text-foreground">Give the week to one subject</span>A column a day, each with a picture and a name at its head.
          </p>
          <Button size="sm" variant="secondary" className="shrink-0" onClick={() => (chime('slide'), save({ subject: theme || undefined, days: [] }))}>Start</Button>
        </div>
      </div>
    )

  const first = new Date(`${monday}T12:00`)
  return (
    <section data-week-atlas data-mono={atlas.mono ? '' : undefined} aria-label="The week's subject" className="list-out mt-8">
      <div className="mb-3 flex items-center gap-3">
        <input data-atlas-subject aria-label="The week's subject" defaultValue={atlas.subject ?? ''} placeholder="The week's subject"
          onBlur={(event) => event.target.value.trim() !== (atlas.subject ?? '') && save({ ...atlas, subject: event.target.value.trim() || undefined })}
          className="min-w-0 flex-1 bg-transparent font-heading text-heading font-semibold text-foreground outline-none placeholder:text-muted-foreground" />
        <label className="flex shrink-0 cursor-pointer items-center gap-2 text-control text-muted-foreground">
          In black and white
          <Switch aria-label="In black and white" checked={!!atlas.mono} onCheckedChange={(mono) => (chime(mono ? 'on' : 'off'), save({ ...atlas, mono }))} />
        </label>
        <Tip label="Put the columns away; Undo brings them back">
          <button type="button" className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-control text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={() => { const was = atlas; chime('fold'); save(null); toast('The week’s subject is put away', () => save(was)) }}>Put away</button>
        </Tip>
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
  const file = useRef<HTMLInputElement>(null)
  const take = async (picked: File | null | undefined): Promise<void> => {
    if (!picked || !picked.type.startsWith('image/')) return
    const src = await host().saveImage?.(picked.type, new Uint8Array(await picked.arrayBuffer())).catch(() => null)
    if (!src) return refuse('The picture could not be kept')
    chime('noted')
    onChange({ picture: src })
  }
  return (
    <div data-atlas-day onDragOver={(event) => event.preventDefault()} onDrop={(event) => (event.preventDefault(), void take(event.dataTransfer.files[0]))}>
      <span data-atlas-date><b>{number}</b> {weekday}</span>
      {/* A picture can come off again, the way a card's does (context-field.tsx), with Undo (the owner, 5 Dec: "why cant i remove an image"). */}
      <span className="mf-over-host relative block">
        <button type="button" data-atlas-picture aria-label={day.picture ? 'Change the picture' : 'Add a picture'} onClick={() => file.current?.click()}>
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
            className="mf-over absolute -top-1.5 -right-1.5 flex size-5 cursor-pointer items-center justify-center rounded-full border bg-background text-muted-foreground hover:text-foreground">
            <X className="size-3" />
          </button>
        )}
      </span>
      <input ref={file} type="file" accept="image/*" hidden onChange={(event) => void take(event.target.files?.[0])} />
      <input data-atlas-name aria-label={`${weekday}'s name`} defaultValue={day.name ?? ''} placeholder="Name"
        onBlur={(event) => event.target.value.trim() !== (day.name ?? '') && onChange({ name: event.target.value.trim() || undefined })} />
      <textarea data-atlas-words aria-label={`${weekday}'s lines`} defaultValue={day.words ?? ''} placeholder="What the day found"
        onBlur={(event) => event.target.value !== (day.words ?? '') && onChange({ words: event.target.value || undefined })} />
    </div>
  )
}
