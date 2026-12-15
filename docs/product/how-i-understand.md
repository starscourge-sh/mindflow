# How the owner understands things (item 11)

Where this comes from: the owner's own confused moments, in their words, as the "Mistakes Not to Repeat" page keeps them
(mined from all 3,007 of their messages, 1 Oct to 18 Nov 2026), and the `how-to-explain` skill. Nothing here was sent
anywhere. To mine more of your own Claude Code sessions, on this Mac only, run `node scripts/mine-confusion.mjs --out digest.md`
(read-only on the logs, nothing is sent, runs only when you run it; one pass over several GB of logs takes minutes, so run it on a quiet Mac).

Run on 15 Dec over all 77 session files: 223 moments of confusion in the owner's own words (helpers' reports and pasted
skill text left out; counted in, they made 551), and in 179 of them (80%) the next answer landed. What they were:
a word or label they did not know, 93 (42%); not following what happened, 77 (35%); too much or too much jargon, 51
(23%); a number they could not check, 2. The five rows added on 15 Dec below come from that run.

## What confused them, and what landed

| They said | What was wrong | What landed | So Haligtree's words do this |
|---|---|---|---|
| "what does 'open today' and earlier' even mean" | A label made of the app's own terms | Plain words for what will happen to what | A label says the action and its object ("Move to Today"), never a state name |
| "does this make sense to a new user? what the fuck am i even looking at" | A count or code ("3 old", "9m") with no unit or reason | The thing it counts, said first | A number always says what it counts ("3 notes older than a month") |
| "speak english", "its just walls of text" | Jargon, or a paragraph before the point | The answer in the first line, then at most three lines | Hints and empty states are one sentence that says what to do next, not what the page is |
| "is a user supposed to guess how each value will look?" | A choice with no preview | Seeing the result before choosing | Every look, sound or motion choice previews itself in place |
| "i still dont know where we are at" | A long report with the answer at the bottom | Where things stand, in one line, then the detail | Review, digest and progress lines open with the result ("14 of 20 cards done"), not the method |
| "the only reason i can tell is because there is a gap" | A grouping that only layout explained | A name for each group | A group in a list or menu has a label; a gap alone never says "different" |
| "you are telling me NOTHING" (about a described screen) | Words about the thing instead of the thing | A real example, a real row | Hints show an example the person's own book can hold (a real note title), not a description of one |
| "i dont understand 'waiting on you'" | A status that needs them, with no action named | The one thing to do, by name | A line that waits on the person names the action and where it is ("Press “Keep” on 3 cards") |
| "what do you mean 3" | A reference by number to a list they cannot see | The item said again, by name | Refer to things by their name, never "item 3" or "the second one" |
| "give me a worked example and use simple english, dont be verbose" | A rule told in the abstract | One real case worked through, short | Help and empty states show one worked case from the book, not a rule |
| "so where are we?", "i dont know what you are doing" | Work reported as activity, not as state | Where things stand, done and not done, first | Progress lines say the state ("12 of 40 cards left"), never only what is happening |
| A sentence quoted back: "render unlinked until an admin add…" | A consequence said in system terms | What the person will see, and when | Warnings say what will look different on screen, in their words |

## Rules that follow

1. The answer or the next step comes first, in plain high-school words. Detail waits behind a "?" or a click.
2. Every number says what it counts and why it matters; a zero is left out, never celebrated.
3. A newcomer's reading comes first: a student, not a developer. Two near-synonyms get a one-line difference, or merge.
4. Show, don't describe: an example from the book beats a sentence about examples.
5. A choice shows what it will do before it is made (preview, tip, the result in a sentence).

Where these are applied already: hint sentences, Review's card prompts, the digest's lines, the sandbox's "Start here". Where to apply
them next: any new hint, empty state or setting line is read against the table above before it ships.
