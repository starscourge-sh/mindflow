// Run with: node --test test/same-idea.test.ts
// "You have written this before", and Home's "same idea": the letters two lines share (src/main/near.ts). A person who
// writes in Russian, Greek, Arabic or Japanese was told it of every new line: only a to z was compared, so all their
// lines were the same nothing. An article saved from a site named in those letters lost its title the same way.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { grams, overlap } from '../src/main/near.ts'
import { articleNames } from '../src/main/article-names.ts'

const alike = (a: string, b: string): number => overlap(grams(a), grams(b))

test('someone who writes in any language is told a line is written before only when it is', () => {
  const pairs: [string, string, string][] = [
    ['Память это реконструкция, а не запись', 'Память - это реконструкция а не запись!', 'Утром купить хлеб и молоко'],
    ['Η μνήμη είναι ανακατασκευή', 'η μνήμη είναι ανακατασκευή.', 'Αύριο πάμε στη θάλασσα'],
    ['الذاكرة إعادة بناء وليست تسجيلا', 'الذاكرة إعادة بناء، وليست تسجيلا', 'غدا نذهب إلى البحر'],
    ['記憶は記録ではなく再構成である', '記憶は記録ではなく、再構成である。', '明日は海へ行くつもりです'],
    ['Memory is a reconstruction, not a recording', 'memory is a reconstruction not a recording', 'Buy bread and milk in the morning']
  ]
  for (const [line, again, other] of pairs) {
    assert.ok(alike(line, again) > 0.55, `${again}: the same idea, ${alike(line, again)}`)
    assert.ok(alike(line, other) < 0.2, `${other}: another idea, ${alike(line, other)}`)
  }
  assert.ok(alike(pairs[0][0], pairs[3][0]) < 0.2, 'two languages are two ideas')
  assert.equal(alike('!!! ... ???', '--- ,,, ///'), 0, 'marks alone say nothing')
})

test('an article from a site named in its own letters keeps its title', () => {
  assert.deepEqual(articleNames({ titles: ['Как работает память - Лента'], siteName: 'Лента', publisher: '', hostname: 'news.example.org' }).title, 'Как работает память')
})
