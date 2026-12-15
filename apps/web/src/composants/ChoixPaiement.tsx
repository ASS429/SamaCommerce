import { X } from 'lucide-react'
import { fcfa } from '../outils/api'
import { MOYENS_PAIEMENT, type MoyenPaiement } from '../outils/paiements'
import IconeSection from './IconeSection'

/* Choisir comment l'argent est arrivé : le même damier qu'à l'encaissement,
 * un seul geste à apprendre. Pendant l'envoi, plus rien ne part une seconde fois. */
export default function ChoixPaiement({ titre, montant, envoi = null, surChoix, surFermeture }: {
  titre: string
  montant?: number
  envoi?: MoyenPaiement | null
  surChoix: (m: MoyenPaiement) => void
  surFermeture: () => void
}) {
  return (
    <div className="fenetre-calque" onClick={() => { if (!envoi) surFermeture() }}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-label={titre} onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><span>{titre}</span><button type="button" aria-label="Annuler" disabled={!!envoi} onClick={surFermeture}><X aria-hidden /></button></div>
        {montant != null && <div className="payer-montant">{fcfa(montant)}</div>}
        <div className="payer-moyens payer-trois">
          {MOYENS_PAIEMENT.map((m) => (
            <button key={m.id} type="button" className={`payer-moyen payer-${m.id} ${envoi === m.id ? 'en-cours' : ''}`} disabled={!!envoi} onClick={() => surChoix(m.id)}>
              {envoi === m.id ? <span className="rond-attente" aria-hidden="true" />
                : m.logo ? <img src={m.logo} alt="" width={54} height={54} /> : <IconeSection ecran="caisse" taille={58} />}
              <span>{envoi === m.id ? 'Un instant…' : m.libelle}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
