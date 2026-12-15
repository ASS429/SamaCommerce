import IconeSection from '../composants/IconeSection'
import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import ChampRecherche from '../composants/ChampRecherche'
import EtatVide from '../composants/EtatVide'
import { fermerSeulementParRetour } from '../outils/fenetres'
import { Categories, type Categorie } from '../outils/api'
import { demanderConfirmation, bulle } from '../outils/bulles'
import { GrilleSquelette } from '../composants/Squelette'
import { iconeProduit } from '../outils/iconeProduit'
import { teinteDe } from '../outils/teinte'
import ErreurChargement from '../composants/ErreurChargement'
import { decrireErreur } from '../outils/erreursChargement'
import { useProduits, useCategories, useRafraichirCatalogue, LISTE_VIDE } from '../outils/requetes'

/* Palette d'icônes ORGANISÉE par famille de commerce : on cherche des yeux, pas
   au clavier. L'ordre suit ce qu'on trouve dans une boutique de quartier
   sénégalaise — alimentaire d'abord, puis entretien, puis le reste. */
const GROUPES_EMOJI: { libelle: string; emojis: string[] }[] = [
  { libelle: 'Alimentaire', emojis: ['🍚', '🍞', '🍝', '🌾', '🫘', '🧂', '🍬', '🧴', '🍅', '🧅', '🧄', '🌶️', '🥜', '🍯', '🧈', '🧀', '🥚', '🥫'] },
  { libelle: 'Boissons', emojis: ['💧', '🥤', '🧃', '🥛', '☕', '🍵', '🍶', '🧊'] },
  { libelle: 'Frais', emojis: ['🐟', '🥩', '🍗', '🥬', '🥕', '🥔', '🍌', '🍊', '🥭', '🍉', '🍎', '🍋'] },
  { libelle: 'Snacks', emojis: ['🍪', '🍫', '🍦', '🍟', '🍩', '🥐', '🍭'] },
  { libelle: 'Hygiène & entretien', emojis: ['🧼', '🧻', '🦷', '🍼', '💨', '🧹', '🧽', '💊'] },
  { libelle: 'Maison & divers', emojis: ['🔥', '🕯️', '🔋', '💡', '📱', '🚬', '📒', '🔧', '🧱', '🛒', '🏷️'] },
  { libelle: 'Mode', emojis: ['👕', '👖', '👗', '👔', '👟', '👠', '👜', '💍', '⌚', '💄', '🎩'] },
]

export default function SectionCategories() {
  const requeteCategories = useCategories()
  const requeteProduits = useProduits()   // sert uniquement au comptage par catégorie
  const categories = requeteCategories.data ?? LISTE_VIDE
  const produits = requeteProduits.data ?? LISTE_VIDE
  const [recherche, definirRecherche] = useState('')
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [enEdition, definirEnEdition] = useState<Categorie | null>(null)
  const chargement = requeteCategories.isPending
  /* react-query CONSERVE les dernières données valides quand un simple
     RAFRAÎCHISSEMENT échoue. Une requête ratée (API endormie une fois) laissait
     donc l'erreur enregistrée, et le grand bandeau s'affichait par-dessus une
     liste pourtant correcte — l'utilisateur croyait à une panne alors que ses
     produits étaient sous ses yeux.
     Règle : on n'alerte QUE si l'on n'a RIEN à montrer. Si des données sont
     affichées, l'échec devient un bandeau discret avec « Réessayer ». */
  const aDesDonnees = requeteCategories.data !== undefined
  const erreur = decrireErreur(requeteCategories.error)

  const recharger = useRafraichirCatalogue()

  const nombreProduits = (id: number) => produits.filter((p) => p.categorie_id === id).length
  const supprimer = async (c: Categorie) => {
    const n = nombreProduits(c.id)
    if (!await demanderConfirmation(n ? `Supprimer « ${c.nom} » ? Ses ${n} produits resteront, sans catégorie.` : `Supprimer « ${c.nom} » ?`, 'Supprimer')) return false
    try { await Categories.supprimer(c.id); recharger(); return true } catch (e: any) { bulle(e?.response?.data?.erreur || 'La catégorie n’a pas pu être supprimée', 'erreur'); return false }
  }
  const ouvrir = (c: Categorie | null) => { definirEnEdition(c); definirFenetreOuverte(true) }
  const filtrees = categories.filter((c) => c.nom.toLowerCase().includes(recherche.toLowerCase()))

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="categories" taille={34} />Catégories</h2>
        <div className="page-actions"><button className="bouton-principal" onClick={() => ouvrir(null)}><Plus aria-hidden />Ajouter</button></div>
      </div>
      {categories.length > 6 && <ChampRecherche valeur={recherche} surValeur={definirRecherche} placeholder="Nom de la catégorie" />}

      {chargement && <GrilleSquelette nombre={6} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={recharger} compacte={aDesDonnees} />}
      {!chargement && !erreur && categories.length === 0 && (
        <EtatVide ecran="categories" titre="Aucune catégorie" aide="Rangez vos produits par famille : riz, boissons, savons… Vendre les montre en haut de l'écran."
          action={<button className="bouton-principal" onClick={() => ouvrir(null)}><Plus aria-hidden />Créer une catégorie</button>} />
      )}
      {!chargement && categories.length > 0 && filtrees.length === 0 && <p className="liste-vide">Aucune catégorie de ce nom.</p>}

      {/* Chaque catégorie porte SA couleur, déduite de son nom (outils/teinte) :
          on retrouve « Boissons » à sa couleur sans lire l'étiquette. Toucher la
          tuile l'ouvre ; le réglage du prix n'est plus sur la tuile, où un
          toucher par erreur le changeait. */}
      {!chargement && (
        <div className="grille-categories">
          {filtrees.map((c) => (
            <button key={c.id} type="button" className={`cat-carte cat-carte--teinte tuile-${teinteDe(c.nom)}`} onClick={() => ouvrir(c)} aria-label={`${c.nom}, ${nombreProduits(c.id)} produits. Modifier`}>
              <span className="cat-emoji" aria-hidden="true">{c.emoji}</span>
              <span className="cat-nom">{c.nom}</span>
              <span className="cat-compte">{nombreProduits(c.id)} produit{nombreProduits(c.id) > 1 ? 's' : ''}{c.negociable ? ' · à discuter' : ''}</span>
            </button>
          ))}
        </div>
      )}

      {fenetreOuverte && (
        <FenetreCategorie categorie={enEdition} surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); recharger() }}
          surSuppression={enEdition ? async () => { if (await supprimer(enEdition)) definirFenetreOuverte(false) } : undefined} />
      )}
    </>
  )
}

