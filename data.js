// What the site knows, and the questions asked of it. No server answers here: the browser does.
// data.json is small and stays small: colours, words and counts. Everything else is in many files, fetched when needed:
// sets/<set>.json a set whose manual was read, all/ the lists of every set, look/ the photo search.
let d
export async function open() {
  if (d) return d
  const r = await fetch('data.json')
  if (!r.ok) throw new Error(`data.json: ${r.status}`)
  return use(await r.json())
}
export function use(raw) {                                       // also the way in for the tests
  d = { ...raw, parts: {}, grey: new Map(), own: new Set(), elements: {} }
  return d
}
// a part's name, its family, whether it is paper, the drawing that stands for it, and the colours it has a picture of its own in
function know(part, [name, family, flat, drawing, own]) {
  d.parts[part] ??= [name, family || part, flat]
  if (drawing) d.grey.set(part, drawing === 1 ? part : drawing)
  for (const rgb of own || []) d.own.add(`${part}-${rgb}`)
}
// one place in the manual is one answer, even when the part is drawn there twice
function places(uses, colour) {
  const by = new Map()
  for (const [model, booklet, page, step, quantity, sure, ...box] of uses) {
    const k = [model, booklet, page, step].join(), g = by.get(k)
    if (g) { g.quantity += quantity; g.sure &&= !!sure; if (box.length) { g.boxes.push(box); g.counts.push(quantity) } }
    else by.set(k, { model: model || null, booklet, page, step: step || null, quantity, sure: !!sure, boxes: box.length ? [box] : [], counts: box.length ? [quantity] : [], colour })
  }
  return [...by.values()]
}
// everything the booklet counts on the page of one place, with where it is there
export function onPage(s, u) {
  const seen = new Set()
  return s.parts.flatMap((r) => r.uses.filter((x) => x.booklet === u.booklet && x.page === u.page && x.model === u.model).flatMap((x) => x.boxes.map((box, i) => {
    const [x0, y0, x1, y1] = box
    return { part: r.part, name: r.name, colour: r.colour, step: x.step, quantity: x.counts[i], now: x === u, box: [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)] }
  }))).filter((i) => { const k = `${i.part}|${i.box}`; return !seen.has(k) && seen.add(k) })
}
// the steps with a parts box just before and after one place, and that step itself: [{step, page, now, items}]
export function around(s, u) {
  const by = new Map()
  for (const r of s.parts) for (const x of r.uses) {
    if (x.booklet !== u.booklet || x.model !== u.model) continue
    const k = `${x.page}|${x.step}`, now = x.page === u.page && x.step === u.step, g = by.get(k) || { step: x.step, page: x.page, now: false, items: [] }
    by.set(k, g); g.now ||= now
    g.items.push({ part: r.part, name: r.name, colour: r.colour, quantity: x.quantity, now: now && x.boxes === u.boxes })
  }
  const all = []                                                 // the numbers may start again in one booklet: only pages side by side are one step
  for (const g of [...by.values()].sort((a, b) => order([a.page, a.step || 0], [b.page, b.step || 0]))) {
    const near = all.findLast((x) => x.step && x.step === g.step && g.page - x.last <= 1)
    if (near) { near.items.push(...g.items); near.now ||= g.now; near.last = g.page } else all.push({ ...g, last: g.page })
  }
  const i = all.findIndex((g) => g.now)
  for (const g of all.slice(Math.max(0, i - 1), i + 2)) g.items.sort((a, b) => b.now - a.now)
  return [all[i - 1], all[i], all[i + 1]].filter(Boolean)
}
export const about = () => d

