import { useState } from 'react'
import { Check, ReceiptText, X } from 'lucide-react'
import { fcfa } from '../outils/api'
import { sommesProbables } from '../outils/monnaie'

export type VenteTerminee = { total: number; moyen: string; client: string | null; horsLigne: boolean }

/* La vente vient d'être enregistrée : on le dit avec le MONTANT, et on aide à
 * rendre la monnaie. Rien n'est bloqué : toucher un produit commence la vente
 * suivante. Chaque billet porte la couleur du vrai billet CFA. */
export default function VenteFaite({ vente, surRecu, surFermeture }: { vente: VenteTerminee; surRecu: () => void; surFermeture: () => void }) {
  const [donne, definirDonne] = useState<number | null>(null)
  const { total, moyen, client, horsLigne } = vente
  const sommes = moyen === 'especes' ? sommesProbables(total) : []

  return (
    <div className="vente-faite">
      <div className="faite-tete" role="status">
        <span className="faite-coche"><Check aria-hidden /></span>
        <span className="faite-texte">
          <b>{fcfa(total)}</b>
          {horsLigne ? 'Gardé dans le téléphone' : moyen === 'credit' ? `Crédit noté${client ? ` : ${client}` : ''}` : 'Vendu'}
        </span>
        <button type="button" className="faite-recu" onClick={surRecu}><ReceiptText aria-hidden />Reçu</button>
        <button type="button" className="faite-fermer" onClick={surFermeture} aria-label="Fermer"><X aria-hidden /></button>
      </div>
      {sommes.length > 0 && (
        <div className="faite-monnaie">
          <div className="faite-rendre" aria-live="polite">
            {donne === null ? 'Le client donne combien ?' : <>À rendre <b>{fcfa(donne - total)}</b></>}
          </div>
          <div className="faite-billets">
            {sommes.map((s) => (
              <button key={s} type="button" className={`billet billet-${s}`} aria-pressed={donne === s} onClick={() => definirDonne(donne === s ? null : s)}>{s.toLocaleString('fr-FR')}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
