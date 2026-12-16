import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inTheirCase } from '../src/main/long-rule.ts'

// The owner, 16 Dec: their notes are "app ideas", "twitter playbook"; Hal AI's "Image Handle Tilt" did not sound like them.
test('a name Hal AI gives is written in the case of the line it was made from', () => {
  // All lower case there: all lower case here, Hal AI's capitals too.
  assert.equal(inTheirCase('Image Handle Tilt', "for images on notes, ability to grab a handle 'figma-s… and tilt them"), 'image handle tilt')
  assert.equal(inTheirCase('Twitter Playbook For AI', 'twitter playbook: threads that worked and what ai tools to try'), 'twitter playbook for ai')
  // Sentence case there: sentence case here, their own capitals kept (a name, a label before a colon, capitals).
  assert.equal(inTheirCase('Build A Database In Go', 'Go: Code a database in 45 steps: a series of test-driven small coding puzzles'), 'Build a database in Go')
  assert.equal(inTheirCase('Figma Image Handles For AI', 'Notes on Figma and how image handles could work with AI tools later on'), 'Figma image handles for AI')
  // Title Case there: the name as given.
  assert.equal(inTheirCase('The Tendency To Confirm', 'Confirmation Bias: The Tendency To Search For Information That Confirms'), 'The Tendency To Confirm')
  // Only the first line counts: a note's later sentences do not make a lower-case title sentence case.
  assert.equal(inTheirCase('Weekly Review Notes', 'weekly review of what got done and what slipped through the week\nThen I sat down. It went fine.'), 'weekly review notes')
})
