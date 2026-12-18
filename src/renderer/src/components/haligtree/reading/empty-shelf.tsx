import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { addFromPicker } from '@/lib/media-files'
import { chime } from '@/lib/sound'
import { Empty } from '../ui'

/** The page with no books, as every empty page: the painting, one plain line, and the one thing to do. A shelf drawn
 * in code stood here, a look of its own beside every other page's painting (the owner, 18 Dec: "where is the consistency?"). */
export function EmptyLibrary(): React.JSX.Element {
  // Books' column sets its covers on the words' edge, 20px in; the painting, a box, stands on the page's box edge as on
  // every other page (DESIGN-LANGUAGE.md, Left edge). Its button is the quiet one every empty page has, never a filled one.
  return (
    <div className="-mx-5">
    <Empty title="Your shelf is empty"
      action={<Button variant="secondary" size="sm" data-reading-add className="cursor-pointer" onClick={() => (chime('open'), void addFromPicker())}><Plus className="size-3.5" />Add a book</Button>}>
      Add a PDF or an EPUB, or drop one on this page, and it stands here.
    </Empty>
    </div>
  )
}
