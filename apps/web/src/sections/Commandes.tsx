import IconeSection from '../composants/IconeSection'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Eye, PackageCheck, Plus, Send, StickyNote, Trash2, X } from 'lucide-react'
import EtatVide from '../composants/EtatVide'
import { fermerSeulementParRetour } from '../outils/fenetres'
import { Commandes as ApiCommandes, Fournisseurs, Produits, identiteBoutique, dateFr, fcfa, quantiteFr, UNITE_AFFICHAGE, type Fournisseur, type Produit } from '../outils/api'
import { demanderConfirmation, bulle } from '../outils/bulles'
import { ListeSquelette } from '../composants/Squelette'
import { iconeProduit } from '../outils/iconeProduit'
import { ouvrirWhatsapp, messageCommande } from '../outils/whatsapp'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

const STATUTS: Record<string, { libelle: string; classe: string }> = {
  en_attente: { libelle: 'Attendue', classe: 'attente' },
  recue: { libelle: 'Reçue', classe: 'recue' },
}
/** [« kg », 1000] pour un produit au poids : on commande en kilos, le stock compte en grammes. */
const uniteDe = (p?: Produit | null) => UNITE_AFFICHAGE[p?.unite_base || 'piece'] || UNITE_AFFICHAGE.piece

export default function Commandes() {
  const [liste, definirListe] = useState<any[]>([])
  const [fenetreOuverte, definirFenetreOuverte] = useState(false)
  const [chargement, definirChargement] = useState(true)
  const { erreur, surveiller, effacer } = useErreurChargement()
  const [detail, definirDetail] = useState<any | null>(null)

  const charger = () => { effacer(); surveiller(ApiCommandes.lister().then(definirListe)).finally(() => definirChargement(false)) }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /* Un seul envoi à la fois : deux touchers ajoutaient le stock deux fois (le serveur le refuse aussi désormais). */
  const reception = useRef(false)
  const recevoir = async (c: any) => {
    if (reception.current) return
    reception.current = true
    try {
      if (!await demanderConfirmation('La marchandise est arrivée ? Le stock va augmenter.', 'Oui, elle est là')) return
      const d = await ApiCommandes.recevoir(c.id); bulle(d.message, 'succes'); charger()
    } catch (e: any) { bulle(e?.response ? 'La réception n’a pas pu être notée' : 'Pas de réseau : le stock n’a PAS changé', 'erreur') } finally { reception.current = false }
  }
  const supprimer = async (c: any) => {
    if (!await demanderConfirmation('Supprimer cette commande ?', 'Supprimer')) return
    try { await ApiCommandes.supprimer(c.id); charger() } catch { bulle('La commande n’a pas pu être supprimée', 'erreur') }
  }

  /* Envoi du bon de commande au fournisseur : on recharge le détail pour avoir
     les lignes (la liste n'en donne que le nombre). */
  const envoyer = async (c: any) => {
    try {
      const complete = await ApiCommandes.afficher(c.id)
      const lignes = (complete.lignes || []).map((l: any) => ({
        libelle: l.produit?.nom || `Produit #${l.produit_id}`,
        quantite: l.quantite,
        total: Number(l.quantite) * Number(l.prix_unitaire),
      }))
      ouvrirWhatsapp(c.telephone_fournisseur, messageCommande(identiteBoutique(), {
        fournisseur: c.nom_fournisseur, reference: c.id, lignes,
        total: Number(c.total), dateSouhaitee: c.date_prevue, notes: c.notes,
      }))
    } catch { bulle('La commande n’a pas pu être ouverte', 'erreur') }
  }

  const voir = async (c: any) => {
    try { definirDetail(await ApiCommandes.afficher(c.id)) } catch { bulle('La commande n’a pas pu être ouverte', 'erreur') }
  }

  return (
    <>
      <div className="page-entete">
        <h2><IconeSection ecran="commandes" taille={34} />Commandes</h2>
        <div className="page-actions"><button className="bouton-principal" data-guide="commandes-nouvelle" onClick={() => definirFenetreOuverte(true)}><Plus aria-hidden />Commander</button></div>
      </div>

      {chargement && <ListeSquelette nombre={3} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && liste.length === 0 && (
        <EtatVide ecran="commandes" titre="Aucune commande" aide="Préparez la liste de ce qu'il faut racheter, et envoyez-la au fournisseur par WhatsApp."
          action={<button className="bouton-principal" onClick={() => definirFenetreOuverte(true)}><Plus aria-hidden />Préparer une commande</button>} />
      )}

      <div className="articles">
        {!chargement && liste.map((c) => {
          const statut = STATUTS[c.statut] || { libelle: c.statut, classe: 'attente' }
          return (
            <div key={c.id} className={`credit-fiche commande-fiche ${statut.classe}`}>
              <div className="credit-haut">
                <IconeSection ecran="fournisseurs" taille={48} />
                <div className="credit-identite">
                  <b>{c.nom_fournisseur || 'Sans fournisseur'}</b>
                  <span>{c.nb_lignes} produit{c.nb_lignes > 1 ? 's' : ''} · faite le {dateFr((c.cree_le || '').slice(0, 10))}</span>
                  {c.date_prevue && c.statut !== 'recue' && <span className="credit-date"><CalendarDays aria-hidden />Attendue le {dateFr(c.date_prevue.slice(0, 10))}</span>}
                </div>
                <div className="credit-montant commande-montant">{fcfa(Number(c.total))}<span className={`commande-statut ${statut.classe}`}>{statut.libelle}</span></div>
              </div>
              {c.notes && <p className="fiche-note"><StickyNote aria-hidden />{c.notes}</p>}
              <div className="credit-actions">
                {c.statut !== 'recue' && <button className="fa-bouton fa-ok" onClick={() => recevoir(c)}><PackageCheck aria-hidden />Elle est arrivée</button>}
                {c.telephone_fournisseur && <button className="fa-bouton fa-whatsapp" onClick={() => envoyer(c)}><Send aria-hidden />Envoyer</button>}
                <button className="fa-bouton fa-aller" onClick={() => voir(c)}><Eye aria-hidden />Voir</button>
                <button className="bouton-icone" aria-label="Supprimer la commande" onClick={() => supprimer(c)}><Trash2 aria-hidden /></button>
              </div>
            </div>
          )
        })}
      </div>

      {detail && <FenetreDetail commande={detail} surFermeture={() => definirDetail(null)} />}
      {fenetreOuverte && <FenetreCommande surFermeture={() => definirFenetreOuverte(false)} surEnregistrement={() => { definirFenetreOuverte(false); charger() }} />}
    </>
  )
}

