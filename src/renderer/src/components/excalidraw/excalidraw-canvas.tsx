import { forwardRef, memo, useCallback, useEffect, useId, useImperativeHandle, useRef, useState, type ComponentType, type CSSProperties, type ReactNode, type RefAttributes } from 'react'
import { motion, useAnimate, type DOMKeyframesDefinition } from 'motion/react'
import { Circle, Eraser, Focus, Hand, ImagePlus, Minus, MousePointer2, MoveUpRight, Plus, Slash, Square, Triangle, type LucideIcon } from 'lucide-react'
import { CaptureUpdateAction, Excalidraw, FONT_FAMILY, convertToExcalidrawElements, getSceneVersion, restoreElements } from '@excalidraw/excalidraw'
import type { AppState, ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types'
import drawingStyles from '@excalidraw/excalidraw/index.css?url'

import type { DiagramScene } from '@/extensions/excalidraw'
import { currentTheme, isLight } from '@/lib/theme'
import { keySaid } from '@/lib/keys'
import { chime, click, step } from '@/lib/sound'
import { spring } from '@/lib/motion'
import { Kbd, Rolling, Tip } from '@/components/haligtree/ui'
import { AliveIcon } from '@/components/ui/alive-icon'
import type { AnimatedIconHandle, AnimatedIconProps } from '@/components/ui/types'
import ArrowBackUpIcon from '@/components/ui/arrow-back-up-icon'
import DotsHorizontalIcon from '@/components/ui/dots-horizontal-icon'
import DownloadIcon from '@/components/ui/download-icon'
import LetterTIcon from '@/components/ui/letter-t-icon'
import MagnifierIcon from '@/components/ui/magnifier-icon'
import PenIcon from '@/components/ui/pen-icon'
import PaintIcon from '@/components/ui/paint-icon'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { MenuIsland } from '@/components/haligtree/menu-island'
import { Swatch } from '@/components/haligtree/dot'

// The drawing editor's own styles come with it, the first time a drawing is
// opened, rather than in the one style file every window reads: they are a
// large file only a drawing needs, and once in every window they were also in
// every check of the app's motion. Waited for, so it never shows unstyled.
if (!document.querySelector(`link[href="${drawingStyles}"]`)) {
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: drawingStyles })
  document.head.append(link)
  await new Promise((done) => {
    link.onload = done
    link.onerror = done
  })
  // Its one sibling rule whose line before names no class (".exc-stats__row div+div") put every element beside
  // anything put in or taken out into Chromium's restyle for the rest of the session: once a drawing had opened, each
  // new line in a long note restyled its 1,315 drawings, pictures and tables. The same divs asked by place instead.
  const sheet = link.sheet
  const at = [...(sheet?.cssRules ?? [])].findIndex((rule) => rule instanceof CSSStyleRule && rule.selectorText === '.exc-stats__row div + div')
  if (sheet && at >= 0) (sheet.deleteRule(at), sheet.insertRule('.exc-stats__row div:not(:first-child) { text-align: right; }', at))
}

type Drawing = ComponentType<AnimatedIconProps & RefAttributes<AnimatedIconHandle>>

/**
 * A lucide drawing given a move of its own, for the tools itshover has no
 * drawing of: it plays when the button is pointed at, as every icon here does.
 */
function moving(Icon: LucideIcon, move: DOMKeyframesDefinition): Drawing {
  const Moving = forwardRef<AnimatedIconHandle, AnimatedIconProps>(({ size = 16, strokeWidth = 2, className }, ref) => {
    const [scope, animate] = useAnimate()
    useImperativeHandle(ref, () => ({
      // One beat on the app's curve: tools are pointed at tens of times a day.
      startAnimation: () => void animate(scope.current, move, { duration: 0.25, ease: [0.42, 0, 0.58, 1] as const }),
      stopAnimation: () => void animate(scope.current, { x: 0, y: 0, rotate: 0, scale: 1, scaleX: 1 }, { duration: 0.15, ease: [0.42, 0, 0.58, 1] as const })
    }))
    return (
      <motion.span ref={scope} className="inline-flex">
        <Icon size={size} strokeWidth={strokeWidth} className={className} />
      </motion.span>
    )
  })
  Moving.displayName = `Moving(${Icon.displayName ?? 'Icon'})`
  return Moving
}

