// A portfolio from a file: BrickLink's XML, or a table or plain list of set numbers. It is read here and sent nowhere.
import { catalogue, mine, ownAll } from './data.js'
import { bare, el, en, fill, icon, many, num, t, toast } from './ui.js'
import { read } from './portfolio.js'

const MOST = 5_000_000
export function importWindow(done) {
  const file = el('input', { type: 'file', accept: '.xml,.bsx,.csv,.txt,text/xml', hidden: true }), out = el('div.stack', { role: 'status' })
  const text = el('textarea', { rows: 5, dir: 'ltr', spellcheck: 'false', 'aria-label': t('תוכן ה־XML', 'The XML text'), placeholder: '<INVENTORY>\n <ITEM><ITEMTYPE>S</ITEMTYPE><ITEMID>75192-1</ITEMID></ITEM>\n</INVENTORY>' })
  const box = el('dialog.import', { 'aria-labelledby': 'import-head' }), close = () => box.close()
  let turn = 0
  const say = (title, why) => fill(out, el('p.bad', {}, title), why ? el('p.soft', {}, why) : null)
  const show = async (raw) => {
    const me = ++turn, got = read(raw)
    if (!raw.trim()) { fill(out); return }
    if (!got.sets.length) { say(got.other ? t('אין סטים בקובץ הזה', 'No sets in this file') : t('לא מצאתי פריטים בקובץ', 'No items found in the file'), got.other ? t('יש בו רק חלקים, דמויות או פריטים אחרים. כאן מוסיפים סטים.', 'It holds only parts, minifigures or other items. This window adds sets.') : t('צריך קובץ XML בפורמט של BrickLink, כמו בדוגמה.', 'It needs to be BrickLink XML, like the example.')); return }
    let at
    try { ({ at } = await catalogue()) } catch { if (me === turn) say(t('רשימת הסטים לא נטענה', 'The list of sets didn’t load'), t('ייתכן שהחיבור לאינטרנט נקטע. אפשר לנסות שוב.', 'Your internet connection may have dropped. Please try again.')); return }
    if (me !== turn) return
    const know = got.sets.filter((n) => at.has(n)), not = got.sets.filter((n) => !at.has(n)), had = new Set(mine()), fresh = know.filter((n) => !had.has(n)), paged = know.filter((n) => at.get(n).booklets).length
    const save = (list, word) => { if (!ownAll(list)) { say(t('הדפדפן לא מאפשר לשמור את הרשימה', 'This browser doesn’t allow saving the list')); return } close(); toast(word, () => { ownAll([...had]); done() }); done() }
    fill(out, el('p', {}, el('b', {}, many(know.length, t('סט אחד מוכר', 'One set recognized'), t('סטים מוכרים', 'sets recognized'))), paged ? [', ', paged === know.length ? t('כולם', 'all') : num(paged), t(' עם עמודים וצעדים', ' with pages and steps')] : null, fresh.length < know.length ? [' · ', num(know.length - fresh.length), t(' כבר מסומנים', ' already marked')] : null),
      know.length ? el('ul.preview', {}, know.slice(0, 200).map((n) => el('li', {}, el('b.num', {}, bare(n)), ' ', en(at.get(n).name)))) : null,
      not.length ? el('p.soft', {}, t('לא מוכרים, ולא יתווספו: ', 'Not recognized, won’t be added: '), en(not.slice(0, 12).map(bare).join(', ')), not.length > 12 ? [t(' ועוד ', ' and more: '), num(not.length - 12)] : null) : null,
      got.other ? el('p.soft', {}, many(got.other, t('פריט אחד שאינו סט לא ייכנס.', 'One item that isn’t a set will be skipped.'), t('פריטים שאינם סטים (חלקים, דמויות ועוד) לא ייכנסו.', 'items that aren’t sets (parts, minifigures and so on) will be skipped.'))) : null,
      know.length ? el('div.row', {}, el('button.main', { type: 'button', disabled: !fresh.length, onclick: () => save([...had, ...fresh], fresh.length === 1 ? t('סט אחד נוסף.', 'One set added.') : t(`${fresh.length} סטים נוספו.`, `${fresh.length} sets added.`)) }, fresh.length ? [t('להוסיף ', 'Add '), fresh.length === 1 ? t('סט אחד', 'one set') : [num(fresh.length), t(' סטים', ' sets')]] : t('הכול כבר מסומן', 'All marked already')),
        had.size ? el('button', { type: 'button', onclick: () => save(know, t('הרשימה הוחלפה.', 'List replaced.')) }, t('להחליף את הרשימה הקיימת', 'Replace my current list')) : null) : null)
  }
  const take = async (f) => {
    if (!f) return
    if (f.size > MOST) { say(t('הקובץ גדול מדי', 'That file is too large'), t('קובץ של תיק שוקל הרבה פחות מ־5 מגה.', 'A portfolio file is far smaller than 5 MB.')); return }
    const b = new Uint8Array(await f.arrayBuffer()), wide = b[0] === 255 && b[1] === 254 ? 'utf-16le' : 'utf-8'
    text.value = ''
    show(new TextDecoder(wide).decode(b))
  }
  file.addEventListener('change', () => { take(file.files[0]); file.value = '' })
  let wait
  text.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => show(text.value), 250) })
  const drop = el('div.drop', {}, el('button.main', { type: 'button', onclick: () => file.click() }, icon('file'), t('לבחור קובץ', 'Choose a file')), el('span.soft', {}, t('או לגרור אותו לכאן', 'or drop it here')), file)
  for (const e of ['dragover', 'dragenter']) box.addEventListener(e, (x) => { x.preventDefault(); drop.classList.add('over') })
  box.addEventListener('dragleave', (e) => { if (!box.contains(e.relatedTarget)) drop.classList.remove('over') })
  box.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]) })
  box.addEventListener('close', () => box.remove())
  box.addEventListener('click', (e) => { if (e.target === box) close() })
  fill(box, el('div.stack', {}, el('div.row.head', {}, el('h2', { id: 'import-head' }, t('העלאת תיק ב־XML', 'Import a portfolio (XML)')), el('button.quiet', { type: 'button', 'aria-label': t('לסגור', 'Close'), onclick: close }, icon('x'))),
    el('p.soft', {}, t('קובץ בפורמט של BrickLink. הסטים שבו יסומנו "יש לי". הקובץ נקרא בדפדפן ולא נשלח לשום מקום.', 'A file in BrickLink’s format. Its sets will be marked “I own it”. The file is read in your browser and sent nowhere.')), drop,
    el('details', {}, el('summary', {}, t('להדביק את ה־XML במקום', 'Paste the XML instead')), text), out))
  document.body.append(box)
  box.showModal()
}
