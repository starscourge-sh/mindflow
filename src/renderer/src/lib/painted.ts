// Painted: any picture made to read as an old oil painting. Strokes laid along its shapes, bristle streaks, raised
// paint lit from one side, canvas weave in thin paint, age cracks, flakes lost to the ground, and a torn edge on its
// calmest side. Drawn once on the graphics chip; the caller saves the result as a copy and keeps the original.
// Every picture gets its own character from its pixels, so the same picture always paints the same and no two match.

// The look the owner chose (29 Nov 2026): brush 4, thickness 0.75, dry brush 0.3, edge 0.15, cracks 0.4, loss 0.25.
const LOOK = { radius: 4, thick: .75, dry: .3, edge: .15, cracks: .4, loss: .25 }
const MAX = 1600

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`
const HASH = `
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float h(vec2 p){ uvec2 q = uvec2(ivec2(floor(p)) + 4096); return float(pcg(q.x + pcg(q.y + seed))) / 4294967295.; }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a*n(p); p *= 2.03; a *= .5; } return v; }`

// Pass 1: the structure tensor: how the picture's light and dark change at each point.
const TENSOR = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D img; uniform vec2 px; out vec4 o;
float L(vec2 q){ return dot(texture(img, q).rgb, vec3(.299,.587,.114)); }
void main(){
  float gx = (L(uv+vec2(px.x,-px.y)) + 2.*L(uv+vec2(px.x,0.)) + L(uv+px) - L(uv-px) - 2.*L(uv-vec2(px.x,0.)) - L(uv+vec2(-px.x,px.y))) / 4.;
  float gy = (L(uv+vec2(-px.x,px.y)) + 2.*L(uv+vec2(0.,px.y)) + L(uv+px) - L(uv-px) - 2.*L(uv-vec2(0.,px.y)) - L(uv+vec2(px.x,-px.y))) / 4.;
  o = vec4(gx*gx, gy*gy, gx*gy, 1.);
}`

// A Gaussian blur along one axis. Smoothing the tensor turns noisy edges into a calm flow field.
const BLUR = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D img; uniform vec2 step; uniform float sigma; out vec4 o;
void main(){ vec4 s = vec4(0.); float w = 0.;
  for (int i = -24; i <= 24; i++){ float x = float(i); if (abs(x) > 3. * sigma) continue;
    float k = exp(-x*x / (2.*sigma*sigma)); s += k * texture(img, uv + step * x); w += k; }
  o = s / w; }`

// The flow: the direction along the picture's shapes (where a painter drags the brush).
// A small bias toward level strokes, so calm passages like a sky are brushed side to side rather than at random.
const FLOW = `
vec2 flowAt(sampler2D t, vec2 q){ vec3 e = texture(t, q).xyz + vec3(0., 3e-4, 0.);
  float l1 = .5*(e.x + e.y + sqrt((e.x-e.y)*(e.x-e.y) + 4.*e.z*e.z));
  vec2 v = vec2(l1 - e.x, -e.z); return length(v) > 0. ? normalize(v) : vec2(1., 0.); }
