import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import type { FieldShape, View, WeekField } from '@/lib/week-field'
import './week-chart.css'

/**
 * Where a field of columns stands (lib/week-field.ts): the week's hours (week-chart.tsx) and the year of study
 * (year-field.tsx). The painter is loaded as it is first shown and let go with it; the card of the column chosen comes up
 * beside its top and glides from one to the next.
 */
export type Columns = ReturnType<typeof useColumns>

/** The column under the pointer or the keys, or held close (`at`, -1 for none); `last` the one the card still says as it goes; `n` counts its openings. */
type Pick = { at: number; held: boolean; last: number; n: number }

export function useColumns(shape: FieldShape & { dayName: (day: number) => string; hourName: (hour: number, small: boolean) => string }) {
  // How it is laid is asked once, as it is made: a year of another day is another field (its `key`).
  const laid = useRef(shape)
  const [pick, setPick] = useState<Pick>({ at: -1, held: false, last: 0, n: 0 })
  const [view, setView] = useState({ moved: false, small: false, close: false })
  const [field, setField] = useState<WeekField | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const seen = useRef<View | null>(null)
  const picked = useRef(-1)

  // The card stands beside its column's top, wherever that will be at rest; it comes up in its place and glides from column to column.
  const place = useRef(() => {
    const [box, view] = [card.current, seen.current]
    if (!box) return
    if (picked.current < 0) return void box.removeAttribute('data-on')
    if (!view?.top || view.at !== picked.current) return
    const shut = !box.hasAttribute('data-on')
    const fresh = shut && Number(getComputedStyle(box).opacity) < 0.05
    if (fresh) box.style.transition = 'none'
    if (view.W < 480) box.style.translate = '6px 6px'
    else {
      const [w, h] = [box.offsetWidth, box.offsetHeight]
      const right = view.top[0] + 22 + w < view.W - 6
      // Under “Reset view” where that stands in the stage's own corner.
      const top = view.moved && right && stage.current?.querySelector('[data-field-back]') ? 48 : 6
      box.style.translate = `${Math.round(Math.max(6, Math.min(view.W - w - 6, right ? view.top[0] + 22 : view.top[0] - w - 22)))}px ${Math.round(Math.max(top, Math.min(view.H - h - 6, view.top[1] - h * 0.35)))}px`
    }
    if (fresh) {
      void box.offsetWidth
      box.style.transition = ''
    }
    if (shut) box.setAttribute('data-on', '')
  })
  useLayoutEffect(() => {
    picked.current = pick.at
    place.current()
  }, [pick])

  useEffect(() => {
    let gone = false
    let made: WeekField | null = null
    void import('@/lib/week-field').then(({ weekField }) => {
      if (gone || !stage.current || !canvas.current) return
      made = weekField(stage.current, canvas.current, {
        ...laid.current,
        onPick: (at, held) => setPick((was) => ({ at, held, last: at < 0 ? was.last : at, n: was.at < 0 && at >= 0 ? was.n + 1 : was.n })),
        onView: (now) => {
          seen.current = now
          const [moved, small, close] = [now.moved, now.W < 480, now.close]
          setView((was) => (was.moved === moved && was.small === small && was.close === close ? was : { moved, small, close }))
          place.current()
        }
      })
      setField(made)
    })
    return () => {
      gone = true
      made?.stop()
    }
  }, [])
  return { field, pick, ...view, stage, canvas, card }
}

/** `data` names its marks: `data-week-stage`, `data-week-card`. The card's words are its children, made ready unseen each time it opens. */
export function ColumnsStage({ of: { pick, stage, canvas, card }, data, label, above, className, corner, children }: {
  of: Columns; data: string; label: string; above: boolean; className?: string
  /** What stands in the stage's own corner (“Reset view”). */
  corner?: React.ReactNode
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div ref={stage} {...{ [`data-${data}-stage`]: '' }} tabIndex={0} role="group" aria-roledescription="chart" aria-label={label} className={cn('mf-week-stage', className)}>
      <canvas ref={canvas} aria-hidden className={above ? 'cursor-default' : 'cursor-grab'} />
      {corner}
      <div ref={card} {...{ [`data-${data}-card`]: '' }} aria-live="polite" aria-hidden={pick.at < 0} className="mf-week-card">
        {/* Shut, it is made ready unseen; open, only its words change, and they fade. */}
        <div key={pick.n}>{children}</div>
      </div>
    </div>
  )
}

export function ResetView({ of: { field, moved }, data, className }: { of: Columns; data: string; className?: string }): React.JSX.Element {
  return (
    <Button variant="secondary" size="sm" data-field-back {...{ [`data-${data}-back`]: '' }} inert={!moved} onClick={() => field?.home()} className={cn('transition-opacity duration-200 ease-(--mf-ease)', !moved && 'opacity-0', className)}>
      <RotateCcw className="size-3.5" /> Reset view
    </Button>
  )
}
