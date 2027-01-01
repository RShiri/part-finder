// The answer: this step, this page, and where on the page. The page itself is LEGO's: a drawing of ours stands for it, and a link opens the real one.
import { find, onPage, pdf, uses } from './data.js'
import { bare, colourName, dot, el, empty, en, fill, icon, later, lego, main, many, num, picture, place, setPicture } from './ui.js'

// the page as far as the site knows it: its parts boxes with our own drawings in them, the step numbers, and a ring round the part
function sketch(s, u, on) {
  const ratio = s.booklets[u.booklet - 1].ratio, p = (v) => `${(v * 100).toFixed(2)}%`, at = ([x0, y0, x1, y1]) => ({ left: p(x0), top: p(y0), width: p(x1 - x0), height: p(y1 - y0) })
  const px = .014, py = px * ratio, out = []
  for (const g of groups(on, ratio)) {
    const now = g.items.some((i) => i.now), [x0, y0, x1, y1] = [Math.max(.004, g.box[0] - px), Math.max(.004, g.box[1] - py), Math.min(.996, g.box[2] + px), Math.min(.996, g.box[3] + py)]
    out.push(el('span.callout', { 'data-now': now ? '' : null, style: at([x0, y0, x1, y1]) }))
    if (g.step && g.last) out.push(el('b.no', { 'data-now': now ? '' : null, style: { left: p(x0), top: p(Math.min(.93, y1 + py * .7)) } }, String(g.step)))
    for (const i of g.items) out.push(el('span.item', { 'data-now': now ? '' : null, style: at(i.box) }, picture(i.part, i.colour), el('i', {}, `${i.quantity}x`)))
  }
  for (const b of u.boxes) out.push(el('span.ring', { style: at([b[0] - px * .55, b[1] - py * .55, b[2] + px * .55, b[3] + py * .55]) }))
  out.push(el(`i.folio${u.page % 2 ? '.odd' : ''}`, {}, String(u.page)))
  const e = el('span.sheet.sketch', { 'aria-hidden': 'true' }, out)
  const paper = s.booklets[u.booklet - 1].paper || []
  for (let i = 0; i < paper.length && paper[i] <= u.page; i += 2) { e.style.backgroundColor = `#${paper[i + 1]}`; e.classList.toggle('night', dark(paper[i + 1])) }
  e.style.setProperty('--ratio', ratio)
  return e
}
const dark = (rgb) => [.3, .59, .11].reduce((n, k, i) => n + k * parseInt(rgb.slice(i * 2, i * 2 + 2), 16), 0) < 115
// parts of one step that lie close together share a box, as in the booklet
function groups(on, ratio) {
  const out = [], gap = .07
  for (const i of on) {
    const near = out.filter((g) => g.step === i.step && g.items.some(({ box: b }) => Math.max(b[0], i.box[0]) - Math.min(b[2], i.box[2]) < gap && Math.max(b[1], i.box[1]) - Math.min(b[3], i.box[3]) < gap * ratio))
    for (const g of near) out.splice(out.indexOf(g), 1)
    const items = [...near.flatMap((g) => g.items), i], side = (k, f) => f(...items.map((x) => x.box[k]))
    out.push({ step: i.step, items, box: [side(0, Math.min), side(1, Math.min), side(2, Math.max), side(3, Math.max)] })
  }
  for (const g of out) g.last = !out.some((o) => o !== g && o.step === g.step && o.box[3] > g.box[3])      // the number stands under the lowest
  return out
}
// the same step's box, large enough to know the parts by: each of the others leads to its own answer
function closeup(s, u, on) {
  const by = new Map()
  for (const i of on) if (i.step === u.step) { const k = `${i.part}|${i.colour.id}`, x = by.get(k); if (x) { x.quantity += i.quantity; x.now ||= i.now } else by.set(k, { ...i }) }
  const list = [...by.values()].sort((a, b) => b.now - a.now)
  return el('div.closeup', {}, el('h2', {}, u.step ? ['מה רואים בצעד ', num(u.step)] : 'מה רואים בעמוד'), el('ul', {}, list.map((i) => {
    const inside = [picture(i.part, i.colour), el('b.num', {}, `${i.quantity}x`)], words = `${i.name}, ${i.colour.he || i.colour.name}`
    return el('li', {}, i.now ? el('span.piece', { 'data-now': '', title: words, role: 'img', 'aria-label': `החלק שלך: ${words}` }, inside) : el('a.piece', { href: `#/part/${encodeURIComponent(i.part)}/${i.colour.id}/${s.set}`, title: words, 'aria-label': words }, inside))
  })))
}
function spot(u) {                                               // the same in words
  const b = u.boxes[0]
  if (!b) return ''
  const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, h = y < .36 ? 'בחלק העליון' : y > .64 ? 'בחלק התחתון' : 'באמצע הגובה', w = x < .36 ? 'בצד שמאל' : x > .64 ? 'בצד ימין' : 'במרכז הרוחב'
  return h === 'באמצע הגובה' && w === 'במרכז הרוחב' ? 'באמצע העמוד' : `${h}, ${w}`
}

