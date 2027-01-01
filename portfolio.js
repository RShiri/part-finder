// Set numbers out of a portfolio file. Nothing here touches the page, so that it can be tested by itself.
const SET = /^\d{1,9}[a-z]?(-\d{1,2})?$/i
const whole = (n) => (/-/.test(n) ? n : `${n}-1`)
const plain = (s) => s.replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1').replace(/<[^>]*>/g, '').trim()
const tag = (x, ...names) => { for (const n of names) { const m = x.match(new RegExp(`<${n}\\b[^>]*>(.*?)</${n}\\s*>`, 'is')); if (m) return plain(m[1]) } return null }

// {sets: numbers with their -1, once each, other: how many items are not sets}
export function read(text) {
  text = text.replace(/^\ufeff/, '')
  const sets = new Set()
  let other = 0
  const put = (id, type, owned = true) => {
    if (!id || !owned) return
    if ((type ? /^s(et)?$/i.test(type) : true) && SET.test(id)) sets.add(whole(id)); else other++
  }
  if (/^\s*</.test(text)) {                                      // BrickLink's, or BrickStore's, which differs in the letters and names
    for (const [, x] of text.replace(/<!--.*?-->/gs, '').matchAll(/<item\b[^>]*>(.*?)<\/item\s*>/gis)) put(tag(x, 'itemid'), tag(x, 'itemtype', 'itemtypeid'))
    return { sets: [...sets], other }
  }
  const lines = text.split(/\r?\n/).filter((l) => l.trim()), first = lines[0] || '', mark = [',', ';', '\t'].find((m) => first.includes(m))
  const cells = (l) => [...l.matchAll(new RegExp(`(?:^|${mark})(?:"((?:[^"]|"")*)"|([^${mark}]*))`, 'g'))].map((m) => (m[1] ?? m[2] ?? '').trim())
  const head = mark ? cells(first).map((c) => c.toLowerCase()) : [], at = (...n) => head.findIndex((h) => n.includes(h)), id = at('number', 'set number', 'set_num', 'setnumber')
  if (id >= 0) {
    const type = at('type'), owned = at('owned', 'qty owned', 'quantity')
    for (const l of lines.slice(1)) { const c = cells(l); put(c[id], type >= 0 ? c[type] : null, owned < 0 || c[owned] !== '0') }
  } else for (const w of text.split(/[\s,;]+/)) if (SET.test(w) && w.length > 2) sets.add(whole(w))
  return { sets: [...sets], other }
}
