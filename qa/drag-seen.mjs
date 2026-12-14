// A drag as a person makes it, with the real mouse (down, several moves, up), and the carried card read against the
// pointer on every frame the page draws, in the page itself: where it is born, how far it ever strays from the hand,
// and what its words say just before letting go. A card that is born elsewhere, trails the pointer or jumps fails.

/**
 * `from`: the thing taken hold of (a selector, its first match on show); `path`: where the hand goes, in [dx, dy] from
 * the spot taken hold of, each reached in several moves; `at`: where on it to take hold ({ x, y } from its top left).
 * `up`: false keeps the button down (the caller lets go, or presses Escape). Returns, in pixels:
 *   born   how far the card was from the pointer the first frame it showed (0 when the pointer is on it);
 *   stray  the most the card's offset from the pointer changed from its first, while carried;
 *   frames how many frames were read with the card up; words: its words on the last of them; left: whether it showed at all.
 */
export async function dragSeen(h, from, path, { at = null, up = true, shot = null, settle = 140, hold = 0 } = {}) {
  const thing = h.locator(from).first()
  await thing.scrollIntoViewIfNeeded().catch(() => {})
  const box = await thing.boundingBox()
  if (!box) return { left: false, why: `nothing on show at ${from}` }
  const grab = { x: box.x + (at?.x ?? Math.min(40, box.width / 2)), y: box.y + (at?.y ?? box.height / 2) }
  await h.mouse.move(grab.x, grab.y)
  await h.waitForTimeout(120)
  // Read after each frame is drawn (a task queued from the frame's own callback runs once the whole frame, the app's own
  // motion included, is laid out), so the card is read where the person saw it, against where the pointer was then.
  await h.evaluate(() => {
    const seen = (window.__dragSeen = { frames: [], x: 0, y: 0, on: true })
    const move = (event) => ((seen.x = event.clientX), (seen.y = event.clientY))
    window.addEventListener('pointermove', move, true)
    let n = 0
    // The pointer as the frame began: what the page drew this frame answers to it, not to a move that came in after.
    const read = ({ x, y }) => {
      const cards = [...document.querySelectorAll('[data-carried-card], [data-drag-card]')].map((one) => ({ one, box: one.getBoundingClientRect() }))
        .filter(({ one, box }) => {
          // Seen: wider than nothing, and not faded out by anything round it.
          let shown = box.width > 0 ? 1 : 0
          for (let at = one; at && at !== document.body && shown > 0.05; at = at.parentElement) shown *= Number(getComputedStyle(at).opacity)
          one.shown = shown
          return shown > 0.05
        })
      const card = cards.at(-1)
      // Whose card it is: the split's (split-drop.tsx, the edges, the Bin, the sidebar's places), a list's own (sortable.tsx's
      // lifted picture), or another; with how faded it was, so a red names the card that left the hand.
      const owner = (one) => `${one.closest('[data-split-card]') ? 'split' : one.closest('.mf-drag-picture') ? 'list' : one.getAttributeNames().find((name) => name.startsWith('data-') && name !== 'data-carried-card') ?? 'other'}@${Math.round(one.shown * 100) / 100}`
      if (card) {
        const b = card.box
        // How far the pointer is outside the card (0: on it).
        const off = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom))
        // `nx`, `ny`: the pointer as the card is read, should a move have come in since the frame began.
        seen.frames.push({ x, y, nx: seen.x, ny: seen.y, t: Math.round(performance.now()), dx: b.left + b.width / 2 - x, dy: b.top + b.height / 2 - y, off, w: b.width, h: b.height, words: [...card.one.querySelectorAll('[data-drag-label]')].at(-1)?.textContent ?? '', owner: owner(card.one), all: cards.map(({ one, box: b }) => `${owner(one)} ${Math.round(b.left + b.width / 2 - x)},${Math.round(b.top + b.height / 2 - y)}`).join(' + ') })
      }
      if (seen.on && ++n < 900) requestAnimationFrame(() => { const at = { x: seen.x, y: seen.y }; setTimeout(() => read(at), 0) })
      else window.removeEventListener('pointermove', move, true)
    }
    requestAnimationFrame(() => { const at = { x: seen.x, y: seen.y }; setTimeout(() => read(at), 0) })
  })
  await h.mouse.down()
  let last = { x: 0, y: 0 }
  for (const [dx, dy] of path) {
    // Several moves to each spot, as a hand gives them, a frame or so apart.
    const steps = 8
    for (let i = 1; i <= steps; i++) {
      await h.mouse.move(grab.x + last.x + ((dx - last.x) * i) / steps, grab.y + last.y + ((dy - last.y) * i) / steps)
      await h.waitForTimeout(16)
    }
    last = { x: dx, y: dy }
    await h.waitForTimeout(settle)
    if (shot) await h.screenshot({ path: `${shot}-${path.indexOf(path.find((one) => one[0] === dx && one[1] === dy))}.png` }).catch(() => {})
  }
  if (shot) await h.screenshot({ path: `${shot}.png` }).catch(() => {})
  await h.waitForTimeout(hold)
  const frames = await h.evaluate(() => ((window.__dragSeen.on = false), window.__dragSeen.frames))
  if (up) await h.mouse.up()
  if (!frames.length) return { left: false, frames: 0 }
  const first = frames[0]
  const stray = Math.max(...frames.map((one) => Math.hypot(one.dx - first.dx, one.dy - first.dy)))
  // Sideways alone (a list's card steps up or down clear of the drop line, gliding), the most it ever moved in one frame
  // past what the pointer moved in it (a jump: resting by a place while the hand moves on is none), and where it ended
  // against where it was born.
  const strayX = Math.max(...frames.map((one) => Math.abs(one.dx - first.dx)))
  const jumps = frames.slice(1).map((one, i) => Math.hypot(one.x + one.dx - frames[i].x - frames[i].dx, one.y + one.dy - frames[i].y - frames[i].dy) - Math.hypot(one.x - frames[i].x, one.y - frames[i].y))
  const jump = Math.max(0, ...jumps)
  const final = frames.at(-1)
  // The frames round the worst one, as read: when, the pointer as the frame began and as the card was read, the card's
  // offset from the first, its words. Says whether the card missed a move, ran ahead of one, or was pulled.
  const worstAt = jumps.indexOf(jump) + 1
  const worst = jump > 0 ? `first frame's card ${first.owner}; ` + frames.slice(Math.max(0, worstAt - 2), worstAt + 2).map((one) => `${one.t}ms ptr ${Math.round(one.x)},${Math.round(one.y)} read ${Math.round(one.nx)},${Math.round(one.ny)} off ${Math.round(one.dx - first.dx)},${Math.round(one.dy - first.dy)} “${one.words}” card ${one.owner}${one.all.includes(' + ') ? ` (all shown: ${one.all})` : ''}`).join(' | ') : ''
  return { left: true, frames: frames.length, born: Math.round(first.off), stray: Math.round(stray), strayX: Math.round(strayX), jump: Math.round(jump), end: Math.round(Math.hypot(final.dx - first.dx, final.dy - first.dy)), words: final.words, worst }
}

