// The first screen, the list of sets, and one set.
import { about, all, catalogue, findParts, load, mine, own, ownAll, search, warm } from './data.js'
import { bare, colourName, dot, el, empty, en, fill, icon, later, lego, main, many, num, picture, place, setPicture, toast } from './ui.js'
import { importWindow } from './import.js'
import { mat } from './photo.js'

const SEEN = 'part-finder.seen'
const seen = { read() { try { return JSON.parse(localStorage.getItem(SEEN)) || [] } catch { return [] } },
  add(x) { try { localStorage.setItem(SEEN, JSON.stringify([x, ...this.read().filter((y) => y.href !== x.href)].slice(0, 6))) } catch { /* only a convenience */ } } }
const href = (part, c, set) => `#/part/${encodeURIComponent(part)}/${c && c.id >= 0 ? c.id : 'any'}${set ? `/${set}` : ''}`

const TINTS = 9                                                  // colours shown before asking for the rest
function finder(out, rest) {
  const input = el('input', { type: 'search', placeholder: 'למשל: 3001, או לבנה אדומה 2x4', 'aria-label': 'מספר החלק או תיאור שלו', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', onfocus: warm })
  let turn = 0
  const run = async () => {
    const q = input.value.trim(), me = ++turn
    rest.hidden = !!q
    if (!q) { fill(out); return }
    const slow = setTimeout(() => { if (me === turn) fill(out, el('p.soft', { role: 'status' }, 'טוען את רשימת החלקים של כל הסטים, פעם אחת בלבד.')) }, 250)
    let hits
    try { hits = await search(q) } catch (e) { console.error(e); if (me === turn) fill(out, empty('החיפוש לא הצליח', 'ייתכן שהחיבור לאינטרנט נקטע.', el('button', { type: 'button', onclick: run }, 'לנסות שוב'))); return } finally { clearTimeout(slow) }
    if (me !== turn) return
    const way = (h, c, ...kids) => { const to = href(c ? c.part : h.part, c); return el('a.chip', { href: to, onclick: () => seen.add({ href: to, name: h.name, part: h.part, colour: c }) }, kids) }
    const chips = (h) => {
      const one = (c) => way(h, c, dot(c), colourName(c)), box = el('div.chips', {}, h.colours.length > 1 ? way(h, null, 'כל הצבעים') : null, h.colours.slice(0, TINTS).map(one))
      if (h.colours.length > TINTS) box.append(el('button.chip.more', { type: 'button', onclick: (e) => { const all = h.colours.slice(TINTS).map(one); e.target.replaceWith(...all); all[0].focus() } }, `עוד ${h.colours.length - TINTS} צבעים`))
      return box
    }
    fill(out, hits.length ? el('p.soft', { role: 'status' }, many(hits.length, 'חלק אחד מתאים', hits.length === 40 ? 'החלקים הראשונים שמתאימים' : 'חלקים מתאימים'), '. בוחרים צבע:') : '',
      hits.length ? el('ul.found', {}, hits.map((h) => el('li', {}, picture(h.colours[0].part, h.colours[0]),
        el('div', {}, el('h3', {}, en(h.name), ' ', el('span.soft', {}, en(h.part))), chips(h)))))
        : empty(mine().length ? 'אין חלק כזה בסטים שבחרת' : 'לא נמצא חלק כזה', 'כדאי לנסות תיאור קצר יותר, למשל "פלטה 2x4", או רק את המספר שמוטבע בתוך החלק.', mine().length ? el('a.button', { href: '#/sets' }, 'לבחור סטים אחרים') : null))
  }
  input.addEventListener('input', later(run, 150))
  return input
}

const line = (s) => el('a', { href: `#/set/${s.set}` }, setPicture(s.set), el('b', {}, num(bare(s.set))), el('span.name', {}, en(s.name)), el('span.soft', {}, s.year, ' · ', num(s.pieces), ' חלקים', s.booklets ? el('span.read', {}, ' · עם עמודים וצעדים') : null))

export function homeScreen() {
  const out = el('div.stack'), rest = el('div.stack.rest'), head = el('h1', {}, 'מצאת חלק על הרצפה? כאן מגלים מאיזה סט הוא, ואיפה הוא נכנס בחוברת.')
  const old = seen.read(), total = about().world.sets, chosen = mine().length, touch = matchMedia('(pointer: coarse)').matches
  const box = mat(null, touch ? 'לצלם את החלק' : null, el('button.onmat', { type: 'button', onclick: async (e) => {
    const b = e.target; b.disabled = true
    try { const r = await fetch('example.jpg'); await box.put(new File([await r.blob()], 'example.jpg', { type: 'image/jpeg' })) } catch { toast('התמונה לדוגמה לא נטענה. אפשר לנסות שוב.') }
    b.disabled = false
  } }, 'לנסות עם תמונה לדוגמה'))
  const input = finder(out, rest)
  rest.append(el('div.or', {},
    el('section', {}, el('h2', {}, 'יודעים מאיזה סט החלק?'), el('p.soft', {}, 'בוחרים סט ורואים את כל החלקים שלו. באלה יש גם עמודים וצעדים:'), el('ul.sets.short', {}, all().slice(-5).map((s) => el('li.set', {}, line(s)))), el('a.quiet', { href: '#/sets' }, icon('box'), 'כל ', num(total), ' הסטים')),
    old.length ? el('section', {}, el('h2', {}, 'חיפושים אחרונים'), el('ul.recent', {}, old.map((x) => el('li', {}, el('a', { href: x.href }, picture(x.colour?.part || x.part, x.colour || undefined), el('span', {}, en(x.name), el('span.soft', {}, x.colour ? colourName(x.colour) : 'כל הצבעים')))))))
      : el('section', {}, el('h2', {}, 'איך זה עובד'), el('ol.how', {}, el('li', {}, 'מצלמים את החלק, או כותבים מספר או תיאור.'), el('li', {}, 'בוחרים אותו מבין החלקים הדומים.'), el('li', {}, el('span', {}, 'רואים באילו סטים הוא נמצא. ב־', num(all().length), ' סטים רואים גם את הצעד והעמוד.'))))))
  fill(main, el('div.home', {}, el('header', {}, head, el('p.soft', {}, chosen ? chosen === 1 ? 'מחפש רק בסט אחד שבחרת' : ['מחפש רק ב־', num(chosen), ' הסטים שבחרת'] : ['מחפש ב־', num(total), ' סטים'], ' · ', el('a', { href: '#/sets' }, chosen ? 'לשנות' : 'לבחור רק את הסטים שלי'))),
    el('div.ways', {}, box, el('section.words', {}, el('h2', {}, 'או לפי מספר או תיאור'), el('div.big', {}, icon('search'), input), el('p.soft', {}, 'ברוב החלקים מוטבע מספר קטן, בצד הפנימי או מתחת.'))), out, rest))
  place(head)
}

// ---------------------------------------------------------------- every set; mine are the ones I press
const STEP = 60
export async function setsScreen(alive) {
  const { list } = await catalogue()
  if (!alive()) return
  const head = el('h1', {}, 'כל הסטים'), rows = el('ul.sets'), none = el('div', { hidden: true }), sum = el('p.soft', { role: 'status' }), more = el('button', { type: 'button', onclick: () => { const at = shown; shown += STEP; paint(at) } })
  const input = el('input', { type: 'search', placeholder: 'מספר הסט או שם באנגלית', 'aria-label': 'חיפוש סט', autocomplete: 'off', spellcheck: 'false' })
  const text = list.map((s) => `${s.set} ${s.name} ${s.theme} ${s.year}`.toLowerCase())
  const say = () => { const n = mine().length; fill(sum, n ? ['החיפוש לפי מספר או תיאור נעשה רק ב', n === 1 ? 'סט אחד שבחרת' : ['־', num(n), ' הסטים שבחרת'], '. ', el('button.link', { type: 'button', onclick: () => { const old = mine(); ownAll([]); show(); say(); toast('הסימון נוקה.', () => { ownAll(old); show(); say() }) } }, 'לחפש שוב בכולם')]
    : [num(list.length), ' סטים. מסמנים את הסטים שיש בבית, והחיפוש נעשה רק בהם. בלי סימון מחפשים בכולם.']) }
  let some = [], shown = STEP
  const row = (s, have) => {
    const b = el('button.have', { type: 'button', 'aria-pressed': String(have.has(s.set)), 'aria-label': `יש לי את ${bare(s.set)}`, onclick: () => {
      const yes = b.getAttribute('aria-pressed') !== 'true'
      if (!own(s.set, yes)) { toast('הדפדפן לא מאפשר לשמור את הבחירה.'); return }
      b.setAttribute('aria-pressed', String(yes)); fill(b, icon(yes ? 'check' : 'plus'), 'יש לי'); say()
    } }, icon(have.has(s.set) ? 'check' : 'plus'), 'יש לי')
    return el('li.set', {}, line(s), b)
  }
  const paint = (from = 0) => {
    const have = new Set(mine()), now = some.slice(from, shown).map((s) => row(s, have))
    if (from) { rows.append(...now); now[0]?.querySelector('a').focus() } else fill(rows, now)
    more.hidden = some.length <= shown
    fill(more, 'להראות עוד. נשארו ', num(some.length - shown))
  }
  const show = () => {
    const q = input.value.trim().toLowerCase(), have = new Set(mine())
    const rank = (s) => (q && s.set.startsWith(q) ? (bare(s.set) === q ? 0 : 1) : have.has(s.set) ? 2 : s.booklets ? 3 : 4)
    some = list.filter((_, i) => text[i].includes(q)).map((s) => [rank(s), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
    shown = STEP
    none.hidden = !!some.length
    fill(none, empty('לא נמצא סט כזה', 'אפשר לחפש לפי מספר הסט, השם באנגלית, הנושא או השנה.', /^\d{3,7}(-\d)?$/.test(q) ? el('a.button', { href: lego(q), target: '_blank', rel: 'noreferrer' }, icon('out'), 'לחפש אותו ב־LEGO.com') : null))
    paint()
  }
  input.addEventListener('input', later(show, 80))
  fill(main, el('div.mine', {}, el('header', {}, head, sum), el('div.filter', {}, el('div.big.small', {}, icon('search'), input), el('button', { type: 'button', onclick: () => importWindow(() => { say(); show() }) }, icon('file'), 'להעלות תיק ב־XML')), none, rows, more))
  say(); show(); place(head, 'הסטים')
}

// ---------------------------------------------------------------- one set
export async function setScreen(alive, n) {
  const wait = setTimeout(() => { if (alive()) fill(main, el('div.center', { role: 'status' }, el('span.spin'), 'טוען את החלקים של הסט')) }, 250)
  const s = await load(n).finally(() => clearTimeout(wait))
  if (!alive()) return
  if (!s) { document.title = 'הסט לא נמצא · מאיפה החלק?'; fill(main, empty('אין סט עם המספר הזה', 'כדאי לבדוק את המספר שעל הקופסה או על החוברת.', el('a.button.main', { href: '#/sets' }, 'לכל הסטים'))); return }
  const head = el('h1', {}, num(bare(s.set)), ' ', en(s.name)), grid = el('ul.parts'), total = el('p.soft', { role: 'status' })
  const input = el('input', { type: 'search', placeholder: 'סינון: 2x4, פלטה שחורה, 3020', 'aria-label': 'סינון החלקים בסט', autocomplete: 'off', spellcheck: 'false' })
  const show = () => {
    const q = input.value.trim(), ok = q && new Map(findParts(q, [s], 9999).map((h) => [h.family, new Set(h.colours.map((c) => c.name))]))
    const rows = ok ? s.parts.filter((p) => ok.get(p.family)?.has(p.colour.name)) : s.parts
    fill(total, rows.length === s.parts.length ? many(rows.length, 'סוג חלק אחד', 'סוגי חלקים') : [num(rows.length), ' מתוך ', num(s.parts.length), ' סוגי חלקים'])
    fill(grid, rows.map((p) => { const to = href(p.part, p.colour, s.set); return el('li', {}, el('a.part', { href: to, onclick: () => seen.add({ href: to, name: p.name, part: p.part, colour: p.colour }) }, picture(p.part, p.colour), el('b.num', {}, `${p.quantity || p.spare}×`), el('span', {}, en(p.name)), el('span.soft', {}, colourName(p.colour)))) }),
      rows.length ? null : el('li.nothing', {}, s.parts.length ? 'אין חלק כזה בסט. כדאי לנסות תיאור קצר יותר.' : 'אין רשימת חלקים לסט הזה.'))
  }
  input.addEventListener('input', later(show, 150))
  fill(main, el('div.oneset', {}, el('div.about', {}, setPicture(s.set, true), el('header', {}, head, el('p.soft', {}, en(s.theme), ' · ', s.year, ' · ', num(s.pieces), ' חלקים'),
    s.booklets ? null : el('p', {}, 'החוברת של הסט הזה עוד לא נקראה, ולכן אין כאן מספרי עמודים וצעדים.'),
    el('div.row', {}, el(`a${s.booklets ? '.quiet' : '.button'}`, { href: lego(s.set), target: '_blank', rel: 'noreferrer' }, icon('out'), 'החוברת ב־LEGO.com')))),
    s.booklets ? el('details.byphoto', {}, el('summary', {}, icon('camera'), 'לחפש בסט הזה לפי תמונה'), mat(s.set)) : null, el('div.filter', {}, el('div.big', {}, icon('search'), input), total), grid))
  show(); place(head, bare(s.set))
}
