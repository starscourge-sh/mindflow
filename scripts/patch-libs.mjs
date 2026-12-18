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
    run(['-p1', '-s', '-f', '-i', file])
    console.log(`patch-libs: ${name} put in`)
  }
}
