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
const open = (about) => look ||= (async () => {
  const whole = about.families.length * about.sides * about.net.marks + 1_900_000
  let have = 0
  const got = (n) => { have += n; postMessage({ part: Math.min(.99, have / whole) }) }
  const [net, marks] = await Promise.all([file('look/net.bin', got), file('look/marks.bin', got)])
  const part = new Map(about.families), shapes = new Map()
  const one = (f) => { if (!shapes.has(f)) shapes.set(f, file(`look/shapes/${encodeURIComponent(part.get(f))}.bin`).then(shape).catch((e) => { shapes.delete(f); throw e })); return shapes.get(f) }
  return { net: new Net(about.net, net), marks: new Int8Array(marks), sides: about.sides, at: new Map(about.families.map(([f], i) => [f, i])), shape: one }
})().catch((e) => { look = null; throw e })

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
  async rank({ id, want, about }) { const p = held.get(id); return p ? rank(await open(about), p, want) : { gone: true } },
}
let line = Promise.resolve()                                     // one question after the other
onmessage = ({ data: { n, what, ...rest } }) => {
  line = line.then(() => DO[what](rest)).then((r) => postMessage({ n, r }), (e) => { console.error(e); postMessage({ n, bad: String(e.message || e) }) })
}
