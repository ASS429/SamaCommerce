import IconeSection from '../composants/IconeSection'
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import { ChevronRight, CircleCheck, Minus, PackagePlus, Plus, ReceiptText, Trash2, TriangleAlert, UserPlus, UserRound, X } from 'lucide-react'
import ChampRecherche from '../composants/ChampRecherche'
import { fermerSeulementParRetour } from '../outils/fenetres'
import { Clients, Produits, Ventes, Ia, identiteBoutique, fcfa, quantiteFr, lireUtilisateur, infosAffichage, type Categorie, type ClientPourVente, type ScoreCredit, type Produit } from '../outils/api'
import { impressionAutoActive } from '../outils/modules'
import AnneauScore from '../composants/AnneauScore'
// Le scanner (html5-qrcode, ~370 Ko) n'est chargé qu'à l'ouverture de la caméra.
const ScannerCodeBarres = lazy(() => import('../composants/ScannerCodeBarres'))

/** Client rattaché à la vente : fiche existante, nouveau nom, ou personne. */
type ClientVente = { id: number | null; nom: string; telephone: string | null }
/** Données d'une vente à crédit. */
type DonneesCredit = { client_id: number | null; nom_client: string; telephone_client: string | null; date_echeance: string }
import { demanderSaisie, bulle } from '../outils/bulles'
import { vibration } from '../outils/vibrations'
import { GrilleSquelette } from '../composants/Squelette'
import FenetreRecu from '../composants/FenetreRecu'
import { pluieDeConfettis } from '../outils/celebrer'
import { mettreEnFile, uuid, type VenteEnAttente } from '../outils/fileHorsLigne'
import { iconeProduit, fondProduit } from '../outils/iconeProduit'
import { envolVersPanier } from '../outils/envolVersPanier'
import Avatar from '../composants/Avatar'
import { ouvrirWhatsapp, messageRecu } from '../outils/whatsapp'
import {
  type LignePanier, facteurLigne, nombreLigne, totalLigne, totalReferenceLigne, coutLigne, libelleLigne, prixParAffichage, texteQuantite, totalPanier,
} from '../outils/panier'
import ErreurChargement from '../composants/ErreurChargement'
import VenteFaite, { type VenteTerminee } from '../composants/VenteFaite'
import BarreOutils from '../composants/BarreOutils'
import '../vente.css'
import { decrireErreur } from '../outils/erreursChargement'
import { useProduits, useCategories, useRafraichirCatalogue, LISTE_VIDE } from '../outils/requetes'

/* Le panier en cours survit à un changement d'écran : le client attend, on va
   voir le stock, on revient, rien n'est perdu. En mémoire seulement, et pour le
   compte qui l'a rempli : fermer l'application ou changer de compte repart à vide. */
const enCours = { compte: 0, panier: [] as LignePanier[], client: null as ClientVente | null }

/** Combien d'unités ce produit a-t-il déjà dans le panier ? */
const quantiteAuPanier = (panier: LignePanier[], p: Produit) => panier.filter((l) => l.produit.id === p.id).reduce((s, l) => s + nombreLigne(l), 0)

