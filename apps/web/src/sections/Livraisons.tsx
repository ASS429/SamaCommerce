import IconeSection from '../composants/IconeSection'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Check, MapPin, MessageCircle, PackageCheck, Play, Plus, Trash2, X } from 'lucide-react'
import EtatVide from '../composants/EtatVide'
import { fermerSeulementParRetour } from '../outils/fenetres'
import type { Ecran } from './Accueil'
import { Livraisons as ApiLivraisons, Commandes, identiteBoutique, dateFr, fcfa } from '../outils/api'
import { demanderConfirmation, bulle } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import { messageLivraison, ouvrirWhatsapp } from '../outils/whatsapp'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

/* Une livraison, c'est un trajet : préparée, en route, arrivée. Trois images
   qui racontent l'étape (les mêmes que dans toute l'application). */
const STATUTS: Record<string, { libelle: string; classe: string }> = {
  en_attente: { libelle: 'Pas partie', classe: 'attente' },
  en_cours: { libelle: 'En route', classe: 'attente' },
  livree: { libelle: 'Arrivée', classe: 'recue' },
}

/** Les trois étapes du trajet, dans l'ordre. `ORDRE` donne le rang atteint. */
const ETAPES: readonly { cle: string; image: Ecran; libelle: string }[] = [
  { cle: 'en_attente', image: 'stock', libelle: 'Préparée' },
  { cle: 'en_cours', image: 'livraisons', libelle: 'En route' },
  { cle: 'livree', image: 'accueil', libelle: 'Arrivée' },
]
const ORDRE = ETAPES.map((e) => e.cle) as readonly string[]

