/* Tableau de bord MULTI-BOUTIQUE.
 *
 * Le reste de l'application est cloisonné : chaque écran ne montre que la
 * boutique active. Cette page est la seule exception, et c'est sa raison
 * d'être — comparer ses points de vente sans basculer de l'un à l'autre en
 * retenant les chiffres de tête.
 *
 * Lecture sans lire : une carte par boutique, la meilleure du jour porte une
 * médaille, et les alertes (rupture, dette) sont en rouge.
 */

import IconeSection from '../composants/IconeSection'
import { useEffect, useState } from 'react'
import { ArrowRightLeft, CalendarDays, ChartColumn, CircleCheck, Info, Package, Trophy, TriangleAlert, Wallet } from 'lucide-react'
import { Boutiques as ApiBoutiques, enregistrerUtilisateur, lireUtilisateur, fcfa, type LigneBoutique, type DonneesTableauBord } from '../outils/api'
import { bulle } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import Avatar from '../composants/Avatar'
import EtatVide from '../composants/EtatVide'
import type { Ecran } from './Accueil'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

export default function TableauBordBoutiques({ surNavigation }: { surNavigation?: (e: Ecran) => void }) {
  const [donnees, definirDonnees] = useState<DonneesTableauBord | null>(null)
  const [chargement, definirChargement] = useState(true)
  const [activation, definirActivation] = useState<number | null>(null)
  const { erreur, surveiller, effacer } = useErreurChargement()
  const boutiqueActiveId = lireUtilisateur()?.boutique_active_id

  const charger = () => { effacer(); surveiller(ApiBoutiques.tableauDeBord().then(definirDonnees)).finally(() => definirChargement(false)) }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const activer = async (b: LigneBoutique) => {
    if (activation !== null) return
    definirActivation(b.id)
    try { await ApiBoutiques.activer(b.id) } catch (e: any) {
      definirActivation(null)
      bulle(e?.response ? 'Le changement de boutique a échoué : réessayez' : 'Pas de réseau : vous restez dans la même boutique', 'erreur')
      return
    }
    const u = lireUtilisateur()
    if (u) enregistrerUtilisateur({ ...u, boutique_active_id: b.id })
    // Rechargement complet : tout l'écran dépend de la boutique active.
    window.location.reload()
  }

  const total = donnees?.total
  const valeur = (v: string | number | undefined) => (chargement ? '…' : v ?? '—')

  return (
    <>
      <div className="page-entete"><h2><IconeSection ecran="boutiques" taille={34} />Toutes mes boutiques</h2></div>

      <div className="grille-mesures">
        <div className="mesure"><div className="mesure-libelle">Encaissé aujourd'hui</div><div className="mesure-valeur" style={{ color: 'var(--vert-profond)' }}>{valeur(total && fcfa(total.ca_jour))}</div></div>
        <div className="mesure"><div className="mesure-libelle">Ventes du jour</div><div className="mesure-valeur">{valeur(total?.nb_ventes_jour)}</div></div>
        <div className="mesure"><div className="mesure-libelle">Ce mois</div><div className="mesure-valeur" style={{ color: 'var(--marque)' }}>{valeur(total && fcfa(total.ca_mois))}</div></div>
        <div className="mesure"><div className="mesure-libelle">Boutiques</div><div className="mesure-valeur">{valeur(total?.nb_boutiques)}</div></div>
      </div>

      {total && (total.ruptures > 0 || total.credits_impayes > 0) && (
        <div className="carte alerte-boutiques">
          <div className="carte-titre"><TriangleAlert aria-hidden />À surveiller</div>
          <div className="lignes-simples">
            {total.ruptures > 0 && <div className="ligne-simple"><span className="ligne-simple-texte"><b>Produits épuisés</b><small>toutes boutiques</small></span><span className="ligne-simple-valeur rouge">{total.ruptures}</span></div>}
            {total.credits_impayes > 0 && <div className="ligne-simple"><span className="ligne-simple-texte"><b>Dettes des clients</b><small>pas encore payées</small></span><span className="ligne-simple-valeur rouge">{fcfa(total.credits_impayes)}</span></div>}
          </div>
        </div>
      )}

      <div className="section-libelle">Boutique par boutique</div>

      {chargement && <ListeSquelette nombre={2} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && !donnees && <EtatVide ecran="boutiques" titre="Rien à montrer pour l'instant" aide="Vérifiez votre connexion, puis réessayez." />}

      <div className="articles">
        {!chargement && donnees?.boutiques.map((b) => {
          const estActive = b.id === boutiqueActiveId
          const meilleure = donnees.meilleure?.id === b.id && donnees.boutiques.length > 1 && b.ca_jour > 0
          return (
            <div key={b.id} className={`credit-fiche client-fiche sans-dette ${estActive ? 'boutique-ouverte' : ''}`}>
              <div className="credit-haut">
                <Avatar photo={b.photo} icone={b.photo ? undefined : (b.emoji || '🏪')} nom={b.nom} taille={50} rayon={16} />
                <span className="credit-identite">
                  <b>{b.nom}</b>
                  <span>{b.nb_ventes_jour} vente{b.nb_ventes_jour > 1 ? 's' : ''} aujourd'hui{b.est_principale ? ' · principale' : ''}</span>
                  {meilleure && <span className="badge-meilleure"><Trophy aria-hidden />Meilleure du jour</span>}
                </span>
                <span className="boutique-jour">
                  <b style={{ color: b.ca_jour > 0 ? 'var(--vert-profond)' : 'var(--attenue)' }}>{fcfa(b.ca_jour)}</b>
                  <small>aujourd'hui</small>
                </span>
              </div>

              <div className="boutique-chiffres">
                <span><CalendarDays aria-hidden /><b>{fcfa(b.ca_mois)}</b> ce mois</span>
                <span><Package aria-hidden /><b>{b.nb_produits}</b> produits</span>
                {b.ruptures > 0 && <span className="rouge"><TriangleAlert aria-hidden /><b>{b.ruptures}</b> épuisé{b.ruptures > 1 ? 's' : ''}</span>}
                {b.ruptures === 0 && b.stock_faible > 0 && <span className="ambre"><TriangleAlert aria-hidden /><b>{b.stock_faible}</b> presque fini{b.stock_faible > 1 ? 's' : ''}</span>}
                {b.credits_impayes > 0 && <span className="rouge"><Wallet aria-hidden /><b>{fcfa(b.credits_impayes)}</b> de dettes</span>}
              </div>

              <div className="credit-actions">
                {estActive
                  ? <span className="fa-bouton fa-actif"><CircleCheck aria-hidden />Vous travaillez ici</span>
                  : <button className="fa-bouton fa-aller" disabled={activation !== null} onClick={() => activer(b)}><ArrowRightLeft aria-hidden />{activation === b.id ? 'Un instant…' : 'Travailler ici'}</button>}
                {estActive && surNavigation && <button className="fa-bouton fa-appeler" onClick={() => surNavigation('rapports')}><ChartColumn aria-hidden />Ses chiffres</button>}
              </div>
            </div>
          )
        })}
      </div>

      <p className="fiche-note" style={{ marginTop: 14 }}>
        <Info aria-hidden />
        <span>Seule cette page réunit vos boutiques. Partout ailleurs (stock, ventes, caisse, chiffres), vous ne voyez que la boutique où vous travaillez.</span>
      </p>
    </>
  )
}
