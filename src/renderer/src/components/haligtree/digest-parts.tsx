import { memo, useEffect, useRef, useState, type ReactNode } from 'react'
import { Smile } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Sun } from '@/components/ui/icons'
import { kindOf } from '@/components/capture-kinds/capture-kind-picker'
import { openLooks } from '@/components/image/image-look'
import { pdfFocus } from '@/components/pdf/pdf-reader'
import { watchInView } from '@/lib/in-view'
import { andList, against, BY, begunSays, cap, columnsOf, dayIn, datesOf, ends, exampleOf, hourLong, KIND_SAYS, leftOut, NEXT_SAYS, nothingSince, NOW, percent, PRIVATE, running, thenHead, thenOf, timeIn } from '@/lib/report-words'
import { small } from '@/lib/small-picture'
import { chime } from '@/lib/sound'
import { CURIOUS_LEAST, type Counted, type Report } from '../../../../main/report-shape'
import { dated, dayjs, dayKey, hourMark, hourWords, num, plural } from '../../../../main/dates'
import { LIFTS, WEIGHS } from '../../../../main/feeling-words'
import { Avatar } from './avatar'
import { BookRing, Bars, Donut, HourBars, Slope, Web } from './digest-charts'
import { LAND_LEAST, WordsLandscape, type WordLit } from './digest-land'
import { nextOf, useNextTarget, useQuietGoals } from './digest-next'
import { Box, Count, Figure, KindIcon, Marks, mineSays, Note, Notes, Opens, Pair, Row, Sources, Table, Total, TwoLines, WentTo, type Head } from './digest-rows'
import { GIVE_UP } from './goals-view'
import { HoldButton } from './hold-button'
import { SiteIcon } from './site-block-field'
import { TagIcon } from './tag-icon'
import { Fades, SectionHead } from './ui'
import { weekChoices, WeekChart } from './week-chart'

/**
 * The parts of the digest's page (digest-page.tsx), in the order of the drawing the owner agreed: each a heading, and
 * boxes of rows with their charts beside them, never in their place. Every number is the report's (main/report-shape.ts).
 * A box with nothing in it is not drawn, and a part with no boxes is not there at all.
 */

export type Paint = 'theme' | 'one' | 'none'
export type Part = { title: string; body: ReactNode; /** Something for you to do, which a printed page leaves out. */ asks?: true }
const sum = (list: number[]): number => list.reduce((all, n) => all + n, 0)
const inline = (icon: React.ElementType): React.JSX.Element => { const One = icon; return <One aria-hidden className="mf-dg-icon" /> }
/** A drawing in a table's own line, before its words. */
const Cell = ({ icon, children, sub }: { icon?: ReactNode; children: ReactNode; sub?: string }): React.JSX.Element => <div className="mf-dg-cell">{icon}<span>{children}{sub && <small>{sub}</small>}</span></div>
const on = (r: Report, day: string): string => (r.period === 'week' ? `on ${dayjs(day).format('dddd')}` : `on ${dated(day, 'D MMMM')}`)

/** Drawn only as it nears the window, in a box as tall as it will be, so nothing under it moves: the two drawings that are worked out as they are made. */
function Near({ height, children }: { height: string; children: ReactNode }): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => (near ? undefined : watchInView(box.current!, (seen) => seen && setNear(true), { ahead: '600px' })), [near])
  return <div ref={box} style={near ? undefined : { minHeight: height }}>{near && children}</div>
}

function Wrote({ r, heads, paint }: { r: Report; heads: string[]; paint: Paint }): React.JSX.Element {
  const [lit, setLit] = useState<WordLit>({ at: -1, held: false })
  const [land, setLand] = useState(() => 'WebGL2RenderingContext' in window)
  const { rows, rest, gone } = r.on
  const quick = rest && rest.notes > 0
  return (
    <>
      {r.words.n > 0 && <Box title={BY[r.period]} fact={datesOf(r)}><Total r={r} heads={heads} name="Words you wrote" why={`Typed or spoken by you, in any note, quick capture or Journal page. ${leftOut(r.from)}`} of={r.words} small={r.period === 'year' ? (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : num(n)) : num} /></Box>}
      {land && r.used.words.length >= LAND_LEAST && (
        <Box title="Your words, laid out like a landscape" fact={`The ${num(r.used.words.length)} you used most`}>
          <Near height="28rem"><WordsLandscape used={r.used} now={NOW[r.period]} paint={paint} lit={lit} onLit={setLit} onGone={() => setLand(false)} /></Near>
        </Box>
      )}
      <Pair>
        {rows.length > 0 && (
          <Box title="Which notes those words are in">
            {rows.map((one) => one.journal
              ? <Row key="journal" icon={inline(Sun)} name="Journal" what={plural(one.days, 'day')} value={num(one.words)} />
              : <Row key={one.id} icon={<KindIcon kind="note" />} name={one.name === null ? PRIVATE : <TwoLines text={one.name || 'A note with no words'} />} what={one.begun ? begunSays(r, one.begun) : undefined} value={num(one.words)} opens={one.id ? { type: 'capture', id: one.id } : undefined} />)}
            {quick && <Row icon={Marks.more} name={plural(rest.notes, 'other note')} value={num(rest.words)} />}
            {gone > 0 && <Row icon={Marks.more} name="Notes you have since deleted" value={num(gone)} />}
            <Note>The notes you wrote most in {NOW[r.period]}. They add up to the {num(r.words.n)} above.</Note>
          </Box>
        )}
        {r.used.words.length > 0 && (
          <Box title="The words you used most" fact="Times you wrote it" className="mf-dg-mapped">
            {r.used.words.map((one, i) => (
              <div key={one.word} data-lit={lit.at === i ? (lit.held ? 'held' : 'on') : undefined} onPointerEnter={() => !lit.held && setLit({ at: i, held: false })} onPointerLeave={() => !lit.held && setLit({ at: -1, held: false })}>
                <Row icon={inline(kindOf('word').icon)} name={<span className="private-text">{one.word}</span>} value={num(one.n)} />
              </div>
            ))}
            <Note>Common words like “the” and “with” are left out.{r.used.since ? ` Counted since ${dated(r.used.since, 'D MMMM')}.` : ''}</Note>
          </Box>
        )}
      </Pair>
    </>
  )
}