/**
 * An everyday user carries things with the mouse (qa/gestures.mjs): a page down the sidebar's Writing tree, held over a
 * page inside an open folder, onto Favorites; a row of Writing's list; a tab off its row. `go` opens a page as the app's
 * own message does; `check(name, ok, detail)` records each step.
 */
export async function carryWalk(h, go, check) {
  const said = (r) => (r.left ? `born ${r.born}px from the pointer, strayed ${r.stray}px (${r.strayX}px sideways, at most ${r.jump}px in one frame, ${r.end}px at the end) over ${r.frames} frames, said “${r.words}”` : 'no card came up')
  // On the hand: the card keeps the offset it was taken hold of at, within 2px, every frame (the owner, 13 Dec: "the actual
  // grab cursor was way above where the drag item popped in").
  const onHand = (r) => r.left && r.frames >= 10 && r.born <= 4 && r.stray <= 2
  // Carried across places it may glide by (the edges' cards pulling it): born on the hand, sideways always on it, never a jump.
  const heldClear = onHand
  const tree = () => h.evaluate(() => ({
    rows: [...document.querySelectorAll('[data-side-tab-tree] [data-drag-open]')].map((one) => ({ open: one.dataset.dragOpen, text: one.textContent.trim().slice(0, 40), y: one.getBoundingClientRect().top, folder: one.closest('[data-no-twig]')?.previousElementSibling?.querySelector('[data-side-folder]')?.dataset.sideFolder ?? one.closest('[data-no-twig]')?.parentElement?.querySelector('[data-side-folder]')?.dataset.sideFolder ?? null,
      // Every open folder it hangs under, nearest first, by name.
      within: (() => { const names = []; for (let at = one.closest('[data-folder-group]'); at; at = at.parentElement?.closest('[data-folder-group]')) names.push(at.dataset.folderName); return names })() })),
    folders: [...document.querySelectorAll('[data-side-tab-tree] [data-side-folder]')].map((one) => ({ id: one.dataset.sideFolder, name: one.dataset.folderName, y: one.getBoundingClientRect().top }))
  }))
  const lit = () => h.evaluate(() => [...document.querySelectorAll('[data-queue-hot]')].map((one) => one.dataset.folderGroup ? `folder “${one.dataset.folderName}” with its rows` : one.dataset.sideTabTree ? 'all of Writing' : one.dataset.sideDrop ? `${one.dataset.sideDrop}` : one.dataset.folderName ? `row “${one.dataset.folderName}”` : one.tagName))
  const words = () => h.evaluate(() => document.querySelector('[data-split-card] [data-drag-label]')?.textContent ?? '')
  const inView = (one) => one.y > 60 && one.y < 840
  // Writing as the sidebar's tab, picked as a person picks it.
  // (The owner's way: Journal's and Writing's right-click › “Move to top”, then Writing's tab, so its tree is the sidebar.
  // The top shows its tabs from two up.)
  // (The owner's own look already has Writing's tree as the sidebar, with no tabs at the top: nothing to pick there.)
  const treeShown = () => h.locator('[data-side-tab-tree="articles"]').count()
  for (const name of ['Journal', 'Writing']) {
    if ((await h.locator('[data-top-tab="articles"]').count()) || (await treeShown())) break
    await h.locator(`button[data-side-row][aria-label="${name}"]`).first().click({ button: 'right' }); await h.waitForTimeout(500)
    const lines = await h.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((one) => one.textContent.trim()))
    await h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Move to top/ }).first().click({ timeout: 5000 }).catch(() => console.log(`(no “Move to top” in ${name}'s menu: ${lines.join(' / ')})`)); await h.waitForTimeout(900)
  }
  if (await h.locator('[data-top-tab="articles"]').count()) { await h.locator('[data-top-tab="articles"]').first().click({ timeout: 5000 }); await h.waitForTimeout(1000) }
  // The tree lies under Favorites: scrolled to with the wheel, as a person does, until its first row is near the top.
  const side = await h.locator('[data-side-tab-tree]').first().boundingBox()
  for (let i = 0; i < 12 && side; i++) {
    const top = await h.evaluate(() => document.querySelector('[data-side-tab-tree]')?.getBoundingClientRect().top ?? 0)
    if (top < 140) break
    await h.mouse.move(side.x + side.width / 2, 300); await h.mouse.wheel(0, Math.min(240, top - 100)); await h.waitForTimeout(350)
  }
  let t = await tree()
  // A loose page with another loose page above it, so a hand moving about on its row never meets a folder's row.
  const loose = t.rows.find((one, i) => !one.folder && inView(one) && i > 0 && !t.rows[i - 1].folder && t.rows[i - 1].open)
  const carried = loose && `[data-side-tab-tree] [data-drag-open="${loose.open}"]`
  if (!loose) check('Everyday user: Writing\'s tree in the sidebar has a loose page to carry', false, JSON.stringify(t.rows.slice(0, 4)))
  else {
    const r = await dragSeen(h, carried, [[0, 6], [30, 3], [70, -5], [40, 7], [10, 2]])
    check('Everyday user: a page carried about among the sidebar\'s loose pages rides on the hand from its first frame, never off by more than 4px, and says nothing where letting go moves nothing',
      onHand(r) && r.words === '', said(r))
    await h.waitForTimeout(700)
    // A folder opened as a person opens it (a click on its row), then the page held over a row inside it.
    let held = null
    for (const folder of t.folders.filter(inView).slice(0, 5)) {
      await h.locator(`[data-side-tab-tree] [data-side-folder="${folder.id}"]`).first().click(); await h.waitForTimeout(800)
      t = await tree()
      held = t.rows.find((one) => one.folder === folder.id && inView(one))
      if (held) { held.name = folder.name; break }
    }
    // The page to carry brought into sight with the wheel, then read where everything lies.
    await h.locator(carried).first().scrollIntoViewIfNeeded().catch(() => {}); await h.waitForTimeout(400)
    t = await tree()
    if (held) held = { ...held, ...t.rows.find((one) => one.open === held.open) }
    // Out of the Bin's reach (it draws a card in from 200px, split-drop.tsx NEAR): the folder opened above pushed the
    // page down beside the Bin on the owner's long sidebar, and its pull, not the folder, moved the card. Another loose
    // page in sight is taken then; the Bin's own pull is the next step's.
    const bin = await h.evaluate(() => { const b = document.querySelector('[data-bin-drop]')?.getBoundingClientRect(); return b ? { x: b.left + b.width / 2, y: b.top + b.height / 2 } : null })
    const clear = (one) => !bin || Math.abs(bin.y - one.y) > 240
    // A loose page first; else a page in another folder, as a person moves a page from one folder to another. On the
    // owner's book the loose pages lie under all eleven folders, pushed past the Bin's reach once a folder opens, and the
    // run failed as if no folder had opened (round 4, 14 Dec: "from" was none, "app ideas" open with its pages in sight).
    const elsewhere = (one) => one.open && one.folder && !(one.within ?? []).includes(held?.name)
    const from = [t.rows.find((one) => one.open === loose.open), ...t.rows.filter((one) => !one.folder && one.open), ...t.rows.filter(elsewhere)].find((one) => one && inView(one) && clear(one) && one.open !== held?.open)
    const carried2 = from && `[data-side-tab-tree] [data-drag-open="${from.open}"]`
    if (!held || !inView(held)) check('Everyday user: a folder in the sidebar opens onto its pages', false, JSON.stringify({ folders: t.folders, held }))
    else if (!from) check('Everyday user: a page to carry is in sight beside the open folder, clear of the Bin', false, JSON.stringify({ held, rows: t.rows.filter(inView).map((one) => ({ text: one.text, y: Math.round(one.y), folder: one.folder })), bin }))
    else {
      const r2 = await dragSeen(h, carried2, [[0, -8], [12, held.y - from.y]], { up: false, hold: 450, shot: process.env.QA_SHOTS && `${process.env.QA_SHOTS}/into-folder` })
      const hot = await lit(), say = await words()
      check(`Everyday user: held over a page inside an open folder, the folder and its rows light as one and the card says “Move into “${held.name}””`,
        hot.length === 1 && hot[0] === `folder “${held.name}” with its rows` && say === `Move into “${held.name}”` && heldClear(r2) && r2.end <= 4, `lit: ${hot.join(', ') || 'nothing'}; ${said({ ...r2, words: say })}`)
      await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
      // Taken down beside the Bin, then off quickly up the sidebar: the Bin's pull fades as the hand leaves and the card
      // moves with the hand all the way, never trailing it. Each fading step of the pull set off a glide, and the card fell
      // up to 92px behind a quick hand (the owner's book, 14 Dec), then caught up.
      if (bin) {
        const near = bin.y - 70 - (from.y + 14)
        const r3 = await dragSeen(h, carried2, [[0, 8], [0, near], [0, near - 360]], { up: false, settle: 300 })
        check('Everyday user: a page carried down beside the Bin and quickly away from it keeps up with the hand: off its pace by at most 14px in a frame and 30px in all (the pull alone, never a lag)',
          r3.left && r3.frames >= 10 && r3.jump <= 14 && r3.stray <= 30, `${said(r3)}; round the worst frame: ${r3.worst}`)
        await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
      }
    }
    // Favorites while a page is carried: a place a row tall with its words in it, the name said once, never bare words.
    // The sidebar wheeled back to its top first, and a page in the open folder carried, so Favorites is in sight.
    for (let i = 0; i < 15; i++) {
      const top = await h.evaluate(() => document.querySelector('[data-side-heading="pinned"]')?.getBoundingClientRect().top ?? 999)
      if (top > 70) break
      await h.mouse.move(120, 400); await h.mouse.wheel(0, -Math.min(240, 100 - top)); await h.waitForTimeout(350)
    }
    t = await tree()
    const near = t.rows.find((one) => one.folder && inView(one)) ?? t.rows.find(inView)
    const r5 = await dragSeen(h, `[data-side-tab-tree] [data-drag-open="${near?.open}"]`, [[0, -10], [14, -24]], { up: false, shot: process.env.QA_SHOTS && `${process.env.QA_SHOTS}/fav` })
    await h.waitForTimeout(400)
    const fav = await h.evaluate(() => {
      const well = [...document.querySelectorAll('[data-side-drop="pinned"] [data-drop-well]')].find((one) => one.getBoundingClientRect().height >= 24)
      // Counted in the sidebar only: a sidebar not found counts nothing, never the whole window.
      const side = document.querySelector('[data-side-drop="pinned"]')?.closest('nav')
      const names = [...(side?.querySelectorAll('*') ?? [])].filter((one) => one.children.length === 0 && /^Favorites\s*$/.test(one.textContent ?? '') && one.getBoundingClientRect().height > 0).length
      const b = well?.getBoundingClientRect()
      return { well: well?.textContent ?? null, box: b ? { x: b.left + 40, y: b.top + b.height / 2, h: Math.round(b.height) } : null, names, bare: /Drop here to add/.test(document.body.innerText) }
    })
    let over = { words: '', hot: [], grown: 1 }
    if (fav.box) {
      await h.mouse.move(fav.box.x, fav.box.y, { steps: 10 }); await h.waitForTimeout(450)
      over = { words: await words(), hot: await lit(), grown: await h.evaluate(() => { const well = document.querySelector('[data-side-drop="pinned"][data-queue-hot] [data-drop-well]'); return well ? parseFloat(getComputedStyle(well).scale) || 1 : 1 }) }
    }
    check('Everyday user: carrying a page, Favorites shows a row-sized place with "Add to Favorites" in it, named once; over it, Favorites alone lights (never the sidebar round it), grows, and the card says "Add to Favorites" on the hand',
      fav.well === 'Add to Favorites' && fav.names <= 1 && !fav.bare && over.words === 'Add to Favorites' && over.hot.length === 1 && over.hot[0] === 'pinned' && over.grown > 1 && onHand(r5),
      `${JSON.stringify(fav)}; over it: ${JSON.stringify(over)}; ${said(r5)}`)
    // Let go there: the page is in Favorites' list (the owner, 13 Dec: "the drag to favoristes, just looks like... a label now a place").
    await h.mouse.up(); await h.waitForTimeout(1200)
    const pinnedNow = await h.evaluate((open) => [...document.querySelectorAll('[data-side-drop="pinned"] [data-drag-open], [data-side-drop="pinned"] [data-side-thing]')].some((one) => (one.dataset.dragOpen ?? one.closest('[data-drag-open]')?.dataset.dragOpen) === open), near?.open)
    check('Everyday user: a page let go on Favorites lands in Favorites\' list', pinnedNow, `carried ${near?.open}; in Favorites: ${pinnedNow}`)
    // A folder inside another (Renaissance, in History) carried with the mouse over a page inside another open folder
    // (Films and books): that folder alone lights, its rows with it, the card says "Move into" it, and letting go puts
    // it there. Writing's tree had no place but its top, so the whole sidebar lit with "Move to the top of Writing"
    // (the owner, 13 Dec: "weird that whole sidebar highlights if i drag over an open folder ... it actits like you are
    // dragging at the first level"). Both folders opened by a click on their rows, as a person opens them.
    const folderRow = (name) => `[data-side-tab-tree] [data-side-folder][data-folder-name="${name}"]`
    for (const name of ['History', 'Films and books']) {
      const row = h.locator(folderRow(name)).first()
      if ((await row.count()) && (await row.getAttribute('aria-expanded')) === 'false') { await row.scrollIntoViewIfNeeded().catch(() => {}); await row.click(); await h.waitForTimeout(800) }
    }
    // The sandbox's pair (Renaissance, inside History, into Films and books); on any other book, what it holds: an open
    // folder with a page in sight (the one opened above, on the owner's), and a folder in sight that is neither inside it
    // nor round it, one inside another first.
    const pair = await h.evaluate(([inView]) => {
      const seen = (one) => { const y = one.getBoundingClientRect().top; return y > inView[0] && y < inView[1] }
      const rows = [...document.querySelectorAll('[data-side-tab-tree] [data-side-folder][data-folder-name]')].filter(seen)
      const groups = [...document.querySelectorAll('[data-side-tab-tree] [data-folder-group][data-folder-name]')]
      const named = (name) => groups.find((one) => one.dataset.folderName === name)
      const intoOk = (one) => [...one.querySelectorAll('[data-side-thing]')].some(seen)
      const into = (named('Films and books') && intoOk(named('Films and books')) && named('Films and books')) || groups.find(intoOk)
      if (!into) return null
      const free = rows.filter((row) => !into.contains(row) && !row.closest('[data-folder-group]')?.contains(into) && row.dataset.folderName !== into.dataset.folderName)
      const mover = free.find((row) => row.dataset.folderName === 'Renaissance') ?? free.find((row) => row.closest('[data-folder-group]')?.parentElement?.closest('[data-folder-group]')) ?? free[0]
      return mover ? { mover: mover.dataset.folderName, into: into.dataset.folderName } : { into: into.dataset.folderName }
    }, [[60, 840]])
    const mover = pair?.mover, into = pair?.into
    const inInto = `[data-side-tab-tree] [data-folder-group][data-folder-name="${into}"] [data-side-thing]`
    if (mover) { await h.locator(folderRow(mover)).first().scrollIntoViewIfNeeded().catch(() => {}); await h.waitForTimeout(400) }
    const spots = mover && await h.evaluate(([ren, page]) => {
      const top = (sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? null
      return { ren: top(ren), page: top(page) }
    }, [folderRow(mover), inInto])
    if (!spots || spots.ren === null || spots.page === null || !inView({ y: spots.ren }) || !inView({ y: spots.page })) check('Everyday user: a folder and a page inside another open folder are both in sight in the sidebar', false, JSON.stringify({ pair, spots }))
    else {
      await dragSeen(h, folderRow(mover), [[0, -8], [10, spots.page - spots.ren]], { at: { x: 100, y: 12 }, up: false, hold: 450, shot: process.env.QA_SHOTS && `${process.env.QA_SHOTS}/folder-into-folder` })
      // Lit three ways: a place (the folder's group, data-drop-hot or data-queue-hot), or, carried among its own level's
      // folders, the row that would take it in (sortable's data-nest-hot, round the folder's group). The owner's "youtube"
      // and "app ideas" are both at the top, so the second lit "app ideas" with its rows, and the run read "nothing"
      // (round 4, 14 Dec, frame 9: the ring round "app ideas" and its pages, the card saying “Move into “app ideas””).
      const hot = await h.evaluate(() => [...document.querySelectorAll('[data-drop-hot], [data-queue-hot], [data-nest-hot]')].map((one) => {
        const group = one.dataset.folderGroup ? one : one.dataset.nestHot !== undefined ? one.querySelector('[data-folder-group]') : null
        return group ? `folder “${group.dataset.folderName}” with its rows` : one.dataset.sideTabTree ? 'all of Writing' : one.dataset.folderName ? `row “${one.dataset.folderName}”` : one.tagName
      }))
      const say = await h.evaluate(() => [...document.querySelectorAll('[data-drag-label]')].at(-1)?.textContent ?? '')
      await h.mouse.up(); await h.waitForTimeout(900)
      const landed = await h.locator(`[data-side-tab-tree] [data-folder-group][data-folder-name="${into}"] [data-side-folder][data-folder-name="${mover}"]`).count()
      check(`Everyday user: a folder (“${mover}”), carried over a page inside another open folder, lights only that folder and its rows, says “Move into “${into}””, and let go there lands inside it`,
        hot.length === 1 && hot[0] === `folder “${into}” with its rows` && say === `Move into “${into}”` && landed > 0,
        `lit: ${hot.join(', ') || 'nothing'}; said “${say}”; landed inside: ${landed > 0}`)
    }
  }
  // A row of Writing's own list, carried down it and put back with Esc; then the page's tab carried down onto the page.
  await go('articles'); await h.waitForTimeout(600)
  const r3 = await dragSeen(h, '[data-page="articles"] [data-row][data-id]', [[0, 20], [6, 60], [12, 110], [4, 150]], { up: false })
  check('Everyday user: a row carried down Writing\'s list is born under the hand, keeps where it was taken hold of within 2px every frame, past the lines that open, and says what letting go does', onHand(r3) && !!r3.words, said(r3))
  await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
  const r4 = await dragSeen(h, '[data-tab-row] [data-tab]', [[0, 30], [20, 140], [60, 260], [90, 320]], { up: false })
  check('Everyday user: a tab carried down off its row onto the page rides on the hand as a card from its first frame', onHand(r4), said(r4))
  await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
}
