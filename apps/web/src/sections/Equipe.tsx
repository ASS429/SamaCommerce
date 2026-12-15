import IconeSection from '../composants/IconeSection'
import { useEffect, useState } from 'react'
import { Check, Copy, MessageCircle, Phone, Send, Trash2, UserPlus, X } from 'lucide-react'
import EtatVide from '../composants/EtatVide'
import { fermerSeulementParRetour } from '../outils/fenetres'
import type { Ecran } from './Accueil'
import { Membres, TOUTES_PERMISSIONS, identiteBoutique, type Membre } from '../outils/api'
import { demanderConfirmation, bulle } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import Avatar from '../composants/Avatar'
import ChoixPhoto from '../composants/ChoixPhoto'
import { messageInvitation, ouvrirWhatsapp, lienAppel } from '../outils/whatsapp'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

/* Chaque droit porte l'image de la section qu'il ouvre : le patron voit « ce
   que l'employé peut ouvrir » sans lire la liste. */
const PERMISSIONS: Record<string, { image: Ecran; libelle: string }> = {
  vente: { image: 'vente', libelle: 'Vendre' }, stock: { image: 'stock', libelle: 'Stock' }, categories: { image: 'categories', libelle: 'Catégories' },
  rapports: { image: 'rapports', libelle: 'Chiffres' }, caisse: { image: 'caisse', libelle: 'Caisse' }, credits: { image: 'credits', libelle: 'Crédits et retours' },
  clients: { image: 'clients', libelle: 'Clients' }, fournisseurs: { image: 'fournisseurs', libelle: 'Fournisseurs' }, commandes: { image: 'commandes', libelle: 'Commandes' },
  livraisons: { image: 'livraisons', libelle: 'Livraisons' },
}

const ROLES = { gerant: { libelle: 'Gérant' }, employe: { libelle: 'Vendeur' } } as const

const STATUTS: Record<string, { libelle: string; classe: string }> = {
  acceptee: { libelle: 'Actif', classe: 'recue' },
  invitee: { libelle: 'Invitation envoyée', classe: 'attente' },
  refusee: { libelle: 'Refusée', classe: 'refusee' },
}

/** Nom affiché : fiche saisie par le patron, sinon compte lié, sinon email. */
const nomAffiche = (m: Membre) => m.nom || m.nom_commerce_utilisateur || m.email.split('@')[0]
const telephoneAffiche = (m: Membre) => m.telephone || m.telephone_utilisateur || null

