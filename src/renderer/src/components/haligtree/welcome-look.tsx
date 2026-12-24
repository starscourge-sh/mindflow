import { motion } from 'motion/react'
import { useShelf } from '@/lib/books'
import type { Theme } from '@/lib/theme'
import { AccentSwatches, SidebarLookChoice, SidebarSideChoice, SidebarStyleChoice, ThemeTiles } from './settings-show'
import { CoverChoice } from './settings-looks'
import { BarsChoice, BookOnGround, Group, LeatherChoice, TornChoice, riseIn, set, useSettings, type RiseIn } from './welcome-yours'
import type { PageProps, PageWords } from './welcome-page'

/**
 * Page 5 of the welcome, Your look: every look choice on one page, each Settings' own choice writing the setting
 * Settings writes, beside the person's own book in small (BookMini), which wears each pick as it is made. Nothing here
 * is new: the theme tiles, accent swatches, Leather, Covers, Torn edges, the sidebar's look, side and style, and the
 * bars are the pieces Settings draws, set closer together to fit one page.
 */
export const WORDS: PageWords = { kicker: 'Make it yours', title: 'Your look.', line: 'Your theme, the accent your book wears, the sidebar and the covers. Change any of it in “Settings”, under Appearance.' }

/** The five themes the welcome offers, light first; every other is in Settings. */
const FIVE: Theme[] = ['paper', 'gruvbox', 'everforest', 'midnight', 'catppuccin']

// Settings' tiles, set as the mock-up sets them: their pictures 44px tall and closer under their group's line, so the
// whole page fits the window without scrolling (the owner: "maybe less vertical?").
const TIGHT = '[&_[data-choices]]:mt-1.5 [&_[data-theme-tiles]]:mt-1.5 [&_[data-preview]]:h-11'

export function LookPage({ still }: PageProps): React.JSX.Element {
  const settings = useSettings()
  const book = useShelf()?.books.find((one) => one.current)
  // Each part comes in after the one before; motion off, all are simply there.
  const rise = (n: number): RiseIn => riseIn(still, n)
  if (!settings) return <div data-welcome-page="look" className="flex-1" />
  return (
    <div data-welcome-page="look" className={`flex min-h-0 w-full flex-1 items-start justify-between gap-6 pr-10 pl-16 ${TIGHT}`}>
      <div className="flex w-[28.5rem] shrink-0 flex-col gap-3">
        <motion.div {...rise(0)}>
          <Group name="Theme" line="Click one to wear it."><ThemeTiles preview={false} few={FIVE} /></Group>
        </motion.div>
        {book && (
          <motion.div {...rise(1)}>
            <Group name="Accent" line="Links, ticks, the caret and what is chosen."><AccentSwatches book={book} className="mt-1 -ml-1.5" /></Group>
          </motion.div>
        )}
        <motion.div {...rise(2)}>
          <Group name="Leather" line="The dark frame wears leather, like a notebook's cover. The pages stay clean."><LeatherChoice settings={settings} /></Group>
        </motion.div>
        <motion.div {...rise(3)} className="[&_[data-cover-choice]]:-mt-1">
          <Group name="Covers" line="What a note with no picture of its own wears on its card."><CoverChoice settings={settings} set={set} three /></Group>
        </motion.div>
        <motion.div {...rise(4)}><TornChoice settings={settings} /></motion.div>
      </div>

      {/* The book, small, on its painting: as wide as the window's height leaves room for, so nothing below it scrolls. */}
      <div className="flex max-w-[min(38.75rem,calc((100vh-30rem)*1.88))] min-w-0 flex-1 flex-col gap-4">
        <motion.div {...rise(1)}><BookOnGround /></motion.div>
        <motion.div {...rise(2)} className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)] gap-[1.125rem]">
          <Group name="Look"><SidebarLookChoice settings={settings} quiet /></Group>
          <Group name="Side"><SidebarSideChoice settings={settings} set={set} /></Group>
          <Group name="Style"><SidebarStyleChoice settings={settings} set={set} /></Group>
        </motion.div>
        <motion.div {...rise(3)}>
          <Group name="Progress bars" line="How every bar that fills is drawn, from goals to Getting started."><BarsChoice settings={settings} /></Group>
        </motion.div>
      </div>
    </div>
  )
}
