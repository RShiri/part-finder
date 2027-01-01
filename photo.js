// A photo of a part: cut out, its colour read, and the parts that look most like it. The photo never leaves this computer.
import { api, colourName, dot, el, empty, en, fill, go, icon, main, many, num, picture, place, waitingFor } from './ui.js'

let held = null                                                 // the photo being looked at: {id, src, scope, ...}
const BAD = { 413: 'הקובץ גדול מדי. אפשר עד 30 מגה־בייט.', 415: 'זה לא קובץ תמונה שאפשר לקרוא. מתאימים JPG, PNG ו־WebP.' }

export async function take(file, scope) {
  if (!file) return
  const r = await api('photo', file)
  if (held) URL.revokeObjectURL(held.src)
  held = { id: r.id, src: URL.createObjectURL(file), scope: scope || null, frame: null, colour: null, any: false, ratio: r.width / r.height }
  go('#/photo')
}
export const badPhoto = (e) => BAD[e.status] || 'לא הצלחתי לפתוח את התמונה. אפשר לנסות שוב.'

// The mat: the place a photo is put on. `scope`: one set, or null for all of mine.
export function mat(scope, text, more) {
  const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', hidden: true })
  const said = el('p.said', { role: 'alert' })
  const put = async (f) => {
    said.textContent = ''; box.classList.add('busy')
    try { await take(f, scope) } catch (e) { said.textContent = badPhoto(e) } finally { box.classList.remove('busy'); file.value = '' }
  }
  file.addEventListener('change', () => put(file.files[0]))
  const box = el('div.mat', {}, el('div.target', {}, el('div.ghost', { 'aria-hidden': 'true' }), el('div.ask', {}, el('strong', {}, text || 'לגרור לכאן תמונה של החלק'),
    el('p', {}, `חלק אחד, על משטח חלק בצבע שונה ממנו.${matchMedia('(pointer: coarse)').matches ? '' : ' אפשר גם להדביק עם Ctrl+V.'}`),
    el('div.row', {}, el('button.main', { type: 'button', onclick: () => file.click() }, icon('camera'), 'לבחור תמונה'), more), said)), file)
  let deep = 0
  box.addEventListener('dragenter', (e) => { e.preventDefault(); deep++; box.classList.add('over') })
  box.addEventListener('dragover', (e) => e.preventDefault())
  box.addEventListener('dragleave', () => { if (--deep <= 0) { deep = 0; box.classList.remove('over') } })
  box.addEventListener('drop', (e) => { e.preventDefault(); deep = 0; box.classList.remove('over'); put(e.dataTransfer.files[0]) })
  const paste = (e) => {
    if (!box.isConnected) { removeEventListener('paste', paste); return }
    const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'))
    if (f) { e.preventDefault(); put(f) }
  }
  addEventListener('paste', paste)
  box.put = put
  return box
}

