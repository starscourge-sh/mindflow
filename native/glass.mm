// Mac only: built on the Mac's glass window material. On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
// Real glass under a window's own shapes, Raycast's way: the Mac's blur of the desktop (NSVisualEffectView, behind
// the window), dark or light, cut to the rounded shapes the page draws (quick capture's card, its round controls and
// its hint, or a sticky's card) and nothing else, so the clear room round them stays clear. Electron's own vibrancy
// fills the whole window with square-ish corners; this is the one piece it cannot do.
//   glass(handle, dark, shapes)   handle: win.getNativeWindowHandle(); shapes: [[x, y, width, height, radius], ...]
//                                 in the page's pixels from its top left. No shapes: the glass is taken away. A sixth number is a
//                                 notch's flare: how far it curves out along the screen's edge above and below itself, on its
//                                 right side (more than 0) or its left (less).
//   windows()                     where the other ordinary windows on the screen are: [[x, y, width, height], ...], from the
//                                 main screen's top left. Their places only, never a name or a picture: no permission asked.
//   nonActivating(handle)         a panel that takes the keys and clicks without making Haligtree the front app.
//   floatingPanel(handle, any?)   a panel marked to window managers as a system floating window: never tiled, moved,
//                                 resized or focused by their keys.
//   spell(text, start, length)    whether the word at that place in the text is misspelt, as the Mac judges it.
//   learn(word, how)              the word learnt, unlearnt, or let by for this run.
//   watchInUse(listen), mirrored()   a microphone or camera in use by another app, the screen mirrored: read, never opened.
// Built by native/build-glass.sh into resources/glass.node.
#import <AppKit/AppKit.h>
#import <CoreAudio/CoreAudio.h>
#import <CoreMediaIO/CMIOHardware.h>
#include <algorithm>
#include <libproc.h>
#include <mutex>
#include <node_api.h>
#include <objc/message.h>
#include <unistd.h>
#include <vector>

static const NSInteger kTag = 0x6c617373; // "lass": the view this module put in, found again by its tag.

struct Shape { CGFloat x, y, w, h, r, flare; };

/** The glass, known by its tag (NSView's own tag cannot be set from outside), and never in the way of a click. */
@interface MFGlassView : NSVisualEffectView
@end
@implementation MFGlassView
- (NSInteger)tag { return kTag; }
- (NSView *)hitTest:(NSPoint)point { return nil; }
@end

static NSView *contentOf(napi_env env, napi_value buffer) {
  void *data = NULL;
  size_t length = 0;
  if (napi_get_buffer_info(env, buffer, &data, &length) != napi_ok || length < sizeof(void *)) return nil;
  NSView *view = (__bridge NSView *)(*(void **)data);
  return view.window ? view.window.contentView : view;
}

/** The notch's outline, curve for curve the page's own (notch.tsx `outline`): flush with the screen's edge, flaring out along it. */
static NSBezierPath *NotchPath(const Shape &s) {
  CGFloat f = fabs(s.flare), r = s.r, t = s.y, b = s.y + s.h;
  // How far in from the screen's edge, on either side.
  CGFloat edge = s.flare > 0 ? s.x + s.w : s.x, way = s.flare > 0 ? -1 : 1;
  auto at = [&](CGFloat in, CGFloat y) { return NSMakePoint(edge + way * in, y); };
  NSBezierPath *path = [NSBezierPath bezierPath];
  [path moveToPoint:at(0, t - f)];
  [path curveToPoint:at(f, t) controlPoint1:at(0, t - f * 0.3) controlPoint2:at(f * 0.35, t)];
  [path lineToPoint:at(s.w - r, t)];
  [path curveToPoint:at(s.w, t + r) controlPoint1:at(s.w - r * 0.35, t) controlPoint2:at(s.w, t + r * 0.35)];
  [path lineToPoint:at(s.w, b - r)];
  [path curveToPoint:at(s.w - r, b) controlPoint1:at(s.w, b - r * 0.35) controlPoint2:at(s.w - r * 0.35, b)];
  [path lineToPoint:at(f, b)];
  [path curveToPoint:at(0, b + f) controlPoint1:at(f * 0.35, b) controlPoint2:at(0, b + f * 0.3)];
  [path closePath];
  return path;
}

