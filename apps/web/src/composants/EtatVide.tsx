import type { ReactNode } from 'react'
import type { Ecran } from '../sections/Accueil'
import IconeSection from './IconeSection'

/* Rien à montrer : l'image de la section, une phrase, et le geste pour commencer. */
export default function EtatVide({ ecran, titre, aide, action }: { ecran: Ecran; titre: string; aide?: string; action?: ReactNode }) {
  return (
    <div className="etat-vide">
      <IconeSection ecran={ecran} taille={96} />
      <div className="vide-texte">{titre}</div>
      {aide && <div className="vide-sous-titre">{aide}</div>}
      {action}
    </div>
  )
}
