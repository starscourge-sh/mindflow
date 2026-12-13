// Run with: node --test test/file-label.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileNamed, firstLine } from '../src/main/import.ts'

test('a note holding a file alone is named by the file, not "File"', () => {
  const file = (fileName: string) => ({ type: 'attachment', attrs: { src: 'haligtree://assets/x.pdf', name: fileName, size: 2048 } })
  const named = (body: unknown): string => firstLine(body) || fileNamed(JSON.stringify(body))
  assert.equal(named({ type: 'doc', content: [file('box-book.pdf'), { type: 'paragraph' }] }), 'box-book.pdf')
  assert.equal(named({ type: 'doc', content: [file('Notes "draft".pdf')] }), 'Notes "draft".pdf')
  // Words written beside it still name it.
  assert.equal(named({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Read on the train' }] }, file('box-book.pdf')] }), 'Read on the train')
})
