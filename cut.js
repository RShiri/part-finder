// The part cut out of a photo, and which LEGO colour it is. The same steps as photo/cut.py.
// A picture here is {w, h, a}: a holds red, green, blue for each point, 0..255. A mask is {w, h, a} with 0 or 1.
import { SIDE } from './net.js'
export const LOOK = 320, FILL = .86

// ---------------------------------------------------------------- small tools on numbers
const rank = (v, p) => { const k = (v.length - 1) * p / 100, i = Math.floor(k), j = Math.min(i + 1, v.length - 1); return v[i] + (v[j] - v[i]) * (k - i) }
const sorted = (v) => Float64Array.from(v).sort()
export const percentile = (v, p) => rank(sorted(v), p)
const median3 = (rows) => [0, 1, 2].map((c) => percentile(rows.map((r) => r[c]), 50))

export function lab(r, g, b) {
  const f = (c) => { c /= 255; return c > .04045 ? ((c + .055) / 1.055) ** 2.4 : c / 12.92 }
  r = f(r); g = f(g); b = f(b)
  const t = (v) => (v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  const x = t((r * .4124 + g * .3576 + b * .1805) / .9505), y = t(r * .2126 + g * .7152 + b * .0722), z = t((r * .0193 + g * .1192 + b * .9505) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
// any part of a picture (or one layer, n = 1) at another size; each new point is the mean of what it covers
export function resize({ w, h, a }, W, H, [l, t, r, b] = [0, 0, w, h], n = 3) {
  const out = new Float32Array(W * H * n), plan = (from, to, N, size) => Array.from({ length: N }, (_, i) => {
    let p = from + (to - from) * i / N, q = from + (to - from) * (i + 1) / N
    if (q - p < 1) { const m = (p + q) / 2 - .5, i0 = Math.floor(m); return [[i0, 1 - (m - i0)], [i0 + 1, m - i0]].map(([k, v]) => [Math.min(size - 1, Math.max(0, k)), v]) }
    const some = []
    for (let k = Math.floor(p); k < q; k++) { const v = (Math.min(q, k + 1) - Math.max(p, k)) / (q - p); if (v > 1e-9) some.push([k, v]) }
    return some
  })
  const xs = plan(l, r, W, w), ys = plan(t, b, H, h)
  for (let y = 0; y < H; y++) for (const [v, wy] of ys[y]) {
    if (v < 0 || v >= h) continue                                // outside the photo: black, and the mask hides it
    for (let x = 0; x < W; x++) for (const [u, wx] of xs[x]) {
      if (u < 0 || u >= w) continue
      const k = wy * wx, I = (v * w + u) * n, O = (y * W + x) * n
      for (let c = 0; c < n; c++) out[O + c] += k * a[I + c]
    }
  }
  return { w: W, h: H, a: out }
}

// ---------------------------------------------------------------- small tools on masks
const made = (w, h) => new Uint8Array(w * h)
function grow(m, w, h, times, edge = 0) {                        // each time by the four neighbours
  for (let i = 0; i < times; i++) {
    const o = made(w, h)
    for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) {
      o[j] = m[j] | (x ? m[j - 1] : edge) | (x < w - 1 ? m[j + 1] : edge) | (y ? m[j - w] : edge) | (y < h - 1 ? m[j + w] : edge)
    }
    m = o
  }
  return m
}
const flip = (m) => m.map((v) => 1 - v)
const shrink = (m, w, h, times) => flip(grow(flip(m), w, h, times, 1))
function groups(m, w, h) {                                       // pieces that touch: [which piece each point is in, sizes, middles]
  const who = new Int32Array(w * h), size = [0], mid = [[0, 0]], todo = new Int32Array(w * h)
  for (let s = 0; s < who.length; s++) {
    if (!m[s] || who[s]) continue
    const id = size.length
    let n = 0, end = 1, sx = 0, sy = 0
    todo[0] = s; who[s] = id
    while (n < end) {
      const j = todo[n++], x = j % w, y = (j - x) / w
      sx += x; sy += y
      const see = (k) => { if (m[k] && !who[k]) { who[k] = id; todo[end++] = k } }
      if (x) see(j - 1); if (x < w - 1) see(j + 1); if (y) see(j - w); if (y < h - 1) see(j + w)
    }
    size.push(n); mid.push([sy / n, sx / n])
  }
  return [who, size, mid]
}
function soften(p) {                                             // a blur of one point, mirrored at the edges
  const { w, h } = p, k = []
  for (let i = -4; i <= 4; i++) k.push(Math.exp(-i * i / 2))
  const sum = k.reduce((a, b) => a + b)
  const go = (a, n, m, step, line) => {
    const o = new Float64Array(a.length)
    for (let l = 0; l < m; l++) for (let i = 0; i < n; i++) for (let j = -4; j <= 4; j++) {
      let q = i + j
      if (q < 0) q = -q - 1
      if (q >= n) q = 2 * n - 1 - q
      q = Math.min(n - 1, Math.max(0, q))
      const A = (l * line + q * step) * 3, O = (l * line + i * step) * 3, v = k[j + 4] / sum
      o[O] += v * a[A]; o[O + 1] += v * a[A + 1]; o[O + 2] += v * a[A + 2]
    }
    return o
  }
  return go(go(p.a, h, w, w, 1), w, h, 1, w)
}

// ---------------------------------------------------------------- where the part is
function slope(rows, L) {                                        // light over a table as 1, x, y, xy: least squares
  const A = Array.from({ length: 4 }, () => new Float64Array(7))
  rows.forEach((g, i) => { for (let r = 0; r < 4; r++) { for (let c = 0; c < 4; c++) A[r][c] += g[r] * g[c]; for (let c = 0; c < 3; c++) A[r][4 + c] += g[r] * L[i][c] } })
  for (let i = 0; i < 4; i++) {
    let p = i
    for (let r = i + 1; r < 4; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r
    [A[i], A[p]] = [A[p], A[i]]
    if (Math.abs(A[i][i]) < 1e-9) return null
    for (let r = 0; r < 4; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 7; c++) A[r][c] -= f * A[i][c] }
  }
  return A.map((r, i) => [4, 5, 6].map((c) => r[c] / r[i]))
}
function backgrounds(x, k = 3) {                                 // the few colours of the background: [middle, spread]
  const some = Array.from({ length: k }, (_, i) => x[Math.floor((x.length - 1) * i / (k - 1))])
  let mid = some.toSorted((a, b) => a[0] - b[0]), who
  for (let t = 0; t < 8; t++) {
    who = x.map((p) => { let best = 0, bd = Infinity; mid.forEach((m, i) => { const e = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2; if (e < bd) { bd = e; best = i } }); return best })
    mid = mid.map((m, i) => { let n = 0; const s = [0, 0, 0]; x.forEach((p, j) => { if (who[j] === i) { n++; s[0] += p[0]; s[1] += p[1]; s[2] += p[2] } }); return n ? s.map((v) => v / n) : m })
  }
  return mid.map((m, i) => {
    const mem = x.filter((_, j) => who[j] === i)
    return [m, [2.5, 1.2, 1.2].map((low, c) => Math.max(low, Math.sqrt(mem.reduce((s, p) => s + (p[c] - m[c]) ** 2, 0) / Math.max(mem.length, 1)))), mem.length]
  }).filter((g) => g[2] > .04 * x.length)
}
function parting(v) {                                            // Otsu: the value that best parts two groups
  let lo = Infinity, hi = -Infinity
  for (const x of v) { if (x < lo) lo = x; if (x > hi) hi = x }
  const B = 80, n = new Float64Array(B), step = (hi - lo) / B || 1
  for (const x of v) n[Math.min(B - 1, Math.floor((x - lo) / step))]++
  const mid = (i) => lo + (i + .5) * step
  let all = 0, sum = 0, a = 0, s = 0, best = -1, at = 0
  n.forEach((c, i) => { all += c; sum += c * mid(i) })
  for (let i = 0; i < B - 1; i++) {
    a += n[i]; s += n[i] * mid(i)
    const q = (s / Math.max(a, 1) - (sum - s) / Math.max(all - a, 1)) ** 2 * a * (all - a)
    if (q > best) { best = q; at = i }
  }
  return lo + (at + 1) * step
}

export function mask(p) {
  const { w, h } = p, n = w * h, soft = soften(p), L = Array.from({ length: n }, (_, j) => lab(soft[3 * j], soft[3 * j + 1], soft[3 * j + 2]))
  const r = Math.max(3, Math.round(.035 * Math.min(h, w))), big = Math.max(h, w), rim = []
  const grid = (j) => { const x = (j % w) / big, y = Math.floor(j / w) / big; return [1, x, y, x * y] }
  for (let j = 0; j < n; j++) { const x = j % w, y = (j - x) / w; if (x < r || y < r || x >= w - r || y >= h - r) rim.push(j) }
  const fit = median3(rim.map((j) => L[j]))
  const keep = rim.filter((j) => Math.abs(L[j][0] - fit[0]) + Math.abs(L[j][1] - fit[1]) + Math.abs(L[j][2] - fit[2]) < 25)
  if (keep.length > .5 * rim.length) {                           // light falls off across a table: take the slope away
    const k = slope(keep.map(grid), keep.map((j) => L[j]))
    if (k) for (let j = 0; j < n; j++) { const g = grid(j); for (let c = 0; c < 3; c++) L[j][c] += fit[c] - (g[0] * k[0][c] + g[1] * k[1][c] + g[2] * k[2][c] + g[3] * k[3][c]) }
  }
  const far = new Float64Array(n).fill(60)
  for (const [mid, wide] of backgrounds(rim.map((j) => L[j]))) for (let j = 0; j < n; j++) {
    const l = L[j][0] - mid[0], a = L[j][1] - mid[1], b = L[j][2] - mid[2]
    const dl = l < 0 && l > -32 && Math.hypot(a, b) < 7 ? l * .45 : l      // a shadow is the same colour, only darker
    far[j] = Math.min(far[j], Math.sqrt((dl / (1 + wide[0] * .25)) ** 2 + (1.6 * a / (1 + wide[1] * .25)) ** 2 + (1.6 * b / (1 + wide[2] * .25)) ** 2))
  }
  const cut = Math.max(parting(far) * .8, percentile(rim.map((j) => far[j]), 90) * 1.15, 5)
  let m = made(w, h)
  for (let j = 0; j < n; j++) m[j] = far[j] > cut ? 1 : 0
  m = grow(flip(grow(flip(m), w, h, 1, 1)), w, h, 1)
  const W = w + 8, H = h + 8, wide = made(W, H)
  for (let y = 0; y < h; y++) wide.set(m.subarray(y * w, (y + 1) * w), (y + 4) * W + 4)
  const shut = shrink(grow(wide, W, H, 3), W, H, 3)
  for (let y = 0; y < h; y++) m.set(shut.subarray((y + 4) * W + 4, (y + 4) * W + 4 + w), y * w)
  const [who, size, mids] = groups(m, w, h)
  if (size.length < 2) return null
  let best = 1, worth = -1
  for (let i = 1; i < size.length; i++) { const v = size[i] * Math.exp(-3 * ((mids[i][0] / h - .5) ** 2 + (mids[i][1] / w - .5) ** 2)); if (v > worth) { worth = v; best = i } }   // the big thing near the middle
  for (let j = 0; j < n; j++) m[j] = who[j] === best ? 1 : 0
  m = grow(m, w, h, 1)
  const total = m.reduce((a, b) => a + b, 0), [hole, sizes] = groups(flip(m), w, h), open = new Set()
  for (let j = 0; j < n; j++) { const x = j % w; if (hole[j] && (!x || x === w - 1 || j < w || j >= n - w)) open.add(hole[j]) }
  let sum = total                                                // a pinhole is noise, a beam's hole is the part's own
  for (let j = 0; j < n; j++) if (hole[j] && !open.has(hole[j]) && sizes[hole[j]] < .004 * total) { m[j] = 1; sum++ }
  return sum / n > .002 && sum / n < .9 ? { w, h, a: m } : null
}
function bounds(m) {
  let l = m.w, t = m.h, r = 0, b = 0
  for (let j = 0; j < m.a.length; j++) if (m.a[j]) { const x = j % m.w, y = (j - x) / m.w; if (x < l) l = x; if (x >= r) r = x + 1; if (y < t) t = y; if (y >= b) b = y + 1 }
  return [l, t, r, b]
}

// the part in the photo: where it is, its grey picture as large as in the drawings, and its colour. frame: where the person says it is
export function find(img, frame) {
  const { w, h } = img
  let at = [0, 0, w, h]
  if (frame) {
    const [l, t, r, b] = frame, pad = .12 * Math.max((r - l) * w, (b - t) * h)      // some background around it, to know it by
    at = [Math.max(0, l * w - pad), Math.max(0, t * h - pad), Math.min(w, r * w + pad), Math.min(h, b * h + pad)].map(Math.round)
  }
  const W = at[2] - at[0], H = at[3] - at[1], k = LOOK / Math.max(W, H)
  const small = resize(img, Math.max(8, Math.round(W * k)), Math.max(8, Math.round(H * k)), at)
  let m = mask(small), got = frame || null
  const found = !!m
  if (m) { const b = bounds(m), sx = W / m.w, sy = H / m.h; got = [(at[0] + b[0] * sx) / w, (at[1] + b[1] * sy) / h, (at[0] + b[2] * sx) / w, (at[1] + b[3] * sy) / h] }
  else if (frame) {                                              // trust the frame: everything in it is the part
    m = { w: small.w, h: small.h, a: made(small.w, small.h) }
    const x = Math.round(.1 * m.w), y = Math.round(.1 * m.h)
    for (let v = y; v < m.h - y; v++) m.a.fill(1, v * m.w + x, (v + 1) * m.w - x)
  }
  if (!m) return { frame: got, found }
  const b = bounds(m), s = W / m.w, half = Math.max(b[2] - b[0], b[3] - b[1]) / FILL / 2, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2
  const box = [cx - half, cy - half, cx + half, cy + half]
  const rgb = resize(img, SIDE, SIDE, box.map((v, i) => v * s + at[i % 2])), there = resize({ ...m, a: Float32Array.from(m.a) }, SIDE, SIDE, box, 1).a, grey = new Float32Array(SIDE * SIDE)
  for (let j = 0; j < grey.length; j++) grey[j] = (rgb.a[3 * j] * .299 + rgb.a[3 * j + 1] * .587 + rgb.a[3 * j + 2] * .114) / 255
  return { frame: got, found, grey, there, colour: colour(small, m) }
}

// the part's own colour as if in white light: the lit half of it, set against the background when that is white paper or near it
function colour(p, m) {
  const px = (mm) => { const o = []; for (let j = 0; j < mm.length; j++) if (mm[j]) o.push([p.a[3 * j], p.a[3 * j + 1], p.a[3 * j + 2]]); return o }
  let inner = px(shrink0(m, 3)), k = [1, 1, 1]
  if (inner.length <= 30) inner = px(m.a)
  const out = px(flip(grow(m.a, m.w, m.h, 8)))
  if (out.length > 50) {
    const paper = median3(out), l = lab(...paper)
    if (l[0] > 55 && Math.hypot(l[1], l[2]) < 16) k = paper.map((v) => (235 / Math.max(v, 1)) ** .8)
  }
  const L = inner.map((c) => lab(...c.map((v, i) => Math.min(255, v * k[i])))), v = sorted(L.map((c) => c[0])), lo = rank(v, 40), hi = rank(v, 92)
  const light = L.filter((c) => c[0] >= lo && c[0] <= hi)
  return median3(light.length > 10 ? light : L)
}
const shrink0 = (m, times) => flip(grow(flip(m.a), m.w, m.h, times, 1))

// LEGO colours by how near they are. Lightness counts for less: a room is dim
export function colours(seen, known) {
  return known.map((c) => {
    const t = lab(...[0, 2, 4].map((i) => parseInt(c.rgb.slice(i, i + 2), 16))), ca = Math.hypot(seen[1], seen[2]), cb = Math.hypot(t[1], t[2])
    const hue = Math.max(0, (seen[1] - t[1]) ** 2 + (seen[2] - t[2]) ** 2 - (ca - cb) ** 2)
    return { ...c, away: Math.sqrt(((seen[0] - t[0]) * .55) ** 2 + (.6 * (ca - cb)) ** 2 + 1.3 * hue) + (c.trans ? 6 : 0) }
  }).sort((a, b) => a.away - b.away)
}