const STEP = ['low', 'a bit down', 'even', 'good', 'bright']
function Journal({ r, of, heads }: { r: Report; of: NonNullable<Report['journal']>; heads: string[] }): React.JSX.Element {
  const { felt, feelings, returning, lastYear, days } = of
  const place = felt && (Math.abs(felt.mean - Math.round(felt.mean)) < 0.05 ? STEP[Math.round(felt.mean) - 1] : `between ${STEP[Math.floor(felt.mean) - 1]} and ${STEP[Math.floor(felt.mean)]}`)
  const counted = days === 1 ? 'the one day you wrote in your Journal' : felt?.of === days ? `the ${num(days)} days you wrote in your Journal` : `${num(felt?.of ?? 0)} of the ${num(days)} days you wrote in your Journal`
  return (
    <>
      {felt && (
        <Box title={BY[r.period]} fact="A guess, called sentiment analysis">
          <Count r={r} heads={heads} name="How the days felt" why={`1 is low, 2 a bit down, 3 even, 4 good, 5 bright. ${felt.mean.toFixed(1)} is ${place}, over ${counted}.`} value={felt.mean.toFixed(1)}
            under={r.first ? '' : felt.before === null ? `None ${thenOf(r)}` : `${felt.before.toFixed(1)} ${thenOf(r)}`} cells={felt.by.map((n) => (n === null ? '' : Number.isInteger(n) && r.period === 'week' ? num(n) : n.toFixed(1)))} />
          <Note>{felt.by.includes(null) ? `A dot is a ${{ week: 'day', month: 'week', year: 'month' }[r.period]} with no Journal page. It isn’t counted as a low one. ` : ''}Your Mac reads each page and guesses how the day felt from your words. It can be wrong, and you can change any day yourself. Nothing leaves your Mac.</Note>
        </Box>
      )}
      <Pair>
        {feelings.length > 0 && (
          <Box title="Feelings you wrote about" fact="Sentences with the word">
            {feelings.map((one) => <Row key={one.word} icon={inline(Smile)} name={<span className="private-text">{one.word}</span>} what={<span className="private-text">“{one.line}”</span>} value={num(one.n)} />)}
            <Note>The app looks for {num(LIFTS.length + WEIGHS.length)} set words, like these. Any other word is missed.</Note>
          </Box>
        )}
        {returning.length > 0 && (
          <Box title="Words that keep coming back" fact="Weeks it was in">
            {returning.map((one) => <Row key={one.word} icon={inline(kindOf('word').icon)} name={<span className="private-text">{one.word}</span>} what={<span className="private-text">“{one.line}”</span>} value={num(one.weeks)} />)}
            <Note>A word needs three different weeks to be listed.</Note>
          </Box>
        )}
      </Pair>
      {lastYear && (
        <Box title="This time last year">
          <Row name="Days you wrote in your Journal" value={num(lastYear.now.days)} under={`${num(lastYear.then.days)} ${{ week: `in the same week of ${dayjs(r.from).year() - 1}`, month: `in ${dayjs(r.from).subtract(1, 'year').format('MMMM YYYY')}`, year: `in ${dayjs(r.from).year() - 1}` }[r.period]}`} />
          <Row name="Words a day, on those days" value={num(lastYear.now.words)} under={`${num(lastYear.then.words)} back then`} />
          <Row name={<span className="private-text">“{lastYear.line}”</span>} what={`You wrote this on ${dayjs(lastYear.day).format('D MMMM YYYY')}`} />
        </Box>
      )}
    </>
  )
}

