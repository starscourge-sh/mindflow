// The Mac's own Thesaurus: the words that mean nearly the same as a word, from the Oxford thesaurus macOS keeps for its
// Dictionary app and Look Up. Offline, at once. Mac only (Dictionary Services is Apple's); on another system a word has no
// synonyms line. Built by native/build-thesaurus.sh.
//   thesaurus <word>   prints the Thesaurus's whole entry for the word on one line, nothing when it has none
// Apple publishes only the call that asks the one default Dictionary. Which dictionaries a Mac has, and their names, are read
// with the same calls Dictionary.app makes (found by name at run time, so a Mac without them simply answers nothing).
import CoreServices
import Foundation

typealias Available = @convention(c) () -> Unmanaged<CFSet>?
typealias Named = @convention(c) (OpaquePointer) -> Unmanaged<CFString>?

let args = Array(CommandLine.arguments.dropFirst())
guard let word = args.first, !word.isEmpty, word.count < 60 else { exit(1) }
guard let core = dlopen("/System/Library/Frameworks/CoreServices.framework/CoreServices", RTLD_NOW),
  let listing = dlsym(core, "DCSCopyAvailableDictionaries"), let naming = dlsym(core, "DCSDictionaryGetName"),
  let all = unsafeBitCast(listing, to: Available.self)()?.takeRetainedValue() as NSSet?
else { exit(0) }
let nameOf = unsafeBitCast(naming, to: Named.self)

var found: [String: DCSDictionary] = [:]
for one in all {
  let ref = one as AnyObject
  let name = nameOf(unsafeBitCast(ref, to: OpaquePointer.self))?.takeUnretainedValue() as String? ?? ""
  if name.hasSuffix("Thesaurus") || name.hasSuffix("Thesaurus of English") { found[name] = unsafeBitCast(ref, to: DCSDictionary.self) }
}
// The American writer's thesaurus first, as the default Dictionary is American; the other English one after it.
for name in ["Oxford American Writer’s Thesaurus", "Oxford Thesaurus of English"] {
  guard let dictionary = found[name],
    let entry = DCSCopyTextDefinition(dictionary, word as CFString, CFRangeMake(0, (word as NSString).length))?.takeRetainedValue()
  else { continue }
  print((entry as String).replacingOccurrences(of: "\n", with: " "))
  exit(0)
}
