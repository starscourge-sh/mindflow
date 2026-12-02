// A look at every kind of Feed card, as an everyday reader scrolls it: Connect, Reframe, Stretch, Surprise (made by the
// Apple Intelligence stand-in, HALIGTREE_QA_CAPS=ai), the review card turned to its answer, and the posts, pairs and
// check-backs around them. For the owner's 27 and 29 Nov shots: a "From" drawn as a tall grain box far under its card,
// its name cut with room to spare, a Connect joining two parts of one saved chat on the word "saved" (and on "walk",
// 2 Dec), and a Check back with its avatar alone and its calendar icon on a line of its own.
// Checks: each "From" is one line of plain link (no box, no grain, no padding) sitting right under its card's words;
// a name is cut only when the row truly has no room; no card's words are clamped or cut; a Connect joins two different
// things (neither lifted from the other, nor both from one capture, page or source) on a word that means something.
// Pictures of each kind, light and dark, go to QA_SHOTS (default: a folder in the system's temp dir).
// Run on a copy of the seeded sandbox: QA_ARGS=--sandbox QA_DATA=<copy> HALIGTREE_QA_AWAY=1 node qa/zz-feed-cards.mjs
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

if (!process.env.QA_DATA) throw new Error('QA_DATA: a copy of the seeded sandbox')
const SHOTS = process.env.QA_SHOTS || join(tmpdir(), 'zz-feed-cards')
mkdirSync(SHOTS, { recursive: true })
const { check, done } = checks()
const until = async (h, what, ms = 10_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await h.waitForTimeout(200)) if (await what()) return true
  return false
}
const sql = (s, query, ...args) => s.electron.evaluate((_, [q, a]) => globalThis.qaFeedSql(q, ...a), [query, args])
// The words a Connect may not be joined on (insight-checks.ts PLAIN, the ones the owner met).
const PLAIN = ['saved', 'save', 'note', 'notes', 'link', 'links', 'chat', 'post', 'comment', 'free', 'version', 'thing', 'things']

