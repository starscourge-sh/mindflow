// The Books page's data, from the sandbox's twelve public-domain books, through the same door the page uses
// (window.api.haligtree('reading:*')). No page is drawn here: the pages are built on this data.
//
// 1. The shelf is laid down whole: twelve files (EPUB and PDF), four being read at different places, four wanted, three
//    finished, one never opened; eleven covers, each with a spine colour, and Meditations with none on purpose; genres,
//    years, original titles; two collections, one book standing in both.
// 2. An everyday person: marks a wanted book finished and takes it back (Undo), types a genre in other capitals and gets
//    the one chip, files a book in a second collection and takes it out, deletes a collection and its books stay.
// 3. Nothing lands twice if the same things are done twice.
//
// Run on a sandbox seeded by this build (an empty QA_DATA seeds one, about 160 s):
//   QA_ARGS=--sandbox QA_DATA=<empty or a seeded copy> QA_ENTRY=$PWD/out-x/main/index.js HALIGTREE_QA_AWAY=1 node qa/reading-shelf.mjs
import { checks } from './harness.mjs'
import { sandbox } from './sandbox-lib.mjs'
process.env.QA_ARGS ??= '--sandbox'

const { check, done } = checks()
const c = await sandbox({ width: 1200, height: 800 })
const { v, errors } = c
try {
  const read = () => v('reading:shelf')
  let shelf = await read()
  const by = (title) => shelf.entries.find((one) => one.title === title)
  const TWELVE = ['Dracula', 'Frankenstein', 'Moby-Dick', 'Leaves of Grass', 'The Wonderful Wizard of Oz', "Alice's Adventures in Wonderland", 'Thus Spoke Zarathustra', 'Meditations', 'Pride and Prejudice', 'A Study in Scarlet', 'The Great Gatsby', 'The Communist Manifesto']
  const mine = shelf.entries.filter((one) => TWELVE.includes(one.title))
  const count = (status) => mine.filter((one) => one.status === status).length

  check('twelve public-domain books are on the shelf, each once', mine.length === 12 && new Set(mine.map((one) => one.src)).size === 12, mine.map((one) => one.title).join(' | '))
  check('both kinds of file: EPUBs and PDFs', mine.some((one) => one.format === 'epub') && mine.some((one) => one.format === 'pdf'), mine.map((one) => `${one.title}:${one.format}`).join(' | '))
  check('four reading, four wanted, three finished, one never opened', count('reading') === 4 && count('want') === 4 && count('finished') === 3 && mine.filter((one) => one.status === null).length === 1,
    ['reading', 'want', 'finished', null].map((one) => `${one}=${mine.filter((b) => b.status === one).length}`).join(' '))
  const reading = mine.filter((one) => one.status === 'reading')
  check('the four being read are at four different places', new Set(reading.map((one) => one.page)).size === 4 && reading.every((one) => one.progress > 0 && one.progress < 1), reading.map((one) => `${one.title} ${one.page}/${one.pages}`).join(' | '))
  check('finished books are at their last page and say when', mine.filter((one) => one.status === 'finished').every((one) => one.progress === 1 && one.finishedAt), mine.filter((one) => one.status === 'finished').map((one) => `${one.title} ${one.finishedAt}`).join(' | '))
  check('every cover was read for a spine colour: eleven coloured, Meditations plain', mine.every((one) => one.spineChecked) && mine.filter((one) => /^#[0-9a-f]{6}$/.test(one.spine ?? '')).length === 11 && by('Meditations').spine === null,
    mine.map((one) => `${one.title}:${one.spine}`).join(' | '))
  check('genres, years and original titles are kept', by('Dracula').genre === 'Gothic' && by('Dracula').decade === 1890 && by('Thus Spoke Zarathustra').originalTitle === 'Also sprach Zarathustra' && by('Meditations').year === 180,
    JSON.stringify([by('Dracula').genre, by('Dracula').decade, by('Thus Spoke Zarathustra').originalTitle, by('Meditations').year]))
  check('genres are listed with their counts', shelf.genres.some((one) => one.name === 'Gothic' && one.count === 2) && shelf.genres.some((one) => one.name === 'Philosophy' && one.count === 2), JSON.stringify(shelf.genres))
  const gothic = shelf.collections.find((one) => one.name === 'Gothic and uncanny')
  const ideas = shelf.collections.find((one) => one.name === 'Ideas worth arguing with')
  check('two collections, one book in both, and a book in a collection is still on the shelf', gothic?.count === 2 && ideas?.count === 4 && by('Frankenstein').collections.length === 2 && mine.length === 12, JSON.stringify(shelf.collections))

  // An everyday person.
  const was = await v('reading:status', by('Alice\'s Adventures in Wonderland').src, 'finished')
  shelf = await read()
  check('marking a wanted book finished makes it finished, and says what it was for Undo', by("Alice's Adventures in Wonderland").status === 'finished' && was.status === 'want', JSON.stringify(was))
  await v('reading:status', by("Alice's Adventures in Wonderland").src, was.status, { page: was.page })
  shelf = await read()
  check('Undo puts it back as it was: wanted', by("Alice's Adventures in Wonderland").status === 'want', by("Alice's Adventures in Wonderland").status)

  await v('reading:genre', by('Meditations').src, 'philosophy')
  shelf = await read()
  check('a genre typed in other capitals is the one that is kept: still two Philosophy, never a second chip', by('Meditations').genre === 'Philosophy' && shelf.genres.filter((one) => /philosophy/i.test(one.name)).length === 1, JSON.stringify(shelf.genres))

  const once = await v('reading:collection:create', 'gothic AND uncanny', [by('Dracula').src])
  const twice = await v('reading:collection:add', gothic.id, [by('Dracula').src, by('Moby-Dick').src])
  shelf = await read()
  check('a collection named again in other capitals is the same one, and a book already in it is not put in twice', once === gothic.id && twice === 1 && shelf.collections.find((one) => one.id === gothic.id).count === 3, `${once} ${twice} ${JSON.stringify(shelf.collections)}`)
  await v('reading:collection:remove', gothic.id, [by('Moby-Dick').src])
  shelf = await read()
  check('taking a book out of a collection touches that collection only', shelf.collections.find((one) => one.id === gothic.id).count === 2 && by('Moby-Dick').status === 'reading' && by('Frankenstein').collections.length === 2)

  const gone = await v('reading:collection:delete', ideas.id)
  shelf = await read()
  check('deleting a collection keeps every book and says what was in it, for Undo', gone.srcs.length === 4 && mine.every((one) => by(one.title)) && !shelf.collections.some((one) => one.id === ideas.id), JSON.stringify(gone))
  await v('reading:collection:create', gone.name, gone.srcs)
  shelf = await read()
  check('Undo of the delete brings it back with its books', shelf.collections.find((one) => one.name === 'Ideas worth arguing with')?.count === 4)

  check('no page errors', errors.length === 0, errors.join(' | ').slice(0, 300))
} finally {
  await c.close()
}
done()