export default function Equipe() {
  const [membres, definirMembres] = useState<Membre[]>([])
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [enEdition, definirEnEdition] = useState<Membre | null>(null)
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => { effacer(); surveiller(Membres.lister().then(definirMembres)).finally(() => definirChargement(false)) }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const retirer = async (m: Membre) => {
    if (!await demanderConfirmation(`Retirer ${nomAffiche(m)} de l'équipe ? Il ne pourra plus ouvrir votre boutique.`, 'Retirer')) return false
    try { await Membres.supprimer(m.id); charger(); return true } catch { bulle('Le retrait n’a pas pu être fait', 'erreur'); return false }
  }
  const basculerPermission = async (m: Membre, cle: string) => {
    const permissions = { ...m.permissions, [cle]: !m.permissions[cle] }
    definirMembres((liste) => liste.map((x) => x.id === m.id ? { ...x, permissions } : x))
    try { await Membres.modifier(m.id, { permissions }) } catch { bulle('Pas enregistré : réessayez', 'erreur'); charger() }
  }

  return (
    <>
      <div className="page-entete"><h2><IconeSection ecran="equipe" taille={34} />Mon équipe</h2></div>

      {/* Inviter est l'action qui fait vivre cet écran : un bandeau, pas un petit bouton dans un coin. */}
      <button className="bandeau-couleur" onClick={() => { definirEnEdition(null); definirFenetreOuverte(true) }}>
        <span className="bandeau-icone" aria-hidden="true"><UserPlus /></span>
        <span style={{ minWidth: 0 }}>
          <span className="bandeau-titre" style={{ display: 'block' }}>Inviter un vendeur</span>
          <span className="bandeau-sous-titre" style={{ display: 'block' }}>Le lien part par WhatsApp</span>
        </span>
      </button>

      {chargement && <ListeSquelette nombre={2} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && membres.length === 0 && <EtatVide ecran="equipe" titre="Vous êtes seul pour l'instant" aide="Invitez un vendeur : il vend, et vous gardez la main sur les prix et les chiffres." />}

      <div className="articles">
        {!chargement && membres.map((m) => {
          const role = ROLES[m.role as keyof typeof ROLES] || ROLES.employe
          const statut = STATUTS[m.statut] || { libelle: m.statut, classe: 'attente' }
          const telephone = telephoneAffiche(m)
          const appel = lienAppel(telephone)
          return (
            <div key={m.id} className="credit-fiche client-fiche sans-dette">
              <button type="button" className="credit-haut client-ouvrir" onClick={() => { definirEnEdition(m); definirFenetreOuverte(true) }} aria-label={`Modifier ${nomAffiche(m)}`}>
                <Avatar photo={m.photo} nom={nomAffiche(m)} taille={50} rayon={16} />
                <span className="credit-identite">
                  <b>{nomAffiche(m)}</b>
                  <span>{role.libelle} · {telephone || m.email}</span>
                </span>
                <span className={`commande-statut ${statut.classe}`}>{statut.libelle}</span>
              </button>
              {telephone && (
                <div className="credit-actions">
                  {appel && <a className="fa-bouton fa-appeler" href={appel} aria-label={`Appeler ${nomAffiche(m)}`}><Phone aria-hidden />Appeler</a>}
                  <button className="fa-bouton fa-whatsapp" onClick={() => ouvrirWhatsapp(telephone, `Bonjour ${nomAffiche(m)},\n\n*${identiteBoutique().nom}*`)}><MessageCircle aria-hidden />WhatsApp</button>
                </div>
              )}
              <div className="droits-libelle">Ce qu'il peut ouvrir (touchez pour changer)</div>
              <div className="droits-grille">
                {TOUTES_PERMISSIONS.map((cle) => {
                  const p = PERMISSIONS[cle] || { image: 'profil' as Ecran, libelle: cle }
                  const oui = !!m.permissions?.[cle]
                  return (
                    <button key={cle} type="button" onClick={() => basculerPermission(m, cle)} className={`droit-puce ${oui ? 'allume' : ''}`} aria-pressed={oui}>
                      <IconeSection ecran={p.image} taille={26} /><span>{p.libelle}</span>{oui && <Check className="droit-coche" aria-hidden />}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {fenetreOuverte && (
        <FenetreMembre membre={enEdition} surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); charger() }}
          surRetrait={enEdition ? async () => { if (await retirer(enEdition)) definirFenetreOuverte(false) } : undefined} />
      )}
    </>
  )
}

function FenetreMembre({ membre, surFermeture, surEnregistrement, surRetrait }: { membre: Membre | null; surFermeture: () => void; surEnregistrement: () => void; surRetrait?: () => void }) {
  const [email, definirEmail] = useState(membre?.email ?? '')
  const [nom, definirNom] = useState(membre?.nom ?? '')
  const [telephone, definirTelephone] = useState(membre?.telephone ?? '')
  const [photo, definirPhoto] = useState<string | null>(membre?.photo ?? null)
  const [role, definirRole] = useState(membre?.role ?? 'employe')
  const [envoi, definirEnvoi] = useState(false)
  const [lien, definirLien] = useState<string | null>(null)

  const valider = async () => {
    definirEnvoi(true)
    try {
      if (membre) {
        await Membres.modifier(membre.id, { role, nom: nom || null, telephone: telephone || null, photo })
        bulle('Fiche mise à jour', 'succes')
        surEnregistrement()
        return
      }
      if (!email.trim()) return bulle('Donnez l’e-mail de votre vendeur', 'erreur')
      const d = await Membres.inviter({ email: email.trim(), role, nom: nom || null, telephone: telephone || null, photo })
      definirLien(d.lien_invitation || d.jeton_invitation)
    } catch (e: any) { bulle(e?.response?.data?.message || e?.response?.data?.erreur || (e?.response ? 'Rien n’a pu être enregistré' : 'Pas de réseau : rien n’a été envoyé'), 'erreur') } finally { definirEnvoi(false) }
  }

  /* L'invitation par email n'atteint pas nos utilisateurs : au Sénégal, on
     partage un lien par WhatsApp. Le message explique la marche à suivre en
     trois étapes numérotées. */
  const envoyerWhatsapp = () => {
    if (!lien) return
    ouvrirWhatsapp(telephone, messageInvitation(identiteBoutique(), { lien, role }))
  }

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-membre" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="equipe" taille={38} /><span id="titre-membre">{membre ? 'Fiche du vendeur' : 'Inviter un vendeur'}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        {lien ? (
          <>
            <div className="bandeau-couleur" style={{ marginBottom: 14 }}>
              <span className="bandeau-icone" aria-hidden="true"><Check /></span>
              <span style={{ minWidth: 0 }}>
                <span className="bandeau-titre" style={{ display: 'block' }}>Invitation prête</span>
                <span className="bandeau-sous-titre" style={{ display: 'block' }}>Envoyez-la à {nom || 'votre employé'}</span>
              </span>
            </div>
            <div className="apercu-whatsapp" style={{ wordBreak: 'break-all' }}>{lien}</div>
            <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
              <button className="bouton-whatsapp" onClick={envoyerWhatsapp}><Send aria-hidden />Envoyer par WhatsApp</button>
              <button className="fa-bouton fa-appeler" style={{ flex: '0 0 auto', minWidth: 104 }} onClick={() => { navigator.clipboard?.writeText(lien); bulle('Lien copié', 'succes') }}><Copy aria-hidden />Copier</button>
            </div>
            <button className="bouton-valider" style={{ width: '100%' }} onClick={surEnregistrement}>Terminé</button>
          </>
        ) : (
          <>
            <ChoixPhoto valeur={photo} surChangement={definirPhoto} nom={nom || email} libelle="Photo du vendeur (facultatif)" />
            <div className="groupe-champ"><label htmlFor="membre-nom">Son nom</label><input id="membre-nom" value={nom} onChange={(e) => definirNom(e.target.value)} placeholder="Awa Ndiaye" autoCapitalize="words" /></div>
            {!membre && <div className="groupe-champ"><label htmlFor="membre-email">Son e-mail</label><input id="membre-email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => definirEmail(e.target.value)} placeholder="nom@exemple.com" /></div>}
            <div className="groupe-champ"><label htmlFor="membre-tel">Son numéro WhatsApp</label><input id="membre-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => definirTelephone(e.target.value)} placeholder="77 123 45 67" /></div>
            <div className="groupe-champ"><label htmlFor="membre-role">Son rôle</label>
              <select id="membre-role" value={role} onChange={(e) => definirRole(e.target.value)}>
                <option value="employe">Vendeur : il vend, c'est tout (au départ)</option>
                <option value="gerant">Gérant : il peut tout ouvrir</option>
              </select>
            </div>
            <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={valider} disabled={envoi}>{envoi ? 'Un instant…' : membre ? 'Enregistrer' : 'Inviter'}</button></div>
            {surRetrait && <button type="button" className="bouton-supprimer-bas" onClick={surRetrait}><Trash2 aria-hidden />Retirer de l'équipe</button>}
          </>
        )}
      </div>
    </div>
  )
}
