import { useLayoutEffect, useRef, type CSSProperties } from 'react'

/**
 * A painting's stand-in: its own colours, a dozen across (main/scenery.ts `Scene.blur`), drawn into a canvas before the
 * box's first paint and spread soft over the box, so a banner never shows a bare box while its painting decodes. The
 * painting then fades in over it. Cropped as the painting is (`object-cover`, the same `objectPosition`), so its sky
 * sits where the painting's sky will.
 */
export function SceneBlur({ blur, className = '', style }: { blur: string; className?: string; style?: CSSProperties }): React.JSX.Element | null {
  const canvas = useRef<HTMLCanvasElement>(null)
  const size = /^(\d+)x(\d+):/.exec(blur)
  // Drawn before the first paint: a layout effect runs before the browser draws the frame.
  useLayoutEffect(() => {
    const el = canvas.current
    const context = el?.getContext('2d')
    if (!el || !context || !size) return
    const [w, h] = [Number(size[1]), Number(size[2])]
    const raw = atob(blur.slice(size[0].length))
    const pixels = context.createImageData(w, h)
    for (let i = 0, o = 0; i + 2 < raw.length && o < pixels.data.length; i += 3, o += 4) {
      pixels.data[o] = raw.charCodeAt(i)
      pixels.data[o + 1] = raw.charCodeAt(i + 1)
      pixels.data[o + 2] = raw.charCodeAt(i + 2)
      pixels.data[o + 3] = 255
    }
    context.putImageData(pixels, 0, 0)
  }, [blur]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!size) return null
  return (
    // Stretched smooth by the browser, then softened further; scaled a touch so the soft edge stays outside the box.
    <canvas ref={canvas} aria-hidden data-scene-blur width={Number(size[1])} height={Number(size[2])}
      className={`pointer-events-none absolute inset-0 size-full scale-110 object-cover blur-xl ${className}`} style={style} />
  )
}
