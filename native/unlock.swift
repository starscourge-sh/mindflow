// Touch ID for private notes: asks the Mac to check that it is you, with your fingerprint or, when there is none or it
// fails, the Mac's own password. Mac only (LocalAuthentication is Apple's); Haligtree on another system never offers the
// lock. Built by native/build-unlock.sh.
//   unlock --status        says whether this Mac can check at all (it has a fingerprint or a password), without asking
//   unlock "<reason>"      shows the Mac's own box, "Haligtree is trying to <reason>", and ends once it is answered
// Each run prints one line:
//   {"ok":true}
//   {"can":true|false}                                (--status)
//   {"error":{"code":"cancelled|unavailable|failed","message":"..."}}
import Foundation
import LocalAuthentication

func say(_ object: [String: Any]) {
  if let data = try? JSONSerialization.data(withJSONObject: object), let line = String(data: data, encoding: .utf8) {
    print(line)
    fflush(stdout)
  }
}
func fail(_ code: String, _ message: String) -> Never {
  say(["error": ["code": code, "message": message]])
  exit(1)
}

let args = Array(CommandLine.arguments.dropFirst())
let context = LAContext()
var problem: NSError?
let can = context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &problem)
if args.first == "--status" {
  say(["can": can])
  exit(0)
}
guard can else { fail("unavailable", problem?.localizedDescription ?? "This Mac has no way to check who you are") }
let reason = (args.first ?? "open a private note").prefix(120)
context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: String(reason)) { ok, error in
  if ok {
    say(["ok": true])
    exit(0)
  }
  let code = (error as? LAError)?.code
  switch code {
  case .userCancel, .systemCancel, .appCancel: fail("cancelled", "Cancelled")
  case .passcodeNotSet, .biometryNotAvailable: fail("unavailable", error?.localizedDescription ?? "This Mac cannot check who you are")
  default: fail("failed", error?.localizedDescription ?? "The Mac could not check who you are")
  }
}
// Never waits for ever: a box left unanswered is not held to.
DispatchQueue.main.asyncAfter(deadline: .now() + 120) { fail("late", "The Mac was not answered in time") }
RunLoop.main.run()
