import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { NodeViewWrapper, useEditorState, type NodeViewProps } from '@tiptap/react'
import { chime } from '@/lib/sound'
import { AliveIcon } from '@/components/ui/alive-icon'
import ExternalLinkIcon from '@/components/ui/external-link-icon'

import type { DiagramScene } from '@/extensions/excalidraw'
import { host } from '@/lib/host'
import { useEditable } from '@/lib/editable'
import { currentTheme, isLight } from '@/lib/theme'
import { CanvasButton, CanvasGrip, CanvasHead, FullScreenButton, useFullScreen } from '@/components/haligtree/canvas-block'
import { working } from '@/components/haligtree/beam'
import type { ExcalidrawElement, NonDeleted } from '@excalidraw/excalidraw/element/types'
import { Check, Pencil as PencilRuler } from '@/components/ui/icons'

const ExcalidrawCanvas = lazy(() => import('@/components/excalidraw/excalidraw-canvas'))

/**
 * Long enough that a stroke is one write, short enough to feel saved - and
 * under the 500ms the history plugin groups undo steps by. At 600 every save
 * opened its own undo step, so Ctrl-Z walked back through a drawing one
 * autosave at a time instead of stepping out of it. Now a run of drawing is
 * one step and a pause starts the next, which is how typing already behaves.
 */
const DEBOUNCE_MS = 400

/** Below this there is no room left to draw in. */
const MIN_HEIGHT = 120

/**
 * A drawing in the flow of the note: a picture of it while you read, the real
 * canvas while you draw.
 *
 * The picture is an SVG rather than a second canvas, so ten diagrams in a note
 * cost ten images and not ten editors.
 */
/** The windows that are not the capture box: the main window, a note's, a drawing's, a sticky's. */
const BOXLESS = ['view', 'note', 'drawing']

