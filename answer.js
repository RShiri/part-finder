// The answer: this step, this page, and where on the page. The page itself is LEGO's: a drawing of ours stands for it, and a link opens the real one.
import { find, pdf } from './data.js'
import { bare, colourName, dot, el, empty, en, fill, icon, later, lego, main, many, num, picture, place, setPicture } from './ui.js'

// a blank sheet with the page's own proportions, and the part where the booklet shows it
function sketch(s, u, part) {
  const ratio = s.booklets[u.booklet - 1].ratio, p = (v) => `${v * 100}%`
  const e = el('span.sheet.sketch', { 'aria-hidden': 'true' }, u.boxes.map((b) => {
    const [x0, x1] = [Math.min(b[0], b[2]), Math.max(b[0], b[2])], [y0, y1] = [Math.min(b[1], b[3]), Math.max(b[1], b[3])], px = (x1 - x0) * .2 + .012, py = (y1 - y0) * .2 + .012 * ratio
    return el('span.ring', { style: { left: p(x0 - px), top: p(y0 - py), width: p(x1 - x0 + 2 * px), height: p(y1 - y0 + 2 * py) } }, picture(part, u.colour))
  }))
  e.style.setProperty('--ratio', ratio)
  return e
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
  const read = d.sets.filter((s) => s.uses.length).length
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
        setPicture(s.set), el('b', {}, num(bare(s.set))), en(s.name), el('span.soft', {}, s.uses.length ? many(s.uses.length, 'מקום אחד בחוברת', 'מקומות בחוברת') : s.booklets ? 'בלי עמוד בחוברת' : s.year, ' · ', s.quantity ? [num(s.quantity), ' בקופסה'] : 'רק כחלק רזרבי')))) : d.sets.length ? el('li.nothing', {}, 'אין סט כזה ברשימה') : '')
  }
  const show = (focus) => {
    if (!sel) {
      fill(page, empty('החלק לא נמצא', only ? 'ייתכן שהוא בסט הזה בצבע אחר, או ששייך לסט אחר.' : 'ייתכן שהוא קיים רק בצבע אחר, או שהוא לא בסטים שבחרת.',
        c !== null ? el('a.button.main', { href: `#/part/${encodeURIComponent(part)}/any${only ? `/${only}` : ''}` }, 'לחפש בכל הצבעים') : null, only ? el('a.button', { href: `#/part/${encodeURIComponent(part)}/${colour}` }, 'לחפש בסטים האחרים') : el('a.button', { href: '#/sets' }, 'לבחור סטים אחרים')))
      return
    }
    const s = sel, u = s.uses[use]
    if (!s.booklets) {
      fill(page, el('div.empty', {}, setPicture(s.set, true), el('h2', {}, num(bare(s.set)), ' ', en(s.name)), el('p', {}, s.quantity === 1 ? 'בקופסה יש חלק אחד כזה. ' : s.quantity ? ['בקופסה יש ', num(s.quantity), ' חלקים כאלה. '] : 'בקופסה יש ממנו רק חלק רזרבי. ', 'החוברת של הסט הזה עוד לא נקראה, ולכן אין עדיין מספר עמוד.'),
        el('div.row', {}, el('a.button.main', { href: lego(s.set), target: '_blank', rel: 'noreferrer' }, icon('out'), 'החוברת ב־LEGO.com'), el('a.button', { href: `#/set/${s.set}` }, icon('box'), 'כל החלקים בסט'), only ? el('a.button', { href: `#/part/${encodeURIComponent(part)}/${colour}` }, 'הסטים האחרים עם החלק') : null),
        s.year < 1996 ? el('p.soft', {}, 'לסטים ישנים כאלה לא תמיד יש חוברת באתר של LEGO.') : null))
      return
    }
    if (!u) {
      fill(page, empty('החלק שייך לסט, אבל לא מצאתי אותו בשלבי הבנייה', s.quantity ? 'לרוב אלה חלקים של דמויות, מדבקות או כלים, שהחוברת לא מסמנת בתיבת החלקים של הצעד.' : 'בקופסה יש ממנו רק חלק רזרבי, שלא משתמשים בו בבנייה.',
        el('a.button', { href: pdf(s, { booklet: 1, page: 1 }), target: '_blank', rel: 'noreferrer' }, icon('out'), 'לפתוח את החוברת ב־LEGO.com')))
      return
    }
    const turn = (k) => { use = k; show(k) }, many2 = s.booklets.length > 1, at = spot(u), b = s.booklets[u.booklet - 1]
    const note = s.over ? 'החוברת מציגה את החלק יותר פעמים ממה שיש בקופסה, ולכן ייתכן שבחלק מהעמודים מדובר בחלק דומה.' : !u.sure ? 'ההתאמה בעמוד הזה לא ודאית. כדאי להשוות לחלק שביד.' : s.short ? 'ייתכן שיש עוד עמודים עם החלק הזה, שהקריאה פספסה.' : ''
    const shown = u.colour && s.rows.find((r) => r.colour === u.colour)?.part || s.rows[0].part
    fill(page, el('div.stage.live', {}, el('div.tell', {},
      el('div.stepno', {}, el('span', {}, u.step ? 'צעד' : 'עמוד'), el('strong.num', {}, String(u.step || u.page))),
      el('p.facts', {}, u.step ? el('b', {}, 'עמוד ', num(u.page)) : null, many2 ? el('b', {}, 'חוברת ', num(u.booklet)) : null, u.model ? el('b', {}, 'דגם ', num(u.model)) : null,
        at ? el('span', {}, at) : null, el('span', {}, u.quantity === 1 ? 'חלק אחד כאן' : [num(u.quantity), ' חלקים כאן']), !d.colour && u.colour ? el('span', {}, dot(u.colour), ' ', colourName(u.colour)) : null),
      el('div.openit', {}, el('a.button.main', { href: pdf(s, u), target: '_blank', rel: 'noreferrer' }, icon('out'), el('span', {}, 'לפתוח את עמוד ', num(u.page))),
        el('p.soft', {}, 'החוברת הרשמית באתר LEGO.com. הקובץ שוקל ', num(Math.round(b.bytes / 1e6)), ' מגה. אם הוא נפתח בהתחלה, מדפדפים לעמוד ', num(u.page), '.')),
      s.uses.length > 1 ? el('div.turn', {}, el('button', { type: 'button', disabled: use === 0, 'aria-label': 'המקום הקודם', onclick: () => turn(use - 1) }, icon('prev')), el('span', { role: 'status' }, 'מקום ', num(use + 1), ' מתוך ', num(s.uses.length)),
        el('button', { type: 'button', disabled: use === s.uses.length - 1, 'aria-label': 'המקום הבא', onclick: () => turn(use + 1) }, icon('next'))) : null,
      note ? el('p.note', {}, icon('warn'), note) : null),
    u.boxes.length ? el('figure', {}, sketch(s, u, shown), el('figcaption.soft', {}, 'כאן בעמוד ', num(u.page), ' החוברת מראה את החלק. זה שרטוט, לא העמוד עצמו.')) : null),
    s.uses.length > 1 ? el('div.strip', { role: 'group', 'aria-label': 'כל המקומות בחוברת' }, s.uses.map((x, i) => el('button', { type: 'button', 'aria-current': i === use ? 'true' : null,
      'aria-label': `${x.step ? `צעד ${x.step}, ` : ''}עמוד ${x.page}${many2 ? `, חוברת ${x.booklet}` : ''}`, onclick: () => turn(i) }, el('b.num', {}, x.step ? String(x.step) : '–'), el('span', {}, many2 ? ['חוברת ', num(x.booklet), ', '] : null, 'עמ׳ ', num(x.page))))) : '')
    if (focus !== undefined) { const t = page.querySelector('.strip [aria-current]'); t?.scrollIntoView({ block: 'nearest', inline: 'center' }); t?.focus({ preventScroll: true }) }
  }
  side(); show(); place(head, d.part.name)
  const keys = (e) => {                                          // the page turns the way the eye goes: left is onwards
    if (!alive()) { removeEventListener('keydown', keys); return }
    if (e.target.matches('input, textarea') || e.ctrlKey || e.altKey || e.metaKey || !sel) return
    const k = use + (e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0)
    if (k !== use && sel.uses[k]) { use = k; show(k) }
  }
  addEventListener('keydown', keys)
}
