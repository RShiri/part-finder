// The first screen, the list of sets, and one set.
import { about, catalogue, findParts, learn, load, mine, own, ownAll, search, warm } from './data.js'
import { bare, colourName, dot, el, empty, en, fill, icon, later, lego, main, many, num, picture, place, setPicture, t, toast } from './ui.js'
import { importWindow } from './import.js'
import { mat } from './photo.js'

const SEEN = 'part-finder.seen'
const seen = { read() { try { return JSON.parse(localStorage.getItem(SEEN)) || [] } catch { return [] } },
  add(x) { try { localStorage.setItem(SEEN, JSON.stringify([x, ...this.read().filter((y) => y.href !== x.href)].slice(0, 6))) } catch { /* only a convenience */ } } }
const href = (part, c, set) => `#/part/${encodeURIComponent(part)}/${c && c.id >= 0 ? c.id : 'any'}${set ? `/${set}` : ''}`

const TINTS = 9                                                  // colours shown before asking for the rest
function finder(out, rest) {
  const input = el('input', { type: 'search', placeholder: t('למשל: 3001, או לבנה אדומה 2x4', 'e.g. 3001, or red brick 2x4'), 'aria-label': t('מספר החלק או תיאור שלו', 'Part number or description'), autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', onfocus: warm })
  let turn = 0
  const run = async () => {
    const q = input.value.trim(), me = ++turn
    rest.hidden = !!q
    if (!q) { fill(out); return }
    const slow = setTimeout(() => { if (me === turn) fill(out, el('p.soft', { role: 'status' }, t('טוען את רשימת החלקים של כל הסטים, פעם אחת בלבד.', 'Loading the parts of every set, this once only.'))) }, 250)
    let hits
    try { hits = await search(q) } catch (e) { console.error(e); if (me === turn) fill(out, empty(t('החיפוש לא הצליח', 'The search didn’t work'), t('ייתכן שהחיבור לאינטרנט נקטע.', 'Your internet connection may have dropped.'), el('button', { type: 'button', onclick: run }, t('לנסות שוב', 'Try again')))); return } finally { clearTimeout(slow) }
    if (me !== turn) return
    const way = (h, c, ...kids) => { const to = href(c ? c.part : h.part, c); return el('a.chip', { href: to, onclick: () => seen.add({ href: to, name: h.name, part: h.part, colour: c }) }, kids) }
    const chips = (h) => {
      const one = (c) => way(h, c, dot(c), colourName(c)), box = el('div.chips', {}, h.colours.length > 1 ? way(h, null, t('כל הצבעים', 'Any color')) : null, h.colours.slice(0, TINTS).map(one))
      if (h.colours.length > TINTS) box.append(el('button.chip.more', { type: 'button', onclick: (e) => { const all = h.colours.slice(TINTS).map(one); e.target.replaceWith(...all); all[0].focus() } }, t(`עוד ${h.colours.length - TINTS} צבעים`, `${h.colours.length - TINTS} more colors`)))
      return box
    }
    fill(out, hits.length ? el('p.soft', { role: 'status' }, many(hits.length, t('חלק אחד מתאים', 'One part matches'), hits.length === 40 ? t('החלקים הראשונים שמתאימים', 'best matches') : t('חלקים מתאימים', 'parts match')), t('. בוחרים צבע:', '. Pick a color:')) : '',
      hits.length ? el('ul.found', {}, hits.map((h) => el('li', {}, picture(h.colours[0].part, h.colours[0]),
        el('div', {}, el('h3', {}, en(h.name), ' ', el('span.soft', {}, en(h.part))), chips(h)))))
        : empty(mine().length ? t('אין חלק כזה בסטים שבחרת', 'No such part in the sets you picked') : t('לא נמצא חלק כזה', 'No such part found'), t('כדאי לנסות תיאור קצר יותר, למשל "פלטה 2x4", או רק את המספר שמוטבע בתוך החלק.', 'Try a shorter description, such as “plate 2x4”, or just the number molded into the part.'), mine().length ? el('a.button', { href: '#/sets' }, t('לבחור סטים אחרים', 'Pick other sets')) : null))
  }
  input.addEventListener('input', later(run, 150))
  return input
}

const line = (s) => el('a', { href: `#/set/${s.set}` }, setPicture(s.set), el('b', {}, num(bare(s.set))), el('span.name', {}, en(s.name)), el('span.soft', {}, s.year, ' · ', num(s.pieces), t(' חלקים', ' parts'), s.booklets ? el('span.read', {}, t(' · עם עמודים וצעדים', ' · with pages and steps')) : null))

export function homeScreen() {
  const out = el('div.stack'), rest = el('div.stack.rest'), head = el('h1', {}, t('מצאת חלק על הרצפה? כאן מגלים מאיזה סט הוא, ואיפה הוא נכנס בחוברת.', 'Found a part on the floor? See which set it’s from and the step it belongs to.'))
  const old = seen.read(), total = about().world.sets, chosen = mine().length, touch = matchMedia('(pointer: coarse)').matches
  const box = mat(null, touch ? t('לצלם את החלק', 'Take a photo of the part') : null, el('button.onmat', { type: 'button', onclick: async (e) => {
    const b = e.target; b.disabled = true
    try { const r = await fetch('example.jpg'); await box.put(new File([await r.blob()], 'example.jpg', { type: 'image/jpeg' })) } catch { toast(t('התמונה לדוגמה לא נטענה. אפשר לנסות שוב.', 'The sample photo didn’t load. Please try again.')) }
    b.disabled = false
  } }, t('לנסות עם תמונה לדוגמה', 'Try a sample photo')))
  const input = finder(out, rest)
  rest.append(el('div.or', {},
    el('section', {}, el('h2', {}, t('יודעים מאיזה סט החלק?', 'Know which set it’s from?')), el('p.soft', {}, t('בוחרים סט ורואים את כל החלקים שלו. באלה יש גם עמודים וצעדים:', 'Pick a set to see all its parts. These also have pages and steps:')), el('ul.sets.short', {}, about().latest.map((s) => el('li.set', {}, line(s)))), el('a.quiet', { href: '#/sets' }, icon('box'), el('span', {}, t('כל ', 'All '), num(total), t(' הסטים', ' sets')))),
    old.length ? el('section', {}, el('h2', {}, t('חיפושים אחרונים', 'Recent searches')), el('ul.recent', {}, old.map((x) => el('li', {}, el('a', { href: x.href }, picture(x.colour?.part || x.part, x.colour || undefined), el('span', {}, en(x.name), el('span.soft', {}, x.colour ? colourName(x.colour) : t('כל הצבעים', 'Any color'))))))))
      : el('section', {}, el('h2', {}, t('איך זה עובד', 'How it works')), el('ol.how', {}, el('li', {}, t('מצלמים את החלק, או כותבים מספר או תיאור.', 'Take a photo of the part, or type its number or a description.')), el('li', {}, t('בוחרים אותו מבין החלקים הדומים.', 'Pick it from the parts that look alike.')), el('li', {}, el('span', {}, t('רואים באילו סטים הוא נמצא. ב־', 'See which sets it’s in. For '), num(about().read), t(' סטים רואים גם את הצעד והעמוד.', ' sets you also get the step and page.')))))))
  fill(main, el('div.home', {}, el('header', {}, head, el('p.soft', {}, chosen ? chosen === 1 ? t('מחפש רק בסט אחד שבחרת', 'Searching only the one set you picked') : [t('מחפש רק ב־', 'Searching only the '), num(chosen), t(' הסטים שבחרת', ' sets you picked')] : [t('מחפש ב־', 'Searching '), num(total), t(' סטים', ' sets')], ' · ', el('a', { href: '#/sets' }, chosen ? t('לשנות', 'Change') : t('לבחור רק את הסטים שלי', 'Search only my sets')))),
    el('div.ways', {}, box, el('section.words', {}, el('h2', {}, t('או לפי מספר או תיאור', 'Or by number or description')), el('div.big', {}, icon('search'), input), el('p.soft', {}, t('ברוב החלקים מוטבע מספר קטן, בצד הפנימי או מתחת.', 'Most parts have a small number molded inside or underneath.')))), out, rest))
  place(head)
}

// ---------------------------------------------------------------- every set; mine are the ones I press
const STEP = 60
export async function setsScreen(alive) {
  const { list } = await catalogue()
  if (!alive()) return
  const head = el('h1', {}, t('כל הסטים', 'All sets')), rows = el('ul.sets'), none = el('div', { hidden: true }), sum = el('p.soft', { role: 'status' }), more = el('button', { type: 'button', onclick: () => { const at = shown; shown += STEP; paint(at) } })
  const input = el('input', { type: 'search', placeholder: t('מספר הסט או שם באנגלית', 'Set number or name'), 'aria-label': t('חיפוש סט', 'Find a set'), autocomplete: 'off', spellcheck: 'false' })
  const text = list.map((s) => `${s.set} ${s.name} ${s.theme} ${s.year}`.toLowerCase())
  const say = () => { const n = mine().length; fill(sum, n ? [t('החיפוש לפי מספר או תיאור נעשה רק ב', 'Searches by number or description look only in'), n === 1 ? t('סט אחד שבחרת', ' the one set you picked') : [t('־', ' the '), num(n), t(' הסטים שבחרת', ' sets you picked')], '. ', el('button.link', { type: 'button', onclick: () => { const old = mine(); ownAll([]); show(); say(); toast(t('הסימון נוקה.', 'Marks cleared.'), () => { ownAll(old); show(); say() }) } }, t('לחפש שוב בכולם', 'Search them all again'))]
    : [num(list.length), t(' סטים. מסמנים את הסטים שיש בבית, והחיפוש נעשה רק בהם. בלי סימון מחפשים בכולם.', ' sets. Mark the ones you own to search only those. With none marked, all are searched.')]) }
  let some = [], shown = STEP
  const row = (s, have) => {
    const b = el('button.have', { type: 'button', 'aria-pressed': String(have.has(s.set)), 'aria-label': t(`יש לי את ${bare(s.set)}`, `I own ${bare(s.set)}`), onclick: () => {
      const yes = b.getAttribute('aria-pressed') !== 'true'
      if (!own(s.set, yes)) { toast(t('הדפדפן לא מאפשר לשמור את הבחירה.', 'This browser doesn’t allow saving your choice.')); return }
      b.setAttribute('aria-pressed', String(yes)); fill(b, icon(yes ? 'check' : 'plus'), t('יש לי', 'I own it')); say()
    } }, icon(have.has(s.set) ? 'check' : 'plus'), t('יש לי', 'I own it'))
    return el('li.set', {}, line(s), b)
  }
  const paint = (from = 0) => {
    const have = new Set(mine()), now = some.slice(from, shown).map((s) => row(s, have))
    if (from) { rows.append(...now); now[0]?.querySelector('a').focus() } else fill(rows, now)
    more.hidden = some.length <= shown
    fill(more, t('להראות עוד. נשארו ', 'Show more. Left: '), num(some.length - shown))
  }
  const show = () => {
    const q = input.value.trim().toLowerCase(), have = new Set(mine())
    const rank = (s) => (q && s.set.startsWith(q) ? (bare(s.set) === q ? 0 : 1) : have.has(s.set) ? 2 : s.booklets ? 3 : 4)
    some = list.filter((_, i) => text[i].includes(q)).map((s) => [rank(s), s]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
    shown = STEP
    none.hidden = !!some.length
    fill(none, empty(t('לא נמצא סט כזה', 'No such set found'), t('אפשר לחפש לפי מספר הסט, השם באנגלית, הנושא או השנה.', 'Search by set number, name, theme or year.'), /^\d{3,7}(-\d)?$/.test(q) ? el('a.button', { href: lego(q), target: '_blank', rel: 'noreferrer' }, icon('out'), t('לחפש אותו ב־LEGO.com', 'Look for it on LEGO.com')) : null))
    paint()
  }
  input.addEventListener('input', later(show, 80))
  fill(main, el('div.mine', {}, el('header', {}, head, sum), el('div.filter', {}, el('div.big.small', {}, icon('search'), input), el('button', { type: 'button', onclick: () => importWindow(() => { say(); show() }) }, icon('file'), t('להעלות תיק ב־XML', 'Import a portfolio (XML)'))), none, rows, more))
  say(); show(); place(head, t('הסטים', 'Sets'))
}

// ---------------------------------------------------------------- one set
export async function setScreen(alive, n) {
  const wait = setTimeout(() => { if (alive()) fill(main, el('div.center', { role: 'status' }, el('span.spin'), t('טוען את החלקים של הסט', 'Loading the set’s parts'))) }, 250)
  const s = await load(n).finally(() => clearTimeout(wait))
  if (!alive()) return
  if (!s) { document.title = t('הסט לא נמצא · מאיפה החלק?', 'Set not found · Part Finder'); fill(main, empty(t('אין סט עם המספר הזה', 'There’s no set with this number'), t('כדאי לבדוק את המספר שעל הקופסה או על החוברת.', 'Check the number on the box or the instructions.'), el('a.button.main', { href: '#/sets' }, t('לכל הסטים', 'All sets')))); return }
  const head = el('h1', {}, num(bare(s.set)), ' ', en(s.name)), grid = el('ul.parts'), total = el('p.soft', { role: 'status' })
  const input = el('input', { type: 'search', placeholder: t('סינון: 2x4, פלטה שחורה, 3020', 'Filter: 2x4, black plate, 3020'), 'aria-label': t('סינון החלקים בסט', 'Filter the set’s parts'), autocomplete: 'off', spellcheck: 'false' })
  const show = async () => {
    const q = input.value.trim()
    await learn(q).catch(() => {})
    if (q !== input.value.trim()) return
    const ok = q && new Map(findParts(q, [s], 9999).map((h) => [h.family, new Set(h.colours.map((c) => c.name))]))
    const rows = ok ? s.parts.filter((p) => ok.get(p.family)?.has(p.colour.name)) : s.parts
    fill(total, rows.length === s.parts.length ? many(rows.length, t('סוג חלק אחד', 'One kind of part'), t('סוגי חלקים', 'kinds of parts')) : [num(rows.length), t(' מתוך ', ' of '), num(s.parts.length), t(' סוגי חלקים', ' kinds of parts')])
    fill(grid, rows.map((p) => { const to = href(p.part, p.colour, s.set); return el('li', {}, el('a.part', { href: to, onclick: () => seen.add({ href: to, name: p.name, part: p.part, colour: p.colour }) }, picture(p.part, p.colour), el('b.num', {}, `${p.quantity || p.spare}×`), el('span', {}, en(p.name)), el('span.soft', {}, colourName(p.colour)))) }),
      rows.length ? null : el('li.nothing', {}, s.parts.length ? t('אין חלק כזה בסט. כדאי לנסות תיאור קצר יותר.', 'No such part in this set. Try a shorter description.') : t('אין רשימת חלקים לסט הזה.', 'There’s no parts list for this set.')))
  }
  input.addEventListener('input', later(show, 150))
  fill(main, el('div.oneset', {}, el('div.about', {}, setPicture(s.set, true), el('header', {}, head, el('p.soft', {}, en(s.theme), ' · ', s.year, ' · ', num(s.pieces), t(' חלקים', ' parts')),
    s.booklets ? null : el('p', {}, t('החוברת של הסט הזה עוד לא נקראה, ולכן אין כאן מספרי עמודים וצעדים.', 'This set’s instructions haven’t been read yet, so there are no page or step numbers.')),
    el('div.row', {}, el(`a${s.booklets ? '.quiet' : '.button'}`, { href: lego(s.set), target: '_blank', rel: 'noreferrer' }, icon('out'), t('החוברת ב־LEGO.com', 'Instructions on LEGO.com'))))),
    s.booklets ? el('details.byphoto', {}, el('summary', {}, icon('camera'), t('לחפש בסט הזה לפי תמונה', 'Search this set by photo')), mat(s.set)) : null, el('div.filter', {}, el('div.big', {}, icon('search'), input), total), grid))
  show(); place(head, bare(s.set))
}
