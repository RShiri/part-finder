// The photo beside the drawings of every part it may be: a quick look at all, then a close one at the best few.
// The same steps as photo/search.py and photo/views.py.
import { SIDE } from './net.js'
import { FILL, resize } from './cut.js'
const ROLLS = 12, CLOSE = 64, FEW = 20, BACK = 235

// ---------------------------------------------------------------- turns: nine numbers, row by row
const times = (a, b) => { const o = new Float64Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[3 * i + j] = a[3 * i] * b[j] + a[3 * i + 1] * b[3 + j] + a[3 * i + 2] * b[6 + j]; return o }
function spin(axis, a) {
  const c = Math.cos(a), s = Math.sin(a), [i, j] = [[1, 2], [2, 0], [0, 1]][axis], m = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1])
  m[4 * i] = m[4 * j] = c; m[3 * i + j] = -s; m[3 * j + i] = s
  return m
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export function turns(n) {                                       // cameras spread evenly around the part
  return Array.from({ length: n }, (_, i) => {
    const k = i + .5, z = 1 - 2 * k / n, a = Math.PI * (1 + Math.sqrt(5)) * k, r = Math.sqrt(1 - z * z), c = [r * Math.cos(a), z, r * Math.sin(a)]
    let right = cross(Math.abs(c[1]) < .97 ? [0, 1, 0] : [0, 0, 1], c)
    const l = Math.hypot(...right)
    right = right.map((v) => v / l)
    return new Float64Array([...right, ...cross(c, right), ...c])
  })
}

// ---------------------------------------------------------------- a part drawn from one side
export function shape(buf) {
  const [nc, nt, size] = new Uint32Array(buf, 0, 3), at = 12 + nc * 6 + (-nc * 6 & 3)
  return { nc, nt, corners: Float32Array.from(new Int16Array(buf, 12, nc * 3), (v) => v / 65000), tris: size === 2 ? new Uint16Array(buf, at, nt * 3) : new Uint32Array(buf, at, nt * 3),
    light: Float32Array.from(new Uint8Array(buf, at + nt * 3 * size, nt), (v) => v / 255), put: new Float32Array(nc * 3) }
}
const SUN = (() => { const l = Math.hypot(.3, .75, .6); return [.3 / l, .75 / l, .6 / l] })()
const depth = new Float32Array(CLOSE * CLOSE)
function draw(s, R, near, grey, there) {
  const { corners: c, tris, put: p } = s, w = CLOSE
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < p.length; i += 3) {
    const a = c[i], b = c[i + 1], e = c[i + 2], z = a * R[6] + b * R[7] + e * R[8], k = 1 / (1 - near * z)
    const x = p[i] = (a * R[0] + b * R[1] + e * R[2]) * k, y = p[i + 1] = (a * R[3] + b * R[4] + e * R[5]) * k
    p[i + 2] = z
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
  }
  const k = w * FILL / Math.max(x1 - x0, y1 - y0, 1e-6), mx = (x0 + x1) / 2, my = (y0 + y1) / 2
  depth.fill(-Infinity); grey.fill(0); there.fill(0)
  for (let t = 0; t < s.nt; t++) {
    const A = tris[3 * t] * 3, B = tris[3 * t + 1] * 3, C = tris[3 * t + 2] * 3
    const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz)
    if (l < 1e-10) continue
    const q = (nz < 0 ? -1 : 1) / l                              // both sides of a surface are seen
    nx *= q; ny *= q; nz *= q
    const tone = .45 + .5 * Math.max(0, Math.min(1, nx * SUN[0] + ny * SUN[1] + nz * SUN[2])) + .15 * nz
    const ax = (p[A] - mx) * k + w / 2, ay = (my - p[A + 1]) * k + w / 2, bx = (p[B] - mx) * k + w / 2, by = (my - p[B + 1]) * k + w / 2, cx = (p[C] - mx) * k + w / 2, cy = (my - p[C + 1]) * k + w / 2
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if (Math.abs(area) < 1e-6) continue
    const a0 = (by - cy) / area, b0 = (cx - bx) / area, a1 = (cy - ay) / area, b1 = (ax - cx) / area
    const l0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), r0 = Math.min(w, Math.ceil(Math.max(ax, bx, cx))), t0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), e0 = Math.min(w, Math.ceil(Math.max(ay, by, cy)))
    const za = p[A + 2], zb = p[B + 2], zc = p[C + 2], v = s.light[t] * tone
    for (let y = t0; y < e0; y++) for (let x = l0; x < r0; x++) {
      const fx = x + .5 - cx, fy = y + .5 - cy, w0 = a0 * fx + b0 * fy, w1 = a1 * fx + b1 * fy
      if (w0 < -1e-3 || w1 < -1e-3 || w0 + w1 > 1.001) continue
      const d = w0 * za + w1 * zb + (1 - w0 - w1) * zc, j = y * w + x
      if (d >= depth[j]) { depth[j] = d; grey[j] = v; there[j] = 1 }
    }
  }
}

