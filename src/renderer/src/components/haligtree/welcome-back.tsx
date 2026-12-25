import { useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, CornerDownRight, EyeOff, FileText, Heart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Gem, Quote } from '@/components/ui/icons'
import { EASE } from '@/lib/motion'
import { cn } from '@/lib/cn'
import { GRADES } from './review-view'
import { OwnMark } from './feed-view'
import { Appear, Hand, Rise, during, useRound, type Aim } from './welcome-write'
import type { PageProps, PageWords } from './welcome-page'

/** Page 3 of the welcome: the card made on page 2 comes back in Review, the gem in the Feed. */
export const WORDS: PageWords = { kicker: 'Coming back', title: 'It comes back to you.', line: 'Cards come back in Review until you know them. Gems come back in the Feed, weeks later.' }

/** When each grade would bring the card back, as Review says it under the grade. */
const BACK_IN = ['in 10 min', 'in 2 days', 'in 9 days', 'in 3 weeks']
/** The Feed's three reactions, as feed-view.tsx REACTIONS has them. */
const REACTIONS = [{ label: 'Like', icon: Heart }, { label: 'Use this', icon: CornerDownRight }, { label: 'Less of this', icon: EyeOff }] as const
/** One round: the card comes due, its answer is shown, Good; then the gem comes back in the Feed and is liked. */
const BEATS = [300, 1000, 2100, 2250, 2300, 2600, 2750, 3700, 3950, 4200, 4600, 5000, 6400, 7400, 7550, 7600, 8200]

