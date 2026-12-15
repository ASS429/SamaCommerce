import IconeSection from '../composants/IconeSection'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Plus, StickyNote, Ticket, X } from 'lucide-react'
import EtatVide from '../composants/EtatVide'
import { fermerSeulementParRetour } from '../outils/fenetres'
import { Retours as ApiRetours, dateFr, fcfa, type Vente } from '../outils/api'
import { bulle } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import { iconeProduit } from '../outils/iconeProduit'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

/* Comment le client est remboursé : quatre images plutôt qu'une liste déroulante. */
const REMBOURSEMENTS: { valeur: string; image: ReactNode; libelle: string }[] = [
  { valeur: 'avoir', image: <Ticket aria-hidden />, libelle: 'Bon d’achat' },
  { valeur: 'especes', image: <IconeSection ecran="caisse" taille={40} />, libelle: 'Espèces' },
  { valeur: 'wave', image: <img src="/paiement/wave.png" alt="" width={38} height={38} />, libelle: 'Wave' },
  { valeur: 'orange', image: <img src="/paiement/orange-money.png" alt="" width={38} height={38} />, libelle: 'Orange' },
]

export default function Retours() {
  const [liste, definirListe] = useState<any[]>([])
  const [chiffres, definirChiffres] = useState<any>(null)
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => {
    effacer()
    surveiller(ApiRetours.lister().then(definirListe)).finally(() => definirChargement(false))
    ApiRetours.statistiques().then(definirChiffres).catch(() => {})
  }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="retours" taille={34} />Retours</h2>
        <div className="page-actions"><button className="bouton-principal" data-guide="retours-nouveau" onClick={() => definirFenetreOuverte(true)}><Plus aria-hidden />Noter un retour</button></div>
      </div>

      <div className="grille-mesures trois">
        <div className="mesure"><div className="mesure-libelle">Retours</div><div className="mesure-valeur">{chiffres ? chiffres.nb_retours : '…'}</div></div>
        <div className="mesure"><div className="mesure-libelle">Rendu en tout</div><div className="mesure-valeur" style={{ color: 'var(--rouge)' }}>{chiffres ? fcfa(chiffres.total_rembourse) : '…'}</div></div>
        <div className="mesure"><div className="mesure-libelle">Aujourd'hui</div><div className="mesure-valeur">{chiffres ? fcfa(chiffres.rembourse_jour) : '…'}</div></div>
      </div>

      {chargement && <ListeSquelette nombre={3} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && liste.length === 0 && <EtatVide ecran="retours" titre="Aucun retour" aide="Tant mieux : vos clients gardent ce qu'ils achètent." />}

      <div className="articles">
        {!chargement && liste.map((r) => {
          const moyen = REMBOURSEMENTS.find((m) => m.valeur === r.moyen_remboursement)
          return (
            <div key={r.id} className="credit-fiche retour-fiche">
              <div className="credit-haut">
                <span className="barre-icone grand" aria-hidden="true">{iconeProduit(r.nom_produit)}</span>
                <div className="credit-identite">
                  <b>{r.nom_produit}</b>
                  <span>{r.quantite} rendu{r.quantite > 1 ? 's' : ''} · le {dateFr((r.cree_le || '').slice(0, 10))}</span>
                  {r.motif && <span className="credit-date"><StickyNote aria-hidden />{r.motif}</span>}
                </div>
                <div className="credit-montant">−{fcfa(Number(r.montant_rembourse))}<span className="commande-statut attente">{moyen?.libelle || r.moyen_remboursement || 'Bon d’achat'}</span></div>
              </div>
            </div>
          )
        })}
      </div>

      {fenetreOuverte && <FenetreRetour surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); charger() }} />}
    </>
  )
}

function FenetreRetour({ surFermeture, surEnregistrement }: { surFermeture: () => void; surEnregistrement: () => void }) {
  // Chargées à l'ouverture seulement : les 300 ventes les plus récentes qui
  // peuvent encore être rendues (avant : tout l'historique, à chaque visite).
  const [ventes, definirVentes] = useState<Vente[] | null>(null)
  useEffect(() => { ApiRetours.ventesRetournables().then(definirVentes).catch(() => definirVentes([])) }, [])
  const [venteId, definirVenteId] = useState('')
  const [quantite, definirQuantite] = useState('1')
  const [motif, definirMotif] = useState('')
  const [moyen, definirMoyen] = useState('avoir')
  const [envoi, definirEnvoi] = useState(false)
  const envoiEnCours = useRef(false)

  const enregistrer = async () => {
    if (!venteId) return bulle('Choisissez la vente rendue', 'erreur')
    if (envoiEnCours.current) return // deux touchers rembourseraient deux fois
    envoiEnCours.current = true; definirEnvoi(true)
    try { const d = await ApiRetours.creer(Number(venteId), Number(quantite) || 1, motif || undefined, moyen); bulle(d.message, 'succes'); surEnregistrement() }
    catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'Le retour n’a pas pu être noté' : 'Pas de réseau : le retour n’est PAS noté'), 'erreur') } finally { envoiEnCours.current = false; definirEnvoi(false) }
  }

  const vente = ventes?.find((v) => String(v.id) === venteId)

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-retour" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="retours" taille={38} /><span id="titre-retour">Un client rend un produit</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <div className="groupe-champ"><label htmlFor="retour-vente">Quelle vente ?</label>
          <select id="retour-vente" value={venteId} onChange={(e) => definirVenteId(e.target.value)} disabled={!ventes}>
            <option value="">{!ventes ? 'Chargement des ventes…' : ventes.length ? 'Choisir une vente' : 'Aucune vente à rendre'}</option>
            {(ventes ?? []).map((v) => <option key={v.id} value={v.id}>{iconeProduit(v.nom_produit)} {v.nom_produit} · {fcfa(Number(v.total))} · {dateFr((v.cree_le || '').slice(0, 10))}</option>)}
          </select>
        </div>
        {vente && <p className="carte-aide">{iconeProduit(vente.nom_produit)} {vente.nom_produit}, vendu {fcfa(Number(vente.total))}</p>}
        <div className="champs-duo">
          <div className="groupe-champ"><label htmlFor="retour-quantite">Combien rendus</label><input id="retour-quantite" type="number" inputMode="numeric" min={1} max={vente?.quantite} value={quantite} onChange={(e) => definirQuantite(e.target.value)} /></div>
          <div className="groupe-champ"><label htmlFor="retour-motif">Pourquoi</label><input id="retour-motif" value={motif} onChange={(e) => definirMotif(e.target.value)} placeholder="Abîmé, erreur…" /></div>
        </div>
        <div className="groupe-champ"><label>Comment vous le remboursez</label></div>
        <div className="choix-rangee">
          {REMBOURSEMENTS.map((m) => (
            <button key={m.valeur} type="button" className={`choix-option ${moyen === m.valeur ? 'choisi' : ''}`} onClick={() => definirMoyen(m.valeur)} aria-pressed={moyen === m.valeur}>
              <span className="choix-icone">{m.image}</span><span>{m.libelle}</span>
            </button>
          ))}
        </div>
        <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : 'Noter le retour'}</button></div>
      </div>
    </div>
  )
}
