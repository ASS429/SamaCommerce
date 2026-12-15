import IconeSection from '../composants/IconeSection'
import { useEffect, useState } from 'react'
import { BellRing, MessageCircle, Phone, Plus, ShoppingBasket, Trash2, X } from 'lucide-react'
import { Clients as ApiClients, identiteBoutique, fcfa, type Client } from '../outils/api'
import { bulle, demanderConfirmation } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import Avatar from '../composants/Avatar'
import ChoixPhoto from '../composants/ChoixPhoto'
import ChampRecherche from '../composants/ChampRecherche'
import EtatVide from '../composants/EtatVide'
import { messageRappelCredit, ouvrirWhatsapp, lienAppel } from '../outils/whatsapp'
import { fermerSeulementParRetour } from '../outils/fenetres'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

export default function Clients() {
  const [clients, definirClients] = useState<Client[]>([])
  const [recherche, definirRecherche] = useState('')
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [enEdition, definirEnEdition] = useState<Client | null>(null)
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => { effacer(); surveiller(ApiClients.lister().then(definirClients)).finally(() => definirChargement(false)) }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const supprimer = async (c: Client) => {
    const dette = Number(c.montant_credits || 0)
    if (!await demanderConfirmation(dette > 0 ? `Supprimer « ${c.nom} » ? Il vous doit encore ${fcfa(dette)} : la dette restera dans Crédits.` : `Supprimer « ${c.nom} » ?`, 'Supprimer')) return false
    try { await ApiClients.supprimer(c.id); charger(); return true }
    catch { bulle('Le client n’a pas pu être supprimé', 'erreur'); return false }
  }
  // Ceux qui doivent de l'argent d'abord : c'est d'eux qu'on vient s'occuper.
  const filtres = clients
    .filter((c) => c.nom.toLowerCase().includes(recherche.toLowerCase()) || (c.telephone || '').includes(recherche))
    .sort((a, b) => Number(b.montant_credits || 0) - Number(a.montant_credits || 0) || a.nom.localeCompare(b.nom))

  /** Rappel de dette : le message part prérempli, le commerçant n'a qu'à envoyer. */
  const rappel = (c: Client) => ouvrirWhatsapp(c.telephone, messageRappelCredit(identiteBoutique(), {
    client: c.nom, montant: Number(c.montant_credits || 0),
  }))
  const ouvrir = (c: Client | null) => { definirEnEdition(c); definirFenetreOuverte(true) }

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="clients" taille={34} />Clients</h2>
        <div className="page-actions"><button className="bouton-principal" data-guide="clients-ajouter" onClick={() => ouvrir(null)}><Plus aria-hidden />Ajouter</button></div>
      </div>
      {clients.length > 0 && <ChampRecherche valeur={recherche} surValeur={definirRecherche} placeholder="Nom ou numéro du client" />}

      {chargement && <ListeSquelette nombre={4} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && clients.length === 0 && (
        <EtatVide ecran="clients" titre="Aucun client" aide="Notez vos habitués : leurs achats et leurs dettes se suivent tout seuls."
          action={<button className="bouton-principal" onClick={() => ouvrir(null)}><Plus aria-hidden />Ajouter un client</button>} />
      )}
      {!chargement && !erreur && clients.length > 0 && filtres.length === 0 && <p className="liste-vide">Personne ne s'appelle comme ça.</p>}

      <div className="articles">
        {!chargement && filtres.map((c) => {
          const dette = Number(c.montant_credits || 0)
          const appel = lienAppel(c.telephone)
          return (
            <div key={c.id} className={`credit-fiche client-fiche ${dette > 0 ? '' : 'sans-dette'}`}>
              {/* Toucher le client ouvre sa fiche : photo, nom et numéro sont une seule cible. */}
              <button type="button" className="credit-haut client-ouvrir" onClick={() => ouvrir(c)} aria-label={`Modifier ${c.nom}`}>
                <Avatar photo={c.photo} nom={c.nom} taille={50} rayon={16} />
                <span className="credit-identite">
                  <b>{c.nom}</b>
                  <span>{c.telephone || c.adresse || 'Pas de numéro'}</span>
                  <span className="credit-date"><ShoppingBasket aria-hidden />{c.nb_achats || 0} achat{(c.nb_achats || 0) > 1 ? 's' : ''} · {fcfa(c.total_achats || 0)}</span>
                </span>
                {dette > 0 && <span className="credit-montant">{fcfa(dette)}<span className="credit-etiquette">doit</span></span>}
              </button>
              {c.telephone && (
                <div className="credit-actions">
                  {appel && <a className="fa-bouton fa-appeler" href={appel} aria-label={`Appeler ${c.nom}`}><Phone aria-hidden />Appeler</a>}
                  <button className="fa-bouton fa-whatsapp" onClick={() => ouvrirWhatsapp(c.telephone, `Bonjour ${c.nom},\n\n*${identiteBoutique().nom}*`)}><MessageCircle aria-hidden />WhatsApp</button>
                  {dette > 0 && <button className="fa-bouton fa-alerte" onClick={() => rappel(c)}><BellRing aria-hidden />Rappel</button>}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {fenetreOuverte && (
        <FenetreClient client={enEdition} surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); charger() }}
          surSuppression={enEdition ? async () => { if (await supprimer(enEdition)) definirFenetreOuverte(false) } : undefined} />
      )}
    </>
  )
}

function FenetreClient({ client, surFermeture, surEnregistrement, surSuppression }: { client: Client | null; surFermeture: () => void; surEnregistrement: () => void; surSuppression?: () => void }) {
  const [nom, definirNom] = useState(client?.nom ?? '')
  const [telephone, definirTelephone] = useState(client?.telephone ?? '')
  const [email, definirEmail] = useState(client?.email ?? '')
  const [adresse, definirAdresse] = useState(client?.adresse ?? '')
  const [notes, definirNotes] = useState(client?.notes ?? '')
  const [photo, definirPhoto] = useState<string | null>(client?.photo ?? null)
  const [envoi, definirEnvoi] = useState(false)

  const enregistrer = async () => {
    if (!nom.trim()) return bulle('Donnez le nom du client', 'erreur')
    definirEnvoi(true)
    const charge = { nom: nom.trim(), telephone: telephone || null, email: email || null, adresse: adresse || null, notes: notes || null, photo }
    try { if (client) await ApiClients.modifier(client.id, charge); else await ApiClients.creer(charge); surEnregistrement() }
    catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'Le client n’a pas pu être enregistré' : 'Pas de réseau : rien n’a été enregistré'), 'erreur') } finally { definirEnvoi(false) }
  }

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-client" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="clients" taille={38} /><span id="titre-client">{client ? 'Fiche du client' : 'Nouveau client'}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <ChoixPhoto valeur={photo} surChangement={definirPhoto} nom={nom} libelle="Photo du client (facultatif)" />
        <div className="groupe-champ"><label htmlFor="client-nom">Nom</label><input id="client-nom" value={nom} onChange={(e) => definirNom(e.target.value)} placeholder="Awa Ndiaye" autoCapitalize="words" /></div>
        <div className="groupe-champ"><label htmlFor="client-tel">Numéro de téléphone</label><input id="client-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => definirTelephone(e.target.value)} placeholder="77 123 45 67" /></div>
        <details className="options-formulaire" open={!!(client?.email || client?.adresse || client?.notes)}>
          <summary>Plus d'informations</summary>
          <div className="groupe-champ"><label htmlFor="client-adresse">Où il habite</label><input id="client-adresse" value={adresse} onChange={(e) => definirAdresse(e.target.value)} placeholder="Quartier, rue…" /></div>
          <div className="groupe-champ"><label htmlFor="client-email">E-mail</label><input id="client-email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => definirEmail(e.target.value)} /></div>
          <div className="groupe-champ"><label htmlFor="client-notes">Note</label><textarea id="client-notes" value={notes} onChange={(e) => definirNotes(e.target.value)} /></div>
        </details>
        <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : client ? 'Enregistrer' : 'Ajouter'}</button></div>
        {surSuppression && <button type="button" className="bouton-supprimer-bas" onClick={surSuppression}><Trash2 aria-hidden />Supprimer ce client</button>}
      </div>
    </div>
  )
}
