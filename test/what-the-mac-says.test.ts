// What macOS tells a person about the app, in words only the build's own files hold: its questions, and Finder's Get
// Info. Run with: node --test test/what-the-mac-says.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const read = (file: string): string => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
const builder = read('electron-builder.yml')
/** Each question's words, by its key: the app's own, and each helper's, which macOS may ask in instead. */
const questions = [...builder.matchAll(/^ {4}(NS\w+UsageDescription): (?!null)(.+)$/gm)].map(([, key, words]) => ({ key, words, in: 'the app' })).concat(
  readdirSync(new URL('../native', import.meta.url)).filter((name) => name.endsWith('-Info.plist')).flatMap((name) =>
    [...read(`native/${name}`).matchAll(/<key>(NS\w+UsageDescription)<\/key>\s*<string>([^<]+)</g)].map(([, key, words]) => ({ key, words, in: name }))))
const asked = (key: string): string[] => questions.filter((one) => one.key.includes(key)).map((one) => one.words)

test('someone reading macOS’s question before they say yes is told what is sent, and to whom', () => {
  const place = asked('Location')
  assert.equal(place.length, 4)
  assert.equal(new Set(place).size, 1, 'the location question is not the same wherever it is asked')
  // The two the spot goes to, each named in the question as Settings names it.
  const sends = { Apple: /CLGeocoder\(\)\.reverseGeocodeLocation/.test(read('native/where.swift')), 'MET Norway': /api\.met\.no/.test(read('src/main/day-sky.ts')) }
  const settings = /title="Where you wrote it"[^\n]*/.exec(read('src/renderer/src/components/haligtree/settings-view.tsx'))![0]
  for (const [who, sent] of Object.entries(sends)) assert.deepEqual([place[0].includes(who), settings.includes(who)], [sent, sent], who)

  // Speech: "Nothing is sent anywhere", so no helper may let Apple's servers make the words.
  for (const words of asked('SpeechRecognition')) assert.match(words, /on this Mac.*Nothing is sent anywhere/)
  for (const helper of ['listen', 'meeting', 'transcribe']) {
    const swift = read(`native/${helper}.swift`)
    assert.deepEqual([...swift.matchAll(/requiresOnDeviceRecognition = (\w+)/g)].map(([, how]) => how), ['true'], helper)
    assert.match(swift, /supportsOnDeviceRecognition else/, helper)
  }
})

test('Finder’s Get Info names Haligtree, and the Mac files it with the apps for getting things done', () => {
  const { author, homepage } = JSON.parse(read('package.json')) as Record<string, string>
  assert.deepEqual([author, homepage], ['Haligtree', 'https://haligtree.app'])
  assert.match(builder, /^mac:\n(?: .*\n)*? {2}category: public\.app-category\.productivity$/m)
})
