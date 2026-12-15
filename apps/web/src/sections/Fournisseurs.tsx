import IconeSection from '../composants/IconeSection'
import { useEffect, useState } from 'react'
import { ClipboardList, MessageCircle, Phone, Plus, Send, StickyNote, Trash2, X } from 'lucide-react'
import { Fournisseurs as ApiFournisseurs, Commandes, fcfa, type Fournisseur } from '../outils/api'
import { demanderConfirmation, bulle } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import Avatar from '../composants/Avatar'
import ChoixPhoto from '../composants/ChoixPhoto'
import ChampRecherche from '../composants/ChampRecherche'
import EtatVide from '../composants/EtatVide'
import { lienAppel } from '../outils/whatsapp'
import { fermerSeulementParRetour } from '../outils/fenetres'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

export default function Fournisseurs() {
  const [liste, definirListe] = useState<Fournisseur[]>([])
  const [commandes, definirCommandes] = useState<any[]>([])
  const [recherche, definirRecherche] = useState('')
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [enEdition, definirEnEdition] = useState<Fournisseur | null>(null)
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()
  const [apercu, definirApercu] = useState<{ fournisseur: Fournisseur; message: string; lien: string } | null>(null)

  const charger = () => {
    effacer()
    surveiller(ApiFournisseurs.lister().then(definirListe)).finally(() => definirChargement(false))
    Commandes.lister().then(definirCommandes).catch(() => {}) // secondaire : ne bloque pas la liste
  }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const supprimer = async (f: Fournisseur) => {
    if (!await demanderConfirmation(`Supprimer « ${f.nom} » ?`, 'Supprimer')) return false
    try { await ApiFournisseurs.supprimer(f.id); charger(); return true } catch { bulle('Le fournisseur n’a pas pu être supprimé', 'erreur'); return false }
  }

  /* La relance part APRÈS relecture : le commerçant voit le message tel qu'il
     sera envoyé (et peut annuler s'il s'est trompé de fournisseur). */
  const relancer = async (f: Fournisseur) => {
    try {
      const d = await ApiFournisseurs.messageReappro(f.id)
      definirApercu({ fournisseur: f, message: d.message, lien: d.url_whatsapp })
    } catch (e: any) { bulle(e?.response ? 'Le message n’a pas pu être préparé' : 'Pas de réseau : réessayez', 'erreur') }
  }

  const chiffresDe = (f: Fournisseur) => {
    const siennes = commandes.filter((c) => c.fournisseur_id === f.id)
    return { nb: siennes.length, total: siennes.reduce((s, c) => s + Number(c.total || 0), 0) }
  }
  const filtres = liste.filter((f) => f.nom.toLowerCase().includes(recherche.toLowerCase()) || (f.telephone || '').includes(recherche))
  const ouvrir = (f: Fournisseur | null) => { definirEnEdition(f); definirFenetreOuverte(true) }

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="fournisseurs" taille={34} />Fournisseurs</h2>
        <div className="page-actions"><button className="bouton-principal" data-guide="fournisseurs-ajouter" onClick={() => ouvrir(null)}><Plus aria-hidden />Ajouter</button></div>
      </div>
      {liste.length > 3 && <ChampRecherche valeur={recherche} surValeur={definirRecherche} placeholder="Nom ou numéro du fournisseur" />}

      {chargement && <ListeSquelette nombre={3} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && liste.length === 0 && (
        <EtatVide ecran="fournisseurs" titre="Aucun fournisseur" aide="Ajoutez celui qui vous livre le plus souvent : un toucher suffira pour le relancer."
          action={<button className="bouton-principal" onClick={() => ouvrir(null)}><Plus aria-hidden />Ajouter un fournisseur</button>} />
      )}
      {!chargement && liste.length > 0 && filtres.length === 0 && <p className="liste-vide">Aucun fournisseur de ce nom.</p>}

      <div className="articles">
        {!chargement && filtres.map((f) => {
          const chiffres = chiffresDe(f)
          const appel = lienAppel(f.telephone)
          return (
            <div key={f.id} className="credit-fiche client-fiche sans-dette">
              <button type="button" className="credit-haut client-ouvrir" onClick={() => ouvrir(f)} aria-label={`Modifier ${f.nom}`}>
                <Avatar photo={f.photo} nom={f.nom} taille={50} rayon={16} />
                <span className="credit-identite">
                  <b>{f.nom}</b>
                  <span>{f.telephone || f.adresse || 'Pas de numéro'}</span>
                  <span className="credit-date"><ClipboardList aria-hidden />{chiffres.nb} commande{chiffres.nb > 1 ? 's' : ''} · {fcfa(chiffres.total)}</span>
                </span>
              </button>
              {f.notes && <p className="fiche-note"><StickyNote aria-hidden />{f.notes}</p>}
              {f.telephone && (
                <div className="credit-actions">
                  {appel && <a className="fa-bouton fa-appeler" href={appel} aria-label={`Appeler ${f.nom}`}><Phone aria-hidden />Appeler</a>}
                  <button className="fa-bouton fa-whatsapp" onClick={() => relancer(f)}><MessageCircle aria-hidden />Recommander</button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {apercu && (
        <div className="fenetre-calque" onClick={() => definirApercu(null)}>
          <div className="fenetre-boite" role="dialog" aria-modal="true" aria-label={`Message pour ${apercu.fournisseur.nom}`} onClick={(e) => e.stopPropagation()}>
            <div className="feuille-tete"><IconeSection ecran="fournisseurs" taille={38} /><span>Message pour {apercu.fournisseur.nom}</span><button type="button" aria-label="Fermer" onClick={() => definirApercu(null)}><X aria-hidden /></button></div>
            <div className="apercu-whatsapp">{apercu.message}</div>
            <div className="fenetre-actions">
              <button className="bouton-annuler" onClick={() => definirApercu(null)}>Annuler</button>
              <button className="bouton-valider bouton-whatsapp-plein" onClick={() => { window.open(apercu.lien, '_blank', 'noopener'); definirApercu(null) }}><Send aria-hidden />Envoyer</button>
            </div>
          </div>
        </div>
      )}

      {fenetreOuverte && (
        <FenetreFournisseur fournisseur={enEdition} surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); charger() }}
          surSuppression={enEdition ? async () => { if (await supprimer(enEdition)) definirFenetreOuverte(false) } : undefined} />
      )}
    </>
  )
}

function FenetreFournisseur({ fournisseur, surFermeture, surEnregistrement, surSuppression }: { fournisseur: Fournisseur | null; surFermeture: () => void; surEnregistrement: () => void; surSuppression?: () => void }) {
  const [nom, definirNom] = useState(fournisseur?.nom ?? '')
  const [telephone, definirTelephone] = useState(fournisseur?.telephone ?? '')
  const [email, definirEmail] = useState(fournisseur?.email ?? '')
  const [adresse, definirAdresse] = useState(fournisseur?.adresse ?? '')
  const [notes, definirNotes] = useState(fournisseur?.notes ?? '')
  const [photo, definirPhoto] = useState<string | null>(fournisseur?.photo ?? null)
  const [envoi, definirEnvoi] = useState(false)

  const enregistrer = async () => {
    if (!nom.trim()) return bulle('Donnez le nom du fournisseur', 'erreur')
    definirEnvoi(true)
    const charge = { nom: nom.trim(), telephone: telephone || null, email: email || null, adresse: adresse || null, notes: notes || null, photo }
    try { if (fournisseur) await ApiFournisseurs.modifier(fournisseur.id, charge); else await ApiFournisseurs.creer(charge); surEnregistrement() }
    catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'Le fournisseur n’a pas pu être enregistré' : 'Pas de réseau : rien n’a été enregistré'), 'erreur') } finally { definirEnvoi(false) }
  }

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-fournisseur" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="fournisseurs" taille={38} /><span id="titre-fournisseur">{fournisseur ? 'Fiche du fournisseur' : 'Nouveau fournisseur'}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <ChoixPhoto valeur={photo} surChangement={definirPhoto} nom={nom} libelle="Photo ou logo (facultatif)" />
        <div className="groupe-champ"><label htmlFor="fournisseur-nom">Nom</label><input id="fournisseur-nom" value={nom} onChange={(e) => definirNom(e.target.value)} placeholder="Grossiste Diallo" autoCapitalize="words" /></div>
        <div className="groupe-champ"><label htmlFor="fournisseur-tel">Numéro WhatsApp</label><input id="fournisseur-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => definirTelephone(e.target.value)} placeholder="77 123 45 67" /></div>
        <div className="groupe-champ"><label htmlFor="fournisseur-notes">Note</label><textarea id="fournisseur-notes" value={notes} onChange={(e) => definirNotes(e.target.value)} placeholder="Jours de livraison, paiement…" /></div>
        <details className="options-formulaire" open={!!(fournisseur?.email || fournisseur?.adresse)}>
          <summary>Plus d'informations</summary>
          <div className="groupe-champ"><label htmlFor="fournisseur-adresse">Adresse</label><input id="fournisseur-adresse" value={adresse} onChange={(e) => definirAdresse(e.target.value)} /></div>
          <div className="groupe-champ"><label htmlFor="fournisseur-email">E-mail</label><input id="fournisseur-email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => definirEmail(e.target.value)} /></div>
        </details>
        <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : fournisseur ? 'Enregistrer' : 'Ajouter'}</button></div>
        {surSuppression && <button type="button" className="bouton-supprimer-bas" onClick={surSuppression}><Trash2 aria-hidden />Supprimer ce fournisseur</button>}
      </div>
    </div>
  )
}