/** Every kind of note in a table of its days: the first row, all of them together. */
function KindTable({ r, heads }: { r: Report; heads: string[] }): React.JSX.Element {
  const row = (key: string, name: ReactNode, of: Counted, all = false): React.JSX.Element => (
    <tr key={key} data-all={all || undefined}><td>{name}</td>{of.by.map((n, i) => <td key={heads[i]} data-day>{n ? num(n) : '·'}</td>)}<td><b>{num(of.n)}</b></td>{!r.first && <td data-soft>{of.before ? num(of.before) : '·'}</td>}</tr>
  )
  const columns: Head[] = ['', ...heads.map((text) => ({ text, day: true })), 'Total', ...(r.first ? [] : [thenHead(r)])]
  return (
    <Table className={`mf-dg-kinds ${heads.length > 7 ? 'mf-dg-tight' : ''}`} heads={columns}>
      {row('all', 'All new notes', r.added, true)}
      {r.kinds.filter((one) => one.n || one.before).map((one) => row(one.kind, <Cell icon={<KindIcon kind={one.kind} />} sub={KIND_SAYS[one.kind].what}>{KIND_SAYS[one.kind].name}</Cell>, one))}
    </Table>
  )
}
/** A part of a ring in ink, from the first kind's strength down. */
const SHADES = [92, 70, 54, 42, 32, 24]
function Added({ r, heads }: { r: Report; heads: string[] }): React.JSX.Element {
  const { sources } = r.came
  const kinds = r.kinds.map((one, i) => ({ ...one, hue: i + 1 })).filter((one) => one.n)
  return (
    <>
      <p className="mf-dg-say">{exampleOf(r)}</p>
      <Box title={BY[r.period]} fact="On the day you added each one"><KindTable r={r} heads={heads} /></Box>
      {kinds.length > 1 && (
        <Box title={`Your ${num(r.added.n)} new notes, by kind`} fact="Press one to leave it out">
          <Donut side total="new notes" parts={kinds.map((one, i) => ({ id: one.kind, name: KIND_SAYS[one.kind].name, count: one.n, hue: one.hue, shade: SHADES[i], icon: <KindIcon kind={one.kind} /> }))} />
          <Note>The same notes as in the table above. The longer its part of the ring, the bigger its share.</Note>
        </Box>
      )}
      <Pair>
        <Box title={r.added.n === 1 ? 'Where your one new note came from' : `Where your ${num(r.added.n)} new notes came from`}>
          <Sources of={r.came} mine={mineSays(r)} />
          {sources.n > 0 && <Note>{!sources.fresh ? 'You had saved from all of these sources before.' : sources.n === 1 ? 'This source is new: you had never saved anything from it before.' : `${num(sources.fresh)} of the ${num(sources.n)} sources ${sources.fresh === 1 ? 'is' : 'are'} new: you had never saved anything from ${sources.fresh === 1 ? 'it' : 'them'} before.`}</Note>}
        </Box>
        {r.tags.top.length > 0 && (
          <div>
            <Box title="The tags you used most" fact={`Out of ${plural(r.added.n, 'new note')}`}>
              {r.tags.top.map((one) => <Row key={one.name} icon={<TagIcon tag={one.name} className="mf-dg-icon" />} name={<span className="private-text">{one.name}</span>} value={num(one.n)} />)}
              <Note>A note can have more than one tag. {r.tags.untagged ? `${plural(r.tags.untagged, 'has', 'have')} none.` : 'Every one has a tag.'}</Note>
            </Box>
            {r.tags.pair && (
              <Box title="Two tags that go together">
                <Row icon={<TagIcon tag={r.tags.pair.a} className="mf-dg-icon" />} name={<span className="private-text">{r.tags.pair.a} and {r.tags.pair.b}</span>} what="How many times a note with one links to a note with the other" value={num(r.tags.pair.n)} />
              </Box>
            )}
          </div>
        )}
      </Pair>
      {r.people.rows.length > 0 && (
        <Box title="People you quoted" fact={`Who said the ${plural(r.kinds.find((one) => one.kind === 'quote')!.n, 'quote')} you added`} className="mf-dg-people">
          {r.people.rows.map((one) => <Row key={one.name} icon={<Avatar name={one.name} size={36} />} name={one.name} what={one.fresh ? 'First time' : 'Quoted before'} value={num(one.n)} opens={{ type: 'person', id: one.name }} />)}
          {r.people.rest && <Row icon={<span className="mf-dg-gap">{Marks.more}</span>} name={plural(r.people.rest.people, 'other')} value={num(r.people.rest.n)} />}
          {r.people.unnamed > 0 && <Row icon={<span className="mf-dg-gap">{Marks.more}</span>} name="Nobody named" what="No name is kept with them, or they are private" value={num(r.people.unnamed)} />}
        </Box>
      )}
      {r.pictures && r.pictures.newest.length > 0 && <Pictures r={r} of={r.pictures} />}
    </>
  )
}
function Pictures({ r, of }: { r: Report; of: NonNullable<Report['pictures']> }): React.JSX.Element {
  const more = of.n - of.newest.length
  const look = (at: number, from: HTMLElement): void => {
    chime('look')
    const tiles = [...from.closest('.mf-dg-pics')!.querySelectorAll('img')]
    void openLooks(of.newest.map((one, i) => ({ src: one.src, caption: one.title, from: tiles[i] })), at)
  }
  return (
    <Box title="Pictures you saved" fact={plural(of.n, 'photo or painting', 'photos and paintings')}>
      <div className="mf-dg-pics">
        {of.newest.map((one, i) => (
          <button key={`${one.id}:${one.src}`} type="button" aria-label={`Look at ${one.title || 'this picture'}`} onClick={(event) => look(i, event.currentTarget)}>
            <img src={small(one.src, 480)} alt="" loading="lazy" decoding="async" draggable={false} /><span><span className="private-text">{one.title}</span><small>{dayIn(r, one.at)}</small></span>
          </button>
        ))}
      </div>
      <Note>Press one to see it large.{more > 0 ? ` ${num(more)} more ${more === 1 ? 'isn’t' : 'aren’t'} shown here.` : ''} Screenshots and pictures of text don’t count.{of.left > 0 ? ` Your Mac has still to look at ${num(of.left)} more.` : ''}</Note>
    </Box>
  )
}

