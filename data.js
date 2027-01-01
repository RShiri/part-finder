// Everything the site knows, in one file, and the questions asked of it. No server answers here: the browser does.
let d, sets, byNum
export async function open() {
  if (d) return d
  const r = await fetch('data.json')
  if (!r.ok) throw new Error(`data.json: ${r.status}`)
  return use(await r.json())
}
export function use(raw) {                                       // also the way in for the tests
  d = raw
  sets = d.sets.map((s) => ({ ...s, parts: s.parts.map(([part, c, quantity, spare, over, short, uses]) => ({
    part, family: d.parts[part][1], name: d.parts[part][0], flat: !!d.parts[part][2], colour: d.colours[c], quantity, spare, over: !!over, short: !!short, uses: places(uses, d.colours[c]),
  })) }))
  byNum = new Map(sets.map((s) => [s.set, s]))
  d.none = new Set(d.undrawn)
  return d
}
// one place in the manual is one answer, even when the part is drawn there twice
function places(uses, colour) {
  const by = new Map()
  for (const [model, booklet, page, step, quantity, sure, ...box] of uses) {
    const k = [model, booklet, page, step].join(), g = by.get(k)
    if (g) { g.quantity += quantity; g.sure &&= !!sure; if (box.length) g.boxes.push(box) }
    else by.set(k, { model: model || null, booklet, page, step: step || null, quantity, sure: !!sure, boxes: box.length ? [box] : [], colour })
  }
  return [...by.values()]
}
export const all = () => sets
export const set = (n) => byNum.get(/-/.test(n) ? n : `${n}-1`)
export const about = () => d

// ---------------------------------------------------------------- my own sets: kept in this browser only
const MINE = 'part-finder.mine'
export function mine() {
  try { return JSON.parse(localStorage.getItem(MINE) || '[]').filter((n) => byNum.has(n)) } catch { return [] }
}
export function own(n, yes) {
  const now = mine().filter((x) => x !== n)
  if (yes) now.push(n)
  try { localStorage.setItem(MINE, JSON.stringify(now)) } catch { return false }
  dispatchEvent(new Event('mine'))
  return true
}
// where to look: one set, else my sets when I chose some, else all of them
export function scope(one) {
  if (one) return [set(one)].filter(Boolean)
  const m = new Set(mine())
  return m.size ? sets.filter((s) => m.has(s.set)) : sets
}

// ---------------------------------------------------------------- words: as in words.py
const HEB = /[\u0590-\u05ff]/, SIZE = /(\d+)\s*[xX×*]\s*(?=\d)/g
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)
const strip = (w, c) => { let a = 0, b = w.length; while (a < b && c.includes(w[a])) a++; while (b > a && c.includes(w[b - 1])) b--; return w.slice(a, b) }
export function words(query) {
  const P = d.words.parts, out = []
  for (let w of query.trim().toLowerCase().replace(SIZE, '$1_x_').split(/\s+/)) {
    w = strip(w.replaceAll('_x_', ' x '), '.,;:"\'()')
    if (HEB.test(w)) { const bare = 'הבלומש'.includes(w[0]) && !has(P, w) && has(P, w.slice(1)) ? w.slice(1) : w; w = has(P, bare) ? P[bare] : w }
    if (w) out.push(w)
  }
  return out
}
export function split(query) {
  const P = d.words.parts, C = d.words.colours, raw = query.split(/\s+/).filter(Boolean)
  raw.forEach((w, i) => { if (i && ['לבנה', 'הלבנה'].includes(strip(w, '.,')) && raw.slice(0, i).some((x) => has(P, strip(x, '.,')))) raw[i] = 'לבן' })
  const ws = words(raw.join(' '))
  return [ws.filter((w) => !has(C, w)), ws.filter((w) => has(C, w)).map((w) => C[w])]
}

