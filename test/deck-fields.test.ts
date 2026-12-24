// Run with: node --test test/deck-fields.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deckNames, kindFieldsOf, kindTags, tagWord, whoFieldOf } from '../src/main/deck-fields.ts'

test('the maker field is found in English and the names shared decks use', () => {
  assert.equal(whoFieldOf(['Artwork', 'Artist', 'Title']), 'Artist')
  assert.equal(whoFieldOf(['Front', 'Creator']), 'Creator')
  assert.equal(whoFieldOf(['Image', 'Painter', 'Year']), 'Painter')
  assert.equal(whoFieldOf(['Quote', 'Made by']), 'Made by')
})

test('the maker field is found in other languages, accents or not', () => {
  assert.equal(whoFieldOf(['Bild', 'Künstler', 'Titel']), 'Künstler')
  assert.equal(whoFieldOf(['Bild', 'Kunstler']), 'Kunstler')
  assert.equal(whoFieldOf(['Œuvre', 'Artiste', 'Titre']), 'Artiste')
  assert.equal(whoFieldOf(['Obra', 'Artista']), 'Artista')
  assert.equal(whoFieldOf(['Werk', 'Maler']), 'Maler')
  assert.equal(whoFieldOf(['Tableau', 'Peintre']), 'Peintre')
  assert.equal(whoFieldOf(['Livre', 'Auteur']), 'Auteur')
  assert.equal(whoFieldOf(['Buch', 'Autorin']), 'Autorin')
  assert.equal(whoFieldOf(['Stück', 'Komponist']), 'Komponist')
  assert.equal(whoFieldOf(['Film', 'Réalisateur']), 'Réalisateur')
})

test('no maker field is guessed where there is none', () => {
  assert.equal(whoFieldOf(['Front', 'Back']), null)
  assert.equal(whoFieldOf(['Word', 'Meaning', 'DE', 'EN']), null)
  // A field that only contains the word is not taken: "Artist notes" is notes.
  assert.equal(whoFieldOf(['Artist notes']), null)
})

test('kind fields are found in any of the common languages', () => {
  assert.deepEqual(kindFieldsOf(['Artist', 'Period/Movement', 'Date']), ['Period/Movement'])
  assert.deepEqual(kindFieldsOf(['Era', 'Genre']), ['Era', 'Genre'])
  assert.deepEqual(kindFieldsOf(['Epoche', 'Stil', 'Schule']), ['Epoche', 'Stil', 'Schule'])
  assert.deepEqual(kindFieldsOf(['Époque', 'École', 'Mouvement']), ['Époque', 'École', 'Mouvement'])
  assert.deepEqual(kindFieldsOf(['Movimiento', 'Escuela', 'Estilo']), ['Movimiento', 'Escuela', 'Estilo'])
  assert.deepEqual(kindFieldsOf(['Image Source', 'Front', 'Operation']), [])
})

test('kind values become tags; dates and lists stay words', () => {
  assert.deepEqual(kindTags(['Baroque', 'Abstract Expressionism', 'c. 1620', 'Cubism, Futurism', '']), ['baroque', 'abstract-expressionism'])
  assert.deepEqual(kindTags(['Époque classique']), ['époque-classique'])
})

test('a deck made in Russian, Greek, Japanese, Chinese, Korean or Arabic is read as one in French is (22 Dec: its field names came out empty)', () => {
  for (const name of ['Художник', 'Учёный', 'Συγγραφέας', '作者', '画家', '작가', 'المؤلف']) assert.equal(whoFieldOf(['Картина', name, 'Год']), name)
  assert.deepEqual(kindFieldsOf(['Эпоха', 'Год', 'Жанр']), ['Эпоха', 'Жанр'])
  assert.deepEqual(kindFieldsOf(['Περίοδος', '流派', 'ジャンル', '시대']), ['Περίοδος', '流派', 'ジャンル', '시대'])
})

test('two own themes named in Cyrillic, both ending in 2, keep two ids (22 Dec: both were “2”, so the second took the first\'s place)', () => {
  // An own theme's id is its name read this way (lib/theme.ts `importTheme`).
  assert.deepEqual(['Ночь 2', 'Утро 2', 'ночь  2', 'Soft Dusk!'].map(tagWord), ['ночь-2', 'утро-2', 'ночь-2', 'soft-dusk'])
})

test('a deck is called by its topics while there are few, and by how many there are after that (24 Dec: a deck of 411 had them all read out, over the whole window)', () => {
  assert.deepEqual(deckNames(['Great Works of Art::Artists', 'Great Works of Art::Titles']), ['Great Works of Art: Artists, Titles'])
  assert.deepEqual(deckNames(['AnKing', ...Array.from({ length: 1410 }, (_, i) => `AnKing::Step ${i}`)]), ['AnKing: 1,410 decks'])
  // A whole collection.
  assert.deepEqual(deckNames(['French', 'Spanish', 'Greek']), ['French', 'Spanish', 'Greek'])
  assert.deepEqual(deckNames(['French', 'Spanish', 'Greek', 'Latin']), ['French', 'Spanish', '2 more decks'])
})