// ---------------------------------------------------------------- how alike
function alike(a, am, b, bm) {
  let both = 0, either = 0, sa = 0, sb = 0
  for (let j = 0; j < a.length; j++) { const w = Math.min(am[j], bm[j]); both += w; either += Math.max(am[j], bm[j]); sa += a[j] * w; sb += b[j] * w }
  const ma = sa / Math.max(both, 1e-6), mb = sb / Math.max(both, 1e-6)
  let xy = 0, xx = 0, yy = 0
  for (let j = 0; j < a.length; j++) { const w = Math.min(am[j], bm[j]), x = a[j] - ma, y = b[j] - mb; xy += x * y * w; xx += x * x * w; yy += y * y * w }
  return both / Math.max(either, 1e-6) + .35 * xy / Math.sqrt(Math.max(xx * yy, 1e-9))
}
function close(s, grey, there, starts) {                         // turned little by little until it covers the photo as well as it can
  const g = new Float32Array(CLOSE * CLOSE), m = new Float32Array(CLOSE * CLOSE), look = (R) => { draw(s, R, .22, g, m); return alike(grey, there, g, m) }
  let best = -1
  for (let R of starts) {
    let step = 11 * Math.PI / 180, now = look(R)
    while (step > 2 * Math.PI / 180) {
      let moved = false
      for (let axis = 0; axis < 3; axis++) for (const way of [1, -1]) {
        const R2 = times(spin(axis, way * step), R), v = look(R2)
        if (v > now) { R = R2; now = v; moved = true; break }
      }
      if (!moved) step *= .5
    }
    best = Math.max(best, now)
  }
  return best
}

// ---------------------------------------------------------------- the photo, turned twelve ways
function even(grey, there) {                                     // the same look for a dark and a light part
  const out = new Float32Array(grey.length).fill(BACK)
  let n = 0, s = 0, q = 0
  for (let j = 0; j < grey.length; j++) if (there[j] > .5) { n++; s += grey[j]; q += grey[j] ** 2 }
  if (!n) return out
  const mean = s / n, sd = Math.max(Math.sqrt(Math.max(0, q / n - mean * mean)), .03)
  for (let j = 0; j < grey.length; j++) out[j] = Math.floor(Math.min(.9, Math.max(.02, .5 + (grey[j] - mean) / sd * .17)) * 255 * there[j] + BACK * (1 - there[j]))
  return out
}
export function rolled(grey, there) {
  const S = SIDE, out = []
  for (let r = 0; r < ROLLS; r++) {
    const a = r * 2 * Math.PI / ROLLS, c = Math.cos(a), s = Math.sin(a)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let j = 0; j < there.length; j++) if (there[j] > .5) { const x = j % S + .5, y = Math.floor(j / S) + .5, u = c * x - s * y, v = s * x + c * y; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v }
    const k = Math.max(x1 - x0, y1 - y0, 1) / (S * FILL), ox = (x0 + x1) / 2 - S / 2 * k, oy = (y0 + y1) / 2 - S / 2 * k, g = new Float32Array(S * S), m = new Float32Array(S * S)
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x + .5) * k + ox, v = (y + .5) * k + oy, px = c * u + s * v, py = -s * u + c * v
      if (px < 0 || py < 0 || px >= S || py >= S) continue
      const fx = px - .5, fy = py - .5, ix = Math.floor(fx), iy = Math.floor(fy), dx = fx - ix, dy = fy - iy
      const l = Math.max(0, ix), R = Math.min(S - 1, ix + 1), t = Math.max(0, iy) * S, b = Math.min(S - 1, iy + 1) * S, j = y * S + x
      const mix = (p) => (p[t + l] * (1 - dx) + p[t + R] * dx) * (1 - dy) + (p[b + l] * (1 - dx) + p[b + R] * dx) * dy
      g[j] = mix(grey); m[j] = mix(there)
    }
    out.push(even(g, m))
  }
  return out
}

// look: {net, marks (whole numbers, families x sides x marks), sides, at: family -> its row, shape: async family -> its shape}
// photo: {grey, there, rolls: kept here between questions}. want: [{family, less}]. -> [[score, family]], the most alike first
export async function rank(look, photo, want) {
  const { net, sides } = look, M = net.marks_, known = want.filter((f) => look.at.has(f.family))
  if (!known.length) return []
  photo.rolls ||= rolled(photo.grey, photo.there).map((p) => net.marks(p))
  const quick = known.map(({ family, less }) => {
    const from = look.at.get(family) * sides * M, all = []
    for (let s = 0; s < sides; s++) for (let r = 0; r < ROLLS; r++) {
      const q = photo.rolls[r], at = from + s * M
      let v = 0
      for (let i = 0; i < M; i++) v += look.marks[at + i] * q[i]
      all.push([v / 254, s, r])
    }
    all.sort((a, b) => b[0] - a[0])
    return { family, score: all[0][0] - (less || 0), all }
  }).sort((a, b) => b.score - a.score).slice(0, FEW)
  const t = resize({ w: SIDE, h: SIDE, a: photo.there }, CLOSE, CLOSE, undefined, 1).a, g = resize({ w: SIDE, h: SIDE, a: photo.grey.map((v, j) => v * photo.there[j]) }, CLOSE, CLOSE, undefined, 1).a.map((v, j) => v / Math.max(t[j], 1e-3))
  look.turns ||= turns(sides)
  const out = (await Promise.all(quick.map(async (q) => [q, await look.shape(q.family)]))).map(([q, s]) => {
    const starts = []
    for (const [, side, roll] of q.all.slice(0, 12)) if (starts.length < 2 && !starts.some((x) => x[0] === side)) starts.push([side, roll])
    return [close(s, g, t, starts.map(([side, roll]) => times(spin(2, roll * 2 * Math.PI / ROLLS), look.turns[side]))) + q.score, q.family]
  })
  return out.sort((a, b) => b[0] - a[0])
}
