import { useCallback, useEffect, useRef, useState } from 'react'
import { Orb } from './orb'
import { ArrowUpRight, Heart } from 'lucide-react'

import { call, unloaded, unread, useLive } from '@/lib/haligtree'
import { chime } from '@/lib/sound'
import { cn } from '@/lib/cn'
import { useHere } from '@/lib/split'
import { openItems } from '@/lib/open-ways'
import { dayjs, num, plural } from '../../../../main/dates'
import type { LikedPost, LikedSide } from '../../../../main/feed'
import { Page, Tip, toast, typing } from './ui'
import { RowMenu, copyLinkItem, type MenuItem } from './row-menu'
import { dayLinkName } from './day-view'
import { FeedColumns, FeedHeading, FeedSaid, Post, written } from './feed-view'

/**
 * Liked: every post you hearted in the Feed, newest like first, in the Feed's
 * own post look, grouped by when you liked it. Read a page at a time as you scroll, so three thousand likes
 * cost no more to open than thirty.
 */
const PAGE = 30
type Kept = { rows: { day: string; was: string | null }[]; weight: number | null }
const keyOf = (post: LikedPost): string => `${post.type}:${post.id}`
/** Where a post opens: a question or a page is a gem's row. */
const openType = (post: LikedPost): string => (post.type === 'question' || post.type === 'article' ? 'nugget' : post.type)
const readSide = (): Promise<LikedSide> => call<LikedSide>('feed:liked-side')
const NO_SIDE = unread<LikedSide>({ total: 0, notes: 0 })

/** Monday of this week, the groups' week. */
const thisMonday = (): dayjs.Dayjs => dayjs().subtract((dayjs().day() + 6) % 7, 'day').startOf('day')
/** When you liked it, in words: "Liked today", "Liked 3 days ago", then the date. */
export const likedWords = (day: string): string => {
  const days = dayjs().startOf('day').diff(dayjs(day).startOf('day'), 'day')
  return days <= 0 ? 'Liked today' : days === 1 ? 'Liked yesterday' : days < 7 ? `Liked ${days} days ago` : `Liked ${written(day)}`
}
/** Its group: this week, then each month of this year by name, then each year before. */
const groupOf = (day: string): string => {
  const at = dayjs(day)
  if (!at.isBefore(thisMonday())) return 'This week'
  return at.year() === dayjs().year() ? at.format('MMMM') : at.format('YYYY')
}
const likesSaid = (n: number): string => `${plural(n, 'like')}`

