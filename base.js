// Small tools that every screen uses.
export const main = document.getElementById('main')

// every text in both languages, side by side; the page's own language picks one
export const hebrew = document.documentElement.lang === 'he'
export const t = (he, en) => (hebrew ? he : en)

export function el(tag, props = {}, ...kids) {
  const [name, ...classes] = tag.split('.')
  const e = document.createElement(name || 'div')
  if (classes.length) e.className = classes.join(' ')
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'style') Object.assign(e.style, v)
    else e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...kids.flat(4).filter((x) => x !== null && x !== undefined && x !== false && x !== ''))
  return e
}
// what is inside an element, all over again
export function fill(e, ...kids) { e.replaceChildren(...kids.flat(4).filter((x) => x !== null && x !== undefined && x !== false && x !== '')) }
export const num = (x) => el('bdi.num', {}, typeof x === 'number' ? x.toLocaleString('en-US') : String(x))
export const en = (x) => el('bdi.en', { lang: 'en', dir: 'ltr' }, x)
export const bare = (n) => n.replace(/-1$/, '')
export const many = (n, one, more) => (n === 1 ? one : [num(n), ' ', more])

const ICONS = {
  camera: 'M4 8h3l1.500-2.500h7L17 8h3a1 1 0 0 1 1 1v9.500a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.800 3.800 0 1 0 0-7.600 3.800 3.800 0 0 0 0 7.600z',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 21 21', check: 'm4.500 12.500 5 5 10-11', x: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14', back: 'M5 12h14M13 6l6 6-6 6', next: 'm15 5-7 7 7 7', prev: 'm9 5 7 7-7 7', zoom: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500 21 21M10.500 7.800v5.400M7.800 10.500h5.400',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6', warn: 'M12 4 2.800 20h18.400zM12 10v4.500M12 17.300v.2', out: 'M9 5H5v14h14v-4M13 5h6v6M19 5l-9 9', box: 'm12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
}
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', ['back', 'next', 'prev'].includes(name) ? 'icon way' : 'icon'); s.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', ICONS[name]); s.append(p)
  return s
}

// ---------------------------------------------------------------- the server
export async function api(path, body, method) {
  for (let i = 0; ; i++) {
    const r = await fetch(`/api/${path}`, body === undefined ? { method: method || 'GET' }
      : body instanceof Blob ? { method: 'POST', body }
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (r.ok) return r.json()
    const why = await r.json().then((d) => d.detail, () => '')
    if (r.status === 503 && why === 'preparing' && i < 180) {       // the catalogue is made once, at the very first start
      if (!i) fill(main, el('div.center', { role: 'status' }, el('span.spin'), el('h1', {}, 'מכין את רשימת הסטים והחלקים'),
        el('p.soft', {}, 'זה קורה רק בפעם הראשונה ולוקח פחות מדקה.')))
      await new Promise((ok) => setTimeout(ok, 1000)); continue
    }
    throw Object.assign(new Error(path), { status: r.status, why })
  }
}
export const later = (f, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms) } }
export const go = (h) => { if (location.hash === h) dispatchEvent(new Event('hashchange')); else location.hash = h }

// ---------------------------------------------------------------- a short word at the bottom, with a way back
const box = document.getElementById('toast')
let gone
export function toast(text, undo) {
  clearTimeout(gone)
  fill(box, el('span', {}, text), undo ? el('button.quiet', { type: 'button', onclick: () => { box.hidden = true; undo() } }, t('ביטול', 'Undo')) : '')
  box.hidden = false
  gone = setTimeout(() => { box.hidden = true }, undo ? 9000 : 4500)
}

// ---------------------------------------------------------------- pieces of a screen
export const colourWord = (c) => (hebrew && c.he) || (c.id < 0 || c.name.startsWith('[') ? t(c.name, 'No color') : c.name)
export const colourName = (c) => (hebrew && c.he ? c.he : en(colourWord(c)))
export const dot = (c) => el(`span.dot${c.trans ? '.clear' : ''}`, { style: { backgroundColor: `#${c.rgb}` } })
export function picture(part, colour, set, element) {
  const b = el('span.pic')
  const q = set && element ? `?set=${set}&element=${element}` : ''
  const img = el('img', { src: `/pictures/part/${encodeURIComponent(part)}/${colour?.id ?? 71}.png${q}`, alt: '', loading: 'lazy' })
  img.addEventListener('error', () => fill(b, el('span.none', { style: { backgroundColor: `#${colour?.rgb || '9BA19D'}` } })))
  b.append(img)
  return b
}
export const WHY = {
  'no-manual': 'ב־LEGO.com אין חוברת להורדה לסט הזה, ולכן אי אפשר למפות אותו.',
  network: 'ההורדה מ־LEGO.com לא הצליחה. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב.',
  unreadable: 'החוברת ירדה, אבל לא הצלחתי לקרוא ממנה את החלקים.',
  other: 'במחשב כבר יש חוברת של גרסה אחרת עם אותו מספר סט.',
  disk: 'נשאר מעט מקום פנוי בדיסק, ולכן עצרתי את המיפוי.',
}
const STATE = { mapped: 'ממופה', reading: 'נקרא עכשיו', waiting: 'בתור', failed: 'לא מופה', none: 'עוד לא מופה' }
export const state = (s) => el(`span.state.${s}`, {}, STATE[s])
export const lego = (n) => `https://www.lego.com/en-us/service/buildinginstructions/${n.split('-')[0]}`
export const seconds = (s) => (s < 50 ? `כ־${Math.max(5, Math.round(s / 5) * 5)} שניות` : s < 90 ? 'כדקה' : s < 3300 ? `כ־${Math.round(s / 60)} דקות` : s < 5400 ? 'כשעה' : `כ־${Math.round(s / 3600)} שעות`)
export const empty = (title, text, ...more) => el('div.empty', {}, el('h2', {}, title), el('p', {}, text), more.length ? el('div.row', {}, more) : null)
export const waitingFor = (n, kind) => el('div.skeletons', { 'aria-hidden': 'true' }, Array.from({ length: n }, () => el(`span.skeleton.${kind}`)))

export function place(heading, title) {                          // a new screen: its name to the window and to a screen reader
  const site = t('מאיפה החלק?', 'Part Finder')
  document.title = title ? `${title} · ${site}` : site
  heading.tabIndex = -1
  heading.focus({ preventScroll: true })
}
