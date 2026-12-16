// Mac only: built on Apple's Visual Look Up (native/lookup.swift). On Linux this feature is simply absent; no equivalent is built (the owner, 8 Dec).
// The N-API side of Look Up on pictures: hands JavaScript's asks to lookup.swift and its answers back.
//   listen(callback)                         callback({ id, found }) once for each show, found true when Apple found something
//   show(handle, path, id, x, y, w, h, cx, cy, cw, ch, open)
//                                            handle: the window's getNativeWindowHandle(); the picture's rect and the part of
//                                            it in sight, in points from the content view's top-left; open: Apple's panel too
//   move(x, y, w, h, cx, cy, cw, ch)         the picture moved (a scroll, a resize)
//   hide()                                   no picture any more
// Built by native/build-lookup.sh into resources/lookup.node.
#import <Foundation/Foundation.h>
#include <node_api.h>
#include <stdbool.h>

typedef void (*Told)(int32_t id, int32_t found);
extern void ht_lookup_listen(Told told);
extern void ht_lookup_show(const void *handle, const char *path, int32_t id, double x, double y, double w, double h, double cx, double cy, double cw, double ch, bool open);
extern void ht_lookup_move(double x, double y, double w, double h, double cx, double cy, double cw, double ch);
extern void ht_lookup_hide(void);

static napi_threadsafe_function answered = NULL;

typedef struct { int32_t id, found; } Answer;

static void Call(napi_env env, napi_value callback, void *context, void *data) {
  Answer *answer = (Answer *)data;
  if (env && callback) {
    napi_value object, value, nothing;
    napi_create_object(env, &object);
    napi_create_int32(env, answer->id, &value);
    napi_set_named_property(env, object, "id", value);
    napi_get_boolean(env, answer->found != 0, &value);
    napi_set_named_property(env, object, "found", value);
    napi_get_undefined(env, &nothing);
    napi_call_function(env, nothing, callback, 1, &object, NULL);
  }
  free(answer);
}

static void Tell(int32_t id, int32_t found) {
  if (!answered) return;
  Answer *answer = malloc(sizeof(Answer));
  answer->id = id;
  answer->found = found;
  napi_call_threadsafe_function(answered, answer, napi_tsfn_nonblocking);
}

/** Node shutting down: an answer after Node freed the function would call it freed. */
static void Stop(void *unused) { answered = NULL; }

static napi_value Listen(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1], nothing, name;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 1) return nothing;
  if (answered) {
    napi_remove_env_cleanup_hook(env, Stop, NULL);
    napi_release_threadsafe_function(answered, napi_tsfn_release);
  }
  napi_create_string_utf8(env, "lookup", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, argv[0], NULL, name, 0, 1, NULL, NULL, NULL, Call, &answered);
  napi_unref_threadsafe_function(env, answered);
  napi_add_env_cleanup_hook(env, Stop, NULL);
  ht_lookup_listen(Tell);
  return nothing;
}

static bool Numbers(napi_env env, napi_value *argv, size_t from, size_t count, double *into) {
  for (size_t i = 0; i < count; i++)
    if (napi_get_value_double(env, argv[from + i], &into[i]) != napi_ok) return false;
  return true;
}

static napi_value Show(napi_env env, napi_callback_info info) {
  size_t argc = 12;
  napi_value argv[12], nothing;
  napi_get_undefined(env, &nothing);
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 12) return nothing;
  void *data = NULL;
  size_t length = 0;
  if (napi_get_buffer_info(env, argv[0], &data, &length) != napi_ok || length < sizeof(void *)) return nothing;
  char path[4096];
  size_t written = 0;
  if (napi_get_value_string_utf8(env, argv[1], path, sizeof path, &written) != napi_ok) return nothing;
  int32_t id = 0;
  napi_get_value_int32(env, argv[2], &id);
  double box[8];
  if (!Numbers(env, argv, 3, 8, box)) return nothing;
  bool open = false;
  napi_get_value_bool(env, argv[11], &open);
  ht_lookup_show(*(void **)data, path, id, box[0], box[1], box[2], box[3], box[4], box[5], box[6], box[7], open);
  return nothing;
}

static napi_value Move(napi_env env, napi_callback_info info) {
  size_t argc = 8;
  napi_value argv[8], nothing;
  napi_get_undefined(env, &nothing);
  double box[8];
  if (napi_get_cb_info(env, info, &argc, argv, NULL, NULL) != napi_ok || argc < 8 || !Numbers(env, argv, 0, 8, box)) return nothing;
  ht_lookup_move(box[0], box[1], box[2], box[3], box[4], box[5], box[6], box[7]);
  return nothing;
}

static napi_value Hide(napi_env env, napi_callback_info info) {
  napi_value nothing;
  napi_get_undefined(env, &nothing);
  ht_lookup_hide();
  return nothing;
}

NAPI_MODULE_INIT() {
  napi_property_descriptor all[] = {
    {"listen", NULL, Listen, NULL, NULL, NULL, napi_default, NULL},
    {"show", NULL, Show, NULL, NULL, NULL, napi_default, NULL},
    {"move", NULL, Move, NULL, NULL, NULL, napi_default, NULL},
    {"hide", NULL, Hide, NULL, NULL, NULL, napi_default, NULL},
  };
  napi_define_properties(env, exports, 4, all);
  return exports;
}
