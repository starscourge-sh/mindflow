import { useEffect } from 'react'
import '@fontsource/opendyslexic/400.css'
import '@fontsource/opendyslexic/700.css'

// From their own files rather than the editor's index, which would pull the
// whole editor into everything that reads the settings.
import { setCues, type EditorCue } from '@/lib/cues'
import { setCalc } from '@/extensions/calc'
import { setTypePause } from '@/extensions/type-pause'
import { setFoldHeadings } from '@/extensions/heading-fold'
import { setLineNumbers } from '@/extensions/line-numbers'
import { useVim } from '@/lib/vim'
import { setDatesLit } from '@/extensions/date-words'
import { setSlashFiles } from '@/lib/slash-rank'
import { setTagSource } from '@/extensions/note-link'
import { chime, step, type Cue } from './sound'
import { APP_SIZES, appSizeOf, haligtree, type Settings } from './haligtree'

/**
 * What the editor's moments sound like here. Stepping through matches or the
 * outline walks up the scale, so where you are can be heard.
 */
const CUES: Record<EditorCue, Cue | 'step'> = {
  find: 'search',
  'find-close': 'fold',
  'find-step': 'step',
  'find-miss': 'nope',
  replace: 'noted',
  'replace-all': 'resolve',
  outline: 'slide',
  'outline-close': 'fold',
  'outline-step': 'step',
  heading: 'page',
  math: 'settled',
  // The same as the box's source drawer, which is a sheet.
  source: 'slide',
  'source-close': 'fold',
  fold: 'tuck',
  unfold: 'untuck',
  play: 'on',
  pause: 'off',
  'media-start': 'unshelve',
  'media-end': 'settled',
  'media-replay': 'rewind',
  'media-speed': 'step',
  'media-window': 'window',
  'media-window-close': 'fold',
  'collect-start': 'on',
  'collect-stop': 'off',
  'collect-item': 'noted'
}

/** The fonts a note can be written in, besides any the Mac has. */
export const NOTE_FONTS: { id: string; label: string; family: string; /** A face whose small letters are short for its size, as a ratio of x-height to size to set it at as a heading (CSS
  font-size-adjust): Instrument Serif's are short, so a third-rank heading in it read smaller than the words under it
  in a font with tall ones ("The end" under monospace text, 13 Dec). */ adjust?: number }[] = [
  { id: 'default', label: 'Fraunces', family: '"Fraunces Variable", Georgia, serif' },
  { id: 'system', label: 'System', family: '-apple-system, BlinkMacSystemFont, system-ui, sans-serif' },
  { id: 'serif', label: 'New York', family: '"New York", ui-serif, Georgia, serif' },
  // Dia's display serif is Exposure, sold under licence only; Instrument Serif (OFL) is its open look-alike.
  { id: 'instrument', label: 'Instrument Serif', family: '"Instrument Serif", "New York", Georgia, serif', adjust: 0.52 },
  { id: 'mono', label: 'Monospace', family: 'ui-monospace, "SF Mono", Menlo, monospace' },
  { id: 'comic', label: 'Comic Sans', family: '"Comic Sans MS", "Comic Sans", cursive' },
  { id: 'dyslexic', label: 'OpenDyslexic', family: '"OpenDyslexic", sans-serif' }
]

/** A font setting as CSS: one of ours, or a family the Mac has by that name. */
export const familyOf = (font: string): string =>
  NOTE_FONTS.find((one) => one.id === font)?.family ?? `"${font.replace(/"/g, '')}", system-ui, sans-serif`

/** The sizes ⌘+ and ⌘− step through. */
export const TEXT_SIZES = [0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6]

/** The Mac's own fonts, by family, where the system lets the page ask. */
export async function systemFonts(): Promise<string[]> {
  try {
    const query = (window as unknown as { queryLocalFonts?: () => Promise<{ family: string }[]> }).queryLocalFonts
    const fonts = (await query?.()) ?? []
    return [...new Set(fonts.map((font) => font.family))].sort((a, b) => a.localeCompare(b))
  } catch {
    return []
  }
}

