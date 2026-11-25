// Moving a note to another book from its right-click, as Arc moves tabs to a profile (the user, 22 Nov): "Move to book ▸"
// lists every book, the open one ticked and "New book…" at its foot; a choice takes it there at once with no box, the
// notice says where, and Undo brings it back here and takes back the copy waiting for that book. Left alone, it stays
// in this book's Bin as a copy until the other book has taken it in (books.ts `settleMoves`, on this book's next open).
// An everyday user with several books, on a copy of book-master, never the user's own:
//   qa/run-one.sh out-x move-to-book+book
// In the sandbox (qa/run-one.sh out-x move-to-book) it checks the other half: the sandbox never writes into a real book.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
const { check, done } = checks()
const inSandbox = (process.env.QA_ARGS ?? '').includes('--sandbox')
const s = await sandbox({ width: 1300, height: 900, seeded: inSandbox })
const { h, v, close } = s
const wait = (ms) => h.waitForTimeout(ms)
const notice = () => h.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((one) => one.textContent).join(' | '))
const parcels = () => {
  const roots = [join(process.env.QA_DATA, 'arriving'), ...(existsSync(join(process.env.QA_DATA, 'books')) ? readdirSync(join(process.env.QA_DATA, 'books')).map((one) => join(process.env.QA_DATA, 'books', one, 'arriving')) : [])]
  return roots.flatMap((dir) => (existsSync(dir) ? readdirSync(dir).filter((one) => one.endsWith('.json')) : [])).length
}
try {
  const books = (await v('books:list')).books
  const target = books.find((one) => !one.current && one.id !== 'default') ?? books.find((one) => !one.current)
  const id = await h.evaluate(() => window.api.captures.create({ kind: 'note', body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A thought that belongs in the other book' }] }] } }))
  await s.go('inbox'); await wait(1200)
  const row = h.locator(`[data-id="${id}"], [data-capture-id="${id}"], [data-row-id="${id}"]`).first()
  const openMove = async () => {
    await row.click({ button: 'right' }); await wait(500)
    const line = h.locator('[role="menu"] [role="menuitem"]', { hasText: /^Move to/ }).first()
    const label = (await line.textContent())?.trim()
    await line.hover(); await wait(500)
    return { line, label }
  }
  const { label } = await openMove()
  if (process.env.QA_SHOTS) await h.screenshot({ path: `${process.env.QA_SHOTS}/move-to-book.png` })
  const sub = h.locator('[role="menu"]').last()
  const listed = (await sub.textContent()) ?? ''
  if (inSandbox) {
    // A first-timer trying it in the sandbox: told why, and nothing written into the real shelf's books.
    const before = parcels()
    await sub.locator('[role="menuitem"]').first().click(); await wait(1200)
    const after = { parcels: parcels(), status: (await h.evaluate((one) => window.api.captures.get(one), id))?.status, said: await notice() }
    check('in the sandbox, a move is refused with the reason, nothing written into a real book, the note left where it was', after.parcels === before && after.status !== 'discarded' && /sandbox never writes/i.test(after.said), JSON.stringify(after))
  } else {
    const current = books.find((one) => one.current)
    const ticked = await sub.locator('[role="menuitem"]', { hasText: current.name }).locator('svg[aria-label="Open now"]').count()
    const last = (await sub.locator('[role="menuitem"]').last().textContent())?.trim()
    check('its right-click has “Move to book ▸”: every book, the open one ticked, “New book…” at its foot', label === 'Move to book' && books.every((one) => listed.includes(one.name)) && ticked === 1 && last === 'New book…', JSON.stringify({ label, ticked, last, listed: listed.slice(0, 160) }))
    await sub.locator('[role="menuitem"]', { hasText: target.name }).last().click(); await wait(1200)
    const after = { status: (await h.evaluate((one) => window.api.captures.get(one), id))?.status, parcels: parcels(), said: await notice() }
    check('chosen, it goes at once: out of sight here, its copy waiting for the other, and the notice names where', after.status === 'discarded' && after.parcels === 1 && after.said.includes(`Moved to ${target.name}`), JSON.stringify(after))
    await h.locator('[role="status"] button', { hasText: 'Undo' }).first().click(); await wait(1200)
    const back = { status: (await h.evaluate((one) => window.api.captures.get(one), id))?.status, parcels: parcels() }
    check('Undo brings it back here and takes back the copy', back.status !== 'discarded' && back.parcels === 0, JSON.stringify(back))
    // Moved again and left past the notice: kept here as a copy (in the Bin) until the other book has taken it in.
    await openMove()
    await h.locator('[role="menu"]').last().locator('[role="menuitem"]', { hasText: target.name }).last().click()
    await wait(14000)
    let listedMove = []
    try { listedMove = JSON.parse(readFileSync(join(process.env.QA_DATA, books.find((one) => one.current).id === 'default' ? '' : join('books', books.find((one) => one.current).id), 'moved-out.json'), 'utf8')) } catch { /* none */ }
    const kept = { here: (await h.evaluate((one) => window.api.captures.get(one), id))?.status ?? null, parcels: parcels(), waiting: listedMove.length }
    check('left alone, it stays in this book’s Bin as a copy while the other book has not taken it in', kept.here === 'discarded' && kept.parcels === 1 && kept.waiting === 1, JSON.stringify(kept))
  }
} catch (error) { check('ran', false, error.stack) } finally { await close() }
done()
