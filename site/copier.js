for (const b of document.querySelectorAll('[data-copie]')) {
  b.hidden = false
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(document.getElementById(b.dataset.copie).textContent); b.textContent = 'Copié' } catch { b.textContent = 'Sélectionnez le texte' }
    setTimeout(() => { b.textContent = 'Copier' }, 2000)
  })
}
