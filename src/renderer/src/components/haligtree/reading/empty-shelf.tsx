import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { addFromPicker } from '@/lib/media-files'
import { chime } from '@/lib/sound'
import { Empty } from '../ui'
import { clothOf, inked } from '../book-box'
import type { Hue } from '@/lib/books'

/** One standing book: its cloth, a foil band across the spine and a small label, drawn from the theme's own hues. */
const SPINES: { x: number; w: number; h: number; hue: Hue; lean?: number }[] = [
  { x: 14, w: 22, h: 78, hue: 'blue' },
  { x: 38, w: 17, h: 64, hue: 'red' },
  { x: 57, w: 26, h: 86, hue: 'green' },
  { x: 85, w: 19, h: 70, hue: 'purple' },
  { x: 112, w: 22, h: 80, hue: 'red', lean: 13 },
  { x: 150, w: 24, h: 74, hue: 'blue' }
]

/** A small drawn shelf: an empty library is a place, never a blank. One leans, as the book in hand does. */
export function ShelfDrawing(): React.JSX.Element {
  const floor = 104
  return (
    <svg aria-hidden viewBox="0 0 200 118" className="w-52 text-foreground">
      {SPINES.map((one) => (
        <g key={one.x} transform={one.lean ? `rotate(${one.lean} ${one.x + one.w} ${floor})` : undefined}>
          <rect x={one.x} y={floor - one.h} width={one.w} height={one.h} rx={1.2} style={{ fill: clothOf(one.hue) }} />
          <rect x={one.x} y={floor - one.h + 9} width={one.w} height={1.4} style={{ fill: inked(one.hue, 0.86, 0.06) }} />
          <rect x={one.x} y={floor - one.h + 13} width={one.w} height={1.4} style={{ fill: inked(one.hue, 0.86, 0.06) }} />
          <rect x={one.x + one.w * 0.25} y={floor - one.h * 0.45} width={one.w * 0.5} height={one.h * 0.2} rx={0.8} style={{ fill: inked(one.hue, 0.9, 0.04) }} />
        </g>
      ))}
      <rect x={4} y={floor} width={192} height={5} rx={1} fill="currentColor" opacity={0.28} />
      <rect x={4} y={floor + 5} width={192} height={2} rx={1} fill="currentColor" opacity={0.1} />
    </svg>
  )
}

/** The page with no books: the drawing, one plain line, and the one thing to do. */
export function EmptyLibrary(): React.JSX.Element {
  return (
    <Empty art={<ShelfDrawing />} title="Your shelf is empty"
      action={<Button size="sm" data-reading-add className="cursor-pointer" onClick={() => (chime('open'), void addFromPicker())}><Plus className="size-3.5" />Add a book</Button>}>
      Add a PDF or an EPUB and it stands here, with how far you are in it.
    </Empty>
  )
}
