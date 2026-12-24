import { clock, dayjs } from '../../../main/dates'
import type { DailyGem } from '../../../main/daily-gem'
import { INKS, chosen, inkOf, moonOf, viewOf, yearDrawn } from '../../../main/gem-look'
import { APP_NAME } from '../../../main/name'

/**
 * A gem printed as a stamp, for the daily gem (components/haligtree/daily-gem.tsx, its small one in the strip at the
 * screen's edge, and Settings' preview). One size, one set of holes, one paper: the number at the top right, the day it was
 * made at the bottom left, how often it came back at the bottom right. What is in the middle is its kind's own.
 *
 * Printed once to markup, at 420 across, and scaled whole wherever it stands. Every word of the person's goes through `esc`.
 */
export type Stamp = {
  html: string
  /** Its height at its own width of 420. */
  tall: number
  /** Longer than LINES: it stops with “…”, and the rest runs on when it is pressed. */
  cut: boolean
  /** Its smaller words, all of them. */
  whole: string
}

const art = import.meta.glob<string>('../assets/gem/*.webp', { eager: true, query: '?url', import: 'default' })
const viewArt = (view: string, layer: 1 | 2): string => art[`../assets/gem/${view}-${layer}.webp`]

const esc = (words: string): string => words.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const f = (v: number): string => v.toFixed(1)

// --- type that fits its line ------------------------------------------------------------------------------------------------
// Each row is as wide as the print. The letters themselves widen or narrow to get there, the way a printer picks a wider
// cut of wood type; only past the widest and narrowest cut does the row grow taller or shorter.
type Cut = { family: string; weight: number; track: number; cuts: [number, number]; cap: number }
const HEAVY: Cut = { family: 'Archivo', weight: 900, track: -0.035, cuts: [68, 125], cap: 0.7 }
const WIDE: Cut = { family: 'Anybody', weight: 900, track: -0.03, cuts: [110, 150], cap: 0.72 }
const TOWER: Cut = { family: 'Archivo', weight: 900, track: -0.02, cuts: [62, 100], cap: 0.7 }
let ruler: HTMLSpanElement | null = null
/** Marks the letter that has the one star cut in it (`big`), with a mark no one types. */
const STAR_HERE = '\u0001'
/** A row at the size that makes it as wide as `wide`, no taller than `most` (a two-letter word would fill the stamp). */
function fit(words: string, wide: number, tall: number, { family, weight, track, cuts, cap }: Cut, most = Infinity): { html: string; size: number; ch: number } {
  if (!ruler?.isConnected) {
    ruler = document.createElement('span')
    ruler.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;white-space:nowrap;width:max-content'
    document.body.append(ruler)
  }
  ruler.textContent = words.replace(STAR_HERE, '').toUpperCase()
  Object.assign(ruler.style, { fontFamily: `${family}, Arial, sans-serif`, fontWeight: weight, letterSpacing: `${track}em`, fontSize: '100px' })
  const at = (cut: number): number => ((ruler!.style.fontStretch = `${cut}%`), ruler!.getBoundingClientRect().width / 100 - track)
  let [lo, hi] = cuts
  const want = wide / (tall / cap)
  for (let i = 0; i < 9; i++) {
    const mid = (lo + hi) / 2
    if (at(mid) > want) hi = mid
    else lo = mid
  }
  const cut = Math.round(lo * 10) / 10
  const size = Math.min(wide / at(cut), most / cap)
  return { html: `<span style="font-size:${size.toFixed(2)}px;--ch:${(size * cap).toFixed(2)}px;font-stretch:${cut}%">${starred(words)}</span>`, size, ch: size * cap }
}
/** The one star, cut in the last O of the big ink. */
const starred = (row: string): string => {
  const at = row.indexOf(STAR_HERE)
  return at < 0 ? esc(row) : `${esc(row.slice(0, at))}<i class="o">${esc(row[at + 1])}</i>${esc(row.slice(at + 2))}`
}
const big = (rows: string[], tall: number, cut = HEAVY, star = false): string => {
  if (!rows.length) return ''
  const at = star ? rows.findLastIndex((row) => /o/i.test(row)) : -1
  return `<div class="mark worn">${rows.map((row, i) => fit(i === at ? row.replace(/o(?=[^o]*$)/i, (o) => STAR_HERE + o) : row, 378, tall, cut, tall * 2.4).html).join('')}</div>`
}
/**
 * Words set as the big ink, broken into as few rows as read large, each about as long as the next. None when they are too
 * long for it: those are set as text.
 */