const FONTS = 'haligtree:fonts'
type Fonts = Record<'--mf-font' | '--mf-app-font' | '--mf-heading-font' | '--mf-heading-adjust' | '--mf-text-scale', string | null>

/**
 * The fonts and text size on the page, and kept for the next window: each window wears the last ones before its
 * first paint (`wearSavedFonts`, main.tsx), as it does the theme, so its words are never drawn in one font and then
 * another once the settings are read (the focus bubble's line moved as its font changed under it).
 */
function wearFonts(fonts: Fonts, keep = false): void {
  const root = document.documentElement.style
  for (const [name, value] of Object.entries(fonts)) {
    if (value === null) root.removeProperty(name)
    else root.setProperty(name, value)
  }
  // OpenDyslexic, a reading aid, wins over any hand a note's words are written in (haligtree-editor.scss, .mf-hand).
  document.documentElement.toggleAttribute("data-reading-font", /OpenDyslexic/.test(fonts["--mf-font"] ?? ""))
  if (keep) localStorage.setItem(FONTS, JSON.stringify(fonts))
}

export function wearSavedFonts(): void {
  try {
    const kept = localStorage.getItem(FONTS)
    if (kept) wearFonts(JSON.parse(kept) as Fonts)
  } catch {
    // None kept yet: the settings bring them.
  }
}

/**
 * The editor's settings, applied for every editor in this window: its sounds,
 * math as you type, the font and the text size, and ⌘+ ⌘− ⌘0 to change it.
 */
export function useEditorSetup(settings: Settings | null): void {
  const vim = useVim()
  useEffect(() => setCues((cue, n) => (CUES[cue] === 'step' ? step(n ?? 0) : chime(CUES[cue] as Cue))), [])
  // The `#` menu offers the tags already in use here. Reading them scans every
  // note, so they are kept between openings and read again only once
  // something has changed, and not more than every half minute while you type.
  useEffect(() => {
    let tags: ReturnType<typeof haligtree.tags> | null = null
    let stale = false
    let at = 0
    const stop = window.api.captures.onChange(() => (stale = true))
    setTagSource(() => {
      if (!tags || (stale && Date.now() - at > 30_000)) {
        tags = haligtree.tags()
        stale = false
        at = Date.now()
      }
      return tags
    })
    return stop
  }, [])

  useEffect(() => {
    if (!settings) return
    setCalc(settings.calc)
    setTypePause(settings.typePause !== false)
    setFoldHeadings(settings.foldHeadings !== false)
    // “Relative” follows Vim keys until it is set (main, DEFAULTS).
    setLineNumbers(settings.lineNumbers !== false, settings.relativeLineNumbers ?? vim)
    setDatesLit(settings.datesLit !== false)
    setSlashFiles(settings.slashFiles === true)
    wearFonts({
      '--mf-font': familyOf(settings.noteFont),
      // The menus, lists and labels too, unless the font is for notes only. The serif is the
      // notes' own: the app's labels stay in their sans beside it.
      '--mf-app-font': settings.fontNotesOnly ? null : familyOf(settings.noteFont === 'default' ? 'system' : settings.noteFont),
      // Headings, in notes and on the app's own pages, in theirs when one is chosen.
      '--mf-heading-font': !settings.headingFont || settings.headingFont === 'same' ? null : familyOf(settings.headingFont),
      '--mf-heading-adjust': String(NOTE_FONTS.find((one) => one.id === settings.headingFont)?.adjust ?? '') || null,
      '--mf-text-scale': String(settings.textSize)
    }, true)
  }, [settings?.calc, settings?.typePause, settings?.foldHeadings, settings?.lineNumbers, settings?.relativeLineNumbers, vim, settings?.datesLit, settings?.slashFiles, settings?.noteFont, settings?.fontNotesOnly, settings?.headingFont, settings?.textSize]) // eslint-disable-line react-hooks/exhaustive-deps

  // ⌘+ and ⌘− grow and shrink the whole app, in every window, and ⌘0 puts it
  // back; ⌥⌘+ and ⌥⌘− do the same for the words in notes alone. Taken before
  // Chromium's own page zoom, which is off (main) and never saved.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!event.metaKey || event.ctrlKey || !settings || event.defaultPrevented) return
      // By the key's place, not its letter: with ⌥ held, = types ≠ and − types –.
      const way = event.code === 'Equal' || event.code === 'NumpadAdd' ? 1 : event.code === 'Minus' || event.code === 'NumpadSubtract' ? -1 : event.code === 'Digit0' || event.code === 'Numpad0' ? 0 : null
      if (way === null || event.defaultPrevented) return
      if (event.altKey) {
        // ⌥⌘0 is a math block in a note, so the text size has no reset key: Settings puts it back.
        if (way === 0) return
        event.preventDefault()
        return stepTextSize(settings, way)
      }
      // The drawing window keeps ⌘+ ⌘− ⌘0 for its own zoom.
      if (new URLSearchParams(window.location.search).has('drawing')) return
      event.preventDefault()
      stepAppSize(settings, way)
    }
    // The View menu's Bigger, Smaller and Actual Size, clicked rather than pressed (preload).
    const onMenu = (event: Event): void => void (settings && stepAppSize(settings, (event as CustomEvent<1 | -1 | 0>).detail))
    window.addEventListener('keydown', onKey)
    window.addEventListener('haligtree:app-size', onMenu)
    return () => (window.removeEventListener('keydown', onKey), window.removeEventListener('haligtree:app-size', onMenu))
  }, [settings])
}