export function BackPage({ still }: PageProps): React.JSX.Element {
  const t = useRound(still, BEATS)
  const root = useRef<HTMLDivElement>(null)
  const show = useRef<HTMLButtonElement>(null)
  const good = useRef<HTMLButtonElement>(null)
  const like = useRef<HTMLButtonElement>(null)
  const shown = during(t, 2300)
  const graded = during(t, 3700)
  const liked = during(t, 7400)
  const back = during(t, 5000)
  const aim: Aim | null =
    during(t, 1000, 2750) ? { key: 'show', at: show, x: 0.5, y: 0.6, ms: 1000 }
    : during(t, 2750, 4600) ? { key: 'good', at: good, x: 0.55, y: 0.6, ms: 850 }
    : during(t, 6400, 8200) ? { key: 'like', at: like, x: 0.5, y: 0.6, ms: 900 }
    : null
  return (
    <div ref={root} data-welcome-page="back" data-welcome-p23="" className="relative grid h-full w-full grid-cols-[minmax(0,500fr)_minmax(0,504fr)] items-start gap-12">
      <Rise still={still} delay={0.12}>
        <h3 className="mb-2.5 flex items-baseline gap-2 text-meta font-semibold text-muted-foreground"><span className="text-[0.9375rem] text-foreground">Review</span>3 due today</h3>
        <Appear on={during(t, 300)} rise={10}>
          {/* The study card as Review draws it, cut square, with the rest of the deck under it: the question, then
              “Show the answer” on the card, and in its place the answer and the four grades, all on the card. */}
          <div data-welcome-deck className="relative isolate mr-[6px] mb-[8px]">
            {[2, 1].map((n) => <span key={n} aria-hidden data-welcome-deck-card className="absolute inset-0" style={{ '--n': n } as React.CSSProperties} />)}
            <div data-finish-face className="relative border px-[30px] pt-7 pb-[26px]">
              <h2 className="font-heading text-title font-semibold tracking-[-0.018em] text-balance text-foreground">Why does Victor refuse to name him?</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">From <span className="text-foreground">“Why Victor never names the creature”</span></p>
              <div className="mt-4 mb-3.5 h-px bg-border" />
              {/* The answer's room is kept from the start, so the card never grows as it is shown. */}
              <div className="relative min-h-12">
                <motion.span className="absolute top-0 left-0" initial={false} animate={{ opacity: shown ? 0 : 1 }} transition={{ duration: 0.2, ease: EASE }}>
                  <Button ref={show} variant="outline" tabIndex={-1} className={cn('pointer-events-none', during(t, 2100, 2300) && 'scale-[0.97]')}>Show the answer</Button>
                </motion.span>
                <motion.p className="text-body leading-relaxed text-foreground" initial={false} animate={{ opacity: shown ? 1 : 0, y: shown ? 0 : 4 }} transition={{ duration: 0.35, ease: EASE }}>
                  A name would make him a person, and Victor cannot bear to have made one.
                </motion.p>
              </div>
              <motion.div className="mt-4 grid grid-cols-4 gap-2" initial={false} animate={{ opacity: during(t, 2600) ? 1 : 0, y: during(t, 2600) ? 0 : 4 }} transition={{ duration: 0.35, ease: EASE }}>
                {GRADES.map(({ grade, label, tone }) => (
                  <button key={grade} ref={grade === 3 ? good : undefined} type="button" tabIndex={-1} style={{ '--tone': tone } as React.CSSProperties}
                    data-suggested={(grade === 3 && graded) || undefined}
                    className={cn('pointer-events-none relative flex min-h-12 w-full min-w-0 flex-col items-center justify-center rounded-md border px-2 py-1.5 text-control transition-[background-color,border-color,scale] duration-150 data-[suggested]:border-[color-mix(in_srgb,var(--tone)_60%,var(--border))] data-[suggested]:bg-[color-mix(in_srgb,var(--tone)_10%,transparent)]', grade === 3 && during(t, 3700, 3950) && 'scale-[0.97]')}>
                    <span className="font-semibold" style={{ color: tone }}>{label}</span>
                    <span className="max-w-full truncate text-xs text-muted-foreground tabular-nums">{BACK_IN[grade - 1]}</span>
                  </button>
                ))}
              </motion.div>
            </div>
          </div>
          {/* Under the card, once it is graded: when it comes back. */}
          <Appear on={during(t, 4200)} className="mt-5">
            <p className="flex items-start gap-2 text-body text-foreground"><Check className="mt-0.5 size-4 shrink-0 text-(--tt-color-text-green)" />Good. It comes back in 9 days, and less often each time you know it.</p>
          </Appear>
        </Appear>
      </Rise>
      <Rise still={still} delay={0.2}>
        <h3 className="mb-2.5 flex items-baseline gap-2 text-meta font-semibold text-muted-foreground"><span className="text-[0.9375rem] text-foreground">The Feed</span>your own notes, a few at a time</h3>
        {/* Two posts of the Feed, drawn as feed-view.tsx's Post draws them: the gem kept on page 2, back after three weeks, over an older one. */}
        <ul data-welcome-island className="px-[18px] pt-4 pb-1">
          {/* Until the gem comes back, the older post is the Feed's first: the gem comes in on top and it glides down,
              as a new post does in the Feed, never a blank space kept waiting over it. */}
          <AnimatePresence initial={false}>
          {back && (
          <motion.li key="gem" layout className="flex gap-3 border-b pb-4" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.3, ease: EASE } }} transition={{ duration: 0.6, ease: EASE }}>
            <div className="flex w-9 shrink-0 flex-col items-center"><OwnMark icon={Gem} /></div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Head kind="Gem" made="4 Dec" why="back after 3 weeks" />
              <p className="text-body font-semibold text-foreground">“A name would make him a person”</p>
              <p className="flex min-w-0 items-center gap-1.5 text-control text-muted-foreground"><FileText className="size-3.5 shrink-0" /><span className="truncate">Why Victor never names the creature</span></p>
              <p className="text-control text-muted-foreground">#frankenstein</p>
              <div data-welcome-reactions className="-ml-2 flex items-center gap-1 whitespace-nowrap text-muted-foreground">
                {REACTIONS.map(({ label, icon: Icon }) => {
                  const lit = label === 'Like' && liked
                  return (
                    <button key={label} ref={label === 'Like' ? like : undefined} type="button" tabIndex={-1}
                      className={cn('pointer-events-none flex h-7 items-center gap-1.5 rounded-md px-2 text-control transition-[color,scale] duration-150', lit && 'text-[var(--tt-color-text-red)]', label === 'Like' && during(t, 7400, 7550) && 'scale-[0.94]')}>
                      <Icon className="size-4 shrink-0" fill={lit ? 'currentColor' : 'none'} /> {label}
                    </button>
                  )
                })}
                <motion.span className="ml-auto text-control text-(--mf-muted-strong)" initial={false} animate={{ opacity: during(t, 7600) ? 1 : 0 }} transition={{ duration: 0.3, ease: EASE }}>It comes back sooner</motion.span>
              </div>
            </div>
          </motion.li>
          )}
          </AnimatePresence>
          <motion.li layout transition={{ duration: 0.6, ease: EASE }} className={cn('flex gap-3 opacity-55', back ? 'py-4' : 'pb-4')}>
            <div className="flex w-9 shrink-0 flex-col items-center"><OwnMark icon={Quote} tint="var(--tt-color-text-purple)" /></div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Head kind="Quote" made="25 Dec 2025" why="a year ago today" />
              <figure className="rounded-lg border bg-accent/25 px-4 py-3">
                <blockquote className="font-serif text-reading text-foreground">“Be still, my heart. You have endured worse than this.”</blockquote>
              </figure>
            </div>
          </motion.li>
        </ul>
      </Rise>
      {!still && <Hand root={root} aim={aim} press={during(t, 2100, 2250) || during(t, 3700, 3950) || during(t, 7400, 7550)} />}
    </div>
  )
}

/** A post's one header line: what it is, when it was made, and why it is here now. */
function Head({ kind, made, why }: { kind: string; made: string; why: string }): React.JSX.Element {
  return (
    <p className="flex min-w-0 items-baseline gap-1.5 text-control">
      <span className="shrink-0 font-semibold text-foreground">{kind}</span>
      <span aria-hidden className="shrink-0 text-muted-foreground">·</span>
      <span className="shrink-0 text-muted-foreground tabular-nums">{made}</span>
      <span aria-hidden className="shrink-0 text-muted-foreground">·</span>
      <span className="truncate text-muted-foreground">{why}</span>
    </p>
  )
}
