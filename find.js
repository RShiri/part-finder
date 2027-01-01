// The first screen, the list of sets, and one set.
import { all, findParts, mine, own, scope, set as one } from './data.js'
import { bare, colourName, dot, el, empty, en, fill, icon, later, lego, main, many, num, picture, place, toast } from './ui.js'
import { mat } from './photo.js'

const SEEN = 'part-finder.seen'
const seen = { read() { try { return JSON.parse(localStorage.getItem(SEEN)) || [] } catch { return [] } },
  add(x) { try { localStorage.setItem(SEEN, JSON.stringify([x, ...this.read().filter((y) => y.href !== x.href)].slice(0, 6))) } catch { /* only a convenience */ } } }
const href = (part, c, set) => `#/part/${encodeURIComponent(part)}/${c && c.id >= 0 ? c.id : 'any'}${set ? `/${set}` : ''}`

function finder(out, rest) {
  const input = el('input', { type: 'search', placeholder: 'למשל: 3001, או לבנה אדומה 2x4', 'aria-label': 'מספר החלק או תיאור שלו', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search' })
  const search = () => {
    const q = input.value.trim()
    rest.hidden = !!q
    if (!q) { fill(out); return }
    const hits = findParts(q, scope()), way = (h, c, ...kids) => { const to = href(c ? c.part : h.part, c); return el('a.chip', { href: to, onclick: () => seen.add({ href: to, name: h.name, part: h.part, colour: c }) }, kids) }
    fill(out, hits.length ? el('p.soft', { role: 'status' }, many(hits.length, 'חלק אחד מתאים', hits.length === 40 ? 'החלקים הראשונים שמתאימים' : 'חלקים מתאימים'), '. בוחרים צבע:') : '',
      hits.length ? el('ul.found', {}, hits.map((h) => el('li', {}, picture(h.colours[0].part, h.colours[0]),
        el('div', {}, el('h3', {}, en(h.name), ' ', el('span.soft', {}, en(h.part))), el('div.chips', {}, h.colours.map((c) => way(h, c, dot(c), colourName(c))), h.colours.length > 1 ? way(h, null, 'כל הצבעים') : null)))))
        : empty(mine().length ? 'אין חלק כזה בסטים שבחרת' : 'אין חלק כזה בסטים שבאתר', 'כדאי לנסות תיאור קצר יותר, למשל "פלטה 2x4", או רק את המספר שמוטבע בתוך החלק.', mine().length ? el('a.button', { href: '#/sets' }, 'לבחור סטים אחרים') : null))
  }
  input.addEventListener('input', later(search, 150))
  return input
}

const line = (s) => el('a', { href: `#/set/${s.set}` }, el('b', {}, num(bare(s.set))), el('span.name', {}, en(s.name)), el('span.soft', {}, s.year, ' · ', num(s.pieces), ' חלקים'))

export function homeScreen() {
  const out = el('div.stack'), rest = el('div.stack.rest'), head = el('h1', {}, 'מצאת חלק על הרצפה? כאן מגלים באיזה סט, באיזה עמוד ובאיזה צעד הוא נכנס.')
  const old = seen.read(), here = scope(), chosen = mine().length, touch = matchMedia('(pointer: coarse)').matches
  const box = mat(null, touch ? 'לצלם את החלק' : null, el('button.onmat', { type: 'button', onclick: async (e) => {
    const b = e.target; b.disabled = true
    try { const r = await fetch('example.jpg'); await box.put(new File([await r.blob()], 'example.jpg', { type: 'image/jpeg' })) } catch { toast('התמונה לדוגמה לא נטענה. אפשר לנסות שוב.') }
    b.disabled = false
  } }, 'לנסות עם תמונה לדוגמה'))
  const input = finder(out, rest)
  rest.append(el('div.or', {},
    el('section', {}, el('h2', {}, 'יודעים מאיזה סט החלק?'), el('p.soft', {}, 'בוחרים סט ורואים את כל החלקים שלו.'), el('ul.sets.short', {}, here.slice(-5).map((s) => el('li.set', {}, line(s)))), el('a.quiet', { href: '#/sets' }, icon('box'), 'כל ', num(all().length), ' הסטים שבאתר')),
    old.length ? el('section', {}, el('h2', {}, 'חיפושים אחרונים'), el('ul.recent', {}, old.map((x) => el('li', {}, el('a', { href: x.href }, picture(x.colour?.part || x.part, x.colour || undefined), el('span', {}, en(x.name), el('span.soft', {}, x.colour ? colourName(x.colour) : 'כל הצבעים')))))))
      : el('section', {}, el('h2', {}, 'איך זה עובד'), el('ol.how', {}, el('li', {}, 'מצלמים את החלק, או כותבים מספר או תיאור.'), el('li', {}, 'בוחרים אותו מבין החלקים הדומים.'), el('li', {}, 'רואים את הצעד והעמוד, ופותחים את החוברת באתר של LEGO.')))))
  fill(main, el('div.home', {}, el('header', {}, head, el('p.soft', {}, chosen ? chosen === 1 ? 'מחפש רק בסט אחד שבחרת' : ['מחפש רק ב־', num(chosen), ' הסטים שבחרת'] : ['מחפש ב־', num(here.length), ' סטים'], ' · ', el('a', { href: '#/sets' }, chosen ? 'לשנות' : 'לבחור רק את הסטים שלי'))),
    el('div.ways', {}, box, el('section.words', {}, el('h2', {}, 'או לפי מספר או תיאור'), el('div.big', {}, icon('search'), input), el('p.soft', {}, 'ברוב החלקים מוטבע מספר קטן, בצד הפנימי או מתחת.'))), out, rest))
  place(head)
}

// ---------------------------------------------------------------- all the sets; mine are the ones I press
export function setsScreen() {
  const head = el('h1', {}, 'הסטים שבאתר'), list = el('ul.sets'), none = el('div', { hidden: true }), sum = el('p.soft', { role: 'status' })
  const input = el('input', { type: 'search', placeholder: 'מספר הסט או שם באנגלית', 'aria-label': 'חיפוש סט', autocomplete: 'off', spellcheck: 'false' })
  const say = () => { const n = mine().length; fill(sum, n ? ['החיפוש נעשה רק ב', n === 1 ? 'סט אחד שבחרת' : ['־', num(n), ' הסטים שבחרת'], '. ', el('button.link', { type: 'button', onclick: () => { for (const x of mine()) own(x, false); show(); say() } }, 'לחפש שוב בכולם')] : 'מסמנים את הסטים שיש בבית, והחיפוש נעשה רק בהם. בלי סימון מחפשים בכולם.') }
  const show = () => {
    const q = input.value.trim().toLowerCase(), have = new Set(mine()), some = all().filter((s) => `${s.set} ${s.name} ${s.theme} ${s.year}`.toLowerCase().includes(q))
    none.hidden = !!some.length
    fill(none, empty('הסט הזה עוד לא באתר', 'כרגע יש כאן רק סטים שהחוברת שלהם כבר נקראה.', /^\d{3,7}(-\d)?$/.test(q) ? el('a.button', { href: lego(q), target: '_blank', rel: 'noreferrer' }, icon('out'), 'החוברת שלו ב־LEGO.com') : null))
    fill(list, some.toReversed().map((s) => {
      const b = el('button.have', { type: 'button', 'aria-pressed': String(have.has(s.set)), 'aria-label': `יש לי את ${bare(s.set)}`, onclick: () => {
        const yes = b.getAttribute('aria-pressed') !== 'true'
        if (!own(s.set, yes)) { toast('הדפדפן לא מאפשר לשמור את הבחירה.'); return }
        b.setAttribute('aria-pressed', String(yes)); fill(b, icon(yes ? 'check' : 'plus'), 'יש לי'); say()
      } }, icon(have.has(s.set) ? 'check' : 'plus'), 'יש לי')
      return el('li.set', {}, line(s), b)
    }))
  }
  input.addEventListener('input', later(show, 80))
  fill(main, el('div.mine', {}, el('header', {}, head, sum), el('div.filter', {}, el('div.big.small', {}, icon('search'), input)), none, list))
  say(); show(); place(head, 'הסטים')
}

// ---------------------------------------------------------------- one set
export function setScreen(_alive, n) {
  const s = one(n)
  if (!s) { document.title = 'הסט לא נמצא · מאיפה החלק?'; fill(main, empty('הסט הזה עוד לא באתר', 'כרגע יש כאן רק סטים שהחוברת שלהם כבר נקראה.', el('a.button.main', { href: '#/sets' }, 'לכל הסטים שבאתר'))); return }
  const head = el('h1', {}, num(bare(s.set)), ' ', en(s.name)), grid = el('ul.parts'), total = el('p.soft', { role: 'status' })
  const input = el('input', { type: 'search', placeholder: 'סינון: 2x4, פלטה שחורה, 3020', 'aria-label': 'סינון החלקים בסט', autocomplete: 'off', spellcheck: 'false' })
  const show = () => {
    const q = input.value.trim(), ok = q && new Map(findParts(q, [s], 9999).map((h) => [h.family, new Set(h.colours.map((c) => c.name))]))
    const rows = ok ? s.parts.filter((p) => ok.get(p.family)?.has(p.colour.name)) : s.parts
    fill(total, rows.length === s.parts.length ? many(rows.length, 'סוג חלק אחד', 'סוגי חלקים') : [num(rows.length), ' מתוך ', num(s.parts.length), ' סוגי חלקים'])
    fill(grid, rows.map((p) => { const to = href(p.part, p.colour, s.set); return el('li', {}, el('a.part', { href: to, onclick: () => seen.add({ href: to, name: p.name, part: p.part, colour: p.colour }) }, picture(p.part, p.colour), el('b.num', {}, `${p.quantity || p.spare}×`), el('span', {}, en(p.name)), el('span.soft', {}, colourName(p.colour)))) }),
      rows.length ? null : el('li.nothing', {}, 'אין חלק כזה בסט. כדאי לנסות תיאור קצר יותר.'))
  }
  input.addEventListener('input', later(show, 150))
  fill(main, el('div.oneset', {}, el('header', {}, head, el('p.soft', {}, en(s.theme), ' · ', s.year, ' · ', num(s.pieces), ' חלקים'), el('div.row', {}, el('a.quiet', { href: lego(s.set), target: '_blank', rel: 'noreferrer' }, icon('out'), 'החוברת ב־LEGO.com'))),
    el('details.byphoto', {}, el('summary', {}, icon('camera'), 'לחפש בסט הזה לפי תמונה'), mat(s.set)), el('div.filter', {}, el('div.big', {}, icon('search'), input), total), grid))
  show(); place(head, bare(s.set))
}
