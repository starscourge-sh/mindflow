// An everyday user who keeps the window at whatever size suits the day: narrow beside a browser, middling, wide on a
// big screen. At 900, 1300 and 1700 px, light and dark, they walk Home, Tasks' tabs, the Journal, Writing, Gems,
// Review, Goals, the Calendar, Stats and Settings, open ⌘K and a right-click menu, and read quick capture's
// "Still open" card. Nowhere may a button, tab, menu row, key or short hint break mid-phrase onto a second line, or
// be cut by the edge of its card, pane or window (playbook/reference/look.md: "Labels never wrap or truncate";
// the owner, 12 Dec: "you keep ignoring what i have asked regarding line breaks", and "Ad…" cut off the "Still open"
// card's last button).
//
// The rule it holds every shared part to (ui.tsx ActionRow, SideHint): a row of buttons wraps as whole buttons; a hint
// beside a label stands whole beside it or whole under it.
//   qa/run-one.sh out-x labels-whole            (QA_SHOTS=<folder> keeps a frame of every page at every size)
import { mkdirSync } from 'node:fs'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'

const { check, done } = checks()
const s = await sandbox({ width: 1300, height: 860 })
const { h, page: box, go, size, look, v, electron, close, errors } = s
h.setDefaultTimeout(8000)
const shots = process.env.QA_SHOTS
if (shots) mkdirSync(shots, { recursive: true })
const settle = () => h.waitForTimeout(700)

// Every label on the page that breaks mid-phrase or is cut. A label: a button, tab, menu row, option, key or side hint
// whose words are short (a name, not a paragraph). "Breaks": one run of its words sits on two lines. "Cut": its words
// run past its own box (cut with …), or its box runs past the card, pane or window that clips it.
const audit = (target) => target.evaluate(() => {
  const LABELS = 'button, [role=button], [role=tab], [role=menuitem], [role=menuitemradio], [role=menuitemcheckbox], [role=option], kbd, [data-side-hint], [data-action-row] button'
  const found = []
  const name = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60)
  const where = (el) => {
    const marks = []
    for (let at = el; at && marks.length < 3; at = at.parentElement) {
      const data = [...at.attributes].find((one) => one.name.startsWith('data-') && !/^data-(state|side|align|orientation|slot|radix|highlighted|disabled)/.test(one.name))
      if (data) marks.push(data.name)
    }
    return marks.join(' < ')
  }
  for (const el of document.querySelectorAll(LABELS)) {
    if (el.closest('[contenteditable=true], .ProseMirror, [data-hint-words], [aria-hidden=true], [inert]')) continue
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const box = el.getBoundingClientRect()
    if (box.width < 4 || box.height < 4 || box.bottom < 0 || box.top > innerHeight) continue
    const text = name(el)
    if (!text) continue
    // Mid-phrase: any one short run of its words (a label, a hint: 48 letters at most) laid on two lines, wherever it
    // stands, a heading's hint inside a long button too. Rows that stack a title over a line under it are runs of their
    // own, so they never count; a row's own name (a task's, a note's) is content and may wrap.
    let broken = ''
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const words = node.textContent.trim()
      if (words.length < 3 || words.length > 48 || !words.includes(' ')) continue
      // The person's own words (a goal's name on its card, marked private-text as every name of theirs is) are content too.
      if (node.parentElement?.closest('[data-task-row], [data-row], [data-task-title], [class*=line-clamp], .private-text')) continue
      // A heading inside a card that is a button (a goal's name on its card) is the card's name: content too.
      const head = node.parentElement?.closest('h1, h2, h3, h4')
      if (head && el.contains(head)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const lines = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.bottom / 4)))
      if (lines.size > 1) { broken = words.slice(0, 50); break }
    }
    if (broken) { found.push({ kind: 'breaks', text, run: broken, where: where(el) }); continue }
    if (text.length > 48) continue
    // Cut with "…" inside itself: a short label never is (a title in a row may be: over 30 letters it is a name).
    const style = getComputedStyle(el)
    if (text.length <= 30 && style.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) { found.push({ kind: 'cut inside', text, where: where(el) }); continue }
    // Cut by what clips it: its card or pane (overflow hidden or clip; a sideways scroller is meant to slide), or the window.
    let clip = { left: 0, right: innerWidth }
    for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) {
      const o = getComputedStyle(at).overflowX
      if (o === 'hidden' || o === 'clip') { const r = at.getBoundingClientRect(); clip = { left: Math.max(clip.left, r.left), right: Math.min(clip.right, r.right) }; }
      if (o === 'auto' || o === 'scroll') { clip = null; break }
    }
    // Partly out only: a label wholly out of its clip is one put away on purpose (a fold, a slide).
    if (clip && ((box.right > clip.right + 1 && box.left < clip.right - 2) || (box.left < clip.left - 1 && box.right > clip.left + 2))) found.push({ kind: 'cut by its edge', text, by: Math.round(Math.max(box.right - clip.right, clip.left - box.left)), where: where(el) })
  }
  return found
})
const said = (list) => list.slice(0, 6).map((one) => `${one.kind}: "${one.text}"${one.run && one.run !== one.text ? ` ("${one.run}")` : ''}${one.by ? ` by ${one.by}px` : ''} in ${one.where || 'the page'}`).join('; ')

