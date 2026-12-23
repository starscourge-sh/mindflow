import { useSyncExternalStore } from 'react'
import { BLOCK_COLORS, type BlockColor } from '@/extensions/block-color'
import { swatch, type Rgb } from './worn'

/**
 * The card stock and the ink of everything printed (components/haligtree/print.css): for each of the theme's colours, the
 * same colour as card a museum would print a stamp on, one dark or pale ink that reads on it, and that colour deep enough
 * to be the ink on the paper of its other side. Worked out once a theme and written as one style sheet, a rule a colour
 * (`[data-stock='blue']`): a thousand cards ask nothing, and a change of theme changes the sheet, never the cards.
 */
export type Stock = { /** The ink is the pale one: a picture engraved in it is cut from its lights. */ pale: boolean }

/** A colour as lightness, strength and hue (OKLCH), as CSS writes it. */
function lch([red, green, blue]: Rgb): [number, number, number] {
  const [r, g, b] = [red, green, blue].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0515 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt)
  const a = 1.978 * l - 2.4286 * m + 0.4506 * s
  const q = 0.0259 * l + 0.7828 * m - 0.8087 * s
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, Math.hypot(a, q), ((Math.atan2(q, a) * 180) / Math.PI + 360) % 360]
}

let kept = {} as Record<BlockColor, Stock>
let sheet: HTMLStyleElement | null = null
let was = ''
const hearing = new Set<() => void>()

function work(): void {
  const { of, done } = swatch()
  const hues = BLOCK_COLORS.map((name) => [name, of(`var(--tt-color-text-${name})`)] as const)
  done()
  const said = JSON.stringify(hues)
  if (said === was) return
  was = said
  const next = {} as Record<BlockColor, Stock>
  const rules = hues.map(([name, colour]) => {
    let [l, c, h] = lch(colour)
    // A colour already dark, or a cold one, is printed with pale ink; the rest with dark. Yellow on card is ochre, or it turns to lime.
    const deep = l < 0.62
    const pale = deep || (h > 215 && h < 335)
    const sun = !deep && h > 78 && h < 125
    if (sun) [c, h] = [Math.min(c, 0.115), 80 + (h - 78) * 0.2]
    next[name] = { pale }
    const card = pale ? `oklch(${deep ? Math.min(0.53, Math.max(0.43, l)).toFixed(3) : 0.53} ${Math.min(c, 0.15).toFixed(3)} ${h.toFixed(1)})` : `oklch(${sun ? 0.75 : 0.69} ${Math.min(c, 0.135).toFixed(3)} ${h.toFixed(1)})`
    const ink = pale ? `oklch(0.97 0.012 ${h.toFixed(1)})` : `oklch(0.2 ${Math.min(c, 0.025).toFixed(3)} ${h.toFixed(1)})`
    return `[data-stock='${name}']{--st:${card};--in:${ink};--wear:${pale ? 'darken' : 'lighten'}}[data-stock='${name}'][data-paper]{--st:var(--mf-print-paper);--in:oklch(0.37 ${Math.min(c, 0.125).toFixed(3)} ${h.toFixed(1)});--wear:lighten}`
  })
  kept = next
  if (!sheet) {
    sheet = document.createElement('style')
    sheet.id = 'mf-stocks'
    document.head.append(sheet)
  }
  sheet.textContent = rules.join('\n')
  hearing.forEach((one) => one())
}

work()
new MutationObserver(work).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-light', 'data-style', 'data-paper', 'style'] })

const NONE: Stock = { pale: false }
/** What is known of one stock, told again when the theme changes it. */
export const useStock = (name: BlockColor | undefined): Stock =>
  useSyncExternalStore((told) => (hearing.add(told), () => void hearing.delete(told)), () => (name ? kept[name] : undefined) ?? NONE)