export default function Livraisons() {
  const [liste, definirListe] = useState<any[]>([])
  const [commandes, definirCommandes] = useState<any[]>([])
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => {
    effacer()
    surveiller(ApiLivraisons.lister().then(definirListe)).finally(() => definirChargement(false))
    Commandes.lister().then(definirCommandes).catch(() => {}) // alimente le formulaire : secondaire
  }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /* Suivi ET réception étaient dissociés : on pouvait marquer « Livrée » sans
     que le stock bouge. Désormais, si la livraison porte une commande encore
     en attente, on propose de l'ajouter au stock dans la foulée. */
  const enCours = useRef(false)
  const avancer = async (l: any) => {
    if (enCours.current) return
    enCours.current = true
    const suivant = l.statut === 'en_attente' ? 'en_cours' : 'livree'
    try {
      const reponse = await ApiLivraisons.changerStatut(l.id, suivant)
      definirListe((xs) => xs.map((x) => x.id === l.id ? { ...x, statut: suivant } : x))
      if (reponse?.commande_a_recevoir && await demanderConfirmation('La livraison est arrivée. Ajouter les produits de la commande à votre stock ?', 'Ajouter au stock')) {
        const fait = await ApiLivraisons.changerStatut(l.id, 'livree', true)
        bulle(fait?.message || 'Stock mis à jour', 'succes')
      }
      charger()
    } catch (e: any) {
      // Avant, l'étape avançait à l'écran même quand le serveur n'avait rien reçu.
      bulle(e?.response ? 'L’étape n’a pas pu être notée' : 'Pas de réseau : rien n’a changé', 'erreur')
    } finally { enCours.current = false }
  }
  const supprimer = async (l: any) => {
    if (!await demanderConfirmation('Supprimer cette livraison ?', 'Supprimer')) return
    try { await ApiLivraisons.supprimer(l.id); charger() } catch { bulle('La livraison n’a pas pu être supprimée', 'erreur') }
  }

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="livraisons" taille={34} />Livraisons</h2>
        <div className="page-actions"><button className="bouton-principal" onClick={() => definirFenetreOuverte(true)}><Plus aria-hidden />Suivre</button></div>
      </div>

      {chargement && <ListeSquelette nombre={3} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && liste.length === 0 && (
        <EtatVide ecran="livraisons" titre="Aucune livraison" aide="Suivez une commande depuis son départ jusqu'à votre boutique."
          action={<button className="bouton-principal" onClick={() => definirFenetreOuverte(true)}><Plus aria-hidden />Suivre une livraison</button>} />
      )}

      <div className="articles">
      {!chargement && liste.map((l) => {
        const statut = STATUTS[l.statut] || { libelle: l.statut, classe: 'attente' }
        return (
          <div key={l.id} className={`credit-fiche commande-fiche ${statut.classe}`}>
            <div className="credit-haut">
              <IconeSection ecran="livraisons" taille={48} />
              <div className="credit-identite">
                <b>{l.nom_fournisseur || 'Livraison'}</b>
                {l.note_suivi && <span className="credit-date"><MapPin aria-hidden />{l.note_suivi}</span>}
                {l.livree_le && <span>Arrivée le {dateFr((l.livree_le || '').slice(0, 10))}</span>}
              </div>
              <div className="credit-montant commande-montant">{l.total_commande ? fcfa(Number(l.total_commande)) : ''}<span className={`commande-statut ${statut.classe}`}>{statut.libelle}</span></div>
            </div>

            {/* Le trajet est dessiné : préparée → en route → livrée. Une simple
                pastille de statut ne dit pas ce qui vient ensuite ; ici on voit
                d'un coup où en est le fournisseur et ce qu'il reste à faire. */}
            <div className="trajet" aria-hidden="true">
              {ETAPES.map((etape, i) => {
                const rang = ORDRE.indexOf(l.statut)
                const etat = i < rang ? 'fait' : i === rang ? 'en-cours' : ''
                return (
                  <Fragment key={etape.cle}>
                    {i > 0 && <span className={`trajet-trait ${i <= rang ? 'fait' : ''}`} />}
                    <span className={`trajet-etape ${etat}`}>
                      <span className="trajet-point">{i < rang ? <Check aria-hidden /> : <IconeSection ecran={etape.image} taille={30} />}</span>
                      <span className="trajet-libelle">{etape.libelle}</span>
                    </span>
                  </Fragment>
                )
              })}
            </div>
            <span className="lecteur-ecran-seul">Étape : {statut.libelle}</span>

            <div className="credit-actions">
              {l.statut !== 'livree' && (
                <button className="fa-bouton fa-ok" onClick={() => avancer(l)}>
                  {l.statut === 'en_attente' ? <><Play aria-hidden />Elle est partie</> : <><PackageCheck aria-hidden />Elle est arrivée</>}
                </button>
              )}
              {l.telephone_fournisseur && (
                <button className="fa-bouton fa-whatsapp" onClick={() => ouvrirWhatsapp(l.telephone_fournisseur, messageLivraison(identiteBoutique(), {
                  reference: l.commande_id, statut: l.statut, note: l.note_suivi,
                }))}><MessageCircle aria-hidden />Où est-elle ?</button>
              )}
              <button className="bouton-icone" aria-label="Supprimer la livraison" onClick={() => supprimer(l)}><Trash2 aria-hidden /></button>
            </div>
          </div>
        )
      })}
      </div>

      {fenetreOuverte && <FenetreLivraison commandes={commandes} surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); charger() }} />}
    </>
  )
}

function FenetreLivraison({ commandes, surFermeture, surEnregistrement }: { commandes: any[]; surFermeture: () => void; surEnregistrement: () => void }) {
  const [commandeId, definirCommandeId] = useState('')
  const [note, definirNote] = useState('')
  const [envoi, definirEnvoi] = useState(false)
  const enregistrer = async () => {
    definirEnvoi(true)
    try { await ApiLivraisons.creer(commandeId ? Number(commandeId) : null, note || undefined); surEnregistrement() }
    catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'La livraison n’a pas pu être créée' : 'Pas de réseau : rien n’a été créé'), 'erreur') } finally { definirEnvoi(false) }
  }
  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-livraison" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="livraisons" taille={38} /><span id="titre-livraison">Suivre une livraison</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <div className="groupe-champ"><label htmlFor="livraison-commande">Quelle commande ?</label>
          <select id="livraison-commande" value={commandeId} onChange={(e) => definirCommandeId(e.target.value)}>
            <option value="">Aucune</option>
            {commandes.map((c) => <option key={c.id} value={c.id}>#{c.id} · {c.nom_fournisseur || 'Sans fournisseur'} · {fcfa(Number(c.total))}</option>)}
          </select>
        </div>
        <div className="groupe-champ"><label htmlFor="livraison-note">Note (transporteur, numéro…)</label><input id="livraison-note" value={note} onChange={(e) => definirNote(e.target.value)} placeholder="Moussa, camion bleu" /></div>
        <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : 'Suivre'}</button></div>
      </div>
    </div>
  )
}