function FenetreDetail({ commande, surFermeture }: { commande: any; surFermeture: () => void }) {
  return (
    <div className="fenetre-calque" onClick={surFermeture}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-detail" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="commandes" taille={38} /><span id="titre-detail">Commande n°{commande.id}</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <p className="carte-aide">{commande.fournisseur?.nom || 'Sans fournisseur'} · faite le {dateFr((commande.cree_le || '').slice(0, 10))}</p>
        <div className="lignes-simples">
          {(commande.lignes || []).map((l: any) => (
            <div key={l.id} className="ligne-simple">
              <span className="barre-icone" aria-hidden="true">{iconeProduit(l.produit?.nom)}</span>
              <span className="ligne-simple-texte"><b>{l.produit?.nom || `Produit #${l.produit_id}`}</b><small>{quantiteFr(l.quantite)} {uniteDe(l.produit)[0]} · {fcfa(Number(l.prix_unitaire))} chacun</small></span>
              <span className="ligne-simple-valeur">{fcfa(Number(l.quantite) * Number(l.prix_unitaire))}</span>
            </div>
          ))}
        </div>
        <div className="barre-total"><span className="barre-total-libelle">Total</span><span className="barre-total-montant">{fcfa(Number(commande.total))}</span></div>
      </div>
    </div>
  )
}

type LigneCommande = { produit_id: number; quantite: number; prix_unitaire: number; nom: string }