// ---------------------------------------------------------------- every set there is
const kept = new Map()
const once = (k, f) => { if (!kept.has(k)) { const p = f(); kept.set(k, p); p.catch(() => kept.delete(k)) } return kept.get(k) }
const file = (name) => once(name, async () => { const r = await fetch(`${name}.json`); if (!r.ok) throw new Error(`${name}: ${r.status}`); return r.json() })
const get = (name) => file(`all/${name}`)
// a set whose manual was read: its parts, and the page and step of each
const read = (n) => once(`read ${n}`, async () => {
  const { names, parts, pages, ...s } = await file(`sets/${n}`)
  for (const [p, x] of Object.entries(names)) know(p, x)
  s.parts = parts.map(([part, c, quantity, spare, over, short, count], i) => ({
    part, family: names[part][1] || part, name: names[part][0], flat: !!names[part][2], colour: d.colours[c], quantity, spare, over: !!over, short: !!short, places: count, uses: places(pages[i], d.colours[c]),
  }))
  return s
})
const flags = (rows) => ({ over: rows.some((r) => r.over), short: rows.some((r) => r.short) })
// where one of find's sets uses the part, in building order. The set is filled with what its file says
export async function uses(s) {
  if (!s.booklets) return []
  const { parts, booklets } = await read(s.set), rows = parts.filter(s.wanted)
  Object.assign(s, { parts, booklets, rows, ...flags(rows) })
  return rows.flatMap((r) => r.uses).sort((a, b) => order([a.model || 0, a.booklet, a.page, a.step || 0], [b.model || 0, b.booklet, b.page, b.step || 0]))
}
const SHARDS = 1024, ELEMENTS = 256
function shard(key) {                                            // crc32, as world.py counts it
  let c = -1
  for (const b of new TextEncoder().encode(key)) { c ^= b; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) }
  return ((c ^ -1) >>> 0) % SHARDS
}
// the newest first. `booklets`: its manual was read
export const catalogue = () => once('catalogue', async () => {
  const { themes, sets: raw } = await get('sets')
  const list = raw.map(([n, name, year, theme, pieces, known]) => ({ set: n, name, year, theme: themes[theme], pieces, booklets: !!known }))
  return { list, at: new Map(list.map((s) => [s.set, s])) }
})
// every part and its colours, as if they were one big box
const world = () => once('world', async () => {
  const rows = []
  for (const [part, name, family, flat, drawing, tints, own] of await get('parts')) {
    know(part, [name, family, flat, drawing, own])
    for (let i = 0; i < tints.length; i += 2) rows.push({ part, family: family || part, name, flat: !!flat, colour: d.colours[tints[i]], quantity: tints[i + 1], spare: 0, uses: [] })
  }
  return { parts: rows }
})
export const warm = () => { world().catch(() => {}) }
async function part1(part) {                                     // one part, when it is not known yet
  if (has(d.parts, part)) return
  const x = (await get(`part/${shard(part) % ELEMENTS}`))[part]
  if (x) know(part, x)
}
export const drawing = async (part) => { await part1(part); return d.grey.get(part) }
// a set with its parts, or undefined when there is no such set
export async function load(n) {
  if (!/-/.test(n)) n = `${n}-1`
  const s = (await catalogue()).at.get(n)
  if (!s) return s
  if (s.booklets) return read(n)
  if (s.parts) return s
  const [rows] = await Promise.all([get(`set/${shard(n)}`), world()]), by = new Map()
  for (const [part, c, q, spare] of rows[n] || []) {
    const k = `${part}|${c}`, [name, family, flat] = d.parts[part]
    if (!by.has(k)) by.set(k, { part, family, name, flat: !!flat, colour: d.colours[c], quantity: 0, spare: 0, over: false, short: false, uses: [] })
    by.get(k)[spare ? 'spare' : 'quantity'] += q
  }
  s.parts = [...by.values()].sort((a, b) => order([a.flat, !a.quantity, a.name, a.colour.name], [b.flat, !b.quantity, b.name, b.colour.name]))
  return s
}
// where words look: one set, else my sets when I chose some, else everywhere
export async function boxes(one) {
  const nums = one ? [one] : mine()
  return nums.length ? (await Promise.all(nums.map(load))).filter(Boolean) : [await world()]
}
// an element number, which names a part in one colour: looked up before findParts can know it
export async function learn(q) {
  if (!/^\d{5,9}$/.test(q) || has(d.elements, q)) return
  const e = (await get(`el/${Number(q) % ELEMENTS}`))[q]
  if (e) { await part1(e[0]); d.elements[q] = e }
}
export async function search(query, one) {
  const q = query.trim(), where = await boxes(one)
  await learn(q)
  return findParts(q, where)
}

