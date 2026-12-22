// Where you wrote it: this Mac's own location, as the name of a town, for a Journal entry (Day One keeps one too).
// Mac only (CoreLocation and Apple's own place names); Haligtree on another system keeps no place. Built by native/build-where.sh.
//   where --status   says whether macOS has been asked and what it answered, without asking
//   where            asks macOS for location only if it has never been asked, then says the place and ends
// Each run prints one line:
//   {"status":"not-determined|denied|restricted|granted"}
//   {"place":"Cape Town, South Africa","lat":-33.92,"lon":18.42}   (the spot to two places, about a kilometre)
//   {"error":{"code":"...","message":"..."}}
import CoreLocation
import Foundation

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
func name(_ status: CLAuthorizationStatus) -> String {
  switch status {
  case .authorizedAlways: return "granted"
  case .denied: return "denied"
  case .restricted: return "restricted"
  default: return "not-determined"
  }
}

final class Finder: NSObject, CLLocationManagerDelegate {
  let manager = CLLocationManager()
  override init() {
    super.init()
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyKilometer
  }
  func start() {
    switch manager.authorizationStatus {
    case .notDetermined:
      manager.requestAlwaysAuthorization()
    case .denied, .restricted:
      fail("denied", "Location is off for Haligtree in System Settings")
    default:
      manager.requestLocation()
    }
  }
  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    switch manager.authorizationStatus {
    case .notDetermined: break
    case .denied, .restricted: fail("denied", "Location is off for Haligtree in System Settings")
    default: manager.requestLocation()
    }
  }
  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    guard let here = locations.last else { fail("none", "The Mac gave no place") }
    // The spot only to two places (about a kilometre), so the exact one never leaves this program: Apple is asked the
    // town's name with it, and main asks MET Norway the town's weather with it while "Fill in the weather" is on.
    let rough = { (degrees: Double) in (degrees * 100).rounded() / 100 }
    let (lat, lon) = (rough(here.coordinate.latitude), rough(here.coordinate.longitude))
    CLGeocoder().reverseGeocodeLocation(CLLocation(latitude: lat, longitude: lon)) { marks, _ in
      guard let mark = marks?.first else { fail("none", "The Mac could not name the place") }
      let town = mark.locality ?? mark.subAdministrativeArea ?? mark.administrativeArea
      let name = [town, mark.country].compactMap { $0 }.joined(separator: ", ")
      if name.isEmpty { fail("none", "The Mac could not name the place") }
      say(["place": name, "lat": lat, "lon": lon])
      exit(0)
    }
  }
  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    fail("failed", "The Mac could not find where it is")
  }
}

let args = Array(CommandLine.arguments.dropFirst())
if args.first == "--status" {
  say(["status": name(CLLocationManager().authorizationStatus)])
  exit(0)
}
let finder = Finder()
finder.start()
// Never waits for ever: a person who does not answer the question is not held to it.
DispatchQueue.main.asyncAfter(deadline: .now() + 25) { fail("late", "The Mac took too long to say where it is") }
RunLoop.main.run()
