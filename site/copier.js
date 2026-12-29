const [copie, choisir, copier] = document.documentElement.lang === 'en' ? ['Copied', 'Select the text', 'Copy'] : ['Copié', 'Sélectionnez le texte', 'Copier']
for (const b of document.querySelectorAll('[data-copie]')) {
  b.hidden = false
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copie).textContent); b.textContent = copie } catch { b.textContent = choisir }
    setTimeout(() => { b.textContent = copier }, 2000)
  })
}
