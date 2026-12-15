import IconeSection from '../composants/IconeSection'
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { FileSpreadsheet, FileText, Minus, Plus, ScanBarcode, Trash2, X } from 'lucide-react'
import { Produits, identiteBoutique, fcfa, quantiteFr, UNITE_AFFICHAGE, type Categorie, type Produit } from '../outils/api'
// Design 3.7 — html5-qrcode chargé en différé (uniquement à l'ouverture du scanner).
const ScannerCodeBarres = lazy(() => import('../composants/ScannerCodeBarres'))
import { bulle, demanderConfirmation } from '../outils/bulles'
import { vibration } from '../outils/vibrations'
import { ListeSquelette } from '../composants/Squelette'
import { iconeProduit, fondProduit } from '../outils/iconeProduit'
import Avatar from '../composants/Avatar'
import ChoixPhoto from '../composants/ChoixPhoto'
import BarreOutils from '../composants/BarreOutils'
import EtatVide from '../composants/EtatVide'
import { exporterClasseur } from '../outils/xlsx'
import { exporterPdf, montant } from '../outils/pdf'
import { fermerSeulementParRetour } from '../outils/fenetres'
import ErreurChargement from '../composants/ErreurChargement'
import { decrireErreur } from '../outils/erreursChargement'
import { useProduits, useCategories, useRafraichirCatalogue, CLES, LISTE_VIDE } from '../outils/requetes'
import { useQueryClient } from '@tanstack/react-query'

const CLE_TRI = 'samacommerce_tri_stock'
/** Seuil de « bientôt fini », le même qu'au point de vente. */
const SEUIL_BAS = 5
const unite = (p: Produit) => UNITE_AFFICHAGE[p.unite_base || 'piece'] || UNITE_AFFICHAGE.piece

