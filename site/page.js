const [copie, choisir, copier] = document.documentElement.lang === 'en' ? ['Copied', 'Select the text', 'Copy'] : ['Copié', 'Sélectionnez le texte', 'Copier']
for (const b of document.querySelectorAll('[data-copie]')) {
  b.hidden = false
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copie).textContent); b.textContent = copie } catch { b.textContent = choisir }
    setTimeout(() => { b.textContent = copier }, 2000)
  })
}

// L'image de l'usine devient un film. Sans script, ou si le film ne se lit pas, l'image reste.
const film = document.querySelector('.film')
if (film) {
  const cadre = film.querySelector('.cadre'), bouton = film.querySelector('button'), v = document.createElement('video')
  const petit = matchMedia('(max-width: 54rem)'), sombre = matchMedia('(prefers-color-scheme: dark)')
  let voulu = !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData, visible = false
  Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' })
  v.setAttribute('aria-hidden', 'true')
  const regler = () => {
    bouton.textContent = voulu ? bouton.dataset.pause : bouton.dataset.lire
    if (voulu && visible) v.play().catch(() => {}); else v.pause()
  }
  const charger = () => {
    v.classList.remove('pret')
    v.src = `/media/${petit.matches ? 'room' : 'factory'}-${film.dataset.langue}-${sombre.matches ? 'dark' : 'light'}.mp4`
    regler()
  }
  v.addEventListener('playing', () => v.classList.add('pret'))
  bouton.addEventListener('click', () => { voulu = !voulu; regler() })
  for (const m of [petit, sombre]) m.addEventListener('change', charger)
  cadre.append(v)
  bouton.hidden = false
  charger()
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; regler() }).observe(film)
}
