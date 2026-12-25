import { still } from './motion'

/**
 * The faint light on a printed picture, as foil is laid on a good card: seen once as the card comes, then under the pointer,
 * and gone. One canvas for the whole window, laid over the picture it is on and taken away when the light has died, so a
 * page at rest draws nothing. A machine that cannot draw it shows the picture alone.
 */
const FILM = `#version 300 es
precision highp float;uniform vec2 S,L;uniform float Z,E,K;out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 hue(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
vec2 burst(vec2 p,float size,vec2 l){vec2 id=floor(p/size),best=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=id+vec2(x,y);float a=h(g+1.),b=h(g+8.7);vec2 d=p-(g+.5+(vec2(a,b)-.5)*.62)*size;float r=length(d),R=size*(.4+.26*h(g+4.1));
    if(r>R||r<2.5)continue;float ring=floor(r/5.8),f=fract(r/5.8),n=floor(7.+ring*4.6),t=atan(d.y,d.x)/6.2832*n+ring*.5,w=abs(fract(t)-.5)/n*6.2832*r;
    float m=(1.-smoothstep(.26,.8,w))*smoothstep(.08,.2,f)*(1.-smoothstep(.74,.9,f))*(1.-smoothstep(R*.78,R,r)),al=dot(d/r,l),lit=.12+.88*al*al*al*al;
    if(m*lit>best.x)best=vec2(m*lit,r/95.+a*2.+al*.3);}
  return best;}
void main(){vec2 p=vec2(gl_FragCoord.x,S.y*Z-gl_FragCoord.y)/Z/K,lamp=L*S/K,to=lamp-p;float d=length(to),near=exp(-dot(to,to)/40000.);vec2 l=to/max(d,.01),f=burst(p,124.,l);
  vec3 c=mix(vec3(1.),hue(f.y+d/330.),.55),e=(c*f.x*.3+hue(dot(p,vec2(.0034,.0062))+L.x*.8)*.045)*near*E;o=vec4(min(e,1.),.3*max(e.r,max(e.g,e.b)));}`
const WHOLE = '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}'
const PASS = 1100
/** The canvas's size to begin with, in the screen's own dots. */
const ROOM = [1400, 760] as const

type Film = { over: (panel: HTMLElement, x: number, y: number) => void; off: () => void; once: (panel: HTMLElement) => void }
function make(): Film | null {
  // A canvas given another size stands the page still until the graphics chip has made it (a tenth of a second while the
  // year's digest was opening). So it is made once, larger than most pictures, and shows through a window as large as the
  // one it is on: only a picture larger still has it grow, and it stays grown.
  const film = document.createElement('div')
  film.dataset.film = ''
  Object.assign(film.style, { position: 'absolute', inset: '0', overflow: 'hidden', zIndex: '4', pointerEvents: 'none' })
  const light = document.createElement('canvas')
  ;[light.width, light.height] = ROOM
  Object.assign(light.style, { position: 'absolute', left: '0', bottom: '0', maxWidth: 'none' })
  film.append(light)
  const gl = light.getContext('webgl2', { premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [kind, words] of [[gl.VERTEX_SHADER, WHOLE], [gl.FRAGMENT_SHADER, FILM]] as const) {
    const shader = gl.createShader(kind)!
    gl.shaderSource(shader, words)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const [size, lamp, sharp, strong, scale] = ['S', 'L', 'Z', 'E', 'K'].map((name) => gl.getUniformLocation(program, name))
  let on: HTMLElement | null = null
  let [frame, last, goal, lit, x, y, toX, toY, pass] = [0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0]
  let lost = false
  const leave = (): void => {
    cancelAnimationFrame(frame)
    frame = lit = pass = 0
    film.remove()
    on = null
  }
  light.addEventListener('webglcontextlost', () => ((lost = true), leave()))
  // Its picture's size, read as the light is laid on it: read at each frame, it had the whole card laid out again before it was drawn.
  let [w, h] = [0, 0]
  const paint = (): void => {
    const z = Math.min(2, devicePixelRatio)
    if (!w) return
    const [W, H] = [Math.round(w * z), Math.round(h * z)]
    if (light.width < W) light.width = W
    if (light.height < H) light.height = H
    ;[light.style.width, light.style.height] = [`${light.width / z}px`, `${light.height / z}px`]
    gl.viewport(0, 0, W, H)
    gl.uniform2f(size, w, h)
    gl.uniform1f(sharp, z)
    gl.uniform1f(scale, 0.52)
    gl.uniform1f(strong, lit)
    gl.uniform2f(lamp, x, y)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const step = (now: number): void => {
    if (!film.isConnected) return leave()
    const gone = Math.min(0.034, (now - last) / 1000 || 0.016)
    last = now
    if (pass) {
      const t = (now - pass) / PASS
      if (t >= 1) pass = goal = 0
      else {
        x = toX = -0.2 + 1.4 * (0.5 - 0.5 * Math.cos(Math.PI * t))
        y = toY = 0.25 + 0.3 * t
        goal = Math.sin(Math.PI * t)
      }
    }
    const near = 1 - Math.exp(-gone * 11)
    lit += (goal - lit) * near
    x += (toX - x) * near
    y += (toY - y) * near
    paint()
    if (pass || goal || lit > 0.004) frame = requestAnimationFrame(step)
    else leave()
  }
  const go = (): void => {
    if (lost || frame) return
    last = performance.now()
    frame = requestAnimationFrame(step)
  }
  const lay = (panel: HTMLElement): void => {
    if (on === panel || lost) return
    on = panel
    panel.append(film)
    ;[w, h] = [film.clientWidth, film.clientHeight]
    lit = 0
  }
  return {
    over: (panel, u, v) => {
      if (on !== panel && !pass) [x, y] = [u, v]
      lay(panel)
      pass = 0
      ;[toX, toY, goal] = [u, v, 1]
      go()
    },
    off: () => { if (!pass) goal = 0 },
    once: (panel) => {
      lay(panel)
      pass = performance.now()
      go()
    }
  }
}
let made: Film | null | undefined
const film = (): Film | null => (still() ? null : (made ??= make()))
/** The light passes over this picture once, as its card comes. */
export const lightOnce = (panel: HTMLElement | null | undefined): void => { if (panel?.clientWidth) film()?.once(panel) }
/** The light under the pointer, for a card: put on what holds it. */
export const lamp = {
  onPointerMove: (event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== 'mouse') return
    const panel = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-lit]')].find((one) => one.clientWidth && !one.closest('[data-turning]'))
    if (!panel) return made?.off()
    const box = panel.getBoundingClientRect()
    film()?.over(panel, (event.clientX - box.x) / box.width, (event.clientY - box.y) / box.height)
  },
  onPointerLeave: (): void => made?.off()
}
