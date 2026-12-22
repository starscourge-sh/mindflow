import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { Search } from "@/components/search"
import { HOLDERS, noteTitle, putInNote } from "@/lib/media-files"
import { quoted } from "../../../../main/clip"
import type { Book } from "./book-head"
import { PUT_BOOK } from "./book-menu"

/**
 * The picker "Put in a note…" opens for a book away from the Books page (which has its own, in its panel): the same
 * search box over the page, the book put at the end of the note picked, with Undo (media-files.tsx `putInNote`).
 */
export function PutBookPicker(): React.JSX.Element | null {
  const [asked, setAsked] = useState<{ one: Book; title: string } | null>(null)
  useEffect(() => {
    const on = (event: Event): void => setAsked((event as CustomEvent<{ one: Book; title: string }>).detail)
    window.addEventListener(PUT_BOOK, on)
    return () => window.removeEventListener(PUT_BOOK, on)
  }, [])
  if (!asked) return null
  const { one, title } = asked
  return createPortal(
    <Search menus={false} takes={HOLDERS} placeholder={`Put ${quoted(title, 80)} in which note?`}
      onClose={() => setAsked(null)}
      onOpen={(type, id) => {
        setAsked(null)
        void noteTitle(type, id).then((name) => putInNote([{ src: one.src, kind: "pdf", name: one.name, size: one.bytes ?? 0 }], type, id, name))
      }} />,
    document.body
  )
}
