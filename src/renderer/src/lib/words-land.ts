import { randomSource } from '@/components/paper-path'

/**
 * The words used most as a piece of land (components/haligtree/digest-land.tsx): each word a hill as tall as the times it
 * was written, words from the same notes near each other, and a ridge between them. Only the sums are here, so the slow
 * ones (where the hills stand, the height of every point) are done by a worker (words-land.worker.ts), and the painter
 * (words-land-draw.ts) asks the same land for the height of one point.
 */
export type Spot = [x: number, z: number]
/** `tall`: how often each word was written, the most first. `ties[i][j]`: in how many notes two of them stand together. `step`: how many times one line is. */
export type LandAsk = { tall: number[]; ties: number[][]; small: boolean; step: number; phase: number }
export type LandMade = { spots: Spot[]; points: Float32Array }

export const [COLS, ROWS] = [440, 310]
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k
export const soft = (a: number, b: number, x: number): number => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k) }
/** How far from the middle a hill may stand: wide in a wide box, deep in a narrow one. */
export const reach = (small: boolean): Spot => (small ? [1.02, 1.7] : [2.2, 1.02])
/** How many times one line stands for: at most 34 of them on the tallest hill. */
export const lineStep = (most: number): number => [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((n) => most / n <= 34) ?? 5000
/** Where the lines are counted from: a hair above the ground, so that no summit is a dot and the last ring of every hill has room inside it. */
export const linePhase = (tall: number[], step: number): number =>
  [0.5, 0.45, 0.55, 0.4, 0.6, 0.35, 0.65, 0.3, 0.7].map((at) => [at, Math.min(...tall.map((n) => { const v = (n / step + at) % 1; return Math.min(v - 0.06, 0.98 - v, 0.3) }))]).sort((a, b) => b[1] - a[1])[0][0]

/** Where the hills stand: a word is pulled towards the words it shares notes with and pushed off the rest. The same words always give the same land. */
export function place(tall: number[], ties: number[][], [X, Z]: Spot): Spot[] {
  const N = tall.length
  const top = Math.max(1, ...ties.flat())
  const want = ties.map((row) => row.map((n) => (n ? lerp(1.95, 1.12, Math.sqrt(n / top)) : 2.3)))
  const pairs = ties.flatMap((row, i) => row.flatMap((n, j) => (i < j ? [[i, j, n]] : [])))
  const judge = (at: Spot[]): number => {
    let bad = 0
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      if (i === j) continue
      const [dx, dz] = [at[j][0] - at[i][0], at[j][1] - at[i][1]]
      if (i < j) {
        const d = Math.sqrt(dx * dx + dz * dz)
        const off = d - want[i][j]
        bad += (ties[i][j] ? 1.6 : off < 0 ? 0.7 : 0) * off * off + (d < 1.02 ? 40 * (1.02 - d) ** 2 : 0)
      }
      // A tall hill in front hides a small one behind it, and two names side by side need room.
      if (dz > 0) bad += 9 * Math.max(0, tall[j] * Math.exp((-dx * dx) / 0.22) - tall[i] * 0.55 - dz * 0.62)
      const flat = (at[i][1] - at[j][1]) * 0.56 - (tall[i] - tall[j]) * 0.86
      if (i < j && Math.abs(dx) < 0.62 && Math.abs(flat) < 0.2) bad += 3 * (0.62 - Math.abs(dx))
    }
    // Two words with more notes in common never stand farther apart than two with fewer, as far as the ground allows.
    const far = pairs.map(([a, b]) => Math.sqrt((at[a][0] - at[b][0]) ** 2 + (at[a][1] - at[b][1]) ** 2))
    for (let a = 0; a < far.length; a++) for (let c = 0; c < far.length; c++) if (pairs[a][2] > pairs[c][2] * 1.3) bad += 1.5 * Math.max(0, far[a] - far[c] + 0.04)
    return bad
  }
  let best: Spot[] = []
  let least = Infinity
  for (let go = 0; go < 60; go++) {
    const roll = randomSource(go * 97 + 5)
    const at = tall.map((): Spot => [(roll() * 2 - 1) * X, (roll() * 2 - 1) * Z])
    for (let s = 0; s < 260; s++) {
      const heat = 0.16 * (1 - s / 260) + 0.015
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const [dx, dz] = [at[j][0] - at[i][0], at[j][1] - at[i][1]]
        const d = Math.sqrt(dx * dx + dz * dz) || 0.01
        const off = d - want[i][j]
        if (!ties[i][j] && off > 0) continue
        const f = (off / d) * heat
        at[i][0] += dx * f; at[i][1] += dz * f; at[j][0] -= dx * f; at[j][1] -= dz * f
      }
      for (const one of at) { one[0] = clamp(one[0], -X, X); one[1] = clamp(one[1], -Z, Z) }
    }
    for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const turned = at.map(([x, z]): Spot => [x * a, z * b])
      const bad = judge(turned)
      if (bad < least - 1e-9) [least, best] = [bad, turned]
    }
  }
  return best
}