export default function Stock() {
  /* Produits et catégories viennent du cache partagé (outils/requetes) :
     revenir de Vendre ne les retélécharge plus. Voir le staleTime là-bas. */
  const requeteProduits = useProduits()
  const requeteCategories = useCategories()
  const clientRequetes = useQueryClient()
  const produits = requeteProduits.data ?? LISTE_VIDE
  const categories = requeteCategories.data ?? LISTE_VIDE
  const [filtre, definirFiltre] = useState<number | 'tous' | 'racheter'>('tous')
  const [recherche, definirRecherche] = useState('')
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [enEdition, definirEnEdition] = useState<Produit | null>(null)
  const [scan, definirScan] = useState(false)
  const chargement = requeteProduits.isPending
  /* react-query CONSERVE les dernières données valides quand un simple
     RAFRAÎCHISSEMENT échoue. Règle : on n'alerte QUE si l'on n'a RIEN à
     montrer. Si des données sont affichées, l'échec devient un bandeau discret. */
  const aDesDonnees = requeteProduits.data !== undefined
  const erreur = decrireErreur(requeteProduits.error ?? requeteCategories.error)
  const [tri, definirTri] = useState<string>(() => localStorage.getItem(CLE_TRI) || 'recents')

  const recharger = useRafraichirCatalogue()
  useEffect(() => { localStorage.setItem(CLE_TRI, tri) }, [tri])

  const aRacheter = produits.filter((p) => p.stock / unite(p)[1] <= SEUIL_BAS)
  const nomCategorie = (id: number | null) => categories.find((c) => c.id === id)?.nom
  const emojiCategorie = (id: number | null) => categories.find((c) => c.id === id)?.emoji
  const filtres = produits
    .filter((p) => filtre === 'tous' || (filtre === 'racheter' ? aRacheter.includes(p) : p.categorie_id === filtre))
    .filter((p) => p.nom.toLowerCase().includes(recherche.toLowerCase()) || (p.code_barres || '').includes(recherche))
    .sort((a, b) => {
      if (tri === 'nom') return a.nom.localeCompare(b.nom)
      if (tri === 'stock-croissant') return a.stock - b.stock
      if (tri === 'stock-decroissant') return b.stock - a.stock
      if (tri === 'prix-decroissant') return b.prix_vente - a.prix_vente
      return b.id - a.id // récents
    })

  /* « + » et « − » : on envoie un ÉCART au serveur, jamais un total. Envoyer le
     total effaçait une vente faite au même moment sur un autre téléphone. Les
     touchers rapides sont regroupés en un seul envoi ; s'il échoue, le stock
     affiché revient en arrière et on le dit. */
  const enAttente = useRef(new Map<number, { ecart: number; minuterie: ReturnType<typeof setTimeout> }>())
  const corrigerCache = (id: number, ecart: number) => clientRequetes.setQueryData<Produit[]>(CLES.produits, (liste) =>
    (liste ?? []).map((x) => (x.id === id ? { ...x, stock: Math.max(0, x.stock + ecart) } : x)))
  const ajusterStock = (p: Produit, ecart: number) => {
    if (p.stock + ecart < 0) return
    vibration.toucher()
    corrigerCache(p.id, ecart)
    const attente = enAttente.current.get(p.id)
    if (attente) clearTimeout(attente.minuterie)
    const total = (attente?.ecart ?? 0) + ecart
    enAttente.current.set(p.id, {
      ecart: total,
      minuterie: setTimeout(async () => {
        enAttente.current.delete(p.id)
        try { await Produits.ajuster(p.id, total) } catch (e: any) {
          corrigerCache(p.id, -total)
          bulle(e?.response ? 'Le stock n’a pas pu être changé' : 'Pas de réseau : le stock n’a pas changé', 'erreur')
        }
      }, 600),
    })
  }

  /* La suppression se rattrape : le produit part à la corbeille du serveur. */
  const supprimer = async (p: Produit) => {
    if (!await demanderConfirmation(`Supprimer « ${p.nom} » ?`, 'Supprimer')) return false
    vibration.avertissement()
    try {
      await Produits.supprimer(p.id); recharger()
      bulle(`${p.nom} supprimé`, 'info', { action: { libelle: 'Annuler', surClic: () => { void Produits.restaurer(p.id).then(recharger) } } })
      return true
    } catch { bulle('Le produit n’a pas pu être supprimé', 'erreur'); return false }
  }

  /* Exports : le stock est le document que l'on montre au fournisseur ou au
     comptable. On exporte ce qui est À L'ÉCRAN (filtre et tri compris). */
  const lignesExport = () => filtres.map((p) => {
    const [libelle, facteur] = unite(p)
    return { p, libelle, stockAffiche: p.stock / facteur }
  })
  const valeurStock = filtres.reduce((a, p) => a + Number(p.prix_achat) * p.stock / unite(p)[1], 0)

  const exporterExcel = () => exporterClasseur('stock-samacommerce', {
    onglet: 'Stock',
    titre: 'Inventaire du stock',
    sousTitre: `${identiteBoutique().nom} — ${filtres.length} référence(s) — édité le ${new Date().toLocaleDateString('fr-FR')}`,
    colonnes: [
      { entete: 'Produit', largeur: 30 }, { entete: 'Catégorie', largeur: 18 },
      { entete: 'Unité', largeur: 10 }, { entete: 'Stock', largeur: 12, type: 'nombre' },
      { entete: "Prix d'achat", largeur: 14, type: 'montant' }, { entete: 'Prix de vente', largeur: 14, type: 'montant' },
      { entete: 'Valeur stock', largeur: 15, type: 'montant' }, { entete: 'Code-barres', largeur: 18 },
    ],
    lignes: lignesExport().map(({ p, libelle, stockAffiche }) => [
      p.nom, nomCategorie(p.categorie_id) || 'Sans catégorie', libelle, stockAffiche,
      Number(p.prix_achat), Number(p.prix_vente), Number(p.prix_achat) * stockAffiche, p.code_barres || '',
    ]),
    totaux: ['TOTAL', '', '', null, null, null, valeurStock, ''],
  })

  const exporterListePdf = () => exporterPdf('stock-samacommerce', {
    titre: 'Stock',
    sousTitre: `${filtres.length} référence(s)${typeof filtre === 'number' ? ` — ${nomCategorie(filtre) || ''}` : ''}`,
    boutique: identiteBoutique(),
    synthese: [
      { libelle: 'Références', valeur: String(filtres.length) },
      { libelle: 'Valeur du stock', valeur: montant(valeurStock), teinte: 'vert' },
      { libelle: 'Ruptures', valeur: String(filtres.filter((p) => p.stock <= 0).length), teinte: 'rouge' },
    ],
    colonnes: ['Produit', 'Catégorie', 'Stock', 'Achat', 'Vente'],
    lignes: lignesExport().map(({ p, libelle, stockAffiche }) => [
      p.nom, nomCategorie(p.categorie_id) || '—', `${quantiteFr(stockAffiche)} ${libelle}`, montant(Number(p.prix_achat)), montant(Number(p.prix_vente)),
    ]),
    pied: ['TOTAL', '', '', montant(valeurStock), ''],
    alignesADroite: [2, 3, 4],
  })

  const ouvrir = (p: Produit | null) => { definirEnEdition(p); definirFenetreOuverte(true) }

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="stock" taille={34} />Mon Stock</h2>
        <div className="page-actions">
          <button className="bouton-secondaire" onClick={exporterExcel} disabled={filtres.length === 0}><FileSpreadsheet aria-hidden />Excel</button>
          <button className="bouton-secondaire" onClick={exporterListePdf} disabled={filtres.length === 0}><FileText aria-hidden />PDF</button>
          <button className="bouton-principal" data-guide="stock-ajouter" onClick={() => ouvrir(null)}><Plus aria-hidden />Ajouter</button>
        </div>
      </div>

      <BarreOutils categories={categories} active={filtre} surCategorie={definirFiltre} recherche={recherche} surRecherche={definirRecherche} surScan={() => definirScan(true)}
        placeholder="Nom ou code-barres"
        avant={aRacheter.length > 0 && (
          <button type="button" className={`puce puce-alerte ${filtre === 'racheter' ? 'actif' : ''}`} aria-pressed={filtre === 'racheter'} onClick={() => definirFiltre('racheter')}>
            À racheter <b>{aRacheter.length}</b>
          </button>
        )} />

      {!chargement && produits.length > 0 && (
        <div className="liste-resume">
          <span><b>{filtres.length}</b> produit{filtres.length > 1 ? 's' : ''} · valeur <b>{fcfa(valeurStock)}</b></span>
          <select value={tri} onChange={(e) => definirTri(e.target.value)} aria-label="Trier les produits">
            <option value="recents">Plus récents</option>
            <option value="nom">De A à Z</option>
            <option value="stock-croissant">Moins de stock d'abord</option>
            <option value="stock-decroissant">Plus de stock d'abord</option>
            <option value="prix-decroissant">Plus chers d'abord</option>
          </select>
        </div>
      )}

      {chargement && <ListeSquelette nombre={5} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={recharger} compacte={aDesDonnees} />}
      {!chargement && !erreur && produits.length === 0 && (
        <EtatVide ecran="stock" titre="Aucun produit" aide="Ajoutez ce que vous vendez : il apparaîtra dans Vendre."
          action={<button className="bouton-principal" onClick={() => ouvrir(null)}><Plus aria-hidden />Ajouter un produit</button>} />
      )}
      {!chargement && produits.length > 0 && filtres.length === 0 && <p className="liste-vide">Aucun produit ne correspond.</p>}

      <div className="articles">
        {!chargement && filtres.map((p) => {
          const [libelle, facteur] = unite(p)
          const reste = p.stock / facteur
          const pesable = (p.unite_base || 'piece') !== 'piece'
          return (
            <div key={p.id} className={`article-ligne ${reste <= 0 ? 'fini' : reste <= SEUIL_BAS ? 'bas' : ''}`}>
              {/* Toucher le produit l'ouvre : la photo, le nom et le prix sont une seule cible. */}
              <button type="button" className="article-ouvrir" onClick={() => ouvrir(p)} aria-label={`Modifier ${p.nom}`}>
                <Avatar photo={p.photo} icone={iconeProduit(p.nom, emojiCategorie(p.categorie_id))} nom={p.nom} taille={54} rayon={16} fond={fondProduit(p.nom)} className="produit-icone-vignette" />
                <span className="article-texte">
                  <b>{p.nom}</b>
                  <span className="article-prix">{fcfa(p.prix_vente)}{pesable && <small>/{libelle}</small>}</span>
                  <small>achat {fcfa(p.prix_achat)}{(p.conditionnements?.length ?? 0) > 0 && ' · vendu en gros'}</small>
                </span>
              </button>
              <div className="article-stock" role="group" aria-label={`Stock de ${p.nom}`}>
                <button type="button" className="stock-bouton moins" aria-label={`Un ${libelle} de moins`} disabled={p.stock <= 0} onClick={() => ajusterStock(p, -facteur)}><Minus aria-hidden /></button>
                <span className="article-quantite"><b>{quantiteFr(reste)}</b><small>{reste <= 0 ? 'fini' : pesable ? libelle : 'en stock'}</small></span>
                <button type="button" className="stock-bouton plus" aria-label={`Un ${libelle} de plus`} onClick={() => ajusterStock(p, +facteur)}><Plus aria-hidden /></button>
              </div>
            </div>
          )
        })}
      </div>

      {fenetreOuverte && (
        <FenetreProduit produit={enEdition} categories={categories} surFermeture={() => definirFenetreOuverte(false)}
          surEnregistrement={() => { definirFenetreOuverte(false); recharger() }}
          surSuppression={enEdition ? async () => { if (await supprimer(enEdition)) definirFenetreOuverte(false) } : undefined} />
      )}
      {scan && <Suspense fallback={null}><ScannerCodeBarres surLecture={(code) => { definirRecherche(code); definirScan(false) }} surFermeture={() => definirScan(false)} /></Suspense>}
    </>
  )
}

