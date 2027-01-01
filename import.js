// A portfolio from a file: BrickLink's XML, or a table or plain list of set numbers. It is read here and sent nowhere.
import { catalogue, mine, ownAll } from './data.js'
import { bare, el, en, fill, icon, many, num, toast } from './ui.js'
import { read } from './portfolio.js'

const MOST = 5_000_000
export function importWindow(done) {
  const file = el('input', { type: 'file', accept: '.xml,.bsx,.csv,.txt,text/xml', hidden: true }), out = el('div.stack', { role: 'status' })
  const text = el('textarea', { rows: 5, dir: 'ltr', spellcheck: 'false', 'aria-label': 'תוכן ה־XML', placeholder: '<INVENTORY>\n <ITEM><ITEMTYPE>S</ITEMTYPE><ITEMID>75192-1</ITEMID></ITEM>\n</INVENTORY>' })
  const box = el('dialog.import', { 'aria-labelledby': 'import-head' }), close = () => box.close()
  let turn = 0
  const say = (title, why) => fill(out, el('p.bad', {}, title), why ? el('p.soft', {}, why) : null)
  const show = async (raw) => {
    const me = ++turn, got = read(raw)
    if (!raw.trim()) { fill(out); return }
    if (!got.sets.length) { say(got.other ? 'אין סטים בקובץ הזה' : 'לא מצאתי פריטים בקובץ', got.other ? 'יש בו רק חלקים, דמויות או פריטים אחרים. כאן מוסיפים סטים.' : 'צריך קובץ XML בפורמט של BrickLink, כמו בדוגמה.'); return }
    let at
    try { ({ at } = await catalogue()) } catch { if (me === turn) say('רשימת הסטים לא נטענה', 'ייתכן שהחיבור לאינטרנט נקטע. אפשר לנסות שוב.'); return }
    if (me !== turn) return
    const know = got.sets.filter((n) => at.has(n)), not = got.sets.filter((n) => !at.has(n)), had = new Set(mine()), fresh = know.filter((n) => !had.has(n)), paged = know.filter((n) => at.get(n).booklets).length
    const save = (list, word) => { if (!ownAll(list)) { say('הדפדפן לא מאפשר לשמור את הרשימה'); return } close(); toast(word, () => { ownAll([...had]); done() }); done() }
    fill(out, el('p', {}, el('b', {}, many(know.length, 'סט אחד מוכר', 'סטים מוכרים')), paged ? [', ', paged === know.length ? 'כולם' : num(paged), ' עם עמודים וצעדים'] : null, fresh.length < know.length ? [' · ', num(know.length - fresh.length), ' כבר מסומנים'] : null),
      know.length ? el('ul.preview', {}, know.slice(0, 200).map((n) => el('li', {}, el('b.num', {}, bare(n)), ' ', en(at.get(n).name)))) : null,
      not.length ? el('p.soft', {}, 'לא מוכרים, ולא יתווספו: ', en(not.slice(0, 12).map(bare).join(', ')), not.length > 12 ? [' ועוד ', num(not.length - 12)] : null) : null,
      got.other ? el('p.soft', {}, many(got.other, 'פריט אחד שאינו סט לא ייכנס.', 'פריטים שאינם סטים (חלקים, דמויות ועוד) לא ייכנסו.')) : null,
      know.length ? el('div.row', {}, el('button.main', { type: 'button', disabled: !fresh.length, onclick: () => save([...had, ...fresh], fresh.length === 1 ? 'סט אחד נוסף.' : `${fresh.length} סטים נוספו.`) }, fresh.length ? ['להוסיף ', fresh.length === 1 ? 'סט אחד' : [num(fresh.length), ' סטים']] : 'הכול כבר מסומן'),
        had.size ? el('button', { type: 'button', onclick: () => save(know, 'הרשימה הוחלפה.') }, 'להחליף את הרשימה הקיימת') : null) : null)
  }
  const take = async (f) => {
    if (!f) return
    if (f.size > MOST) { say('הקובץ גדול מדי', 'קובץ של תיק שוקל הרבה פחות מ־5 מגה.'); return }
    const b = new Uint8Array(await f.arrayBuffer()), wide = b[0] === 255 && b[1] === 254 ? 'utf-16le' : 'utf-8'
    text.value = ''
    show(new TextDecoder(wide).decode(b))
  }
  file.addEventListener('change', () => { take(file.files[0]); file.value = '' })
  let wait
  text.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => show(text.value), 250) })
  const drop = el('div.drop', {}, el('button.main', { type: 'button', onclick: () => file.click() }, icon('file'), 'לבחור קובץ'), el('span.soft', {}, 'או לגרור אותו לכאן'), file)
  for (const e of ['dragover', 'dragenter']) box.addEventListener(e, (x) => { x.preventDefault(); drop.classList.add('over') })
  box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) drop.classList.remove('over') })
  box.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]) })
  box.addEventListener('close', () => box.remove())
  box.addEventListener('click', (e) => { if (e.target === box) close() })
  fill(box, el('div.stack', {}, el('div.row.head', {}, el('h2', { id: 'import-head' }, 'העלאת תיק ב־XML'), el('button.quiet', { type: 'button', 'aria-label': 'לסגור', onclick: close }, icon('x'))),
    el('p.soft', {}, 'קובץ בפורמט של BrickLink. הסטים שבו יסומנו "יש לי". הקובץ נקרא בדפדפן ולא נשלח לשום מקום.'), drop,
    el('details', {}, el('summary', {}, 'להדביק את ה־XML במקום'), text), out))
  document.body.append(box)
  box.showModal()
}
