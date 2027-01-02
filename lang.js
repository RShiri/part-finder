// The page's language, before anything is drawn: English, unless Hebrew was chosen here before or the address asks for it (?lang=he).
{
  const asked = new URLSearchParams(location.search).get('lang')
  let kept = null
  try { kept = localStorage.getItem('part-finder.lang') } catch { /* then English */ }
  const he = (['he', 'en'].includes(asked) ? asked : kept) === 'he'
  document.documentElement.lang = he ? 'he' : 'en'
  document.documentElement.dir = he ? 'rtl' : 'ltr'
  if (he) document.title = 'מאיפה החלק?'
}