float strength(sampler2D t, vec2 q){ vec3 e = texture(t, q).xyz;
  float d = sqrt((e.x-e.y)*(e.x-e.y) + 4.*e.z*e.z); return (e.x + e.y) > 0. ? d / (e.x + e.y) : 0.; }`

// Pass 2: anisotropic Kuwahara, the oil-paint filter: each patch becomes the calmest average around it,
// stretched along the flow, so areas go flat as loaded paint and edges stay crisp.
const KUWAHARA = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D img; uniform sampler2D tensor; uniform vec2 px; uniform float radius; out vec4 o;
${FLOW}
void main(){
  vec2 v = flowAt(tensor, uv); float A = strength(tensor, uv);
  float a = radius * clamp(1. + A, .5, 2.), b = radius * clamp(1. / (1. + A), .5, 2.);
  float phi = -atan(v.y, v.x); mat2 R = mat2(cos(phi), -sin(phi), sin(phi), cos(phi));
  vec3 m[8]; vec3 s[8]; float ws[8];
  for (int k = 0; k < 8; k++){ m[k] = vec3(0.); s[k] = vec3(0.); ws[k] = 0.; }
  int r = int(ceil(max(a, b)));
  for (int j = -12; j <= 12; j++) { if (abs(j) > r) continue;
    for (int i = -12; i <= 12; i++) { if (abs(i) > r) continue;
      vec2 d = vec2(i, j); vec2 e = R * d; e = vec2(e.x / a, e.y / b);
      float rr = dot(e, e); if (rr > 1.) continue;
      vec3 c = texture(img, uv + d * px).rgb;
      int k = int(mod(floor((atan(e.y, e.x) + 3.14159265) / .785398), 8.));
      float g = exp(-3. * rr); m[k] += c*g; s[k] += c*c*g; ws[k] += g; } }
  vec3 col = vec3(0.); float tw = 0.;
  for (int k = 0; k < 8; k++){ if (ws[k] <= 0.) continue;
    vec3 mu = m[k] / ws[k]; vec3 va = abs(s[k] / ws[k] - mu*mu);
    float w = 1. / (1. + pow(1000. * (va.r + va.g + va.b), 4.)); col += mu * w; tw += w; }
  o = vec4(tw > 0. ? col / tw : texture(img, uv).rgb, 1.);
}`

// Pass 3: the brush. Two things a real brush leaves: fine bristle streaks (noise smeared along the flow), and
// separate strokes, each straight along the flow where it was laid, loaded at its start, dry at its tail,
// overlapping its neighbours in a random order.
const STREAKS = `#version 300 es
precision highp float; precision highp int; in vec2 uv; uniform sampler2D flow; uniform vec2 size; uniform float radius; uniform uint seed; out vec4 o;
${HASH}
${FLOW}
float fleck(vec2 p){ return n(p * 1.1) * .6 + n(p * .08) * .4; }
void main(){
  vec2 P = uv * size, d0 = flowAt(flow, uv);
  float acc = fleck(P), w = 1., len = .8 + radius * .12;
  for (int side = 0; side < 2; side++){
    vec2 p = P, d = side == 0 ? d0 : -d0;
    for (int i = 1; i <= 32; i++){
      vec2 nd = flowAt(flow, p / size); if (dot(nd, d) < 0.) nd = -nd; d = nd;
      p += d * len; float k = 1. - float(i) / 33.; acc += fleck(p) * k; w += k; } }
  float hair = clamp((acc / w - .5) * 3.2 + .5, 0., 1.);

  float k = size.x / 1400., SW = (3. + radius * 1.4) * k, SL = SW * 4.5, G = SW * .9;
  vec2 cell = floor(P / G); int R = min(6, int(ceil(SL * .65 / G)));
  float best = -1., env = .45, ridge = .25, tint = .5;
  for (int j = -6; j <= 6; j++) { if (abs(j) > R) continue;
    for (int i = -6; i <= 6; i++) { if (abs(i) > R) continue;
      vec2 c = cell + vec2(i, j); float z = h(c * 1.37 + 5.); if (z <= best) continue;
      vec2 ctr = (c + vec2(h(c), h(c + 17.))) * G;
      vec2 d = flowAt(flow, clamp(ctr / size, 0., 1.));
      float L = SL * (.6 + .8 * h(c + 29.)), W = SW * (.7 + .6 * h(c + 41.));
      vec2 l = P - ctr; float t = dot(l, d) / L + .5; if (t < 0. || t > 1.) continue;
      float y = dot(l, vec2(-d.y, d.x)), side = W * .5 * (1. - .35 * t);
      float frayed = side * (.8 + .4 * n(vec2(dot(l, d) * .35 / k, c.x * 7. + c.y)));
      if (abs(y) > frayed) continue;
      best = z; tint = h(c + 53.);
      env = smoothstep(0., .06, t) * (1. - smoothstep(.45, 1., t) * .9);
      // Paint piles at the start of a stroke and is pushed up along its two sides.
      ridge = env * (.45 + .55 * pow(abs(y) / frayed, 3.)) + smoothstep(.12, 0., t) * .5;
    } }
  o = vec4(hair, env, tint, ridge);
}`

