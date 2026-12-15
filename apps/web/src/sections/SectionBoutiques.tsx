import IconeSection from '../composants/IconeSection'
import { useEffect, useRef, useState } from 'react'
import { ArrowRightLeft, CircleCheck, MapPin, Package, Pencil, Phone, Plus, ShoppingCart, Trash2, Users, X } from 'lucide-react'
import { Boutiques as ApiBoutiques, enregistrerUtilisateur, lireUtilisateur, type Boutique } from '../outils/api'
import { bulle, demanderConfirmation } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import Avatar from '../composants/Avatar'
import ChoixPhoto from '../composants/ChoixPhoto'
import EtatVide from '../composants/EtatVide'
import { lienAppel } from '../outils/whatsapp'
import { fermerSeulementParRetour } from '../outils/fenetres'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

/* Enseignes proposées : on couvre les commerces les plus fréquents au Sénégal
   (boutique de quartier, alimentation générale, pharmacie, quincaillerie…).
   Le commerçant choisit une IMAGE, pas un mot. */
const ENSEIGNES = ['🏪', '🏬', '🛒', '🥬', '🍞', '🥩', '🐟', '🍲', '👕', '👟', '💊', '📱', '💇', '🔧', '🧱', '⛽', '📚', '🧴']

const messageErreur = (e: any, sansReseau: string) => e?.response?.data?.message || e?.response?.data?.erreur || (e?.response ? 'Le serveur a refusé : réessayez' : sansReseau)

export default function SectionBoutiques() {
  const [liste, definirListe] = useState<Boutique[]>([])
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [enEdition, definirEnEdition] = useState<Boutique | null>(null)
  const [chargement, definirChargement] = useState(true)
  const [activation, definirActivation] = useState<number | null>(null)
  const { erreur, surveiller, effacer } = useErreurChargement()
  const boutiqueActiveId = lireUtilisateur()?.boutique_active_id

  const charger = () => { effacer(); surveiller(ApiBoutiques.lister().then(definirListe)).finally(() => definirChargement(false)) }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const ouvrir = (b: Boutique | null) => { definirEnEdition(b); definirFenetreOuverte(true) }

  const activer = async (b: Boutique) => {
    if (activation !== null) return
    definirActivation(b.id)
    try { await ApiBoutiques.activer(b.id) } catch (e) {
      definirActivation(null)
      bulle(messageErreur(e, 'Pas de réseau : vous restez dans la même boutique'), 'erreur')
      return
    }
    // L'utilisateur mémorisé change de boutique, puis on recharge pour que tout l'écran suive.
    const u = lireUtilisateur()
    if (u) enregistrerUtilisateur({ ...u, boutique_active_id: b.id })
    window.location.reload()
  }
  const supprimer = async (b: Boutique) => {
    if (!await demanderConfirmation(`Supprimer « ${b.nom} » ?`, 'Supprimer')) return false
    try { await ApiBoutiques.supprimer(b.id); charger(); return true } catch (e) { bulle(messageErreur(e, 'Pas de réseau : rien n’a été supprimé'), 'erreur'); return false }
  }

  return (
    <>
      <div className="page-entete"><h2><IconeSection ecran="boutiques" taille={34} />Mes boutiques</h2><button className="bouton-principal" onClick={() => ouvrir(null)}><Plus aria-hidden />Boutique</button></div>

      {chargement && <ListeSquelette nombre={2} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && liste.length === 0 && <EtatVide ecran="boutiques" titre="Aucune boutique" aide="Créez votre première boutique." action={<button className="bouton-principal" onClick={() => ouvrir(null)}><Plus aria-hidden />Créer ma boutique</button>} />}

      {/* La boutique ACTIVE est un panneau violet, les autres restent des
          fiches blanches : on voit sur quel point de vente on travaille avant
          d'avoir lu un mot. Se tromper de boutique fausse toute la journée. */}
      <div className="articles">
        {!chargement && liste.map((b) => {
          const active = b.id === boutiqueActiveId
          const appel = lienAppel(b.telephone)
          if (active) {
            return (
              <div key={b.id} className="panneau">
                <div className="panneau-haut">
                  <Avatar photo={b.photo} icone={b.photo ? undefined : (b.emoji || '🏪')} nom={b.nom} taille={50} rayon={15} fond="rgba(255,255,255,.2)" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="panneau-libelle avec-icone"><CircleCheck aria-hidden />Vous travaillez ici{b.est_principale ? ' · principale' : ''}</div>
                    <div className="panneau-valeur" style={{ fontSize: 22 }}>{b.nom}</div>
                    {b.adresse && <div className="panneau-sous-titre avec-icone"><MapPin aria-hidden />{b.adresse}</div>}
                  </div>
                  <div className="panneau-haut-actions">
                    <button className="panneau-bouton" aria-label={`Modifier ${b.nom}`} onClick={() => ouvrir(b)}><Pencil aria-hidden /></button>
                  </div>
                </div>
                <div className="panneau-chiffres">
                  <div className="panneau-chiffre"><b>{b.nb_produits || 0}</b><span><Package aria-hidden />produits</span></div>
                  <div className="panneau-chiffre"><b>{b.nb_ventes || 0}</b><span><ShoppingCart aria-hidden />ventes</span></div>
                  <div className="panneau-chiffre"><b>{b.nb_membres || 0}</b><span><Users aria-hidden />vendeurs</span></div>
                </div>
                {appel && <a className="panneau-appel" href={appel} style={{ textDecoration: 'none' }}><Phone aria-hidden />{b.telephone}</a>}
              </div>
            )
          }
          return (
            <div key={b.id} className="credit-fiche client-fiche sans-dette">
              <button type="button" className="credit-haut client-ouvrir" onClick={() => ouvrir(b)} aria-label={`Modifier ${b.nom}`}>
                <Avatar photo={b.photo} icone={b.photo ? undefined : (b.emoji || '🏪')} nom={b.nom} taille={50} rayon={16} />
                <span className="credit-identite">
                  <b>{b.nom}</b>
                  {(b.adresse || b.telephone) && <span>{b.adresse || b.telephone}</span>}
                </span>
                {b.est_principale && <span className="commande-statut attente">Principale</span>}
              </button>
              <div className="boutique-chiffres">
                <span><Package aria-hidden /><b>{b.nb_produits || 0}</b> produits</span>
                <span><ShoppingCart aria-hidden /><b>{b.nb_ventes || 0}</b> ventes</span>
                <span><Users aria-hidden /><b>{b.nb_membres || 0}</b> vendeurs</span>
              </div>
              <div className="credit-actions">
                {appel && <a className="fa-bouton fa-appeler" href={appel} aria-label={`Appeler ${b.nom}`}><Phone aria-hidden />Appeler</a>}
                <button className="fa-bouton fa-aller" onClick={() => activer(b)} disabled={activation !== null}><ArrowRightLeft aria-hidden />{activation === b.id ? 'Un instant…' : 'Travailler ici'}</button>
              </div>
            </div>
          )
        })}
      </div>

      {fenetreOuverte && (
        <FenetreBoutique boutique={enEdition} surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); charger() }}
          surSuppression={enEdition && !enEdition.est_principale && enEdition.id !== boutiqueActiveId ? async () => { if (await supprimer(enEdition)) definirFenetreOuverte(false) } : undefined} />
      )}
    </>
  )
}

