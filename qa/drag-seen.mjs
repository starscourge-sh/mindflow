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
        // Read from its near end: the far one glides out as the card speaks, and the hand holds the near one.
        // `nx`, `ny`: the pointer as the card is read, should a move have come in since the frame began.
        // Measured from the pointer the card stands nearer to: as the frame began, or a move come in since. A move landing
        // between the two reads put a card already on the newer pointer 42px "off" the older one (17 Dec, owner setup).
        const later = Math.hypot(seen.x - x, seen.y - y) > 0.5 && Math.abs(b.top + b.height / 2 - seen.y) < Math.abs(b.top + b.height / 2 - y)
        const [px, py] = later ? [seen.x, seen.y] : [x, y]
        seen.frames.push({ x: px, y: py, nx: seen.x, ny: seen.y, t: Math.round(performance.now()), dx: b.left - px, dy: b.top + b.height / 2 - py, off, w: b.width, h: b.height, words: [...card.one.querySelectorAll('[data-drag-label]')].at(-1)?.textContent ?? '', owner: owner(card.one), all: cards.map(({ one, box: b }) => `${owner(one)} ${Math.round(b.left + b.width / 2 - x)},${Math.round(b.top + b.height / 2 - y)}`).join(' + ') })
      }
      if (seen.on && ++n < 900) requestAnimationFrame(() => { const at = { x: seen.x, y: seen.y }; setTimeout(() => read(at), 0) })
      else window.removeEventListener('pointermove', move, true)
    }
    requestAnimationFrame(() => { const at = { x: seen.x, y: seen.y }; setTimeout(() => read(at), 0) })
  })
  await h.mouse.down()
  let last = { x: 0, y: 0 }
  for (const [at, spot] of path.entries()) {
    // A spot read once the thing is in the hand (a function of where it was taken): lifted out, what stood under it moves up.
    const [dx, dy] = typeof spot === 'function' ? await spot(grab) : spot
    // Several moves to each spot, as a hand gives them, a frame or so apart.
    const steps = 8
    for (let i = 1; i <= steps; i++) {
      await h.mouse.move(grab.x + last.x + ((dx - last.x) * i) / steps, grab.y + last.y + ((dy - last.y) * i) / steps)
      await h.waitForTimeout(16)
    }
    last = { x: dx, y: dy }
    await h.waitForTimeout(settle)
    if (shot) await h.screenshot({ path: `${shot}-${at}.png` }).catch(() => {})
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
 * Let go, filmed every frame for a second: where each card in sight stands (the split's, a list's lifted picture). Taken
 * by a place, it settles onto that place and goes in; it never heads back to `home`, where it was picked up, first (the
 * owner, 17 Dec: "it first floats back from where it came, and then pops into the favorites group ... thinsg dont just
 * settle where you leave them"). Says how far it went back toward home, and where the last card stood against `place`.
 */
export async function letGoSeen(h, home, place) {
  await h.evaluate(() => {
    const seen = (window.__letGo = { frames: [], on: true })
    let n = 0
    const read = () => {
      const cards = [...document.querySelectorAll('[data-split-card], .mf-drag-picture, [data-carried-card], [data-drag-card]')].map((one) => {
        let shown = 1
        for (let at = one; at && at !== document.body && shown > 0.05; at = at.parentElement) shown *= Number(getComputedStyle(at).opacity)
        const b = one.getBoundingClientRect()
        // Hidden is not seen: the hand's own card, put away under a landing, keeps its box and its fade for a few frames.
        if (one.closest('[style*="visibility: hidden"]') || getComputedStyle(one).visibility === 'hidden') shown = 0
        const kind = one.closest('[data-landing]') ? 'L' : one.matches('[data-split-card]') ? 'S' : one.closest('.mf-drag-picture') ? 'D' : '?'
        return b.width > 0 && shown > 0.05 ? { x: b.left + b.width / 2, y: b.top + b.height / 2, kind } : null
      }).filter(Boolean)
      // What was there to read, whether seen or not, for a frame with no card: its kind, width and how faded.
      const raw = n === 0 ? [...document.querySelectorAll('[data-split-card], .mf-drag-picture, [data-carried-card], [data-drag-card], [data-sortable-id][aria-pressed="true"]')].map((one) => `${one.getAttributeNames().filter((name) => name.startsWith('data-')).slice(0, 2).join('+') || one.className.slice(0, 30)}:${Math.round(one.getBoundingClientRect().width)}@${getComputedStyle(one).opacity}`) : undefined
      seen.frames.push({ t: performance.now(), cards, raw })
      if (seen.on && ++n < 120) requestAnimationFrame(read)
    }
    requestAnimationFrame(read)
  })
  await h.mouse.up(); await h.waitForTimeout(1000)
  const frames = await h.evaluate(() => ((window.__letGo.on = false), window.__letGo.frames))
  const box = await h.evaluate((sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return b ? { top: b.top, bottom: b.bottom } : null }, place)
  const seen = frames.filter((one) => one.cards.length)
  // Heading back is leaving the place it was let go on, toward where it was picked up: settling onto its new row inside
  // the place may go that way (Favorites' new row is under the well), and is no step home. The most it ever stood outside
  // the place, on home's side.
  const out = (c) => !box ? 0 : home.y > box.bottom ? Math.max(0, c.y - box.bottom) : Math.max(0, box.top - c.y)
  const back = Math.max(0, ...seen.flatMap((one) => one.cards.map(out)))
  const last = seen.at(-1)?.cards.at(-1)
  return { home: Math.round(home.y), ys: seen.map((one) => one.cards.map((c) => c.kind + Math.round(c.y)).join('/')).join(' '), first: frames[0]?.raw, back: Math.round(back), frames: seen.length, last: last ? Math.round(last.y) : null, place: box && [Math.round(box.top), Math.round(box.bottom)], settled: !!last && !!box && last.y >= box.top - 8 && last.y <= box.bottom + 8 }
}

/**
 * A first-timer clears a page out by hand: its row in the sidebar's tree taken down to the Bin at the sidebar's foot in
 * small moves, into the Bin's orbit, out again (a mind changed), back in and let go; then “Undo” on the notice. The Bin
 * stands centred in the foot with its orbit while the page is carried and the foot's own row fades under it; in the ring
 * the page is a ball of paper under the hand; let go, it is gone from its list at once and said with Undo, and the Bin
 * goes back into the foot (the owner, 19 Dec: "great, this is it, implement"). With QA_SHOTS set, a strip of pictures of
 * the sidebar's foot, 50 ms apart from the pick-up to 600 ms after the drop, is left in its `bin-drop` folder to be read
 * by eye for jumps.
 */
export async function binDrop(h, check, from) {
  const wait = (ms) => h.waitForTimeout(ms)
  const row = h.locator(from).first()
  await row.scrollIntoViewIfNeeded().catch(() => {})
  const box = await row.boundingBox()
  const bin = await h.locator('[data-bin-drop]').first().boundingBox()
  if (!box || !bin) return check('First-timer: a page in the sidebar and the Bin at its foot are both in sight', false, JSON.stringify({ row: !!box, bin: !!bin }))
  // Where the row stands in its list, to find it there again after Undo: by the list's own top, not the window's. The rest
  // just over the ring is, in a taller window, a rest at the list's foot, where a carry scrolls the list on (300 ms, then
  // 700 px a second), so the row was 34px up the window and in its very place in the list (gestures, 21 Dec).
  const place = () => h.evaluate((sel) => {
    const rows = [...document.querySelectorAll('[data-side-tab-tree] [data-drag-open]')]
    const at = rows.indexOf(document.querySelector(sel))
    const one = rows[at]
    return at < 0 ? null : { at, before: rows[at - 1]?.dataset.dragOpen ?? null, top: Math.round(one.getBoundingClientRect().top + (one.closest('[data-side-scroll]')?.scrollTop ?? 0)), seen: getComputedStyle(one).visibility !== 'hidden' && one.getBoundingClientRect().height > 0 }
  }, from)
  const was = await place()
  // The Bin as drawn now: the centred Bin and its orbit, the foot's own icons under it, the card in the hand and the ball.
  const look = () => h.evaluate(() => {
    const shown = (el) => { let o = 1; for (let at = el; at && at !== document.body; at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return o }
    // The circle itself, centred on the Bin: the orbit's own box is the haze, as big as the whole sidebar, and its middle
    // (half way up the sidebar) was taken for the Bin, so "in the ring" was aimed 400px above it.
    const orbit = document.querySelector('[data-bin-orbit] [data-orbit-circle]')?.getBoundingClientRect()
    const mark = document.querySelector('[data-bin-mark]')
    const card = [...document.querySelectorAll('[data-carried-card], [data-drag-card]')].filter((one) => one.getBoundingClientRect().width > 0 && shown(one) > 0.5).at(-1)
    const c = card?.getBoundingClientRect()
    const stage = document.querySelector('[data-paper-stage]')
    const drawn = document.querySelector('[data-paper-ball]')
    return {
      orbit: orbit && orbit.width ? { x: Math.round(orbit.left + orbit.width / 2), y: Math.round(orbit.top + orbit.height / 2), r: Math.round(orbit.width / 2) } : null,
      mark: mark ? Math.round(shown(mark) * 100) / 100 : 0,
      ball: (stage?.style.visibility === 'visible' && Number(stage.dataset.fold ?? 0) >= 0.99) || (!!drawn && shown(drawn) >= 0.95),
      beside: [...document.querySelectorAll('[data-side-foot]')].map((one) => Math.round(shown(one) * 100) / 100),
      card: c ? { split: !!card.closest('[data-split-card]'), x: Math.round(c.left + c.width / 2), y: Math.round(c.top + c.height / 2) } : null
    }
  })
  // Read on every frame the page draws, from the press to after the drop: the card's middle and the pointer.
  await h.evaluate(() => {
    const seen = (window.__binSeen = { frames: [], x: 0, y: 0, on: true })
    const move = (event) => ((seen.x = event.clientX), (seen.y = event.clientY))
    window.addEventListener('pointermove', move, true)
    let n = 0
    const read = () => {
      // The card most in sight (the split's or the list's own), and whose it is: a step is read only within one card.
      let card = null, most = 0.3
      for (const one of document.querySelectorAll('[data-carried-card], [data-drag-card]')) {
        let fade = one.getBoundingClientRect().width > 0 ? 1 : 0
        for (let at = one; at && at !== document.body && fade > 0.05; at = at.parentElement) fade *= Number(getComputedStyle(at).opacity)
        if (fade >= most) (card = one), (most = fade)
      }
      const c = card?.getBoundingClientRect()
      seen.frames.push({ t: performance.now(), x: seen.x, y: seen.y, card: c ? [c.left + c.width / 2, c.top + c.height / 2] : null, split: !!card?.closest('[data-split-card]') })
      if (seen.on && ++n < 900) requestAnimationFrame(read)
      else window.removeEventListener('pointermove', move, true)
    }
    requestAnimationFrame(read)
  })
  // The strip: the sidebar's foot and the room over it, a picture every 50 ms, taken beside the hand's own moves.
  // Capped (160 pictures, 8 seconds) and ended by `strip.on`, so it can never outlive the walk.
  const dir = process.env.QA_SHOTS && `${process.env.QA_SHOTS}/bin-drop`
  const view = h.viewportSize() ?? (await h.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight })))
  const clip = { x: Math.max(0, Math.round(bin.x - 230)), y: Math.max(0, Math.round(bin.y - 200)), width: 0, height: 0 }
  clip.width = Math.min(460, view.width - clip.x)
  clip.height = Math.min(260, view.height - clip.y)
  const strip = { on: !!dir, began: 0, dropped: 0, n: 0 }
  const filming = async () => {
    while (strip.on && strip.n < 160 && !(strip.dropped && Date.now() - strip.dropped > 650)) {
      const at = Date.now()
      const name = `${String(strip.n++).padStart(3, '0')}-${String(at - strip.began).padStart(4, '0')}ms${strip.dropped ? `-let-go-${at - strip.dropped}ms-ago` : ''}`
      await h.screenshot({ path: `${dir}/${name}.png`, clip }).catch(() => {})
      await wait(Math.max(0, 50 - (Date.now() - at)))
    }
  }
  // The hand: a press on the row, then small moves a frame or so apart, as a person's.
  const grab = { x: box.x + Math.min(40, box.width / 2), y: box.y + box.height / 2 }
  let at = { ...grab }
  const to = async (x, y) => {
    const steps = Math.max(1, Math.min(60, Math.ceil(Math.hypot(x - at.x, y - at.y) / 12)))
    for (let i = 1; i <= steps; i++) { await h.mouse.move(at.x + ((x - at.x) * i) / steps, at.y + ((y - at.y) * i) / steps); await wait(16) }
    at = { x, y }
  }
  await h.mouse.move(grab.x, grab.y); await wait(120)
  strip.began = Date.now()
  const film = filming()
  await h.mouse.down()
  // Picked up and rested where it is, far from the foot: the Bin keeps out of sight until the hand comes near (the owner,
  // 19 Dec: "bin should only appear when i am about this close"), and the foot is as it always is.
  await to(grab.x + 6, grab.y + 14); await wait(350)
  const up = await look()
  const farOff = !up.orbit || Math.hypot(grab.x - up.orbit.x, grab.y + 14 - up.orbit.y) > up.orbit.r + 60
  check('First-timer: a page picked up far from the foot brings no Bin yet: no centred Bin, the foot\'s own icons as they are',
    !farOff || (up.mark <= 0.05 && up.beside.length > 0 && up.beside.every((one) => one > 0.9)), JSON.stringify({ ...up, farOff }))
  const o = up.orbit ?? { x: bin.x, y: bin.y, r: 130 }
  // Into the ring on the Bin's own ground, just up and right of its icon: a ball under the hand, whatever folder row lies
  // near (the lead, 19 Dec: the Bin wins round its icon and below the last row; a folder only over its own row).
  const inRing = { x: o.x + 14, y: o.y - 14 }
  await to(inRing.x, inRing.y - o.r); await to(inRing.x, inRing.y); await wait(300)
  const balled = await look()
  check('First-timer: in the ring the page is a ball of paper under the hand, the Bin up in its orbit, and nothing else is carried', balled.ball && !balled.card && balled.mark > 0.9, JSON.stringify(balled))
  // A folder's own row inside the ring (above the Bin's own ground) still takes it: lit, the page itself in the hand.
  const folderIn = await h.evaluate((o) => {
    for (const one of document.querySelectorAll('aside [data-keep-drop]:not([data-keep-drop="none"]):not([data-folder-group])')) {
      const at = one.getBoundingClientRect(); const [x, y] = [at.left + Math.min(60, at.width / 2), at.top + at.height / 2]
      if (at.height && at.height <= 44 && Math.hypot(x - o.x, y - o.y) <= o.r - 10 && Math.hypot(x - o.x, y - o.y) > 48) return { x, y, name: one.dataset.folderName ?? '' }
    }
    return null
  }, o)
  if (folderIn) {
    await to(folderIn.x, folderIn.y); await wait(300)
    const onFolder = await look()
    const lit = await h.evaluate(() => document.querySelector('aside [data-queue-hot]')?.getAttribute('data-folder-name') ?? null)
    check(`First-timer: over the folder “${folderIn.name}”'s own row inside the ring, the folder has it: lit, the page itself on the hand, no ball`, lit === folderIn.name && !onFolder.ball && !!onFolder.card, JSON.stringify({ lit, ...onFolder }))
    await to(inRing.x, inRing.y); await wait(300)
  }
  // A mind changed: out of the ring, upward. It is the page again, on the hand.
  await to(inRing.x, o.y - o.r - 40); await wait(350)
  const off = await look()
  check('First-timer: taken out of the ring again, the page is itself again on the hand, and no ball is left', !off.ball && !!off.card && Math.abs(off.card.y - (o.y - o.r - 40)) <= 30, JSON.stringify(off))
  // Back in, rested, and let go.
  await to(inRing.x, inRing.y); await wait(300)
  strip.dropped = Date.now()
  await h.mouse.up()
  const gone = await place()
  const notice = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.innerText.replace(/\s+/g, ' ')).join(' | '))
  // The notice comes once the ball has landed in the Bin, a fifth of a second on: read until it is up, two seconds at the most.
  let said = await notice()
  for (let i = 0; i < 25 && !/Undo/.test(said); i++) { await wait(80); said = await notice() }
  check('First-timer: let go in the ring, the page\'s row is out of sight at once (it never stands in its list after it went in), and the notice that follows offers “Undo”',
    (!gone || !gone.seen) && /Bin/.test(said) && /Undo/.test(said), JSON.stringify({ row: gone, notice: said }))
  await wait(900)
  strip.on = false
  await film
  const frames = await h.evaluate(() => ((window.__binSeen.on = false), window.__binSeen.frames))
  // Between any two pictures 50 ms apart the card moves no more than the hand did, give or take a glide's step: a jump is
  // the whole way in one.
  let cardStep = 0, cardAt = ''
  for (let i = 0, j = 0; i < frames.length; i++) {
    while (j < frames.length - 1 && frames[j].t - frames[i].t < 50) j++
    const a = frames[i], b = frames[j]
    // A pair of pictures can stand up to 120 ms apart under load: the step is said per 50 ms, so a slow pair is not read as a jump.
    if (b.t - a.t < 50 || b.t - a.t > 120) continue
    const per = 50 / (b.t - a.t)
    if (a.card && b.card && a.split === b.split) { const step = (Math.hypot(b.card[0] - a.card[0], b.card[1] - a.card[1]) - Math.hypot(b.x - a.x, b.y - a.y)) * per; if (step > cardStep) (cardStep = step), (cardAt = `${Math.round(a.t - frames[0].t)}ms`) }
  }
  check('First-timer: from the pick-up to after the drop nothing jumps: between any two pictures 50 ms apart the card moves 45px more than the hand itself moved at the most',
    frames.length >= 30 && cardStep <= 45, `${frames.length} frames read; the card's worst step ${Math.round(cardStep)}px at ${cardAt}${dir ? `; the strip: ${strip.n} pictures in ${dir}` : ''}`)
  const after = await look()
  check('First-timer: once it has gone in, the centred Bin and its orbit are put away and the foot\'s own icons are back', !after.orbit && after.mark === 0 && after.beside.length > 0 && after.beside.every((one) => one > 0.9) && !after.card, JSON.stringify(after))
  // “Undo” on the notice: the page is back where it was, between the same neighbours.
  await h.locator('[data-toast] button', { hasText: /^Undo/ }).first().click({ timeout: 5000 }).catch(() => {})
  let back = null
  for (let i = 0; i < 20 && !(back = await place())?.seen; i++) await wait(150)
  await wait(500)
  back = await place()
  check('First-timer: “Undo” on the notice puts the page\'s row back where it was in the tree', !!was && !!back && back.seen && back.at === was.at && back.before === was.before && Math.abs(back.top - was.top) <= 2, JSON.stringify({ was, back }))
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
  // `whole`: all of the row in sight, nothing of the sidebar over it. One only partly in its list (a tip or the digest's
  // ticket under it) was scrolled into sight as it was taken hold of, and Favorites, wheeled to just before, went out of
  // sight above (24 Dec).
  const tree = () => h.evaluate(() => {
    const whole = (one) => { const b = one.getBoundingClientRect(); return [b.top + 1, b.bottom - 1].every((y) => one.contains(document.elementFromPoint(b.left + 40, y))) }
    return {
      rows: [...document.querySelectorAll('[data-side-tab-tree] [data-drag-open]')].map((one) => ({ open: one.dataset.dragOpen, text: one.textContent.trim().slice(0, 40), y: one.getBoundingClientRect().top, whole: whole(one), folder: one.closest('[data-no-twig]')?.previousElementSibling?.querySelector('[data-side-folder]')?.dataset.sideFolder ?? one.closest('[data-no-twig]')?.parentElement?.querySelector('[data-side-folder]')?.dataset.sideFolder ?? null,
        // Every open folder it hangs under, nearest first, by name.
        within: (() => { const names = []; for (let at = one.closest('[data-folder-group]'); at; at = at.parentElement?.closest('[data-folder-group]')) names.push(at.dataset.folderName); return names })() })),
      folders: [...document.querySelectorAll('[data-side-tab-tree] [data-side-folder]')].map((one) => ({ id: one.dataset.sideFolder, name: one.dataset.folderName, y: one.getBoundingClientRect().top, whole: whole(one) }))
    }
  })
  const lit = () => h.evaluate(() => [...document.querySelectorAll('[data-queue-hot]')].map((one) => one.dataset.folderGroup ? `folder “${one.dataset.folderName}” with its rows` : one.dataset.sideTabTree ? 'all of Writing' : one.dataset.sideDrop ? `${one.dataset.sideDrop}` : one.dataset.folderName ? `row “${one.dataset.folderName}”` : one.tagName))
  const words = () => h.evaluate(() => document.querySelector('[data-split-card] [data-drag-label]')?.textContent ?? '')
  const inView = (one) => one.y > 60 && one.y < 840 && one.whole !== false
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
  const looseOf = () => t.rows.find((one, i) => !one.folder && inView(one) && i > 0 && !t.rows[i - 1].folder && t.rows[i - 1].open)
  // Folders left open hold the loose pages out of sight under them: folded with a click each, as a person does.
  for (const folder of looseOf() ? [] : t.folders.filter((one) => t.rows.some((row) => row.folder === one.id))) {
    await h.locator(`[data-side-tab-tree] [data-side-folder="${folder.id}"]`).first().click(); await h.waitForTimeout(600)
  }
  t = await tree()
  const loose = looseOf()
  const carried = loose && `[data-side-tab-tree] [data-drag-open="${loose.open}"]`
  if (!loose) check('Everyday user: Writing\'s tree in the sidebar has a loose page to carry', false, JSON.stringify(t.rows.slice(0, 4)))
  else {
    const r = await dragSeen(h, carried, [[0, 6], [30, 3], [70, -5], [40, 7], [10, 2]])
    check('Everyday user: a page carried about among the sidebar\'s loose pages rides on the hand from its first frame, never off by more than 4px, and says nothing where letting go moves nothing',
      onHand(r) && r.words === '', said(r))
    await h.waitForTimeout(700)
    // A folder opened as a person opens it (a click on its row), then the page held over a row inside it.
    // The folder nearest the loose pages first, and one short enough that a page outside it stays in sight beside its own:
    // the first folder of the owner's book holds a screenful (24 Dec). One that will not do is folded again.
    let held = null
    for (const folder of t.folders.filter(inView).reverse()) {
      const row = h.locator(`[data-side-tab-tree] [data-side-folder="${folder.id}"]`).first()
      await row.click(); await h.waitForTimeout(800)
      t = await tree()
      held = t.rows.find((one) => one.folder === folder.id && inView(one))
      if (held && t.rows.some((one) => one.open && inView(one) && one.folder !== folder.id && !one.within.includes(folder.name))) { held.name = folder.name; break }
      if (t.rows.some((one) => one.folder === folder.id)) { await row.click(); await h.waitForTimeout(600) }
      held = null
    }
    // The page to carry brought into sight with the wheel, then read where everything lies.
    await h.locator(carried).first().scrollIntoViewIfNeeded().catch(() => {}); await h.waitForTimeout(400)
    t = await tree()
    if (held) held = { ...held, ...t.rows.find((one) => one.open === held.open) }
    // Out of the Bin's reach (it drew a card in from 200px until 16 Dec; its lid still answers from 160px, split-drop.tsx
    // NEAR): the folder opened above pushed the page down beside the Bin on the owner's long sidebar, and its pull, not
    // the folder, moved the card. Another loose page in sight is taken then; the Bin's own answer is the next step's.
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
      // The folder lights by a line alone, never a block of colour, and the page in the hand is itself, whole, in full ink,
      // and ends inside the sidebar, never over the page beside it (the lead's frames, 19 Dec: the folder a filled block,
      // the dark row 30px past the sidebar with its words faint).
      const look = await h.evaluate(() => {
        const side = document.querySelector('aside')?.getBoundingClientRect()
        const face = [...document.querySelectorAll('[data-carried-card] [data-card-face]')].find((one) => one.getClientRects().length)
        const b = face?.getBoundingClientRect()
        const words = face?.querySelector('[data-row-face] *')
        // Brightness as drawn, whatever the colour is written in (oklab, color-mix): painted on a pixel and read back.
        const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        const lum = (css) => { pen.clearRect(0, 0, 1, 1); pen.fillStyle = css; pen.fillRect(0, 0, 1, 1); const [r, g, bl] = pen.getImageData(0, 0, 1, 1).data; return 0.2126 * r + 0.7152 * g + 0.0722 * bl }
        const ink = (one) => lum(getComputedStyle(one).color)
        const ground = (one) => lum(getComputedStyle(one).backgroundColor)
        const row = face?.querySelector('[data-row-face]')
        return { filled: [...document.querySelectorAll('aside :is([data-queue-hot], [data-drop-hot], [data-nest-hot])')].filter((el) => !/rgba\(.*,\s*0\)|transparent/.test(getComputedStyle(el).backgroundColor)).length,
          face: b ? [Math.round(b.left), Math.round(b.right)] : null, side: side ? [Math.round(side.left), Math.round(side.right)] : null,
          // How far apart its words and its ground are in brightness (0 to 255): faint words on the dark were 40 or so.
          contrast: row && words ? Math.round(Math.abs(ink(words) - ground(row))) : null,
          // What letting go does, said inside the sidebar under the row, never on the page beside it.
          said: (() => { const tag = [...document.querySelectorAll('[data-carried-card] [data-drag-label]')].at(-1)?.getBoundingClientRect(); return tag ? [Math.round(tag.left), Math.round(tag.right), Math.round(tag.top - (b?.bottom ?? 0))] : null })() }
      })
      check('Everyday user: over the open folder it lights by a line, no block of colour, and the page in the hand ends inside the sidebar with its words clear on its ground, “Move into” said inside the sidebar under it',
        look.filled === 0 && !!look.face && !!look.side && look.face[0] >= look.side[0] - 2 && look.face[1] <= look.side[1] + 2 && (look.contrast === null || look.contrast >= 90) && !!look.said && look.said[0] >= look.side[0] - 1 && look.said[1] <= look.side[1] + 1 && look.said[2] >= -2, JSON.stringify(look))
      await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
      // Taken down to just short of the Bin's orbit, where its haze is reddest, then off quickly up the sidebar: nothing
      // pulls at the card, which moves with the hand all the way, never trailing it. A pull toward the Bin once set off a
      // glide at each step, and the card fell up to 92px behind a quick hand (the owner's book, 14 Dec).
      if (bin) {
        const ring = await h.evaluate(() => ((document.querySelector('aside')?.getBoundingClientRect().width ?? 224) + 40) / 2)
        const near = bin.y - ring - 16 - (from.y + 14)
        const r3 = await dragSeen(h, carried2, [[0, 8], [0, near], [0, near - 360]], { up: false, settle: 300 })
        check('Everyday user: a page carried down to the edge of the Bin\'s orbit and quickly away from it keeps up with the hand: off its pace by at most 14px in a frame and 30px in all',
          r3.left && r3.frames >= 10 && r3.jump <= 14 && r3.stray <= 30, `${said(r3)}; round the worst frame: ${r3.worst}`)
        await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
        await binDrop(h, check, carried2)
      }
    }
    // Favorites while a page is carried: a place a row tall with its words in it, the name said once, never bare words.
    // The sandbox's tip answered and the sidebar wheeled back to its top first, so a page of the tree and Favorites are both
    // in sight.
    await h.locator('aside').getByRole('button', { name: 'Got it' }).click({ timeout: 1000 }).catch(() => {}); await h.waitForTimeout(700)
    for (let i = 0; i < 15; i++) {
      const top = await h.evaluate(() => document.querySelector('[data-side-heading="pinned"]')?.getBoundingClientRect().top ?? 999)
      if (top > 70) break
      await h.mouse.move(120, 400); await h.mouse.wheel(0, -Math.min(240, 100 - top)); await h.waitForTimeout(350)
    }
    t = await tree()
    // Under Recent, the tags and the folders no page may be left in sight: the tags are folded away for the room, as a person does.
    const tags = h.locator('[data-tags-fold][aria-expanded="true"]')
    const folded = !t.rows.some(inView) && (await tags.count()) > 0
    if (folded) { await tags.click(); await h.waitForTimeout(700); t = await tree() }
    const near = t.rows.find((one) => one.folder && inView(one)) ?? t.rows.find(inView)
    const r5 = await dragSeen(h, `[data-side-tab-tree] [data-drag-open="${near?.open}"]`, [[0, -10], [14, -24]], { up: false, shot: process.env.QA_SHOTS && `${process.env.QA_SHOTS}/fav` })
    await h.waitForTimeout(400)
    // Favorites says what letting go there does once: in its well while it has nothing yet (the card's tag quiet), else on the
    // card's tag, with its heading as it is (the owner, 17 Dec: "this looks right to you?", "Add to Favorites" on a well
    // laid over the heading and again on the tag, the well grown over the row under it).
    const fav = await h.evaluate(() => {
      const well = [...document.querySelectorAll('[data-side-drop="pinned"] [data-drop-well]')].find((one) => one.getBoundingClientRect().height >= 24)
      const head = document.querySelector('[data-side-drop="pinned"] [data-side-heading]')
      const aim = (well ?? head)?.getBoundingClientRect()
      const side = document.querySelector('[data-side-drop="pinned"]')?.closest('nav')
      const names = [...(side?.querySelectorAll('*') ?? [])].filter((one) => one.children.length === 0 && /^Favorites\s*$/.test(one.textContent ?? '') && one.getBoundingClientRect().height > 0 && Number(getComputedStyle(one).opacity) > 0.5).length
      return { well: well?.textContent ?? null, box: aim ? { x: aim.left + 40, y: aim.top + aim.height / 2, h: Math.round(aim.height) } : null, names, bare: /Drop here to add/.test(document.body.innerText) }
    })
    let over = { words: '', hot: [], said: 0, under: null }
    if (fav.box) {
      await h.mouse.move(fav.box.x, fav.box.y, { steps: 10 }); await h.waitForTimeout(450)
      over = { words: await words(), hot: await lit(), ...(await h.evaluate(() => {
        const shown = (one) => one.getBoundingClientRect().height > 0 && one.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        const said = [...document.querySelectorAll('*')].filter((one) => one.children.length === 0 && /^Add to Favorites$/.test(one.textContent?.trim() ?? '') && shown(one)).length
        // Nothing lit over Favorites reaches down over the row under its heading.
        const well = [...document.querySelectorAll('[data-side-drop="pinned"] [data-drop-well]')].find(shown)?.getBoundingClientRect()
        const row = document.querySelector('[data-side-drop="pinned"] [data-side-heading]')?.closest('.mf-pin-head')?.nextElementSibling?.getBoundingClientRect()
        return { said, under: well && row && row.height ? Math.round(well.bottom - row.top) : null }
      })) }
    }
    check('Everyday user: carrying a page over Favorites, it alone lights (never the sidebar round it), "Favorites" is named once, and "Add to Favorites" is said once: in its well while it is empty, else on the card, nothing lit over the row under its heading',
      fav.names <= 1 && !fav.bare && over.hot.length === 1 && over.hot[0] === 'pinned' && over.said === 1 && (fav.well ? over.words === '' : over.words === 'Add to Favorites') && !(over.under > 0) && onHand(r5),
      `${JSON.stringify(fav)}; over it: ${JSON.stringify(over)}; ${said(r5)}`)
    // Let go there: the page is in Favorites' list (the owner, 13 Dec: "the drag to favoristes, just looks like... a label now a place"),
    // the card settling onto Favorites, never floating back to its row first.
    const favLand = await letGoSeen(h, { x: 100, y: near.y + 12 }, '[data-side-drop="pinned"]'); await h.waitForTimeout(200)
    check('Everyday user: a page let go on Favorites settles onto Favorites over a few frames and goes in, never heading back to where it was picked up first', favLand.back <= 12 && favLand.frames >= 4 && favLand.settled, JSON.stringify(favLand))
    const pinnedNow = await h.evaluate((open) => [...document.querySelectorAll('[data-side-drop="pinned"] [data-drag-open], [data-side-drop="pinned"] [data-side-thing]')].some((one) => (one.dataset.dragOpen ?? one.closest('[data-drag-open]')?.dataset.dragOpen) === open), near?.open)
    check('Everyday user: a page let go on Favorites lands in Favorites\' list', pinnedNow, `carried ${near?.open}; in Favorites: ${pinnedNow}`)
    // Once let go, nothing is left lit, and Favorites at rest has no fill of its own: a filled panel in the sidebar read as
    // a picked row (the owner, 17 Dec: "and this highlight").
    const rest = await h.evaluate(() => { const panel = document.querySelector('[data-pin-panel]'); return { lit: document.querySelectorAll('[data-queue-hot], [data-drop-hot]').length, pin: 'splitPin' in document.documentElement.dataset, fill: panel ? getComputedStyle(panel).backgroundColor : null } })
    check('Everyday user: once let go, nothing in the sidebar stays lit, and Favorites rests unfilled', !rest.lit && !rest.pin && (!rest.fill || /rgba\(0, 0, 0, 0\)|transparent/.test(rest.fill)), JSON.stringify(rest))
    if (folded) { await h.locator('[data-tags-fold]').click(); await h.waitForTimeout(700) }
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
    // folder with a page in sight, the one with the most (its first page is at its very top: on 25 Dec that read as its edge), and a folder in sight that is neither inside it
    // nor round it, one inside another first.
    const pair = await h.evaluate(([inView]) => {
      const seen = (one) => { const y = one.getBoundingClientRect().top; return y > inView[0] && y < inView[1] }
      const rows = [...document.querySelectorAll('[data-side-tab-tree] [data-side-folder][data-folder-name]')].filter(seen)
      const groups = [...document.querySelectorAll('[data-side-tab-tree] [data-folder-group][data-folder-name]')]
      const named = (name) => groups.find((one) => one.dataset.folderName === name)
      const intoOk = (one) => [...one.querySelectorAll('[data-side-thing]')].some(seen)
      const into = (named('Films and books') && intoOk(named('Films and books')) && named('Films and books')) || groups.filter(intoOk).sort((a, b) => b.querySelectorAll('[data-side-thing]').length - a.querySelectorAll('[data-side-thing]').length)[0]
      if (!into) return null
      const free = rows.filter((row) => !into.contains(row) && !row.closest('[data-folder-group]')?.contains(into) && row.dataset.folderName !== into.dataset.folderName)
      const mover = free.find((row) => row.dataset.folderName === 'Renaissance') ?? free.find((row) => row.closest('[data-folder-group]')?.parentElement?.closest('[data-folder-group]')) ?? free[0]
      return mover ? { mover: mover.dataset.folderName, into: into.dataset.folderName } : { into: into.dataset.folderName }
    }, [[60, 840]])
    const mover = pair?.mover, into = pair?.into
    const inInto = `[data-side-tab-tree] [data-folder-group][data-folder-name="${into}"] [data-side-thing]`
    // The page it goes to in the middle of the list, as a person would have it: near an end the list scrolls under the
    // hand, and with a digest's ticket out under it the ends are close (24 Dec: it moved 88 points on, and nothing lit).
    if (mover) { await h.locator(inInto).first().evaluate((one) => one.scrollIntoView({ block: 'center' })).catch(() => {}); await h.waitForTimeout(400) }
    const spots = mover && await h.evaluate(([ren, page]) => {
      const top = (sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? null
      return { ren: top(ren), page: top(page) }
    }, [folderRow(mover), inInto])
    if (!spots || spots.ren === null || spots.page === null || !inView({ y: spots.ren }) || !inView({ y: spots.page })) check('Everyday user: a folder and a page inside another open folder are both in sight in the sidebar', false, JSON.stringify({ pair, spots }))
    else {
      // Gone to twice: the rows slide out of the card's way as it passes them, so the page is not where it stood at first.
      const onto = async (grab) => [10, (await h.evaluate((sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? 0, inInto)) + 12 - grab.y]
      await dragSeen(h, folderRow(mover), [[0, -8], onto, onto], { at: { x: 100, y: 12 }, up: false, hold: 450, shot: process.env.QA_SHOTS && `${process.env.QA_SHOTS}/folder-into-folder` })
      // Lit three ways: a place (the folder's group, data-drop-hot or data-queue-hot), or, carried among its own level's
      // folders, the row that would take it in (sortable's data-nest-hot, round the folder's group). The owner's "youtube"
      // and "app ideas" are both at the top, so the second lit "app ideas" with its rows, and the run read "nothing"
      // (round 4, 14 Dec, frame 9: the ring round "app ideas" and its pages, the card saying “Move into “app ideas””).
      const hot = await h.evaluate(() => [...document.querySelectorAll('[data-drop-hot], [data-queue-hot], [data-nest-hot]')].map((one) => {
        const group = one.dataset.folderGroup ? one : one.dataset.nestHot !== undefined ? one.querySelector('[data-folder-group]') : null
        return group ? `folder “${group.dataset.folderName}” with its rows` : one.dataset.sideTabTree ? 'all of Writing' : one.dataset.folderName ? `row “${one.dataset.folderName}”` : one.tagName
      }))
      const say = await h.evaluate(() => [...document.querySelectorAll('[data-drag-label]')].at(-1)?.textContent ?? '')
      // The card in the hand is a row's size, its folder drawn small and in its colour: the Mac's folder picture alone was
      // carried at its full size, grey, over the rows (the owner, 16 Dec: "what the fuck").
      const card = await h.evaluate(() => {
        const one = [...document.querySelectorAll('[data-carried-card]')].filter((it) => it.getBoundingClientRect().width > 0).at(-1)
        // The folder's mark as drawn: a picture, a drawing or its emoji (“Renaissance” wears 🎨), the first one shown. A row
        // carried as itself holds every look a folder can take, the unchosen ones hidden.
        const marks = [...(one?.querySelectorAll('img, svg, span') ?? [])].filter((it) => it.tagName !== 'SPAN' || (!it.children.length && /\p{Extended_Pictographic}/u.test(it.textContent ?? '')))
        const pic = marks.map((it) => it.getBoundingClientRect()).find((box) => box.width > 0)
        return one ? { h: Math.round(one.getBoundingClientRect().height), pic: pic ? Math.round(Math.max(pic.width, pic.height)) : 0 } : null
      })
      check('Everyday user: a folder carried is a row-sized card, its folder drawn small (at most 34px)', !!card && card.h <= 64 && card.pic > 0 && card.pic <= 34, JSON.stringify(card))
      const intoLand = await letGoSeen(h, { x: 100, y: spots.ren + 12 }, `[data-side-tab-tree] [data-folder-group][data-folder-name="${into}"]`)
      check(`Everyday user: a folder let go on “${into}” settles onto it over a few frames and goes in, never heading back to where it was picked up first`, intoLand.back <= 12 && intoLand.frames >= 4 && intoLand.settled, JSON.stringify(intoLand))
      const landed = await h.locator(`[data-side-tab-tree] [data-folder-group][data-folder-name="${into}"] [data-side-folder][data-folder-name="${mover}"]`).count()
      check(`Everyday user: a folder (“${mover}”), carried over a page inside another open folder, lights only that folder and its rows, says “Move into “${into}””, and let go there lands inside it`,
        hot.length === 1 && hot[0] === `folder “${into}” with its rows` && say === `Move into “${into}”` && landed > 0,
        `lit: ${hot.join(', ') || 'nothing'}; said “${say}”; landed inside: ${landed > 0}`)
    }
  }
  // On Home, a page picked up from the sidebar and put back: what is chosen on the page stays drawn as chosen. Only the
  // pointer's own light is out while carrying; taken with it, Home's “All” was a light word on the page's light ground (22 Dec).
  await go('home'); await h.waitForTimeout(600)
  const page = await h.evaluate(() => {
    for (const row of document.querySelectorAll('aside [data-drag-open^="capture:"]')) {
      const at = row.getBoundingClientRect(), [x, y] = [at.left + 40, at.top + at.height / 2]
      if (at.height && row.contains(document.elementFromPoint(x, y))) return { x, y }
    }
    return null
  })
  if (!page) check('Everyday user: on Home, the sidebar has a page in sight to pick up', false)
  else {
    await h.mouse.move(page.x, page.y); await h.mouse.down()
    await h.mouse.move(page.x + 20, page.y + 20, { steps: 6 }); await h.waitForTimeout(250)
    const pill = await h.evaluate(() => {
      const row = [...document.querySelectorAll('[data-page="home"] [role="tablist"]')].find((one) => one.checkVisibility() && one.querySelector(':scope > [data-glide=""]'))
      const on = row?.querySelector('[role="tab"][aria-selected="true"]')?.getBoundingClientRect(), mark = row?.querySelector(':scope > [data-glide=""]')?.getBoundingClientRect()
      return { carrying: document.documentElement.hasAttribute('data-split-drag') || document.documentElement.hasAttribute('data-dragging'), on: on && [Math.round(on.left), Math.round(on.width)], mark: mark && [Math.round(mark.left), Math.round(mark.width)] }
    })
    check('Everyday user: with a page in the hand, what is chosen on Home (“All”) keeps its pill under its word', pill.carrying && !!pill.on && !!pill.mark && Math.abs(pill.on[0] - pill.mark[0]) <= 2 && Math.abs(pill.on[1] - pill.mark[1]) <= 2, JSON.stringify(pill))
    await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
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