static napi_value Glass(napi_env env, napi_callback_info info) {
  size_t argc = 3;
  napi_value argv[3];
  napi_value nothing;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 3) return nothing;
  NSView *content = contentOf(env, argv[0]);
  if (!content) return nothing;
  bool dark = false;
  napi_get_value_bool(env, argv[1], &dark);
  std::vector<Shape> shapes;
  uint32_t count = 0;
  napi_get_array_length(env, argv[2], &count);
  for (uint32_t i = 0; i < count; i++) {
    napi_value one;
    if (napi_get_element(env, argv[2], i, &one) != napi_ok) continue;
    double v[6] = {0, 0, 0, 0, 0, 0};
    uint32_t given = 0;
    napi_get_array_length(env, one, &given);
    for (uint32_t k = 0; k < std::min(given, 6u); k++) {
      napi_value n;
      if (napi_get_element(env, one, k, &n) == napi_ok) napi_get_value_double(env, n, &v[k]);
    }
    if (v[2] > 0 && v[3] > 0) shapes.push_back({v[0], v[1], v[2], v[3], v[4], v[5]});
  }

  NSVisualEffectView *glass = [content viewWithTag:kTag];
  if (shapes.empty()) {
    [glass removeFromSuperview];
    return nothing;
  }
  if (!glass) {
    glass = [[MFGlassView alloc] initWithFrame:content.bounds];
    glass.blendingMode = NSVisualEffectBlendingModeBehindWindow;
    // Kept on while another app is in front, as Raycast's is: the box is a panel that does not take the app's focus.
    glass.state = NSVisualEffectStateActive;
    [content addSubview:glass positioned:NSWindowBelow relativeTo:nil];
  }
  // Dark: the heavy HUD material, the desktop's colour coming through darkened. Light: the popover's, paler.
  glass.material = dark ? NSVisualEffectMaterialHUDWindow : NSVisualEffectMaterialPopover;
  glass.appearance = [NSAppearance appearanceNamed:dark ? NSAppearanceNameVibrantDark : NSAppearanceNameVibrantLight];
  // Never stretched with the window: the mask is drawn at the window's size now, so a window that grows (room for a
  // menu below the card) would stretch it, and the blurred shapes slid down and grew tall away from the card they
  // belong under. Held at this size, pinned to the window's top left (where the page measures from), until the page
  // sends its shapes again for the new size (lib/glass.ts sends on every change of the window's size too).
  glass.autoresizingMask = content.isFlipped ? (NSViewMaxXMargin | NSViewMaxYMargin) : (NSViewMaxXMargin | NSViewMinYMargin);
  glass.frame = content.bounds;
  NSSize size = content.bounds.size;
  std::vector<Shape> drawn = shapes;
  // The mask: opaque where the shapes are, clear elsewhere. Drawn flipped, so the page's top-left numbers fit as they are.
  glass.maskImage = [NSImage imageWithSize:size flipped:YES drawingHandler:^BOOL(NSRect) {
    [[NSColor blackColor] setFill];
    for (const Shape &s : drawn) {
      if (s.flare != 0) {
        [NotchPath(s) fill];
        continue;
      }
      CGFloat r = MIN(s.r, MIN(s.w, s.h) / 2);
      [[NSBezierPath bezierPathWithRoundedRect:NSMakeRect(s.x, s.y, s.w, s.h) xRadius:r yRadius:r] fill];
    }
    return YES;
  }];
  return nothing;
}

// The ordinary windows on the screen now (layer 0: an app's own, never a panel, the Dock or the menu bar): their places.
static napi_value Windows(napi_env env, napi_callback_info info) {
  napi_value out;
  napi_create_array(env, &out);
  NSArray *all = CFBridgingRelease(CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements, kCGNullWindowID));
  uint32_t n = 0;
  for (NSDictionary *one in all) {
    CGRect box;
    if ([one[(id)kCGWindowLayer] intValue] != 0 || [one[(id)kCGWindowAlpha] doubleValue] < 0.1) continue;
    if (!CGRectMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)one[(id)kCGWindowBounds], &box)) continue;
    double v[4] = {box.origin.x, box.origin.y, box.size.width, box.size.height};
    napi_value place;
    napi_create_array_with_length(env, 4, &place);
    for (uint32_t k = 0; k < 4; k++) {
      napi_value number;
      napi_create_double(env, v[k], &number);
      napi_set_element(env, place, k, number);
    }
    napi_set_element(env, out, n++, place);
  }
  return out;
}

// For a probe: the glass's size and its mask's, against the window's: [viewW, viewH, maskW, maskH,
// contentW, contentH], or nothing when there is no glass. The mask drawn for one size and shown at another is stretched.
static napi_value GlassFrame(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing, out;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1) return nothing;
  NSView *content = contentOf(env, argv[0]);
  NSVisualEffectView *glass = content ? [content viewWithTag:kTag] : nil;
  if (!glass) return nothing;
  double v[6] = {glass.frame.size.width, glass.frame.size.height, glass.maskImage.size.width, glass.maskImage.size.height, content.bounds.size.width, content.bounds.size.height};
  napi_create_array_with_length(env, 6, &out);
  for (uint32_t i = 0; i < 6; i++) {
    napi_value n;
    napi_create_double(env, v[i], &n);
    napi_set_element(env, out, i, n);
  }
  return out;
}

// Swipe back's fingers (swipe-back.tsx): a page hears the wheel but never whether the fingers lifted. The scroll
// NSEvent says: its phase ends when they lift (a glide may follow, as momentum); resting fingers send no end.
//   watchScroll(listen)   listen(kind, windowNumber): kind 'began' or 'ended' (the fingers lifted).
static napi_threadsafe_function scrollListener = NULL;
static id scrollMonitor = nil;

