import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chapterTitle, cleanTitle } from '../src/main/clean-title.ts'

test('download-site stamps come off a PDF title', () => {
  assert.equal(cleanTitle('Cosmos - PDFDrive.com'), 'Cosmos')
  assert.equal(cleanTitle('Cosmos ( PDFDrive )'), 'Cosmos')
  assert.equal(cleanTitle('Algebra (Serge Lang) (z-lib.org)'), 'Algebra (Serge Lang)')
  assert.equal(cleanTitle('AI Engineering (Chip Huyen) (z-library.sk, 1lib.sk, z-lib.sk)'), 'AI Engineering (Chip Huyen)')
  assert.equal(cleanTitle('Microsoft Word - essay.docx'), 'Essay')
})
test('a title that is only a stamp or a number is no title', () => {
  assert.equal(cleanTitle('untitled'), '')
  assert.equal(cleanTitle('1683634991755'), '')
  assert.equal(cleanTitle('www.example.com'), '')
})
test('an ordinary title is left alone', () => {
  assert.equal(cleanTitle('The Picture of Dorian Gray'), 'The Picture of Dorian Gray')
  assert.equal(cleanTitle('Frankenstein: or, The Modern Prometheus'), 'Frankenstein: or, The Modern Prometheus')
})
test('a file name reads as a person would say it', () => {
  assert.equal(cleanTitle('18 - The Picture of Dorian Gray (Penguin Classics) (Oscar Wilde, Robert Mighall) (z-lib.org).pdf'), 'The Picture of Dorian Gray (Penguin Classics) (Oscar Wilde, Robert Mighall)')
  assert.equal(cleanTitle('1984 The Graphic Novel (Orwell, George) - 1949.pdf'), '1984 The Graphic Novel (Orwell, George) - 1949')
  assert.equal(cleanTitle('Data_Structures_in_Python.pdf'), 'Data Structures in Python')
  assert.equal(cleanTitle('1984'), '1984')
})
test('a Project Gutenberg stamp and an all lower or upper case name read as a book title', () => {
  assert.equal(cleanTitle('The Project Gutenberg eBook #38769: A Course of Pure Mathematics'), 'A Course of Pure Mathematics')
  assert.equal(cleanTitle('The Project Gutenberg EBook of Frankenstein, by Mary Shelley'), 'Frankenstein, by Mary Shelley')
  assert.equal(cleanTitle('frankenstein'), 'Frankenstein')
  assert.equal(cleanTitle('A COURSE OF PURE MATHEMATICS.pdf'), 'A Course of Pure Mathematics')
  assert.equal(cleanTitle('the crime book'), 'The Crime Book')
  assert.equal(cleanTitle('NASA'), 'NASA')
})
// A reader in a squeezed contents column: a book that sets its chapters in capitals ("D. OCTAVIUS CAESAR AUGUSTUS.")
// reads them as a contents page would, so each emperor can be told apart; numbers, acronyms and mixed titles are kept.
test('a chapter set all in capitals reads as a contents page sets it', () => {
  assert.equal(chapterTitle('D. OCTAVIUS CAESAR AUGUSTUS.'), 'D. Octavius Caesar Augustus.')
  assert.equal(chapterTitle('THE LIVES OF THE TWELVE CAESARS'), 'The Lives of the Twelve Caesars')
  assert.equal(chapterTitle('BOOK IV. THE CIVIL WAR'), 'Book IV. The Civil War')
  assert.equal(chapterTitle('PREFACE'), 'Preface')
  assert.equal(chapterTitle('NASA'), 'NASA')
  assert.equal(chapterTitle('(71)'), '(71)')
  assert.equal(chapterTitle('To which are added,'), 'To which are added,')
})
// The owner (2 Dec, "Ten Caesars"): an EPUB's title bar showed the ISBN the publisher put in its dc:title. The reader,
// the Books page and an import read dc:title through cleanTitle, so the ISBN is never the book's name.
test('an ISBN in a book\'s own title comes off, and a title that is only an ISBN is no title', () => {
  assert.equal(cleanTitle('Ten Caesars 9781501193095'), 'Ten Caesars')
  assert.equal(cleanTitle('Ten Caesars (ISBN 978-1-5011-9309-5)'), 'Ten Caesars')
  assert.equal(cleanTitle('Frankenstein; ISBN: 0-14-143951-3'), 'Frankenstein')
  assert.equal(cleanTitle('978-1-5011-9309-5'), '')
  assert.equal(cleanTitle('urn:isbn:0141439513'), '')
  assert.equal(cleanTitle('Nineteen Eighty-Four'), 'Nineteen Eighty-Four')
})
