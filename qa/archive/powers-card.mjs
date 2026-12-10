// A card on What Haligtree can do, found as a person finds it: the page draws
// only the open tab's cards (tabs down the left, as Settings has), so the tab
// that holds it is picked first. Returns the card, scrolled into view.
export async function powerCard(h, go, id) {
  await go('powers')
  await h.waitForTimeout(400)
  const card = h.locator(`[data-power="${id}"]`)
  if (!(await card.count())) {
    const tabs = h.locator('[data-sections] [data-section]')
    const n = await tabs.count()
    for (let i = 0; i < n && !(await card.count()); i++) {
      await tabs.nth(i).click()
      await h.waitForTimeout(300)
    }
  }
  if (!(await card.count())) throw new Error(`no card "${id}" on any tab of What Haligtree can do`)
  await card.scrollIntoViewIfNeeded()
  return card
}