function Gems({ r, heads }: { r: Report; heads: string[] }): React.JSX.Element {
  const { made, back, wentTo, wentRest, from, newest } = r.gems
  const gems = plural(made.n, 'gem')
  return (
    <>
      <p className="mf-dg-say">Notes you want to see again.</p>
      {(made.n > 0 || back.n > 0) && (
        <Box title={BY[r.period]}>
          <Total r={r} heads={heads} name="Gems you made" why="A new note, or an old one you marked. It counts on the day it became a gem." of={made} />
          <Total r={r} heads={heads} name="Gems you went back to" why="On any day after you made it: you opened it and stayed 10 seconds, answered its question in Review, wrote a thought on it, or liked it in the Feed. The same gem counts once a day." of={back} />
        </Box>
      )}
      {wentTo.length > 0 && <Box title="Which gems you went back to" fact="On how many days"><WentTo rows={wentTo} rest={wentRest} /></Box>}
      {made.n > 0 && (
        <Pair>
          <Box title={`Where the ${gems} you made came from`}><Sources of={from} mine="" /></Box>
          <Box title={`The ${gems} you made`} fact="Newest first">
            <Notes rows={newest.map((one) => ({ ...one, value: dayIn(r, one.made) }))} />
            {made.n > newest.length && <Row icon={Marks.more} name={`${num(made.n - newest.length)} more`} />}
          </Box>
        </Pair>
      )}
      {!r.gems.ever && <Box title="You haven’t made a gem yet"><Row icon={Marks.gem} name="Any note can be one" what="The app keeps bringing a gem back to you, on Home and in the Feed. To make one, press P on a note in Writing, or choose “Remember” in its menu." /></Box>}
    </>
  )
}

function Older({ r, heads }: { r: Report; heads: string[] }): React.JSX.Element {
  const { opened, shown, wentTo, wentRest, kinds, different } = r.older
  const now = NOW[r.period]
  const [all, never] = [sum(kinds.map((one) => one.all)), sum(kinds.map((one) => one.never))]
  const unseen = kinds.map((one) => (one.all ? Math.round((one.never / one.all) * 100) : 0))
  return (
    <>
      <p className="mf-dg-say">Notes you added on an earlier day.</p>
      <Box title={BY[r.period]}>
        <Total r={r} heads={heads} name="Older notes you opened" why="It counts once it’s been open in front of you for 10 seconds. Open it, look and leave, and it doesn’t count. The same note twice in one day counts once." of={opened} />
        <Total r={r} heads={heads} name="Older notes the app showed you" why="On Home or in the Feed. It was on your screen, but you may not have read it." of={shown} />
      </Box>
      {opened.n > 0 && (
        <>
          <Box title="Which older notes you opened" fact="On how many days"><WentTo rows={wentTo} rest={wentRest} /></Box>
          <Box title="What kinds of older notes you opened">
            <Table className="mf-dg-wide" heads={['', `Opened ${now}`, 'All you have', 'Never opened']}>
              {kinds.map((one) => <tr key={one.kind}><td><Cell icon={<KindIcon kind={one.kind} />}>{KIND_SAYS[one.kind].name}</Cell></td><td>{one.opened ? num(one.opened) : '·'}</td><td>{one.all ? num(one.all) : '·'}</td><td>{one.all ? `${num(one.never)} (${percent(one.never, one.all)})` : '·'}</td></tr>)}
            </Table>
            <Note>“Never opened” is every note you haven’t opened for 10 seconds since the day you added it.</Note>
          </Box>
          <Pair even>
            <Box title="All the notes you have" fact="Opened or never opened">
              <Donut total="notes" parts={[{ id: 'now', name: `Opened ${now}`, count: different, shade: 92 }, { id: 'before', name: 'Opened before that', count: Math.max(0, all - never - different), shade: 48 }, { id: 'never', name: 'Never opened', count: never, shade: 18 }]} />
              <Note>The {num(never)} never opened are the ones in the table, added up.</Note>
            </Box>
            <Box title="Never opened, kind by kind" fact="Out of all you have">
              <Web corners={kinds.map((one, i) => ({ name: KIND_SAYS[one.kind].name, full: KIND_SAYS[one.kind].name, says: [one.all ? `${num(one.never)} of ${num(one.all)}, or ${unseen[i]}%` : 'You have none'] }))}
                shapes={[{ name: 'Never opened', values: unseen }]} most={100} rest={unseen.indexOf(Math.max(...unseen))} why="The kind you go back to least" />
              <Note>The further out a corner is, the more of that kind you’ve never opened.</Note>
            </Box>
          </Pair>
        </>
      )}
    </>
  )
}

/** Lists the report does not cut are cut here, the rest said together in one row. */
const MANY_ROWS = 8
function Read({ r, heads }: { r: Report; heads: string[] }): React.JSX.Element {
  const [first, more] = [r.books.slice(0, MANY_ROWS), r.books.slice(MANY_ROWS)]
  const sized = first.flatMap((one) => (one.pages ? [{ ...one, pages: one.pages }] : []))
  const now = NOW[r.period]
  return (
    <>
      <Box title={BY[r.period]}><Total r={r} heads={heads} name="Pages you read" why="Each page counts once, the first time it stays on your screen for 3 seconds." of={r.pages} /></Box>
      <Pair>
        <Box title="Which books those pages are in" fact="Pages you read">
          {first.map((one) => (
            <Row key={one.src} icon={Marks[one.kind]} name={<TwoLines text={one.name} />} value={num(one.n)} opens={{ type: 'pdf', id: pdfFocus(one.src, one.name) }}
              what={one.finished ? (r.period === 'week' ? `Finished ${on(r, one.finished)}` : `Finished ${dated(one.finished, 'D MMMM')}`) : `${r.period === 'week' ? 'Now on' : 'Reached'} page ${num(one.reached)}${one.pages ? ` of ${num(one.pages)}` : ''}`} />
          ))}
          {more.length > 0 && <Row icon={Marks.more} name={`${num(more.length)} more`} value={num(sum(more.map((one) => one.n)))} />}
        </Box>
        {sized.length > 0 && (
          <Box title="How far you are in each book">
            <div className="mf-dg-shelf">
              {sized.map((one) => <div key={one.src}><BookRing reached={one.reached} read={one.n} pages={one.pages} /><span><TwoLines text={one.name} /><small>{one.reached === one.pages ? `All ${num(one.pages)} pages` : `Page ${num(one.reached)} of ${num(one.pages)}`}<br />{num(one.n)} {now}</small></span></div>)}
            </div>
            <Note>The stronger part of a ring is what you read {now}.</Note>
          </Box>
        )}
      </Pair>
    </>
  )
}