export function rowsOf(words: string, most = 4, long = 19): string[] {
  const line = words.replace(/\s+/g, ' ').trim()
  const parts = line.split(' ')
  if (!line || line.length > most * long) return []
  for (let n = Math.max(1, Math.ceil(line.length / long)); n <= Math.min(most, parts.length); n++) {
    // The shortest longest row, of every way to break these words into n rows.
    const best = new Map<string, string[]>()
    const split = (from: number, left: number): string[] => {
      if (left === 1) return [parts.slice(from).join(' ')]
      const key = `${from} ${left}`
      const known = best.get(key)
      if (known) return known
      let pick: string[] = []
      for (let to = from + 1; to <= parts.length - left + 1; to++) {
        const rows = [parts.slice(from, to).join(' '), ...split(to, left - 1)]
        if (!pick.length || Math.max(...rows.map((row) => row.length)) < Math.max(...pick.map((row) => row.length))) pick = rows
      }
      best.set(key, pick)
      return pick
    }
    const rows = split(0, n)
    if (rows.every((row) => row.length <= long)) return rows
  }
  return []
}

// --- what every stamp has ---------------------------------------------------------------------------------------------------
const nth = (n: number): string => `${n.toLocaleString('en-US')}<sup>${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}</sup>`
const number = (g: DailyGem): string => `<div class="nth"><strong class="worn${g.nth > 999 ? ' many' : ''}">${nth(g.nth)}</strong><span class="caps">${g.asked ? 'question you asked' : 'gem you made'}</span></div>`
const foot = (g: DailyGem, mark = ''): string => `<div class="foot"><span class="caps">Made at ${clock(g.made)}<br>${dayjs(g.made).format('dddd D MMM YYYY')}</span>${mark}<span class="caps cell">${g.seen ? `Seen<br>${g.seen === 1 ? 'once' : `${g.seen} times`}` : 'First<br>time'}</span></div>`
const REST = '<p class="rest caps" hidden>Read the rest<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></p>'
const GAP = '<i class="gap"></i>'
/** The smaller words, their own lines kept, stopped at LINES once they are on the page (`capped`). */
const long = (text: string, gap = ''): string => `<div class="words">${gap}<p class="said">${esc(text)}</p></div>${REST}`
const GEM = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10.500 3 8 9l4 13 4-13-2.500-6M17 3a2 2 0 0 1 1.600.8l3 4a2 2 0 0 1 .013 2.382l-7.990 10.986a2 2 0 0 1-3.247 0l-7.990-10.986A2 2 0 0 1 2.400 7.800l2.998-3.997A2 2 0 0 1 7 3zM2 9h20"/></svg>'
const STAR = (r: number): string => `M0 ${-r}Q.9 -.9 ${r * 0.72} 0Q.9 .9 0 ${r}Q-.9 .9 ${-r * 0.72} 0Q-.9 -.9 0 ${-r}Z`
const hourOf = (g: DailyGem): number => { const at = new Date(g.made); return at.getHours() + at.getMinutes() / 60 }