function FenetreCategorie({ categorie, surFermeture, surEnregistrement, surSuppression }: { categorie: Categorie | null; surFermeture: () => void; surEnregistrement: () => void; surSuppression?: () => void }) {
  const [nom, definirNom] = useState(categorie?.nom ?? '')
  const [emoji, definirEmoji] = useState(categorie?.emoji || '🏷️')
  const [choisiALaMain, definirChoisiALaMain] = useState(!!categorie) // l'utilisateur a-t-il choisi l'icône lui-même ?
  const [negociable, definirNegociable] = useState(!!categorie?.negociable)
  const [envoi, definirEnvoi] = useState(false)

  /* Suggestion automatique : « Boissons » propose 🥤 avant même que le
     commerçant ouvre la grille. Le même moteur que les produits, donc la
     catégorie et ses articles portent des images cohérentes. */
  const surNom = (v: string) => {
    definirNom(v)
    if (!choisiALaMain) {
      const suggestion = iconeProduit(v)
      definirEmoji(suggestion === '📦' ? '🏷️' : suggestion)
    }
  }

  const enregistrer = async () => {
    if (!nom.trim()) return bulle('Donnez un nom à la catégorie', 'erreur')
    definirEnvoi(true)
    const charge = { nom: nom.trim(), emoji, negociable }
    try { if (categorie) await Categories.modifier(categorie.id, charge); else await Categories.creer(charge); surEnregistrement() }
    catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'La catégorie n’a pas pu être enregistrée' : 'Pas de réseau : rien n’a été enregistré'), 'erreur') } finally { definirEnvoi(false) }
  }

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-categorie" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="categories" taille={38} /><span id="titre-categorie">{categorie ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>

        <div className="cat-apercu"><span>{emoji}</span><b>{nom || 'Nom de la catégorie'}</b></div>

        <div className="groupe-champ"><label htmlFor="categorie-nom">Nom</label><input id="categorie-nom" value={nom} onChange={(e) => surNom(e.target.value)} placeholder="Boissons, savons, riz…" autoCapitalize="sentences" /></div>

        <div className="groupe-champ"><label>Son image : touchez-en une</label></div>
        <div className="groupes-emoji">
          {GROUPES_EMOJI.map((g) => (
            <div key={g.libelle}>
              <div className="groupe-emoji-libelle">{g.libelle}</div>
              <div className="grille-emoji">
                {g.emojis.map((e) => (
                  <button key={e} type="button" className={`bouton-emoji ${emoji === e ? 'choisi' : ''}`}
                    onClick={() => { definirEmoji(e); definirChoisiALaMain(true) }} aria-label={`Icône ${e}`} aria-pressed={emoji === e}>{e}</button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Un vrai interrupteur, assez grand pour le pouce : la petite case à cocher se ratait. */}
        <button type="button" className="reglage-ligne" role="switch" aria-checked={negociable} onClick={() => definirNegociable((n) => !n)}>
          <span><b>Prix à discuter</b><small>{negociable ? 'Le vendeur peut changer le prix au moment de vendre' : 'Le prix est fixe'}</small></span>
          <span className="interrupteur" aria-hidden="true" />
        </button>

        <div className="fenetre-actions">
          <button className="bouton-annuler" onClick={surFermeture}>Annuler</button>
          <button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : categorie ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
        {surSuppression && <button type="button" className="bouton-supprimer-bas" onClick={surSuppression}><Trash2 aria-hidden />Supprimer cette catégorie</button>}
      </div>
    </div>
  )
}
