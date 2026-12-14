import { useCallback, useEffect, useRef, useState } from 'react'
import type { Ecran } from '../sections/Accueil'

/* Le « Retour » du téléphone (bouton ou geste) ramène à l'ACCUEIL, puis quitte.
 *
 * L'écran affiché n'était connu que de React : pour le téléphone, l'application
 * n'avait qu'une page, et « Retour » la FERMAIT au milieu d'une vente.
 *
 * Deux niveaux seulement : accueil, puis une section. Passer d'une section à
 * l'autre remplace la page au lieu de l'empiler : « Retour » mène toujours au
 * même endroit, celui de la flèche ←. */
const ecranDeLHistorique = (): Ecran => (window.history.state?.ecran as Ecran | undefined) ?? 'accueil'

export function useEcran(): [Ecran, (e: Ecran) => void] {
  const [ecran, definirEcran] = useState<Ecran>(ecranDeLHistorique)

  useEffect(() => {
    const surRetour = () => {
      // Une fenêtre est ouverte : « Retour » la ferme (comme toucher à côté), on ne change pas d'écran.
      const fenetre = [...document.querySelectorAll<HTMLElement>('.fenetre-calque')].at(-1)
      if (fenetre && ecran !== 'accueil') {
        window.history.pushState({ ecran }, '')
        fenetre.click()
        return
      }
      definirEcran(ecranDeLHistorique())
    }
    window.addEventListener('popstate', surRetour)
    return () => window.removeEventListener('popstate', surRetour)
  }, [ecran])

  // L'écran de départ se lit dans l'historique, pas dans React : `aller` reste juste même gardé par un vieil effet.
  const aller = useCallback((cible: Ecran) => {
    const actuel = ecranDeLHistorique()
    if (cible === 'accueil' && actuel !== 'accueil') window.history.back()
    else if (cible !== actuel) window.history[actuel === 'accueil' ? 'pushState' : 'replaceState']({ ecran: cible }, '')
    definirEcran(cible)
  }, [])

  return [ecran, aller]
}

/** « Retour » (ou Échap) ferme ce qui est ouvert PAR-DESSUS l'accueil. Chrome seulement ; l'iPhone n'a pas de bouton Retour. */
export function useRetourFerme(ouvert: boolean, fermer: () => void) {
  const dernier = useRef(fermer)
  useEffect(() => { dernier.current = fermer })
  useEffect(() => {
    if (!ouvert) return
    const Guetteur = (window as { CloseWatcher?: new () => { onclose: (() => void) | null; destroy: () => void } }).CloseWatcher
    if (Guetteur) {
      const guetteur = new Guetteur()
      guetteur.onclose = () => dernier.current()
      return () => guetteur.destroy()
    }
    const surTouche = (e: KeyboardEvent) => { if (e.key === 'Escape') dernier.current() }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [ouvert])
}
