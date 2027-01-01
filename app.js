// Which screen, by the address after the #.
import { about, mine, open } from './data.js'
import { el, empty, fill, main } from './ui.js'
import { answerScreen } from './answer.js'
import { homeScreen, setScreen, setsScreen } from './find.js'
import { helpScreen } from './help.js'
import { photoScreen } from './photo.js'

let turn = 0                                                     // an older screen's late answer must not replace a newer one
async function route() {
  const me = ++turn, alive = () => me === turn
  const [screen, a, b, c] = location.hash.replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x) } catch { return x } })
  const tab = screen === 'sets' || screen === 'set' ? 'sets' : screen === 'help' ? 'help' : 'find'
  for (const l of document.querySelectorAll('[data-tab]')) l.dataset.tab === tab ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current')
  scrollTo(0, 0)
  try {
    await open()
    if (!alive()) return
    count()
    if (screen === 'set' && a) await setScreen(alive, a)
    else if (screen === 'part' && a) await answerScreen(alive, a, b || 'any', c)
    else if (screen === 'photo') await photoScreen(alive)
    else if (screen === 'sets') await setsScreen(alive)
    else if (screen === 'help') helpScreen()
    else homeScreen(alive)
  } catch (e) {
    if (!alive()) return
    console.error(e)
    fill(main, empty('הדף לא נטען', 'ייתכן שהחיבור לאינטרנט נקטע. אפשר לנסות שוב.', el('button.main', { type: 'button', onclick: route }, 'לנסות שוב'), el('a.button', { href: '#/' }, 'לדף הראשי')))
  }
}
const count = () => { document.getElementById('count').textContent = about() ? (mine().length || about().world.sets).toLocaleString('en-US') : '' }
addEventListener('hashchange', route)
addEventListener('mine', count)
route()
