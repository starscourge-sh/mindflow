// Mac only: built on the Mac's Services menu. On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
// "Send to Haligtree" in every app's Services menu (right-click selected words anywhere): macOS hands the
// words to Haligtree's services provider, which passes them, with the app they came from and the page's
// address when the app gives one, to JavaScript. Declared in electron-builder.yml (NSServices); macOS lists it
// once the app is in /Applications.
//   listen(callback)            callback({ text, app, url, title }) for each sending
//   send(text, url?)            the same path, from a pasteboard of its own, for tests: as if sent from Finder
//   Files picked in Finder (right-click, Quick Actions or Services, "Send to Haligtree"): callback({ files })
//   with their paths, one a line; sendFiles(paths) does the same for tests.
//   iphone(callback), iphoneMenu(): Continuity Camera, see its own heading below.
// Built by native/build-services.sh into resources/services.node.
#import <AppKit/AppKit.h>
#import <PDFKit/PDFKit.h>
#include <node_api.h>

static napi_threadsafe_function told = NULL;

struct Sent { NSString *text, *app, *url, *title, *files; };

static void Call(napi_env env, napi_value callback, void *context, void *data) {
  Sent *sent = (Sent *)data;
  if (env && callback) {
    napi_value object, value, nothing;
    napi_create_object(env, &object);
    const char *keys[] = {"text", "app", "url", "title", "files"};
    NSString *values[] = {sent->text, sent->app, sent->url, sent->title, sent->files};
    for (int i = 0; i < 5; i++) {
      if (!values[i].length) continue;
      napi_create_string_utf8(env, values[i].UTF8String, NAPI_AUTO_LENGTH, &value);
      napi_set_named_property(env, object, keys[i], value);
    }
    napi_get_undefined(env, &nothing);
    napi_call_function(env, nothing, callback, 1, &object, NULL);
  }
  delete sent;
}

@interface HTServices : NSObject
- (void)sendToHaligtree:(NSPasteboard *)board userData:(NSString *)data error:(NSString **)error;
- (void)sendFilesToHaligtree:(NSPasteboard *)board userData:(NSString *)data error:(NSString **)error;
@end
@implementation HTServices
- (void)sendToHaligtree:(NSPasteboard *)board userData:(NSString *)data error:(NSString **)error {
  NSString *text = [board stringForType:NSPasteboardTypeString] ?: @"";
  NSString *url = [board stringForType:NSPasteboardTypeURL] ?: @"";
  // Safari and others put the page's address and title together under this older name.
  NSArray *titled = [board propertyListForType:@"WebURLsWithTitlesPboardType"];
  NSString *title = @"";
  if ([titled isKindOfClass:NSArray.class] && titled.count == 2) {
    NSArray *urls = titled[0], *titles = titled[1];
    if (!url.length && [urls isKindOfClass:NSArray.class] && urls.count) url = urls[0];
    if ([titles isKindOfClass:NSArray.class] && titles.count) title = titles[0];
  }
  if (!text.length) {
    if (error) *error = @"There were no words to send";
    return;
  }
  // The words were picked in the app in front a moment ago: that is where they came from.
  NSRunningApplication *front = NSWorkspace.sharedWorkspace.frontmostApplication;
  NSString *app = [front.bundleIdentifier isEqualToString:NSBundle.mainBundle.bundleIdentifier] ? @"" : (front.localizedName ?: @"");
  if (told) napi_call_threadsafe_function(told, new Sent{text, app, url, title, @""}, napi_tsfn_nonblocking);
}
- (void)sendFilesToHaligtree:(NSPasteboard *)board userData:(NSString *)data error:(NSString **)error {
  NSArray<NSURL *> *urls = [board readObjectsForClasses:@[NSURL.class] options:@{NSPasteboardURLReadingFileURLsOnlyKey: @YES}] ?: @[];
  NSMutableArray<NSString *> *paths = [NSMutableArray array];
  for (NSURL *url in urls) if (url.path.length) [paths addObject:url.path];
  if (!paths.count) {
    if (error) *error = @"There were no files to send";
    return;
  }
  if (told) napi_call_threadsafe_function(told, new Sent{@"", @"Finder", @"", @"", [paths componentsJoinedByString:@"\n"]}, napi_tsfn_nonblocking);
}
@end