function FenetreProduit({ produit, categories, surFermeture, surEnregistrement, surSuppression }: {
  produit: Produit | null; categories: Categorie[]; surFermeture: () => void; surEnregistrement: () => void; surSuppression?: () => void
}) {
  const baseInitiale = produit?.unite_base ?? 'piece'
  const facteurInitial = (UNITE_AFFICHAGE[baseInitiale] || UNITE_AFFICHAGE.piece)[1]
  const [nom, definirNom] = useState(produit?.nom ?? '')
  const [categorieId, definirCategorieId] = useState(produit?.categorie_id?.toString() ?? '')
  const [uniteBase, definirUniteBase] = useState<string>(baseInitiale)
  const [prixAchat, definirPrixAchat] = useState(produit?.prix_achat?.toString() ?? '')
  const [prixVente, definirPrixVente] = useState(produit?.prix_vente?.toString() ?? '')
  const [stock, definirStock] = useState(produit ? String(produit.stock / facteurInitial) : '')
  const [prixMin, definirPrixMin] = useState(produit?.prix_min?.toString() ?? '')
  const [negociable, definirNegociable] = useState<string>(produit?.negociable === true ? 'oui' : produit?.negociable === false ? 'non' : 'herite')
  const [conditionnements, definirConditionnements] = useState<{ libelle: string; quantite: string; prix: string }[]>(
    produit?.conditionnements?.map((c) => ({ libelle: c.libelle, quantite: String(c.facteur / facteurInitial), prix: String(c.prix) })) ?? [],
  )
  const [description, definirDescription] = useState(produit?.description ?? '')
  const [codeBarres, definirCodeBarres] = useState(produit?.code_barres ?? '')
  const [photo, definirPhoto] = useState<string | null>(produit?.photo ?? null)
  const [scan, definirScan] = useState(false)
  const [envoi, definirEnvoi] = useState(false)
  // Les réglages rares restent repliés, sauf si ce produit s'en sert déjà.
  const optionsUtilisees = !!(produit?.prix_min != null || produit?.negociable != null || produit?.conditionnements?.length || produit?.code_barres || produit?.description)

  const [libelleUnite, facteurUnite] = UNITE_AFFICHAGE[uniteBase] || UNITE_AFFICHAGE.piece
  const vente = Number(prixVente) || 0, achat = Number(prixAchat) || 0

  const enregistrer = async () => {
    if (!nom.trim()) return bulle('Donnez un nom au produit', 'erreur')
    definirEnvoi(true)
    const charge = {
      nom: nom.trim(), categorie_id: categorieId ? Number(categorieId) : null, code_barres: codeBarres || null,
      prix_achat: achat, prix_vente: vente,
      unite_base: uniteBase, prix_min: prixMin ? Number(prixMin) : null,
      negociable: negociable === 'oui' ? true : negociable === 'non' ? false : null,
      conditionnements: conditionnements.filter((c) => c.libelle.trim() && Number(c.quantite) > 0).map((c) => ({ libelle: c.libelle.trim(), facteur: Math.round(Number(c.quantite) * facteurUnite), prix: Number(c.prix) || 0 })),
      description: description || null,
      photo,
      // Le stock d'un produit existant ne change que s'il a été modifié ici : sinon une vente faite pendant qu'on éditait serait effacée.
      ...(!produit || stock !== String(produit.stock / facteurInitial) || uniteBase !== baseInitiale ? { stock: Math.round((Number(stock) || 0) * facteurUnite) } : {}),
    }
    try { if (produit) await Produits.modifier(produit.id, charge as any); else await Produits.creer(charge as any); surEnregistrement() }
    catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'Le produit n’a pas pu être enregistré' : 'Pas de réseau : rien n’a été enregistré'), 'erreur') } finally { definirEnvoi(false) }
  }

  const ajouterConditionnement = () => definirConditionnements((c) => [...c, { libelle: '', quantite: '', prix: '' }])
  const modifierConditionnement = (i: number, champ: string, valeur: string) => definirConditionnements((c) => c.map((x, j) => j === i ? { ...x, [champ]: valeur } : x))

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-produit" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="stock" taille={38} /><span id="titre-produit">{produit ? 'Modifier le produit' : 'Nouveau produit'}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        {/* Photo de l'article : c'est elle que le vendeur cherche des yeux au
            comptoir. Le pictogramme déduit du nom reste le repli. */}
        <ChoixPhoto valeur={photo} surChangement={definirPhoto} nom={nom} icone={iconeProduit(nom)} libelle="Photo du produit (facultatif)" />
        <div className="groupe-champ"><label htmlFor="produit-nom">Nom</label><input id="produit-nom" value={nom} onChange={(e) => definirNom(e.target.value)} placeholder="Ex. Riz parfumé" autoCapitalize="sentences" /></div>
        <div className="champs-duo">
          <div className="groupe-champ"><label htmlFor="produit-categorie">Catégorie</label>
            <select id="produit-categorie" value={categorieId} onChange={(e) => definirCategorieId(e.target.value)}>
              <option value="">Sans catégorie</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.nom}{c.negociable ? ' · à discuter' : ''}</option>)}
            </select>
          </div>
          <div className="groupe-champ"><label htmlFor="produit-unite">Vendu</label>
            <select id="produit-unite" value={uniteBase} onChange={(e) => definirUniteBase(e.target.value)}>
              <option value="piece">À la pièce</option>
              <option value="g">Au kilo</option>
              <option value="ml">Au litre</option>
            </select>
          </div>
        </div>
        <div className="champs-duo">
          <div className="groupe-champ"><label htmlFor="produit-achat">Acheté (F / {libelleUnite})</label><input id="produit-achat" type="number" inputMode="numeric" value={prixAchat} onChange={(e) => definirPrixAchat(e.target.value)} placeholder="0" /></div>
          <div className="groupe-champ"><label htmlFor="produit-vente">Vendu (F / {libelleUnite})</label><input id="produit-vente" type="number" inputMode="numeric" value={prixVente} onChange={(e) => definirPrixVente(e.target.value)} placeholder="0" /></div>
        </div>
        {/* Le bénéfice se lit tout de suite : c'est la question que se pose le commerçant en fixant un prix. */}
        {vente > 0 && achat > 0 && <p className={`gain-unitaire ${vente <= achat ? 'perte' : ''}`}>{vente > achat ? `Vous gagnez ${fcfa(vente - achat)} par ${libelleUnite}` : `Vous perdez ${fcfa(achat - vente)} par ${libelleUnite}`}</p>}
        <div className="groupe-champ"><label htmlFor="produit-stock">En stock ({libelleUnite})</label><input id="produit-stock" type="number" inputMode="decimal" value={stock} onChange={(e) => definirStock(e.target.value)} placeholder="0" /></div>

        <details className="options-formulaire" open={optionsUtilisees}>
          <summary>Plus de réglages</summary>
          <div className="groupe-champ"><label htmlFor="produit-negociable">Prix à discuter ?</label>
            <select id="produit-negociable" value={negociable} onChange={(e) => definirNegociable(e.target.value)}>
              <option value="herite">Comme sa catégorie</option>
              <option value="oui">Oui, on peut discuter le prix</option>
              <option value="non">Non, prix fixe</option>
            </select>
          </div>
          <div className="groupe-champ"><label htmlFor="produit-plancher">Prix le plus bas permis aux vendeurs (F / {libelleUnite})</label><input id="produit-plancher" type="number" inputMode="numeric" value={prixMin} onChange={(e) => definirPrixMin(e.target.value)} placeholder="Vide : pas de limite" /></div>

          <div className="groupe-champ">
            <label>Vendu aussi en gros (sac, carton…)</label>
            {conditionnements.map((c, i) => (
              <div key={i} className="conditionnement-ligne">
                <input value={c.libelle} onChange={(e) => modifierConditionnement(i, 'libelle', e.target.value)} placeholder="Sac, carton…" aria-label="Nom du lot" />
                <input type="number" inputMode="decimal" value={c.quantite} onChange={(e) => modifierConditionnement(i, 'quantite', e.target.value)} placeholder={libelleUnite} aria-label={`Contient combien de ${libelleUnite}`} />
                <input type="number" inputMode="numeric" value={c.prix} onChange={(e) => modifierConditionnement(i, 'prix', e.target.value)} placeholder="Prix" aria-label="Prix du lot" />
                <button type="button" className="bouton-icone" aria-label="Retirer ce lot" onClick={() => definirConditionnements((liste) => liste.filter((_, j) => j !== i))}><X aria-hidden /></button>
              </div>
            ))}
            <button type="button" className="bouton-secondaire" onClick={ajouterConditionnement}><Plus aria-hidden />Ajouter un lot</button>
          </div>

          <div className="groupe-champ"><label htmlFor="produit-code">Code-barres</label>
            <div className="champ-avec-bouton">
              <input id="produit-code" value={codeBarres} onChange={(e) => definirCodeBarres(e.target.value)} placeholder="Scanner ou taper" />
              <button type="button" className="outil" aria-label="Scanner le code-barres" onClick={() => definirScan(true)}><ScanBarcode aria-hidden /></button>
            </div>
          </div>
          <div className="groupe-champ"><label htmlFor="produit-description">Note</label><textarea id="produit-description" value={description} onChange={(e) => definirDescription(e.target.value)} /></div>
        </details>

        <div className="fenetre-actions">
          <button className="bouton-annuler" onClick={surFermeture}>Annuler</button>
          <button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : produit ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
        {surSuppression && <button type="button" className="bouton-supprimer-bas" onClick={surSuppression}><Trash2 aria-hidden />Supprimer ce produit</button>}
      </div>
      {scan && <Suspense fallback={null}><ScannerCodeBarres surLecture={(code) => { definirCodeBarres(code); definirScan(false) }} surFermeture={() => definirScan(false)} /></Suspense>}
    </div>
  )
}
