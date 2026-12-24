// Mac only: before the app is signed, the two small apps inside it (the Quick Look preview, the Share menu) are signed
// with the owner's Developer ID too. electron-builder leaves Contents/PlugIns alone, and Apple refuses an app that holds
// anything signed by this Mac alone. Each keeps its own sandbox. On a Mac without the certificate they stay as built.
const { execFileSync } = require('child_process')
const path = require('path')

const NATIVE = path.join(__dirname, '..', 'native')
const PLUGINS = { 'HaligtreeQuickLook.appex': 'quicklook', 'HaligtreeShare.appex': 'share' }

exports.default = async function signPlugins({ appOutDir, packager, electronPlatformName }) {
  if (electronPlatformName !== 'darwin') return
  const known = execFileSync('security', ['find-identity', '-v', '-p', 'codesigning']).toString()
  const id = known.match(/([0-9A-F]{40}) "Developer ID Application:/)?.[1]
  if (!id) return console.log('  • no Developer ID certificate on this Mac: the app is not one Apple can check')
  const inside = path.join(appOutDir, `${packager.appInfo.productFilename}.app`, 'Contents/PlugIns')
  for (const [name, source] of Object.entries(PLUGINS)) {
    execFileSync('codesign', ['--force', '--timestamp', '--options', 'runtime', '--entitlements', path.join(NATIVE, source, 'entitlements.plist'), '--sign', id, path.join(inside, name)], { stdio: 'inherit' })
  }
}