const DECK = { none: 'Cards in no deck', gone: 'Cards you have since deleted' } as const
function Remembered({ r, heads }: { r: Report; heads: string[] }): React.JSX.Element {
  const [now, then] = [NOW[r.period], thenOf(r)]
  const decks = r.decks.filter((one) => one.n).map((one) => ({ ...one, name: one.kind === 'deck' ? one.name : DECK[one.kind] }))
  const [first, more] = [decks.slice(0, 12), decks.slice(12)]
  const both = decks.filter((one) => one.before.n).slice(0, 6)
  const rate = (right: number, n: number): number => Math.round((right / n) * 100)
  const moved = both.map((one) => ({ name: one.name, was: rate(one.before.right, one.before.n), now: rate(one.right, one.n) }))
  const far = (one: (typeof moved)[number]): number => Math.abs(one.now - one.was)
  const most = moved.reduce((top, one) => (far(one) > far(top) ? one : top), moved[0])
  const unlike = decks.filter((one) => !one.before.n).map((one) => one.name)
  const share = (one: { n: number; right: number }): string => percent(one.right, one.n)
  return (
    <>
      <Box title={BY[r.period]}>
        <Total r={r} heads={heads} name="Cards you answered" why="Each answer counts, so one card can count more than once." of={r.cards} />
        <Count r={r} heads={heads} name="How many you got right" why="Out of every 100 answers. Only “Again” counts as wrong." value={percent(r.right.n, r.cards.n)}
          under={r.first ? '' : r.cards.before ? `${percent(r.right.before, r.cards.before)} ${then}` : `None ${then}`} cells={r.cards.by.map((n, i) => (n ? percent(r.right.by[i], n) : ''))} />
      </Box>
      <Box title="Which decks those cards are in" fact="The most answered first">
        <Table className="mf-dg-wide" heads={['', 'Answered', 'Got right', ...(r.first ? [] : [`Right, ${then}`])]}>
          {first.map((one) => <tr key={`${one.kind}:${one.name}`}><td><Cell icon={Marks.deck}><span className="private-text">{one.name}</span></Cell></td><td>{num(one.n)}</td><td>{share(one)}</td>{!r.first && <td data-soft={!one.before.n || undefined}>{one.before.n ? share(one.before) : 'Not studied'}</td>}</tr>)}
          {more.length > 0 && <tr><td><Cell icon={Marks.more}>{num(more.length)} more</Cell></td><td>{num(sum(more.map((one) => one.n)))}</td><td>{percent(sum(more.map((one) => one.right)), sum(more.map((one) => one.n)))}</td>{!r.first && <td />}</tr>}
        </Table>
        <Note>A deck you didn’t touch {now} isn’t listed.</Note>
      </Box>
      {both.length > 1 && (
        <Box title="How many you got right, deck by deck" fact={both.length === 6 ? 'Your 6 most answered decks' : undefined}>
          <Slope items={moved} heads={ends(r)} lead={far(most) ? moved.indexOf(most) : -1} change={(one) => (far(one) ? `${far(one)} ${one.now > one.was ? 'more' : 'fewer'} out of every 100 answers` : 'The same both times')} />
          <Note>{far(most) ? `${most.name} changed most: ${most.was}% right ${then}, ${most.now}% ${now}.` : 'No deck changed.'}{unlike.length > 0 && unlike.length < 5 ? ` ${andList(unlike)} ${unlike.length === 1 ? 'isn’t' : 'aren’t'} drawn: you didn’t study ${unlike.length === 1 ? 'it' : 'them'} ${then}.` : ''}</Note>
        </Box>
      )}
      {r.knew && (
        <Box title="What you still knew">
          <Row name="Cards you still knew" what={`You studied ${plural(r.knew.of, 'different card')} ${now}. These are the ones you hadn’t seen for a week or more, and still got right.`} value={`${num(r.knew.kept)} of ${num(r.knew.of)}`} />
          {r.knew.longest && <Row name="The longest you went without seeing one" what={<span className="private-text">{r.knew.longest.prompt}</span>} value={plural(r.knew.longest.days, 'day')} />}
        </Box>
      )}
    </>
  )
}

