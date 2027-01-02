// The photo search works here, beside the page, so that the page never stands still. Nothing of the photo leaves the browser.
import { colours, find } from './cut.js'
import { Net } from './net.js'
import { rank, shape } from './rank.js'

const held = new Map()                                           // photo number -> what was seen in it
let look
const file = async (name, got) => {
  const r = await fetch(name)
  if (!r.ok) throw new Error(`${name}: ${r.status}`)
  if (!got) return r.arrayBuffer()
  const some = [], from = r.body.getReader()
  for (;;) { const { done, value } = await from.read(); if (done) break; some.push(value); got(value.length) }
  return new Blob(some).arrayBuffer()
}
const open = (about, want) => {
  look ||= { net: null, sides: about.sides, marks: new Map(), at: new Map(about.families.map((f) => [f[0], { part: f[1], pack: f[6] }])), packs: new Map(), shapes: new Map(),
    shape(f) { if (!this.shapes.has(f)) this.shapes.set(f, file(`look/shapes/${encodeURIComponent(this.at.get(f).part)}.bin`).then(shape).catch((e) => { this.shapes.delete(f); throw e })); return this.shapes.get(f) } }
  const size = about.sides * about.net.marks, packs = new Set(want.map((f) => look.at.get(f.family)).filter(Boolean).map((x) => x.pack)), need = [...packs].filter((k) => !look.packs.has(k))
  const whole = about.families.filter((f) => need.includes(f[6])).length * size + (look.net ? 0 : 1_900_000)
  let have = 0
  const got = (n) => { have += n; postMessage({ part: Math.min(.99, have / whole) }) }
  if (!look.net) { const n = file('look/net.bin', got).then((b) => new Net(about.net, b)); look.net = n; n.catch(() => { look.net = null }) }
  for (const k of need) {                                        // the marks of many shapes together, only those that are asked for
    const p = file(`look/marks/${k}.bin`, got).then((b) => about.families.filter((f) => f[6] === k).forEach(([f], i) => look.marks.set(f, new Int8Array(b, i * size, size))))
    look.packs.set(k, p); p.catch(() => look.packs.delete(k))
  }
  return Promise.all([look.net, ...[...packs].map((k) => look.packs.get(k))]).then(([net]) => ({ net, sides: look.sides, marks: look.marks, shape: (f) => look.shape(f), turns: look.turns }))
}

const DO = {
  take({ id, w, h, data }) {
    const rgba = new Uint8ClampedArray(data), a = new Uint8Array(w * h * 3)
    for (let i = 0, j = 0; i < rgba.length; i += 4) { a[j++] = rgba[i]; a[j++] = rgba[i + 1]; a[j++] = rgba[i + 2] }
    const img = { w, h, a }
    held.clear()
    held.set(id, { img, asked: null, ...find(img, null) })
  },
  see({ id, frame, known }) {
    const p = held.get(id)
    if (!p) return { gone: true }
    if (JSON.stringify(frame || null) !== JSON.stringify(p.asked)) { Object.assign(p, { grey: null, there: null, rolls: null, colour: null }, find(p.img, frame), { asked: frame || null }) }
    return { frame: p.frame, found: p.found, colours: p.grey ? colours(p.colour, known) : [] }
  },
  async rank({ id, want, about }) { const p = held.get(id); return p ? rank(await open(about, want), p, want) : { gone: true } },
}
let line = Promise.resolve()                                     // one question after the other
onmessage = ({ data: { n, what, ...rest } }) => {
  line = line.then(() => DO[what](rest)).then((r) => postMessage({ n, r }), (e) => { console.error(e); postMessage({ n, bad: String(e.message || e) }) })
}
