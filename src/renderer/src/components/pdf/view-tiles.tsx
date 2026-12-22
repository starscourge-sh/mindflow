import { chime } from "@/lib/sound"
import { MenuIsland } from "@/components/haligtree/menu-island"
import { MenuTiles, type Tile } from "@/components/haligtree/menu-tiles"
import { LAYOUTS, LOOKS, PAGE_COLOURS, type PageLayout, type PageLook } from "./paper"

/** Pages drawn small, as the reader's Layout tiles draw them: `n` side by side, or a long strip of them stacked. */
export const PagesArt = ({ n = 1, stack = false }: { n?: 1 | 2; stack?: boolean }): React.JSX.Element =>
  stack ? (
    <span aria-hidden className="flex h-6 flex-col items-center gap-0.5 overflow-hidden">
      <span className="h-4 w-[18px] shrink-0 rounded-[2px] border border-current/40" />
      <span className="h-4 w-[18px] shrink-0 rounded-[2px] border border-current/40" />
    </span>
  ) : (
    <span aria-hidden className="flex h-6 items-center gap-0.5">
      {Array.from({ length: n }, (_, i) => <span key={i} className="h-6 w-[18px] rounded-[2px] border border-current/40" />)}
    </span>
  )

/** A page colour drawn as itself: “Aa” in its ink on its paper. */
export const LookArt = ({ look }: { look: PageLook }): React.JSX.Element => (
  <span aria-hidden className="grid h-7 w-10 place-items-center rounded-sm border text-[0.7647rem] font-medium" style={{ background: PAGE_COLOURS[look].background, color: PAGE_COLOURS[look].foreground }}>Aa</span>
)

/** The page colours, one look for every PDF: the reader's View menu, its "…", and a PDF placed in a note show the same island. */
export function PageColourIsland({ look, onLook, sound = "tap" }: { look: PageLook; onLook: (to: PageLook) => void; sound?: "tap" | "tick" }): React.JSX.Element {
  return (
    <MenuIsland title="Page colour">
      <MenuTiles name="Page colour" tiles={LOOKS.map((one): Tile => ({
        id: one.id, word: one.label.replace(" pages", ""), label: one.label, on: look === one.id, run: () => (chime(sound), onLook(one.id)), art: <LookArt look={one.id} />,
        data: { "data-look-choice": one.id, "data-dark-pages": one.id === "dark" ? "" : undefined }
      }))} />
    </MenuIsland>
  )
}

const LAYOUT_ART: Record<PageLayout, { word: string; art: React.JSX.Element }> = {
  continuous: { word: "Scroll", art: <PagesArt stack /> },
  single: { word: "One page", art: <PagesArt /> },
  spread: { word: "Two pages", art: <PagesArt n={2} /> },
}

/** How a book's pages lie in the reader, as three tiles. */
export function LayoutIsland({ layout, onLayout }: { layout: PageLayout; onLayout: (to: PageLayout) => void }): React.JSX.Element {
  return (
    <MenuIsland title="Layout">
      <MenuTiles name="Layout" tiles={LAYOUTS.map((one): Tile => ({
        id: one.id, ...LAYOUT_ART[one.id], label: one.label, on: layout === one.id, run: () => (chime("tap"), onLayout(one.id)), data: { "data-layout-choice": one.id }
      }))} />
    </MenuIsland>
  )
}
