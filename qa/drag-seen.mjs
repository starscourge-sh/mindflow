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
 * small moves, rested on it, taken off it again (a mind changed), brought back and let go; then “Undo” on the notice.
 * The Bin makes itself a place the moment the page is picked up (a well with its name, 44px tall or more), says what
 * letting go does only with the hand on it, with nothing filled behind its icon, and everything that moves glides (the
 * owner, 16 Dec: "does not look nor feel premium AT ALL"; "it first disappears, then i see the toast ... and then i see
 * it pop in where i dropped it"). With QA_SHOTS set, a strip of pictures of the sidebar's foot, 50 ms apart from the
 * pick-up to 600 ms after the drop, is left in its `bin-drop` folder to be read by eye for jumps.
 */
export async function binDrop(h, check, from) {
  const wait = (ms) => h.waitForTimeout(ms)
  const row = h.locator(from).first()
  await row.scrollIntoViewIfNeeded().catch(() => {})
  const box = await row.boundingBox()
  const bin = await h.locator('[data-bin-drop]').first().boundingBox()
  if (!box || !bin) return check('First-timer: a page in the sidebar and the Bin at its foot are both in sight', false, JSON.stringify({ row: !!box, bin: !!bin }))
  // Where the row stands among its neighbours, to find it there again after Undo.
  const place = () => h.evaluate((sel) => {
    const rows = [...document.querySelectorAll('[data-side-tab-tree] [data-drag-open]')]
    const at = rows.indexOf(document.querySelector(sel))
    const one = rows[at]
    return at < 0 ? null : { at, before: rows[at - 1]?.dataset.dragOpen ?? null, top: Math.round(one.getBoundingClientRect().top), seen: getComputedStyle(one).visibility !== 'hidden' && one.getBoundingClientRect().height > 0 }
  }, from)
  const was = await place()
  // The Bin as drawn now: its well (face, words on show, ink, anything filled behind its icon), the small icon under
  // it, the icons beside it, and the carried card.
  const look = () => h.evaluate(() => {
    const filled = (el) => { const c = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? []; return c.length >= 3 && (c[3] ?? 1) > 0.03 }
    const face = document.querySelector('[data-bin-well] [data-bin-face]')
    const b = face?.getBoundingClientRect()
    const shown = (el) => { let o = 1; for (let at = el; at && at !== document.body; at = at.parentElement) o *= Number(getComputedStyle(at).opacity); return o }
    // Every filled box from the icon's drawing out to the well: each must be the rounded well itself, never a small square.
    const behind = []
    for (let at = document.querySelector('[data-bin-well] [data-bin-mouth]'); at && at !== document.body; at = at.parentElement) {
      if (!filled(at)) continue
      const r = at.getBoundingClientRect()
      behind.push({ w: Math.round(r.width), h: Math.round(r.height), radius: parseFloat(getComputedStyle(at).borderTopLeftRadius) || 0, bg: getComputedStyle(at).backgroundColor })
    }
    const small = document.querySelector('[data-bin-drop]')
    // The card in the hand, whoever draws it: the split's (over a place) or the list's own lifted picture (in its own tree).
    const card = [...document.querySelectorAll('[data-carried-card], [data-drag-card]')].filter((one) => one.getBoundingClientRect().width > 0 && shown(one) > 0.5).at(-1)
    const c = card?.getBoundingClientRect()
    // The paper the row balls up into near the Bin (split-drop.tsx, paper-crumple-flight.ts heldSheet), as drawn while it shows.
    const stage = document.querySelector('[data-paper-stage]')
    const ball = stage?.style.visibility === 'visible' && stage.dataset.box ? stage.dataset.box.split(',').map(Number) : null
    const mouth = document.querySelector('[data-bin-well] [data-bin-mouth]')?.getBoundingClientRect()
    return {
      paper: ball ? { fold: Number(stage.dataset.fold ?? 0), x: Math.round((ball[0] + ball[2]) / 2), y: Math.round((ball[1] + ball[3]) / 2), w: ball[2] - ball[0], h: ball[3] - ball[1], inside: ball[0] >= 0 && ball[1] >= 0 && ball[2] <= innerWidth && ball[3] <= innerHeight } : null,
      mouth: mouth ? { x: Math.round(mouth.left + mouth.width / 2), y: Math.round(mouth.top + mouth.height / 2) } : null,
      words: [...document.querySelectorAll('[data-split-card] [data-drag-label]')].filter((one) => shown(one) > 0.5).map((one) => one.textContent).join(''),
      well: b ? { w: Math.round(b.width), h: Math.round(b.height), left: Math.round(b.left), top: Math.round(b.top), shown: Math.round(shown(face) * 100) / 100 } : null,
      says: [...document.querySelectorAll('[data-bin-well] [data-bin-word]')].filter((one) => shown(one) > 0.5).map((one) => one.textContent).join(' + '),
      ink: face ? getComputedStyle(face).color : '', paper: face ? getComputedStyle(face).backgroundColor : '', behind,
      small: small ? { filled: filled(small), bg: getComputedStyle(small).backgroundColor, scale: getComputedStyle(small).scale, shown: Math.round(shown(small) * 100) / 100 } : null,
      beside: [...document.querySelectorAll('[data-side-foot]')].map((one) => Math.round(shown(one) * 100) / 100),
      // `size`: how big it is drawn against its own laid-out width (1: itself; a docked tile is smaller).
      card: c ? { split: !!card.closest('[data-split-card]'), w: Math.round(c.width), size: Math.round((c.width / (card.offsetWidth || c.width)) * 100) / 100, x: Math.round(c.left + c.width / 2), y: Math.round(c.top + c.height / 2), bottom: Math.round(c.bottom), words: card.querySelector('[data-drag-label]')?.textContent ?? '', title: card.textContent.trim().slice(0, 40) } : null
    }
  })
  // Read on every frame the page draws, from the press to after the drop: the well's box, the card's middle, the pointer.
  await h.evaluate(() => {
    const seen = (window.__binSeen = { frames: [], x: 0, y: 0, on: true })
    const move = (event) => ((seen.x = event.clientX), (seen.y = event.clientY))
    window.addEventListener('pointermove', move, true)
    let n = 0
    const read = () => {
      const face = document.querySelector('[data-bin-well] [data-bin-face]')?.getBoundingClientRect()
      // The card most in sight (the split's or the list's own), and whose it is: a step is read only within one card.
      let card = null, most = 0.3
      for (const one of document.querySelectorAll('[data-carried-card], [data-drag-card]')) {
        let fade = one.getBoundingClientRect().width > 0 ? 1 : 0
        for (let at = one; at && at !== document.body && fade > 0.05; at = at.parentElement) fade *= Number(getComputedStyle(at).opacity)
        if (fade >= most) (card = one), (most = fade)
      }
      const c = card?.getBoundingClientRect()
      seen.frames.push({ t: performance.now(), x: seen.x, y: seen.y, well: face ? [face.left, face.top, face.right, face.bottom] : null, card: c ? [c.left + c.width / 2, c.top + c.height / 2] : null, split: !!card?.closest('[data-split-card]') })
      if (seen.on && ++n < 900) requestAnimationFrame(read)
      else window.removeEventListener('pointermove', move, true)
    }
    requestAnimationFrame(read)
  })
  // The strip: the sidebar's foot and the room over it, a picture every 50 ms, taken beside the hand's own moves.
  // Capped (160 pictures, 8 seconds) and ended by `strip.on`, so it can never outlive the walk.
  const dir = process.env.QA_SHOTS && `${process.env.QA_SHOTS}/bin-drop`
  const view = h.viewportSize() ?? (await h.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight })))
  const clip = { x: Math.max(0, Math.round(bin.x - 230)), y: Math.max(0, Math.round(bin.y - 150)), width: 0, height: 0 }
  clip.width = Math.min(440, view.width - clip.x)
  clip.height = Math.min(200, view.height - clip.y)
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
  // Picked up and rested where it is, well away from the Bin: the Bin is already a place.
  await to(grab.x + 6, grab.y + 14); await wait(350)
  const up = await look()
  check('First-timer: the moment a page is picked up, the Bin at the sidebar\'s foot is a place: a well 44px tall or more and wider than its words (120px or more) that says “Bin”, the icons it stands over faded out under it',
    !!up.well && up.well.h >= 44 && up.well.w >= 120 && up.well.shown > 0.9 && up.says === 'Bin' && up.beside.length > 0 && up.beside.every((one) => one < 0.1), JSON.stringify({ well: up.well, says: up.says, ink: up.ink, beside: up.beside }))
  // Onto it: over the well's middle, a little right of its icon.
  const well = up.well ?? { left: bin.x, top: bin.y - 10, w: 80, h: 44 }
  const on = { x: well.left + Math.min(60, well.w * 0.6), y: well.top + well.h / 2 }
  await to(on.x, on.y - 90); await to(on.x, on.y); await wait(450)
  const armed = await look()
  const rounded = armed.behind.every((one) => one.h >= 44 && one.w >= 44 && one.radius >= 10)
  check('First-timer: with the hand on the well it says “Move to the Bin” in the Bin\'s red, and nothing filled lies behind its icon: only the rounded well itself, the same paper and the same size as before, the small icon under it neither filled nor swollen',
    armed.says === 'Move to the Bin' && armed.ink !== up.ink && armed.paper === up.paper && Math.abs((armed.well?.w ?? 0) - (up.well?.w ?? 0)) <= 12 && armed.behind.length >= 1 && rounded && !!armed.small && !armed.small.filled && (armed.small.scale === 'none' || armed.small.scale === '1'),
    JSON.stringify({ says: armed.says, ink: `${up.ink} > ${armed.ink}`, paper: `${up.paper} > ${armed.paper}`, wide: `${up.well?.w} > ${armed.well?.w}`, behind: armed.behind, small: armed.small }))
  // On the well the row is balled up into paper resting over the Bin's mouth (the owner, 19 Dec: "when you are
  // sufficiently close to the bin, what you are dragging transforms into the crumbled paper"): the whole ball in the
  // window, smaller than the row was, its middle within a ball's reach of the mouth, the row's own copy out of sight
  // under it. With Motion off, or the paper's stage busy, it is the row as a small tile resting on the well's lip, still
  // reading. Either way it says nothing itself: the well says it.
  const ballDocked = !!armed.paper && !!armed.mouth && armed.paper.fold >= 0.9 && armed.paper.inside && armed.paper.w >= 12 && armed.paper.w < (up.card?.w ?? 0) * 0.6 && Math.hypot(armed.paper.x - armed.mouth.x, armed.paper.y - armed.mouth.y) <= Math.max(24, armed.paper.w) && !armed.card
  const tileDocked = !armed.paper && !!armed.card && armed.card.split && armed.card.size >= 0.7 && armed.card.size <= 0.9 && armed.card.w >= 60 && armed.card.title.length > 0 && Math.abs(armed.card.bottom - well.top) <= 24
  check('First-timer: on the well what is in hand rests over its mouth: balled up into paper over the Bin\'s mouth (or, with no paper, a small tile that still reads on the well\'s lip), whole in the window, and says nothing itself: the well says it',
    (ballDocked || tileDocked) && armed.words === '',
    JSON.stringify({ inHand: up.card, paper: armed.paper, mouth: armed.mouth, docked: armed.card, words: armed.words, well }))
  // A mind changed: off it, upward. Everything goes back as it was, the card on the hand at its own size.
  await to(on.x, on.y - 110); await wait(400)
  const off = await look()
  check('First-timer: taken off the well again, it says “Bin” in its quiet ink and the card is itself again (its own size), on the hand',
    off.says === 'Bin' && off.ink === up.ink && !!off.card && off.card.size >= 0.97 && Math.abs(off.card.y - (on.y - 110)) <= 30, JSON.stringify({ says: off.says, ink: off.ink, card: off.card, hand: { x: on.x, y: on.y - 110 } }))
  // Back onto it, rested, and let go.
  await to(on.x, on.y); await wait(350)
  strip.dropped = Date.now()
  await h.mouse.up()
  const gone = await place()
  const notice = () => h.evaluate(() => [...document.querySelectorAll('[data-toast]')].map((one) => one.innerText.replace(/\s+/g, ' ')).join(' | '))
  // The notice comes once the Bin's lid has shut on it, a third of a second on: read until it is up, two seconds at the most.
  let said = await notice()
  for (let i = 0; i < 25 && !/Undo/.test(said); i++) { await wait(80); said = await notice() }
  check('First-timer: let go on the Bin, the page\'s row is out of sight at once (it never stands in its list after it went in), and the notice that follows offers “Undo”',
    (!gone || !gone.seen) && /Bin/.test(said) && /Undo/.test(said), JSON.stringify({ row: gone, notice: said }))
  await wait(900)
  strip.on = false
  await film
  const frames = await h.evaluate(() => ((window.__binSeen.on = false), window.__binSeen.frames))
  // Between any two pictures 50 ms apart: the well's edges and the card (past what the hand itself moved) go a glide's
  // step at the most. A jump is the whole way in one: the well grows some 60px out of its icon, the card docks from 50px or more.
  let wellStep = 0, cardStep = 0, wellAt = '', cardAt = ''
  for (let i = 0, j = 0; i < frames.length; i++) {
    while (j < frames.length - 1 && frames[j].t - frames[i].t < 50) j++
    const a = frames[i], b = frames[j]
    if (b.t - a.t < 50 || b.t - a.t > 120) continue
    // A pair of pictures can stand up to 120 ms apart under load: the step is said per 50 ms, so a slow pair is not read as a jump.
    const per = 50 / (b.t - a.t)
    if (a.well && b.well) { const step = Math.max(...a.well.map((edge, k) => Math.abs(b.well[k] - edge))) * per; if (step > wellStep) (wellStep = step), (wellAt = `${Math.round(a.t - frames[0].t)}ms`) }
    // The card's own move past what the hand moved in that time: docked and still while the hand moves on is no jump.
    if (a.card && b.card && a.split === b.split) { const step = (Math.hypot(b.card[0] - a.card[0], b.card[1] - a.card[1]) - Math.hypot(b.x - a.x, b.y - a.y)) * per; if (step > cardStep) (cardStep = step), (cardAt = `${Math.round(a.t - frames[0].t)}ms`) }
  }
  const welled = frames.filter((one) => one.well).length
  // How far the well's edges travel in all, growing out of the icon and back (two fifths of its width, so it follows the
  // sidebar's): a glide's fastest 50 ms covers about half of that, a jump all of it. The limit is three fifths of the way.
  const wells = frames.filter((one) => one.well).map((one) => one.well)
  const wellWay = wells.length ? Math.max(...[0, 1, 2, 3].map((k) => Math.max(...wells.map((box) => box[k])) - Math.min(...wells.map((box) => box[k])))) : 0
  const wellMost = wellWay * 0.6
  check('First-timer: from the pick-up to after the drop nothing jumps: between any two pictures 50 ms apart the well\'s box moves three fifths of its whole way at the most and the card 45px more than the hand itself moved',
    welled >= 30 && wellWay > 0 && wellStep <= wellMost && cardStep <= 45, `${frames.length} frames read, the well up in ${welled}; the well's worst step ${Math.round(wellStep)}px of ${Math.round(wellWay)}px in all (${Math.round(wellMost)}px allowed) at ${wellAt}, the card's ${Math.round(cardStep)}px at ${cardAt}${dir ? `; the strip: ${strip.n} pictures in ${dir}` : ''}`)
  const after = await look()
  check('First-timer: once it has gone in, the well is put away and the Bin is its plain icon again beside the others', !after.well && after.beside.length > 0 && after.beside.every((one) => one > 0.9) && !after.card, JSON.stringify({ well: after.well, beside: after.beside, card: after.card }))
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
        await binDrop(h, check, carried2)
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
      // The card in the hand is a row's size, its folder drawn small and in its colour: the Mac's folder picture alone was
      // carried at its full size, grey, over the rows (the owner, 16 Dec: "what the fuck").
      const card = await h.evaluate(() => {
        const one = [...document.querySelectorAll('[data-carried-card]')].filter((it) => it.getBoundingClientRect().width > 0).at(-1)
        const pic = one?.querySelector('img, svg')?.getBoundingClientRect()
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
  // A row of Writing's own list, carried down it and put back with Esc; then the page's tab carried down onto the page.
  await go('articles'); await h.waitForTimeout(600)
  const r3 = await dragSeen(h, '[data-page="articles"] [data-row][data-id]', [[0, 20], [6, 60], [12, 110], [4, 150]], { up: false })
  check('Everyday user: a row carried down Writing\'s list is born under the hand, keeps where it was taken hold of within 2px every frame, past the lines that open, and says what letting go does', onHand(r3) && !!r3.words, said(r3))
  await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
  const r4 = await dragSeen(h, '[data-tab-row] [data-tab]', [[0, 30], [20, 140], [60, 260], [90, 320]], { up: false })
  check('Everyday user: a tab carried down off its row onto the page rides on the hand as a card from its first frame', onHand(r4), said(r4))
  await h.keyboard.press('Escape'); await h.mouse.up(); await h.waitForTimeout(700)
}