export type Land = {
  /** The height at a point, 0 to 1: 1 is the word written most. */
  at: (x: number, z: number) => number
  /** One hill's own height there, and where a point of the straight ground stands once the lines wander. */
  hill: (i: number, x: number, z: number) => number
  bend: (x: number, z: number) => Spot
  hills: [x: number, z: number, height: number, wide: number][]
}
/** The ground itself. Every summit is exactly as high as its word's count; the wandering of the lines never touches one. */
export function ground({ tall, ties, step, phase }: LandAsk, spots: Spot[]): Land {
  const roll = randomSource(29)
  const S = 32
  const grid = [0, 1].map(() => Float32Array.from({ length: S * S }, () => roll() * 2 - 1))
  const most = Math.max(...tall)
  const wander = (g: Float32Array, x: number, y: number): number => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [u, v] = [x - i, y - j]
    const [a, b] = [u * u * (3 - 2 * u), v * v * (3 - 2 * v)]
    const at = (p: number, q: number): number => g[(((q % S) + S) % S) * S + (((p % S) + S) % S)]
    return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b)
  }
  const join = (a: number, b: number, much = 0.5): number => {
    const k = much * Math.min(a, b) + 1e-6
    const e = Math.max(0, k - Math.abs(a - b)) / k
    return Math.max(a, b) + e * e * k * 0.25
  }
  // A ridge is drawn in whole lines: its crest never runs along a line, which would smear it.
  const whole = (n: number): number => { const v = n / step + phase; const k = Math.floor(v); return ((k + clamp(v - k, 0.25, 0.7) - phase) * step) / most }
  const hills = spots.map(([x, z], i): Land['hills'][number] => [x, z, tall[i] / most, 0.27 + (0.05 * tall[i]) / most])
  const ridges = ties.flatMap((row, i) => row.flatMap((n, j) => (i < j && n ? [[...spots[i], ...spots[j], whole(n)]] : [])))
  const hill = (i: number, x: number, z: number): number => {
    const [a, b, h, w] = hills[i]
    const r = (x - a) ** 2 + (z - b) ** 2
    return h * (0.85 * Math.exp(-r / (2 * w * w)) + 0.15 / (1 + r / 0.62))
  }
  const bend = (x: number, z: number): Spot => {
    let r = 9
    for (const [a, b] of hills) r = Math.min(r, (x - a) ** 2 + (z - b) ** 2)
    const m = 1 - Math.exp(-r / 0.3)
    const f = 0.07 * (1 - Math.exp(-r / 0.09))
    return [x + m * 0.21 * wander(grid[0], x * 1.35 + 9, z * 1.35 + 4) + f * wander(grid[1], x * 3.7 + 3, z * 3.7),
      z + m * 0.21 * wander(grid[1], x * 1.35 + 2, z * 1.35 + 11) + f * wander(grid[0], x * 3.7, z * 3.7 + 6)]
  }
  const at = (x: number, z: number): number => {
    const [a, b] = bend(x, z)
    let [h, ridge] = [0, 0]
    for (let i = 0; i < hills.length; i++) h = join(h, hill(i, a, b))
    for (const [x0, z0, x1, z1, c] of ridges) {
      const [ux, uz] = [x1 - x0, z1 - z0]
      const t = clamp(((a - x0) * ux + (b - z0) * uz) / (ux * ux + uz * uz), 0, 1)
      const s = (2 * t - 1) ** 2
      const r = (a - x0 - ux * t) ** 2 + (b - z0 - uz * t) ** 2
      if (r < 0.7) ridge = Math.max(ridge, c * (1 + 0.1 * s - 0.7 * s * s * s) * Math.exp(-r / 0.085))
    }
    return join(h, ridge, 0.22)
  }
  return { at, hill, bend, hills }
}

/** The triangles between the ground's points, the same for every land. */
export function triangles(): Uint32Array {
  const order = new Uint32Array((COLS - 1) * (ROWS - 1) * 6)
  let o = 0
  for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < COLS - 1; i++) {
    const a = j * COLS + i
    order[o++] = a; order[o++] = a + 1; order[o++] = a + COLS; order[o++] = a + 1; order[o++] = a + COLS + 1; order[o++] = a + COLS
  }
  return order
}

/** Where the hills stand, and every point of the ground. */
export function makeLand(ask: LandAsk): LandMade {
  const most = Math.max(...ask.tall)
  const [X, Z] = reach(ask.small)
  const spots = place(ask.tall.map((n) => n / most), ask.ties, [X, Z])
  const land = ground(ask, spots)
  const [L, D] = [X + 2, Z + 2]
  const points = new Float32Array(COLS * ROWS * 3)
  let k = 0
  for (let j = 0; j < ROWS; j++) {
    const z = -D + (2 * D * j) / (ROWS - 1)
    const edge = soft(0, 0.7, D - Math.abs(z))
    for (let i = 0; i < COLS; i++) {
      const x = -L + (2 * L * i) / (COLS - 1)
      points[k++] = x
      points[k++] = land.at(x, z) * edge * soft(0, 0.7, L - Math.abs(x))
      points[k++] = z
    }
  }
  return { spots, points }
}
