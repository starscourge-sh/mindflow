// Mac only: built on the Mac trackpad's haptics. On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
// A light tap on a Force Touch trackpad, the one the Mac gives when a window
// lines up with a guide. One call, `tap(kind)`: 0 alignment (a sticky lining
// up with an edge or another sticky), 1 a level change, 2 a generic tap.
// macOS plays it only while a finger is on a Force Touch trackpad; anywhere
// else it does nothing, which is what is wanted.
//
// Plain N-API (node_api.h), so the one binary loads in any Electron.
// Also `cursorInBackground()`, `buttonDown()` and `sinceClick()` (below).
// Built by native/build-haptic.sh into resources/haptic.node.
#import <AppKit/AppKit.h>
#include <node_api.h>

static napi_value Tap(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  int32_t kind = 0;
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) == napi_ok && argc > 0) napi_get_value_int32(env, argv[0], &kind);
  NSHapticFeedbackPattern pattern = kind == 1 ? NSHapticFeedbackPatternLevelChange : kind == 2 ? NSHapticFeedbackPatternGeneric : NSHapticFeedbackPatternAlignment;
  [[NSHapticFeedbackManager defaultPerformer] performFeedbackPattern:pattern performanceTime:NSHapticFeedbackPerformanceTimeNow];
  return NULL;
}

// The cursor from a window of an app that is not the active one. Quick capture is a panel that takes the
// keys without making Haligtree the active app (src/main/index.ts, `type: 'panel'`), and macOS shows only the
// active app's cursor changes, so its buttons kept the arrow and its writing never showed the I-beam.
// The window server's own switch for that, the one menu bar apps use. Says whether it is now on.
extern "C" int _CGSDefaultConnection(void);
extern "C" CGError CGSSetConnectionProperty(int, int, CFStringRef, CFTypeRef);
extern "C" CGError CGSCopyConnectionProperty(int, int, CFStringRef, CFTypeRef *);
static napi_value CursorInBackground(napi_env env, napi_callback_info info) {
  int connection = _CGSDefaultConnection();
  CGSSetConnectionProperty(connection, connection, CFSTR("SetsCursorInBackground"), kCFBooleanTrue);
  CFTypeRef now = NULL;
  bool on = CGSCopyConnectionProperty(connection, connection, CFSTR("SetsCursorInBackground"), &now) == kCGErrorSuccess && now == kCFBooleanTrue;
  if (now) CFRelease(now);
  napi_value result;
  napi_get_boolean(env, on, &result);
  return result;
}

// Whether the main mouse button (or a click on the trackpad) is held this moment: what hand.ts asks once a window
// carried by hand has stopped, to know it was let go. Read in the app itself, where it asked a new osascript each time.
static napi_value ButtonDown(napi_env env, napi_callback_info info) {
  napi_value result;
  napi_get_boolean(env, ([NSEvent pressedMouseButtons] & 1) == 1, &result);
  return result;
}

// Seconds since the last press of a mouse button (left or right) anywhere on the Mac, as the hardware sent it: what
// quick capture asks when the focus leaves it, to know a hand clicked away (index.ts stepAside). A key that switches
// AeroSpace workspaces, or ⌘-Tab, presses no button; a pointer carried by another app presses none either. The
// window server keeps this count for every app, with no permission to ask.
static napi_value SinceClick(napi_env env, napi_callback_info info) {
  CGEventSourceStateID state = kCGEventSourceStateHIDSystemState;
  double left = CGEventSourceSecondsSinceLastEventType(state, kCGEventLeftMouseDown);
  double right = CGEventSourceSecondsSinceLastEventType(state, kCGEventRightMouseDown);
  napi_value result;
  napi_create_double(env, left < right ? left : right, &result);
  return result;
}

// Mac only: the cursor set by hand. A window that lets clicks through its clear room has no cursor of its own while it
// does, and the Mac sets a window's cursor only as the pointer moves in: a pill that grows out under a resting pointer
// kept the arrow. Main calls this as such a window takes the pointer back, with what its page last asked for
// (0 the arrow, 1 the hand, 2 the I-beam). Says the kind it set, or -1 for one it does not know.
static napi_value SetCursor(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  int32_t kind = -1;
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) == napi_ok && argc > 0) napi_get_value_int32(env, argv[0], &kind);
  NSCursor *cursor = kind == 0 ? [NSCursor arrowCursor] : kind == 1 ? [NSCursor pointingHandCursor] : kind == 2 ? [NSCursor IBeamCursor] : nil;
  if (cursor) [cursor set];
  napi_value result;
  napi_create_int32(env, cursor ? kind : -1, &result);
  return result;
}

NAPI_MODULE_INIT() {
  napi_value set;
  if (napi_create_function(env, "setCursor", NAPI_AUTO_LENGTH, SetCursor, NULL, &set) == napi_ok) napi_set_named_property(env, exports, "setCursor", set);
  napi_value click;
  if (napi_create_function(env, "sinceClick", NAPI_AUTO_LENGTH, SinceClick, NULL, &click) == napi_ok) napi_set_named_property(env, exports, "sinceClick", click);
  napi_value button;
  if (napi_create_function(env, "buttonDown", NAPI_AUTO_LENGTH, ButtonDown, NULL, &button) == napi_ok) napi_set_named_property(env, exports, "buttonDown", button);
  napi_value cursor;
  if (napi_create_function(env, "cursorInBackground", NAPI_AUTO_LENGTH, CursorInBackground, NULL, &cursor) == napi_ok) napi_set_named_property(env, exports, "cursorInBackground", cursor);
  napi_value fn;
  if (napi_create_function(env, "tap", NAPI_AUTO_LENGTH, Tap, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "tap", fn);
  return exports;
}