function Tasks({ r, heads }: { r: Report; heads: string[] }): React.JSX.Element {
  return (
    <>
      <Box title={BY[r.period]}>
        <Total r={r} heads={heads} name="Tasks you finished" why="A repeating task counts each time you tick it." of={r.tasks} />
        <Total r={r} heads={heads} name="Time on the focus timer" why={`In ${r.period === 'week' ? 'minutes' : 'hours'}, without pauses and breaks.`} of={r.focus} say={hourLong} small={timeIn(r)} />
      </Box>
      <Pair even>
        {r.sites.length > 0 && (
          <Box title="Sites the app kept you away from">
            {r.sites.map((one) => <Row key={one.site} icon={<span className="mf-dg-icon"><SiteIcon site={one.site} /></span>} name={one.site} value={num(one.n)} />)}
            <Note>Times you tried to open each blocked site while you were focusing.</Note>
          </Box>
        )}
        {r.sites.length > 1 && <Box title="Blocked sites, side by side" fact={`${num(sum(r.sites.map((one) => one.n)))} tries in all`}><Bars rows={r.sites.slice(0, 6).map((one) => ({ name: one.site, n: one.n }))} /></Box>}
      </Pair>
    </>
  )
}

/** Whether a goal got any of your time. */
const got = (one: Report['goals']['rows'][number]): boolean => !!(one.tasks || one.minutes || one.logs || one.added)
function Goals({ r }: { r: Report }): React.JSX.Element {
  const { rows, none, past } = r.goals
  const [some, nothing] = [rows.filter(got), rows.filter((one) => !got(one))]
  const quiet = useQuietGoals()
  const rest = [{ name: 'Tasks with no goal', ...none }, { name: 'Goals no longer under way', ...past }].filter((one) => one.tasks || one.minutes)
  return (
    <>
      {(some.length > 0 || rest.length > 0) && (
        <Box title="Goals that got your time" fact={`${num(some.length)} of your ${plural(rows.length, 'goal')}`}>
          <Table className="mf-dg-wide" heads={['', 'Tasks finished', 'Focus time', 'Logs']}>
            {some.map((one) => <tr key={one.id}><td><Cell icon={Marks.goal} sub={one.reached ? `Reached ${on(r, one.reached)}` : undefined}><Opens type="goal" id={one.id}><span className="private-text">{one.name ?? 'A private goal'}</span></Opens></Cell></td><td>{one.tasks ? num(one.tasks) : '·'}</td><td>{one.minutes ? hourLong(one.minutes) : '·'}</td><td>{one.logs ? num(one.logs) : '·'}</td></tr>)}
            {rest.map((one) => <tr key={one.name} data-soft><td>{one.name}</td><td>{one.tasks ? num(one.tasks) : '·'}</td><td>{one.minutes ? hourLong(one.minutes) : '·'}</td><td /></tr>)}
          </Table>
          <Note>A goal got your time if you finished or added a task for it, used the focus timer on one, or wrote a log. A log is a line you write on a goal to say how it’s going.</Note>
        </Box>
      )}
      {nothing.length > 0 && (
        <Box title="Goals that got nothing" fact="You decide what happens to them">
          {nothing.map((one) => {
            const stands = quiet.stands(one.id)
            return (
              <div key={one.id} className="mf-dg-row mf-dg-goal" data-quiet-goal={one.id}>
                {Marks.goal}
                <span className="mf-dg-name"><Opens type="goal" id={one.id}><span className="private-text">{one.name ?? 'A private goal'}</span></Opens><small><Fades>{stands === 'open' ? nothingSince(one.touched) : stands === 'kept' ? 'Kept: still under way.' : 'Given up: kept under “Ended” in Goals.'}</Fades></small></span>
                <span data-print-off className="flex shrink-0 gap-1.5 transition-opacity duration-200 ease-(--mf-ease)" inert={stands !== 'open'} style={stands === 'open' ? undefined : { opacity: 0 }}>
                  <Button variant="outline" size="sm" data-goal-keep onClick={() => quiet.keep(one.id)}>Keep it</Button>
                  <HoldButton variant="ghost" done={GIVE_UP.done} onHold={() => quiet.giveUp(one)}>{GIVE_UP.say}</HoldButton>
                </span>
              </div>
            )
          })}
        </Box>
      )}
    </>
  )
}