static void CallScroll(napi_env env, napi_value js, void *context, void *data) {
  NSArray *pair = (__bridge_transfer NSArray *)data;
  if (!env) return;
  napi_value args[2], global;
  napi_create_string_utf8(env, [(NSString *)pair[0] UTF8String], NAPI_AUTO_LENGTH, &args[0]);
  napi_create_double(env, [(NSNumber *)pair[1] doubleValue], &args[1]);
  napi_get_global(env, &global);
  napi_call_function(env, global, js, 2, args, NULL);
}

/**
 * Node shutting down (a quit, or a switch to another book, which ends the run with app.exit): the monitor goes before
 * Node frees the function it calls (added after that function, so Node runs this first), on the app's own thread,
 * where the monitor runs too. A scroll in the moment after would call a freed function and crash the app.
 */
static void StopScroll(void *) {
  if (scrollMonitor) [NSEvent removeMonitor:scrollMonitor];
  scrollMonitor = nil;
  scrollListener = NULL;
}

static napi_value WatchScroll(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing, name;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1 || scrollMonitor) return nothing;
  napi_create_string_utf8(env, "scroll", NAPI_AUTO_LENGTH, &name);
  if (napi_create_threadsafe_function(env, argv[0], NULL, name, 0, 1, NULL, NULL, NULL, CallScroll, &scrollListener) != napi_ok) return nothing;
  napi_unref_threadsafe_function(env, scrollListener);
  scrollMonitor = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskScrollWheel handler:^NSEvent *(NSEvent *event) {
    NSString *kind = nil;
    if (event.phase == NSEventPhaseBegan) kind = @"began";
    else if (event.phase == NSEventPhaseEnded || event.phase == NSEventPhaseCancelled) kind = @"ended";
    if (kind && scrollListener) napi_call_threadsafe_function(scrollListener, (__bridge_retained void *)@[kind, @(event.windowNumber)], napi_tsfn_nonblocking);
    return event;
  }];
  napi_add_env_cleanup_hook(env, StopScroll, NULL);
  return nothing;
}

// A force click (the trackpad's hard press, as Finder and Safari use it): Chromium gives a page no word of it, only
// the Mac's own Look Up. The pressure NSEvent's stage goes to 2 when a click turns into a force click.
//   watchForce(listen)   listen(windowNumber): once per force click, before the button is let go.
//   claimForce(on)       true while the press is on a thing a force click opens (the renderer says so on pointerdown):
//                        that press's force click is kept from the Mac's Look Up, so the two never open together. On
//                        words anywhere else Look Up stays as it was.
static napi_threadsafe_function forceListener = NULL;
static id forceMonitor = nil;
static NSInteger forceStage = 0;
static BOOL forceClaimed = NO;

static void CallForce(napi_env env, napi_value js, void *context, void *data) {
  NSNumber *number = (__bridge_transfer NSNumber *)data;
  if (!env) return;
  napi_value arg, global;
  napi_create_double(env, number.doubleValue, &arg);
  napi_get_global(env, &global);
  napi_call_function(env, global, js, 1, &arg, NULL);
}

// As StopScroll: the monitor goes before Node frees the function it calls.
static void StopForce(void *) {
  if (forceMonitor) [NSEvent removeMonitor:forceMonitor];
  forceMonitor = nil;
  forceListener = NULL;
}

static napi_value WatchForce(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing, name;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1 || forceMonitor) return nothing;
  napi_create_string_utf8(env, "force", NAPI_AUTO_LENGTH, &name);
  if (napi_create_threadsafe_function(env, argv[0], NULL, name, 0, 1, NULL, NULL, NULL, CallForce, &forceListener) != napi_ok) return nothing;
  napi_unref_threadsafe_function(env, forceListener);
  forceMonitor = [NSEvent addLocalMonitorForEventsMatchingMask:NSEventMaskPressure handler:^NSEvent *(NSEvent *event) {
    NSInteger was = forceStage;
    forceStage = event.stage;
    if (was < 2 && event.stage >= 2 && forceListener) napi_call_threadsafe_function(forceListener, (__bridge_retained void *)@(event.windowNumber), napi_tsfn_nonblocking);
    // Look Up runs from the stage going to 2 (Chromium's pressureChangeWithEvent:): a claimed press keeps it away.
    return forceClaimed && event.stage >= 2 ? nil : event;
  }];
  napi_add_env_cleanup_hook(env, StopForce, NULL);
  return nothing;
}

static napi_value ClaimForce(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing;
  bool on = false;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) == napi_ok && argc > 0) napi_get_value_bool(env, argv[0], &on);
  forceClaimed = on;
  return nothing;
}

