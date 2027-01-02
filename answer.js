// The answer: this step, this page, and where on the page. The page itself is LEGO's: a drawing of ours stands for it, and a link opens the real one.
import { around, find, onPage, pdf, uses } from './data.js'
import { bare, colourName, colourWord, dot, el, empty, en, fill, hebrew, icon, later, lego, main, many, num, picture, place, setPicture, t } from './ui.js'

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
  const mid = on.map((i) => i.box).filter((b) => b[1] < .76 && b[3] > .3), from = Math.max(.12, ...mid.filter((b) => b[0] < .3).map((b) => b[2] + .06)), to = Math.min(.88, ...mid.filter((b) => b[0] >= .3).map((b) => b[0] - .06))
  if (to - from > .4) out.push(el('span.model', { style: { left: p(from), right: p(1 - to) } }, t('כאן מצויר הדגם', 'The model is drawn here')))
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
// the parts of this step, large enough to know them by, between the step before and the step after: each leads to its own answer
function steps(s, u) {
  const near = around(s, u), at = near.findIndex((g) => g.now)
  return el('div.steps', {}, near.map((g, k) => el(`section.step${g.now ? '.now' : ''}`, {}, el('h2', {}, g.step ? [t('צעד ', 'Step '), num(g.step)] : [t('עמוד ', 'Page '), num(g.page)], el('span.soft', {}, g.now ? t('הצעד שלך', 'Your step') : k < at ? t('לפניו', 'Before it') : t('אחריו', 'After it'))),
    el('ul', {}, g.items.slice(0, 12).map((i) => {
      const inside = [picture(i.part, i.colour), el('b.num', {}, `${i.quantity}x`)], words = `${i.name}, ${colourWord(i.colour)}`
      return el('li', {}, i.now ? el('span.piece', { 'data-now': '', title: words, role: 'img', 'aria-label': t(`החלק שלך: ${words}`, `Your part: ${words}`) }, inside) : el('a.piece', { href: `#/part/${encodeURIComponent(i.part)}/${i.colour.id}/${s.set}`, title: words, 'aria-label': words }, inside))
    }), g.items.length > 12 ? el('li.rest.soft', {}, t('ועוד ', 'and '), num(g.items.length - 12), t('', ' more')) : null))))
}
function spot(u) {                                               // the same in words
  const b = u.boxes[0]
  if (!b) return ''
  const x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, h = y < .36 ? 0 : y > .64 ? 2 : 1, w = x < .36 ? 0 : x > .64 ? 2 : 1
  if (h === 1 && w === 1) return t('באמצע העמוד', 'Middle of the page')
  return `${[t('בחלק העליון', 'Top'), t('באמצע הגובה', 'Halfway down'), t('בחלק התחתון', 'Bottom')][h]}, ${[t('בצד שמאל', 'on the left'), t('במרכז הרוחב', 'in the center'), t('בצד ימין', 'on the right')][w]}`
}