/** The text size in notes a step bigger (1) or smaller (−1), as ⌥⌘+ and ⌥⌘− do. */
function stepTextSize(settings: Settings, way: 1 | -1): void {
  const now = asked('text', settings.textSize)
  const at = TEXT_SIZES.indexOf(TEXT_SIZES.reduce((near, size) => (Math.abs(size - now) < Math.abs(near - now) ? size : near)))
  const size = TEXT_SIZES[Math.max(0, Math.min(TEXT_SIZES.length - 1, at + way))]
  if (size === now) return chime('nope')
  ask('text', size)
  step(TEXT_SIZES.indexOf(size))
  void haligtree.setSettings({ textSize: size })
  said(`Text size ${Math.round(size * 100)}%`)
}

/** The whole app a step bigger (1), smaller (−1) or back to 100% (0), as ⌘+, ⌘− and ⌘0 do, and the View menu. */
function stepAppSize(settings: Settings, way: 1 | -1 | 0): void {
  const now = asked('app', appSizeOf(settings))
  const at = APP_SIZES.indexOf(APP_SIZES.reduce((near, size) => (Math.abs(size - now) < Math.abs(near - now) ? size : near)))
  const size = way === 0 ? 100 : APP_SIZES[Math.max(0, Math.min(APP_SIZES.length - 1, at + way))]
  if (size === now) return chime('nope')
  ask('app', size)
  step(APP_SIZES.indexOf(size) - APP_SIZES.indexOf(100))
  void haligtree.setSettings({ interfaceSize: size })
  said(`Text and controls ${size}%`)
}

/**
 * The size last asked for, for a moment: keys pressed quickly arrive before
 * the save before them has come back, and each would step from the old size.
 */
const lastAsked: Record<'app' | 'text', { size: number; at: number } | null> = { app: null, text: null }
const asked = (which: 'app' | 'text', saved: number): number => {
  const last = lastAsked[which]
  return last && Date.now() - last.at < 1500 ? last.size : saved
}
const ask = (which: 'app' | 'text', size: number): void => void (lastAsked[which] = { size, at: Date.now() })

/** A short note of the new size, the app's own toast (said this way, as ui.tsx imports this file's neighbours). */
function said(text: string): void {
  window.dispatchEvent(new CustomEvent('haligtree:toast', { detail: { text, tone: 'info' } }))
}