function Hours({ r, paint }: { r: Report; paint: Paint }): React.JSX.Element {
  const { weekdays, weekend, top, habit } = r.hours
  const all = weekdays.map((n, hour) => n + weekend[hour])
  const [five, two] = [sum(weekdays), sum(weekend)]
  const leads = (list: number[]): string => {
    const most = Math.max(...list)
    return sum(list) >= 8 && list.filter((n) => n === most).length === 1 ? `Most at ${hourWords(list.indexOf(most))}` : ''
  }
  const threes = (list: number[]): number[] => Array.from({ length: 8 }, (_, i) => sum(list.slice(i * 3, i * 3 + 3)))
  const [day5, day2] = [threes(weekdays), threes(weekend)]
  const both = day5.map((n, i) => n + day2[i])
  const name = dayjs(r.from).format(r.period === 'year' ? 'YYYY' : 'MMMM')
  return (
    <>
      <Box title="By hour" fact="Midnight to midnight">
        <div className="mf-dg-count">
          <div className="mf-dg-row"><span className="mf-dg-name">When you added your {plural(r.added.n, 'new note')}<small>Each bar is one hour, as tall as the number of notes you added in it.{top === null ? ' No hour stands out yet.' : habit ? ' One hour leads on so many days that it is hardly luck.' : ' One hour has the most, on too few days to call it a habit.'}</small></span>
            {top !== null && <span className="mf-dg-value"><b>{cap(hourWords(top))}</b><small>{habit ? 'your usual hour' : 'the most in one hour'}, {plural(all[top], 'note')}</small></span>}</div>
          <HourBars hours={all} top={top} mark={(hour) => (hour === 0 ? 'Midnight' : hour === 12 ? 'Noon' : hourMark(hour))} label={`Notes added in each hour${top === null ? '' : `, most at ${hourWords(top)}`}`} />
        </div>
        {five > 0 && <Row name="Monday to Friday" what={leads(weekdays)} value={plural(five, 'note')} />}
        {two > 0 && <Row name="Weekend" what={leads(weekend)} value={plural(two, 'note')} />}
      </Box>
      {r.period !== 'week' && r.added.n >= 8 && (
        <Box title="Every hour of the week" fact={running(r) ? `${name} so far, added up` : `All of ${name} added up`} className="mf-dg-field">
          <Near height="38rem"><WeekChart span={{ period: r.period, from: r.from, to: r.to }} choices={weekChoices(r.field)} paint={paint} /></Near>
        </Box>
      )}
      {r.period === 'week' && r.added.n >= 8 && five > 0 && two > 0 && (
        <Box title={`Your ${num(r.added.n)} new notes, laid out like a clock`} fact="Midnight at the top, noon at the bottom">
          <Web side corners={both.map((_, i) => ({ name: cap(hourWords(i * 3)), full: `${cap(hourWords(i * 3))} to ${hourWords((i * 3 + 3) % 24)}`, says: [plural(day5[i], 'note'), plural(day2[i], 'note')] }))}
            shapes={[{ name: 'Monday to Friday', values: day5 }, { name: 'Weekend', values: day2 }]} most={Math.max(...day5, ...day2)} rest={both.indexOf(Math.max(...both))} why="The most notes in three hours" />
          <Note>Each corner is the three hours that start there. The further out it is, the more notes you added then.</Note>
        </Box>
      )}
    </>
  )
}

function Curious({ r, of: { lead: key, names } }: { r: Report; of: NonNullable<Report['curious']> }): React.JSX.Element {
  const year = r.period === 'year'
  const now = NOW[r.period]
  const before = String(dayjs(r.from).year() - 1)
  const lead = names.find((one) => one.key === key)
  const over = Math.max(...names.map((one) => one.of))
  // Fewer than three weeks or months before make nothing usual.
  const usually = over < 3 ? 'Before, you had' : 'You usually have'
  const usual = (n: number | null): string => (n === null ? '·' : num(n))
  return (
    <Box title="Where the name comes from" fact="No AI, only your own numbers">
      <div className="mf-dg-count mf-dg-won">
        {lead && lead.usual !== null && lead.usual > 0
          ? <Row name={<b>{lead.name}</b>} what={`${lead.what} ${now}: ${num(lead.had)}. ${year ? `In ${before} you had` : usually} ${num(lead.usual)}. No other number of yours was further above its usual.`} value={<Figure text={against(lead.had, lead.usual)} />} under={year ? `than in ${before}` : over < 3 ? 'than before' : 'than your usual'} />
          : lead ? <Row name={<b>{lead.name}</b>} what={`${lead.what} ${now}: ${num(lead.had)}. ${year ? `In ${before} you had` : usually} none.`} />
            : <Row name={<b>No name this time</b>} what={`Nothing you did ${now} was above your own usual, so there’s nothing to name you after.`} />}
      </div>
      <Table className="mf-dg-names-table" heads={['Name', { text: 'What it counts', left: true }, cap(now), year ? before : over < 3 ? 'Before' : 'Your usual', 'Against it']}>
        {names.map((one) => <tr key={one.key} data-all={one.key === key || undefined} data-soft={!((one.times ?? 0) > 1 && one.had >= CURIOUS_LEAST) || undefined}><td>{one.name}</td><td data-left>{one.what}</td><td>{num(one.had)}</td><td>{usual(one.usual)}</td><td>{one.had && one.usual ? against(one.had, one.usual) : '·'}</td></tr>)}
      </Table>
      <Note>{year ? `The name you did the most of, against last year, wins. It needs at least ${CURIOUS_LEAST} of its thing.`
        : over < 3 ? `“Before” is ${over === 1 ? `the ${r.period} before this one` : `the fuller of your last two ${r.period}s`}. The name furthest above it wins. It needs at least ${CURIOUS_LEAST} of its thing.`
        : `“Your usual” is the middle one of your last ${num(over)} ${r.period}s: half of them had more, half had less. The name furthest above its usual wins. It needs at least ${CURIOUS_LEAST} of its thing.`}</Note>
    </Box>
  )
}

/** What was done in the span before and not at all in this one: said as a sentence, as a bare 0 under a heading says nothing. */
const missed = (r: Report): { icon: React.JSX.Element; no: string; did: string; n: number }[] => r.first ? [] : [
  { icon: Marks.book, no: 'You didn’t read any pages in PDFs or books', did: 'You read', of: r.pages },
  { icon: Marks.deck, no: 'You didn’t study any cards', did: 'You answered', of: r.cards },
  { icon: Marks.task, no: 'You didn’t finish any tasks', did: 'You finished', of: r.tasks },
  { icon: Marks.gem, no: 'You didn’t make any gems', did: 'You made', of: r.gems.made }
].filter(({ of }) => !of.n && of.before && !of.since).map(({ of, ...one }) => ({ ...one, n: of.before }))