export function FeedLiked({ tabs, onOpen }: { tabs: React.ReactNode; onOpen: (type: string, id: string) => void }): React.JSX.Element {
  const side = useLive(readSide, NO_SIDE, [], ['capture', 'item'], 'feed-liked-side')
  const [posts, setPosts] = useState<LikedPost[] | null>(null)
  // How far into the list has been read (rows, not posts: a binned note's like is a row with no post).
  const read = useRef(0)
  const [more, setMore] = useState(false)
  const busy = useRef(false)
  // Unliked here and not yet liked again: a page read while the unlike was still on its way to the
  // database brought the post straight back (L on a row seemed to do nothing).
  const gone = useRef(new Set<string>())
  const [cursor, setCursor] = useState(-1)
  const root = useRef<HTMLDivElement>(null)
  const here = useHere()

  const load = useCallback(async (count = PAGE, fresh = false): Promise<void> => {
    if (busy.current) return
    busy.current = true
    const from = fresh ? 0 : read.current
    const page = await call<{ posts: LikedPost[]; more: boolean }>('feed:liked', from, count)
    read.current = from + count
    const kept = page.posts.filter((one) => !gone.current.has(keyOf(one)))
    setPosts((was) => (fresh || !was ? kept : [...was, ...kept.filter((one) => !was.some((it) => keyOf(it) === keyOf(one)))]))
    setMore(page.more)
    busy.current = false
  }, [])
  useEffect(() => void load(PAGE, true), [load])

  // The next page once the foot of the list comes near, never all at once.
  const foot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const end = foot.current
    if (!end || !more) return
    const watch = new IntersectionObserver(([one]) => one?.isIntersecting && void load(), { rootMargin: '600px 0px' })
    watch.observe(end)
    return () => watch.disconnect()
  }, [more, load, posts])

  const open = (post: LikedPost): void => (chime('open'), onOpen(openType(post), post.id))
  const unlike = async (post: LikedPost): Promise<void> => {
    const list = posts ?? []
    const at = list.findIndex((one) => keyOf(one) === keyOf(post))
    chime('away')
    gone.current.add(keyOf(post))
    setPosts(list.filter((one) => keyOf(one) !== keyOf(post)))
    const kept = await call<Kept>('feed:unlike', keyOf(post))
    const title = post.type === 'day' ? dayLinkName(post.id) : post.title
    toast('Unliked', () => {
      chime('undo')
      gone.current.delete(keyOf(post))
      void call('feed:relike', keyOf(post), kept)
      setPosts((was) => { const next = [...(was ?? [])]; next.splice(Math.min(at, next.length), 0, post); return next })
    }, 'success', undefined, { type: openType(post), id: post.id, title })
  }

  // J and K move, L unlikes, Enter opens: the list's own keys, as Close the day's.
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (!here() || !posts?.length || typing() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const by = event.code === 'KeyJ' || event.key === 'ArrowDown' ? 1 : event.code === 'KeyK' || event.key === 'ArrowUp' ? -1 : 0
      if (by) {
        event.preventDefault()
        const next = Math.max(0, Math.min(posts.length - 1, cursor + by))
        setCursor(next)
        root.current?.querySelector(`[data-liked-row="${next}"]`)?.scrollIntoView({ block: 'nearest' })
        return
      }
      const post = posts[cursor]
      if (!post) return
      if (event.code === 'KeyL') (event.preventDefault(), void unlike(post))
      else if (event.key === 'Enter' && !(event.target as HTMLElement | null)?.closest?.('button, a, [role="link"]')) (event.preventDefault(), open(post))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const menuOf = (post: LikedPost): MenuItem[] => [
    { id: 'open', label: 'Open', icon: <ArrowUpRight className="size-4" />, run: () => open(post) },
    ...openItems(openType(post), post.id),
    { id: 'unlike', label: 'Unlike', hint: 'Take it out of Liked', keys: 'L', icon: <Heart className="size-4" />, run: () => void unlike(post) },
    copyLinkItem(post.type === 'capture' ? post.id : post.type === 'day' ? `day:${post.id}` : `nugget:${post.id}`, post.type === 'day' ? dayLinkName(post.id) : post.title)
  ]

  const waiting = posts === null || unloaded(side)
  // On the top line's right, as Notes' and Reading's words are.
  const said = <FeedSaid data-liked-holds>{side.total ? `${likesSaid(side.total)} on ${plural(side.notes, 'post')}` : 'No likes yet'}</FeedSaid>
  return (
    <Page title="Feed" waiting={waiting} lead={tabs} search={said}>
      <FeedColumns side={null}>
      <div ref={root} data-feed-liked className="flex min-w-0 flex-col px-5 pt-4 pb-16">
          {!posts?.length && !side.total ? (
            <p data-liked-empty className="py-10 text-body text-foreground">Nothing liked yet. Tap the heart on a post in Notes and it is kept here, the newest first.</p>
          ) : (
            <>
              <ol className="flex flex-col">
                {(posts ?? []).map((post, at) => {
                  const group = groupOf(post.likedOn)
                  const heading = at === 0 || groupOf(posts![at - 1].likedOn) !== group
                  return (
                    <li key={keyOf(post)} className="flex flex-col">
                      {heading && <FeedHeading data-liked-group={group}>{group}</FeedHeading>}
                      <RowMenu items={() => menuOf(post)}>
                        <div data-liked-row={at} data-liked-key={keyOf(post)} data-liked-day={post.likedOn} data-liked-focus={at === cursor || undefined}
                          onPointerDown={() => setCursor(at)}
                          className={cn('-mx-3 rounded-lg px-3 pt-4 transition-colors', at === cursor && 'bg-accent/30 ring-1 ring-foreground/10')}>
                          {post.type === 'day' ? (
                            <LikedDay post={post} onOpen={() => open(post)} onUnlike={() => void unlike(post)} />
                          ) : (
                            <ol className="flex flex-col"><Post post={post} onOpen={() => open(post)} onOpenOther={(type, id) => (chime('open'), onOpen(type, id))}
                              likedLine={likedWords(post.likedOn)} onUnlike={() => void unlike(post)} /></ol>
                          )}
                        </div>
                      </RowMenu>
                    </li>
                  )
                })}
              </ol>
              <div ref={foot} data-liked-foot={more ? 'more' : 'end'} className="flex justify-center py-10 text-body text-muted-foreground">
                {more ? <Orb label="Loading more…" /> : posts?.length ? `That is every post you liked, back to ${written(posts.at(-1)!.likedOn, true)}.` : null}
              </div>
            </>
          )}
      </div>
      </FeedColumns>
    </Page>
  )
}

/** A Journal day you liked, on its own line: "You liked the day: 25 Oct". */
function LikedDay({ post, onOpen, onUnlike }: { post: LikedPost; onOpen: () => void; onUnlike: () => void }): React.JSX.Element {
  return (
    <div data-liked-day-row className="flex items-center gap-3 border-b pb-4">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/60 text-[var(--tt-color-text-red)]"><Heart className="size-4" fill="currentColor" /></span>
      <p className="min-w-0 flex-1 text-body text-foreground">
        You liked the day:{' '}
        <button type="button" data-liked-day-open onClick={onOpen} className="rounded-sm font-semibold underline-offset-2 hover:underline">{written(post.id)}</button>
        <span className="block text-control text-muted-foreground">{likedWords(post.likedOn)}{post.likes >= 2 ? ` · liked ${num(post.likes)} times` : ''}</span>
      </p>
      <Tip label="Unlike: take it out of Liked">
        <button type="button" data-feed-reaction="like" aria-pressed aria-label="Unlike" onClick={onUnlike}
          className="flex size-7 items-center justify-center rounded-md text-[var(--tt-color-text-red)] transition-colors hover:bg-foreground/[0.06]">
          <Heart className="size-4" fill="currentColor" />
        </button>
      </Tip>
    </div>
  )
}
