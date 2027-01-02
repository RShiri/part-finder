// Which screen, by the address after the #.
import { about, mine, open } from './data.js'
import { el, empty, fill, hebrew, main, t } from './ui.js'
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
    fill(main, empty(t('הדף לא נטען', 'The page didn’t load'), t('ייתכן שהחיבור לאינטרנט נקטע. אפשר לנסות שוב.', 'Your internet connection may have dropped. Please try again.'), el('button.main', { type: 'button', onclick: route }, t('לנסות שוב', 'Try again')), el('a.button', { href: '#/' }, t('לדף הראשי', 'Home'))))
  }
}
const count = () => { document.getElementById('count').textContent = about() ? (mine().length || about().world.sets).toLocaleString('en-US') : '' }
// the other language: remembered in this browser, and the page opens again at the same place
document.getElementById('lang').addEventListener('click', () => {
  const to = hebrew ? 'en' : 'he', here = new URL(location.href)
  try { localStorage.setItem('part-finder.lang', to); here.searchParams.delete('lang') } catch { here.searchParams.set('lang', to) }
  if (here.href === location.href) location.reload(); else { history.replaceState(null, '', here); location.reload() }
})
addEventListener('hashchange', route)
addEventListener('mine', count)
route()
