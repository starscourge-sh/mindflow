// Applies patches/*.patch to node_modules after every install: small fixes to libraries, each said in its patch.
// Run again on an install already patched, it leaves it alone. (patch-package does this, but npm here fetches nothing new.)
import { execFileSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

const run = (args) => execFileSync('patch', args, { stdio: 'pipe' })
for (const name of readdirSync('patches').filter((one) => one.endsWith('.patch'))) {
  const file = `patches/${name}`
  try {
    run(['-p1', '-R', '--dry-run', '-s', '-f', '-i', file])
    console.log(`patch-libs: ${name} already in`)
  } catch {
    // Tried first, so a patch that does not fit (an older one already in, a new version of the library) changes nothing.
    try {
      run(['-p1', '--dry-run', '-s', '-f', '-i', file])
    } catch {
      throw new Error(`patch-libs: ${name} does not fit node_modules as it is: reinstall that package (npm install), then run this again`)
    }
    run(['-p1', '-s', '-f', '-i', file])
    console.log(`patch-libs: ${name} put in`)
  }
}
