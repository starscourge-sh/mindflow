import { useEffect, useState } from 'react'
import { chime } from '@/lib/sound'
import { haligtree, splitTags } from '@/lib/haligtree'
import { notes, smallPicture } from '@/lib/notes'
import { dayjs } from '../../../../main/dates'

// WebGL and its library, fetched only when a strip of pictures is first shown.
import { PictureRow } from './picture-row'

/**
 * The pictures of a span of time, for the month told back (reflect-view.tsx): which there are, and a strip of them.
 * (The year's recap that lived here is now Wrapped's pages, wrap-story.tsx.)
 */

type Picture = { src: string; title: string; type: string; id: string; stored?: string; /** When its note was kept. */ at?: string; /** The capture's kind: a link's picture is its website's preview. */ kind?: string }

/** Fewer than this, and a strip of them would only look empty. */
export const FEW_PICTURES = 5
/** More than this are thinned out evenly: each one is a picture held in memory. */
const MOST_PICTURES = 36

/**
 * The pictures in the captures and notes made between two times, oldest
 * first, each with its note's name. Private notes are left out, as the recap
 * never names them, and so is everything when list pictures are turned off.
 */
export function usePicturesFrom(since: string | null, until: string | null): Picture[] | null {
  const [pictures, setPictures] = useState<Picture[] | null>(null)
  useEffect(() => {
    if (!since || !until) return
    let live = true
    setPictures(null)
    void (async () => {
      // A month at a time: one ask stops at 400 things, and a year can hold more.
      const asks: Promise<Awaited<ReturnType<typeof haligtree.recent>>>[] = []
      for (let end = dayjs(until); end.isAfter(since); end = end.subtract(31, 'day')) asks.push(haligtree.recent(31, end.toISOString()))
      const [months, thumbs, settings] = await Promise.all([Promise.all(asks), notes.thumbs(), haligtree.settings()])
      if ((settings as { thumbnails?: boolean }).thumbnails === false) return live && setPictures([])
      const seen = new Set<string>()
      const found = months.flat()
        .filter((one) => one.type !== 'task' && !one.private && thumbs[one.id] && one.at >= since && one.at < until && !seen.has(one.id) && seen.add(one.id))
        .sort((a, b) => a.at.localeCompare(b.at))
      const kept = found.length > MOST_PICTURES ? Array.from({ length: MOST_PICTURES }, (_, at) => found[Math.floor((at * found.length) / MOST_PICTURES)]) : found
      // Made small by the main process. Only a picture it could read is kept:
      // the strip draws with WebGL, which takes a picture's pixels only from here.
      const made = await Promise.all(kept.map((one) => smallPicture(thumbs[one.id], true).catch(() => '')))
      if (live) setPictures(kept.flatMap((one, at) => made[at].startsWith('data:image/') ? [{ src: made[at], title: splitTags(one.title).text, type: one.type, id: one.id, stored: thumbs[one.id], at: one.at, kind: one.kind }] : []))
    })()
    return () => void (live = false)
  }, [since, until])
  return pictures
}

/** Opens the note a picture came from, in its own section here. */
const openPicture = (picture: Picture): void => (chime('open'), window.api.openInHome(picture.type, picture.id))

/**
 * A strip of the pictures, flowing through glass at its edges (React Bits'
 * Flex Carousel). Its WebGL is only started once the strip is on screen.
 * With Motion off or Reduce motion it is a still row instead, scrolled
 * sideways. A click on a picture brings it close; a second opens its note.
 * Nothing at all with fewer than five.
 */
export function PictureStrip({ pictures, className = '' }: { pictures: Picture[] | null; className?: string }): React.JSX.Element | null {
  if (!pictures || pictures.length < FEW_PICTURES) return null
  return <PictureRow items={pictures} height={400} onOpen={(at) => openPicture(pictures[at])} className={className} />
}