// What a note's drawing is mostly made of, in the groups you reach for them:
// getting about, shapes, marks, and taking away. Diamond, frames and the
// library still answer their keys; they are rarely what a note needs.
const TOOLS = [
  [
    { type: 'selection', label: 'Select', keys: ['V', '1'], icon: moving(MousePointer2, { x: [0, -1.5, 0], y: [0, -1.5, 0], scale: [1, 0.88, 1] }) },
    { type: 'hand', label: 'Move the canvas', keys: ['H'], icon: moving(Hand, { rotate: [0, -14, 10, -6, 0] }) }
  ],
  [
    { type: 'rectangle', label: 'Box', keys: ['R', '2'], icon: moving(Square, { rotate: [0, 90], scale: [1, 0.85, 1] }) },
    { type: 'ellipse', label: 'Circle', keys: ['O', '4'], icon: moving(Circle, { scaleX: [1, 1.25, 0.9, 1] }) },
    // Not one of Excalidraw's own: a closed line of three sides, set down in the middle of the view, picked, with the
    // handles every shape has ("why is there no triangle shape?", 1 Dec).
    { type: 'triangle', label: 'Triangle', keys: [], icon: moving(Triangle, { rotate: [0, 120], scale: [1, 0.85, 1] }) },
    { type: 'arrow', label: 'Arrow', keys: ['A', '5'], icon: moving(MoveUpRight, { x: [0, 3, 0], y: [0, -3, 0] }) },
    { type: 'line', label: 'Line', keys: ['L', '6'], icon: moving(Slash, { rotate: [0, 30, -10, 0] }) }
  ],
  [
    { type: 'freedraw', label: 'Pen', keys: ['P', '7'], icon: PenIcon },
    { type: 'text', label: 'Text', keys: ['T', '8'], icon: LetterTIcon },
    { type: 'image', label: 'Picture', keys: ['9'], icon: moving(ImagePlus, { y: [0, -2, 0], scale: [1, 1.1, 1] }) }
  ],
  [{ type: 'eraser', label: 'Eraser', keys: ['E', '0'], icon: moving(Eraser, { x: [0, -2.5, 2.5, -2.5, 0] }) }]
] as const