// Electron's panel (type: 'panel') only says it is non-activating: its styleMask getter adds
// NSWindowStyleMaskNonactivatingPanel, but its setter never passes the mask on to NSPanel, and NSPanel tells the window
// server through that setter alone. So the window server was never told (_preventsActivation read NO), and quick capture
// taking the keys, or a click on it or a sticky, could make Haligtree the front app (SETFRONT in the Mac's log), which
// AeroSpace followed to the main window's workspace. This sets the one switch NSPanel's own setter sets for that mask.
// True when the window now prevents activation; false where the Mac has no such switch (nothing is changed then).
static napi_value NonActivating(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], out;
  napi_get_boolean(env, false, &out);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1) return out;
  NSView *content = contentOf(env, argv[0]);
  NSWindow *window = content.window;
  SEL set = NSSelectorFromString(@"_setPreventsActivation:"), get = NSSelectorFromString(@"_preventsActivation");
  // Only a window that already says it is a non-activating panel (Electron's panel is not an NSPanel by class).
  if (!(window.styleMask & NSWindowStyleMaskNonactivatingPanel) || ![window respondsToSelector:set] || ![window respondsToSelector:get]) return out;
  ((void (*)(id, SEL, BOOL))objc_msgSend)(window, set, YES);
  napi_get_boolean(env, ((BOOL (*)(id, SEL))objc_msgSend)(window, get), &out);
  return out;
}

// Mac only: a panel (quick capture, the stickies, the cards, the notch) told to the Mac's accessibility as a system
// floating window (AXSystemFloatingWindow), as the Mac's own floating things are, rather than an ordinary window
// (AXStandardWindow) or a floating one (AXFloatingWindow). Window managers read that, not our own rules. AeroSpace
// counts AXStandardWindow, AXDialog and AXFloatingWindow as windows; a window with no buttons it leaves alone as a popup
// only while that window is not focused, and a window it has once counted it keeps until the window closes. So a sticky
// written in, or the notch clicked, became one of its floating windows for good, and ⌥ h j k l (its `focus left`,
// which reaches floating windows too) landed on the notch's “+” instead of the next real window (the owner, 18 Dec).
// AXSystemFloatingWindow is never counted, focused or not; yabai and Amethyst manage standard windows only. One mark
// for every manager, instead of a patch per manager. Only a non-activating panel (Electron's `type: 'panel'`) is
// marked, unless the second argument is true (the focus pill, an ordinary window that lives on the desk). Answers the
// subrole the window now reports, read back, so a probe can see it took; an empty string where nothing was changed.
static napi_value FloatingPanel(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2], out;
  bool any = false;
  napi_create_string_utf8(env, "", NAPI_AUTO_LENGTH, &out);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1) return out;
  if (argc > 1) napi_get_value_bool(env, argv[1], &any);
  NSWindow *window = contentOf(env, argv[0]).window;
  if (!window || (!any && !(window.styleMask & NSWindowStyleMaskNonactivatingPanel))) return out;
  [window setAccessibilitySubrole:NSAccessibilitySystemFloatingWindowSubrole];
  NSString *now = [window accessibilitySubrole] ?: @"";
  napi_create_string_utf8(env, now.UTF8String, NAPI_AUTO_LENGTH, &out);
  return out;
}

// The focus pill and the stickies stay where they are when the desktop is shown ("Click wallpaper to reveal desktop",
// Mission Control's Show Desktop): the Mac pushes every window off the screen's edge then, unless it is stationary, as
// the desktop itself is. Electron has no switch for it. True when the window now has it.
static napi_value Stationary(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], out;
  napi_get_boolean(env, false, &out);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1) return out;
  NSWindow *window = contentOf(env, argv[0]).window;
  if (!window) return out;
  window.collectionBehavior |= NSWindowCollectionBehaviorStationary;
  napi_get_boolean(env, (window.collectionBehavior & NSWindowCollectionBehaviorStationary) != 0, &out);
  return out;
}

// Spelling, of the Mac's own checker (NSSpellChecker): the one that draws the red underline in every window, asked
// the same way the underline is (the text round the word, so the language is judged from the sentence and a Spanish
// word in a Spanish sentence is not "wrong"). A millisecond or so once the checker is awake.
//   spell(text, start, length)   {flagged, guesses (five at most), language}: the word is text[start, start + length).
//   spell()                      wakes the checker (its first answer is the slow one) and answers nothing.
//   learn(word, how)             how 'learn': into the Mac's own dictionary, for every app; 'unlearn': out of it again;
//                                'ignore': let by until the app quits, nothing written (a test run's way), and
//                                'unignore': no longer let by.
static NSInteger spellTag = 0;
static NSInteger SpellTag() {
  if (!spellTag) spellTag = [NSSpellChecker uniqueSpellDocumentTag];
  return spellTag;
}

static NSString *TextOf(napi_env env, napi_value value) {
  size_t length = 0;
  if (napi_get_value_string_utf16(env, value, NULL, 0, &length) != napi_ok) return nil;
  std::vector<char16_t> units(length + 1);
  if (napi_get_value_string_utf16(env, value, units.data(), length + 1, &length) != napi_ok) return nil;
  return [NSString stringWithCharacters:(const unichar *)units.data() length:length];
}

