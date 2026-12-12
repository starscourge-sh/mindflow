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
#import <objc/runtime.h>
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
// macOS fills a menu item that carries NSMenuItemImportFromDeviceIdentifier with those lines, and hands what the phone
// made to the responder that says it takes pictures (NSServicesMenuRequestor). Electron's page view takes only words, so
// the app's own delegate says it takes pictures, but only while this menu is up. Each picture is kept as a file in
// the temporary folder (a scan of several pages, as one picture a page) and its paths go to JavaScript, one a line.
//   iphone(callback)    callback({ files }) for each thing the phone made
//   iphoneMenu()        pops the menu where the pointer is; nothing to show (no phone near) is said by the menu itself
// ---------------------------------------------------------------------------------------------------------------------
static napi_threadsafe_function phoned = NULL;
static BOOL wantingPhoto = NO;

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

@interface HTPhone : NSObject <NSServicesMenuRequestor>
@end
@implementation HTPhone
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

static HTPhone *phone = nil;
/**
 * Who takes the picture, asked of the app itself (the end of every responder chain) while the iPhone menu is up, and
 * never otherwise: else the app's own answer. Put on the app's own class, never its delegate: AppKit reads once, when the
 * delegate is set, whether that delegate answers this, and Electron sets it long before this runs, so a method added to
 * the delegate afterwards was never asked, the menu's iPhone line stayed empty, and "From your iPhone…" did nothing
 * (12 Dec, proven by a small Cocoa program: added after the delegate was set, NSApp's answer stayed nil).
 */
static IMP appRequestor = NULL;
static id PhoneRequestor(id self, SEL cmd, NSPasteboardType sendType, NSPasteboardType returnType) {
  if (wantingPhoto && !sendType)
    for (NSString *type in @[NSPasteboardTypePNG, NSPasteboardTypeTIFF, NSPasteboardTypePDF, @"public.jpeg", @"com.adobe.pdf"])
      if ([returnType isEqualToString:type]) return phone;
  return appRequestor ? ((id (*)(id, SEL, NSPasteboardType, NSPasteboardType))appRequestor)(self, cmd, sendType, returnType) : nil;
}

static void Unphone(void *) { phoned = NULL; wantingPhoto = NO; }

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
  phone = phone ?: [HTPhone new];
  // Once: the app's own answer kept, and asked for everything that is not the iPhone's picture.
  if (!appRequestor) {
    SEL ask = @selector(validRequestorForSendType:returnType:);
    Method own = class_getInstanceMethod([NSApp class], ask);
    appRequestor = method_getImplementation(own);
    class_replaceMethod([NSApp class], ask, (IMP)PhoneRequestor, method_getTypeEncoding(own));
  }
  return nothing;
}

static napi_value IphoneMenu(napi_env env, napi_callback_info info) {
  napi_value nothing;
  napi_get_undefined(env, &nothing);
  if (!phoned) return nothing;
  NSMenu *menu = [[NSMenu alloc] initWithTitle:@"iPhone"];
  NSMenuItem *item = [[NSMenuItem alloc] initWithTitle:@"Import from iPhone or iPad" action:nil keyEquivalent:@""];
  item.identifier = NSMenuItemImportFromDeviceIdentifier;
  [menu addItem:item];
  wantingPhoto = YES;
  [menu popUpMenuPositioningItem:nil atLocation:NSEvent.mouseLocation inView:nil];
  // The pictures arrive after the menu is shut (the phone takes them), so macOS asks again a moment later: still wanted.
  return nothing;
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