function FenetreBoutique({ boutique, surFermeture, surEnregistrement, surSuppression }: { boutique: Boutique | null; surFermeture: () => void; surEnregistrement: () => void; surSuppression?: () => void }) {
  const [nom, definirNom] = useState(boutique?.nom ?? '')
  const [emoji, definirEmoji] = useState(boutique?.emoji || '🏪')
  const [telephone, definirTelephone] = useState(boutique?.telephone ?? '')
  const [adresse, definirAdresse] = useState(boutique?.adresse ?? '')
  const [photo, definirPhoto] = useState<string | null>(boutique?.photo ?? null)
  const [envoi, definirEnvoi] = useState(false)
  const enCours = useRef(false)

  const enregistrer = async () => {
    if (!nom.trim()) return bulle('Donnez un nom à la boutique', 'erreur')
    if (enCours.current) return
    enCours.current = true
    definirEnvoi(true)
    const charge = { nom: nom.trim(), emoji, telephone: telephone || null, adresse: adresse || null, photo }
    try { if (boutique) await ApiBoutiques.modifier(boutique.id, charge); else await ApiBoutiques.creer(charge); surEnregistrement() }
    catch (e) { bulle(messageErreur(e, 'Pas de réseau : rien n’a été enregistré'), 'erreur') } finally { enCours.current = false; definirEnvoi(false) }
  }

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-boutique" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="boutiques" taille={38} /><span id="titre-boutique">{boutique ? 'Fiche de la boutique' : 'Nouvelle boutique'}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <ChoixPhoto valeur={photo} surChangement={definirPhoto} nom={nom} icone={emoji} libelle="Photo de la devanture (facultatif)" />
        <div className="groupe-champ"><label htmlFor="boutique-nom">Son nom</label><input id="boutique-nom" value={nom} onChange={(e) => definirNom(e.target.value)} placeholder="Boutique Ndiaye" autoCapitalize="words" /></div>
        <div className="champs-duo">
          <div className="groupe-champ"><label htmlFor="boutique-tel">Téléphone</label><input id="boutique-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => definirTelephone(e.target.value)} placeholder="77 123 45 67" /></div>
          <div className="groupe-champ"><label htmlFor="boutique-adresse">Quartier</label><input id="boutique-adresse" value={adresse} onChange={(e) => definirAdresse(e.target.value)} placeholder="Médina, rue 6" /></div>
        </div>
        <div className="groupe-champ"><label id="boutique-enseigne">Son image</label></div>
        <div className="grille-emoji" role="group" aria-labelledby="boutique-enseigne">
          {ENSEIGNES.map((e) => <button key={e} type="button" className={`bouton-emoji ${emoji === e ? 'choisi' : ''}`} aria-pressed={emoji === e} onClick={() => definirEmoji(e)}>{e}</button>)}
        </div>
        <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : boutique ? 'Enregistrer' : 'Créer'}</button></div>
        {surSuppression && <button type="button" className="bouton-supprimer-bas" onClick={surSuppression}><Trash2 aria-hidden />Supprimer cette boutique</button>}
      </div>
    </div>
  )
}
