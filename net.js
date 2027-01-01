// The picture network (MobileNetV3-small, BSD licence) in plain JavaScript, and the marks made of what it sees.
// Same numbers as photo/net.py and photo/marks.py; no library and no graphics card needed.
export const SIDE = 160
const MEAN = [.485, .456, .406], STD = [.229, .224, .225]

export function halves(buf) {                                    // half-precision numbers to ordinary ones
  const h = new Uint16Array(buf), bits = new Uint32Array(h.length)
  for (let i = 0; i < h.length; i++) {
    const s = (h[i] & 0x8000) << 16, e = (h[i] >> 10) & 31, m = h[i] & 1023
    if (e) bits[i] = s | ((e + 112) << 23) | (m << 13)
    else if (m) { const z = Math.clz32(m) - 21; bits[i] = s | ((113 - z) << 23) | (((m << z) & 1023) << 13) } else bits[i] = s
  }
  return new Float32Array(bits.buffer)
}

const act = (x, kind) => {
  if (kind === 'r') { for (let i = 0; i < x.length; i++) if (x[i] < 0) x[i] = 0 }
  else if (kind === 'h') for (let i = 0; i < x.length; i++) { const v = x[i]; x[i] = v <= -3 ? 0 : v >= 3 ? v : v * (v + 3) / 6 }
  return x
}

function conv(W, c, x, h, w) {                                   // x: channels one after the other, each h x w
  const k = c.k, p = k >> 1, s = c.stride, H = Math.floor((h - 1) / s) + 1, V = Math.floor((w - 1) / s) + 1, n = H * V
  const y = new Float32Array(c.out * n)
  if (k === 1) {
    for (let o = 0; o < c.out; o++) {
      const row = y.subarray(o * n, (o + 1) * n).fill(W[c.b + o]), at = c.w + o * c.in
      let i = 0
      for (; i + 3 < c.in; i += 4) {                             // four channels at a time: twice as quick
        const a = W[at + i], b = W[at + i + 1], e = W[at + i + 2], f = W[at + i + 3], A = i * n, B = A + n, E = B + n, F = E + n
        for (let j = 0; j < n; j++) row[j] += a * x[A + j] + b * x[B + j] + e * x[E + j] + f * x[F + j]
      }
      for (; i < c.in; i++) { const a = W[at + i], A = i * n; for (let j = 0; j < n; j++) row[j] += a * x[A + j] }
    }
    return [act(y, c.act), H, V]
  }
  const each = c.deep ? 1 : c.in
  for (let o = 0; o < c.out; o++) {
    const Y = o * n
    y.fill(W[c.b + o], Y, Y + n)
    for (let i = 0; i < each; i++) {
      const X = (c.deep ? o : i) * h * w, at = c.w + (o * each + i) * k * k
      for (let ky = 0; ky < k; ky++) for (let kx = 0; kx < k; kx++) {
        const a = W[at + ky * k + kx]
        const from = Math.max(0, Math.ceil((p - kx) / s)), to = Math.min(V, Math.floor((w - 1 + p - kx) / s) + 1)
        for (let r = Math.max(0, Math.ceil((p - ky) / s)); r < H; r++) {
          const yy = r * s + ky - p
          if (yy >= h) break
          const R = Y + r * V, S = X + yy * w + kx - p
          for (let q = from; q < to; q++) y[R + q] += a * x[S + q * s]
        }
      }
    }
  }
  return [act(y, c.act), H, V]
}
const average = (x, n) => { const out = new Float32Array(x.length / n); for (let c = 0; c < out.length; c++) { let s = 0; for (let j = c * n; j < (c + 1) * n; j++) s += x[j]; out[c] = s / n } return out }

export class Net {
  constructor(about, buf) { Object.assign(this, { ...about, marks_: about.marks }); delete this.marks; this.W = halves(buf) }

  see(grey) {                                                    // one grey picture, 0..255 -> what the two layers see
    const n = SIDE * SIDE, W = this.W
    let x = new Float32Array(3 * n), h = SIDE, w = SIDE, middle
    for (let c = 0; c < 3; c++) for (let j = 0; j < n; j++) x[c * n + j] = (grey[j] / 255 - MEAN[c]) / STD[c]
    this.layers.forEach((l, i) => {
      const start = x
      for (const c of l.conv) [x, h, w] = conv(W, c, x, h, w)
      if (l.squeeze) {
        let [s] = conv(W, l.squeeze[0], average(x, h * w), 1, 1)
        act(s, 'r'); [s] = conv(W, l.squeeze[1], s, 1, 1)
        for (let c = 0; c < s.length; c++) { const v = Math.min(1, Math.max(0, s[c] / 6 + .5)); for (let j = c * h * w; j < (c + 1) * h * w; j++) x[j] *= v }
      }
      if (l.last) [x, h, w] = conv(W, l.last, x, h, w)
      if (l.add) for (let j = 0; j < x.length; j++) x[j] += start[j]
      if (i === this.middle) middle = x
    })
    return [middle, average(x, h * w)]
  }

  marks(grey) {
    const [mid, whole] = this.see(grey), v = new Float32Array(whole.length + 48 * 25)
    v.set(unit(whole))
    const m = new Float32Array(48 * 25)                          // 10 x 10 places, put together two by two
    for (let c = 0; c < 48; c++) for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) m[c * 25 + (y >> 1) * 5 + (x >> 1)] += mid[c * 100 + y * 10 + x] / 4
    v.set(unit(m), whole.length)
    const out = new Float32Array(this.marks_)
    for (let i = 0; i < v.length; i++) { const a = v[i] - this.W[this.mean + i], at = this.turn + i * out.length; for (let j = 0; j < out.length; j++) out[j] += a * this.W[at + j] }
    return unit(out)
  }
}
function unit(a) { let s = 0; for (const v of a) s += v * v; s = Math.max(Math.sqrt(s), 1e-6); return a.map((v) => v / s) }