function FenetreCommande({ surFermeture, surEnregistrement }: { surFermeture: () => void; surEnregistrement: () => void }) {
  const [fournisseurs, definirFournisseurs] = useState<Fournisseur[]>([])
  const [produits, definirProduits] = useState<Produit[]>([])
  const [fournisseurId, definirFournisseurId] = useState('')
  const [notes, definirNotes] = useState('')
  const [datePrevue, definirDatePrevue] = useState('')
  const [lignes, definirLignes] = useState<LigneCommande[]>([])
  const [envoi, definirEnvoi] = useState(false)

  useEffect(() => { Fournisseurs.lister().then(definirFournisseurs).catch(() => {}); Produits.lister().then(definirProduits).catch(() => {}) }, [])
  const produitDe = (id: number) => produits.find((p) => p.id === id)

  const ajouterLigne = (p: Produit) => {
    if (lignes.find((l) => l.produit_id === p.id)) return
    definirLignes([...lignes, { produit_id: p.id, quantite: 1, prix_unitaire: Number(p.prix_achat), nom: p.nom }])
  }
  const total = lignes.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0)

  const enregistrer = async () => {
    if (lignes.length === 0) return bulle('Ajoutez au moins un produit', 'erreur')
    definirEnvoi(true)
    try {
      await ApiCommandes.creer({
        fournisseur_id: fournisseurId ? Number(fournisseurId) : null, notes: notes || null, date_prevue: datePrevue || null,
        lignes: lignes.map(({ produit_id, quantite, prix_unitaire }) => ({ produit_id, quantite, prix_unitaire })),
      })
      surEnregistrement()
    } catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'La commande n’a pas pu être créée' : 'Pas de réseau : rien n’a été créé'), 'erreur') } finally { definirEnvoi(false) }
  }

  /* Produits en rupture proposés en premier : c'est ce qu'on commande. */
  const tries = [...produits].sort((a, b) => a.stock - b.stock)

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-commande" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="commandes" taille={38} /><span id="titre-commande">Nouvelle commande</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <div className="groupe-champ"><label htmlFor="commande-fournisseur">Fournisseur</label>
          <select id="commande-fournisseur" value={fournisseurId} onChange={(e) => definirFournisseurId(e.target.value)}>
            <option value="">Aucun</option>
            {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
          </select>
        </div>
        <div className="groupe-champ"><label htmlFor="commande-produit">Ajouter un produit (ceux qui manquent d'abord)</label>
          <select id="commande-produit" value="" onChange={(e) => { const p = produits.find((x) => x.id === Number(e.target.value)); if (p) ajouterLigne(p) }}>
            <option value="">Choisir un produit…</option>
            {tries.map((p) => <option key={p.id} value={p.id}>{iconeProduit(p.nom)} {p.nom} · reste {quantiteFr(p.stock / uniteDe(p)[1])} {uniteDe(p)[0]}</option>)}
          </select>
        </div>

        {lignes.map((l, i) => {
          const unite = uniteDe(produitDe(l.produit_id))[0]
          return (
            <div key={l.produit_id} className="commande-ligne">
              <div className="commande-ligne-haut">
                <span className="barre-icone" aria-hidden="true">{iconeProduit(l.nom)}</span>
                <b>{l.nom}</b>
                <button type="button" className="bouton-icone" aria-label={`Retirer ${l.nom}`} onClick={() => definirLignes(lignes.filter((_, j) => j !== i))}><X aria-hidden /></button>
              </div>
              <div className="champs-duo">
                <div className="groupe-champ"><label htmlFor={`qte-${l.produit_id}`}>Combien ({unite})</label><input id={`qte-${l.produit_id}`} type="number" inputMode="numeric" min={1} value={l.quantite}
                  onChange={(e) => definirLignes(lignes.map((x, j) => j === i ? { ...x, quantite: Number(e.target.value) } : x))} /></div>
                <div className="groupe-champ"><label htmlFor={`prix-${l.produit_id}`}>Prix ({unite})</label><input id={`prix-${l.produit_id}`} type="number" inputMode="numeric" value={l.prix_unitaire}
                  onChange={(e) => definirLignes(lignes.map((x, j) => j === i ? { ...x, prix_unitaire: Number(e.target.value) } : x))} /></div>
              </div>
            </div>
          )
        })}

        <div className="champs-duo">
          <div className="groupe-champ"><label htmlFor="commande-date">Livrée le</label><input id="commande-date" type="date" value={datePrevue} onChange={(e) => definirDatePrevue(e.target.value)} /></div>
          <div className="groupe-champ"><label htmlFor="commande-notes">Note</label><input id="commande-notes" value={notes} onChange={(e) => definirNotes(e.target.value)} /></div>
        </div>
        <div className="barre-total"><span className="barre-total-libelle">Total</span><span className="barre-total-montant">{fcfa(total)}</span></div>
        <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : 'Créer la commande'}</button></div>
      </div>
    </div>
  )
}