export async function photoScreen(alive) {
  if (!held) { location.replace('#/'); return }
  const p = held
  const head = el('h1', {}, 'איזה מהם החלק שלך?')
  const photo = el('div.photo', {}, el('img', { src: p.src, alt: 'התמונה שהעלית' }))
  const chips = el('div.chips', { role: 'group', 'aria-label': 'צבע החלק' }), out = el('div.stack'), tip = el('p.soft'), sub = el('p.soft', { role: 'status' })
  const backTo = p.scope ? `#/set/${p.scope}` : '#/'
  fill(main, el('div.look', {},
    el('aside.stack', {}, el('a.quiet', { href: backTo }, icon('back'), 'תמונה אחרת'), photo, tip, el('h2', {}, 'הצבע'), chips),
    el('section.stack', {}, head, sub, out)))
  place(head, 'חיפוש לפי תמונה')

  // ------------------------------------------------ the frame around the part, moved by hand or with the arrows
  const frame = el('div.frame')
  let f = null
  const draw = () => { if (f) Object.assign(frame.style, { left: `${f[0] * 100}%`, top: `${f[1] * 100}%`, width: `${(f[2] - f[0]) * 100}%`, height: `${(f[3] - f[1]) * 100}%` }) }
  const clamp = () => { f = [Math.max(0, Math.min(f[0], f[2] - .04)), Math.max(0, Math.min(f[1], f[3] - .04)), Math.min(1, Math.max(f[2], f[0] + .04)), Math.min(1, Math.max(f[3], f[1] + .04))]; draw() }
  const settled = () => { p.frame = f.map((v) => Math.round(v * 1e4) / 1e4); p.colour = null; look() }
  let wait
  for (const [name, x, y] of [['הפינה השמאלית העליונה', 0, 1], ['הפינה הימנית העליונה', 2, 1], ['הפינה השמאלית התחתונה', 0, 3], ['הפינה הימנית התחתונה', 2, 3]]) {
    const h = el('button.corner', { type: 'button', 'aria-label': `${name} של המסגרת, אפשר להזיז בחצים`, style: { [x ? 'right' : 'left']: '0', [y === 1 ? 'top' : 'bottom']: '0', transform: `translate(${x ? 50 : -50}%, ${y === 1 ? -50 : 50}%)` } })
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault(); h.setPointerCapture(e.pointerId)
      const r = photo.getBoundingClientRect()
      const move = (m) => { f[x] = (m.clientX - r.left) / r.width; f[y] = (m.clientY - r.top) / r.height; clamp() }
      h.addEventListener('pointermove', move)
      h.addEventListener('pointerup', () => { h.removeEventListener('pointermove', move); settled() }, { once: true })
    })
    h.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [x, -.01], ArrowRight: [x, .01], ArrowUp: [y, -.01], ArrowDown: [y, .01] }[e.key]
      if (!d) return
      e.preventDefault(); f[d[0]] += d[1]; clamp(); clearTimeout(wait); wait = setTimeout(settled, 700)
    })
    frame.append(h)
  }

  // ------------------------------------------------ the answers
  let asked = 0
  const look = async () => {
    const my = ++asked, now = () => alive() && my === asked
    fill(out, waitingFor(8, 'card')); sub.textContent = 'משווה את התמונה לחלקים…'
    let r, most = 0, early = false
    try {
      for (;;) {
        r = await api(`photo/${p.id}`, { set: p.scope, frame: p.frame, colour: p.colour, any: p.any, some: !early })
        if (!now()) return
        if (!r.left) break
        if (!early && r.parts.length) { early = true; paint(r) }   // what is ready is shown at once, the rest follows
        most = Math.max(most, r.left)
        fill(sub, early ? 'אלה מהחלקים שכבר מוכנים להשוואה. ' : '', 'בפעם הראשונה צריך להכין ציור של כל חלק בסטים. נשארו ', num(r.left), most > r.left ? [' מתוך ', num(most)] : null, '.')
      }
    } catch (e) {
      if (!now()) return
      sub.textContent = ''
      if (e.status === 404) { fill(out, empty('התמונה כבר לא בזיכרון', 'התוכנה נפתחה מחדש מאז. צריך להעלות את התמונה שוב.', el('a.button.main', { href: backTo }, 'להעלות שוב'))); return }
      fill(out, e.status === 503
        ? empty('חיפוש לפי תמונה לא זמין במחשב הזה', e.why === 'shapes' ? 'חסרה ספריית הצורות של LDraw. אפשר לחפש לפי מספר או תיאור.' : 'חסר קובץ זיהוי התמונות. אפשר לחפש לפי מספר או תיאור.', el('a.button.main', { href: '#/' }, 'לחיפוש לפי תיאור'))
        : empty('משהו השתבש', 'החיפוש לא הסתיים. אפשר לנסות שוב.', el('button.main', { type: 'button', onclick: look }, 'לנסות שוב')))
      return
    }
    paint(r)
  }
  const paint = (r) => {
    if (r.frame || !f) { f = r.frame || [.2, .2, .8, .8]; draw(); photo.append(frame) }
    tip.textContent = r.found ? 'המסגרת צריכה להקיף רק את החלק. אפשר לגרור את הפינות.' : 'לא זיהיתי לבד איפה החלק. כדאי לגרור את פינות המסגרת כך שתקיף רק אותו.'
    const chip = (text, on, f2) => el('button.chip', { type: 'button', 'aria-pressed': String(on), onclick: f2 }, text)
    fill(chips, chip('לפי התמונה', p.colour === null && !p.any, () => { p.colour = null; p.any = false; look() }),
      ...r.colours.slice(0, 7).map((c) => chip([dot(c), colourName(c)], p.colour === c.id, () => { p.colour = c.id; p.any = false; look() })),
      chip('כל צבע', p.any, () => { p.colour = null; p.any = true; look() }))
    if (!r.parts.length) {
      sub.textContent = ''
      fill(out, r.colours.length ? empty('אין חלק דומה בצבע הזה', 'אפשר לבחור צבע אחר, או לחפש בכל הצבעים.', el('button.main', { type: 'button', onclick: () => { p.colour = null; p.any = true; look() } }, 'בכל הצבעים'))
        : empty('לא הצלחתי להפריד את החלק מהרקע', 'כדאי לסמן אותו במסגרת, או לצלם שוב על משטח בצבע אחר.'))
      return
    }
    fill(sub, 'מהדומה ביותר והלאה, ', p.scope ? 'מתוך החלקים בסט הזה.' : ['מתוך ', r.where || many(r.looked, 'הסט שלי', 'הסטים שלי'), '.'])
    const open = (x, c) => `#/part/${encodeURIComponent(x.part)}/${c ? c.id : 'any'}${p.scope ? `/${p.scope}` : ''}`
    fill(out, el('ol.cards', {}, r.parts.map((x) => el('li', {}, el('a.card', { href: open(x, x.colours[0]) }, picture(x.part, x.colours[0]),
      el('b', {}, en(x.name)), el('span.soft', {}, en(x.part), ' · ', dot(x.colours[0]), ' ', colourName(x.colours[0]))),
    x.colours.length > 1 ? el('div.also', { role: 'group', 'aria-label': 'אותו חלק בצבע אחר' }, x.colours.slice(1, 5).map((c) => el('a', { href: open(x, c), title: c.he || c.name, 'aria-label': c.he || c.name }, dot(c)))) : null))),
    el('p.soft', {}, 'הוא לא כאן? ', el('a', { href: '#/' }, 'אפשר לחפש לפי המספר שעל החלק או לפי תיאור'), '.'))
  }
  look()
}