static HTServices *provider = nil;

/**
 * Node shutting down (a quit, or a switch to another book, which ends the run with app.exit): a sending that came
 * after Node freed the function would call it freed and crash the app. Run first (added after the function), on the
 * app's own thread, where sendings arrive too.
 */
static void Stop(void *) { told = NULL; }

static napi_value Listen(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing, name;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1) return nothing;
  if (told) {
    napi_remove_env_cleanup_hook(env, Stop, NULL);
    napi_release_threadsafe_function(told, napi_tsfn_release);
  }
  napi_create_string_utf8(env, "services", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, argv[0], NULL, name, 0, 1, NULL, NULL, NULL, Call, &told);
  napi_unref_threadsafe_function(env, told);
  napi_add_env_cleanup_hook(env, Stop, NULL);
  provider = provider ?: [HTServices new];
  // The menu line is declared in Info.plist; nothing to tell macOS at launch.
  NSApp.servicesProvider = provider;
  return nothing;
}

static napi_value Send(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2], nothing;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1 || !provider) return nothing;
  char buffer[65536];
  size_t length = 0;
  NSPasteboard *board = [NSPasteboard pasteboardWithUniqueName];
  [board clearContents];
  napi_get_value_string_utf8(env, argv[0], buffer, sizeof buffer, &length);
  [board setString:[NSString stringWithUTF8String:buffer] forType:NSPasteboardTypeString];
  if (argc > 1 && napi_get_value_string_utf8(env, argv[1], buffer, sizeof buffer, &length) == napi_ok && length)
    [board setString:[NSString stringWithUTF8String:buffer] forType:NSPasteboardTypeURL];
  NSString *error = nil;
  [provider sendToHaligtree:board userData:@"" error:&error];
  [board releaseGlobally];
  return nothing;
}

static napi_value SendFiles(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1 || !provider) return nothing;
  char buffer[65536];
  size_t length = 0;
  napi_get_value_string_utf8(env, argv[0], buffer, sizeof buffer, &length);
  NSMutableArray<NSURL *> *urls = [NSMutableArray array];
  for (NSString *path in [[NSString stringWithUTF8String:buffer] componentsSeparatedByString:@"\n"]) if (path.length) [urls addObject:[NSURL fileURLWithPath:path]];
  NSPasteboard *board = [NSPasteboard pasteboardWithUniqueName];
  [board clearContents];
  [board writeObjects:urls];
  NSString *error = nil;
  [provider sendFilesToHaligtree:board userData:@"" error:&error];
  [board releaseGlobally];
  return nothing;
}
// ---------------------------------------------------------------------------------------------------------------------
// Continuity Camera (items 68 and 62, Mac only): "Take Photo", "Scan Documents" and "Add Sketch" from a nearby iPhone.
// The lines are put in by macOS itself, and only into a context menu: NSMenu popUpContextMenu:withEvent:forView: runs
// AppKit's context menu plug-ins, one of which (_NSServicesSidecarContextMenuUpdater) asks the view's responder chain
// who takes pictures (validRequestorForSendType:returnType:, with no send type and an image return type) and, when one
// does and a phone is near, adds the phone's name and its three lines. What the phone made is handed to that responder
// (NSServicesMenuRequestor). Electron's page view takes only words, so the menu is popped for a view of our own, one
// point in size where the pointer is, which takes pictures and nothing else. Each picture is kept as a file in the
// temporary folder (a scan of several pages, as one picture a page) and its paths go to JavaScript, one a line.
//   iphone(callback)    callback({ files }) for each thing the phone made
//   iphoneMenu()        pops the menu where the pointer is, in the window in front; false when there is no window
// Until 16 Dec the menu was popped with popUpMenuPositioningItem and our own item carrying
// NSMenuItemImportFromDeviceIdentifier: macOS fills that identifier only in the main menu bar, at launch
// (-[NSApplication _customizeImportFromDeviceMenuItem]), so the line stayed a dead grey "Import from iPhone or iPad"
// and nothing happened (the owner, 16 Dec: "import from iphone does not work and has never worked").
// ---------------------------------------------------------------------------------------------------------------------
static napi_threadsafe_function phoned = NULL;

