# Every save says what it last saw

Every save of writing (a note, a page of Writing, a question, a day's page, a week's or month's page, a task's description) says the words it was made from. Main writes it only while those are still the words stored; when they are not, it refuses and answers with what is there now. The editor then folds the person's own typing into those newer words, or, when that cannot be done cleanly, shows the newer words and keeps the person's version in the page's history with a “Restore” on the notice. A save of words that does not say what it last saw is refused outright.

On 12 Dec the owner lost words in a note: a second editor of the same writing saved its older copy over them. Only notes asked "is this still what I saw?"; the Day page, the Week page, task descriptions, Read through, Questions, the Tidy pass and Collect's Undo wrote the whole text blind, and windows followed each other's changes in three different ways (the Week page in none).

## Decision

- Main: one shared piece, `saveWords` in `src/main/saved-words.ts`, for every kind of writing that is not a note's (`PLACES`: day, period, tasks). Notes keep their own check in the write itself (`captures.ts saveOne`, `haligtree.ts item:save`), which asks the same question. A save without a base throws.
- Renderer: one hook, `useSameWords` in `src/renderer/src/lib/same-words.ts`, for every editor of writing. It sends what the editor last saw, folds or keeps on a refusal, and is the one way an open editor follows a change made elsewhere.
- What the person sees when a save is refused: nothing, when their typing folds in cleanly; otherwise the notice "This note (page, description) changed elsewhere; your words are saved in its history" with “Restore”. Never a silent loss.
- Writes from main that read and change the stored words in one step (a tag added by the Tidy pass, a copy collected, a Feed line added to today's page) are not blind: they read what is there. An Undo of such a write puts back only while the words are still what it wrote (Collect's Undo; the Tidy pass's tag Undo).

## Consequences

- A new editor of writing uses `useSameWords`, and a new kind of writing gets an entry in `PLACES`; a save written another way is a bug.
- Programmatic writers of a day's or week's page or a task's description (the sandbox, Close the day) pass a base too (`null` for "nothing there yet").
- Check: `node --test test/saved-words.test.ts`, and the two-editor step for a day's and a week's page in `qa/save-keeps.mjs`.
