import { useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Ecran } from '../sections/Accueil'
import { traduire } from '../outils/traductions'
import { useRetourFerme } from '../outils/useEcran'
import { vibration } from '../outils/vibrations'
import IconeSection from './IconeSection'

/* Barre du bas : une pilule posée sur l'écran, sous le pouce. « Plus » ne fait pas
 * surgir une autre fenêtre : c'est la pilule elle-même qui grandit et montre
 * toutes les sections, chacune avec son image. Les mots ne disparaissent jamais :
 * une image seule ne dit pas ce qu'elle déclenche. */
const TOUTES: Ecran[] = ['vente', 'stock', 'credits', 'rapports', 'clients', 'categories', 'caisse', 'inventaire', 'ia',
  'commandes', 'fournisseurs', 'livraisons', 'retours', 'equipe', 'boutiques', 'profil']

export default function NavigationBas({ ecran, peutVoir, surNavigation }: { ecran: Ecran; peutVoir: (e: Ecran) => boolean; surNavigation: (e: Ecran) => void }) {
  const [ouvert, definirOuvert] = useState(false)
  useRetourFerme(ouvert, () => definirOuvert(false))

  const aller = (e: Ecran) => { vibration.toucher(); definirOuvert(false); surNavigation(e) }

  /* Au centre, le geste du métier : Vendre, ou la principale section restante si
     le commerçant l'a masquée. De chaque côté, les deux premières sections utiles :
     jamais un bouton mort dans la barre. */
  const centre = (['vente', 'stock', 'rapports'] as Ecran[]).find(peutVoir)
  const [gauche, droite] = (['rapports', 'stock', 'credits', 'clients', 'inventaire'] as Ecran[]).filter((e) => e !== centre && peutVoir(e))

  const bouton = (e: Ecran | undefined): ReactNode => e
    ? (
      <button type="button" className={`bouton-nav ${!ouvert && ecran === e ? 'actif' : ''}`} aria-current={ecran === e ? 'page' : undefined} onClick={() => aller(e)}>
        <IconeSection ecran={e} taille={30} /><span>{traduire('nav.' + e)}</span>
      </button>
    )
    : <span className="bouton-nav" aria-hidden="true" />

  return (
    <>
      <div className={`nav-voile ${ouvert ? 'ouvert' : ''}`} onClick={() => definirOuvert(false)} aria-hidden="true" />
      <nav className={`navigation-bas ${ouvert ? 'ouverte' : ''}`} aria-label="Navigation">
        <div className="nav-menu" inert={!ouvert}>
          <div className="nav-menu-titre">{traduire('plus.titre')}</div>
          <div className="nav-grille">
            {TOUTES.filter(peutVoir).map((e) => (
              <button key={e} type="button" className={`nav-tuile ${ecran === e ? 'actif' : ''}`} onClick={() => aller(e)}>
                <IconeSection ecran={e} taille={48} /><span>{traduire('nav.' + e)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="nav-barre">
          {bouton('accueil')}
          {bouton(gauche)}
          {centre ? (
            <button type="button" className={`bouton-central ${!ouvert && ecran === centre ? 'actif' : ''}`} aria-current={ecran === centre ? 'page' : undefined} onClick={() => aller(centre)}>
              <span className="bouton-central-rond"><IconeSection ecran={centre} taille={40} /></span><span>{traduire('nav.' + centre)}</span>
            </button>
          ) : <span className="bouton-nav" aria-hidden="true" />}
          {bouton(droite)}
          <button type="button" className={`bouton-nav ${ouvert ? 'actif' : ''}`} aria-expanded={ouvert} onClick={() => { vibration.toucher(); definirOuvert((o) => !o) }}>
            {ouvert ? <X size={30} strokeWidth={2.6} aria-hidden /> : <IconeSection ecran="plus" taille={30} />}
            <span>{ouvert ? traduire('commun.fermer') : 'Plus'}</span>
          </button>
        </div>
      </nav>
    </>
  )
}
