// node scripts/frame-scenery.mjs: where the faces and the subject are in every painting the app ships, found once by
// this Mac's Vision (resources/labels --frame) and written to assets/scenery-frames.json, so a cut keeps them in its
// first frame and on a computer with no Vision too. Run it after adding a painting; test/picture-for.test.ts says when one has none.
import { execFileSync } from 'node:child_process'
import { readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const assets = new URL('../src/renderer/src/assets/', import.meta.url).pathname
const files = readdirSync(join(assets, 'scenery')).filter((one) => one.endsWith('.webp')).map((one) => join(assets, 'scenery', one))
const said = execFileSync(new URL('../resources/labels', import.meta.url).pathname, ['--frame', ...files], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 280_000 })
const near = (box) => box && Object.fromEntries(['x', 'y', 'w', 'h'].map((one) => [one, Math.round(box[one] * 1000) / 1000]))
const frames = said.trim().split('\n').map((line) => JSON.parse(line)).filter((one) => one.frame).map(({ frame }) => [basename(frame.path, '.webp'), { faces: frame.faces.map(near), subject: near(frame.subject) }])
writeFileSync(join(assets, 'scenery-frames.json'), `{\n${frames.map(([name, frame]) => `  ${JSON.stringify(name)}: ${JSON.stringify(frame)}`).join(',\n')}\n}\n`)
console.log(`${frames.length} of ${files.length} paintings framed`)
