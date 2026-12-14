import { useEffect, useRef } from 'react'
import type { Ecran } from '../sections/Accueil'
import Compteur from './Compteur'
import IconeSection from './IconeSection'

/* Haut de l'accueil sur téléphone : l'argent du jour, sous l'auvent de la
 * boutique. Le bandeau DÉFILE avec la page (il occupait 210 px en permanence) ;
 * quand le montant sort de l'écran, l'en-tête le reprend en petit. */
export default function BandeauAccueil({ chiffres, nbAlertes, surNavigation, surMontantVisible }: {
  chiffres: { ca: number; articles: number; stock: number }; nbAlertes: number
  surNavigation: (e: Ecran) => void; surMontantVisible: (visible: boolean) => void
}) {
  const montant = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const guetteur = new IntersectionObserver(([e]) => surMontantVisible(e.isIntersecting))
    guetteur.observe(montant.current!)
    return () => guetteur.disconnect()
  }, [surMontantVisible])

  const enNombre = (n: number) => n.toLocaleString('fr-FR')
  return (
    <div className="bandeau-accueil">
      <div className="bandeau-montant" ref={montant}>
        <span>Encaissé aujourd'hui</span>
        <Compteur valeur={chiffres.ca} className="police-titre bandeau-ca" />
      </div>
      <div className="auvent" aria-hidden="true" />
      <div className="bandeau-cartes">
        <div className="carte-jour"><IconeSection ecran="vente" taille={42} /><span><Compteur valeur={chiffres.articles} format={enNombre} className="carte-jour-valeur" />Vendus</span></div>
        {/* « En stock » compte des ARTICLES. Quand un produit s'épuise, la case devient une alerte sur laquelle agir. */}
        <button type="button" className={`carte-jour ${nbAlertes ? 'alerte' : ''}`} onClick={() => surNavigation('stock')}>
          <IconeSection ecran="stock" taille={42} />
          <span><Compteur valeur={nbAlertes || chiffres.stock} format={enNombre} className="carte-jour-valeur" />{nbAlertes ? 'À racheter' : 'En stock'}</span>
        </button>
      </div>
    </div>
  )
}