/** The year as a circle, January at the top: a dot on the day it became a gem, a star on today, a dotted line through both. */
function yearRing(made: Date): string {
  const cx = 95, cy = 60, r = 46
  const turn = (date: Date): number => (date.getTime() - new Date(date.getFullYear(), 0, 1).getTime()) / 315576e5 * Math.PI * 2 - Math.PI / 2
  const on = (a: number, k = r): [number, number] => [cx + Math.cos(a) * k, cy + Math.sin(a) * k]
  const a = turn(made), b = turn(new Date()), s = on(b)
  const near = Math.hypot(on(a)[0] - s[0], on(a)[1] - s[1]) < 20
  const dot = near ? on(b, r - 14) : on(a)
  const len = Math.hypot(dot[0] - s[0], dot[1] - s[1]), ux = (dot[0] - s[0]) / len, uy = (dot[1] - s[1]) / len
  const right = !near && Math.cos(a) >= 0
  const at = near ? [cx - 42, dot[1] + 2] : Math.abs(Math.cos(a)) < 0.35 ? [dot[0] + (right ? 11 : -11), dot[1] + 2] : on(a, r + 9)
  return `<div class="year"><svg viewBox="0 0 190 120" aria-hidden="true"><circle cx="${cx}" cy="${cy}" r="${r}"/><path d="M${cx - r - 14} ${cy}H${cx + r + 14}M${cx} ${cy - r - 10}V${cy + r + 10}" opacity=".7"/>${near ? '' : `<path d="M${f(s[0] - ux * 16)} ${f(s[1] - uy * 16)}L${f(dot[0] + ux * 16)} ${f(dot[1] + uy * 16)}" stroke-dasharray="0 4.2" stroke-width="1.5"/>`}<path d="${STAR(12)}" transform="translate(${f(s[0])} ${f(s[1])})" fill="#f3ead6" stroke="none"/><circle cx="${f(dot[0])}" cy="${f(dot[1])}" r="4.4" fill="#f3ead6" stroke="none"/></svg>
  <span style="${right ? `left:${f(at[0])}px` : `right:${f(190 - at[0])}px`};top:${f(at[1] - 5)}px">Made</span><span style="right:${f(190 - s[0] + 13)}px;top:${f(s[1] - 6)}px">Today</span></div>`
}
/** The other drawing: the day as an arc over the edge of the Earth, a star at the hour you made it. */
function dayArc(g: DailyGem): string {
  const a = Math.PI * (1 - hourOf(g) / 24), x = 95 + Math.cos(a) * 84, y = 104 - Math.sin(a) * 84
  const ticks = Array.from({ length: 25 }, (_, i) => { const q = Math.PI * (1 - i / 24), k = i % 6 ? 4 : 9; return `M${f(95 + Math.cos(q) * 84)} ${f(104 - Math.sin(q) * 84)}l${f(-Math.cos(q) * k)} ${f(Math.sin(q) * k)}` }).join('')
  return `<div class="year"><svg viewBox="0 0 190 120" aria-hidden="true"><path d="M11 104A84 84 0 0 1 179 104"/><path d="${ticks}"/><path d="M-6 116Q95 84 196 116"/><path d="M10 116Q95 92 180 116M34 116Q95 100 156 116" opacity=".6"/><path d="M95 104L${f(95 + (x - 95) * 0.78)} ${f(104 + (y - 104) * 0.78)}" stroke-dasharray="0 4.2" stroke-width="1.5"/><path d="${STAR(13)}" transform="translate(${f(x)} ${f(y)})" fill="#f3ead6" stroke="none"/></svg></div>`
}