struct Photo { NSString *files; };
static void CallPhoto(napi_env env, napi_value callback, void *context, void *data) {
  Photo *photo = (Photo *)data;
  if (env && callback) {
    napi_value object, value, nothing;
    napi_create_object(env, &object);
    napi_create_string_utf8(env, photo->files.UTF8String, NAPI_AUTO_LENGTH, &value);
    napi_set_named_property(env, object, "files", value);
    napi_get_undefined(env, &nothing);
    napi_call_function(env, nothing, callback, 1, &object, NULL);
  }
  delete photo;
}

/** A picture's bytes as a file of its own in the temporary folder; its path, or nil. */
static NSString *KeepPicture(NSData *data, NSString *extension) {
  NSString *path = [NSTemporaryDirectory() stringByAppendingPathComponent:[NSString stringWithFormat:@"haligtree-iphone-%@.%@", NSUUID.UUID.UUIDString, extension]];
  return [data writeToFile:path atomically:YES] ? path : nil;
}

static NSArray<NSPasteboardType> *PictureTypes(void) {
  return @[NSPasteboardTypePNG, NSPasteboardTypeTIFF, NSPasteboardTypePDF, @"public.jpeg", @"com.adobe.pdf"];
}

/** The view the menu is popped for: one point where the pointer is, never clicked (hitTest is nil), never focused. */
@interface HTPhone : NSView <NSServicesMenuRequestor, NSMenuDelegate>
@end
@implementation HTPhone
- (NSView *)hitTest:(NSPoint)point { return nil; }
// It takes the keyboard while its menu is open: macOS enables “Take Photo” only for the first responder's chain, and the
// page's own view takes no pictures, so every choice was grey with the phone listed (the owner, 16 Dec).
- (BOOL)acceptsFirstResponder { return YES; }
- (id)validRequestorForSendType:(NSPasteboardType)sendType returnType:(NSPasteboardType)returnType {
  if (!sendType && returnType && [PictureTypes() containsObject:returnType]) return self;
  return [super validRequestorForSendType:sendType returnType:returnType];
}
/** With no phone near macOS adds nothing: the menu says so, rather than open empty. macOS adds the phone a moment after
 * the menu opens, so the menu is read once that has had its moment, never as it opens (it said "No iPhone or iPad
 * nearby" over the owner's own iPhone, 16 Dec). */
- (void)menuWillOpen:(NSMenu *)menu {
  [self performSelector:@selector(sayNone:) withObject:menu afterDelay:0.6 inModes:@[NSEventTrackingRunLoopMode, NSDefaultRunLoopMode]];
}
- (void)sayNone:(NSMenu *)menu {
  if (menu.numberOfItems > 0) return;
  NSMenuItem *none = [[NSMenuItem alloc] initWithTitle:@"No iPhone or iPad nearby" action:nil keyEquivalent:@""];
  none.enabled = NO;
  [menu addItem:none];
}
- (void)menuDidClose:(NSMenu *)menu { [NSObject cancelPreviousPerformRequestsWithTarget:self]; }
- (BOOL)writeSelectionToPasteboard:(NSPasteboard *)board types:(NSArray<NSPasteboardType> *)types { return NO; }
- (BOOL)readSelectionFromPasteboard:(NSPasteboard *)board {
  NSMutableArray<NSString *> *paths = [NSMutableArray array];
  NSData *pdf = [board dataForType:NSPasteboardTypePDF] ?: [board dataForType:@"com.adobe.pdf"];
  if (pdf) {
    // "Scan Documents": a PDF of the pages; each page a picture, drawn at twice its size so small print can be read.
    PDFDocument *document = [[PDFDocument alloc] initWithData:pdf];
    for (NSUInteger index = 0; index < document.pageCount; index++) {
      PDFPage *page = [document pageAtIndex:index];
      NSRect box = [page boundsForBox:kPDFDisplayBoxMediaBox];
      NSImage *image = [page thumbnailOfSize:NSMakeSize(box.size.width * 2, box.size.height * 2) forBox:kPDFDisplayBoxMediaBox];
      NSBitmapImageRep *rep = [[NSBitmapImageRep alloc] initWithData:image.TIFFRepresentation];
      NSString *path = KeepPicture([rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}], @"png");
      if (path) [paths addObject:path];
    }
  } else {
    // "Take Photo" and "Add Sketch": one picture, kept as it came when it is a PNG or JPEG.
    NSData *png = [board dataForType:NSPasteboardTypePNG];
    NSData *jpeg = [board dataForType:@"public.jpeg"];
    NSData *tiff = [board dataForType:NSPasteboardTypeTIFF];
    NSString *path = png ? KeepPicture(png, @"png") : jpeg ? KeepPicture(jpeg, @"jpg")
      : tiff ? KeepPicture([[[NSBitmapImageRep alloc] initWithData:tiff] representationUsingType:NSBitmapImageFileTypePNG properties:@{}], @"png") : nil;
    if (path) [paths addObject:path];
  }
  if (!paths.count) return NO;
  if (phoned) napi_call_threadsafe_function(phoned, new Photo{[paths componentsJoinedByString:@"\n"]}, napi_tsfn_nonblocking);
  return YES;
}
@end

