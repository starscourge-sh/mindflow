import { useRef } from 'react'
import { FolderPlus, X } from 'lucide-react'
import { AliveIcon } from '@/components/ui/alive-icon'
import ExternalLinkIcon from '@/components/ui/external-link-icon'
import { Button } from '@/components/ui/button'
import { chime } from '@/lib/sound'
import { useLive, haligtree, type Scene, type Settings } from '@/lib/haligtree'
import { DRAWINGS, GRADIENTS, GrainFill, PAINTED, type Cover } from './grain'
import { Decoded, Rolling, Tip, refuse, stopJob, toast } from './ui'
import { ReadsIn } from '@/lib/reads-in'
import { StopButton } from './orb'
import { Highlight, useChosen, useFluidHover } from './glide'
import { spring } from '@/lib/motion'
import { FilmGrain } from './film-grain'

/**
 * Settings that change a look show the look: the Covers choice as rows of
 * the covers each option gives, each Scenery folder with a strip of its own
 * pictures, and Dimness on a strip of a real picture with words over it.
 */

/** A folder's row: open it in Finder (a folder of the person's own; main refuses one inside the app's folder). */
export function InFinder({ folder }: { folder: string }): React.JSX.Element {
  return (
    <Tip label="Show in Finder">
      <button type="button" aria-label="Show in Finder" className="relative rounded-full p-0.5 text-muted-foreground after:absolute after:-inset-1 hover:bg-accent hover:text-foreground" onClick={() => void window.api.showFolder(folder).then((why) => (why ? refuse(why) : chime('open')))}>
        <AliveIcon icon={ExternalLinkIcon} size={12} />
      </button>
    </Tip>
  )
}

/** The kinds' colours a cover is tinted with on a card, for the samples. */
const TINTS = ['var(--tt-color-text-orange)', 'var(--tt-color-text-blue)', 'var(--tt-color-text-green)', 'var(--tt-color-text-purple)']