static napi_value Spell(napi_env env, napi_callback_info info) {
  size_t argc = 3;
  napi_value argv[3], nothing, out, value;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok) return nothing;
  @autoreleasepool {
    NSSpellChecker *checker = [NSSpellChecker sharedSpellChecker];
    if (argc < 3) {
      [checker checkString:@"awake" range:NSMakeRange(0, 5) types:NSTextCheckingTypeSpelling options:nil inSpellDocumentWithTag:SpellTag() orthography:NULL wordCount:NULL];
      return nothing;
    }
    NSString *text = TextOf(env, argv[0]);
    double start = 0, length = 0;
    napi_get_value_double(env, argv[1], &start);
    napi_get_value_double(env, argv[2], &length);
    if (!text || start < 0 || length < 1 || start + length > text.length) return nothing;
    NSRange word = NSMakeRange((NSUInteger)start, (NSUInteger)length);
    NSOrthography *orthography = nil;
    NSArray<NSTextCheckingResult *> *found = [checker checkString:text range:NSMakeRange(0, text.length) types:NSTextCheckingTypeSpelling options:nil inSpellDocumentWithTag:SpellTag() orthography:&orthography wordCount:NULL];
    BOOL flagged = NO;
    for (NSTextCheckingResult *one in found) {
      if (one.resultType == NSTextCheckingTypeSpelling && NSIntersectionRange(one.range, word).length) flagged = YES;
    }
    // The language the Mac read the text as: "und" where it is none of those it checks (nothing is flagged there).
    // Guesses are asked in that language; where it could not say, in the one the checker is set to.
    NSString *language = orthography.dominantLanguage ?: @"und";
    NSArray<NSString *> *guesses = flagged ? [checker guessesForWordRange:word inString:text language:[language isEqualToString:@"und"] ? checker.language : language inSpellDocumentWithTag:SpellTag()] : nil;
    napi_create_object(env, &out);
    napi_get_boolean(env, flagged, &value);
    napi_set_named_property(env, out, "flagged", value);
    napi_create_string_utf8(env, language.UTF8String ?: "", NAPI_AUTO_LENGTH, &value);
    napi_set_named_property(env, out, "language", value);
    napi_value list;
    uint32_t count = (uint32_t)MIN(guesses.count, (NSUInteger)5);
    napi_create_array_with_length(env, count, &list);
    for (uint32_t i = 0; i < count; i++) {
      napi_create_string_utf8(env, guesses[i].UTF8String, NAPI_AUTO_LENGTH, &value);
      napi_set_element(env, list, i, value);
    }
    napi_set_named_property(env, out, "guesses", list);
    return out;
  }
}

static napi_value Learn(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2], out;
  napi_get_boolean(env, false, &out);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 2) return out;
  @autoreleasepool {
    NSString *word = TextOf(env, argv[0]), *how = TextOf(env, argv[1]);
    if (!word.length) return out;
    NSSpellChecker *checker = [NSSpellChecker sharedSpellChecker];
    if ([how isEqualToString:@"learn"]) [checker learnWord:word];
    else if ([how isEqualToString:@"unlearn"]) [checker unlearnWord:word];
    else if ([how isEqualToString:@"ignore"]) [checker ignoreWord:word inSpellDocumentWithTag:SpellTag()];
    else if ([how isEqualToString:@"unignore"]) {
      NSMutableArray<NSString *> *kept = [[checker ignoredWordsInSpellDocumentWithTag:SpellTag()] mutableCopy] ?: [NSMutableArray array];
      [kept removeObject:word];
      [checker setIgnoredWords:kept inSpellDocumentWithTag:SpellTag()];
    }
    else return out;
    napi_get_boolean(env, true, &out);
    return out;
  }
}

// Whether a call may be on (main/in-meeting.ts): a microphone or a camera in use by another app, or the screen
// mirrored. Only the Mac's own "in use" flags are read, the way OverSight (objective-see) watches them: nothing is
// opened, started or captured, so there is no permission to ask for, no prompt, and no orange or green dot of
// Haligtree's own. The flags change as events (property listeners), never by asking again and again.
//   watchInUse(listen)  listen(mic, camera): as they are now, then again whenever a microphone or a camera starts or
//                       stops or the devices change. Read on a thread of its own, never the app's.
//   mirrored()          whether a screen is showing another's picture, this moment.
// The microphone, macOS 14 and later: each app that has sound open is a "process object" that says whether it is
// taking sound in (kAudioProcessPropertyIsRunningInput), so Haligtree's own voice note, talk to type and meeting
// recorder (this process and the ones it started) are told apart from another app's call, on any microphone. Before
// macOS 14 only the default microphone says "in use somewhere" (kAudioDevicePropertyDeviceIsRunningSomewhere), by
// anyone, Haligtree too. Cameras: each one's kCMIODevicePropertyDeviceIsRunningSomewhere.
static const AudioObjectPropertySelector kProcessList = 'prs#', kProcessPid = 'ppid', kProcessInput = 'piri';

static AudioObjectPropertyAddress AudioAt(AudioObjectPropertySelector selector) {
  return { selector, kAudioObjectPropertyScopeGlobal, 0 };
}
static CMIOObjectPropertyAddress CameraAt(CMIOObjectPropertySelector selector) {
  return { selector, kCMIOObjectPropertyScopeGlobal, 0 };
}