// Pass 4: the surface, lit from the top left: stroke ridges and bristles (flesh kept smooth, as painters blend it),
// the canvas weave pressing through thin paint, a network of age cracks with lifted cells, flakes of paint lost
// along those cracks down to the ground, the dry brush, and a torn edge.
const SURFACE = `#version 300 es
precision highp float; precision highp int; in vec2 uv; uniform sampler2D paint; uniform sampler2D streaks; uniform vec2 px; uniform vec2 size;
uniform float thick; uniform float dry; uniform float edge; uniform float cracks; uniform float loss; uniform uint seed;
// This picture's own character: which sides tear (right, left, top, bottom), the tear's depth, roughness and jag size,
// the cracks' size and direction, where paint is lost, and the light's angle.
uniform vec4 sides; uniform float rounds; uniform vec3 tearLook; uniform vec2 crackLook; uniform vec2 lossAt; uniform float lightTurn; out vec4 o;
${HASH}
float lumOf(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
float K(){ return size.x / 1400.; }
// Warm, mid-light, moderately saturated: flesh.
float skinOf(vec3 c){ float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = mx > 0. ? (mx - mn) / mx : 0.;
  return step(c.b, c.g) * step(c.g, c.r) * smoothstep(.12, .25, sat) * (1. - smoothstep(.55, .75, sat)) * smoothstep(.3, .5, mx); }
// Plain-weave canvas: threads going over and under in a checker.
float weaveAt(vec2 P){ vec2 c = P / (6.5 * K()); vec2 f = fract(c) - .5; float over = mod(floor(c.x) + floor(c.y), 2.);
  float warp = cos(f.x * 3.1416) * (.7 + .3 * cos(f.y * 3.1416)), weft = cos(f.y * 3.1416) * (.7 + .3 * cos(f.x * 3.1416));
  return mix(weft, warp, over) * (.8 + .4 * n(c * .3)); }
// Cells: distance to the nearest crack (in cell units) and the centre of this cell.
vec3 cells(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; vec2 at = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), r = g + vec2(h(i + g), h(i + g + 71.)) - f;
    float d = dot(r, r); if (d < d1){ d2 = d1; d1 = d; at = i + g + vec2(h(i + g), h(i + g + 71.)); } else if (d < d2) d2 = d; }
  return vec3(sqrt(d2) - sqrt(d1), at); }
// Crack depth (0..1), how far into a cell (for its cupped lift), and whether this flake of paint is gone.
vec3 age(vec2 P){
  // Cells stretched one way and wobbly at every scale, as real cracks run with the canvas and wander.
  float k = K(), ca = crackLook.y; vec2 Q = mat2(cos(ca), sin(ca), -sin(ca), cos(ca)) * P / k;
  vec2 warp = (vec2(fbm(Q * .006), fbm(Q * .006 + 9.)) - .5) * 1.6 + (vec2(n(Q * .08), n(Q * .08 + 5.)) - .5) * .25;
  float sz = 22. * crackLook.x * (.7 + .6 * fbm(Q * .003 + 4.));
  vec3 big = cells(Q * vec2(1., 1.5) / sz + warp), small = cells(Q * vec2(1., 1.5) / (7. * crackLook.x) + warp * 3.);
  float dpx = big.x * sz * k, spx = small.x * 7. * crackLook.x * k;
  float crack = max(1. - smoothstep(.3 * k, 1.1 * k, dpx), (1. - smoothstep(.15 * k, .6 * k, spx)) * .45 * step(.45, n(Q * .02))) * cracks;
  float cup = smoothstep(0., 5. * k, dpx) * cracks;
  // Flakes come away whole, along the small cracks, more toward the picture's border.
  vec2 at = transpose(mat2(cos(ca), sin(ca), -sin(ca), cos(ca))) * (small.yz * 7. * crackLook.x / vec2(1., 1.5)) * k;
  vec2 e = min(at / size, 1. - at / size), far = (at / size - lossAt) * vec2(size.x / size.y, 1.);
  // Losses gather around this picture's own spot, and a little along every border.
  float field = fbm(at * .004 / k + 3.) * .85 + (1. - smoothstep(0., .45, length(far))) * .3 + (1. - smoothstep(0., .2, min(e.x, e.y))) * .12;
  float lost = loss > 0. ? step(1.02 - loss * .42, field) : 0.;
  return vec3(crack, cup, lost); }
float height(vec2 q){ vec4 s = texture(streaks, q); vec3 c = texture(paint, q).rgb; vec2 P = q * size; vec3 a = age(P);
  float lum = lumOf(c), smooth_ = 1. - skinOf(c) * .7, thin = 1. - s.g;
  float paintH = (s.r * .3 * smooth_ + s.a * .8 * mix(1., .35, skinOf(c))) * (.5 + .8 * lum) * thick;
  float h0 = paintH + weaveAt(P) * .22 * (.35 + thin * .65) + a.y * .07 - a.x * .3;
  return a.z > .5 ? weaveAt(P) * .2 - .6 : h0; }
void main(){
  vec2 P = uv * size; vec3 col = texture(paint, uv).rgb; vec4 s = texture(streaks, uv); vec3 a = age(P);
  float lum = lumOf(col), k = K();
  float hx = height(uv + vec2(px.x, 0.)) - height(uv - vec2(px.x, 0.));
  float hy = height(uv + vec2(0., px.y)) - height(uv - vec2(0., px.y));
  vec3 N = normalize(vec3(-hx * 1.4, -hy * 1.4, 1.)), L = normalize(vec3(cos(2.24 + lightTurn) * .89, sin(2.24 + lightTurn) * .89, .9));
  float diffuse = dot(N, L) / L.z;
  float shine = pow(max(dot(reflect(-L, N), vec3(0., 0., 1.)), 0.), 24.) * smoothstep(.1, .8, lum);
  vec3 ground = vec3(.89, .85, .76) * (.9 + .12 * fbm(P * .09 / k));
  // Each stroke mixed a touch differently.
  vec3 painted = col * (1. + (s.b - .5) * .07) * (1. + (s.r - .5) * .08 * (1. - skinOf(col)));
  painted = painted * mix(1., diffuse, .55) + shine * .12 * thick;
  painted *= 1. - a.x * .62;
  // Dry brush: the canvas shows in the dry tails of strokes and between bristles, in light passages only (never as specks in the darks).
  float skip = (1. - s.r) * .45 + (1. - s.g) * .55 + smoothstep(.3, .9, lum) * .12;
  float gap = smoothstep(.7, .88, skip + (dry - .5) * .5) * dry * smoothstep(.18, .45, lum);
  painted = mix(painted, mix(col, ground, .75), gap);
  // Lost flakes show the ground, lit by the same light, so their rims catch light and cast shadow.
  painted = mix(painted, ground * mix(1., diffuse, .6), a.z);
  // Torn edges on this picture's chosen sides: each a hard line jagged at every scale, the paint breaking up in its
  // own streaks just before it, and the faint shadow a torn layer casts on the ground beside it.
  float on = 1., paper = 1., lift = 0., short_ = clamp(min(size.x, size.y) / size.x * 1.25, .3, 1.);
  vec4 dist = vec4((1. - uv.x) * size.x, uv.x * size.x, (1. - uv.y) * size.y, uv.y * size.y);
  vec4 along = vec4(P.y, P.y + 3000., P.x + 6000., P.x + 9000.);
  for (int i = 0; i < 4; i++){ if (sides[i] < .5) continue;
    // Measured against the shorter side, so a wide, short picture is not half eaten by its tear.
    // Right round (rounds): torn in long stretches with short clean ones between, side by side taking turns, as an
    // old print pulled from a book tears (the owner, 29 Nov); one side picked by hand tears all along.
    float Y = along[i] / k, run = rounds > .5 ? smoothstep(.36, .5, fbm(vec2(Y * .004, float(i) * 5.3 + 2.))) : 1.;
    float d = dist[i] / k - run * edge * 100. * tearLook.x * short_;
    float tear = run * ((fbm(vec2(Y * .006, 1.7)) - .5) * 70. + ((fbm(vec2(Y * .035, 3.1)) - .5) * 30.
               + (fbm(vec2(Y * .16 / tearLook.z, 5.3)) - .5) * 12. + (h(vec2(Y * .6, 7.)) - .5) * 3.) * tearLook.y) * tearLook.z * short_;
    float e = d + tear;
    on *= clamp(e * k + .5, 0., 1.) * step(1. - smoothstep(0., 16., e), s.r * 1.15 + (1. - run) * 2.);
    // The paper under the paint tears too, not so deep, its fibres fraying its edge: a pale strip of it shows between
    // the paint and the page, as a real tear bares the paper beneath (the owner, 29 Nov).
    float fibre = ((n(vec2(Y * .45, float(i) * 3.1)) - .5) * 5. + (h(vec2(Y * 1.7, float(i) + 11.)) - .5) * 2.5) * run;
    float ep = dist[i] / k - run * edge * 100. * tearLook.x * short_ * .65 + tear * .65 + fibre * .6;
    paper *= clamp(ep * k + .5, 0., 1.);
    lift = max(lift, ep < 0. ? .14 * exp(ep / 3.) : 0.); }
  vec3 bare = vec3(.88, .84, .76) * (.9 + .1 * fbm(P * .25 / k));
  // Past the tear there is nothing: the page the picture sits on shows through, with only the torn layer's faint
  // shadow falling on it. Lost flakes keep the canvas, as a real flake bares the canvas, never a hole. (Premultiplied.)
  float under = max(paper - on, 0.);
  o = vec4(painted * on + bare * under, max(on, paper) + (1. - max(on, paper)) * lift * 2.);
}`