// --- the six stamps ---------------------------------------------------------------------------------------------------------
const TALL = [0, 60, 50, 38, 30]
/** Your own words: a colour field with where they are from, and the words in ink under it. */
function own(g: DailyGem): string {
  const rows = rowsOf(g.words)
  // Words too long for the ink are the text itself, whole.
  const text = rows.length ? g.text : [g.words, g.text].filter(Boolean).join('\n')
  const mine = !!text && text.length <= 110
  const pics = g.shots.length ? `<div class="four">${g.shots.map((shot, i) => `<figure><i style="--m:url('${engravedAt(shot.src)}')"></i><figcaption class="caps"><b>0${i + 1}</b>${esc(shot.alt.slice(0, 18))}</figcaption></figure>`).join('')}</div>` : ''
  const low = `<div class="low"><div class="tags caps"><span>Your note</span>${g.from ? `<br><span>${esc(g.from)}</span>` : ''}</div>${yearDrawn(g.id) ? yearRing(new Date(g.made)) : dayArc(g)}<div class="inks" aria-hidden="true"><i></i>${GEM}</div></div>`
  const bars = `<svg class="bars worn" viewBox="0 0 58 13" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<path d="M${i * 11 + 5} 0h7l-5 13h-7z"/>`).join('')}</svg>`
  return `${pics}<div class="ground${text ? '' : ' bare'}">${mine ? `<p class="mine">${pics ? '' : GAP}${esc(text)}</p>` : text ? long(text, pics ? '' : GAP) : ''}${low}</div>${big(rows, text && !mine ? 44 : TALL[rows.length], HEAVY, true)}${foot(g, bars)}`
}
/** A quote: whoever said it, as the first letter of their name on a disc. */
function quote(g: DailyGem): string {
  const words = `“${g.words.replace(/^["“”‘’'«»]+|["“”‘’'«»]+$/g, '')}”`
  const rows = rowsOf(words)
  const names = g.who.split(/\s+/).filter(Boolean)
  const last = names.at(-1) ?? ''
  const letter = [...last.replace(/[^\p{L}\p{N}]/gu, '')][0]?.toUpperCase() ?? '“'
  // “Hamlet, Act 2, Scene 2”: the work, and where in it.
  const [work, ...where] = g.work.split(/,\s+/)
  const band = [
    g.who && `<p><span>${esc(names.slice(0, -1).join(' ') || 'Said by')}</span><b>${esc(last)}</b></p>`,
    work && `<p><span>${esc(where.join(', ') || 'From')}</span><b>${esc(work)}</b></p>`
  ].filter(Boolean).join('')
  return `<div class="bust"><i class="disc worn"></i><b class="worn">${esc(letter)}</b></div>${rows.length ? big(rows, TALL[rows.length]) : long(words)}${band ? `<div class="band">${band}</div>` : ''}${foot(g)}`
}
/** How far below its line the foot of a capital sits, in ems, when the line is as tall as the capital. */
const lower = ({ family, weight, cap }: Cut): number => {
  const pen = document.createElement('canvas').getContext('2d')!
  pen.font = `${weight} 100px ${family}`
  const m = pen.measureText('H')
  return (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 200 - cap / 2
}
/** A word: as tall as it can stand, its shadow on the paper falling the way it fell at the hour you kept it. */
function word(g: DailyGem): string {
  const short = g.text.length < 70, some = g.text.length < 180
  const rows = rowsOf(g.words, 3, 16)
  const set = rows.length ? rows : [g.words.slice(0, 48)]
  const want = set.length > 1 ? 78 : short ? 218 : some ? 150 : 120
  const drop = lower(TOWER)
  let tall = 0
  const tower = set.map((row) => {
    const { html, size, ch } = fit(row, 378, want, TOWER, want)
    const k = Math.min(want / ch, 2.6)
    tall += ch * k + 5
    return `<div style="height:${f(ch * k)}px">${html.replace('style="', `style="transform:translateY(${f(-drop * size * k)}px) scaleY(${k.toFixed(3)});`)}</div>`
  }).join('')
  const h = hourOf(g) - 12.5 || 0.5
  return `<div class="entry"><b>${esc(g.say || 'A term of yours')}</b>${g.part || g.from ? `<span>${esc(g.part || g.from)}</span>` : ''}</div><div class="tower worn">${tower}</div><div class="shade" aria-hidden="true" style="--h:${f(tall)}px;--sk:${f(Math.max(-36, Math.min(36, -h * 8)))}deg"><div class="tower">${tower}</div></div><div class="means${short ? ' few' : some ? ' some' : ''}">${long(g.text)}</div>${foot(g)}`
}
/** A question: one ink on coloured paper, the sun behind the moon until you ask. */
function question(g: DailyGem): string {
  const l = g.words.length, [px, py] = [[0, 0], [25, -17], [-28, -14]][moonOf(g.id)], seed = chosen(g.id, 997, 'rays'), n = 132
  const wave = (a: number): number => 0.5 + 0.5 * Math.sin(a * 2 + seed) * Math.cos(a * 3 - seed * 1.7)
  const rnd = (i: number): number => { const x = Math.sin(i * 127.1 + seed) * 43758.5453; return x - Math.floor(x) }
  const rays = Array.from({ length: n }, (_, i) => {
    const a = (i + 0.37) / n * Math.PI * 2, far = Math.min(150, 78 + 26 * wave(a) + (i % 2 ? 12 : 46) * (0.35 + 0.65 * rnd(i)) + (i % 11 ? 0 : 62 * wave(a + 1))), w = 0.0085 + 0.007 * rnd(i + 9)
    const p = (q: number, r: number): string => `${f(Math.cos(q) * r)} ${f(Math.sin(q) * r)}`
    return `M${p(a - w, 66)}L${p(a, far)}L${p(a + w, 66)}Z`
  }).join('')
  const bead = seed / 997 * 5.2 - 0.6, a = g.text.length
  return `<p class="ask" style="font-size:${l < 32 ? 47 : l < 60 ? 38 : l < 90 ? 32 : l < 150 ? 25.5 : 21}px">${GAP}${esc(g.words)}</p><div class="sky"><svg class="sun" aria-hidden="true"><g class="dark"><rect x="-400" y="-400" width="800" height="800"/><g class="rays"><path d="${rays}"/><circle r="66.500"/>${px ? '' : `<circle cx="${f(Math.cos(bead) * 65)}" cy="${f(Math.sin(bead) * 65)}" r="7.500"/><path d="${STAR(30)}" transform="translate(${f(Math.cos(bead) * 65)} ${f(Math.sin(bead) * 65)})"/>`}</g></g><circle class="moon${a > 220 ? ' off' : ''}" cx="${px}" cy="${py}" r="${px ? 66 : 63}"/></svg><div class="ans" style="--big:${a < 60 ? 33 : a < 110 ? 29 : a < 200 ? 24 : 18.6}px;--lead:${a < 110 ? 1.18 : a < 200 ? 1.26 : 1.4}">${long(g.text)}</div></div>${foot(g)}`
}
/** A passage: the page is dark, a landscape cut in two blocks over it. */
function passage(g: DailyGem): string {
  const view = viewOf(g.id)
  return `<div class="view" data-cut><i style="--m:url('${viewArt(view, 1)}');background:var(--mid)"></i><i style="--m:url('${viewArt(view, 2)}');background:var(--top)"></i></div>${big(rowsOf(g.words, 3, 22), 27, WIDE)}<div class="src"><span>${esc(g.who)}</span><span>${esc(g.say)}</span><svg viewBox="0 0 30 18" aria-hidden="true"><circle cx="9" cy="9" r="9" fill="var(--mid)"/><circle cx="21" cy="9" r="9" fill="var(--top)"/></svg></div><div class="${g.text.length < 90 ? 'few' : ''}">${long(g.text)}</div>${foot(g)}`
}
/** A picture: the picture itself, with what you wrote to it. */
function picture(g: DailyGem, two: [string, string]): string {
  const rows = rowsOf(g.words, 3, 22), text = [rows.length ? '' : g.words, g.text].filter(Boolean).join('\n')
  return `<div class="view" data-cut><img src="${esc(g.shots[0].src)}?w=1024" alt="${esc(g.shots[0].alt)}" draggable="false"></div>${big(rows, 27, WIDE)}${text ? long(text) : ''}<div class="base"><strong class="worn">${dayjs(g.made).format('YYYY')}</strong><span>${esc(g.who || g.from)}</span><svg viewBox="0 0 40 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="${two[0]}"/><circle cx="28" cy="12" r="12" fill="${two[1]}" style="mix-blend-mode:multiply"/></svg></div>${foot(g)}`
}

/** A stored picture cut as ink (main/engrave.ts). */
const engravedAt = (src: string): string => `haligtree://engraved/${src.replace(/^.*\/assets\//, '').replace(/[?#].*$/, '')}?as=small`
/** A picture read before the stamp is printed, so it is never printed with a hole in it; its two colours, the top half's and the foot's. */
async function coloursOf(src: string): Promise<[string, string]> {
  const plain: [string, string] = ['#6f8478', '#c0a878']
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = `${src}?w=1024`
  try {
    await img.decode()
    const c = document.createElement('canvas'), pen = c.getContext('2d')!
    c.width = 1
    c.height = 2
    pen.drawImage(img, 0, 0, 1, 2)
    const [r, g, b, , r2, g2, b2] = pen.getImageData(0, 0, 1, 2).data
    return [`rgb(${r} ${g} ${b})`, `rgb(${r2} ${g2} ${b2})`]
  } catch {
    // A picture gone from the store: the stamp still says what you wrote to it.
    return plain
  }
}

/** A picture's own edge: round corners, and one bite out of it where the number stands on the paper. */
export const bitten = (w: number, h: number, nw: number, nh: number, R = 28, r = 15): string => `M${R} 0H${w - nw - r}q${r} 0 ${r} ${r}V${nh - r}q0 ${r} ${r} ${r}H${w - r}q${r} 0 ${r} ${r}V${h - R}q0 ${R} ${-R} ${R}H${R}q${-R} 0 ${-R} ${-R}V${R}q0 ${-R} ${R} ${-R}Z`
export const PITCH = 13.4
/** The sheet's edge: round holes punched along all four sides, a whole number of them to a side. `along`: a sheet on its way to being longer, the holes down its sides staying where they are. */
export function teeth(w: number, h: number, along?: number): string {
  const r = 4.7
  const side = (n: number): [number, number] => { const c = Math.round(n / PITCH); return [c, n / c] }
  const [cx, px] = side(w), [cy, py] = along ? [Math.floor((h - r - 0.5) / along + 0.5), along] : side(h)
  let d = 'M0 0'
  for (let i = 0; i < cx; i++) { const m = (i + 0.5) * px; d += `H${(m - r).toFixed(2)}A${r} ${r} 0 0 0 ${(m + r).toFixed(2)} 0` }
  d += `H${w}`
  for (let i = 0; i < cy; i++) { const m = (i + 0.5) * py; d += `V${(m - r).toFixed(2)}A${r} ${r} 0 0 0 ${w} ${(m + r).toFixed(2)}` }
  d += `V${h}`
  for (let i = cx; i-- > 0;) { const m = (i + 0.5) * px; d += `H${(m + r).toFixed(2)}A${r} ${r} 0 0 0 ${(m - r).toFixed(2)} ${h}` }
  d += 'H0'
  for (let i = cy; i-- > 0;) { const m = (i + 0.5) * py; d += `V${(m + r).toFixed(2)}A${r} ${r} 0 0 0 0 ${(m - r).toFixed(2)}` }
  return `${d}Z`
}
/** At most eight lines of a gem on the stamp: a longer one stops at a whole word, with “…”. */
const LINES = 8
function capped(el: HTMLElement): boolean {
  const said = el.querySelector<HTMLElement>('.said'), box = el.querySelector<HTMLElement>('.words')
  if (!said || !box) return false
  const text = said.textContent ?? '', line = parseFloat(getComputedStyle(said).lineHeight)
  const fits = (words: string): boolean => ((said.textContent = words), said.offsetHeight <= line * LINES + 1)
  if (fits(text)) return false
  // By word where there are words, by letter in a script written without spaces.
  const ends = [...text.matchAll(/\s+/g)].map((one) => one.index)
  const stops = ends.length > text.length / 40 ? ends : Array.from(text, (_, i) => i)
  const short = (n: number): string => `${text.slice(0, stops[n]).replace(/[\s,;:.]+$/, '')}…`
  let lo = 0, hi = stops.length
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (fits(short(mid))) lo = mid; else hi = mid }
  said.textContent = short(lo)
  box.style.height = `${box.offsetHeight}px`
  el.querySelector<HTMLElement>('.rest')!.hidden = false
  el.classList.add('cut')
  return true
}

const FACES = ['900 20px Archivo', '500 20px Archivo', '900 20px Anybody']
/** One stamp, printed once and cut out. */
export async function printStamp(g: DailyGem): Promise<Stamp> {
  const [two] = await Promise.all([g.kind === 'picture' ? coloursOf(g.shots[0].src) : (['', ''] as [string, string]), ...FACES.map((face) => document.fonts.load(face)), ...(g.kind === 'passage' ? ([1, 2] as const).map((layer) => { const img = new Image(); img.src = viewArt(viewOf(g.id), layer); return img.decode() }) : [])])
  const drawn = { own, quote, word, question, passage, picture: (one: DailyGem) => picture(one, two) }[g.kind](g)
  const vars = Object.entries(INKS[g.kind][inkOf(g.kind, g.id)]).map(([k, v]) => `--${k}:${v}`).join(';')
  const box = document.createElement('div')
  box.className = 'mf-gem'
  box.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'
  box.innerHTML = `<div class="stamp ${g.kind}${g.kind === 'question' || g.text ? ' long' : ''}" style="${vars}"><div class="sheet">${drawn}${number(g)}</div></div>`
  document.body.append(box)
  const el = box.firstElementChild as HTMLElement
  // The words beside the number make way for it: a five-figure one is wider than most.
  const num = el.querySelector<HTMLElement>('.nth')!
  for (const gap of el.querySelectorAll<HTMLElement>('.gap')) gap.style.width = `${Math.max(130, num.offsetWidth + 20)}px`
  const whole = el.querySelector('.said')?.textContent ?? ''
  const cut = capped(el)
  const sheet = el.querySelector<HTMLElement>('.sheet')!, tall = Math.max(600, sheet.scrollHeight), d = teeth(420, tall)
  sheet.style.cssText = `height:${tall}px;clip-path:path('${d}')`
  for (const sun of el.querySelectorAll<SVGElement>('.sun')) {
    const { offsetWidth: w, offsetHeight: h } = sun.parentNode as HTMLElement, q = Math.max(0.6, Math.min(1.16, h / 262))
    sun.setAttribute('viewBox', [-w / 2, -h / 2, w, h].map((v) => f(v / q)).join(' '))
    sun.style.cssText = `--mx:${f((w / 2 - 26) / q)}px;--my:${f((h / 2 - 12) / q)}px`
  }
  for (const shade of el.querySelectorAll<HTMLElement>('.shade')) shade.style.setProperty('--l', f(Math.max(0.3, Math.min(1.2, shade.offsetHeight / parseFloat(shade.style.getPropertyValue('--h'))))))
  for (const view of el.querySelectorAll<HTMLElement>('[data-cut]')) view.style.clipPath = `path('${bitten(view.offsetWidth, view.offsetHeight, num.offsetWidth + 12, 66)}')`
  box.remove()
  el.insertAdjacentHTML('afterbegin', `<svg class="cast" viewBox="0 0 420 ${tall}" aria-hidden="true"><path d="${d}"/><path class="near" d="${d}"/></svg>`)
  return { html: el.outerHTML, tall, cut, whole }
}
/** The stamp at a share of its own size. */
export const scaled = (stamp: Stamp, z: number): string => `<div class="${z < 0.6 ? 'tiny' : ''}" style="width:${420 * z}px;height:${stamp.tall * z}px"><div style="width:420px;transform-origin:0 0;scale:${z}">${stamp.html}</div></div>`
/** Its size in the strip at the screen's edge: a ring's room, and a little more height. */
export const tinyOf = (tall: number): number => Math.min(34 / 420, 42 / tall)
/** The gem Settings shows its stamp with: made up, as every example there is. */
export const EXAMPLE_GEM: DailyGem = { id: 'example', kind: 'own', note: APP_NAME, nth: 96, asked: false, made: '2026-02-08T06:50:00', seen: 5, words: 'Rest is part of the work.', text: '', from: 'Running', who: '', work: '', say: '', part: '', shots: [] }
