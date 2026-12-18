import { BookOpen, Flag } from 'lucide-react'
import { signOf } from '../capture-kinds/capture-kind-picker'
import { FileText, Gem, Orbit } from '@/components/ui/icons'
import { usePdfCover } from '@/components/pdf/pdf-cover'

export type Opened = { id: string; type: string; title: string; kind: string | null; private: number; /** When it was last opened (the history panel). */ at?: string }
const TIER = { nugget: Gem, question: Orbit, goal: Flag } as const
/** A recently opened note's drawing: a capture's kind, a page's page sign (`signOf`), or its tier's. */
export const openedIcon = (one: Opened): React.ComponentType<{ className?: string; style?: React.CSSProperties }> =>
  TIER[one.type as keyof typeof TIER] ?? signOf(one.type, one.kind, one.id)

/** A PDF's own cover, small, in place of an icon: the drawing until the cover is ready. */
function PdfCoverIcon({ one, className }: { one: Opened; className?: string }): React.JSX.Element {
  const at = one.id.indexOf('|')
  const cover = usePdfCover(at < 0 ? one.id : one.id.slice(0, at), at < 0 ? '' : one.id.slice(at + 1))
  if (!cover) return <FileText className={className} />
  // A page stands upright: three wide to four tall, in the icon's square.
  return (
    <span className={`${className ?? ''} flex items-center justify-center`}>
      {/* On the pages' own paper, as every cover is (pdf.css). */}
      <span className="pdf-face-cover h-full w-3/4 overflow-hidden rounded-[2px] shadow-[0_0_0_1px_var(--tt-border-color)]">
        <img src={cover.image} alt="" draggable={false} className="block size-full object-cover object-top" />
      </span>
    </span>
  )
}

const covers = new Map<string, React.ComponentType<{ className?: string }>>()
/** A PDF's cover as a plain icon (a split's pane on a PDF), one per book, so it is never drawn anew. */
export const pdfDrawing = (id: string): React.ComponentType<{ className?: string }> => {
  const made = covers.get(id)
  if (made) return made
  const one: Opened = { id, type: 'pdf', title: '', kind: null, private: 0 }
  const Cover = ({ className }: { className?: string }): React.JSX.Element => <PdfCoverIcon one={one} className={className} />
  covers.set(id, Cover)
  return Cover
}

/** What a recently opened row shows before its name: a PDF's cover, else its kind's drawing. */
export function OpenedIcon({ one, className }: { one: Opened; className?: string }): React.JSX.Element {
  if (one.type === 'pdf') return <PdfCoverIcon one={one} className={className} />
  if (one.type === 'web') return <BookOpen className={className} />
  const Icon = openedIcon(one)
  return <Icon className={className} />
}