function Waiting({ r }: { r: Report }): React.JSX.Element {
  const { inbox, oldest, questions } = r.waiting
  return (
    <>
      <p className="mf-dg-say">{r.made ? `As of ${dated(r.made, 'dddd D MMMM')}, when this was made.` : 'As of today.'}</p>
      <Pair>
        {inbox > 0 && <Box title="In your Inbox"><Row name={r.made ? 'Waiting then' : 'Waiting now'} what="New notes you haven’t sorted yet" value={num(inbox)} />{oldest && <Row name="Oldest" value={dated(oldest, 'D MMMM')} />}</Box>}
        {questions.n > 0 && (
          <Box title="Questions with no answer yet" fact="Newest first">
            {questions.newest.map((one) => <Row key={one.id} icon={<KindIcon kind="question" />} name={one.name === null ? PRIVATE : <TwoLines text={one.name} />} value={dayjs(one.asked).isAfter(dayjs().subtract(7, 'day')) ? dayjs(one.asked).format('ddd D') : dayjs(one.asked).isSame(dayjs(), 'year') ? dayjs(one.asked).format('MMMM') : dayjs(one.asked).format('MMMM YYYY')} opens={{ type: 'capture', id: one.id }} />)}
            {questions.n > questions.newest.length && <Row icon={Marks.more} name={`${num(questions.n - questions.newest.length)} more`} />}
          </Box>
        )}
      </Pair>
    </>
  )
}

/** One thing to finish in the span to come: written on a line, and kept as a task or a goal (digest-next.tsx). */
function Target({ r }: { r: Report }): React.JSX.Element {
  const next = nextOf(r)
  const { title, setTitle, kept, keep } = useNextTarget(r, datesOf(r))
  const says = NEXT_SAYS[r.period]
  const [from, to] = [dayjs(next.start), dayjs(next.end)]
  return (
    <Box title="Your target">
      <form className="mf-dg-form" data-digest-target={kept ? 'set' : ''} onSubmit={(event) => (event.preventDefault(), kept ? kept.undo() : void keep())}>
        <label htmlFor="mf-dg-target">One thing to finish</label>
        <p>{says.becomes(r.period === 'week' ? `${from.format(from.isSame(to, 'month') ? 'D' : 'D MMMM')} to ${to.format('D MMMM')}` : next.name)}</p>
        <div>
          <input id="mf-dg-target" data-write-line value={title} placeholder={says.example} readOnly={!!kept} autoComplete="off" onChange={(event) => setTitle(event.target.value)} />
          <Button type="submit" variant="outline" size="sm" disabled={!title.trim()}><Fades>{kept ? 'Set. Undo' : 'Set it'}</Fades></Button>
        </div>
      </form>
    </Box>
  )
}

/** Every part there is anything in, in the page's order; `note`: the postcard to yourself (digest-postcard.tsx). */
export function partsOf(r: Report, paint: Paint, note: ReactNode): Part[] {
  const heads = columnsOf(r)
  const not = missed(r)
  const all: (Part & { there: boolean })[] = [
    { title: 'What you wrote', there: r.words.n > 0 || r.used.words.length > 0, body: <Wrote r={r} heads={heads} paint={paint} /> },
    { title: 'Your Journal', there: !!r.journal && r.journal.days > 0, body: r.journal && <Journal r={r} of={r.journal} heads={heads} /> },
    { title: 'Notes you added', there: r.added.n > 0, body: <Added r={r} heads={heads} /> },
    { title: 'Your gems', there: r.gems.made.n > 0 || r.gems.back.n > 0 || !r.gems.ever, body: <Gems r={r} heads={heads} /> },
    { title: 'Older notes you saw again', there: r.older.opened.n > 0 || r.older.shown.n > 0, body: <Older r={r} heads={heads} /> },
    { title: 'What you read', there: r.pages.n > 0, body: <Read r={r} heads={heads} /> },
    { title: 'What you remembered', there: r.cards.n > 0, body: <Remembered r={r} heads={heads} /> },
    { title: 'Tasks and focus time', there: r.tasks.n > 0 || r.focus.n > 0 || r.sites.length > 0, body: <Tasks r={r} heads={heads} /> },
    { title: 'Your goals', there: r.goals.rows.length > 0, body: <Goals r={r} /> },
    { title: 'When your ideas come', there: r.added.n > 0, body: <Hours r={r} paint={paint} /> },
    { title: 'Your kind of curious', there: !!r.curious, body: r.curious && <Curious r={r} of={r.curious} /> },
    { title: `What you didn’t do ${NOW[r.period]}`, there: not.length > 0, body: <Box title={`But you did ${thenOf(r)}`}>{not.map((one) => <Row key={one.no} icon={one.icon} name={one.no} what={`${one.did} ${num(one.n)} ${thenOf(r)}.`} />)}</Box> },
    { title: 'Waiting for you', there: r.waiting.inbox > 0 || r.waiting.questions.n > 0, body: <Waiting r={r} /> },
    // The week, month or year after it has gone by: there is nothing left to aim at in it.
    { title: `For ${nextOf(r).name}`, there: nextOf(r).end >= dayKey(), asks: true, body: <><p className="mf-dg-say">The last thing you do here.</p><Target r={r} />{note}</> }
  ]
  return all.filter((one) => one.there)
}

/** Kept as drawn while the parts after it come. */
export const PartOf = memo(function PartOf({ part: { title, body } }: { part: Part }): React.JSX.Element {
  return <section className="mf-dg-part" data-group={title} data-part={title}><SectionHead chip="Part" title={title} />{body}</section>
})