/** Haligtree itself, or a program it started (its pages, its sound helper, talk to type, the meeting recorder). */
static bool Ours(pid_t pid) {
  for (int step = 0; step < 6 && pid > 1; step++) {
    if (pid == getpid()) return true;
    struct proc_bsdinfo info;
    if (proc_pidinfo(pid, PROC_PIDTBSDINFO, 0, &info, sizeof(info)) <= 0) return false;
    pid = (pid_t)info.pbi_ppid;
  }
  return false;
}

template <typename ID, typename Address, typename Size, typename Read>
static std::vector<ID> ListOf(ID owner, Address at, Size size, Read read) {
  UInt32 bytes = 0;
  if (size(owner, &at, &bytes) != 0 || bytes < sizeof(ID)) return {};
  std::vector<ID> ids(bytes / sizeof(ID));
  if (read(owner, &at, &bytes, ids.data()) != 0) return {};
  ids.resize(bytes / sizeof(ID));
  return ids;
}
static std::vector<AudioObjectID> AudioList(AudioObjectID owner, AudioObjectPropertySelector selector) {
  return ListOf<AudioObjectID>(owner, AudioAt(selector),
    [](AudioObjectID o, AudioObjectPropertyAddress *a, UInt32 *n) { return AudioObjectGetPropertyDataSize(o, a, 0, NULL, n); },
    [](AudioObjectID o, AudioObjectPropertyAddress *a, UInt32 *n, AudioObjectID *out) { return AudioObjectGetPropertyData(o, a, 0, NULL, n, out); });
}
static std::vector<CMIOObjectID> CameraList() {
  return ListOf<CMIOObjectID>(kCMIOObjectSystemObject, CameraAt(kCMIOHardwarePropertyDevices),
    [](CMIOObjectID o, CMIOObjectPropertyAddress *a, UInt32 *n) { return CMIOObjectGetPropertyDataSize(o, a, 0, NULL, n); },
    [](CMIOObjectID o, CMIOObjectPropertyAddress *a, UInt32 *n, CMIOObjectID *out) { UInt32 used = 0; OSStatus said = CMIOObjectGetPropertyData(o, a, 0, NULL, *n, &used, out); *n = used; return said; });
}
static UInt32 AudioNumber(AudioObjectID object, AudioObjectPropertySelector selector) {
  AudioObjectPropertyAddress at = AudioAt(selector);
  UInt32 value = 0, bytes = sizeof(value);
  return AudioObjectGetPropertyData(object, &at, 0, NULL, &bytes, &value) == noErr ? value : 0;
}
static bool HasProcessList() {
  AudioObjectPropertyAddress at = AudioAt(kProcessList);
  return AudioObjectHasProperty(kAudioObjectSystemObject, &at);
}

static bool MicInUse() {
  if (HasProcessList()) {
    for (AudioObjectID process : AudioList(kAudioObjectSystemObject, kProcessList))
      if (AudioNumber(process, kProcessInput) && !Ours((pid_t)AudioNumber(process, kProcessPid))) return true;
    return false;
  }
  AudioObjectID device = AudioNumber(kAudioObjectSystemObject, kAudioHardwarePropertyDefaultInputDevice);
  return device != kAudioObjectUnknown && AudioNumber(device, kAudioDevicePropertyDeviceIsRunningSomewhere) != 0;
}
static bool CameraInUse() {
  CMIOObjectPropertyAddress at = CameraAt(kCMIODevicePropertyDeviceIsRunningSomewhere);
  for (CMIOObjectID camera : CameraList()) {
    UInt32 running = 0, used = 0;
    if (CMIOObjectGetPropertyData(camera, &at, 0, NULL, sizeof(running), &used, &running) == 0 && running) return true;
  }
  return false;
}
/** One screen showing another's picture: a projector or a television mirroring this Mac. */
static bool Mirrored() {
  CGDirectDisplayID displays[16];
  uint32_t count = 0;
  if (CGGetOnlineDisplayList(16, displays, &count) != kCGErrorSuccess) return false;
  for (uint32_t i = 0; i < count; i++)
    if (CGDisplayMirrorsDisplay(displays[i]) != kCGNullDirectDisplay) return true;
  return false;
}

static napi_value IsMirrored(napi_env env, napi_callback_info info) {
  napi_value out;
  napi_get_boolean(env, Mirrored(), &out);
  return out;
}
// For a check (qa/in-use-native.mjs): whether a process counts as Haligtree's own when the microphone is read, so its
// voice note, talk to type and meeting recorder are not "another app". Checked without any microphone being opened.
static napi_value IsOurs(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], out;
  double pid = 0;
  napi_get_boolean(env, false, &out);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1 || napi_get_value_double(env, argv[0], &pid) != napi_ok) return out;
  napi_get_boolean(env, Ours((pid_t)pid), &out);
  return out;
}

