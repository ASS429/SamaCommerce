import IconeSection from '../composants/IconeSection'
import { useEffect, useState } from 'react'
import { CheckCircle2, FileSpreadsheet, FileText, Lock } from 'lucide-react'
import { Caisse as ApiCaisse, aujourdhuiIso, dateFr, fcfa, identiteBoutique, jourCourt } from '../outils/api'
import { bulle, demanderConfirmation } from '../outils/bulles'
import SceneCloture from '../composants/SceneCloture'
import { exporterPdf, montant } from '../outils/pdf'
import { exporterClasseur } from '../outils/xlsx'
import { ListeSquelette } from '../composants/Squelette'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'


export default function Caisse() {
  const [jour, definirJour] = useState<any>(null)
  const [historique, definirHistorique] = useState<any[]>([])
  const [semaine, definirSemaine] = useState<any[]>([])
  const [cloture, definirCloture] = useState(false)
  const [scene, definirScene] = useState<any>(null) // Design 3.4 — séquence de clôture
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => {
    effacer()
    surveiller(ApiCaisse.aujourdhui().then(definirJour))
    surveiller(ApiCaisse.historique().then(definirHistorique))
    surveiller(ApiCaisse.semaine().then(definirSemaine))
  }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /** Somme d'une colonne de l'historique (ligne de totaux des exports). */
  const sommeHistorique = (cle: string) => historique.reduce((a, h) => a + Number(h[cle] || 0), 0)
  // Clôturer une seconde fois met à jour la clôture du jour (le serveur ne crée pas de doublon) : on le dit.
  const dejaCloturee = historique.some((h) => (h.date || '').slice(0, 10) === aujourdhuiIso())

  const cloturer = async () => {
    if (!await demanderConfirmation(dejaCloturee ? 'Mettre à jour la clôture d’aujourd’hui avec les dernières ventes ?' : 'Fermer la caisse pour aujourd’hui ?', dejaCloturee ? 'Mettre à jour' : 'Clôturer')) return
    definirCloture(true)
    try {
      const instantane = { ...jour }
      await ApiCaisse.cloturer()
      definirScene(instantane) // déclenche la séquence de fin de journée
      charger()
    } catch (e: any) {
      bulle(e?.response ? 'La caisse n’a pas pu être clôturée' : 'Pas de réseau : la caisse n’est PAS clôturée', 'erreur')
    } finally { definirCloture(false) }
  }

  /* Le PDF de caisse est LE document de fin de journée : on le montre au
     patron, on le classe, parfois on le porte à la banque. */
  const exporterCaissePdf = () => exporterPdf('caisse-samacommerce', {
    titre: 'Caisse',
    sousTitre: `Journée du ${new Date().toLocaleDateString('fr-FR')}`,
    boutique: identiteBoutique(),
    synthese: [
      { libelle: 'Espèces', valeur: montant(jour.especes), teinte: 'vert' },
      { libelle: 'Wave', valeur: montant(jour.wave) },
      { libelle: 'Orange Money', valeur: montant(jour.orange), teinte: 'orange' },
      { libelle: 'Net du jour', valeur: montant(jour.net), teinte: 'marque' },
    ],
    colonnes: ['Date', 'Espèces', 'Wave', 'Orange', 'Net'],
    lignes: historique.map((h) => [(h.date || '').slice(0, 10), montant(Number(h.total_especes)), montant(Number(h.total_wave)), montant(Number(h.total_orange)), montant(Number(h.total_net))]),
    pied: ['TOTAL', montant(sommeHistorique('total_especes')), montant(sommeHistorique('total_wave')), montant(sommeHistorique('total_orange')), montant(sommeHistorique('total_net'))],
    alignesADroite: [1, 2, 3, 4],
    note: 'Historique des clôtures de caisse enregistrées.',
  })

  const exporterCaisseExcel = () => exporterClasseur('caisse-samacommerce', {
    onglet: 'Caisse',
    titre: 'Clôtures de caisse',
    sousTitre: `${identiteBoutique().nom} — édité le ${new Date().toLocaleDateString('fr-FR')}`,
    colonnes: [
      { entete: 'Date', largeur: 14 },
      { entete: 'Espèces', largeur: 14, type: 'montant' }, { entete: 'Wave', largeur: 14, type: 'montant' },
      { entete: 'Orange', largeur: 14, type: 'montant' }, { entete: 'Net', largeur: 14, type: 'montant' },
    ],
    lignes: historique.map((h) => [(h.date || '').slice(0, 10), Number(h.total_especes), Number(h.total_wave), Number(h.total_orange), Number(h.total_net)]),
    totaux: ['TOTAL', sommeHistorique('total_especes'), sommeHistorique('total_wave'), sommeHistorique('total_orange'), sommeHistorique('total_net')],
  })

  // Écran de chargement : des cadres qui « respirent » plutôt qu'un mot seul.
  if (!jour) {
    return (
      <>
        <div className="page-entete"><h2><IconeSection ecran="caisse" taille={34} />Caisse du jour</h2></div>
        {erreur ? <ErreurChargement erreur={erreur} surReessai={charger} /> : <ListeSquelette nombre={3} />}
      </>
    )
  }
  const maxSemaine = Math.max(1, ...semaine.map((j) => Number(j.total_encaisse)))

  return (
    <>
      {scene && <SceneCloture jour={scene} surFermeture={() => definirScene(null)} />}
      <div className="page-entete"><h2><IconeSection ecran="caisse" taille={34} />Caisse du jour</h2></div>

      {/* Le net du jour et le geste de clôture sont réunis : c'est une seule
          question (« combien j'ai fait, je ferme ? »), elle tient sur un panneau. */}
      <div className="panneau panneau-sarcelle">
        <div className="panneau-haut">
          <div style={{ minWidth: 0 }}>
            <div className="panneau-libelle">Encaissé aujourd'hui, {new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</div>
            <div className="panneau-valeur">{fcfa(jour.net)}</div>
            <div className="panneau-sous-titre">{jour.nb_ventes} vente{jour.nb_ventes > 1 ? 's' : ''}{Number(jour.total_retours) > 0 ? ` · ${fcfa(jour.total_retours)} rendus` : ''}</div>
          </div>
          <div className="panneau-haut-actions">
            <button className="panneau-bouton" onClick={exporterCaisseExcel} disabled={historique.length === 0} aria-label="Exporter en Excel"><FileSpreadsheet aria-hidden /></button>
            <button className="panneau-bouton" onClick={exporterCaissePdf} aria-label="Exporter en PDF"><FileText aria-hidden /></button>
          </div>
        </div>
        <div className="panneau-chiffres">
          <div className="panneau-chiffre"><b>{fcfa(jour.especes)}</b><span>Espèces</span></div>
          <div className="panneau-chiffre"><b>{fcfa(jour.wave)}</b><span><img src="/paiement/wave.png" alt="" width={14} height={14} />Wave</span></div>
          <div className="panneau-chiffre"><b>{fcfa(jour.orange)}</b><span><img src="/paiement/orange-money.png" alt="" width={14} height={14} />Orange</span></div>
        </div>
        <button className="panneau-appel" data-guide="caisse-cloturer" onClick={cloturer} disabled={cloture}>
          {cloture ? 'Un instant…' : dejaCloturee ? <><CheckCircle2 aria-hidden />Clôturée · mettre à jour</> : <><Lock aria-hidden />Fermer la caisse du jour</>}
        </button>
      </div>

      {Number(jour.credits) > 0 && <p className="caisse-credit">Vendu à crédit aujourd'hui : <b>{fcfa(jour.credits)}</b> (pas encore dans la caisse)</p>}

      <div className="carte">
        <div className="carte-titre">Les 7 derniers jours</div>
        {/* Chaque barre porte son montant : une hauteur seule ne se lit pas. */}
        <div className="semaine-barres">
          {semaine.map((j, i) => {
            const valeur = Number(j.total_encaisse)
            const jourJ = (j.date || '').slice(0, 10) === aujourdhuiIso()
            return (
              <div key={i} className={`semaine-jour ${jourJ ? 'aujourdhui' : ''}`}>
                <span className="semaine-valeur">{valeur ? valeur.toLocaleString('fr-FR') : '–'}</span>
                <div className="semaine-barre" style={{ height: `${Math.max(3, (valeur / maxSemaine) * 100)}%` }} />
                <span className="semaine-nom">{jourJ ? 'auj.' : jourCourt(j.date || '')}</span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="section-libelle">Caisses fermées</div>
      {historique.length === 0 && <p className="liste-vide">Aucune caisse fermée pour l'instant.</p>}
      {/* Une fiche par jour : sur téléphone, le tableau à cinq colonnes obligeait à faire défiler de côté. */}
      <div className="articles">
        {historique.map((h) => (
          <div key={h.id} className="caisse-jour">
            <div className="caisse-jour-date"><b>{dateFr((h.date || '').slice(0, 10))}</b><span>{h.nb_ventes ?? '–'} vente{Number(h.nb_ventes) > 1 ? 's' : ''}</span></div>
            <div className="caisse-jour-detail">
              <span>Espèces <b>{fcfa(Number(h.total_especes))}</b></span>
              <span>Wave <b>{fcfa(Number(h.total_wave))}</b></span>
              <span>Orange <b>{fcfa(Number(h.total_orange))}</b></span>
            </div>
            <div className="caisse-jour-net">{fcfa(Number(h.total_net))}</div>
          </div>
        ))}
      </div>
    </>
  )
}