type Uniform = number | number[]
type Character = { seed: number, sides: number[], rounds: number, tearLook: number[], crackLook: number[], lossAt: number[], lightTurn: number }

// A picture's own character, read from its pixels. The tear goes on the calmest side (sky, wall, background),
// never where the subject meets the border.
/** Where a picture tears: on its calmest side (`auto`), on one side picked from the picture's right-click menu, or not at all. */
export type Tear = 'auto' | 'top' | 'right' | 'bottom' | 'left' | 'none'
const SIDES: Tear[] = ['right', 'left', 'top', 'bottom']   // the shader's order

function character(src: CanvasImageSource, w0: number, h0: number, tear: Tear): Character {
  const w = 96, hh = Math.max(4, Math.round(h0 * w / w0))
  const c = document.createElement('canvas'); c.width = w; c.height = hh
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(src, 0, 0, w, hh)
  const d = x.getImageData(0, 0, w, hh).data
  let seed = 2166136261
  for (let i = 0; i < d.length; i += 4) seed = Math.imul(seed ^ (d[i] + d[i + 1] * 3 + d[i + 2] * 7), 16777619) >>> 0
  let t = seed   // mulberry32: a small, repeatable random sequence from that seed
  const rand = () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296 }
  const lum = (px: number, py: number) => { const i = (py * w + px) * 4; return d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114 }
  const busy = (x0: number, x1: number, y0: number, y1: number) => { let s = 0, n = 0
    for (let py = y0; py < y1 - 1; py++) for (let px = x0; px < x1 - 1; px++) { s += Math.abs(lum(px, py) - lum(px + 1, py)) + Math.abs(lum(px, py) - lum(px, py + 1)); n++ }
    return s / Math.max(1, n) }
  const bw = Math.max(3, Math.round(w * .12)), bh = Math.max(3, Math.round(hh * .12))
  const how = [busy(w - bw, w, 0, hh), busy(0, bw, 0, hh), busy(0, w, 0, bh), busy(0, w, hh - bh, hh)]   // right, left, top, bottom
  // Calm sides win, loosely: a painting's top is so often sky that a strict pick tore nearly every one there.
  const order = [0, 1, 2, 3].sort((a, b) => how[a] * (.6 + .8 * rand()) - how[b] * (.6 + .8 * rand()))
  const sides = [0, 0, 0, 0]; sides[order[0]] = 1
  if (rand() < .35 && how[order[1]] < how[order[0]] * 1.6 + 2) sides[order[1]] = 1
  // Let it choose: torn right round, in turns. A side picked by hand: that side alone; No tear: none.
  if (tear === 'auto') sides.fill(1)
  else sides.fill(0), tear !== 'none' && (sides[SIDES.indexOf(tear)] = 1)
  const corner = [rand() < .5 ? .08 : .92, rand() < .5 ? .08 : .92], spot = [rand(), rand()], mid = rand() < .3
  return {
    seed: seed % 1000003, sides, rounds: tear === 'auto' ? 1 : 0,
    tearLook: [.6 + .9 * rand(), .6 + .8 * rand(), .7 + .7 * rand()],   // depth, roughness, jag size
    crackLook: [.75 + .6 * rand(), rand() * Math.PI],                  // cell size, direction
    lossAt: mid ? spot : corner, lightTurn: (rand() - .5) * .7,
  }
}