const order = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0 }
export function findParts(query, where, limit = 40) {
  const q = query.trim(), low = q.toLowerCase(), digits = /^\d+$/.test(q)
  if (!q) return []
  const [ws, tints] = split(q), el = digits && has(d.elements, q) ? d.elements[q] : null
  const fam = new Set(Object.entries(d.parts).filter(([p]) => p.toLowerCase() === low).map(([, x]) => x[1]))
  const found = new Map()
  for (const s of where) for (const r of s.parts) {
    if (el ? r.family !== d.parts[el[0]][1] || r.colour.id !== el[1]
      : !(fam.has(r.family) || (ws.length ? ws.every((w) => r.name.toLowerCase().replace(/\s+/g, ' ').includes(w)) : tints.length) || (digits && q.length >= 3 && r.part.startsWith(q)))) continue
    if (!el && tints.some((t) => !r.colour.name.toLowerCase().includes(t))) continue
    let f = found.get(r.family)
    if (!f) found.set(r.family, f = { family: r.family, pieces: 0, moulds: new Map(), tints: new Map() })
    const n = r.quantity + r.spare
    f.pieces += n
    f.moulds.set(r.part, (f.moulds.get(r.part) || 0) + n)
    const c = f.tints.get(r.colour.name) || { ...r.colour, part: r.part, pieces: 0 }
    c.pieces += n
    f.tints.set(r.colour.name, c)
  }
  const out = [...found.values()].map(({ moulds, tints: t, ...f }) => {
    const part = most(moulds)
    return { ...f, part, name: d.parts[part][0], colours: [...t.values()].sort((a, b) => b.pieces - a.pieces) }
  })
  const key = (f) => [f.part.toLowerCase() !== low && f.family.toLowerCase() !== low, !f.name.toLowerCase().startsWith(ws[0] || ''), f.name.length, f.name]
  return out.map((f) => [key(f), f]).sort((a, b) => order(a[0], b[0])).slice(0, limit).map((x) => x[1])
}
const most = (m) => [...m].reduce((a, b) => (b[1] > a[1] ? b : a))[0]

// the sets that hold a part, with the places where their manuals use it. colour: its number, or null for any
export function find(part, colour, where) {
  const family = d.parts[part]?.[1] ?? part, out = [], tints = new Map()
  for (const s of where) {
    const rows = s.parts.filter((r) => r.family === family && (colour === null || r.colour.id === colour))
    if (!rows.length) continue
    for (const r of rows) tints.set(r.colour.name, r.colour)
    const uses = rows.flatMap((r) => r.uses).sort((a, b) => order([a.model || 0, a.booklet, a.page, a.step || 0], [b.model || 0, b.booklet, b.page, b.step || 0]))
    out.push({ ...s, rows, uses, quantity: rows.reduce((n, r) => n + r.quantity, 0), over: rows.some((r) => r.over), short: rows.some((r) => r.short) })
  }
  out.sort((a, b) => order([!a.uses.length, -a.quantity, a.set], [!b.uses.length, -b.quantity, b.set]))
  return { part: { part, family, name: d.parts[part]?.[0] ?? part }, colour: colour === null ? null : d.colours[colour], colours: [...tints.values()], sets: out }
}

// for the photo: each family once, with the mould these sets have most of and its colours there. Without stickers and paper.
export function shapes(where, colours = null) {
  const out = new Map()
  for (const s of where) for (const r of s.parts) {
    if (r.flat || (colours && !colours.has(r.colour.id)) || r.colour.id < 0) continue
    let f = out.get(r.family)
    if (!f) out.set(r.family, f = { family: r.family, moulds: new Map(), colours: new Map() })
    const n = r.quantity + r.spare
    f.moulds.set(r.part, (f.moulds.get(r.part) || 0) + n); f.colours.set(r.colour.id, r.colour)
  }
  for (const f of out.values()) { f.part = most(f.moulds); f.name = d.parts[f.part][0] }
  return out
}
export const coloursIn = (where) => [...new Map(where.flatMap((s) => s.parts.map((r) => [r.colour.id, r.colour]))).values()].filter((c) => c.id >= 0)
export const picture = (part, c) => { const f = `${part}-${c?.rgb ?? '9BA19D'}`; return !c || d.none.has(f) ? null : `parts/${encodeURIComponent(f)}${c.trans ? '-t' : ''}.webp` }
export const pdf = (s, u) => `https://www.lego.com/cdn/product-assets/product.bi.core.pdf/${s.booklets[u.booklet - 1].pdf}#page=${u.page}`
