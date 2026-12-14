/* Ajout au panier « balistique » : l'image du produit touché vole jusqu'à la
 * barre du panier, qui rebondit. On VOIT où l'article est parti. Web Animations
 * API (aucune dépendance), mouvement réduit respecté. */

export function envolVersPanier(carte: HTMLElement | null, selecteurCible: string) {
  const image = carte?.querySelector<HTMLElement>('.avatar')
  if (!image || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const s = image.getBoundingClientRect()
  const fantome = image.cloneNode(true) as HTMLElement
  fantome.setAttribute('aria-hidden', 'true')
  Object.assign(fantome.style, { position: 'fixed', left: `${s.left}px`, top: `${s.top}px`, margin: '0', zIndex: '60', pointerEvents: 'none' })

  // Au premier article, la barre du panier n'existe pas encore : on attend que React l'ait posée.
  requestAnimationFrame(() => {
    const cible = document.querySelector<HTMLElement>(selecteurCible)
    if (!cible) return
    const c = cible.getBoundingClientRect()
    const dx = c.left + c.width / 2 - (s.left + s.width / 2)
    const dy = c.top + c.height / 2 - (s.top + s.height / 2)
    document.body.appendChild(fantome)
    fantome.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 50}px) scale(.85)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(.25)`, opacity: 0.3 },
    ], { duration: 420, easing: 'cubic-bezier(.5, .05, .6, 1)' }).onfinish = () => {
      fantome.remove()
      cible.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.34, 1.5, .5, 1)' })
    }
  })
}