try {
  // A few tasks in Maybe, as on the owner's Today: its heading and hint are drawn on every Tasks tab.
  const at = await h.evaluate(() => new Date().toISOString())
  // Ones on Today (due today or before), so Today's list has a Maybe heading of its own.
  const tonight = new Date(); tonight.setHours(23, 59, 59, 999)
  const open = (await v('tasks')).filter((t) => t.status === 'open' && !t.light && !t.stepOf && t.dueAt && new Date(t.dueAt) <= tonight).reverse()
  for (const one of open.slice(0, 3)) await v('task:hold', one.id, at)

  const PAGES = [['home'], ['today'], ['upcoming'], ['alltasks'], ['day'], ['weekpage'], ['articles'], ['nuggets'], ['review'], ['goals'], ['calendar'], ['stats'], ['settings']]
  const bad = []
  const said_twice = []
  for (const width of [900, 1300, 1700]) {
    await size(width, 860)
    for (const theme of ['light', 'dark']) {
      await look(theme)
      for (const [view] of PAGES) {
        await go(view); await settle()
        const list = await audit(h)
        if (list.length) bad.push(`${view} at ${width} ${theme}: ${said(list)}`)
        // Review says when a card comes back once, in its tip: its ending and its Decks said it again on one page (13 Dec frames, labels-whole f10, anki f4-5).
        if (view === 'review') said_twice.push(await h.evaluate(() => (document.querySelector('[data-page="review"]')?.innerText.match(/(start to forget|waits? longer)/gi) ?? []).length))
        if (shots && theme === 'dark' || shots && width === 900) await h.screenshot({ path: `${shots}/${view}-${width}-${theme}.png` })
      }
      // ⌘K, and a right-click menu on a task: floating things keep their rows whole too.
      await go('today'); await settle()
      await h.keyboard.press('ControlOrMeta+k'); await settle()
      const palette = await audit(h)
      if (palette.length) bad.push(`⌘K at ${width} ${theme}: ${said(palette)}`)
      if (shots) await h.screenshot({ path: `${shots}/cmdk-${width}-${theme}.png` })
      await h.keyboard.press('Escape'); await settle()
      const row = h.locator('[data-task-row]').first()
      if (await row.count()) {
        await row.click({ button: 'right' }); await settle()
        const menu = await audit(h)
        if (menu.length) bad.push(`a task's menu at ${width} ${theme}: ${said(menu)}`)
        if (shots) await h.screenshot({ path: `${shots}/task-menu-${width}-${theme}.png` })
        await h.keyboard.press('Escape'); await settle()
      }
    }
  }
  check('at 900, 1300 and 1700 px, light and dark, no button, tab, menu row, key or hint on any page breaks mid-phrase or is cut', bad.length === 0, bad.slice(0, 8).join(' | '))
  check('Review says once, not twice, how a card comes back and waits longer', said_twice.length > 0 && said_twice.every((n) => n <= 1), JSON.stringify(said_twice))

  // Home on a wide window: "Next up" and "Questions you're holding" stand side by side, their headings level. They
  // stacked, each a short list over half a bare band, whenever Home had no Tidy and Again lists below them: the two
  // columns were asked of those lists instead (14 Dec skill run).
  await size(1300, 860); await look('light')
  await go('home'); await settle()
  const pair = await h.evaluate(() => {
    const top = (words) => {
      const head = [...document.querySelectorAll('[data-section-head] h2')].find((one) => one.textContent.trim() === words)
      return head ? Math.round(head.getBoundingClientRect().top) : null
    }
    return { next: top('Next up'), questions: top("Questions you're holding") }
  })
  check('Home at 1300 px: "Next up" and "Questions you\'re holding" side by side, headings level', pair.next !== null && pair.questions !== null && Math.abs(pair.next - pair.questions) <= 2, JSON.stringify(pair))

  // Every part of Home wears the section head's chip, its number in an ink dot over the italic heading (the owner,
  // 16 Dec, of the design language page's sample: "you dont use this but i very much like it"). The numbers are Home's
  // own count (main.css mf-sections), so they run 1, 2, 3 as read only if: every head seen has a chip and dot, no dot
  // sets its own number, no dot counts while unseen (a hidden part would leave a gap), and the order the count follows
  // (the page's) is the order read, top to bottom and left to right. The two lists side by side have their chips level.
  const parts = await h.evaluate(() => {
    const root = document.querySelector('.mf-sections[data-page-scroll]')
    if (!root) return { error: 'no counted Home scroller' }
    const seen = (el) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[aria-hidden="true"], [inert]') }
    const heads = [...root.querySelectorAll('[data-section-head]')].filter(seen)
    const dots = [...root.querySelectorAll('.mf-section-n')].filter((dot) => dot.getClientRects().length > 0)
    const where = (el) => { const box = el.getBoundingClientRect(); return { top: Math.round(box.top + root.scrollTop), left: Math.round(box.left) } }
    const rows = heads.map((head) => ({ title: head.querySelector('h2')?.textContent.trim().slice(0, 40), chip: head.querySelector('[data-section-chip]')?.textContent.trim() ?? null, dot: !!head.querySelector('.mf-section-n'), ...where(head) }))
    // Read as a person reads: by top (heads within 4px are one line), then left.
    const read = [...rows].sort((a, b) => (Math.abs(a.top - b.top) > 4 ? a.top - b.top : a.left - b.left)).map((one) => one.title)
    const chipTop = (words) => { const head = heads.find((one) => one.querySelector('h2')?.textContent.trim() === words); const chip = head?.querySelector('[data-section-chip]'); return chip ? Math.round(chip.getBoundingClientRect().top) : null }
    return {
      rows, read,
      unchipped: rows.filter((one) => !one.chip || !one.dot).map((one) => one.title),
      ownNumber: dots.filter((dot) => dot.hasAttribute('data-n')).length,
      hiddenDots: dots.filter((dot) => !seen(dot.closest('[data-section-head]'))).length,
      level: { next: chipTop('Next up'), questions: chipTop("Questions you're holding") }
    }
  })
  check('Home: every part shown has the numbered chip, counted only where seen, numbered 1, 2, 3… in reading order',
    !parts.error && parts.rows.length >= 3 && parts.unchipped.length === 0 && parts.ownNumber === 0 && parts.hiddenDots === 0 && parts.read.join('|') === parts.rows.map((one) => one.title).join('|'),
    JSON.stringify(parts.error ? parts : { unchipped: parts.unchipped, ownNumber: parts.ownNumber, hiddenDots: parts.hiddenDots, page: parts.rows.map((one) => `${one.chip}: ${one.title}`), read: parts.read }))
  check('Home at 1300 px: the chips over "Next up" and "Questions you\'re holding" are level', parts.level?.next != null && parts.level?.questions != null && Math.abs(parts.level.next - parts.level.questions) <= 2, JSON.stringify(parts.level))

  // The Maybe heading in a list beside an open task (about 330 px, as in the owner's picture of 12 Dec): its hint on the
  // heading's line, or whole under it.
  await size(1300, 860); await look('light')
  await go('today'); await settle()
  const first = h.locator('[data-task-row]').first()
  if (await first.count()) { await first.click(); await settle() }
  // Scrolled to its foot as a person does: the list draws only the rows in view.
  await h.evaluate(async () => {
    let box = document.querySelector('[data-task-row]')?.parentElement
    while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement
    for (let n = 0; box && n < 40 && !document.querySelector('[data-on-hold]'); n++) {
      box.scrollTop += box.clientHeight
      await new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)))
    }
    document.querySelector('[data-on-hold]')?.scrollIntoView({ block: 'center' })
  })
  await settle()
  const maybe = await h.evaluate(() => {
    const head = document.querySelector('[data-on-hold]')
    const hint = head?.querySelector('[data-side-hint]')
    if (!head || !hint) return null
    const range = document.createRange()
    range.selectNodeContents(hint)
    const lines = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.bottom / 4))).size
    return { width: Math.round(head.getBoundingClientRect().width), lines, words: hint.textContent, inside: hint.getBoundingClientRect().right <= head.getBoundingClientRect().right + 1 }
  })
  if (shots) await h.screenshot({ path: `${shots}/maybe-beside-a-task.png` })
  // Brought into view, a thing may scroll its own list, never the page's frame: a task's page went up 250px out of it and
  // nothing brought it back (22 Dec, these pictures).
  const pushed = await h.evaluate(() => [...document.querySelectorAll('[data-pane-card]')].map((one) => one.scrollTop))
  check('bringing a row into view never pushes the page out of its frame', pushed.length > 0 && pushed.every((n) => n === 0), JSON.stringify(pushed))
  check('Maybe\'s hint reads on one line, inside its heading, in a list beside an open task', !!maybe && maybe.lines === 1 && maybe.inside, JSON.stringify(maybe))

  // Quick capture's "Still open" card: a question come back, its fact and its three buttons inside the card. The card
  // comes now and then by chance (hint-card.tsx); here every chance says yes, and the box is put away and back as a
  // person's ⌥Space does, which is when it picks its next card.
  await v('settings:set', { hintRate: 1 })
  await box.evaluate(() => { Math.random = () => 0 })
  // The box's own window, by its address: the first window without "?view=" was the guides' ("#view=guides"), so the
  // box was never told it went and the card never came (SKIP below, on every run before 13 Dec).
  await electron.evaluate(({ BrowserWindow }, url) => { BrowserWindow.getAllWindows().find((w) => w.webContents.getURL() === url)?.webContents.send('window:hiding') }, box.url())
  await box.waitForSelector('[data-hint-surface]', { timeout: 6000 }).catch(() => {})
  await box.waitForTimeout(900)
  const card = await box.evaluate(() => {
    const surface = document.querySelector('[data-hint-surface]')
    if (!surface) return null
    const edge = surface.getBoundingClientRect()
    const buttons = [...surface.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => ({ text: b.textContent.trim(), right: Math.round(b.getBoundingClientRect().right), whole: b.scrollWidth <= b.clientWidth + 1 }))
    return { says: surface.textContent.trim().slice(0, 40), right: Math.round(edge.right), buttons }
  })
  if (shots) await box.screenshot({ path: `${shots}/still-open-card.png` })
  // Quick capture and the card under it read as one family (the owner, 13 Dec: "the text sizes are weirdly different
  // here arent they"): every label and control on one step (text-control: the day, the buttons, the card's heading),
  // the writing and the card's words on the next (text-body). Before, the day was 12.75px, the "Write a thought…"
  // hint 17px, the buttons 13.8px, the card's heading 13px under words of 14.9px. Keycaps keep their own step.
  const familyOf = () => box.evaluate(() => {
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const steps = [0.8125 * root, 0.875 * root]
    const odd = []
    const seen = new Set()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!n.textContent.trim() || !el || seen.has(el) || el.closest('kbd, svg, [data-sonner-toaster], [role=status]') || !el.checkVisibility({ opacityProperty: true })) continue
      const r = el.getBoundingClientRect()
      if (r.width < 1 || r.bottom < 0 || r.top > innerHeight) continue
      seen.add(el)
      const px = parseFloat(getComputedStyle(el).fontSize)
      if (!steps.some((one) => Math.abs(one - px) < 0.2)) odd.push(`${n.textContent.trim().slice(0, 24)} ${px.toFixed(2)}px`)
    }
    const hint = document.querySelector('.ProseMirror p.is-editor-empty')
    const hintPx = hint ? parseFloat(getComputedStyle(hint, '::before').fontSize) : steps[1]
    if (Math.abs(hintPx - steps[1]) >= 0.2) odd.push(`the "Write a thought…" hint ${hintPx.toFixed(2)}px`)
    // The card's heading whole beside its votes, which show only on pointing ("Came …" for buttons nobody could see).
    const head = document.querySelector('[data-hint-mark] .truncate')
    if (head && head.scrollWidth > head.clientWidth + 1) odd.push(`the heading "${head.textContent}" cut`)
    return { odd, card: !!document.querySelector('[data-hint-surface]') }
  })
  const family = await familyOf()
  check('quick capture and its "Still open" card: labels and controls on one step, the writing on the next, nothing a third size', family.card && family.odd.length === 0, JSON.stringify(family))
  // Quick capture's own row, its card and any notice in it, by the same rule as the pages.
  const inBox = await audit(box)
  check('in quick capture, no button, key, hint or notice breaks mid-phrase or is cut', inBox.length === 0, said(inBox))
  if (!card) console.log('SKIP the "Still open" card: no question came back in this seed (none open, or held back today)')
  else check('the "Still open" card keeps every button whole and inside its edge', card.buttons.length > 0 && card.buttons.every((b) => b.whole && b.right <= card.right - 1), JSON.stringify(card))
  // The same box with a note of yours come back ("Still in your Inbox", "Came back"): no question this time, a hint.
  await box.evaluate(() => { let n = 0; Math.random = () => (n++ === 0 ? 0 : 0.9) })
  await electron.evaluate(({ BrowserWindow }, url) => { BrowserWindow.getAllWindows().find((w) => w.webContents.getURL() === url)?.webContents.send('window:hiding') }, box.url())
  await box.waitForSelector('[data-hint-card]', { timeout: 6000 }).catch(() => {})
  await box.waitForTimeout(900)
  const hinted = await familyOf()
  if (shots) await box.screenshot({ path: `${shots}/came-back-card.png` })
  check('quick capture and a note come back: one step for labels and controls, one for writing, its heading whole', hinted.card && hinted.odd.length === 0, JSON.stringify(hinted))
  const thrown = errors.filter((e) => /PAGEERROR/.test(e))
  check('no page error on the way', thrown.length === 0, thrown.slice(0, 3).join(' | '))
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
