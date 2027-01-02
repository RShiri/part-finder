// The small tools of the local site, with this version's own pictures and answers in place of its server.
import { el, fill, icon, t } from './base.js'
import { coloursIn, drawing, look as looks, picture as file, scope, shapes } from './data.js'
export * from './base.js'

export function picture(part, colour) {
  const b = el('span.pic'), src = file(part, colour), none = () => fill(b, el('span.none', { style: { backgroundColor: `#${colour?.rgb || '9BA19D'}` } }))
  const show = (url) => { const img = el('img', { src: url, alt: '', loading: 'lazy' }); img.addEventListener('error', none); fill(b, img) }
  if (!src) {                                                    // a grey drawing, with the colour laid over it
    none()
    drawing(part).then((f) => {
      const own = file(part, colour)                             // known only now
      if (own) { show(own); return }
      if (!f) return
      const url = `grey/${encodeURIComponent(f)}.webp`, img = el('img', { src: url, alt: '', loading: 'lazy' })
      img.addEventListener('error', none)
      img.addEventListener('load', () => { tint.style.maskImage = `url("${url}")` })
      const tint = el('span.tint', { style: { backgroundColor: lit(colour?.rgb || '9BA19D') } })
      fill(b, el(`span.grey${colour?.trans ? '.clear' : ''}`, {}, tint, img))
    }, () => {})
    return b
  }
  show(src)
  return b
}
// a set's picture, shown from Rebrickable and not copied here; the only thing the page asks of another site
export function setPicture(n, big) {
  const b = el(`span.pic.setpic${big ? '.large' : ''}`), side = big ? 500 : 200
  const img = el('img', { src: `https://cdn.rebrickable.com/media/thumbs/sets/${encodeURIComponent(n.toLowerCase())}.jpg/${side}x${side}p.jpg`, alt: '', loading: 'lazy', decoding: 'async' })
  img.addEventListener('error', () => { b.classList.add('missing'); fill(b, icon('box')) })
  b.append(img)
  return b
}
// the three steps of using the site, each shown by the thing itself
export function how(reads) {
  const red = { id: 4, name: 'Red', rgb: 'C91A09' }, tell = (title, text, ...show) => el('li', {}, el('div.show', { 'aria-hidden': 'true' }, show), el('h3', {}, title), el('p.soft', {}, text))
  return el('ol.how3', {},
    tell(t('מצלמים או מתארים', 'Photograph or describe it'), t('תמונה על משטח חלק, המספר שמוטבע בחלק, או תיאור כמו "לבנה אדומה 2x4".', 'A photo on a plain surface, the number molded into it, or words like “red brick 2x4”.'), el('img.shot', { src: 'example.jpg', alt: '', loading: 'lazy' })),
    tell(t('בוחרים את החלק', 'Pick your part'), t('האתר מציג את החלקים הדומים ביותר, והדומה ביותר ראשון.', 'The site shows the parts that look most alike, closest first.'), el('span.trio', {}, picture('3001', red), picture('3002', red), picture('3003', red))),
    tell(t('מקבלים סט, עמוד וצעד', 'Get the set, page and step'), [t('רואים באילו סטים החלק נמצא. ב־', 'See every set it’s in. For '), reads, t(' סטים רואים גם את העמוד והצעד.', ' sets you also get the page and step.')], el('span.mini', {}, el('span.callout', {}, picture('3001', red), el('i', {}, '2x')), el('b', {}, '24'))))
}
// dark colours a little lighter, or the lines of the drawing are lost in them
function lit(rgb) {
  const v = [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16)), k = Math.max(0, .3 - (v[0] * .3 + v[1] * .6 + v[2] * .1) / 255)
  return `rgb(${v.map((x) => Math.round(x + (255 - x) * k)).join(' ')})`
}
const where = (sets, n) => (sets ? t(`${sets.length} הסטים שלך שאפשר לחפש בהם לפי תמונה`, `the ${sets.length} of your sets that photo search covers`) : t(`${n.toLocaleString('en-US')} החלקים הנפוצים ביותר`, `the ${n.toLocaleString('en-US')} most common parts`))

// ---------------------------------------------------------------- what photo.js asks, answered by search.js beside the page
let worker, next = 0
const waiting = new Map()
function ask(what, rest, move = []) {
  if (!worker) {
    worker = new Worker('search.js', { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (data.part !== undefined) { const s = document.querySelector('.look [role=status]'); if (s) s.textContent = t(`מוריד את זיהוי התמונות, פעם אחת בלבד: ${Math.round(data.part * 100)}%`, `Downloading photo recognition, this once only: ${Math.round(data.part * 100)}%`); return }
      const [ok, no] = waiting.get(data.n); waiting.delete(data.n); data.bad ? no(new Error(data.bad)) : ok(data.r)
    }
    worker.onerror = (e) => { console.error(e.message); for (const [, no] of waiting.values()) no(new Error('search.js')); waiting.clear(); worker = null }
  }
  return new Promise((ok, no) => { waiting.set(++next, [ok, no]); worker.postMessage({ n: next, what, ...rest }, move) })
}
const fail = (status, why) => { throw Object.assign(new Error(why), { status, why }) }

async function take(blob) {
  if (blob.size > 30_000_000) fail(413, 'too large')
  const img = await createImageBitmap(blob).catch(() => fail(415, 'not a photo'))
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k)
  if (Math.min(w, h) < 24) fail(415, 'too small')
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })
  c.width = w; c.height = h
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h)                   // a cut-out picture: on white
  x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h); img.close()
  const { data } = x.getImageData(0, 0, w, h), id = Date.now()
  await ask('take', { id, w, h, data: data.buffer }, [data.buffer])
  return { id, width: w, height: h }
}
const NEAR = 4                                                   // colours tried when the person has not chosen one
async function look(id, { set, frame, colour, any }) {
  const sets = await scope(set), s = await ask('see', { id, frame, known: await coloursIn(sets) }), all = await looks()
  if (s.gone) fail(404, 'no such photo')
  const near = s.colours, out = { frame: s.frame, found: s.found, colours: near.slice(0, 12), parts: [], left: 0, looked: sets?.length, where: where(sets, Math.min(all.common, all.families.length)) }
  if (!near.length) return out
  const tried = any ? near : colour !== null ? near.filter((c) => c.id === colour) : near.slice(0, NEAR), away = new Map(tried.map((c) => [c.id, c]))
  const some = await shapes(sets, any ? null : new Set(tried.map((c) => c.id))), list = (f) => [...f.colours.keys()].map((c) => away.get(c)).filter(Boolean).sort((a, b) => a.away - b.away)
  const best = new Map([...some].map(([k, f]) => [k, colour !== null && !any ? 0 : list(f)[0]?.away ?? 0])), low = Math.min(...best.values())
  const got = await ask('rank', { id, about: all, want: [...some.keys()].map((family) => ({ family, less: Math.min(.3, (best.get(family) - low) * .008) })) })
  if (got.gone) fail(404, 'no such photo')
  out.parts = got.slice(0, 12).map(([score, k]) => { const f = some.get(k); return { part: f.part, family: k, name: f.name, score, colours: list(f) } })
  return out
}
export async function api(path, body) {
  if (path === 'photo') return take(body)
  if (path.startsWith('photo/')) return look(Number(path.slice(6)), body)
  throw new Error(path)
}