// ---------------------------------------------------------------- my own sets: kept in this browser only
const MINE = 'part-finder.mine'
export function mine() {
  try { return JSON.parse(localStorage.getItem(MINE) || '[]').filter((n) => /^[\w.-]{2,24}$/.test(n)) } catch { return [] }
}
export function own(n, yes) {
  const now = mine().filter((x) => x !== n)
  if (yes) now.push(n)
  return ownAll(now)
}
export function ownAll(list) {
  try { localStorage.setItem(MINE, JSON.stringify([...new Set(list)])) } catch { return false }
  dispatchEvent(new Event('mine'))
  return true
}
// where a photo looks. Only sets whose manuals were read have shapes ready to compare: one of them, else mine among them,
// else everything there is a shape of. -> {sets, or null for everything}
export async function scope(one) {
  const nums = one ? [one] : mine().length ? await catalogue().then(({ at }) => mine().filter((n) => at.get(n)?.booklets)) : []
  return nums.length ? Promise.all(nums.map(read)) : null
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
    else if (/^[a-z]{2,}[a-rt-z]s$/.test(w)) w = w.slice(0, -1)
    if (w) out.push(w)
  }
  return out
}
export function split(query) {
  const P = d.words.parts, raw = query.split(/\s+/).filter(Boolean)
  raw.forEach((w, i) => { if (i && ['לבנה', 'הלבנה'].includes(strip(w, '.,')) && raw.slice(0, i).some((x) => has(P, strip(x, '.,')))) raw[i] = 'לבן' })
  const ws = words(raw.join(' ')), C = ws.some((w) => has(d.words.colours, w)) ? { ...d.words.colours, ...d.words.shades } : d.words.colours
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
export async function find(part, colour, only) {
  await part1(part)
  const family = d.parts[part]?.[1] ?? part, out = [], tints = new Map(), wanted = (r) => r.family === family && (colour === null || r.colour.id === colour)
  if (only || mine().length) for (const s of await boxes(only)) {
    const rows = s.parts.filter(wanted)
    if (!rows.length) continue
    for (const r of rows) tints.set(r.colour.name, r.colour)
    out.push({ ...s, rows, wanted, places: rows.reduce((n, r) => n + (r.places || 0), 0), quantity: rows.reduce((n, r) => n + r.quantity, 0), ...flags(rows) })
  } else {
    const [{ list }, all] = await Promise.all([catalogue(), get(`uses/${shard(family)}`)]), [rest, known] = has(all, family) ? all[family] : [{}, {}], at = new Map()
    for (const [held, size] of [[known, 3], [rest, 2]]) for (const [c, x] of Object.entries(held)) {
      if (colour !== null && Number(c) !== colour) continue
      tints.set(d.colours[c].name, d.colours[c])
      for (let i = 0; i < x.length; i += size) {                 // the set, how many are in its box, and in how many places of its manual
        if (!at.has(x[i])) at.set(x[i], { ...list[x[i]], rows: [], wanted, places: 0, quantity: 0 })
        const s = at.get(x[i]), n = Math.max(0, x[i + 1])
        s.quantity += n; s.places += size === 3 ? x[i + 2] : 0; s.rows.push({ part, colour: d.colours[c], quantity: n })
      }
    }
    out.push(...[...at].sort((a, b) => a[0] - b[0]).map((x) => x[1]))
  }
  out.forEach((s, i) => { s.at = i })
  out.sort((a, b) => order([!a.booklets, !a.places, a.booklets ? -a.quantity : 0, a.booklets ? a.set : a.at], [!b.booklets, !b.places, b.booklets ? -b.quantity : 0, b.booklets ? b.set : b.at]))
  return { part: { part, family, name: d.parts[part]?.[0] ?? part }, colour: colour === null ? null : d.colours[colour], colours: [...tints.values()], sets: out }
}

// for the photo: each family once, with the mould these sets have most of and its colours there. Without stickers and paper.
// where: read sets, or null for the commonest shapes of all
export async function shapes(where, colours = null) {
  const out = new Map()
  if (!where) {
    const { families, common } = await look()
    for (const [family, part, name, , , tints] of families.slice(0, common)) if (!colours || tints.some((c) => colours.has(c))) {
      out.set(family, { family, part, name, colours: new Map(tints.filter((c) => c >= 0 && (!colours || colours.has(c))).map((c) => [c, d.colours[c]])) })
    }
    return out
  }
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
export const look = () => once('look', async () => {
  const x = await file('look/all')
  for (const [family, part, name, drawing, own] of x.families) know(part, [name, family, 0, drawing, own])
  return x
})
export const coloursIn = async (where) => (where ? [...new Map(where.flatMap((s) => s.parts.map((r) => [r.colour.id, r.colour]))).values()]
  : [...new Set((await look()).families.flatMap((f) => f[5]))].map((c) => d.colours[c])).filter((c) => c.id >= 0)
export const picture = (part, c) => { const f = `${part}-${c?.rgb ?? '9BA19D'}`; return !c || !d.own.has(f) ? null : `parts/${encodeURIComponent(f)}${c.trans ? '-t' : ''}.webp` }
export const pdf = (s, u) => `https://www.lego.com/cdn/product-assets/product.bi.core.pdf/${s.booklets[u.booklet - 1].pdf}#page=${u.page}`