export function ExcalidrawView(props: NodeViewProps): React.JSX.Element {
  const scene = props.node.attrs.scene as DiagramScene | null
  // A drawing inserted from `/` has nothing in it yet, so it opens ready to
  // draw in. One that was saved opens as what it is.
  const [drawing, setEditing] = useState(!scene)
  // A locked note's drawing is a picture: never drawn in, and opened again as it was once unlocked.
  const editable = useEditable(props.editor)
  const editing = drawing && editable
  const [preview, setPreview] = useState<string | null>(null)
  // Open in a window of its own. The drawing lives there while it is, and this
  // block is a picture of it - double-clicking must not start a second canvas.
  const [elsewhere, setElsewhere] = useState(false)

  // The block is as wide as the column and as tall as its grip allows, a thumbnail's worth of room for anything with
  // more than four boxes in it. Full screen lifts the same canvas out of the flow to fill the window, as a graph's: the shell both canvas blocks share (canvas-block.tsx). Once it has landed, the keys
  // go to the canvas, not the note under it ("r" for a rectangle typed an "r" into the note behind), and back in the
  // note's smaller box the drawing is brought into view rather than left off to one side.
  const { full, toggle: toggleFull, box, place } = useFullScreen((isFull, element) => {
    if (isFull) element.querySelector<HTMLElement>('.excalidraw')?.focus({ preventScroll: true })
    else element.dispatchEvent(new Event('mf-refit'))
  })

  /**
   * A window of its own, and whatever comes back from it.
   *
   * The id is minted on first use rather than when the block is made, so a
   * document written before any of this still works - and a drawing pasted
   * into another note, which arrives carrying an id, is told apart from this
   * one the moment either is opened.
   */
  const openInWindow = (): void => {
    const id = (props.node.attrs.id as string | null) ?? crypto.randomUUID()
    if (!props.node.attrs.id) props.updateAttributes({ id })

    // Hand the drawing over rather than keeping a second live copy of it. The
    // pending stroke is written down first, so what the window opens on is
    // what is on screen here; then this one steps back to being a picture,
    // which is also what stops two canvases writing over each other.
    save()
    // Its picture goes too, while it is still the drawing as it stands, so
    // the window shows it on its paper while the canvas loads.
    const picture = !editing && preview ? preview : undefined
    setEditing(false)
    if (full) toggleFull()
    // The note's first line names it in the window's bar.
    host().openDrawing?.(id, held.current ?? scene, props.editor.state.doc.firstChild?.textContent.trim() || undefined, picture)
  }

  // Through a ref: the save below is deliberately stable, so it can also run
  // when the block goes away, and the props it closes over would be stale.
  const update = useRef(props.updateAttributes)
  useEffect(() => {
    update.current = props.updateAttributes
  })

  useEffect(() => {
    return host().onDrawingWindow?.((id, open) => {
      if (id === props.node.attrs.id) setElsewhere(open)
    })
  }, [props.node.attrs.id])

  useEffect(() => {
    return host().onDrawingChange?.((id, next) => {
      if (id !== props.node.attrs.id) return
      // Straight to the attributes: the window is the one being drawn in, so
      // there is nothing here to debounce or to argue with.
      update.current({ scene: next as DiagramScene })
    })
  }, [props.node.attrs.id])

  const held = useRef<DiagramScene | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const save = useCallback(() => {
    clearTimeout(timer.current)
    if (!held.current) return
    update.current({ scene: held.current })
    held.current = null
  }, [])

  const onChange = useCallback(
    (next: DiagramScene) => {
      held.current = next
      clearTimeout(timer.current)
      timer.current = setTimeout(save, DEBOUNCE_MS)
    },
    [save]
  )

  // Closing the note mid-stroke still keeps the stroke.
  useEffect(() => () => save(), [save])

  // Read off the editor state, not the `selected` prop. That prop is pushed in
  // by ProseMirror when the selection lands on or leaves the node, and on this
  // block it was arriving late and sticking on. A selector runs on every
  // transaction, so it cannot fall behind, and the same test covers a range
  // selection sweeping the block up as covers being the whole selection.
  const selected = useEditorState({
    editor: props.editor,
    selector: ({ editor }) => {
      const pos = props.getPos()
      if (typeof pos !== 'number') return false
      const { from, to } = editor.state.selection
      return from <= pos && to >= pos + props.node.nodeSize
    }
  })

  // Held in state while the grip is down, so the frame follows the pointer
  // without a transaction per pixel. The attribute is written once, on release.
  const [dragging, setDragging] = useState<number | null>(null)
  const shown = dragging ?? (props.node.attrs.height as number)

  // Light or dark, read off the page, so the picture is drawn again when the theme turns (a dark picture kept
  // light ink on a light page, and the other way round). Only a flip between the two draws it again.
  const [light, setLight] = useState(() => isLight(currentTheme()))
  useEffect(() => {
    const watch = new MutationObserver(() => setLight(isLight(currentTheme())))
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-light'] })
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    // Nothing to draw a picture of, or the real thing is on screen already.
    const elements = scene?.elements ?? []
    if (editing || !elements.length) return undefined

    let live = true
    // The beam turns while the picture is drawn, should that be slow.
    void working((async () => {
      const { exportToSvg } = await import('@excalidraw/excalidraw')
      const svg = await exportToSvg({
        elements: elements as NonDeleted<ExcalidrawElement>[],
        files: scene?.files ?? null,
        // No background, and the inversion a dark canvas draws under (only
        // then: on a light theme it turned black ink pale grey), so the
        // picture matches what was drawn.
        appState: { exportBackground: false, exportWithDarkMode: !light }
      })
      // The export sizes itself in the drawing's own units. The block has a
      // height of its own, and the viewBox keeps the drawing's shape inside it.
      // Its own size is kept for full screen, which shows it no larger.
      svg.style.setProperty('--own-width', `${svg.getAttribute('width')}px`)
      svg.removeAttribute('width')
      svg.removeAttribute('height')
      if (live) setPreview(svg.outerHTML)
    })())

    return () => {
      live = false
    }
  }, [editing, scene, light])

  // The block's own: full screen, a window of its own, and done. Full screen, they sit in the strip at the top, which
  // brings its own way back.
  const own = (
    <>
      {host().openDrawing && editable && (
        <CanvasButton label={elsewhere ? 'Bring its window forward' : 'Open in its own window'} onClick={openInWindow}>
          <AliveIcon icon={ExternalLinkIcon} size={15} />
        </CanvasButton>
      )}
      {editing && (
        <CanvasButton
          label="Finish drawing"
          tip="Done drawing"
          done
          onClick={() => {
            chime('done')
            save()
            setEditing(false)
          }}
        >
          <Check />
        </CanvasButton>
      )}
    </>
  )
  // In the capture box, full screen is the drawing's own window: the box is a panel that never resizes (AeroSpace files
  // a resizable one under one workspace), so full there filled the box and could not be made any bigger (the owner,
  // 9 Dec: "weird that I can't resize the full screen excalidraw").
  const inBox = !BOXLESS.some((one) => new URLSearchParams(window.location.search).has(one))
  const tools = (
    <>
      <FullScreenButton full={full} toggle={inBox && host().openDrawing && editable ? openInWindow : toggleFull} />
      {own}
    </>
  )

  const frame = (
    <div
      ref={box}
      className={`tiptap-excalidraw-frame mf-canvas-frame${full ? ' is-full' : ''}`}
      // Filling the window is not a height the grip set, so it is not one to
      // remember either: the block keeps the height it had underneath.
      style={full ? undefined : { height: shown }}
      role={full ? 'dialog' : undefined}
      aria-label={full ? 'Drawing' : undefined}
    >
        {full && (
          <CanvasHead kind="Drawing" note={props.editor.state.doc.firstChild?.textContent.trim() || undefined} toggle={toggleFull}>
            {(host().openDrawing && editable) || editing ? own : undefined}
          </CanvasHead>
        )}
        {editing ? (
          <div className="tiptap-excalidraw-canvas">
            <Suspense fallback={null}>
              <ExcalidrawCanvas scene={scene} onChange={onChange} end={full ? undefined : <span className="mf-canvas-tools is-docked">{tools}</span>} />
            </Suspense>
          </div>
        ) : preview ? (
          <>
            {/* Our own export, a few lines above, rather than anything the
                document carried in. */}
            <div
              className="tiptap-excalidraw-preview"
              onDoubleClick={() => !elsewhere && editable && setEditing(true)}
              dangerouslySetInnerHTML={{ __html: preview }}
            />
            {/* A finished drawing looks like a picture, and nothing about a
                picture says it can be opened. This is the only place that
                says so, and it says it on hover rather than all the time -
                a note full of drawings should read as a note. */}
            <div className="tiptap-excalidraw-hint">
              {elsewhere ? 'Open in its own window' : 'Double-click to edit'}
            </div>
          </>
        ) : (
          // Empty, and also the moment before the picture of a full one is
          // ready: either way, this is the way back to the canvas.
          <button
            type="button"
            className="tiptap-excalidraw-empty"
            onClick={() => !elsewhere && editable && setEditing(true)}
          >
            <PencilRuler />
            <span>Drawing</span>
          </button>
        )}

        {/* Drawing, these sit at the end of the canvas's own bar; looking at
            the picture, they float over it as one island. */}
        {!editing && !full && <div className="tiptap-excalidraw-tools mf-canvas-tools">{tools}</div>}
    </div>
  )

  return (
    // Its id on the page, so a window drawing it can tell the block is still here to keep what it sends.
    <NodeViewWrapper className={`tiptap-excalidraw${selected ? ' is-selected' : ''}`} data-drawing={props.node.attrs.id ?? undefined}>
      {place(frame)}
      <CanvasGrip height={shown} min={MIN_HEIGHT} onMove={setDragging} onDone={(height) => (props.updateAttributes({ height }), setDragging(null))} />
    </NodeViewWrapper>
  )
}
