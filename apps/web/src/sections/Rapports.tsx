import IconeSection from '../composants/IconeSection'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Filler } from 'chart.js'
import { Line, Doughnut } from 'react-chartjs-2'
import { FileSpreadsheet, FileText, Gauge, HandCoins, Layers, ReceiptText, TrendingUp, Trophy, Users, Wallet } from 'lucide-react'
import { Ventes, Statistiques, identiteBoutique, dateFr, fcfa, type IndicateursChiffres, type Vente } from '../outils/api'
import { exporterPdf, montant } from '../outils/pdf'
import { exporterClasseur } from '../outils/xlsx'
import { iconeProduit } from '../outils/iconeProduit'
import { libellePaiement } from '../outils/paiements'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Filler)

/** Couleurs de l'anneau des paiements, reprises telles quelles par la légende. */
const COULEURS_PAIEMENT = ['#10B981', '#3B82F6', '#F59E0B', '#A855F7', '#EC4899']

type Periode = 'jour' | 'semaine' | 'mois' | 'tout'

/** Libellés courts de l'interrupteur segmenté (quatre cases sur 320 px). */
const PERIODE_COURT: Record<Periode, string> = { jour: 'Jour', semaine: 'Semaine', mois: 'Mois', tout: 'Tout' }

export default function Rapports() {
  // Encaissé, en attente et crédits, calculés par le serveur : l'écran
  // téléchargeait tout l'historique des ventes pour les additionner.
  const [donnees, definirDonnees] = useState<IndicateursChiffres | null>(null)
  const [parJour, definirParJour] = useState<any[]>([])
  const [paiements, definirPaiements] = useState<any[]>([])
  const [meilleurs, definirMeilleurs] = useState<any[]>([])
  const [marge, definirMarge] = useState<any[]>([])
  const [rotation, definirRotation] = useState<any[]>([])
  const [clients, definirClients] = useState<any[]>([])
  const [marchandage, definirMarchandage] = useState<any>(null)
  const [periode, definirPeriode] = useState<Periode>('tout')
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()
  const [historique, definirHistorique] = useState<Vente[]>([])
  const [pageHistorique, definirPageHistorique] = useState(0)
  const [dernierePage, definirDernierePage] = useState(1)
  const [chargementHistorique, definirChargementHistorique] = useState(false)
  const sentinelle = useRef<HTMLDivElement>(null)

  const chargerSuite = useCallback(async () => {
    if (chargementHistorique) return
    const suivante = pageHistorique + 1
    if (pageHistorique > 0 && suivante > dernierePage) return
    definirChargementHistorique(true)
    try { const p = await Ventes.page(suivante, 15); definirHistorique((h) => [...h, ...p.data]); definirPageHistorique(p.current_page); definirDernierePage(p.last_page) }
    finally { definirChargementHistorique(false) }
  }, [chargementHistorique, pageHistorique, dernierePage])

  useEffect(() => { chargerSuite() /* page 1 au montage */ }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const element = sentinelle.current; if (!element) return
    const observateur = new IntersectionObserver((e) => { if (e[0].isIntersecting) chargerSuite() }, { rootMargin: '120px' })
    observateur.observe(element); return () => observateur.disconnect()
  }, [chargerSuite])

  const charger = () => {
    effacer()
    // `chargement` sert à afficher des cadres qui « respirent » plutôt que des
    // 0 F trompeurs : voir un chiffre d'affaires à zéro fait paniquer.
    Promise.all([
      surveiller(Statistiques.indicateurs({ jour: debutDe('jour').toISOString(), semaine: debutDe('semaine').toISOString(), mois: debutDe('mois').toISOString() }).then(definirDonnees)),
      surveiller(Statistiques.ventesParJour().then(definirParJour)),
      surveiller(Statistiques.paiements().then(definirPaiements)),
      surveiller(Statistiques.meilleursProduits().then(definirMeilleurs)),
    ]).finally(() => definirChargement(false))
    Statistiques.margeCategorie().then(definirMarge).catch(() => {}); Statistiques.rotationStock().then(definirRotation).catch(() => {}); Statistiques.meilleursClients().then(definirClients).catch(() => {})
    Statistiques.marchandage().then(definirMarchandage).catch(() => {})
  }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const debutDe = (p: Periode) => { const d = new Date(); if (p === 'jour') d.setHours(0,0,0,0); else if (p === 'semaine') d.setDate(d.getDate()-7); else if (p === 'mois') d.setMonth(d.getMonth()-1); else return new Date(0); return d }
  const sommePeriode = (p: Periode) => donnees?.encaisse[p] ?? 0

  const indicateurs = useMemo(() => {
    const rembourses = donnees?.credits.rembourses ?? 0
    const impayes = donnees?.credits.impayes ?? 0
    return {
      encaisse: donnees?.encaisse[periode] ?? 0,
      attente: donnees?.attente[periode] ?? 0,
      credits: impayes,
      taux: rembourses + impayes > 0 ? (rembourses / (rembourses + impayes)) * 100 : 0,
    }
  }, [donnees, periode])

  const LIBELLE_PERIODE: Record<Periode, string> = {
    jour: "Aujourd'hui", semaine: 'Cette semaine', mois: 'Ce mois', tout: 'Depuis le début',
  }

  const exporterChiffresPdf = () => exporterPdf('chiffres-samacommerce', {
    titre: 'Chiffres',
    sousTitre: `Période : ${LIBELLE_PERIODE[periode]}`,
    boutique: identiteBoutique(),
    synthese: [
      { libelle: 'CA encaissé', valeur: montant(indicateurs.encaisse), teinte: 'vert' },
      { libelle: 'En attente', valeur: montant(indicateurs.attente), teinte: 'orange' },
      { libelle: 'Crédits impayés', valeur: montant(indicateurs.credits), teinte: 'rouge' },
      { libelle: 'Taux de remboursement', valeur: `${indicateurs.taux.toFixed(0)} %` },
    ],
    colonnes: ['Produit', 'Quantité', 'Montant'],
    lignes: meilleurs.map((m) => [m.produit, String(m.total_quantite), montant(Number(m.total_montant))]),
    pied: ['TOTAL', String(meilleurs.reduce((a, m) => a + Number(m.total_quantite), 0)), montant(meilleurs.reduce((a, m) => a + Number(m.total_montant), 0))],
    alignesADroite: [1, 2],
    note: 'Classement des produits les plus vendus sur la période retenue.',
  })

  const exporterChiffresExcel = () => exporterClasseur('chiffres-samacommerce', {
    onglet: 'Chiffres',
    titre: 'Chiffres de la boutique',
    sousTitre: `${identiteBoutique().nom} — ${LIBELLE_PERIODE[periode]} — édité le ${new Date().toLocaleDateString('fr-FR')}`,
    colonnes: [
      { entete: 'Produit', largeur: 32 },
      { entete: 'Quantité vendue', largeur: 16, type: 'nombre' },
      { entete: 'Montant', largeur: 16, type: 'montant' },
    ],
    lignes: meilleurs.map((m) => [m.produit, Number(m.total_quantite), Number(m.total_montant)]),
    totaux: ['TOTAL', meilleurs.reduce((a, m) => a + Number(m.total_quantite), 0), meilleurs.reduce((a, m) => a + Number(m.total_montant), 0)],
  })

  return (
    <>
      {erreur && <ErreurChargement erreur={erreur} surReessai={charger} compacte />}
      <div className="page-entete">
        <h2><IconeSection ecran="rapports" taille={34} />Chiffres</h2>
        <div className="page-actions">
          <button className="bouton-secondaire" onClick={exporterChiffresExcel} disabled={meilleurs.length === 0}><FileSpreadsheet aria-hidden />Excel</button>
          <button className="bouton-secondaire" onClick={exporterChiffresPdf}><FileText aria-hidden />PDF</button>
        </div>
      </div>

      {/* La période se choisit d'un doigt, le choix courant reste visible. */}
      <div className="segments">
        {(['jour', 'semaine', 'mois', 'tout'] as Periode[]).map((p) => (
          <button key={p} className={`segment ${periode === p ? 'allume' : ''}`} onClick={() => definirPeriode(p)} aria-pressed={periode === p}>
            {PERIODE_COURT[p]}
          </button>
        ))}
      </div>

      <div className="kpi-rangee">
        <div className="kpi" style={{ background: 'var(--panneau-vert)' }}>
          <div className="kpi-libelle">Encaissé</div>
          <div className="kpi-valeur">{chargement ? <span className="pulsation">…</span> : fcfa(indicateurs.encaisse)}</div>
          <div className="kpi-detail">{LIBELLE_PERIODE[periode]}</div>
        </div>
        {marchandage && marchandage.nb > 0 ? (
          <div className="kpi" style={{ background: 'var(--panneau-violet)' }}>
            <div className="kpi-libelle">Bénéfice</div>
            <div className="kpi-valeur">{fcfa(marchandage.marge)}</div>
            <div className="kpi-detail">{marchandage.taux_marge} % de ce qui est vendu</div>
          </div>
        ) : (
          <div className="kpi" style={{ background: 'var(--panneau-violet)' }}>
            <div className="kpi-libelle">Crédits rendus</div>
            <div className="kpi-valeur">{chargement ? <span className="pulsation">…</span> : `${indicateurs.taux.toFixed(0)} %`}</div>
            <div className="kpi-detail">{fcfa(indicateurs.credits)} restent dus</div>
          </div>
        )}
      </div>

      <div className="grille-mesures">
        <div className="mesure"><div className="mesure-libelle">En attente</div><div className="mesure-valeur" style={{ color: 'var(--orange)' }}>{fcfa(indicateurs.attente)}</div></div>
        <div className="mesure"><div className="mesure-libelle">Crédits en cours</div><div className="mesure-valeur" style={{ color: 'var(--rouge)' }}>{fcfa(indicateurs.credits)}</div></div>
        <div className="mesure"><div className="mesure-libelle">Aujourd'hui</div><div className="mesure-valeur" style={{ color: 'var(--vert)' }}>{fcfa(sommePeriode('jour'))}</div></div>
        <div className="mesure"><div className="mesure-libelle">Depuis le début</div><div className="mesure-valeur" style={{ color: 'var(--bleu)' }}>{fcfa(sommePeriode('tout'))}</div></div>
      </div>

      <div className="carte"><div className="carte-titre"><TrendingUp aria-hidden />Ventes par jour</div>
        {parJour.length === 0 ? <div className="vide-sous-titre">Pas encore de ventes</div> : (
          <Line data={{ labels: parJour.map((r) => `${String(r.date).slice(8, 10)}/${String(r.date).slice(5, 7)}`), datasets: [{ label: 'Montant', data: parJour.map((r) => Number(r.total_montant)), borderColor: '#7C3AED', backgroundColor: 'rgba(124,58,237,.15)', tension: 0.3, fill: true }] }}
            options={{ plugins: { legend: { display: false } }, scales: { y: { ticks: { callback: (v) => Number(v).toLocaleString('fr-FR') } } } }}
            aria-label={`Ventes par jour : ${parJour.map((r) => `${String(r.date).slice(8, 10)}/${String(r.date).slice(5, 7)} ${fcfa(Number(r.total_montant))}`).join(', ')}`} />
        )}
      </div>
      {/* Des barres horizontales portent le nom, l'image et la quantité sur la même ligne. */}
      <div className="carte"><div className="carte-titre"><Trophy aria-hidden />Ce qui se vend le plus</div>
        {meilleurs.length === 0 ? <div className="vide-sous-titre">Pas encore de ventes</div> : (
          <div className="liste-barres">
            {meilleurs.slice(0, 6).map((m, i) => {
              const max = Math.max(1, ...meilleurs.map((x) => Number(x.total_quantite)))
              return (
                <div key={m.produit} className={`ligne-barre rang-${Math.min(i + 1, 4)}`}>
                  <div className="barre-entete">
                    <span className="barre-rang">{i + 1}</span>
                    <span className="barre-icone" aria-hidden="true">{iconeProduit(m.produit)}</span>
                    <span className="barre-nom">{m.produit}</span>
                    <span className="barre-valeur">{m.total_quantite} vendus</span>
                  </div>
                  <div className="barre-piste"><div className="barre-remplissage" style={{ width: `${(Number(m.total_quantite) / max) * 100}%` }} /></div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <div className="carte"><div className="carte-titre"><Wallet aria-hidden />Comment les clients paient</div>
        {paiements.length === 0 ? <div className="vide-sous-titre">Pas encore de ventes</div> : (
          <>
            <div style={{ maxWidth: 220, margin: '0 auto' }}>
              <Doughnut data={{
                labels: paiements.map((p) => libellePaiement(p.moyen_paiement)),
                datasets: [{ data: paiements.map((p) => Number(p.total_montant)), backgroundColor: COULEURS_PAIEMENT, borderWidth: 0 }],
              }} options={{ plugins: { legend: { display: false } }, cutout: '62%' }}
              aria-label={`Comment les clients paient : ${paiements.map((p) => `${libellePaiement(p.moyen_paiement)} ${fcfa(Number(p.total_montant))}`).join(', ')}`} />
            </div>
            {/* Légende écrite : les parts d'un anneau se comparent mal à l'œil. */}
            <div className="liste-barres" style={{ marginTop: 14 }}>
              {(() => {
                const somme = paiements.reduce((a, p) => a + Number(p.total_montant), 0) || 1
                return paiements.map((p, i) => (
                  <div key={p.moyen_paiement} className="barre-entete">
                    <span className="barre-pastille" aria-hidden="true" style={{ background: COULEURS_PAIEMENT[i % COULEURS_PAIEMENT.length] }} />
                    <span className="barre-nom">{libellePaiement(p.moyen_paiement)}</span>
                    <span className="barre-valeur">{fcfa(Number(p.total_montant))} · {Math.round((Number(p.total_montant) / somme) * 100)} %</span>
                  </div>
                ))
              })()}
            </div>
          </>
        )}
      </div>

      {marchandage && marchandage.nb > 0 && (
        <div className="carte"><div className="carte-titre"><HandCoins aria-hidden />Prix discutés</div>
          <div className="grille-mesures">
            <div className="mesure"><div className="mesure-libelle">Bénéfice</div><div className="mesure-valeur" style={{ color: 'var(--vert)' }}>{fcfa(marchandage.marge)}</div></div>
            <div className="mesure"><div className="mesure-libelle">Part du prix</div><div className="mesure-valeur" style={{ color: 'var(--bleu)' }}>{marchandage.taux_marge} %</div></div>
            <div className="mesure"><div className="mesure-libelle">Remises faites</div><div className="mesure-valeur" style={{ color: 'var(--accent)' }}>{fcfa(marchandage.remise_totale)}</div></div>
            <div className="mesure"><div className="mesure-libelle">Ventes</div><div className="mesure-valeur">{marchandage.nb}</div></div>
          </div>
          {marchandage.par_vendeur?.length > 0 && (
            <div className="lignes-simples">
              {marchandage.par_vendeur.map((v: any, i: number) => (
                <div key={i} className="ligne-simple">
                  <span className="ligne-simple-texte"><b>{v.vendeur}</b><small>{v.nb} vente{v.nb > 1 ? 's' : ''} · {fcfa(Number(v.ca))} · remise {fcfa(Number(v.remise))}</small></span>
                  <span className="ligne-simple-valeur vert">{fcfa(Number(v.marge))}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="carte"><div className="carte-titre"><Layers aria-hidden />Bénéfice par catégorie</div>
        {marge.length === 0 ? <div className="vide-sous-titre">Pas encore de données</div> : (
          <div className="liste-barres">
            {marge.map((m) => {
              const max = Math.max(1, ...marge.map((x) => Number(x.ca)))
              return (
                <div key={m.categorie} className="ligne-barre">
                  <div className="barre-entete"><span className="barre-nom">{m.categorie}</span><span className="barre-valeur">{fcfa(Number(m.marge))} <small>sur {fcfa(Number(m.ca))}</small></span></div>
                  {/* La barre claire est ce qui est vendu, la barre verte ce qui reste en poche. */}
                  <div className="barre-piste double"><div className="barre-remplissage clair" style={{ width: `${(Number(m.ca) / max) * 100}%` }} /><div className="barre-remplissage vert" style={{ width: `${(Math.max(0, Number(m.marge)) / max) * 100}%` }} /></div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="carte"><div className="carte-titre"><Gauge aria-hidden />Vite vendu, lent à partir</div>
        {rotation.length === 0 ? <div className="vide-sous-titre">Pas encore de données</div> : (
          <div className="lignes-simples">
            {rotation.map((r, i) => {
              const vendus = Number(r.vendus), stock = Number(r.stock)
              const ratio = stock > 0 ? vendus / stock : vendus
              const vitesse = ratio >= 1 ? { texte: 'Part vite', classe: 'vert' } : ratio >= 0.3 ? { texte: 'Moyen', classe: 'ambre' } : { texte: 'Lent', classe: 'rouge' }
              return (
                <div key={i} className="ligne-simple">
                  <span className="barre-icone" aria-hidden="true">{iconeProduit(r.produit)}</span>
                  <span className="ligne-simple-texte"><b>{r.produit}</b><small>{vendus} vendus · {stock} en stock</small></span>
                  <span className={`ligne-simple-valeur ${vitesse.classe}`}>{vitesse.texte}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="carte"><div className="carte-titre"><ReceiptText aria-hidden />Dernières ventes</div>
        <div className="lignes-simples">
          {historique.map((v) => (
            <div key={v.id} className="ligne-simple">
              <span className="barre-icone" aria-hidden="true">{iconeProduit(v.nom_produit)}</span>
              <span className="ligne-simple-texte"><b>{v.nom_produit || '—'}</b><small>{dateFr((v.cree_le || '').slice(0, 10))} · {v.paye ? libellePaiement(v.moyen_paiement) : 'Crédit'}</small></span>
              <span className={`ligne-simple-valeur ${v.paye ? '' : 'rouge'}`}>{fcfa(Number(v.total))}</span>
            </div>
          ))}
        </div>
        <div ref={sentinelle} className="liste-suite">
          {chargementHistorique ? 'Chargement…' : pageHistorique < dernierePage ? <button className="bouton-secondaire" onClick={chargerSuite}>Voir plus</button> : historique.length > 0 && 'Toutes les ventes sont là'}
        </div>
      </div>

      <div className="carte"><div className="carte-titre"><Users aria-hidden />Meilleurs clients</div>
        {clients.length === 0 ? <div className="vide-sous-titre">Aucun client avec des achats</div> : (
          <div className="lignes-simples">
            {clients.map((c, i) => (
              <div key={i} className="ligne-simple">
                <span className="barre-rang">{i + 1}</span>
                <span className="ligne-simple-texte"><b>{c.client}</b><small>{c.nb_achats} achat{c.nb_achats > 1 ? 's' : ''}</small></span>
                <span className="ligne-simple-valeur vert">{fcfa(Number(c.total))}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
