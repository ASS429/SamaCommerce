import { Search, X } from 'lucide-react'

/* Une barre de recherche : la loupe dit à quoi elle sert, la croix efface d'un toucher. */
export default function ChampRecherche({ valeur, surValeur, placeholder, autoFocus = false }: {
  valeur: string; surValeur: (v: string) => void; placeholder: string; autoFocus?: boolean
}) {
  return (
    <div className="champ-recherche">
      <Search aria-hidden />
      <input type="search" value={valeur} onChange={(e) => surValeur(e.target.value)} placeholder={placeholder} aria-label={placeholder} enterKeyHint="search" autoFocus={autoFocus} />
      {valeur && <button type="button" aria-label="Effacer" onClick={() => surValeur('')}><X aria-hidden /></button>}
    </div>
  )
}
