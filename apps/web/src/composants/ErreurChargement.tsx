/* Bloc « le chargement a échoué », affiché À LA PLACE de l'état vide.
 *
 * La distinction est tout l'enjeu : « Aucun produit » et « je n'ai pas pu lire
 * vos produits » se ressemblaient à l'écran alors qu'ils demandent deux
 * réactions opposées — ajouter un article, ou réessayer. */

import { Hourglass, Lock, RefreshCw, SearchX, ServerCrash, TriangleAlert, Unplug, WifiOff, type LucideIcon } from 'lucide-react'
import type { InfosErreurChargement, TypeErreurChargement } from '../outils/erreursChargement'

const ICONES: Record<TypeErreurChargement, LucideIcon> = {
  'hors-ligne': WifiOff, injoignable: Unplug, interdit: Lock, introuvable: SearchX, surcharge: Hourglass, serveur: ServerCrash, inconnu: TriangleAlert,
}

export default function ErreurChargement({ erreur, surReessai, compacte = false }: {
  erreur: InfosErreurChargement
  surReessai?: () => void
  /** Bandeau d'une ligne, quand des données ont malgré tout pu s'afficher. */
  compacte?: boolean
}) {
  const Icone = ICONES[erreur.type] ?? TriangleAlert
  if (compacte) {
    return (
      <div className={`erreur-chargement erreur-chargement--compacte teinte-${erreur.type}`} role="alert">
        <span className="erreur-chargement-icone" aria-hidden="true"><Icone /></span>
        <span className="erreur-chargement-titre">{erreur.titre}</span>
        {surReessai && <button className="erreur-chargement-reessayer" onClick={surReessai}><RefreshCw aria-hidden />Réessayer</button>}
      </div>
    )
  }

  return (
    <div className={`erreur-chargement teinte-${erreur.type}`} role="alert">
      <div className="erreur-chargement-icone" aria-hidden="true"><Icone /></div>
      <div className="erreur-chargement-titre">{erreur.titre}</div>
      <div className="erreur-chargement-aide">{erreur.conseil}</div>
      {surReessai && <button className="erreur-chargement-reessayer" onClick={surReessai}><RefreshCw aria-hidden />Réessayer</button>}
    </div>
  )
}