process.env.HALIGTREE_QA_CAPS = 'ai'
const s = await sandbox({ width: 1400, height: 900 })
try {
  const { h, v, go, both } = s
  // A decision due today, so the Feed shows a "Check back" card (the owner's 2 Dec shot: an avatar alone, the calendar
  // icon on its own line, the decision's name in a tall grain box).
  const [party] = await sql(s, "select id from captures where kind = 'checkback' and fields like '%It happens at my party%' limit 1")
  if (party) {
    const noon = new Date(); noon.setHours(12, 0, 0, 0)
    await sql(s, "update captures set fields = json_remove(json_set(fields, '$.back', ?), '$.heldAt') where id = ?", noon.toISOString(), party.id)
    await sql(s, 'delete from feed_checkback_off')
    await h.reload(); await h.waitForTimeout(2000)
  }
  await go('feed')
  const cards = h.locator('[data-feed-post="insight"]')
  await until(h, async () => (await cards.count()) >= 3, 15_000)
  // The whole day made (at most nine), so as many kinds as the day's draw gives are on the page.
  for (let turn = 0; turn < 6; turn++) (await v('feed:insights:make'), await h.waitForTimeout(600))
  await go('feed')
  await h.waitForTimeout(1200)
  const levels = await cards.evaluateAll((all) => [...new Set(all.map((one) => one.dataset.insight))])
  check('the day shows insight cards', levels.length > 0, levels.join(', '))
  for (const level of ['connect', 'reframe', 'stretch', 'surprise']) if (!levels.includes(level)) console.log(`(no ${level} card in today's draw: not looked at)`)

  // Every "From" row: one line, a plain link, right under its card's panel.
  const rows = await h.locator('[data-insight-sources]').evaluateAll((all) => all.map((row) => {
    const card = row.closest('[data-feed-post]')
    const panel = card.querySelector('[data-insight-panel]')
    const line = parseFloat(getComputedStyle(row).lineHeight) || 20
    const items = [...row.querySelectorAll('li')].map((li) => {
      const link = li.firstElementChild
      const name = li.querySelector('[data-insight-source-name]')
      const look = getComputedStyle(link)
      return {
        title: li.title,
        tall: li.getBoundingClientRect().height,
        boxed: look.backgroundImage !== 'none' || parseFloat(look.paddingTop) + parseFloat(look.paddingBottom) > 4 || parseFloat(look.marginTop) > 4,
        cut: !!name && name.scrollWidth > name.clientWidth + 1,
        // Cut with room to spare: the name is cut while its line is narrower than the row it sits in.
        roomy: !!name && name.scrollWidth > name.clientWidth + 1 && li.getBoundingClientRect().width < row.getBoundingClientRect().width - 80
      }
    })
    return { level: card.dataset.insight, line, gap: row.getBoundingClientRect().top - panel.getBoundingClientRect().bottom, items }
  }))
  check('every insight card has a "From" row', rows.length === (await cards.count()), `${rows.length} of ${await cards.count()}`)
  const tall = rows.flatMap((row) => row.items.filter((one) => one.tall > row.line * 1.4).map((one) => `${row.level} "${one.title}" ${Math.round(one.tall)}px`))
  check('no "From" name is taller than one line', !tall.length, tall.join('; '))
  const boxed = rows.flatMap((row) => row.items.filter((one) => one.boxed).map((one) => `${row.level} "${one.title}"`))
  check('no "From" name is drawn as a box (no grain, no padding, no margin)', !boxed.length, boxed.join('; '))
  const far = rows.filter((row) => row.gap > 12).map((row) => `${row.level} ${Math.round(row.gap)}px`)
  check('each "From" sits right under its card\'s words (12px or less)', !far.length, far.join('; '))
  const roomy = rows.flatMap((row) => row.items.filter((one) => one.roomy).map((one) => `${row.level} "${one.title}"`))
  check('a name is never cut while its row has room', !roomy.length, roomy.join('; '))

  // Every name a note offers in the Feed (a check-back's title, too) is a line of text, never the note's foot band.
  const bands = await h.locator('[data-page="feed"] [data-offer-note]').evaluateAll((all) => all.filter((one) => getComputedStyle(one).backgroundImage !== 'none' || parseFloat(getComputedStyle(one).marginTop) > 4).map((one) => one.textContent))
  check('no note name in the Feed draws as a grain band', !bands.length, bands.join('; '))

  // No card's words clamped or cut: insight words, a check-back's lines.
  const clipped = await h.locator('[data-insight-quote], [data-insight-words], [data-checkback-call], [data-checkback-ask], [data-checkback-reopen]').evaluateAll((all) => all.filter((one) => {
    const look = getComputedStyle(one)
    return (look.webkitLineClamp && look.webkitLineClamp !== 'none') || one.scrollHeight > one.clientHeight + 1 || one.scrollWidth > one.clientWidth + 1
  }).map((one) => one.textContent.slice(0, 60)))
  check('no card\'s words are clamped or cut', !clipped.length, clipped.join('; '))

  // Check back: laid out as every post, the header beside the avatar, the decision one line, its lines, the actions.
  const back = h.locator('[data-feed-post="checkback"]').first()
  check('the Feed shows a "Check back" card to look at', (await back.count()) === 1)
  if (await back.count()) {
    const shape = await back.evaluate((card) => {
      const box = (sel) => card.querySelector(sel)?.getBoundingClientRect()
      const avatar = card.querySelector('[data-avatar], .rounded-full')?.getBoundingClientRect()
      const head = box('[data-checkback-head]')
      const header = card.querySelector('[data-feed-account]')?.getBoundingClientRect()
      const line = parseFloat(getComputedStyle(card.querySelector('[data-checkback-head]')).lineHeight) || 24
      const icon = card.querySelector('[data-checkback-head] svg')?.getBoundingClientRect()
      return { headTall: head?.height ?? 0, line, headerBeside: !!avatar && !!header && header.top < avatar.bottom && header.bottom > avatar.top,
        iconOnLine: !!icon && !!head && icon.top >= head.top - 1 && icon.bottom <= head.bottom + 1 }
    })
    check('its header (You, what it is, when) sits beside the avatar, not above it', shape.headerBeside, JSON.stringify(shape))
    check('"Check back:" and the decision\'s name are one line, the calendar icon on it', shape.headTall <= shape.line * 1.4 && shape.iconOnLine, JSON.stringify(shape))
    check('it reads its call, question and what would reopen it', (await back.locator('[data-checkback-call], [data-checkback-ask], [data-checkback-reopen]').count()) >= 1)
  }

  // Connect: two different things, joined on a phrase that says something, never one word.
  const day = await v('feed:insights')
  for (const card of day.cards.filter((one) => one.level === 'connect')) {
    const [a, b] = card.sources
    const originOf = async (one) => one.type === 'capture'
      ? (await sql(s, "select coalesce(origin_id, page_url, nullif(lower(trim(medium)), '')) as o from captures where id = ?", one.id))[0]?.o ?? null
      : one.type === 'highlight' ? null
        : (await sql(s, "select coalesce((select coalesce(c.origin_id, c.page_url) from captures c where c.id = nuggets.capture_id), capture_id, nullif(lower(trim(medium)), '')) as o from nuggets where id = ?", one.id))[0]?.o ?? null
    const [oa, ob] = [await originOf(a), await originOf(b)]
    const same = a.id === b.id || (oa && (oa === ob || oa === b.id)) || (ob && ob === a.id)
    check('a Connect joins two different things, not two parts of one', !same, `${a.title} (${oa ?? 'its own'}) + ${b.title} (${ob ?? 'its own'})`)
    check('a Connect is joined on a phrase of two words or more, never one plain word', card.quote.trim().split(/\s+/).length >= 2 && !PLAIN.includes(card.quote.trim().toLowerCase()), card.quote)
  }
  if (await h.locator('[data-feed-post="insight"][data-insight="connect"]').count()) {
    const said = (await h.locator('[data-feed-post="insight"][data-insight="connect"] [data-insight-quote]').first().innerText()).trim()
    check('a Connect says what both come back to', /^Both come back to “.+”$/.test(said), said)
  }

  // Pictures: each kind of card, light and dark.
  const kinds = await h.locator('[data-page="feed"] [data-feed-post]').evaluateAll((all) => [...new Set(all.map((one) => one.dataset.feedPost === 'insight' ? `insight-${one.dataset.insight}` : one.dataset.feedPost))])
  for (const kind of kinds) {
    const one = kind.startsWith('insight-') ? h.locator(`[data-feed-post="insight"][data-insight="${kind.slice(8)}"]`).first() : h.locator(`[data-feed-post="${kind}"]`).first()
    await one.scrollIntoViewIfNeeded()
    await h.waitForTimeout(250)
    await both(join(SHOTS, kind), one)
  }
  console.log(`pictures of ${kinds.join(', ')} in ${SHOTS}`)

  // The review card turned to its answer: the whole answer, nothing clamped.
  const quiz = h.locator('[data-feed-post="quiz"]').first()
  if (await quiz.count()) {
    await quiz.scrollIntoViewIfNeeded()
    await quiz.locator('[data-feed-quiz-show]').click()
    await quiz.locator('[data-feed-quiz-answer]').waitFor({ timeout: 3000 }).catch(() => {})
    const cut = await quiz.locator('[data-feed-quiz-answer], [data-feed-quiz-prompt]').evaluateAll((all) => all.filter((one) => {
      const look = getComputedStyle(one)
      return (look.webkitLineClamp && look.webkitLineClamp !== 'none') || one.scrollHeight > one.clientHeight + 1
    }).length)
    check('the review card shows its whole question and answer', cut === 0, `${cut} cut`)
    await both(join(SHOTS, 'quiz-answer'), quiz)
  } else console.log('(no review card due today: not looked at)')
  check('no page errors', !s.errors.length, s.errors.join(' | '))
} finally {
  await s.close()
}
done()