/** Four covers as they come out on cards: the picture, tinted toward a kind's colour, with the grain. */
function Samples({ covers, empty }: { covers: Cover[]; empty?: string }): React.JSX.Element {
  return (
    <span className="grid grid-cols-4 gap-1.5">
      {TINTS.map((tint, n) => (
        <span key={tint} className="relative aspect-[4/3] overflow-hidden rounded-md" style={{ background: `color-mix(in oklab, ${tint} 22%, var(--background))` }}>
          {covers.length ? <GrainFill cover={covers[(n * 3) % covers.length]} tint={tint} shade="none" /> : n === 0 && empty ? <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[0.5882rem] leading-tight text-muted-foreground">{empty}</span> : null}
        </span>
      ))}
    </span>
  )
}

/**
 * Covers, as a choice you can see: “Painted”, “Paper drawings” and “Gradients”, each
 * shown as four cards wearing what it gives. Both are bundled, so either
 * works at once; under Gradients, a folder of your own is an optional extra
 * that takes the bundled gradients' place.
 */
export function CoverChoice({ settings, set, three = false }: { settings: Settings; set: (patch: Partial<Settings>) => void; /** Three across whatever the page (the welcome, which has no page column). */ three?: boolean }): React.JSX.Element {
  const style = settings.coverStyle === 'gradients' ? 'gradients' : settings.coverStyle === 'paper' ? 'paper' : 'painted'
  const folder = settings.coversFolder || ''
  const own = useLive(() => (folder ? haligtree.scenery([folder], 'covers') : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.scenery>> | null, [folder])
  const mine = (own?.scenes ?? []).filter((one) => one.small).map((one) => ({ ...one, url: one.small! }))
  const box = useRef<HTMLDivElement | null>(null)
  const hover = useFluidHover(box, { items: ':scope > button', axis: 'x' })
  const chosen = useChosen(box, ':scope > button[aria-pressed="true"]', style)
  const options = [
    { id: 'painted', label: 'Painted', line: 'Old oil landscapes, painted as oils.', covers: PAINTED },
    { id: 'paper', label: 'Paper drawings', line: 'Old pen and pencil sketches, faded to sit on the page.', covers: DRAWINGS },
    { id: 'gradients', label: 'Gradients', line: folder ? `Soft gradients from ${folder.split('/').pop()}.` : 'Soft grainy colour, tinted to each note.', covers: mine.length ? mine : GRADIENTS }
  ] as const
  return (
    <div className="mt-3 flex flex-col gap-2">
      <div ref={box} {...hover.handlers} data-hover-quiet data-cover-choice className={`relative isolate grid gap-2 ${three ? "grid-cols-3" : "grid-cols-1 @[40rem]/page:grid-cols-3"}`}>
        <Highlight chosen={chosen} travel={spring.moderate} className="rounded-lg bg-accent" />
        <Highlight light={hover.light} className="rounded-lg bg-accent/50" />
        {options.map((option) => (
          <button key={option.id} type="button" data-cover-option={option.id} aria-pressed={style === option.id}
            onClick={() => (chime('tap'), set({ coverStyle: option.id }))}
            className={`flex flex-col gap-2 rounded-lg border p-2.5 text-left transition-colors duration-80 ${style === option.id ? 'border-foreground/25' : 'border-transparent'}`}>
            <Samples covers={[...option.covers]} />
            <span className="flex flex-col">
              <span className={`text-control font-medium ${style === option.id ? 'text-foreground' : 'text-(--mf-muted-strong)'}`}>{option.label}{option.id === 'painted' && <span className="ml-1.5 font-normal text-muted-foreground">(the usual)</span>}</span>
              <span className="text-meta text-muted-foreground">{option.line}</span>
            </span>
          </button>
        ))}
      </div>
      {style === 'gradients' && (
        <div data-cover-folder className="flex flex-wrap items-center gap-2 px-1 text-control">
          {folder ? (
            <span className="flex min-w-0 flex-1 items-center gap-2 rounded-md border py-1 pr-1 pl-2.5">
              <span className="min-w-0 flex-1 truncate" title={folder}><span className="text-foreground">{folder.split('/').pop()}</span><Holds all={own?.holds[folder] ?? 0} ready={mine.length} scanning={!!own?.scanning} /></span>
              {own?.scanning && <StopButton stop={stopCopies} />}
              <InFinder folder={folder} />
              <button type="button" aria-label="Use the bundled gradients again" className="relative rounded-full p-0.5 text-muted-foreground after:absolute after:-inset-1 hover:bg-accent hover:text-foreground" onClick={() => {
                set({ coversFolder: '' })
                chime('away')
                toast('Back to the bundled gradients', () => set({ coversFolder: folder }))
              }}><X className="size-3" /></button>
            </span>
          ) : <span className="flex-1 text-muted-foreground">Or use a folder of your own pictures instead.</span>}
          <Button variant="outline" size="sm" onClick={() => void haligtree.sceneryFolder().then((picked) => {
            if (!picked) return
            if (picked === folder) return refuse('That folder is already chosen')
            set({ coversFolder: picked })
            chime('settled')
            toast(`Covers from ${picked.split('/').pop()}`, () => set({ coversFolder: folder }))
          })}>
            <FolderPlus className="size-4" /> {folder ? 'Choose another…' : 'Choose a folder…'}
          </Button>
        </div>
      )}
    </div>
  )
}

/** How many pictures a folder holds, and how many can be shown while its small copies are still being made. A folder not
 * looked through yet says no number: “0 pictures” was said of a full one (24 Dec). */
function Holds({ all, ready, scanning }: { all: number; ready: number; scanning: boolean }): React.JSX.Element | null {
  const n = Math.max(all, ready)
  if (scanning && !n) return null
  return <span className="text-muted-foreground"> · <Rolling text={n} /> {n === 1 ? 'picture' : 'pictures'}{ready && ready < n ? <>, <Rolling text={ready} /> ready</> : ''}</span>
}

/** A strip of a few of a folder's pictures, from Haligtree's small copies, each in its first frame (FolderStrips comes in whole). */
function Strip({ scenes, scanning, all }: { scenes: Scene[]; scanning: boolean; all: number }): React.JSX.Element {
  // None yet: said in words, never a row of grey tiles, which read as a list that failed to load (one loader: the
  // orb beside "Add a folder…" says a scan is running).
  if (!scenes.length) return <span data-scene-strip="" className="text-meta text-muted-foreground">{scanning ? 'Its pictures are being read.' : all ? 'None of its pictures are ready to show yet.' : 'No pictures in it yet: pictures added to the folder show here.'}</span>
  return (
    <span data-scene-strip="" className="flex gap-1">
      {/* Each a sixth of the row, however many there are: a folder of two shows two, not two grey gaps after them. */}
      {scenes.slice(0, 6).map((scene) => (
        <span key={scene.id} className="relative h-11 w-[calc((100%-1.25rem)/6)] shrink-0 overflow-hidden rounded-[5px]" style={{ background: scene.color }}>
          {scene.small && <Decoded src={scene.small} className="absolute inset-0 size-full object-cover" />}
        </span>
      ))}
    </span>
  )
}

/**
 * Scenery's folders, each as what it gives: its name, how many pictures are
 * ready, and a strip of a few of them; open it in Finder, or take it out
 * (undoable).
 */
/** The paintings Haligtree ships with (lib/built-in-scenery.ts): the folder it writes them to, in your book or the sandbox. */
export const isBuiltInScenery = (folder: string): boolean => /\/(Scenery|Sandbox scenery)$/.test(folder)
const folderName = (folder: string): string => (isBuiltInScenery(folder) ? 'Haligtree’s paintings' : folder.split('/').pop() ?? folder)

/** “Stop” on the small copies being made of a folder's pictures: the ones made stay, the rest are made next time. */
const stopCopies = (): void => {
  stopJob('scenery')
  toast('Stopped: the copies made so far are kept, the rest are made next time', undefined, 'info')
}

/**
 * `scenes` null while the folders are first read: the strips come in whole once they are, each count and picture in
 * its first frame (drawn at once, they showed "0 pictures" and empty squares, then the pictures a moment later).
 */
export function FolderStrips({ folders, scenes: read, holds, scanning, onSave }: { folders: string[]; scenes: Scene[] | null; /** How many pictures are in each folder. */ holds?: Record<string, number>; scanning: boolean; onSave: (folders: string[]) => void }): React.JSX.Element | null {
  if (!folders.length) return null
  const scenes = read ?? []
  return (
    <ReadsIn reading={!read} className="mt-2 flex flex-col gap-1.5">
      {folders.map((folder) => {
        // Main reads any copy of Haligtree's paintings from this book's own pack (scenery.ts, isPack), so its pictures come
        // back under that folder's path: a setting naming an older copy (a test seed, a moved sandbox) showed 0 beside them.
        const its = (from?: string): boolean => from === folder || (isBuiltInScenery(folder) && !!from && isBuiltInScenery(from))
        const own = scenes.filter((one) => its(one.root))
        const all = Object.entries(holds ?? {}).reduce((sum, [from, n]) => sum + (its(from) ? n : 0), 0)
        return (
          <div key={folder} data-scenery-folder className="flex flex-col gap-2 rounded-lg border p-2 pl-2.5 text-control">
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate" title={folder}>
                <span className="text-foreground">{folderName(folder)}</span>
                <Holds all={all} ready={own.length} scanning={scanning} />
              </span>
              {scanning && <StopButton stop={stopCopies} />}
              <InFinder folder={folder} />
              <button type="button" aria-label={`Remove ${folderName(folder)}`} className="relative rounded-full p-0.5 text-muted-foreground after:absolute after:-inset-1 hover:bg-accent hover:text-foreground" onClick={() => {
                onSave(folders.filter((one) => one !== folder))
                chime('away')
                // Haligtree's own come back any time, from the button beside "Add a folder…".
                toast(isBuiltInScenery(folder) ? 'Haligtree’s paintings are off. “Add Haligtree’s paintings” puts them back' : `Removed ${folderName(folder)}`, () => onSave(folders))
              }}>
                <X className="size-3" />
              </button>
            </span>
            <Strip scenes={own} scanning={scanning} all={all} />
          </div>
        )
      })}
    </ReadsIn>
  )
}

/** The page colour at a strength, as Scenery lays it over a picture. */
const veil = (strength: number): string => `color-mix(in srgb, var(--background) ${Math.round(Math.min(1, strength) * 100)}%, transparent)`

/**
 * Dimness, shown: a strip of one of your own pictures dimmed as the slider
 * says, moving with it, and a line of words at its foot dimmed further the way
 * Scenery does under words.
 */
export function DimPreview({ dim, on, folders, grain = true, height = 'h-28', words = true }: { dim: number; on: boolean; folders: string[]; /** Film grain over it, as Scenery lays it. */ grain?: boolean; height?: string; words?: boolean }): React.JSX.Element {
  const found = useLive(() => (on && folders.length ? haligtree.scenery(folders) : Promise.resolve(null)), null as Awaited<ReturnType<typeof haligtree.scenery>> | null, [on, JSON.stringify(folders)])
  // A wide one, the kind that sits over a rest moment.
  const scene = found?.scenes.find((one) => one.width >= one.height * 1.3) ?? found?.scenes[0]
  const strong = Math.max(dim, 0.82)
  return (
    <div data-dim-preview className={`relative mt-3 ${height} overflow-hidden rounded-lg border transition-opacity ${on ? '' : 'opacity-50'}`} style={{ background: scene?.color }}>
      {scene ? (
        <>
          <img src={scene.url} alt="" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" />
          {grain && <FilmGrain />}
          <div className="absolute inset-0" style={{ background: words ? `linear-gradient(to bottom, ${veil(dim)} 0%, ${veil(dim)} 30%, ${veil(strong)} 68%, ${veil(strong)} 100%)` : veil(dim) }} />
          {words && <p className="absolute right-4 bottom-3 left-4 text-body text-foreground"><strong className="font-medium">Inbox empty.</strong> <span className="text-muted-foreground">Nothing waiting; go and look at the sky.</span></p>}
        </>
      ) : (
        <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-control text-muted-foreground">Add a folder above to see how its pictures look at this dimness.</p>
      )}
    </div>
  )
}