static napi_threadsafe_function inUseListener = NULL;
static dispatch_queue_t inUseQueue = NULL;
// Made once and never freed: the queue may still be at work while the process ends and frees its statics.
static std::mutex &inUseLock = *new std::mutex;
static std::vector<AudioObjectID> &heardAudio = *new std::vector<AudioObjectID>;
static std::vector<CMIOObjectID> &heardCameras = *new std::vector<CMIOObjectID>;

static void CallInUse(napi_env env, napi_value js, void *context, void *data) {
  if (!env) return;
  napi_value global, args[2];
  napi_get_global(env, &global);
  napi_get_boolean(env, ((uintptr_t)data & 1) != 0, &args[0]);
  napi_get_boolean(env, ((uintptr_t)data & 2) != 0, &args[1]);
  napi_call_function(env, global, js, 2, args, NULL);
}
/** Read on inUseQueue, never on the app's own thread (the first read wakes the Mac's sound and camera services, a quarter of a second), and handed over. */
static void SayInUse() {
  if (!inUseListener) return;
  uintptr_t said = (MicInUse() ? 1 : 0) | (CameraInUse() ? 2 : 0);
  // Held only to hand the answer over (the queue has no limit, so that never waits), so StopInUse never waits long.
  std::lock_guard<std::mutex> hold(inUseLock);
  if (inUseListener) napi_call_threadsafe_function(inUseListener, (void *)said, napi_tsfn_nonblocking);
}
/** Those in `now` not listened to yet; `heard` becomes `now`, so one that went (its listener went with it) is new again if its number comes back. */
template <typename ID>
static std::vector<ID> NotHeard(std::vector<ID> &heard, const std::vector<ID> &now) {
  std::vector<ID> fresh;
  for (ID one : now) if (std::find(heard.begin(), heard.end(), one) == heard.end()) fresh.push_back(one);
  heard = now;
  return fresh;
}
/** Each thing that can start or stop taking sound or pictures is listened to once; run on inUseQueue only. */
static void HearInUse() {
  if (!inUseListener) return;
  bool processes = HasProcessList();
  AudioObjectID device = processes ? kAudioObjectUnknown : AudioNumber(kAudioObjectSystemObject, kAudioHardwarePropertyDefaultInputDevice);
  AudioObjectPropertyAddress taking = AudioAt(processes ? kProcessInput : kAudioDevicePropertyDeviceIsRunningSomewhere);
  std::vector<AudioObjectID> audio = processes ? AudioList(kAudioObjectSystemObject, kProcessList) : device != kAudioObjectUnknown ? std::vector<AudioObjectID>{device} : std::vector<AudioObjectID>{};
  for (AudioObjectID one : NotHeard(heardAudio, audio))
    AudioObjectAddPropertyListenerBlock(one, &taking, inUseQueue, ^(UInt32, const AudioObjectPropertyAddress *) { SayInUse(); });
  CMIOObjectPropertyAddress running = CameraAt(kCMIODevicePropertyDeviceIsRunningSomewhere);
  for (CMIOObjectID camera : NotHeard(heardCameras, CameraList()))
    CMIOObjectAddPropertyListenerBlock(camera, &running, inUseQueue, ^(UInt32, const CMIOObjectPropertyAddress *) { SayInUse(); });
}

/**
 * Node shutting down (a quit, or a switch to another book, which ends the run with app.exit): the Mac's listeners
 * keep calling on the module's queue, and one that came after Node freed the function it calls aborted the app
 * ("Haligtree quit unexpectedly" on a switch: this queue's thread in uv_mutex_lock, from SayInUse). Run before that
 * function is freed (added after it, so Node runs this first): an answer being handed over is let finish, and from
 * then on every listener finds nothing to call and returns.
 */
static void StopInUse(void *) {
  std::lock_guard<std::mutex> hold(inUseLock);
  inUseListener = NULL;
}

static napi_value WatchInUse(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing, name;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1 || inUseListener) return nothing;
  napi_create_string_utf8(env, "inUse", NAPI_AUTO_LENGTH, &name);
  if (napi_create_threadsafe_function(env, argv[0], NULL, name, 0, 1, NULL, NULL, NULL, CallInUse, &inUseListener) != napi_ok) return nothing;
  napi_unref_threadsafe_function(env, inUseListener);
  inUseQueue = dispatch_queue_create("haligtree.in-use", DISPATCH_QUEUE_SERIAL);
  napi_add_env_cleanup_hook(env, StopInUse, NULL);
  // The lists themselves: an app opening sound for the first time, another microphone made the default, a camera
  // plugged in. Each is listened to from then on, and the answer read again.
  void (^again)(void) = ^{ HearInUse(); SayInUse(); };
  dispatch_async(inUseQueue, ^{
    AudioObjectPropertyAddress list = AudioAt(HasProcessList() ? kProcessList : kAudioHardwarePropertyDefaultInputDevice);
    AudioObjectAddPropertyListenerBlock(kAudioObjectSystemObject, &list, inUseQueue, ^(UInt32, const AudioObjectPropertyAddress *) { again(); });
    CMIOObjectPropertyAddress cameras = CameraAt(kCMIOHardwarePropertyDevices);
    CMIOObjectAddPropertyListenerBlock(kCMIOObjectSystemObject, &cameras, inUseQueue, ^(UInt32, const CMIOObjectPropertyAddress *) { again(); });
    again();
  });
  return nothing;
}