const STEP = 50
export async function answerScreen(alive, part, colour, only) {
  const c = colour === 'any' || !Number.isInteger(Number(colour)) ? null : Number(colour), wait = setTimeout(() => { if (alive()) fill(main, el('div.center', { role: 'status' }, el('span.spin'), 'מחפש בכל הסטים')) }, 250)
  const d = await find(part, c, only).finally(() => clearTimeout(wait))
  if (!alive()) return
  const read = d.sets.filter((s) => s.places).length
  const back = el('button.quiet', { type: 'button', onclick: () => (history.length > 1 ? history.back() : (location.hash = '#/')) }, icon('back'), 'חזרה')
  const who = el('aside.who'), page = el('section.page', { 'aria-label': 'המקום בחוברת' }), head = el('h1', {}, en(d.part.name))
  let sel = d.sets[0], use = 0, shown = STEP, some = d.sets
  const list = el('ul.hits'), more = el('button.quiet', { type: 'button', onclick: () => { const at = shown; shown += STEP; hits(); list.children[at]?.querySelector('button').focus() } })
  const filter = d.sets.length > 12 ? el('input', { type: 'search', placeholder: 'מספר סט, שם או שנה', 'aria-label': 'סינון הסטים', autocomplete: 'off', spellcheck: 'false' }) : null
  filter?.addEventListener('input', later(() => { const q = filter.value.trim().toLowerCase(); some = d.sets.filter((s) => `${s.set} ${s.name} ${s.theme} ${s.year}`.toLowerCase().includes(q)); shown = STEP; hits() }, 120))
  fill(main, el('div.answer', {}, who, page))

  const side = () => {
    const tint = d.colour || (d.colours.length === 1 ? d.colours[0] : null)
    fill(who, back, el('div.chosen', {}, picture(sel?.rows[0].part || part, tint || d.colours[0]), el('div', {}, head, el('p.soft', {}, en(d.part.part), ' · ', tint ? [dot(tint), ' ', colourName(tint)] : 'כל הצבעים'))),
      d.sets.length ? el('h2', {}, only ? 'בסט הזה' : d.sets.length === 1 ? 'נמצא בסט אחד' : ['נמצא ב־', num(d.sets.length), ' סטים']) : null,
      d.sets.length > 1 && !only && read < d.sets.length ? el('p.soft', {}, read === 0 ? 'באף אחד מהם אין עדיין עמוד וצעד.' : read === 1 ? 'באחד מהם יש עמוד וצעד.' : ['ב־', num(read), ' מהם יש עמוד וצעד, והם ראשונים.']) : null,
      filter ? el('div.big.small.sift', {}, icon('search'), filter) : null, list, more)
    hits()
  }
  const hits = () => {
    more.hidden = some.length <= shown
    fill(more, 'עוד סטים: ', num(some.length - shown))
    fill(list, some.length ? some.slice(0, shown).map((s) => el('li', {}, el('button.hit', { type: 'button', 'aria-current': s === sel ? 'true' : null, onclick: () => { sel = s; use = 0; list.querySelector('[aria-current]')?.removeAttribute('aria-current'); list.children[some.indexOf(s)]?.querySelector('button').setAttribute('aria-current', 'true'); show(); if (innerWidth <= 900) page.scrollIntoView({ block: 'start' }) } },
        setPicture(s.set), el('b', {}, num(bare(s.set))), en(s.name), el('span.soft', {}, s.places ? many(s.places, 'מקום אחד בחוברת', 'מקומות בחוברת') : s.booklets ? 'בלי עמוד בחוברת' : s.year, ' · ', s.quantity ? [num(s.quantity), ' בקופסה'] : 'רק כחלק רזרבי')))) : d.sets.length ? el('li.nothing', {}, 'אין סט כזה ברשימה') : '')
  }
  const show = async (focus) => {
    if (!sel) {
      fill(page, empty('החלק לא נמצא', only ? 'ייתכן שהוא בסט הזה בצבע אחר, או ששייך לסט אחר.' : 'ייתכן שהוא קיים רק בצבע אחר, או שהוא לא בסטים שבחרת.',
        c !== null ? el('a.button.main', { href: `#/part/${encodeURIComponent(part)}/any${only ? `/${only}` : ''}` }, 'לחפש בכל הצבעים') : null, only ? el('a.button', { href: `#/part/${encodeURIComponent(part)}/${colour}` }, 'לחפש בסטים האחרים') : el('a.button', { href: '#/sets' }, 'לבחור סטים אחרים')))
      return
    }
    const s = sel
    if (!s.booklets) {
      fill(page, el('div.empty', {}, setPicture(s.set, true), el('h2', {}, num(bare(s.set)), ' ', en(s.name)), el('p', {}, s.quantity === 1 ? 'בקופסה יש חלק אחד כזה. ' : s.quantity ? ['בקופסה יש ', num(s.quantity), ' חלקים כאלה. '] : 'בקופסה יש ממנו רק חלק רזרבי. ', 'החוברת של הסט הזה עוד לא נקראה, ולכן אין עדיין מספר עמוד.'),
        el('div.row', {}, el('a.button.main', { href: lego(s.set), target: '_blank', rel: 'noreferrer' }, icon('out'), 'החוברת ב־LEGO.com'), el('a.button', { href: `#/set/${s.set}` }, icon('box'), 'כל החלקים בסט'), only ? el('a.button', { href: `#/part/${encodeURIComponent(part)}/${colour}` }, 'הסטים האחרים עם החלק') : null),
        s.year < 1996 ? el('p.soft', {}, 'לסטים ישנים כאלה לא תמיד יש חוברת באתר של LEGO.') : null))
      return
    }
    if (!s.uses) {
      const slow = setTimeout(() => { if (alive() && sel === s) fill(page, el('div.center', { role: 'status' }, el('span.spin'), 'פותח את העמודים')) }, 200)
      try { s.uses = await uses(s) } catch {
        if (alive() && sel === s) fill(page, empty('העמודים לא נטענו', 'כדאי לבדוק את החיבור לאינטרנט.', el('button.main', { type: 'button', onclick: () => show() }, 'לנסות שוב')))
        return
      } finally { clearTimeout(slow) }
      if (!alive() || sel !== s) return
    }
    const u = s.uses[use]
    if (!u) {
      fill(page, empty('החלק שייך לסט, אבל לא מצאתי אותו בשלבי הבנייה', s.quantity ? 'לרוב אלה חלקים של דמויות, מדבקות או כלים, שהחוברת לא מסמנת בתיבת החלקים של הצעד.' : 'בקופסה יש ממנו רק חלק רזרבי, שלא משתמשים בו בבנייה.',
        el('a.button', { href: pdf(s, { booklet: 1, page: 1 }), target: '_blank', rel: 'noreferrer' }, icon('out'), 'לפתוח את החוברת ב־LEGO.com')))
      return
    }
    const turn = (k) => { use = k; show(k) }, many2 = s.booklets.length > 1, at = spot(u), b = s.booklets[u.booklet - 1]
    const note = s.over ? 'החוברת מציגה את החלק יותר פעמים ממה שיש בקופסה, ולכן ייתכן שבחלק מהעמודים מדובר בחלק דומה.' : !u.sure ? 'ההתאמה בעמוד הזה לא ודאית. כדאי להשוות לחלק שביד.' : s.short ? 'ייתכן שיש עוד עמודים עם החלק הזה, שהקריאה פספסה.' : ''
    const on = onPage(s, u)
    fill(page, el('div.stage.live', {}, el('div.tell', {},
      el('div.stepno', {}, el('span', {}, u.step ? 'צעד' : 'עמוד'), el('strong.num', {}, String(u.step || u.page))),
      el('p.facts', {}, u.step ? el('b', {}, 'עמוד ', num(u.page)) : null, many2 ? el('b', {}, 'חוברת ', num(u.booklet)) : null, u.model ? el('b', {}, 'דגם ', num(u.model)) : null,
        at ? el('span', {}, at) : null, el('span', {}, u.quantity === 1 ? 'חלק אחד כאן' : [num(u.quantity), ' חלקים כאן']), !d.colour && u.colour ? el('span', {}, dot(u.colour), ' ', colourName(u.colour)) : null),
      el('div.openit', {}, el('a.button.main', { href: pdf(s, u), target: '_blank', rel: 'noreferrer' }, icon('out'), el('span', {}, 'לפתוח את עמוד ', num(u.page))),
        el('p.soft', {}, 'החוברת הרשמית באתר LEGO.com. הקובץ שוקל ', num(Math.round(b.bytes / 1e6)), ' מגה. אם הוא נפתח בהתחלה, מדפדפים לעמוד ', num(u.page), '.')),
      s.uses.length > 1 ? el('div.turn', {}, el('button', { type: 'button', disabled: use === 0, 'aria-label': 'המקום הקודם', onclick: () => turn(use - 1) }, icon('prev')), el('span', { role: 'status' }, 'מקום ', num(use + 1), ' מתוך ', num(s.uses.length)),
        el('button', { type: 'button', disabled: use === s.uses.length - 1, 'aria-label': 'המקום הבא', onclick: () => turn(use + 1) }, icon('next'))) : null,
      note ? el('p.note', {}, icon('warn'), note) : null),
    u.boxes.length ? el('figure', {}, closeup(s, u, on), sketch(s, u, on), el('figcaption.soft', {}, 'כך בערך נראה עמוד ', num(u.page), '. זה שרטוט של האתר: תיבות החלקים במקומן, בלי ציור הדגם.')) : null),
    s.uses.length > 1 ? el('div.strip', { role: 'group', 'aria-label': 'כל המקומות בחוברת' }, s.uses.map((x, i) => el('button', { type: 'button', 'aria-current': i === use ? 'true' : null,
      'aria-label': `${x.step ? `צעד ${x.step}, ` : ''}עמוד ${x.page}${many2 ? `, חוברת ${x.booklet}` : ''}`, onclick: () => turn(i) }, el('b.num', {}, x.step ? String(x.step) : '–'), el('span', {}, many2 ? ['חוברת ', num(x.booklet), ', '] : null, 'עמ׳ ', num(x.page))))) : '')
    if (focus !== undefined) { const t = page.querySelector('.strip [aria-current]'); t?.scrollIntoView({ block: 'nearest', inline: 'center' }); t?.focus({ preventScroll: true }) }
  }
  side(); show(); place(head, d.part.name)
  const keys = (e) => {                                          // the page turns the way the eye goes: left is onwards
    if (!alive()) { removeEventListener('keydown', keys); return }
    if (e.target.matches('input, textarea') || e.ctrlKey || e.altKey || e.metaKey || !sel?.uses) return
    const k = use + (e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0)
    if (k !== use && sel.uses[k]) { use = k; show(k) }
  }
  addEventListener('keydown', keys)
}