const STEP = 50
export async function answerScreen(alive, part, colour, only) {
  const c = colour === 'any' || !Number.isInteger(Number(colour)) ? null : Number(colour), wait = setTimeout(() => { if (alive()) fill(main, el('div.center', { role: 'status' }, el('span.spin'), t('מחפש בכל הסטים', 'Searching every set'))) }, 250)
  const d = await find(part, c, only).finally(() => clearTimeout(wait))
  if (!alive()) return
  const read = d.sets.filter((s) => s.places).length
  const back = el('button.quiet', { type: 'button', onclick: () => (history.length > 1 ? history.back() : (location.hash = '#/')) }, icon('back'), t('חזרה', 'Back'))
  const who = el('aside.who'), page = el('section.page', { 'aria-label': t('המקום בחוברת', 'Place in the instructions') }), head = el('h1', {}, en(d.part.name))
  let sel = d.sets[0], use = 0, shown = STEP, some = d.sets
  const list = el('ul.hits'), more = el('button.quiet', { type: 'button', onclick: () => { const at = shown; shown += STEP; hits(); list.children[at]?.querySelector('button').focus() } })
  const filter = d.sets.length > 12 ? el('input', { type: 'search', placeholder: t('מספר סט, שם או שנה', 'Set number, name or year'), 'aria-label': t('סינון הסטים', 'Filter the sets'), autocomplete: 'off', spellcheck: 'false' }) : null
  filter?.addEventListener('input', later(() => { const q = filter.value.trim().toLowerCase(); some = d.sets.filter((s) => `${s.set} ${s.name} ${s.theme} ${s.year}`.toLowerCase().includes(q)); shown = STEP; hits() }, 120))
  fill(main, el('div.answer', {}, who, page))

  const side = () => {
    const tint = d.colour || (d.colours.length === 1 ? d.colours[0] : null)
    fill(who, back, el('div.chosen', {}, picture(sel?.rows[0].part || part, tint || d.colours[0]), el('div', {}, head, el('p.soft', {}, en(d.part.part), ' · ', tint ? [dot(tint), ' ', colourName(tint)] : t('כל הצבעים', 'any color')))),
      d.sets.length ? el('h2', {}, only ? t('בסט הזה', 'In this set') : d.sets.length === 1 ? t('נמצא בסט אחד', 'Found in one set') : [t('נמצא ב־', 'Found in '), num(d.sets.length), t(' סטים', ' sets')]) : null,
      d.sets.length > 1 && !only && read < d.sets.length ? el('p.soft', {}, read === 0 ? t('באף אחד מהם אין עדיין עמוד וצעד.', 'None of them has a page and step yet.') : read === 1 ? t('באחד מהם יש עמוד וצעד.', 'One of them has a page and step.') : [t('ב־', ''), num(read), t(' מהם יש עמוד וצעד, והם ראשונים.', ' of them have a page and step. They come first.')]) : null,
      filter ? el('div.big.small.sift', {}, icon('search'), filter) : null, list, more)
    hits()
  }
  const hits = () => {
    more.hidden = some.length <= shown
    fill(more, t('עוד סטים: ', 'More sets: '), num(some.length - shown))
    fill(list, some.length ? some.slice(0, shown).map((s) => el('li', {}, el('button.hit', { type: 'button', 'aria-current': s === sel ? 'true' : null, onclick: () => { sel = s; use = 0; list.querySelector('[aria-current]')?.removeAttribute('aria-current'); list.children[some.indexOf(s)]?.querySelector('button').setAttribute('aria-current', 'true'); show(); if (innerWidth <= 900) page.scrollIntoView({ block: 'start' }) } },
        setPicture(s.set), el('b', {}, num(bare(s.set))), en(s.name), el('span.soft', {}, s.places ? many(s.places, t('מקום אחד בחוברת', '1 place'), t('מקומות בחוברת', 'places')) : s.booklets ? t('בלי עמוד בחוברת', 'no page') : s.year, ' · ', s.quantity ? [num(s.quantity), t(' בקופסה', ' in the box')] : t('רק כחלק רזרבי', 'spare only'))))) : d.sets.length ? el('li.nothing', {}, t('אין סט כזה ברשימה', 'No such set in the list')) : '')
  }
  const show = async (focus) => {
    if (!sel) {
      fill(page, empty(t('החלק לא נמצא', 'Part not found'), only ? t('ייתכן שהוא בסט הזה בצבע אחר, או ששייך לסט אחר.', 'It may be in this set in another color, or belong to another set.') : t('ייתכן שהוא קיים רק בצבע אחר, או שהוא לא בסטים שבחרת.', 'It may exist only in another color, or not be in the sets you picked.'),
        c !== null ? el('a.button.main', { href: `#/part/${encodeURIComponent(part)}/any${only ? `/${only}` : ''}` }, t('לחפש בכל הצבעים', 'Search every color')) : null, only ? el('a.button', { href: `#/part/${encodeURIComponent(part)}/${colour}` }, t('לחפש בסטים האחרים', 'Search the other sets')) : el('a.button', { href: '#/sets' }, t('לבחור סטים אחרים', 'Pick other sets'))))
      return
    }
    const s = sel
    if (!s.booklets) {
      fill(page, el('div.empty', {}, setPicture(s.set, true), el('h2', {}, num(bare(s.set)), ' ', en(s.name)), el('p', {}, s.quantity === 1 ? t('בקופסה יש חלק אחד כזה. ', 'The box has one of these. ') : s.quantity ? [t('בקופסה יש ', 'The box has '), num(s.quantity), t(' חלקים כאלה. ', ' of these. ')] : t('בקופסה יש ממנו רק חלק רזרבי. ', 'The box has it only as a spare. '), t('החוברת של הסט הזה עוד לא נקראה, ולכן אין עדיין מספר עמוד.', 'This set’s instructions haven’t been read yet, so there’s no page number.')),
        el('div.row', {}, el('a.button.main', { href: lego(s.set), target: '_blank', rel: 'noreferrer' }, icon('out'), t('החוברת ב־LEGO.com', 'Instructions on LEGO.com')), el('a.button', { href: `#/set/${s.set}` }, icon('box'), t('כל החלקים בסט', 'All parts in the set')), only ? el('a.button', { href: `#/part/${encodeURIComponent(part)}/${colour}` }, t('הסטים האחרים עם החלק', 'Other sets with this part')) : null),
        s.year < 1996 ? el('p.soft', {}, t('לסטים ישנים כאלה לא תמיד יש חוברת באתר של LEGO.', 'LEGO.com doesn’t always have instructions for sets this old.')) : null))
      return
    }
    if (!s.uses) {
      const slow = setTimeout(() => { if (alive() && sel === s) fill(page, el('div.center', { role: 'status' }, el('span.spin'), t('פותח את העמודים', 'Opening the pages'))) }, 200)
      try { s.uses = await uses(s) } catch {
        if (alive() && sel === s) fill(page, empty(t('העמודים לא נטענו', 'The pages didn’t load'), t('כדאי לבדוק את החיבור לאינטרנט.', 'Check your internet connection.'), el('button.main', { type: 'button', onclick: () => show() }, t('לנסות שוב', 'Try again'))))
        return
      } finally { clearTimeout(slow) }
      if (!alive() || sel !== s) return
    }
    const u = s.uses[use]
    if (!u) {
      fill(page, empty(t('החלק שייך לסט, אבל לא מצאתי אותו בשלבי הבנייה', 'This part belongs to the set, but I didn’t find it in the building steps'), s.quantity ? t('לרוב אלה חלקים של דמויות, מדבקות או כלים, שהחוברת לא מסמנת בתיבת החלקים של הצעד.', 'These are usually minifigure parts, stickers or tools, which the instructions leave out of a step’s parts box.') : t('בקופסה יש ממנו רק חלק רזרבי, שלא משתמשים בו בבנייה.', 'The box has it only as a spare, which the build doesn’t use.'),
        el('a.button', { href: pdf(s, { booklet: 1, page: 1 }), target: '_blank', rel: 'noreferrer' }, icon('out'), t('לפתוח את החוברת ב־LEGO.com', 'Open the instructions on LEGO.com'))))
      return
    }
    const turn = (k) => { use = k; show(k) }, many2 = s.booklets.length > 1, at = spot(u), b = s.booklets[u.booklet - 1]
    const note = s.over ? t('החוברת מציגה את החלק יותר פעמים ממה שיש בקופסה, ולכן ייתכן שבחלק מהעמודים מדובר בחלק דומה.', 'The instructions show this part more often than the box holds it, so some of these pages may show a similar part.') : !u.sure ? t('ההתאמה בעמוד הזה לא ודאית. כדאי להשוות לחלק שביד.', 'The match on this page isn’t certain. Compare it with the part in your hand.') : s.short ? t('ייתכן שיש עוד עמודים עם החלק הזה, שהקריאה פספסה.', 'There may be more pages with this part that the reading missed.') : ''
    const on = onPage(s, u)
    const sheet = u.boxes.length ? el('figure', {}, sketch(s, u, on), el('figcaption.soft', {}, t('כך בערך נראה עמוד ', 'Roughly how page '), num(u.page), t('. זה שרטוט של האתר: תיבות החלקים במקומן, בלי ציור הדגם.', ' looks. This is our own sketch: the parts boxes in place, without the model.'))) : null
    sheet?.style.setProperty('--ratio', b.ratio)
    fill(page, el('div.stage.live', {}, el('div.tell', {},
      el('div.stepno', {}, el('span', {}, u.step ? t('צעד', 'Step') : t('עמוד', 'Page')), el('strong.num', {}, String(u.step || u.page))),
      el('p.facts', {}, u.step ? el('b', {}, t('עמוד ', 'Page '), num(u.page)) : null, many2 ? el('b', {}, t('חוברת ', 'Book '), num(u.booklet)) : null, u.model ? el('b', {}, t('דגם ', 'Model '), num(u.model)) : null,
        at ? el('span', {}, at) : null, el('span', {}, u.quantity === 1 ? t('חלק אחד כאן', '1 needed here') : [num(u.quantity), t(' חלקים כאן', ' needed here')]), !d.colour && u.colour ? el('span', {}, dot(u.colour), ' ', colourName(u.colour)) : null),
      el('div.openit', {}, el('a.button.main', { href: pdf(s, u), target: '_blank', rel: 'noreferrer' }, icon('out'), el('span', {}, t('לפתוח את עמוד ', 'Open page '), num(u.page))),
        el('p.soft', {}, t('החוברת הרשמית באתר LEGO.com. הקובץ שוקל ', 'The official instructions on LEGO.com. File size: '), num(Math.round(b.bytes / 1e6)), t(' מגה. אם הוא נפתח בהתחלה, מדפדפים לעמוד ', ' MB. If it opens at the start, go to page '), num(u.page), '.')),
      s.uses.length > 1 ? el('div.turn', {}, el('button', { type: 'button', disabled: use === 0, 'aria-label': t('המקום הקודם', 'Previous place'), onclick: () => turn(use - 1) }, icon('prev')), el('span', { role: 'status' }, t('מקום ', 'Place '), num(use + 1), t(' מתוך ', ' of '), num(s.uses.length)),
        el('button', { type: 'button', disabled: use === s.uses.length - 1, 'aria-label': t('המקום הבא', 'Next place'), onclick: () => turn(use + 1) }, icon('next'))) : null,
      note ? el('p.note', {}, icon('warn'), note) : null),
    sheet,
      el('a.fromset', { href: `#/set/${s.set}` }, setPicture(s.set, true), el('b', {}, num(bare(s.set)), ' ', en(s.name)), el('span.soft', {}, s.year, ' · ', num(s.pieces), t(' חלקים', ' parts')), el('span.go', {}, t('כל החלקים בסט', 'All parts in the set')))),
    steps(s, u),
    s.uses.length > 1 ? el('div.strip', { role: 'group', 'aria-label': t('כל המקומות בחוברת', 'Every place in the instructions') }, s.uses.map((x, i) => el('button', { type: 'button', 'aria-current': i === use ? 'true' : null,
      'aria-label': [x.step && `${t('צעד', 'Step')} ${x.step}`, `${t('עמוד', 'page')} ${x.page}`, many2 && `${t('חוברת', 'book')} ${x.booklet}`].filter(Boolean).join(', '), onclick: () => turn(i) }, el('b.num', {}, x.step ? String(x.step) : '–'), el('span', {}, many2 ? [t('חוברת ', 'Book '), num(x.booklet), ', '] : null, t('עמ׳ ', 'p. '), num(x.page))))) : '')
    if (focus !== undefined) { const t = page.querySelector('.strip [aria-current]'); if (t) { const row = t.parentElement, a = t.getBoundingClientRect(), b = row.getBoundingClientRect(); row.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2; t.focus({ preventScroll: true }) } }   // the row moves, the page stays
  }
  side(); show(); place(head, d.part.name)
  if (only) find(part, c).then((all) => {                        // opened from one set: the others are a step away
    const others = all.sets.filter((s) => s.set !== d.sets[0]?.set).slice(0, 12), to = `#/part/${encodeURIComponent(part)}/${colour}`
    if (!alive() || !others.length) return
    main.append(el('section.band.others', {}, el('div.bandhead', {}, el('h2', {}, t('עוד סטים עם החלק הזה', 'More sets with this part')), el('a.button', { href: to }, icon('box'), el('span', {}, t('כל ', 'All '), num(all.sets.length), t(' הסטים', ' sets')))),
      el('ul.setcards.few', {}, others.map((s) => el('li.setcard', {}, el('a', { href: `${to}/${s.set}` }, setPicture(s.set, true), el('b', {}, num(bare(s.set))), el('span.name', {}, en(s.name)), el('span.soft', {}, s.year, ' · ', s.quantity ? [num(s.quantity), t(' בקופסה', ' in the box')] : t('רק כחלק רזרבי', 'spare only'))))))))
  }).catch(() => {})
  const keys = (e) => {                                          // the page turns the way the eye goes
    if (!alive()) { removeEventListener('keydown', keys); return }
    if (e.target.matches('input, textarea') || e.ctrlKey || e.altKey || e.metaKey || !sel?.uses) return
    const k = use + (e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0) * (hebrew ? 1 : -1)
    if (k !== use && sel.uses[k]) { use = k; show(k) }
  }
  addEventListener('keydown', keys)
}