// Kept in its window after the menu shuts: the phone's pictures come later, and are handed to this same view.
static HTPhone *phone = nil;

static void Unphone(void *) { phoned = NULL; }

static napi_value Iphone(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing, name;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1) return nothing;
  if (phoned) {
    napi_remove_env_cleanup_hook(env, Unphone, NULL);
    napi_release_threadsafe_function(phoned, napi_tsfn_release);
  }
  napi_create_string_utf8(env, "iphone", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, argv[0], NULL, name, 0, 1, NULL, NULL, NULL, CallPhoto, &phoned);
  napi_unref_threadsafe_function(env, phoned);
  napi_add_env_cleanup_hook(env, Unphone, NULL);
  return nothing;
}

static napi_value IphoneMenu(napi_env env, napi_callback_info info) {
  napi_value answer;
  NSWindow *window = NSApp.keyWindow ?: NSApp.mainWindow;
  NSView *content = window.contentView;
  if (!phoned || !content) return napi_get_boolean(env, false, &answer), answer;
  phone = phone ?: [[HTPhone alloc] initWithFrame:NSMakeRect(0, 0, 1, 1)];
  NSPoint inWindow = [window convertPointFromScreen:NSEvent.mouseLocation];
  [phone setFrameOrigin:[content convertPoint:inWindow fromView:nil]];
  if (phone.superview != content) [content addSubview:phone];
  NSEvent *event = [NSEvent mouseEventWithType:NSEventTypeRightMouseDown location:inWindow modifierFlags:0 timestamp:NSProcessInfo.processInfo.systemUptime
    windowNumber:window.windowNumber context:nil eventNumber:0 clickCount:1 pressure:1];
  NSMenu *menu = [[NSMenu alloc] initWithTitle:@"iPhone"];
  menu.delegate = phone;
  NSResponder *was = window.firstResponder;
  [window makeFirstResponder:phone];
  [NSMenu popUpContextMenu:menu withEvent:event forView:phone];
  // The picture comes later, to this view as the requestor macOS kept; the keyboard goes back to the page at once.
  if (window.firstResponder == phone) [window makeFirstResponder:was];
  return napi_get_boolean(env, true, &answer), answer;
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor all[] = {
    {"listen", NULL, Listen, NULL, NULL, NULL, napi_default, NULL},
    {"send", NULL, Send, NULL, NULL, NULL, napi_default, NULL},
    {"sendFiles", NULL, SendFiles, NULL, NULL, NULL, napi_default, NULL},
    {"iphone", NULL, Iphone, NULL, NULL, NULL, napi_default, NULL},
    {"iphoneMenu", NULL, IphoneMenu, NULL, NULL, NULL, napi_default, NULL},
  };
  napi_define_properties(env, exports, 5, all);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