// Mac only: the notch of a screen, as the Mac itself says it (macOS 12 on; no Mac before had one). `display` is the
// CGDirectDisplayID Electron gives each screen. [left, width, height] in points from the screen's own left and top: the
// gap between the two strips of menu bar beside it, and the depth it takes. Nothing for a screen without one.
static napi_value Notch(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], out;
  uint32_t display = 0;
  napi_get_undefined(env, &out);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1 || napi_get_value_uint32(env, argv[0], &display) != napi_ok) return out;
  if (@available(macOS 12.0, *)) {
    for (NSScreen *one in NSScreen.screens) {
      if ([one.deviceDescription[@"NSScreenNumber"] unsignedIntValue] != display) continue;
      const NSRect left = one.auxiliaryTopLeftArea, right = one.auxiliaryTopRightArea;
      if (NSIsEmptyRect(left) || NSIsEmptyRect(right) || one.safeAreaInsets.top <= 0) return out;
      const double said[3] = { NSMaxX(left) - NSMinX(one.frame), NSMinX(right) - NSMaxX(left), one.safeAreaInsets.top };
      napi_create_array_with_length(env, 3, &out);
      for (uint32_t at = 0; at < 3; at++) {
        napi_value number;
        napi_create_double(env, said[at], &number);
        napi_set_element(env, out, at, number);
      }
      return out;
    }
  }
  return out;
}

// Mac only: the app in front now, by its process id (0 for none).
static napi_value FrontApp(napi_env env, napi_callback_info info) {
  napi_value out;
  napi_create_int32(env, NSWorkspace.sharedWorkspace.frontmostApplication.processIdentifier, &out);
  return out;
}

// Mac only: the front handed to the app with this process id, by name, rather than left for the Mac to pass to whichever
// app is next in its own order. True when that app is running and the Mac took the ask.
static napi_value HandFront(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], out;
  int32_t pid = 0;
  BOOL took = NO;
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) == napi_ok && argc > 0 && napi_get_value_int32(env, argv[0], &pid) == napi_ok) {
    NSRunningApplication *to = [NSRunningApplication runningApplicationWithProcessIdentifier:pid];
    if (@available(macOS 14.0, *)) {
      if (to) [NSApp yieldActivationToApplication:to];
      took = [to activateFromApplication:NSRunningApplication.currentApplication options:0];
    } else {
      took = [to activateWithOptions:0];
    }
  }
  napi_get_boolean(env, took, &out);
  return out;
}

NAPI_MODULE_INIT() {
  napi_value fn;
  if (napi_create_function(env, "notch", NAPI_AUTO_LENGTH, Notch, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "notch", fn);
  if (napi_create_function(env, "frontApp", NAPI_AUTO_LENGTH, FrontApp, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "frontApp", fn);
  if (napi_create_function(env, "handFront", NAPI_AUTO_LENGTH, HandFront, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "handFront", fn);
  if (napi_create_function(env, "mirrored", NAPI_AUTO_LENGTH, IsMirrored, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "mirrored", fn);
  if (napi_create_function(env, "watchInUse", NAPI_AUTO_LENGTH, WatchInUse, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "watchInUse", fn);
  if (napi_create_function(env, "ours", NAPI_AUTO_LENGTH, IsOurs, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "ours", fn);
  if (napi_create_function(env, "watchScroll", NAPI_AUTO_LENGTH, WatchScroll, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "watchScroll", fn);
  if (napi_create_function(env, "watchForce", NAPI_AUTO_LENGTH, WatchForce, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "watchForce", fn);
  if (napi_create_function(env, "claimForce", NAPI_AUTO_LENGTH, ClaimForce, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "claimForce", fn);
  if (napi_create_function(env, "glass", NAPI_AUTO_LENGTH, Glass, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "glass", fn);
  if (napi_create_function(env, "nonActivating", NAPI_AUTO_LENGTH, NonActivating, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "nonActivating", fn);
  if (napi_create_function(env, "floatingPanel", NAPI_AUTO_LENGTH, FloatingPanel, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "floatingPanel", fn);
  if (napi_create_function(env, "stationary", NAPI_AUTO_LENGTH, Stationary, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "stationary", fn);
  if (napi_create_function(env, "windows", NAPI_AUTO_LENGTH, Windows, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "windows", fn);
  if (napi_create_function(env, "glassFrame", NAPI_AUTO_LENGTH, GlassFrame, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "glassFrame", fn);
  if (napi_create_function(env, "spell", NAPI_AUTO_LENGTH, Spell, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "spell", fn);
  if (napi_create_function(env, "learn", NAPI_AUTO_LENGTH, Learn, NULL, &fn) == napi_ok) napi_set_named_property(env, exports, "learn", fn);
  return exports;
}
