import { useEffect, useRef, useState } from "react"
import { ScanText } from "lucide-react"
import type { PictureLine } from "../../../../main/picture-words"
import { PictureText, pickAll, pickedText, unpick } from "@/components/image/picture-text"
import { RowMenu, type RowItem } from "@/components/haligtree/row-menu"
import { Tip } from "@/components/haligtree/ui"
import { lookUp } from "@/components/pdf/look-up"
import { said } from "@/lib/host"
import { isKey } from "@/lib/keys"
import { chime } from "@/lib/sound"
import { num } from "../../../../main/dates"
import { clip } from "../../../../main/clip"

/** The longest side a frame is read at: a 4K screen recording's words are read as well at this, and sent in a quarter of the bytes. */
const LONGEST = 2400

/** A film the app plays itself, or a YouTube player: a page from elsewhere, whose frame only the window's own picture holds. */
type Film = HTMLVideoElement | HTMLIFrameElement
const ownFilm = (film: Film): film is HTMLVideoElement => film instanceof HTMLVideoElement

/**
 * The part of a YouTube player on show: its box cut by the window and by every box round it that clips (the note's
 * scroller), in pixels from the player's own top left. Read whole, a player cut by the window's foot was never read
 * at all, and one under the scroller's edge was read with what covered it.
 */
function seenPart(player: HTMLIFrameElement): { left: number; top: number; width: number; height: number } | null {
  const at = player.getBoundingClientRect()
  let [left, top, right, bottom] = [Math.max(0, at.left), Math.max(0, at.top), Math.min(innerWidth, at.right), Math.min(innerHeight, at.bottom)]
  for (let box = player.parentElement; box && box !== document.body; box = box.parentElement) {
    if (getComputedStyle(box).overflow === "visible") continue
    const edge = box.getBoundingClientRect()
    ;[left, top, right, bottom] = [Math.max(left, edge.left), Math.max(top, edge.top), Math.min(right, edge.right), Math.min(bottom, edge.bottom)]
  }
  if (right - left < 40 || bottom - top < 40) return null
  return { left: left - at.left, top: top - at.top, width: right - left, height: bottom - top }
}

/**
 * A YouTube player's paused frame, as the window shows it (main's picture-of-rect, as fly-home takes a row): its page
 * is from elsewhere, so no canvas can draw it. Only the part on show is taken (`seenPart`).
 */
async function playerFrame(player: HTMLIFrameElement): Promise<Uint8Array | null> {
  const part = seenPart(player)
  if (!part) return null
  const at = player.getBoundingClientRect()
  return (await window.api?.pictureOfRect?.({ x: at.left + part.left, y: at.top + part.top, width: part.width, height: part.height }).catch(() => null)) ?? null
}
/**
 * The bands of a YouTube player its own words sit in when paused (title and buttons above, the bar and "More videos"
 * below), as shares of the player's height; `part` is the piece of it the words were read from.
 */
const playerChrome = (line: PictureLine, part: { top: number; height: number }, tall: number): boolean => {
  const top = (part.top + line.y * part.height) / tall
  const bottom = (part.top + (line.y + line.h) * part.height) / tall
  return top < 0.11 || bottom > 0.86
}

/** The paused frame as a PNG's bytes, drawn from the video itself; null when it cannot be read (a film from another origin). */
async function frameOf(media: Film): Promise<Uint8Array | null> {
  if (!ownFilm(media)) return playerFrame(media)
  const { videoWidth: w, videoHeight: h } = media
  if (!w || !h) return null
  const scale = Math.min(1, LONGEST / Math.max(w, h))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  canvas.getContext("2d")?.drawImage(media, 0, 0, canvas.width, canvas.height)
  try {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  } catch {
    return null
  }
}

/** Where the frame is drawn inside the video's box (object-fit: contain), in pixels from its top left. */
function drawnBox(media: Film): { left: number; top: number; width: number; height: number } | null {
  // A player's frame fills it: the window's picture is of the part of it on show.
  if (!ownFilm(media)) return seenPart(media)
  const { videoWidth: w, videoHeight: h, clientWidth: boxW, clientHeight: boxH } = media
  if (!w || !h || !boxW || !boxH) return null
  const scale = Math.min(boxW / w, boxH / h)
  return { left: (boxW - w * scale) / 2, top: (boxH - h * scale) / 2, width: w * scale, height: h * scale }
}

/**
 * Live Text on a paused film, as QuickTime and Preview give it: paused (or moved along while paused), the frame is
 * drawn on a canvas and read by the Mac (picture-words.ts readFrameLines), and its words are laid over it as a
 * picture's are (picture-text.tsx): lit under the pointer, picked by a drag, a double- or triple-click, copied with
 * ⌘C, looked up from the right-click menu. Found words bring the Live Text button to the frame's top corner, which
 * lights every word and picks them all. Playing again, the words go. A YouTube film (youtube-view) is a page from
 * elsewhere: its pauses are heard from its player, its frame is the window's picture of it, and `at` moving while
 * paused reads the new frame, as `seeked` does for the app's own.
 */