type Tool = Exclude<(typeof TOOLS)[number][number]['type'], 'triangle'>
const SHAPES = new Set(['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'text', 'image'])

/** Behind the canvas on export: the page, or one of Excalidraw's own papers. */
const BACKGROUNDS = [
  { label: 'The page', color: 'transparent' },
  { label: 'White', color: '#ffffff' },
  { label: 'Cream', color: '#fffce8' },
  { label: 'Grey', color: '#f8f9fa' },
  { label: 'Blue', color: '#f5faff' }
]

/** Excalidraw's grid, in its own units: the dots sit where a shape snaps. */
const GRID = 20

const TOOL_BUTTON = 'flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-40'
const PILL = 'flex h-7 shrink-0 items-center overflow-hidden rounded-full border'
const NO_DRAG = { WebkitAppRegion: 'no-drag' } as CSSProperties

/** A name and its keys, the way every tip in the app shows them. */
const keyed = (label: string, keys: readonly string[]): ReactNode => (
  <span className="flex items-center gap-1.5">
    {label}
    {keys.map((key) => <Kbd key={key}>{key}</Kbd>)}
  </span>
)

/** What the bar reads off the editor, as it changes. */
type Seen = { tool: string; locked: boolean; zoom: number; grid: boolean; snap: boolean; background: string; undo: boolean; redo: boolean; styling: boolean | null }

/**
 * A drawing with the app's own controls over it: the tools, undo, zoom and a
 * menu in one bar along the top, the way the main window has its own, and
 * Excalidraw's floating islands put away (main.css). `start` is what the bar
 * opens with (a window's name), `end` what it closes with (a block's buttons).
 */
export default function ExcalidrawCanvas({ scene, onChange, start, end, header = false }: {
  scene: DiagramScene | null
  onChange: (scene: DiagramScene) => void
  start?: ReactNode
  end?: ReactNode
  /** The bar is the window's own top: something to drag it by, and room for its dots. */
  header?: boolean
}): React.JSX.Element {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const dots = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState<Seen>({ tool: 'selection', locked: false, zoom: 1, grid: false, snap: true, background: 'transparent', undo: false, redo: false, styling: null })
  const glide = useId()

  // Excalidraw's own undo buttons, put away but still there, with the history
  // behind them.
  const press = (selector: string): void => box.current?.querySelector<HTMLButtonElement>(selector)?.click()

  // The whole drawing in view, from the bar or from "More".
  // Shrunk back from full screen into the note (excalidraw-view.tsx): the drawing into view.
  useEffect(() => {
    const frame = box.current?.closest('.tiptap-excalidraw-frame')
    if (!frame || !api) return
    // A frame on, once Excalidraw has taken in its new, smaller size.
    const refit = (): void => void requestAnimationFrame(() => requestAnimationFrame(() => api.scrollToContent(undefined, { fitToContent: false, animate: false })))
    frame.addEventListener('mf-refit', refit)
    // Moving between full screen and the note puts the canvas somewhere new,
    // so it starts again there: in view from its first frame, as it opens.
    refit()
    return () => frame.removeEventListener('mf-refit', refit)
  }, [api])
  const fit = (): void => (chime('look'), api?.scrollToContent(undefined, { fitToContent: true, animate: true }))
  // Zoom about the middle of the view, in Excalidraw's own steps and limits.
  const zoomTo = (to: (now: number) => number): void => {
    if (!api) return
    const { zoom, scrollX, scrollY, width, height } = api.getAppState()
    const next = Math.min(30, Math.max(0.1, Math.round(to(zoom.value) * 10) / 10))
    set({
      zoom: { value: next as AppState['zoom']['value'] },
      scrollX: scrollX + width / 2 / next - width / 2 / zoom.value,
      scrollY: scrollY + height / 2 / next - height / 2 / zoom.value
    })
  }

  // Read a frame later, once Excalidraw's own undo button has caught up with
  // the change, and once a frame at most however fast the changes come.
  const latest = useRef<{ state: AppState; frame: number } | null>(null)
  // Excalidraw starts on its own white paper (its default state) and takes the drawing's, transparent, only once its
  // scene has loaded, a tick or more later: that was the white flash as a drawing opened or grew to full screen
  // (owner, 27 Nov). Its canvases are held back until its first change, which it reports only once loaded.
  const [loaded, setLoaded] = useState(false)
  const onState = useCallback((state: AppState) => {
    if (!state.isLoading) setLoaded(true)
    if (latest.current) return void (latest.current.state = state)
    latest.current = { state, frame: requestAnimationFrame(() => read()) }
  }, [])
  useEffect(() => () => cancelAnimationFrame(latest.current?.frame ?? 0), [])
  const read = (): void => {
    const state = latest.current?.state
    latest.current = null
    if (!state) return
    const undo = box.current?.querySelector<HTMLButtonElement>('[data-testid="button-undo"]')
    const redo = box.current?.querySelector<HTMLButtonElement>('[data-testid="button-redo"]')
    const next: Seen = {
      tool: state.activeTool.type,
      locked: state.activeTool.locked,
      zoom: Math.round(state.zoom.value * 100),
      grid: state.gridModeEnabled,
      snap: state.objectsSnapModeEnabled,
      background: state.viewBackgroundColor,
      undo: !!undo && !undo.disabled,
      redo: !!redo && !redo.disabled,
      // Narrow (a block in a note), Excalidraw keeps a shape's panel behind a
      // button of its own toolbar, which is put away: the bar offers it instead.
      styling: box.current?.querySelector('.excalidraw--mobile') && Object.keys(state.selectedElementIds).length ? state.openMenu === 'shape' : null
    }
    // Only a real change draws the bar again.
    setSeen((now) => ((Object.keys(next) as (keyof Seen)[]).every((key) => now[key] === next[key]) ? now : next))
  }

  // The dot grid follows the canvas as it moves and zooms, a dot every place
  // a shape would land, and thinned out when zoomed far enough out to blur.
  useEffect(() => {
    if (!api) return
    const place = (x: number, y: number, zoom: number): void => {
      const el = dots.current
      if (!el) return
      const gap = GRID * zoom * (zoom < 0.5 ? 4 : zoom < 1 ? 2 : 1)
      el.style.backgroundSize = `${gap}px ${gap}px`
      el.style.backgroundPosition = `${(x * zoom) % gap}px ${(y * zoom) % gap}px`
    }
    const now = api.getAppState()
    place(now.scrollX, now.scrollY, now.zoom.value)
    return api.onScrollChange((x, y, zoom) => place(x, y, zoom.value))
  }, [api])

  // Two fingers move the canvas and a pinch (or ⌘ with them) zooms about the pointer, as the trackpad does everywhere on
  // the Mac (1 Dec: "is there a reason 2 finger zoom does not work here"). Heard first, on the canvas's own box, so no
  // page scroller, swipe or smooth scrolling round it ever takes the wheel.
  useEffect(() => {
    const element = box.current
    if (!api || !element) return
    const onWheel = (event: WheelEvent): void => {
      // A list inside the canvas (Excalidraw's own panels, the find sidebar) scrolls as itself.
      if ((event.target as Element | null)?.closest?.('.Island, .sidebar, .App-menu, .dropdown-menu, textarea, .ttd-dialog')) return
      event.preventDefault()
      event.stopPropagation()
      const { zoom, scrollX, scrollY, offsetLeft, offsetTop } = api.getAppState()
      if (event.ctrlKey || event.metaKey) {
        const next = Math.min(30, Math.max(0.1, zoom.value * Math.exp(-event.deltaY * 0.01)))
        const x = event.clientX - offsetLeft
        const y = event.clientY - offsetTop
        set({ zoom: { value: next as AppState['zoom']['value'] }, scrollX: scrollX + x / next - x / zoom.value, scrollY: scrollY + y / next - y / zoom.value })
        return
      }
      // ⇧ with a mouse wheel moves it sideways.
      const [dx, dy] = event.shiftKey && !event.deltaX ? [event.deltaY, 0] : [event.deltaX, event.deltaY]
      set({ scrollX: scrollX - dx / zoom.value, scrollY: scrollY - dy / zoom.value })
    }
    element.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => element.removeEventListener('wheel', onWheel, { capture: true })
  }, [api]) // eslint-disable-line react-hooks/exhaustive-deps

  // A label keeps the width it was measured at, and the canvas draws it cut at that width. Measured before its
  // hand-drawn face had loaded (a drawing laid down by the sandbox, or made in another app), "a² = 9" opened as
  // "a² = ʿ": Excalidraw redraws the label once the face is in, but never measures it again. So once each label's
  // face is loaded, every label is measured again (restoreElements only does that alongside repairBindings), and
  // only a label whose size changed is written back, with no Undo step of its own.
  useEffect(() => {
    if (!api) return
    let live = true
    const names = new Map(Object.entries(FONT_FAMILY).map(([name, id]) => [id as number, name]))
    void (async () => {
      // A frame on, so Excalidraw has put its faces in the page's list before they are asked for.
      await new Promise((done) => requestAnimationFrame(done))
      const texts = api.getSceneElements().filter((one) => one.type === 'text')
      if (!texts.length) return
      await Promise.all(texts.map((one) => document.fonts.load(`${one.fontSize}px "${names.get(one.fontFamily) ?? 'Excalifont'}"`, one.text).catch(() => [])))
      if (!live) return
      const now = api.getSceneElementsIncludingDeleted()
      const fixed = restoreElements(now, null, { refreshDimensions: true, repairBindings: true })
      const moved = (n: number): boolean => fixed[n].type === 'text' && (Math.abs(fixed[n].width - now[n].width) > 0.5 || Math.abs(fixed[n].height - now[n].height) > 0.5)
      if (fixed.length === now.length && fixed.some((_, n) => moved(n))) api.updateScene({ elements: fixed, captureUpdate: CaptureUpdateAction.NEVER })
    })()
    return () => void (live = false)
  }, [api])

  // Small sounds for drawing, one per stroke and never per point: a pen's
  // scratch as it touches down, the eraser's rub, a pop as a shape is set down.
  useEffect(() => {
    if (!api) return
    let before = 0
    const count = (): number => api.getSceneElements().length
    const down = api.onPointerDown((tool) => {
      before = count()
      if (tool.type === 'freedraw') click('scratch')
      if (tool.type === 'eraser') click('rub')
    })
    const up = api.onPointerUp((tool) => {
      if (SHAPES.has(tool.type) && count() > before) chime('pop')
    })
    return () => (down(), up())
  }, [api])

  // ⌘Z and ⇧⌘Z sound like the buttons do, when there is something to take back.
  const onKeyDown = (event: React.KeyboardEvent): void => {
    if (!(event.metaKey || event.ctrlKey) || keySaid(event).toLowerCase() !== 'z' || event.repeat) return
    if (event.shiftKey ? seen.redo : seen.undo) chime(event.shiftKey ? 'redo' : 'undo')
  }

  const pick = (type: Tool | 'triangle'): void => {
    if (!api) return
    click('tick')
    if (type === 'triangle') return void triangle(api)
    // Picture opens the file picker, as its key does.
    api.setActiveTool({ type })
  }
  const set = (appState: Partial<AppState>): void => api?.updateScene({ appState: appState as AppState })
  const light = isLight(currentTheme())

  return (
    <div className="drawing-surface @container flex h-full flex-col">
      {/* Narrow (a drawing in a note at a small window), the tools sit closer and
          "Fit" goes into "More", so the bar ends in sight instead of scrolling sideways. */}
      <header
        className={`flex shrink-0 items-center gap-1 overflow-x-auto px-2 @max-[36rem]:gap-0.5 [scrollbar-width:none] ${header ? 'h-11 pl-[84px] [:root[data-fullscreen]_&]:pl-2' : 'h-10 border-b'}`}
        style={header ? ({ WebkitAppRegion: 'drag' } as CSSProperties) : undefined}
      >
        {/* What the bar starts with ("Drawing, in …") goes in a window too narrow to hold it beside the tools, rather than
            running under them (the owner, 14 Dec, a small drawing window: "Drawing" under the tools' pill). */}
        {start && <span data-canvas-start className="flex min-w-0 shrink overflow-hidden @max-[44rem]:hidden">{start}</span>}
        <span className="min-w-2 flex-1" />

        <span className={`${PILL} mf-segs relative`} style={NO_DRAG} role="toolbar" aria-label="Tools">
          {TOOLS.map((group, n) => (
            // One gap either side of each group's hairline (2px), so the icons sit evenly along the pill's one centre line.
            <span key={n} className={`mf-seg flex h-[22px] items-center ${n ? 'ml-[0.1765rem] pl-[2px]' : ''}`}>
              {group.map(({ type, label, keys, icon }) => {
                const on = seen.tool === type
                return (
                  <Tip key={type} label={keyed(label, keys)}>
                    <button
                      type="button"
                      aria-label={label}
                      aria-pressed={on}
                      tabIndex={-1}
                      // The keys stay with the canvas: a click here leaves its focus where it was.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(type)}
                      className={`relative flex h-[22px] w-7 items-center after:absolute after:-inset-y-1 after:inset-x-0 justify-center rounded-full @max-[36rem]:w-6 transition-colors ${on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      {/* The picked tool's mark glides to the next one rather than blinking over. */}
                      {on && <motion.span layoutId={`tool-${glide}`} layoutDependency={type} transition={spring.slow} className="absolute inset-0 rounded-full bg-accent" />}
                      {/* A box of its own, not a line of text: an inline icon sat on the text's baseline, off the pill's centre. */}
                      <span className="relative flex size-[0.8824rem] items-center justify-center"><AliveIcon icon={icon} size={15} /></span>
                    </button>
                  </Tip>
                )
              })}
            </span>
          ))}
        </span>

        <span className="min-w-2 flex-1" />

        {seen.styling !== null && (
          <Tip label="Colour and line">
            <button type="button" aria-label="Colour and line" aria-pressed={seen.styling} tabIndex={-1} style={NO_DRAG} onMouseDown={(event) => event.preventDefault()}
              onClick={() => (chime(seen.styling ? 'fold' : 'open'), set({ openMenu: seen.styling ? null : 'shape' }))}
              className={`${TOOL_BUTTON} aria-pressed:bg-accent aria-pressed:text-foreground`}>
              <AliveIcon icon={PaintIcon} size={16} />
            </button>
          </Tip>
        )}

        {/* Undo and redo as one pill, as back and forward are in the main window.
            Put away in a narrow column (⌘Z still works), where the toolbar ran
            off its right edge and hid "Done". */}
        <span className={`${PILL} mf-segs @max-[32rem]:hidden`} style={NO_DRAG}>
          {[
            { label: 'Undo', keys: ['⌘Z'], off: !seen.undo, run: () => (chime('undo'), press('[data-testid="button-undo"]')), flip: false },
            { label: 'Redo', keys: ['⇧⌘Z'], off: !seen.redo, run: () => (chime('redo'), press('[data-testid="button-redo"]')), flip: true }
          ].map(({ label, keys, off, run, flip }) => (
            <Tip key={label} label={keyed(label, keys)}>
              <button type="button" aria-label={label} disabled={off} tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={run}
                className="mf-seg relative flex size-[1.2941rem] items-center justify-center rounded-full after:absolute after:-inset-1 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground disabled:pointer-events-none disabled:opacity-40">
                <AliveIcon icon={ArrowBackUpIcon} size={15} className={flip ? '-scale-x-100' : ''} />
              </button>
            </Tip>
          ))}
        </span>

        {/* Zoom: out, how far (back to 100% on a click), in. Narrow, only its keys. */}
        <span className={`${PILL} mf-segs @max-[42rem]:hidden`} style={NO_DRAG}>
          <Tip label={keyed('Zoom out', ['⌘−'])}>
            <button type="button" aria-label="Zoom out" tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={() => (chime('zoomout'), zoomTo((now) => now - 0.1))}
              className="mf-seg relative flex size-[1.2941rem] items-center justify-center rounded-full after:absolute after:-inset-1 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground">
              <Minus className="size-3.5" />
            </button>
          </Tip>
          <Tip label={keyed('Back to 100%', ['⇧0'])}>
            <button type="button" aria-label="Back to 100%" tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={() => (chime('tap'), zoomTo(() => 1))}
              className="mf-seg relative flex h-[22px] min-w-12 items-center after:absolute after:-inset-y-1 after:inset-x-0 justify-center rounded-full px-1.5 text-meta tabular-nums text-(--mf-muted-strong) transition-colors hover:bg-accent/60 hover:text-foreground">
              <Rolling text={`${seen.zoom}%`} />
            </button>
          </Tip>
          <Tip label={keyed('Zoom in', ['⌘+'])}>
            <button type="button" aria-label="Zoom in" tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={() => (chime('zoomin'), zoomTo((now) => now + 0.1))}
              className="mf-seg relative flex size-[1.2941rem] items-center justify-center rounded-full after:absolute after:-inset-1 text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground">
              <Plus className="size-3.5" />
            </button>
          </Tip>
        </span>
        {/* Narrow (a drawing in a note), it waits in "More" so the bar's own end stays in sight. */}
        <Tip label={keyed('Fit the drawing in view', ['⇧1'])}>
          <button type="button" aria-label="Fit the drawing in view" tabIndex={-1} style={NO_DRAG} onMouseDown={(event) => event.preventDefault()}
            onClick={fit} className={`${TOOL_BUTTON} @max-[36rem]:hidden`}>
            <Focus className="size-4" />
          </button>
        </Tip>

        <DropdownMenu modal={false}>
          <Tip label="More">
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="More" tabIndex={-1} style={NO_DRAG} onMouseDown={(event) => event.preventDefault()}
                className={`${TOOL_BUTTON} data-[state=open]:bg-accent data-[state=open]:text-foreground`}>
                <AliveIcon icon={DotsHorizontalIcon} size={16} />
              </button>
            </DropdownMenuTrigger>
          </Tip>
          {/* Over the drawing made large (its frame stands at z 100, haligtree-editor.scss): at the menus' own 51 it opened underneath. */}
          <DropdownMenuContent align="end" className="z-[101] w-64 text-control" onCloseAutoFocus={(event) => event.preventDefault()}>
            {/* In islands, as every menu groups its rows: seeing the drawing, making and saving it, its paper, and how
                drawing behaves. Fit is here too, where a narrow bar has no room for its button (the menu is not in the bar's container). */}
            <MenuIsland title="View">
            <DropdownMenuItem onSelect={fit}>
              <Focus className="size-3.5 text-muted-foreground" />
              Fit the drawing in view
              <DropdownMenuShortcut>⇧1</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => api?.toggleSidebar({ name: 'default', tab: 'search', force: true })}>
              <AliveIcon icon={MagnifierIcon} size={14} className="text-muted-foreground" />
              Find on the canvas
              <DropdownMenuShortcut>⌘F</DropdownMenuShortcut>
            </DropdownMenuItem>
            </MenuIsland>
            <MenuIsland title="Make and save">
            {/* Excalidraw's own Mermaid reader, run here on the Mac (no service): a flowchart or sequence written as
                text becomes shapes you can move. Its AI tab stays off (aiEnabled below). */}
            <DropdownMenuItem onSelect={() => (chime('open'), set({ openDialog: { name: 'ttd', tab: 'mermaid' } }))}>
              <AliveIcon icon={PenIcon} size={14} className="text-muted-foreground" />
              Draw from Mermaid text…
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => (chime('open'), set({ openDialog: { name: 'imageExport' } }))}>
              <AliveIcon icon={DownloadIcon} size={14} className="text-muted-foreground" />
              Save as a picture
              <DropdownMenuShortcut>⇧⌘E</DropdownMenuShortcut>
            </DropdownMenuItem>
            </MenuIsland>
            <MenuIsland title="Background">
            <div role="group" aria-label="Background" className="flex gap-1.5 px-1.5 py-1">
              {BACKGROUNDS.map(({ label, color }, n) => (
                <Tip key={color} label={label}>
                  <button type="button" aria-label={label} aria-pressed={seen.background === color}
                    onClick={() => (step(n), set({ viewBackgroundColor: color }))}
                    className="grid size-6 cursor-pointer place-items-center rounded-md transition-colors hover:bg-accent"
                    // On a dark canvas a colour is drawn inverted; the swatch shows it as it will look.
                    style={{ filter: light || color === 'transparent' ? undefined : 'invert(93%) hue-rotate(180deg)' }}>
                    <Swatch color={color === 'transparent' ? 'var(--foreground)' : color} own={color === 'transparent'} on={seen.background === color} paper />
                  </button>
                </Tip>
              ))}
            </div>
            </MenuIsland>
            <MenuIsland title="While drawing">
            {[
              { label: 'Snap to the grid', keys: "⌘'", on: seen.grid, flip: () => set({ gridModeEnabled: !seen.grid }) },
              { label: 'Snap to other shapes', keys: '⌥S', on: seen.snap, flip: () => set({ objectsSnapModeEnabled: !seen.snap }) },
              { label: 'Keep the tool', hint: 'After drawing', keys: 'Q', on: seen.locked, flip: () => api?.setActiveTool({ type: seen.tool as Tool, locked: !seen.locked }) }
            ].map(({ label, keys, on, flip }) => (
              <DropdownMenuCheckboxItem key={label} checked={on} onSelect={(event) => event.preventDefault()} onCheckedChange={flip}>
                {label}
                <DropdownMenuShortcut>{keys}</DropdownMenuShortcut>
              </DropdownMenuCheckboxItem>
            ))}
            </MenuIsland>
          </DropdownMenuContent>
        </DropdownMenu>
        {end}
      </header>

      <div ref={box} data-swipe-own data-loaded={loaded || undefined} className="relative min-h-0 flex-1 [container-type:size] [&:not([data-loaded])_canvas]:invisible" onKeyDown={onKeyDown}>
        {/* Paper, not graph paper: a faint dot where each grid line would cross. Its lines come back with Snap to the grid. */}
        <div ref={dots} aria-hidden className={`drawing-dots absolute inset-0 ${seen.grid ? 'hidden' : ''}`} />
        <Editor scene={scene} onChange={onChange} onApi={setApi} onState={onState} />
      </div>
    </div>
  )
}

/** A triangle set down in the middle of the view, in the colours a new shape takes, picked so its handles show. */
function triangle(api: ExcalidrawImperativeAPI): void {
  const state = api.getAppState()
  const size = 120 / state.zoom.value
  const x = -state.scrollX + state.width / 2 / state.zoom.value - size / 2
  const y = -state.scrollY + state.height / 2 / state.zoom.value - size / 2
  const [made] = convertToExcalidrawElements([{
    type: 'line', x, y,
    // Closed (its last point is its first), so it takes a fill as a box does.
    points: [[0, size], [size / 2, 0], [size, size], [0, size]] as never,
    strokeColor: state.currentItemStrokeColor,
    backgroundColor: state.currentItemBackgroundColor,
    fillStyle: state.currentItemFillStyle,
    strokeWidth: state.currentItemStrokeWidth,
    roughness: state.currentItemRoughness
  }])
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), made],
    appState: { selectedElementIds: { [made.id]: true } } as unknown as AppState,
    captureUpdate: CaptureUpdateAction.IMMEDIATELY
  })
  api.setActiveTool({ type: 'selection' })
  chime('pop')
}

/** How light a colour is (0 dark to 1 light), for "#rgb" and "#rrggbb"; null for anything else (transparent). */
function lightness(color: string): number | null {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color)?.[1]
  if (!hex) return null
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * Words typed into a filled shape take an ink that reads on its fill: dark on a light fill, light on a dark one (1 Dec:
 * dark amber on a dark fill, nearly unseen). Set once, as the words begin; a colour picked for them after is kept. The
 * caret is drawn in the words' own colour, so it follows. A dark canvas turns every colour round alike, so the pair
 * still reads there.
 */
function readableInk(api: ExcalidrawImperativeAPI, seen: Set<string>): void {
  const all = api.getSceneElementsIncludingDeleted()
  const fresh = all.filter((one) => one.type === 'text' && !seen.has(one.id))
  if (!fresh.length) return
  for (const one of fresh) seen.add(one.id)
  const byId = new Map(all.map((one) => [one.id, one]))
  const ink = new Map<string, string>()
  for (const one of fresh) {
    const shape = one.type === 'text' && one.containerId ? byId.get(one.containerId) : undefined
    const fill = shape && shape.fillStyle === 'solid' ? lightness(shape.backgroundColor) : null
    const words = lightness(one.strokeColor)
    if (fill === null || words === null || Math.abs(fill - words) >= 0.45) continue
    ink.set(one.id, fill > 0.5 ? '#1e1e1e' : '#ffffff')
  }
  if (!ink.size) return
  api.updateScene({
    elements: all.map((one) => (ink.has(one.id) ? { ...one, strokeColor: ink.get(one.id)!, version: one.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31) } : one)),
    captureUpdate: CaptureUpdateAction.NEVER
  })
}

/**
 * The editor itself. Dragging the block's resize grip re-renders the view on
 * every pointer move, and the bar above on every change of tool or zoom; its
 * props are all stable, so this keeps a whole editor from re-rendering with them.
 */
const Editor = memo(function Editor({ scene, onChange, onApi, onState }: {
  scene: DiagramScene | null
  onChange: (scene: DiagramScene) => void
  onApi: (api: ExcalidrawImperativeAPI) => void
  onState: (state: AppState) => void
}): React.JSX.Element {
  // Excalidraw reports a change on mount and after every pointer move. The
  // version only moves when a shape does, so an idle canvas writes nothing.
  const version = useRef(getSceneVersion(scene?.elements ?? []))
  // The words already in the drawing as it opens keep their colours; only words begun here are given an ink.
  const texts = useRef(new Set((scene?.elements ?? []).filter((one) => one.type === 'text').map((one) => one.id)))
  const live = useRef<ExcalidrawImperativeAPI | null>(null)

  return (
    <Excalidraw
      // Dark, except under the app's light themes.
      theme={isLight(currentTheme()) ? 'light' : 'dark'}
      excalidrawAPI={(api) => ((live.current = api), onApi(api))}
      initialData={{
        elements: scene?.elements ?? [],
        files: scene?.files,
        appState: {
          // The note's own background shows through, so a drawing reads as
          // part of the page rather than a white card dropped onto it.
          viewBackgroundColor: 'transparent',
          // Shapes snap to the grid from the start, as asked; ⌘' turns it off,
          // leaving the dot grid as a guide and snapping to other shapes only.
          gridModeEnabled: true,
          objectsSnapModeEnabled: true
        },
        scrollToContent: true
      }}
      onChange={(elements, appState, files) => {
        onState(appState)
        const next = getSceneVersion(elements)
        if (next === version.current) return
        version.current = next
        if (live.current) readableInk(live.current, texts.current)
        // Deleted shapes are kept only so undo can bring them back; they are
        // the editor's business, not the note's.
        onChange({ elements: elements.filter((element) => !element.isDeleted), files })
      }}
      // No text-to-diagram by AI: it calls Excalidraw's own service. Mermaid, from "More", runs here.
      aiEnabled={false}
      UIOptions={{
        canvasActions: {
          // Themes, files and sharing all belong to the note, not the canvas.
          toggleTheme: false,
          loadScene: false,
          saveToActiveFile: false,
          export: false
        }
      }}
    />
  )
})