export default function Vente({ bureau = false }: { bureau?: boolean }) {
  const compte = lireUtilisateur()?.id ?? 0
  const repris = enCours.compte === compte ? enCours : null
  /* Catalogue partagé avec Stock (outils/requetes) : l'aller-retour Vendre <->
     Stock, la boucle la plus fréquente du comptoir, ne recharge plus rien. */
  const requeteProduits = useProduits()
  const requeteCategories = useCategories()
  const produits = requeteProduits.data ?? LISTE_VIDE
  const categories = requeteCategories.data ?? LISTE_VIDE
  const [categorieActive, definirCategorieActive] = useState<number | 'tous'>('tous')
  const [recherche, definirRecherche] = useState('')
  const [panier, definirPanier] = useState<LignePanier[]>(() => repris?.panier ?? [])
  const [paiementOuvert, definirPaiementOuvert] = useState(false)
  const [creditOuvert, definirCreditOuvert] = useState(false)
  const [derniereVente, definirDerniereVente] = useState<LignePanier[] | null>(null)
  const [dernierMoyen, definirDernierMoyen] = useState<string | null>(null)
  const [faite, definirFaite] = useState<VenteTerminee | null>(null)
  const [panierOuvert, definirPanierOuvert] = useState(false)
  /** Moyen de paiement en cours d'envoi : tant qu'il est là, rien d'autre ne part. */
  const [envoi, definirEnvoi] = useState<string | null>(null)
  const envoiEnCours = useRef(false)
  const [recuOuvert, definirRecuOuvert] = useState(false)
  const [ajoutOuvert, definirAjoutOuvert] = useState(false)
  const chargement = requeteProduits.isPending
  /* Même piège que dans Stock, en PIRE ici : l'erreur REMPLAÇAIT la grille,
     donc un rafraîchissement raté rendait le catalogue invisible au comptoir
     alors qu'il était chargé. react-query garde les dernières données valides —
     on les affiche, et l'échec se signale par un bandeau discret au-dessus. */
  const aDesDonnees = requeteProduits.data !== undefined
  const erreur = decrireErreur(requeteProduits.error ?? requeteCategories.error)
  const [client, definirClient] = useState<ClientVente | null>(() => repris?.client ?? null)
  useEffect(() => { Object.assign(enCours, { compte, panier, client }) }, [compte, panier, client])
  const [choixClientOuvert, definirChoixClientOuvert] = useState(false)
  // Client choisi depuis la fenêtre de crédit : on y revient, sinon le
  // commerçant devait refaire Encaisser → Crédit.
  const [choixDepuisCredit, definirChoixDepuisCredit] = useState(false)
  const [clients, definirClients] = useState<ClientPourVente[]>([])
  const [scan, definirScan] = useState(false)

  /* Rappelé après CHAQUE vente : un stock périmé au comptoir ferait vendre
     un article qui n'existe plus. */
  const recharger = useRafraichirCatalogue()
  // Fichier clients allégé : sert à rattacher la vente à un habitué.
  useEffect(() => { Clients.pourVente().then(definirClients).catch(() => {}) }, [])

  /* Scan au comptoir : le code-barres identifie le produit à coup sûr, même
     quand deux articles se ressemblent. S'il est inconnu, on retombe sur la
     recherche textuelle plutôt que de ne rien faire. */
  const surLecture = (code: string) => {
    definirScan(false)
    const trouve = produits.find((p) => (p.code_barres || '') === code)
    if (trouve) { ajouterAuPanier(trouve); bulle(`${trouve.nom} ajouté`, 'succes') }
    else { definirRecherche(code); bulle('Code inconnu — produit non trouvé', 'erreur') }
  }

  const estEmploye = !!lireUtilisateur()?.est_employe
  const negociableDe = (p: Produit) => p.negociable ?? categories.find((c) => c.id === p.categorie_id)?.negociable ?? false
  /** Emoji de la catégorie : sert de repli quand le nom n'est pas reconnu. */
  const emojiCategorie = (p: Produit) => categories.find((c) => c.id === p.categorie_id)?.emoji

  const visibles = (categorieActive === 'tous' ? produits : produits.filter((p) => p.categorie_id === categorieActive))
    .filter((p) => p.nom.toLowerCase().includes(recherche.toLowerCase()) || (p.code_barres || '').includes(recherche))
  const total = useMemo(() => totalPanier(panier), [panier])

  const ajouterAuPanier = (p: Produit, e?: React.MouseEvent) => {
    if (p.stock <= 0) return bulle('Stock épuisé', 'erreur')
    vibration.toucher()
    definirFaite(null) // la vente suivante commence
    envolVersPanier((e?.currentTarget as HTMLElement) ?? null, '.panier-image')
    definirPanier((liste) => {
      const existante = liste.find((l) => l.produit.id === p.id && l.conditionnement === null)
      if (existante) return liste.map((l) => l === existante ? { ...l, quantiteBase: l.quantiteBase + infosAffichage(p)[1] } : l)
      return [...liste, { produit: p, conditionnement: null, quantiteBase: infosAffichage(p)[1], prixReel: Math.round(Number(p.prix_vente)) }]
    })
  }
  const modifierLigne = (indice: number, modification: Partial<LignePanier>) => definirPanier((liste) => liste.map((l, i) => i === indice ? { ...l, ...modification } : l))
  /** Le « − » posé sur le produit : un de moins, sans ouvrir le panier. */
  const enleverUn = (p: Produit) => {
    vibration.toucher()
    definirPanier((liste) => {
      const indice = liste.map((l) => l.produit.id).lastIndexOf(p.id)
      if (indice < 0) return liste
      const reste = liste[indice].quantiteBase - facteurLigne(liste[indice])
      return reste > 0 ? liste.map((l, i) => (i === indice ? { ...l, quantiteBase: reste } : l)) : liste.filter((_, i) => i !== indice)
    })
  }
  const retirerLigne = (indice: number) => definirPanier((liste) => liste.filter((_, i) => i !== indice))

  /** Champs client envoyés avec chaque ligne de vente. */
  const champsClient = (credit?: DonneesCredit) => ({
    client_id: credit?.client_id ?? client?.id ?? null,
    nom_client: credit?.nom_client ?? client?.nom ?? null,
    telephone_client: credit?.telephone_client ?? client?.telephone ?? null,
  })

  /* Un identifiant par ligne, tiré AVANT le premier envoi et réutilisé par la
     file hors ligne : si le réseau coupe au 2e article, le 1er (déjà reçu) n'est
     pas remis en file, et celui dont la réponse s'est perdue est reconnu par le
     serveur (uuid_appareil) au lieu d'être compté deux fois. */
  const lignesAEnvoyer = () => panier.map((ligne) => ({ ligne, id: uuid() }))

  // Vente terminée : on repart sur « client de passage », sinon la vente
  // suivante (voire une dette) était attribuée au même client sans qu'on le voie.
  const terminerVente = (moyen: string, credit?: DonneesCredit, horsLigne = false) => {
    definirDerniereVente(panier)
    definirFaite({ total, moyen, client: credit?.nom_client ?? null, horsLigne })
    definirDernierMoyen(moyen); definirPanier([]); definirClient(null)
    definirPaiementOuvert(false); definirCreditOuvert(false); definirPanierOuvert(false)
  }

  // T11 — enregistre le panier dans la file hors ligne (IndexedDB).
  const mettreEnFileHorsLigne = async (moyen: string, credit?: DonneesCredit, lignes = lignesAEnvoyer()) => {
    for (const { ligne, id } of lignes) {
      const vente: VenteEnAttente = {
        uuid_appareil: id,
        produit_id: ligne.produit.id,
        conditionnement_id: ligne.conditionnement?.id ?? null,
        quantite_base: ligne.quantiteBase,
        prix_reel: ligne.prixReel,
        moyen_paiement: moyen,
        ...champsClient(credit),
        cree_le: new Date().toISOString(),
        libelle: `${ligne.produit.nom} ${texteQuantite(ligne)} — ${fcfa(totalLigne(ligne))}`,
        ...(credit ?? {}),
      }
      await mettreEnFile(vente)
    }
    vibration.reussite()
    terminerVente(moyen, credit, true)
  }

  /* Un envoi à la fois. Les boutons restaient actifs pendant l'attente du serveur :
     sur un réseau lent, toucher deux fois « Espèces » enregistrait DEUX ventes. */
  const finaliser = async (moyen: string, credit?: DonneesCredit) => {
    if (envoiEnCours.current) return
    envoiEnCours.current = true; definirEnvoi(moyen)
    try { await envoyerVente(moyen, credit) } finally { envoiEnCours.current = false; definirEnvoi(null) }
  }

  const envoyerVente = async (moyen: string, credit?: DonneesCredit) => {
    // Hors ligne d'emblée → file d'attente locale (aucune vente perdue).
    if (!navigator.onLine) return mettreEnFileHorsLigne(moyen, credit)
    const lignes = lignesAEnvoyer()
    let envoyees = 0
    try {
      for (const { ligne, id } of lignes) {
        await Ventes.creer({ uuid_appareil: id, produit_id: ligne.produit.id, conditionnement_id: ligne.conditionnement?.id ?? null, quantite_base: ligne.quantiteBase, prix_reel: ligne.prixReel, moyen_paiement: moyen, ...champsClient(credit), date_echeance: credit?.date_echeance ?? null })
        envoyees++
      }
      vibration.reussite()
      pluieDeConfettis() // Design 3.4 — célébration d'encaissement
      terminerVente(moyen, credit); recharger()
      /* Impression automatique (option) : le reçu s'ouvre et part à
         l'imprimante sans un geste de plus — utile aux boutiques équipées,
         invisible pour les autres. */
      if (impressionAutoActive()) {
        definirRecuOuvert(true)
        setTimeout(() => window.print(), 350)
      }
    } catch (e: any) {
      // Erreur RÉSEAU (pas de réponse du serveur) → le reste du panier part en file hors ligne.
      if (!e?.response) return mettreEnFileHorsLigne(moyen, credit, lignes.slice(envoyees))
      // Refus du serveur (stock insuffisant…) : les articles déjà vendus quittent
      // le panier, pour qu'un nouvel essai ne les vende pas une seconde fois.
      if (envoyees > 0) { definirPanier(panier.slice(envoyees)); recharger() }
      definirPaiementOuvert(false); definirCreditOuvert(false)
      bulle(e?.response?.data?.erreur || 'Erreur lors de la vente', 'erreur')
    }
  }

  /* Reçu WhatsApp : gabarit commun (outils/whatsapp.ts) — en-tête boutique avec
     son numéro, lignes pictogrammées, total en gras, moyen de paiement. Le
     numéro du client est normalisé au format international, sinon WhatsApp
     répond « numéro invalide » et le commerçant croit l'application cassée. */
  const recuWhatsapp = async () => {
    if (!derniereVente) return
    const telephone = await demanderSaisie('Numéro WhatsApp du client (ex: 77 123 45 67) :', '')
    if (!telephone) return
    ouvrirWhatsapp(telephone, messageRecu(identiteBoutique(), {
      lignes: derniereVente.map((l) => ({ libelle: `${l.produit.nom} ${texteQuantite(l)}`, total: totalLigne(l) })),
      total: derniereVente.reduce((s, l) => s + totalLigne(l), 0),
      paiement: dernierMoyen,
    }))
  }

  const ouvrirPaiement = () => definirPaiementOuvert(true)
  const fermerSaufEnvoi = (fermer: () => void) => () => { if (!envoiEnCours.current) fermer() }
  /** Articles comptés comme on les annonce : 3 bouteilles = 3, 2,5 kg de riz = 1. */
  const nbArticles = panier.reduce((s, l) => s + (l.conditionnement || (l.produit.unite_base || 'piece') === 'piece' ? nombreLigne(l) : 1), 0)

  const blocFaite = faite && panier.length === 0
    ? <VenteFaite vente={faite} surRecu={() => definirRecuOuvert(true)} surFermeture={() => definirFaite(null)} />
    : null

  /** Client et articles : dans la colonne de droite sur ordinateur, dans la feuille qui monte sur téléphone. */
  const contenuPanier = (
    <>
      {/* Client de la vente : facultatif au comptant, il donne l'historique
          d'achat et rend le score de crédit fiable. */}
      <PuceClient client={client} titre="Client de passage" aide={client ? (client.telephone || 'Touchez pour changer') : 'Touchez pour choisir un client'} surClic={() => definirChoixClientOuvert(true)} />
      <div className="panier-lignes">
        {panier.map((l, indice) => (
          <LigneDuPanier key={indice} ligne={l} negociable={negociableDe(l.produit)} estEmploye={estEmploye} surModification={(m) => modifierLigne(indice, m)} surRetrait={() => retirerLigne(indice)} />
        ))}
      </div>
      {derniereVente && <button type="button" className="panier-dernier-recu" onClick={() => definirRecuOuvert(true)}><ReceiptText aria-hidden />Reçu de la vente d'avant</button>}
    </>
  )

  return (
    <>
      <div className="page-entete"><h2><IconeSection ecran="vente" taille={34} />Vendre</h2></div>

      <div className="vente-disposition">
        <div className="vente-col-principale">
          {/* Une seule ligne, toujours visible : les rayons en images, puis
              chercher et scanner du côté du pouce. */}
          <BarreOutils categories={categories} active={categorieActive} surCategorie={definirCategorieActive} recherche={recherche} surRecherche={definirRecherche}
            surScan={() => definirScan(true)} surOuvrirRecherche={() => definirFaite(null)} />
          {erreur && aDesDonnees && <ErreurChargement erreur={erreur} surReessai={recharger} compacte />}
          {chargement
            ? <GrilleSquelette nombre={6} />
            : erreur && !aDesDonnees
              ? <ErreurChargement erreur={erreur} surReessai={recharger} />
              : (
                <div className="vente-grille">
                  {visibles.map((p) => (
                    <CarteProduit key={p.id} produit={p} icone={iconeProduit(p.nom, emojiCategorie(p))} quantite={quantiteAuPanier(panier, p)} negociable={negociableDe(p)}
                      surAjout={(e) => ajouterAuPanier(p, e)} surRetrait={() => enleverUn(p)} />
                  ))}
                  {/* Le produit n'est pas là : on l'ajoute d'ici, avec le nom déjà tapé. */}
                  <button type="button" className={`vente-nouveau ${visibles.length === 0 ? 'seul' : ''}`} onClick={() => definirAjoutOuvert(true)}>
                    <PackagePlus aria-hidden />{visibles.length === 0 && recherche ? `Ajouter « ${recherche} »` : 'Nouveau produit'}
                  </button>
                </div>
              )}
        </div>

        {bureau ? (
          <div className="vente-col-cote">
            <div className="carte vente-panier">
              <div className="carte-titre"><span className="panier-image"><IconeSection ecran="vente" taille={34} /></span>Panier{nbArticles > 0 && <span className="panier-nombre">{quantiteFr(nbArticles)}</span>}</div>
              {panier.length > 0 ? contenuPanier : !faite && <p className="panier-vide">Touchez un produit pour commencer.</p>}
            </div>
            {blocFaite ?? <BarrePanier total={total} actif={panier.length > 0} surEncaisser={ouvrirPaiement} />}
          </div>
        ) : panier.length > 0 ? (
          <div className="vente-dock panier">
            <button type="button" className="dock-panier" onClick={() => definirPanierOuvert(true)} aria-label={`Voir le panier, ${quantiteFr(nbArticles)} article${nbArticles > 1 ? 's' : ''}, ${fcfa(total)}`}>
              <span className="panier-image"><IconeSection ecran="vente" taille={44} /><span className="panier-nombre">{quantiteFr(nbArticles)}</span></span>
              <span className="dock-total"><b>{fcfa(total)}</b>Voir le panier</span>
            </button>
            <button type="button" className="bouton-encaisser" onClick={ouvrirPaiement}>ENCAISSER</button>
          </div>
        ) : blocFaite && <div className="vente-dock faite">{blocFaite}</div>}
      </div>

      {panierOuvert && panier.length > 0 && (
        <div className="fenetre-calque feuille" onClick={() => definirPanierOuvert(false)}>
          <div className="fenetre-boite" role="dialog" aria-modal="true" aria-label="Panier" onClick={(e) => e.stopPropagation()}>
            <div className="feuille-tete"><IconeSection ecran="vente" taille={38} /><span>Panier</span><button type="button" aria-label="Fermer" onClick={() => definirPanierOuvert(false)}><X aria-hidden /></button></div>
            <div className="feuille-corps">{contenuPanier}</div>
            <BarrePanier total={total} actif surEncaisser={ouvrirPaiement} />
          </div>
        </div>
      )}

      {ajoutOuvert && <FenetreProduitRapide nomPropose={recherche} categories={categories} surFermeture={() => definirAjoutOuvert(false)} surCreation={() => { definirAjoutOuvert(false); recharger() }} />}
      {recuOuvert && derniereVente && <FenetreRecu lignes={derniereVente.map((l) => (!l.conditionnement && (l.produit.unite_base || 'piece') === 'piece'
        ? { nom: l.produit.nom, quantite: nombreLigne(l), prix: l.prixReel }
        : { nom: `${l.produit.nom} ${texteQuantite(l)}`, quantite: 1, prix: totalLigne(l) }))} surFermeture={() => definirRecuOuvert(false)} surWhatsapp={recuWhatsapp} />}
      {paiementOuvert && <FenetrePaiement total={total} envoi={envoi} surFermeture={fermerSaufEnvoi(() => definirPaiementOuvert(false))} surPaiement={(m) => finaliser(m)} surCredit={() => { definirPaiementOuvert(false); definirCreditOuvert(true) }} />}
      {creditOuvert && (
        <FenetreCredit
          total={total}
          client={client}
          clients={clients}
          surChoixClient={() => { definirCreditOuvert(false); definirChoixDepuisCredit(true); definirChoixClientOuvert(true) }}
          envoi={!!envoi}
          surFermeture={fermerSaufEnvoi(() => definirCreditOuvert(false))}
          surValidation={(donnees) => finaliser('credit', donnees)}
        />
      )}
      {choixClientOuvert && (
        <ChoixClient
          clients={clients}
          actuel={client}
          surFermeture={() => { definirChoixClientOuvert(false); definirCreditOuvert(choixDepuisCredit); definirChoixDepuisCredit(false) }}
          surChoix={(c) => { definirClient(c); definirChoixClientOuvert(false); definirCreditOuvert(choixDepuisCredit); definirChoixDepuisCredit(false) }}
        />
      )}
      {scan && <Suspense fallback={null}><ScannerCodeBarres surLecture={surLecture} surFermeture={() => definirScan(false)} /></Suspense>}
    </>
  )
}

/** Un produit à vendre : on le reconnaît à son image, on lit son prix, on voit combien on en a pris. */
function CarteProduit({ produit: p, icone, quantite, negociable, surAjout, surRetrait }: {
  produit: Produit; icone: string; quantite: number; negociable: boolean; surAjout: (e: React.MouseEvent) => void; surRetrait: () => void
}) {
  const [libelle, facteur] = infosAffichage(p)
  const reste = p.stock / facteur
  return (
    <div className={`vente-carte ${quantite > 0 ? 'choisie' : ''}`}>
      <button type="button" className="vente-carte-ajout" disabled={p.stock <= 0} onClick={surAjout}>
        <Avatar photo={p.photo} icone={icone} nom={p.nom} taille={58} rayon={18} fond={fondProduit(p.nom)} className="v-icone-vignette" />
        <span className="v-nom">{p.nom}</span>
        <span className="v-prix">{fcfa(p.prix_vente)}{(p.unite_base || 'piece') !== 'piece' && <small>/{libelle}</small>}</span>
        {negociable && <span className="v-negociable">à discuter</span>}
      </button>
      {/* Le stock ne parle que quand il compte : bientôt fini, ou fini. */}
      {quantite === 0 && reste <= 5 && <span className={`v-reste ${reste <= 0 ? 'fini' : ''}`}>{reste <= 0 ? 'Fini' : `reste ${quantiteFr(reste, 1)}`}</span>}
      {quantite > 0 && (
        <>
          <span className="v-quantite">{quantiteFr(quantite)}<span className="lecteur-ecran-seul"> dans le panier</span></span>
          <button type="button" className="v-moins" aria-label={`Enlever ${p.nom}`} onClick={surRetrait}><Minus aria-hidden /></button>
        </>
      )}
    </div>
  )
}

function BarrePanier({ total, actif, surEncaisser }: { total: number; actif: boolean; surEncaisser: () => void }) {
  return (
    <div className="panier-barre">
      <div className="barre-total"><span className="barre-total-libelle">Total</span><span className="barre-total-montant">{fcfa(total)}</span></div>
      <button type="button" className="bouton-encaisser" disabled={!actif} onClick={surEncaisser}>ENCAISSER</button>
    </div>
  )
}

function PuceClient({ client, titre, aide, alerte = false, surClic }: { client: ClientVente | null; titre: string; aide: string; alerte?: boolean; surClic: () => void }) {
  return (
    <button type="button" className={`puce-client ${client ? 'allume' : alerte ? 'manque' : ''}`} onClick={surClic}>
      <IconeSection ecran="clients" taille={38} />
      <span className="puce-client-corps"><b>{client ? client.nom : titre}</b><small>{aide}</small></span>
      <ChevronRight className="puce-client-aller" aria-hidden />
    </button>
  )
}

function LigneDuPanier({ ligne, negociable, estEmploye, surModification, surRetrait }: {
  ligne: LignePanier; negociable: boolean; estEmploye: boolean; surModification: (m: Partial<LignePanier>) => void; surRetrait: () => void
}) {
  const [mode, definirMode] = useState<'unitaire' | 'total'>('unitaire')
  const p = ligne.produit
  const [libelle, facteurAffichage] = infosAffichage(p)
  const facteur = facteurLigne(ligne)
  const pesable = !ligne.conditionnement && (p.unite_base || 'piece') !== 'piece'
  const total = totalLigne(ligne)
  const marge = total - coutLigne(ligne)
  const remise = totalReferenceLigne(ligne) - total
  const sousLePlancher = p.prix_min != null && prixParAffichage(ligne) < p.prix_min
  const aPerte = marge < 0

  const choisirConditionnement = (valeur: string) => {
    const c = valeur ? (p.conditionnements || []).find((x) => String(x.id) === valeur) || null : null
    surModification({ conditionnement: c, quantiteBase: c ? c.facteur : facteurAffichage, prixReel: c ? c.prix : Math.round(Number(p.prix_vente)) })
  }
  const definirNombre = (n: number) => { if (n <= 0) return surRetrait(); surModification({ quantiteBase: n * facteur }) }
  const definirPoids = (v: string) => surModification({ quantiteBase: Math.round(Math.max(0, Number(v) || 0) * facteurAffichage) })
  const definirPrix = (v: string) => {
    const n = Math.max(0, Number(v) || 0)
    if (mode === 'unitaire') surModification({ prixReel: Math.round(n) })
    else surModification({ prixReel: ligne.quantiteBase > 0 ? Math.round(n * facteur / ligne.quantiteBase) : ligne.prixReel })
  }

  const pas = pesable ? 0.5 : 1

  return (
    <div className="panier-ligne">
      <div className="panier-ligne-haut">
        {/* L'image suit le produit jusque dans le panier. */}
        <Avatar photo={p.photo} icone={iconeProduit(p.nom)} nom={p.nom} taille={46} rayon={14} fond={fondProduit(p.nom)} />
        <div className="panier-ligne-nom">{p.nom}<b>{fcfa(total)}</b></div>
        <button type="button" className="panier-retirer" aria-label={`Retirer ${p.nom}`} onClick={surRetrait}><Trash2 aria-hidden /></button>
      </div>

      <div className="panier-ligne-bas">
        <div className="stock-reglage">
          <button type="button" className="stock-bouton moins" aria-label="Diminuer" onClick={() => definirNombre(nombreLigne(ligne) - pas)}><Minus aria-hidden /></button>
          {pesable
            ? <label className="panier-poids"><input type="number" inputMode="decimal" step="0.05" value={nombreLigne(ligne)} onChange={(e) => definirPoids(e.target.value)} aria-label={`Quantité en ${libelle}`} />{libelle}</label>
            : <span className="stock-nombre">{nombreLigne(ligne)}</span>}
          <button type="button" className="stock-bouton plus" aria-label="Augmenter" onClick={() => definirNombre(nombreLigne(ligne) + pas)}><Plus aria-hidden /></button>
        </div>
        {(p.conditionnements?.length ?? 0) > 0 && (
          <select className="panier-choix" value={ligne.conditionnement ? String(ligne.conditionnement.id) : ''} onChange={(e) => choisirConditionnement(e.target.value)} aria-label="Vendu par">
            <option value="">Détail ({libelle})</option>
            {(p.conditionnements || []).map((c) => <option key={c.id} value={c.id}>{c.libelle}</option>)}
          </select>
        )}
      </div>
      {/* Le serveur refusera au-delà du stock : autant le voir AVANT d'encaisser. */}
      {ligne.quantiteBase > p.stock && <p className="panier-alerte">Il en reste seulement {quantiteFr(p.stock / facteurAffichage)}</p>}

      {negociable && (
        <div className="panier-prix">
          <button type="button" onClick={() => definirMode(mode === 'unitaire' ? 'total' : 'unitaire')}>{mode === 'unitaire' ? `Prix / ${libelleLigne(ligne)}` : 'Prix total'}</button>
          <input type="number" inputMode="numeric" value={mode === 'unitaire' ? ligne.prixReel : total} onChange={(e) => definirPrix(e.target.value)} className={sousLePlancher || aPerte ? 'mauvais' : ''} aria-label={mode === 'unitaire' ? `Prix par ${libelleLigne(ligne)}` : 'Prix total'} />
          {remise > 0 && <span>remise {fcfa(remise)}</span>}
        </div>
      )}

      {/* Design 3.3 — « la marge qui respire » : verte et calme si saine, ambre
          qui pulse quand elle fond, rouge qui tremble sous le plancher. */}
      {(() => {
        const ratio = total > 0 ? marge / total : 0
        const niveau = sousLePlancher || aPerte ? 'danger' : ratio < 0.12 ? 'attention' : 'ok'
        // La marge guide un prix qu'on DISCUTE. À prix fixe et sain, c'est un chiffre de plus, que le client lit aussi.
        if (!negociable && niveau === 'ok') return null
        return (
          <div className={`marge-jauge marge-${niveau}`}>
            <div className="marge-piste"><div className="marge-remplissage" style={{ width: `${Math.max(4, Math.min(100, ratio * 100))}%` }} /></div>
            <div className="marge-infos">
              <span>{marge >= 0 ? `vous gagnez ${fcfa(marge)}` : `vous perdez ${fcfa(-marge)}`}</span>
              {sousLePlancher
                ? <span className="marge-alerte"><TriangleAlert aria-hidden />prix trop bas{estEmploye ? ' : vente refusée' : ''}</span>
                : aPerte ? <span className="marge-alerte"><TriangleAlert aria-hidden />à perte</span> : null}
            </div>
          </div>
        )
      })()}
    </div>
  )
}

function FenetrePaiement({ total, envoi, surFermeture, surPaiement, surCredit }: { total: number; envoi: string | null; surFermeture: () => void; surPaiement: (m: string) => void; surCredit: () => void }) {
  const moyens = [
    { cle: 'especes', titre: 'Espèces', image: <IconeSection ecran="caisse" taille={58} />, clic: () => surPaiement('especes') },
    { cle: 'wave', titre: 'Wave', image: <img src="/paiement/wave.png" alt="" width={54} height={54} />, clic: () => surPaiement('wave') },
    { cle: 'orange', titre: 'Orange Money', image: <img src="/paiement/orange-money.png" alt="" width={54} height={54} />, clic: () => surPaiement('orange') },
    { cle: 'credit', titre: 'Crédit', image: <IconeSection ecran="credits" taille={58} />, clic: surCredit },
  ]
  return (
    <div className="fenetre-calque feuille" onClick={surFermeture}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-label="Encaisser" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><span>Le client paie comment ?</span><button type="button" aria-label="Annuler" onClick={surFermeture} disabled={!!envoi}><X aria-hidden /></button></div>
        {/* Le montant en très grand : c'est ce que le commerçant annonce au client. */}
        <div className="payer-montant">{fcfa(total)}</div>
        {/* Damier 2×2 : un pouce atteint les quatre moyens sans déplacer la main. */}
        <div className="payer-moyens">
          {moyens.map((m) => (
            <button key={m.cle} type="button" className={`payer-moyen payer-${m.cle} ${envoi === m.cle ? 'en-cours' : ''}`} disabled={!!envoi} onClick={m.clic}>
              {envoi === m.cle ? <span className="rond-attente" aria-hidden="true" /> : m.image}
              <span>{envoi === m.cle ? 'Un instant…' : m.titre}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Choix du client de la vente : habitué du fichier, nouveau nom, ou personne. */
function ChoixClient({ clients, actuel, surFermeture, surChoix }: {
  clients: ClientPourVente[]
  actuel: ClientVente | null
  surFermeture: () => void
  surChoix: (c: ClientVente | null) => void
}) {
  const [recherche, definirRecherche] = useState('')
  const [nouveau, definirNouveau] = useState(false)
  const [nom, definirNom] = useState('')
  const [telephone, definirTelephone] = useState('')

  const trouves = clients.filter((c) => c.nom.toLowerCase().includes(recherche.toLowerCase()) || (c.telephone || '').includes(recherche))

  return (
    // Un nom en cours de saisie ne se perd pas sur un toucher à côté.
    <div className="fenetre-calque" onClick={nouveau ? fermerSeulementParRetour(surFermeture) : surFermeture}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-client-vente" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="clients" taille={38} /><span id="titre-client-vente">{nouveau ? 'Nouveau client' : 'Qui achète ?'}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>

        {nouveau ? (
          <>
            <div className="groupe-champ"><label htmlFor="client-vente-nom">Son nom</label><input id="client-vente-nom" value={nom} onChange={(e) => definirNom(e.target.value)} placeholder="Awa Ndiaye" autoCapitalize="words" autoFocus /></div>
            <div className="groupe-champ"><label htmlFor="client-vente-tel">Son numéro</label><input id="client-vente-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => definirTelephone(e.target.value)} placeholder="77 123 45 67" /></div>
            <p className="carte-aide">Sa fiche sera créée seulement si la vente se fait à crédit.</p>
            <div className="fenetre-actions">
              <button className="bouton-annuler" onClick={() => definirNouveau(false)}>Retour</button>
              <button className="bouton-valider" disabled={!nom.trim()} onClick={() => surChoix({ id: null, nom: nom.trim(), telephone: telephone || null })}>Choisir</button>
            </div>
          </>
        ) : (
          <>
            {clients.length > 4 && <ChampRecherche valeur={recherche} surValeur={definirRecherche} placeholder="Chercher un nom ou un numéro" />}

            <button className="volet-element" onClick={() => surChoix(null)}>
              <span className="volet-icone" style={{ background: 'var(--fond)', color: 'var(--attenue)' }}><UserRound size={22} aria-hidden /></span>
              <div><h3>Client de passage</h3><p>Sans fiche</p></div>
              {!actuel && <CircleCheck className="volet-chevron coche-verte" size={24} aria-label="choisi" />}
            </button>

            <button className="volet-element" onClick={() => definirNouveau(true)}>
              <span className="volet-icone" style={{ background: 'var(--marque-teinte)', color: 'var(--marque-fonce)' }}><UserPlus size={22} aria-hidden /></span>
              <div><h3>Nouveau client</h3><p>Son nom et son numéro</p></div>
              <ChevronRight className="volet-chevron" size={20} aria-hidden />
            </button>

            {clients.length > 0 && <div className="section-libelle" style={{ marginTop: 12 }}>Mes clients ({trouves.length})</div>}
            <div className="volet-liste">
              {clients.length > 0 && trouves.length === 0 && <p className="liste-vide">Personne à ce nom.</p>}
              {trouves.map((c) => (
                <button key={c.id} className="volet-element" onClick={() => surChoix({ id: c.id, nom: c.nom, telephone: c.telephone })}>
                  <Avatar nom={c.nom} taille={42} rayon={13} />
                  <div><h3>{c.nom}</h3><p>{c.telephone || 'sans numéro'}</p></div>
                  {actuel?.id === c.id && <CircleCheck className="volet-chevron coche-verte" size={24} aria-label="choisi" />}
                </button>
              ))}
            </div>
            <button className="bouton-annuler" style={{ width: '100%', marginTop: 10 }} onClick={surFermeture}>Fermer</button>
          </>
        )}
      </div>
    </div>
  )
}

/**
 * Vente à crédit.
 *
 * Un crédit est une dette : elle doit porter un NOM connu de la boutique,
 * sinon ni l'historique ni la relance ne fonctionnent. On exige donc un client
 * (choisi dans le fichier ou créé au vol) et on affiche le score de risque
 * calculé sur SES achats passés avant de valider.
 */
function FenetreCredit({ total, client, clients, envoi, surChoixClient, surFermeture, surValidation }: {
  total: number
  client: ClientVente | null
  clients: ClientPourVente[]
  envoi: boolean
  surChoixClient: () => void
  surFermeture: () => void
  surValidation: (d: DonneesCredit) => void
}) {
  const [echeance, definirEcheance] = useState('')
  const [score, definirScore] = useState<ScoreCredit | null>(null)

  const RISQUE = {
    vert: { couleur: 'var(--vert)', fond: 'var(--succes-fond)', texte: 'Risque faible' },
    orange: { couleur: 'var(--attention)', fond: 'var(--attention-fond)', texte: 'Risque moyen' },
    rouge: { couleur: 'var(--danger)', fond: 'var(--danger-fond)', texte: 'Risque élevé' },
  } as const

  // Score dès qu'un client est choisi : on ne prête pas à l'aveugle.
  useEffect(() => {
    if (!client || total <= 0) { definirScore(null); return }
    const minuterie = setTimeout(() => {
      Ia.scoreCredit({ montant: total, date_echeance: echeance || null, client_id: client.id, nom_client: client.nom })
        .then(definirScore).catch(() => definirScore(null))
    }, 350)
    return () => clearTimeout(minuterie)
  }, [client, total, echeance])

  const connu = client?.id != null && clients.some((c) => c.id === client.id)

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(() => { if (!envoi) surFermeture() })}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-vente-credit" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="credits" taille={38} /><span id="titre-vente-credit">Vente à crédit</span><button type="button" aria-label="Fermer" onClick={surFermeture} disabled={envoi}><X aria-hidden /></button></div>

        <div className="paiement-montant">
          <span className="paiement-montant-libelle">Montant à crédit</span>
          <span className="paiement-montant-valeur">{fcfa(total)}</span>
        </div>

        <PuceClient client={client} titre="Qui prend à crédit ?" alerte aide={client ? (connu ? 'Déjà dans vos clients' : 'Nouveau : sa fiche sera créée') : 'Il faut un nom pour un crédit'} surClic={surChoixClient} />

        {score && (
          <div className="score-carte" style={{ background: RISQUE[score.risque].fond, border: `1px solid ${RISQUE[score.risque].couleur}33` }}>
            <AnneauScore score={score.score} couleur={RISQUE[score.risque].couleur} libelle={RISQUE[score.risque].texte} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="score-titre" style={{ color: RISQUE[score.risque].couleur }}>{RISQUE[score.risque].texte}</div>
              {score.raisons.map((r, i) => <div key={i} className="score-raison">{r}</div>)}
            </div>
          </div>
        )}

        <div className="groupe-champ"><label htmlFor="credit-vente-echeance">Il paiera avant le (facultatif)</label><input id="credit-vente-echeance" type="date" value={echeance} onChange={(e) => definirEcheance(e.target.value)} /></div>

        <div className="fenetre-actions">
          <button className="bouton-annuler" onClick={surFermeture} disabled={envoi}>Annuler</button>
          <button className="bouton-valider" disabled={!client || envoi}
            onClick={() => client && surValidation({ client_id: client.id, nom_client: client.nom, telephone_client: client.telephone, date_echeance: echeance })}>
            {envoi ? 'Un instant…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}

function FenetreProduitRapide({ nomPropose, categories, surFermeture, surCreation }: { nomPropose: string; categories: Categorie[]; surFermeture: () => void; surCreation: () => void }) {
  const [nom, definirNom] = useState(nomPropose); const [prix, definirPrix] = useState(''); const [stock, definirStock] = useState('')
  const [categorieId, definirCategorieId] = useState(''); const [envoi, definirEnvoi] = useState(false)
  const enCours = useRef(false)

  const enregistrer = async () => {
    if (!nom.trim() || !prix) return bulle('Il faut un nom et un prix', 'erreur')
    if (enCours.current) return
    enCours.current = true
    definirEnvoi(true)
    try {
      await Produits.creer({ nom: nom.trim(), prix_vente: Number(prix), stock: Number(stock) || 0, categorie_id: categorieId ? Number(categorieId) : null })
      surCreation()
    } catch (e: any) { bulle(e?.response?.data?.erreur || e?.response?.data?.message || (e?.response ? 'Le produit n’a pas pu être ajouté' : 'Pas de réseau : le produit n’est PAS ajouté'), 'erreur') } finally { enCours.current = false; definirEnvoi(false) }
  }

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-produit-rapide" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="stock" taille={38} /><span id="titre-produit-rapide">Nouveau produit</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <div className="groupe-champ"><label htmlFor="rapide-nom">Son nom</label><input id="rapide-nom" value={nom} onChange={(e) => definirNom(e.target.value)} placeholder="Riz parfumé 1 kg" autoFocus /></div>
        <div className="champs-duo">
          <div className="groupe-champ"><label htmlFor="rapide-prix">Prix (FCFA)</label><input id="rapide-prix" type="number" inputMode="numeric" min={0} value={prix} onChange={(e) => definirPrix(e.target.value)} placeholder="500" /></div>
          <div className="groupe-champ"><label htmlFor="rapide-stock">Combien en stock</label><input id="rapide-stock" type="number" inputMode="numeric" min={0} value={stock} onChange={(e) => definirStock(e.target.value)} placeholder="0" /></div>
        </div>
        <div className="groupe-champ"><label htmlFor="rapide-categorie">Catégorie</label>
          <select id="rapide-categorie" value={categorieId} onChange={(e) => definirCategorieId(e.target.value)}>
            <option value="">Sans catégorie</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.nom}</option>)}
          </select>
        </div>
        <div className="fenetre-actions">
          <button className="bouton-annuler" onClick={surFermeture}>Annuler</button>
          <button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : 'Ajouter'}</button>
        </div>
      </div>
    </div>
  )
}