export function VideoText({ media, paused, touched, onPicked, at }: {
  media: React.RefObject<Film | null>
  paused: boolean
  /** A YouTube player's time, as it reports it: moved along while paused, the frame is read again. */
  at?: number
  /** Played or moved along by the person: a note full of films reads none of them just for being opened. */
  touched: React.RefObject<boolean>
  /** Handed a way to let go of picked words: a click on the frame lets go of them first, rather than playing. */
  onPicked: React.RefObject<(() => boolean) | null>
}): React.JSX.Element | null {
  const [lines, setLines] = useState<PictureLine[] | null>(null)
  const [box, setBox] = useState<ReturnType<typeof drawnBox>>(null)
  const [lit, setLit] = useState(false)
  const layer = useRef<HTMLDivElement>(null)
  const hadPicked = useRef(false)

  // Read each time it comes to rest on a frame: paused, or moved along while paused.
  useEffect(() => {
    const film = media.current
    const ask = window.api?.frameLines
    if (!film || !ask || !paused) return void (setLines(null), setLit(false))
    let live = true
    // Only the newest reading counts: moved along twice quickly, the first frame's words never land on the second.
    let asked = 0
    const read = async (): Promise<void> => {
      if (ownFilm(film) && (!film.paused || film.readyState < 2)) return
      const mine = ++asked
      const png = await frameOf(film)
      const read = png ? await ask(png).catch(() => null) : null
      if (!live || (ownFilm(film) && !film.paused) || mine !== asked) return
      const part = drawnBox(film)
      const found = ownFilm(film) || !part ? read : read?.filter((line) => !playerChrome(line, part, film.clientHeight))
      setBox(part)
      setLines(found?.length ? found : null)
    }
    // Moved along: the old frame's words go at once.
    const moved = (): void => (setLines(null), setLit(false))
    const settled = (): void => void (touched.current && read())
    // Just paused (this runs once the player has seen the pause), or moved along while paused. A YouTube player moved
    // along while paused (`at`) lets the old frame's words go first, as `seeking` does for the app's own.
    if (!ownFilm(film)) moved()
    settled()
    film.addEventListener("seeking", moved)
    film.addEventListener("seeked", settled)
    const resize = new ResizeObserver(() => setBox(drawnBox(film)))
    resize.observe(film)
    // Whether words were picked as the frame is pressed: the press itself lets go of the browser's selection.
    const press = (): void => void (hadPicked.current = !!pickedText(layer.current))
    film.addEventListener("pointerdown", press, true)
    return () => {
      film.removeEventListener("pointerdown", press, true)
      live = false
      film.removeEventListener("seeking", moved)
      film.removeEventListener("seeked", settled)
      resize.disconnect()
    }
  }, [media, paused, touched, at])

  const words = paused && lines && box ? lines : null

  // A click on the frame with words picked lets go of them, as in Preview, without playing.
  useEffect(() => {
    onPicked.current = () => {
      if (!hadPicked.current && !pickedText(layer.current)) return false
      hadPicked.current = false
      unpick(layer.current)
      setLit(false)
      return true
    }
    return () => void (onPicked.current = null)
  }, [onPicked])

  const copyWords = (picked: string): void =>
    void navigator.clipboard.writeText(picked).then(
      () => {
        const count = picked.split(/\s+/).length
        said(count === 1 ? "Copied the word" : `Copied ${num(count)} words`)
      },
      () => said("Could not copy it", false)
    )

  // Picked words first, before the note: ⌘C copies them, Esc lets go of them.
  useEffect(() => {
    if (!words) return
    const keys = (event: KeyboardEvent): void => {
      const picked = pickedText(layer.current)
      if (!picked) return
      if (isKey(event, "⌘C")) copyWords(picked)
      else if (event.key === "Escape") (unpick(layer.current), setLit(false))
      else return
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener("keydown", keys, true)
    return () => window.removeEventListener("keydown", keys, true)
  }, [words])

  if (!words || !box) return null

  // The button lights every word and picks them all; pressed again, lets go.
  const liveText = (event: React.MouseEvent): void => {
    event.stopPropagation()
    if (lit) return void (unpick(layer.current), setLit(false))
    if (pickAll(layer.current)) (chime("select"), setLit(true))
  }

  const menuOf = (): RowItem[] => {
    const picked = pickedText(layer.current)
    const range = picked ? getSelection()?.getRangeAt(0).cloneRange() : undefined
    const at = range?.getBoundingClientRect()
    return picked && at
      ? [
          { label: "Copy", keys: "⌘C", run: () => copyWords(picked) },
          { label: `Look Up “${clip(picked, 24)}”`, run: () => lookUp({ words: picked.replace(/\s+/g, " "), x: at.left + at.width / 2, y: at.bottom, from: { where: "", link: "" }, range }) },
        ]
      : [{ label: "Select all text", run: () => void (pickAll(layer.current) && (chime("select"), setLit(true))) }]
  }

  return (
    <>
      <RowMenu items={() => menuOf()}>
        <div className="mf-video-text" data-lit={lit ? "" : undefined} style={box}>
          <PictureText lines={words} width={box.width} height={box.height} transform="none" transition="none" layerRef={layer} />
        </div>
      </RowMenu>
      <Tip label={lit ? "Hide Live Text" : "Live Text: pick the words in this frame"} side="bottom">
        <button type="button" data-sound-control data-video-live-text aria-pressed={lit} className="mf-video-live" onMouseDown={(event) => event.stopPropagation()} onClick={liveText}>
          <ScanText />
        </button>
      </Tip>
    </>
  )
}