function program(gl: WebGL2RenderingContext, frag: string) {
  const p = gl.createProgram()!
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    gl.attachShader(p, s)
  }
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program')
  return p
}

/** Paints `src` and returns it as a WebP blob, at most 1600 pixels wide. */
export async function paintPicture(src: ImageBitmap | HTMLImageElement, tear: Tear = 'auto'): Promise<Blob> {
  const w0 = 'naturalWidth' in src ? src.naturalWidth : src.width, h0 = 'naturalHeight' in src ? src.naturalHeight : src.height
  const W = Math.min(MAX, w0), H = Math.round(h0 * W / w0)
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true })
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('This Mac cannot draw the painted look')
  try {
    const prog = { tensor: program(gl, TENSOR), blur: program(gl, BLUR), kuw: program(gl, KUWAHARA), streaks: program(gl, STREAKS), surface: program(gl, SURFACE) }
    const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.viewport(0, 0, W, H)
    const tex = (data?: TexImageSource) => {
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t)
      // The picture goes in bottom row first, like every texture the passes draw, so nothing comes out upside down.
      if (data) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false) }
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      return t
    }
    const fb = gl.createFramebuffer()
    const pass = (p: WebGLProgram, target: WebGLTexture | null, inputs: Record<string, WebGLTexture>, uniforms: Record<string, Uniform>) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? fb : null)
      if (target) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0)
      gl.useProgram(p)
      Object.entries(inputs).forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(p, name), i) })
      for (const [name, v] of Object.entries(uniforms)) {
        const at = gl.getUniformLocation(p, name)
        if (name === 'seed') gl.uniform1ui(at, v as number)
        else if (Array.isArray(v)) ({ 2: () => gl.uniform2f(at, v[0], v[1]), 3: () => gl.uniform3f(at, v[0], v[1], v[2]), 4: () => gl.uniform4f(at, v[0], v[1], v[2], v[3]) })[v.length as 2 | 3 | 4]()
        else gl.uniform1f(at, v)
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    const flat = document.createElement('canvas'); flat.width = W; flat.height = H; flat.getContext('2d')!.drawImage(src, 0, 0, W, H)
    const look = character(flat, W, H, tear)
    const img = tex(flat), [raw, tmp, edges, flow, color, streaks] = Array.from({ length: 6 }, () => tex())
    const px = [1 / W, 1 / H], size = [W, H]
    const blur = (from: WebGLTexture, to: WebGLTexture, sigma: number) => {
      pass(prog.blur, tmp, { img: from }, { step: [1 / W, 0], sigma })
      pass(prog.blur, to, { img: tmp }, { step: [0, 1 / H], sigma })
    }
    pass(prog.tensor, raw, { img }, { px })
    blur(raw, edges, 2)                          // close to the shapes, for the paint filter
    blur(raw, flow, 4 + LOOK.radius * 1.2)       // wide and calm, for the strokes
    pass(prog.kuw, color, { img, tensor: edges }, { px, radius: LOOK.radius })
    pass(prog.streaks, streaks, { flow }, { size, radius: LOOK.radius, seed: look.seed })
    pass(prog.surface, null, { paint: color, streaks }, { px, size, thick: LOOK.thick, dry: LOOK.dry, edge: LOOK.edge, cracks: LOOK.cracks, loss: LOOK.loss,
      seed: look.seed, sides: look.sides, rounds: look.rounds, tearLook: look.tearLook, crackLook: look.crackLook, lossAt: look.lossAt, lightTurn: look.lightTurn })
    return await new Promise<Blob>((done, fail) => canvas.toBlob((b) => b ? done(b) : fail(new Error('The painted picture could not be saved')), 'image/webp', .9))
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext()   // give the graphics memory back at once
  }
}
