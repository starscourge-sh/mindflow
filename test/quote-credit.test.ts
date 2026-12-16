// Run with: node --test test/quote-credit.test.ts
import { test } from "node:test"
import assert from "node:assert/strict"
import { creditOf } from "../src/renderer/src/lib/quote-credit.ts"

// A quote is drawn in the display italic and the line that says who said it as a small upright credit. Each test is
// a kind of person and the quotes they really keep: the app must find their credit, and never shrink their own words.

test("a reader's kept lines: the name, the book and the place under the quote are its credit, with no dash", () => {
  const long = "Do not act as if thou wert going to live ten thousand years. Death hangs over thee. While thou livest, while it is in thy power, be good."
  assert.equal(creditOf("Marcus Aurelius, Meditations, Book 4, tr. George Long", long), "plain")
  assert.equal(creditOf("Henry David Thoreau, Walden", "…and detect how shallow it is."), "plain")
  // The quote leads on with a colon, and the credit starts with a book of the Bible and a verse.
  assert.equal(creditOf("Ecclesiastes 3:1, the King James Bible", "To every thing there is a season, and a time to every purpose under the heaven:"), "plain")
  assert.equal(creditOf("Seneca", "We suffer more often in imagination than in reality."), "plain")
  assert.equal(creditOf("Mary Oliver", "Tell me, what is it you plan to do with your one wild and precious life?"), "plain")
  assert.equal(creditOf("Letters from a Stoic", "It is not that we have a short time to live, but that we waste a lot of it."), "plain")
  assert.equal(creditOf("from Walden, chapter 2", "I went to the woods because I wished to live deliberately."), "plain")
})

test("someone pasting highlights from another app: a dash in front always makes the credit, whatever follows", () => {
  assert.equal(creditOf("— Albus Dumbledore", "It does not do to dwell on dreams and forget to live."), "dashed")
  assert.equal(creditOf("-- my grandmother, most Sundays", "Eat first"), "dashed")
  assert.equal(creditOf("~ unknown", "This too shall pass."), "dashed")
  // One hyphen and a space is a list item, never a credit.
  assert.equal(creditOf("- a point of my own", "The quote ended here."), null)
})

test("someone copying out a poem: its last line is the poem's, not a credit", () => {
  // The line before runs on with a comma, as verse does.
  assert.equal(creditOf("And sorry I could not travel both", "Two roads diverged in a yellow wood,"), null)
  assert.equal(creditOf("And that has made all the difference.", "I took the one less traveled by,"), null)
  // "I" has a capital and is no name.
  assert.equal(creditOf("But I have promises to keep", "The woods are lovely, dark and deep."), null)
  assert.equal(creditOf("I am large, I contain multitudes", "Very well then I contradict myself."), null)
})

test("someone keeping a quote of two paragraphs: the second is the quote's own, short or long", () => {
  assert.equal(creditOf("Stay foolish", "Stay hungry."), null)
  assert.equal(creditOf("And then it was over.", "The whole thing took a minute."), null)
  assert.equal(creditOf("The art of war", "All warfare is based on deception."), null)
  assert.equal(creditOf("my mother", "You will thank me one day."), null)
  const para = "It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness, it was the epoch of belief, it was the epoch of incredulity"
  assert.equal(creditOf(para, "A Tale of Two Cities opens so."), null)
  // Nothing before it: a quote of one line has no credit.
  assert.equal(creditOf("Marcus Aurelius", ""), null)
})
