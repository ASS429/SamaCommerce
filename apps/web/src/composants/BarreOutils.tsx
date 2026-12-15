import { useState, type ReactNode } from 'react'
import { ScanBarcode, Search, X } from 'lucide-react'
import type { Categorie } from '../outils/api'

/* La ligne d'outils des écrans de produits (Vendre, Stock) : les rayons en
 * images d'abord, puis chercher et scanner du côté du pouce. Elle reste en haut
 * quand la liste défile. */
export default function BarreOutils({ categories, active, surCategorie, recherche, surRecherche, surScan, surOuvrirRecherche, avant, placeholder = 'Nom du produit' }: {
  categories: Categorie[]; active: number | 'tous' | string; surCategorie: (c: number | 'tous') => void
  recherche: string; surRecherche: (texte: string) => void; surScan?: () => void; surOuvrirRecherche?: () => void
  /** Filtres posés juste après « Tous » (ex. « À racheter »). */
  avant?: ReactNode; placeholder?: string
}) {
  const [ouverte, definirOuverte] = useState(recherche !== '')
  return (
    <div className="outils-rangee">
      {ouverte ? (
        <div className="outils-recherche">
          <Search aria-hidden />
          <input value={recherche} onChange={(e) => surRecherche(e.target.value)} placeholder={placeholder} aria-label="Chercher" enterKeyHint="search" autoFocus />
          <button type="button" aria-label="Fermer la recherche" onClick={() => { surRecherche(''); definirOuverte(false) }}><X aria-hidden /></button>
        </div>
      ) : (
        <>
          <div className="outils-rayons">
            <button type="button" className={`puce ${active === 'tous' ? 'actif' : ''}`} aria-pressed={active === 'tous'} onClick={() => surCategorie('tous')}>Tous</button>
            {avant}
            {categories.map((c) => (
              <button key={c.id} type="button" className={`puce ${active === c.id ? 'actif' : ''}`} aria-pressed={active === c.id} onClick={() => surCategorie(c.id)}>
                <span aria-hidden="true">{c.emoji}</span> {c.nom}
              </button>
            ))}
          </div>
          <button type="button" className="outil" aria-label="Chercher" onClick={() => { surOuvrirRecherche?.(); definirOuverte(true) }}><Search aria-hidden /></button>
        </>
      )}
      {surScan && <button type="button" className="outil" aria-label="Scanner un code-barres" onClick={surScan}><ScanBarcode aria-hidden /></button>}
    </div>
  )
}
