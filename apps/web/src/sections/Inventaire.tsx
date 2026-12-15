import IconeSection from '../composants/IconeSection'
import { useEffect, useMemo, useState } from 'react'
import { FileSpreadsheet, FileText, Trophy } from 'lucide-react'
import { Ventes, identiteBoutique, fcfa, quantiteFr, UNITE_AFFICHAGE, type Produit } from '../outils/api'
import ChampRecherche from '../composants/ChampRecherche'
import EtatVide from '../composants/EtatVide'
import { exporterClasseur } from '../outils/xlsx'
import { exporterPdf, montant } from '../outils/pdf'
import { ListeSquelette } from '../composants/Squelette'
import { iconeProduit, fondProduit } from '../outils/iconeProduit'
import Avatar from '../composants/Avatar'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'
import { useProduits, LISTE_VIDE } from '../outils/requetes'

/** Stock dans l'unité de vente : un produit au kilo est stocké en grammes. */
const enUnites = (p: Produit) => p.stock / (UNITE_AFFICHAGE[p.unite_base || 'piece'] || UNITE_AFFICHAGE.piece)[1]

export default function Inventaire() {
  // Catalogue partagé : déjà en mémoire si l'on vient de Stock ou de Vendre.
  const produits = useProduits().data ?? LISTE_VIDE
  // Quantité vendue par produit, calculée par le serveur (et non plus en
  // téléchargeant tout l'historique des ventes).
  const [vendues, definirVendues] = useState<Record<number, number>>({})
  const [recherche, definirRecherche] = useState('')
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => {
    effacer()
    Promise.all([
      surveiller(Ventes.quantitesParProduit().then((lignes) => definirVendues(Object.fromEntries(lignes.map((l) => [l.produit_id, l.quantite]))))),
    ]).finally(() => definirChargement(false))
  }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const lignes = useMemo(() => produits.filter((p) => p.nom.toLowerCase().includes(recherche.toLowerCase())).map((p) => {
    const vendus = vendues[p.id] || 0
    const benefice = (Number(p.prix_vente) - Number(p.prix_achat)) * vendus
    const marge = Number(p.prix_vente) > 0 ? ((Number(p.prix_vente) - Number(p.prix_achat)) / Number(p.prix_vente)) * 100 : 0
    return { p, vendus, benefice, marge, stock: enUnites(p) }
  }), [produits, vendues, recherche])

  const totaux = useMemo(() => ({
    valeur: produits.reduce((a, p) => a + Number(p.prix_achat) * enUnites(p), 0),
    benefice: lignes.reduce((a, l) => a + l.benefice, 0),
    produits: produits.length,
    vendus: Object.values(vendues).reduce((a, b) => a + b, 0),
  }), [produits, lignes, vendues])

  /* Le produit qui rapporte le plus PAR VENTE. C'est l'information qu'un
     commerçant cherche dans un inventaire : sur quoi pousser. Elle était
     noyée dans une colonne « marge » de plus. */
  const meilleure = useMemo(() => {
    const eligibles = lignes.filter((l) => Number(l.p.prix_vente) > 0 && Number(l.p.prix_achat) > 0)
    if (eligibles.length === 0) return null
    return eligibles.reduce((meilleure, l) => (l.marge > meilleure.marge ? l : meilleure))
  }, [lignes])

  const sousTitre = `${identiteBoutique().nom} — ${lignes.length} référence(s) — édité le ${new Date().toLocaleDateString('fr-FR')}`

  const exporterExcel = () => exporterClasseur('inventaire-samacommerce', {
    onglet: 'Inventaire',
    titre: 'Inventaire et marges',
    sousTitre,
    colonnes: [
      { entete: 'Produit', largeur: 32 },
      { entete: "Prix d'achat", largeur: 14, type: 'montant' },
      { entete: 'Prix de vente', largeur: 14, type: 'montant' },
      { entete: 'Stock', largeur: 10, type: 'nombre' },
      { entete: 'Vendus', largeur: 10, type: 'nombre' },
      { entete: 'Valeur stock', largeur: 15, type: 'montant' },
      { entete: 'Bénéfice', largeur: 14, type: 'montant' },
      { entete: 'Marge', largeur: 10, type: 'pourcentage' },
    ],
    lignes: lignes.map(({ p, vendus, benefice, marge, stock }) => [
      p.nom, Number(p.prix_achat), Number(p.prix_vente), stock, vendus,
      Number(p.prix_achat) * stock, Math.round(benefice), Number(marge.toFixed(1)),
    ]),
    totaux: ['TOTAL', null, null, null, totaux.vendus, totaux.valeur, Math.round(totaux.benefice), null],
  })

  const exporterInventairePdf = () => exporterPdf('inventaire-samacommerce', {
    titre: 'Inventaire',
    sousTitre,
    boutique: identiteBoutique(),
    synthese: [
      { libelle: 'Valeur du stock', valeur: montant(totaux.valeur) },
      { libelle: 'Bénéfice réalisé', valeur: montant(totaux.benefice), teinte: 'vert' },
      { libelle: 'Articles vendus', valeur: String(totaux.vendus), teinte: 'orange' },
    ],
    colonnes: ['Produit', 'Achat', 'Vente', 'Stock', 'Vendus', 'Bénéfice', 'Marge'],
    lignes: lignes.map(({ p, vendus, benefice, marge, stock }) => [
      p.nom, montant(Number(p.prix_achat)), montant(Number(p.prix_vente)), quantiteFr(stock), String(vendus), montant(benefice), `${marge.toFixed(0)} %`,
    ]),
    pied: ['TOTAL', '', '', '', String(totaux.vendus), montant(totaux.benefice), ''],
    alignesADroite: [1, 2, 3, 4, 5, 6],
  })

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="inventaire" taille={34} />Inventaire</h2>
        <div className="page-actions">
          <button className="bouton-secondaire" onClick={exporterExcel} disabled={lignes.length === 0}><FileSpreadsheet aria-hidden />Excel</button>
          <button className="bouton-secondaire" onClick={exporterInventairePdf} disabled={lignes.length === 0}><FileText aria-hidden />PDF</button>
        </div>
      </div>

      <div className="grille-mesures">
        <div className="mesure"><div className="mesure-libelle">Valeur du stock</div><div className="mesure-valeur" style={{ color: 'var(--bleu)' }}>{chargement ? '…' : fcfa(totaux.valeur)}</div></div>
        <div className="mesure"><div className="mesure-libelle">Bénéfice des ventes</div><div className="mesure-valeur" style={{ color: 'var(--vert-profond)' }}>{chargement ? '…' : fcfa(totaux.benefice)}</div></div>
        <div className="mesure"><div className="mesure-libelle">Produits</div><div className="mesure-valeur">{chargement ? '…' : totaux.produits}</div></div>
        <div className="mesure"><div className="mesure-libelle">Articles vendus</div><div className="mesure-valeur">{chargement ? '…' : totaux.vendus}</div></div>
      </div>

      {!chargement && meilleure && (
        <div className="bandeau-couleur">
          <span className="bandeau-icone" aria-hidden="true"><Trophy /></span>
          <span style={{ minWidth: 0 }}>
            <span className="bandeau-titre" style={{ display: 'block' }}>Rapporte le plus : {meilleure.p.nom}</span>
            <span className="bandeau-sous-titre" style={{ display: 'block' }}>Acheté {fcfa(Number(meilleure.p.prix_achat))}, vendu {fcfa(Number(meilleure.p.prix_vente))}</span>
          </span>
          <span className="case-code" style={{ marginLeft: 'auto', minWidth: 58, fontSize: 16 }}>+{meilleure.marge.toFixed(0)} %</span>
        </div>
      )}

      {produits.length > 0 && <ChampRecherche valeur={recherche} surValeur={definirRecherche} placeholder="Nom du produit" />}

      {chargement && <ListeSquelette nombre={5} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && produits.length === 0 && <EtatVide ecran="inventaire" titre="Rien à compter" aide="Ajoutez des produits dans Stock : leurs bénéfices s'afficheront ici." />}
      {!chargement && !erreur && produits.length > 0 && lignes.length === 0 && <p className="liste-vide">Aucun produit de ce nom.</p>}

      {/* Une ligne par produit : ce qu'il a rapporté, à quel prix, combien il en reste. */}
      <div className="articles">
        {!chargement && lignes.map(({ p, vendus, benefice, marge, stock }) => (
          <div key={p.id} className="ligne-inventaire-v2">
            <Avatar photo={p.photo} icone={iconeProduit(p.nom)} nom={p.nom} taille={48} rayon={15} fond={fondProduit(p.nom)} />
            <div className="ligne-simple-texte">
              <b>{p.nom}</b>
              <small>Acheté {fcfa(Number(p.prix_achat))} · vendu {fcfa(Number(p.prix_vente))}</small>
              <small>{vendus} vendu{vendus > 1 ? 's' : ''} · reste {quantiteFr(stock)}</small>
            </div>
            <div className="inventaire-gain">
              <b className={benefice < 0 ? 'rouge' : ''}>{fcfa(benefice)}</b>
              <span className={marge < 10 ? 'faible' : ''}>{marge.toFixed(0)} % gagné</span>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
