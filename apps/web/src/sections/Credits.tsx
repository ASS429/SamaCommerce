import IconeSection from '../composants/IconeSection'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AlarmClock, CalendarDays, CheckCircle2, FileSpreadsheet, FileText, MessageCircle, Phone, Plus, Users, X } from 'lucide-react'
import { Ventes, Clients, Ia, identiteBoutique, dateFr, fcfa, type ClientPourVente, type Vente, type ScoreCredit } from '../outils/api'
import { ListeSquelette } from '../composants/Squelette'
import AnneauScore from '../composants/AnneauScore'
import Avatar from '../composants/Avatar'
import ChoixPaiement from '../composants/ChoixPaiement'
import EtatVide from '../composants/EtatVide'
import { exporterPdf, montant } from '../outils/pdf'
import { exporterClasseur } from '../outils/xlsx'
import { iconeProduit } from '../outils/iconeProduit'
import { messageRappelCredit, ouvrirWhatsapp, lienAppel } from '../outils/whatsapp'
import { bulle } from '../outils/bulles'
import { vibration } from '../outils/vibrations'
import { fermerSeulementParRetour } from '../outils/fenetres'
import type { MoyenPaiement } from '../outils/paiements'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'
import { useProduits, LISTE_VIDE } from '../outils/requetes'

const RISQUE = {
  vert: { couleur: 'var(--vert)', fond: 'var(--succes-fond)', texte: 'Risque faible' },
  orange: { couleur: 'var(--attention)', fond: 'var(--attention-fond)', texte: 'Risque moyen' },
  rouge: { couleur: 'var(--danger)', fond: 'var(--danger-fond)', texte: 'Risque élevé' },
}
type Filtre = 'dus' | 'retard' | 'payes'
const aujourdhui = () => new Date(new Date().toDateString())
const estEnRetard = (v: Vente) => !v.paye && !!v.date_echeance && new Date(v.date_echeance) < aujourdhui()

export default function Credits() {
  const [ventes, definirVentes] = useState<Vente[]>([])
  const [chargement, definirChargement] = useState(true)
  const [filtre, definirFiltre] = useState<Filtre>('dus')
  const [nouveauOuvert, definirNouveauOuvert] = useState(false)
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => {
    effacer()
    // Les seules ventes à crédit : l'écran téléchargeait tout l'historique pour les trier.
    surveiller(Ventes.credits().then(definirVentes)).finally(() => definirChargement(false))
  }
  useEffect(charger, []) // eslint-disable-line react-hooks/exhaustive-deps

  const resume = useMemo(() => {
    const impayes = ventes.filter((v) => !v.paye)
    return {
      enCours: impayes.reduce((a, v) => a + Number(v.total), 0),
      rembourses: ventes.filter((v) => v.paye).reduce((a, v) => a + Number(v.total), 0),
      nb: impayes.length,
      // Combien de personnes me doivent de l'argent, et combien ont dépassé la
      // date : ce sont les deux chiffres qui décident d'une relance.
      clients: new Set(impayes.map((v) => v.client_id ?? v.nom_client ?? v.id)).size,
      retard: impayes.filter(estEnRetard).length,
    }
  }, [ventes])

  /* Ce qu'on me doit d'abord, les retards en tête. Les crédits remboursés
     étaient mélangés aux autres : il fallait lire chaque fiche pour trier. */
  const affiches = useMemo(() => {
    const liste = ventes.filter((v) => (filtre === 'payes' ? v.paye : filtre === 'retard' ? estEnRetard(v) : !v.paye))
    return liste.sort((a, b) => Number(estEnRetard(b)) - Number(estEnRetard(a)) || (a.date_echeance || '9').localeCompare(b.date_echeance || '9') || b.id - a.id)
  }, [ventes, filtre])

  // Remboursement : on choisit le moyen de paiement dans le même damier qu'à l'encaissement.
  const [enRemboursement, definirEnRemboursement] = useState<Vente | null>(null)
  const [envoiRemboursement, definirEnvoiRemboursement] = useState<MoyenPaiement | null>(null)
  const confirmerRemboursement = async (moyen: MoyenPaiement) => {
    const v = enRemboursement
    if (!v || envoiRemboursement) return
    definirEnvoiRemboursement(moyen)
    try {
      await Ventes.modifier(v.id, { paye: true, moyen_reglement: moyen })
      vibration.reussite()
      bulle(`${fcfa(Number(v.total))} remboursés${v.nom_client ? ` par ${v.nom_client}` : ''}`, 'succes')
      definirEnRemboursement(null); charger()
    } catch (e: any) {
      // Avant, l'échec passait sous silence : le commerçant croyait la dette effacée.
      bulle(e?.response ? 'Le remboursement n’a pas pu être noté' : 'Pas de réseau : le remboursement n’est PAS noté', 'erreur')
    } finally { definirEnvoiRemboursement(null) }
  }

  const exporterCreditsPdf = () => exporterPdf('credits-samacommerce', {
    titre: 'Crédits',
    sousTitre: `${ventes.length} crédit(s) enregistré(s)`,
    boutique: identiteBoutique(),
    synthese: [
      { libelle: 'En cours', valeur: montant(resume.enCours), teinte: 'rouge' },
      { libelle: 'Remboursé', valeur: montant(resume.rembourses), teinte: 'vert' },
      { libelle: 'Impayés', valeur: String(resume.nb), teinte: 'orange' },
    ],
    colonnes: ['Date', 'Client', 'Produit', 'Montant', 'Échéance', 'Statut'],
    lignes: ventes.map((v) => [
      (v.cree_le || '').slice(0, 10), v.nom_client || '—', v.nom_produit || '—',
      montant(Number(v.total)), dateFr(v.date_echeance), v.paye ? 'Remboursé' : 'Impayé',
    ]),
    pied: ['TOTAL', '', '', montant(ventes.reduce((a, v) => a + Number(v.total), 0)), '', ''],
    alignesADroite: [3],
    note: 'Un crédit impayé après son échéance doit être relancé : bouton « Rappel » dans l\'application.',
  })

  const exporterCreditsExcel = () => exporterClasseur('credits-samacommerce', {
    onglet: 'Crédits',
    titre: 'Crédits clients',
    sousTitre: `${identiteBoutique().nom} — édité le ${new Date().toLocaleDateString('fr-FR')}`,
    colonnes: [
      { entete: 'Date', largeur: 12 }, { entete: 'Client', largeur: 22 }, { entete: 'Téléphone', largeur: 16 },
      { entete: 'Produit', largeur: 26 }, { entete: 'Montant', largeur: 14, type: 'montant' },
      { entete: 'Échéance', largeur: 12 }, { entete: 'Statut', largeur: 14 },
    ],
    lignes: ventes.map((v) => [
      (v.cree_le || '').slice(0, 10), v.nom_client || '', v.telephone_client || '',
      v.nom_produit || '', Number(v.total), dateFr(v.date_echeance), v.paye ? 'Remboursé' : 'Impayé',
    ]),
    totaux: ['TOTAL', '', '', '', ventes.reduce((a, v) => a + Number(v.total), 0), '', ''],
  })

  /** Relance WhatsApp d'un crédit précis (montant, produit et échéance inclus). */
  const rappel = (v: Vente) => ouvrirWhatsapp(v.telephone_client, messageRappelCredit(identiteBoutique(), {
    client: v.nom_client || 'cher client',
    montant: Number(v.total),
    echeance: v.date_echeance,
    produit: v.nom_produit,
  }))

  const FILTRES: { cle: Filtre; libelle: string; nombre: number }[] = [
    { cle: 'dus', libelle: 'À payer', nombre: resume.nb },
    { cle: 'retard', libelle: 'En retard', nombre: resume.retard },
    { cle: 'payes', libelle: 'Remboursés', nombre: ventes.length - resume.nb },
  ]

  return (
    <>
      {enRemboursement && (
        <ChoixPaiement titre="Il a payé comment ?" montant={Number(enRemboursement.total)} envoi={envoiRemboursement}
          surChoix={confirmerRemboursement} surFermeture={() => definirEnRemboursement(null)} />
      )}
      <div className="page-entete">
        <h2><IconeSection ecran="credits" taille={34} />Crédits</h2>
        <div className="page-actions"><button className="bouton-principal" onClick={() => definirNouveauOuvert(true)}><Plus aria-hidden />Nouveau crédit</button></div>
      </div>

      {/* Le montant qu'on me doit est LA réponse attendue en ouvrant l'écran :
          il est seul, en grand, sur fond violet. Le reste le qualifie. */}
      <div className="panneau">
        <div className="panneau-haut">
          <div style={{ minWidth: 0 }}>
            <div className="panneau-libelle">Mes clients me doivent</div>
            <div className="panneau-valeur">{fcfa(resume.enCours)}</div>
          </div>
          <div className="panneau-haut-actions">
            <button className="panneau-bouton" onClick={exporterCreditsExcel} disabled={ventes.length === 0} aria-label="Exporter en Excel"><FileSpreadsheet aria-hidden /></button>
            <button className="panneau-bouton" onClick={exporterCreditsPdf} disabled={ventes.length === 0} aria-label="Exporter en PDF"><FileText aria-hidden /></button>
          </div>
        </div>
        <div className="panneau-chiffres">
          <div className="panneau-chiffre"><b>{resume.clients}</b><span><Users aria-hidden />clients</span></div>
          <div className="panneau-chiffre"><b>{resume.retard}</b><span><AlarmClock aria-hidden />en retard</span></div>
          <div className="panneau-chiffre"><b>{fcfa(resume.rembourses)}</b><span><CheckCircle2 aria-hidden />rendu</span></div>
        </div>
      </div>

      {ventes.length > 0 && (
        <div className="filtres" role="group" aria-label="Quels crédits voir">
          {FILTRES.map((f) => (
            <button key={f.cle} type="button" className={`puce ${f.cle === 'retard' && f.nombre ? 'puce-alerte' : ''} ${filtre === f.cle ? 'actif' : ''}`} aria-pressed={filtre === f.cle} onClick={() => definirFiltre(f.cle)}>
              {f.libelle} <b>{f.nombre}</b>
            </button>
          ))}
        </div>
      )}

      {chargement && <ListeSquelette nombre={4} />}
      {!chargement && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {!chargement && !erreur && ventes.length === 0 && (
        <EtatVide ecran="credits" titre="Personne ne vous doit rien" aide="Une vente payée « Crédit » dans Vendre apparaît ici, avec sa date pour payer."
          action={<button className="bouton-principal" onClick={() => definirNouveauOuvert(true)}><Plus aria-hidden />Noter un crédit</button>} />
      )}
      {!chargement && ventes.length > 0 && affiches.length === 0 && <p className="liste-vide">{filtre === 'retard' ? 'Aucun retard. Bonne nouvelle !' : 'Rien ici.'}</p>}

      {/* Une fiche par crédit : qui, combien, pour quoi, jusqu'à quand. L'état
          se lit à la couleur : vert rendu, rouge en retard, ambre en cours. */}
      <div className="articles">
        {!chargement && affiches.map((v) => {
          const enRetard = estEnRetard(v)
          const appel = lienAppel(v.telephone_client)
          return (
            <div key={v.id} className={`credit-fiche ${v.paye ? 'paye' : enRetard ? 'retard' : ''}`}>
              <div className="credit-haut">
                <Avatar nom={v.nom_client || 'Client'} taille={48} rayon={16} />
                <div className="credit-identite">
                  <b>{v.nom_client || 'Client'}</b>
                  <span>{iconeProduit(v.nom_produit)} {v.nom_produit || '—'}</span>
                  <span className="credit-date">
                    {v.paye ? <><CheckCircle2 aria-hidden />Rendu</> : v.date_echeance ? <><CalendarDays aria-hidden />{enRetard ? 'Devait payer le' : 'À payer le'} {dateFr(v.date_echeance)}</> : <>Depuis le {dateFr((v.cree_le || '').slice(0, 10))}</>}
                  </span>
                </div>
                <div className="credit-montant">{fcfa(Number(v.total))}{enRetard && <span className="credit-etiquette">En retard</span>}</div>
              </div>
              {!v.paye && (
                <div className="credit-actions">
                  <button className="fa-bouton fa-ok" onClick={() => definirEnRemboursement(v)}><CheckCircle2 aria-hidden />Il a payé</button>
                  {v.telephone_client && <button className="fa-bouton fa-whatsapp" onClick={() => rappel(v)}><MessageCircle aria-hidden />Rappel</button>}
                  {appel && <a className="fa-bouton fa-appeler" href={appel} aria-label={`Appeler ${v.nom_client || 'le client'}`}><Phone aria-hidden />Appeler</a>}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {nouveauOuvert && <FenetreCredit surFermeture={() => definirNouveauOuvert(false)} surEnregistre={() => { definirNouveauOuvert(false); charger() }} />}
    </>
  )
}

/* Noter un crédit sans passer par Vendre. Un crédit se fait TOUJOURS à
   quelqu'un d'identifié : un client déjà enregistré, ou un nouveau dont la
   fiche est créée à l'enregistrement. Sans cela, « Awa », « awa » et « Awa N. »
   deviennent trois personnes. */
function FenetreCredit({ surFermeture, surEnregistre }: { surFermeture: () => void; surEnregistre: () => void }) {
  const produits = useProduits().data ?? LISTE_VIDE
  const [listeClients, definirListeClients] = useState<ClientPourVente[]>([])
  const [clientId, definirClientId] = useState('') // '' = nouveau client
  const [client, definirClient] = useState(''); const [telephone, definirTelephone] = useState('')
  const [produitId, definirProduitId] = useState(''); const [quantite, definirQuantite] = useState('1'); const [echeance, definirEcheance] = useState('')
  const [envoi, definirEnvoi] = useState(false)
  const envoiEnCours = useRef(false)
  const [score, definirScore] = useState<ScoreCredit | null>(null)
  useEffect(() => { Clients.pourVente().then(definirListeClients).catch(() => {}) }, [])

  const choisirClient = (valeur: string) => {
    definirClientId(valeur)
    const c = listeClients.find((x) => String(x.id) === valeur)
    definirClient(c ? c.nom : ''); definirTelephone(c?.telephone || '')
  }
  const montantEstime = useMemo(() => {
    const p = produits.find((x) => String(x.id) === produitId)
    return p ? Math.round(Number(p.prix_vente)) * (Number(quantite) || 1) : 0
  }, [produits, produitId, quantite])

  // Score du risque de crédit, calculé quand client et produit sont choisis : on ne prête pas à l'aveugle.
  useEffect(() => {
    if (!client.trim() || !produitId || montantEstime <= 0) { definirScore(null); return }
    const minuterie = setTimeout(() => {
      Ia.scoreCredit({ montant: montantEstime, date_echeance: echeance || null, client_id: clientId ? Number(clientId) : null, nom_client: client.trim() })
        .then(definirScore).catch(() => definirScore(null))
    }, 450)
    return () => clearTimeout(minuterie)
  }, [client, clientId, produitId, montantEstime, echeance])

  const valider = async (e: React.FormEvent) => {
    e.preventDefault()
    if (envoiEnCours.current) return
    if (!client.trim()) return bulle('Choisissez un client, ou tapez le nom d’un nouveau', 'erreur')
    if (!produitId) return bulle('Choisissez le produit', 'erreur')
    envoiEnCours.current = true; definirEnvoi(true)
    try {
      await Ventes.creer({
        produit_id: Number(produitId), quantite: Number(quantite) || 1, moyen_paiement: 'credit',
        client_id: clientId ? Number(clientId) : null,
        nom_client: client || null, telephone_client: telephone || null, date_echeance: echeance || null,
      })
      vibration.reussite(); bulle(`Crédit noté : ${fcfa(montantEstime)} pour ${client.trim()}`, 'succes')
      surEnregistre()
    } catch (err: any) {
      bulle(err?.response?.data?.erreur || (err?.response ? 'Le crédit n’a pas pu être noté' : 'Pas de réseau : le crédit n’est PAS noté'), 'erreur')
    } finally { envoiEnCours.current = false; definirEnvoi(false) }
  }

  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <form className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-credit" onClick={(e) => e.stopPropagation()} onSubmit={valider} noValidate>
        <div className="feuille-tete"><IconeSection ecran="credits" taille={38} /><span id="titre-credit">Nouveau crédit</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <div className="groupe-champ"><label htmlFor="credit-client">Client</label>
          <select id="credit-client" value={clientId} onChange={(e) => choisirClient(e.target.value)}>
            <option value="">Nouveau client</option>
            {listeClients.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.telephone ? ` · ${c.telephone}` : ''}</option>)}
          </select>
        </div>
        {!clientId && (
          <div className="champs-duo">
            <div className="groupe-champ"><label htmlFor="credit-nom">Son nom</label><input id="credit-nom" value={client} onChange={(e) => definirClient(e.target.value)} placeholder="Awa Ndiaye" autoCapitalize="words" /></div>
            <div className="groupe-champ"><label htmlFor="credit-tel">Son numéro</label><input id="credit-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => definirTelephone(e.target.value)} placeholder="77 123 45 67" /></div>
          </div>
        )}
        <div className="groupe-champ"><label htmlFor="credit-produit">Produit</label>
          <select id="credit-produit" value={produitId} onChange={(e) => definirProduitId(e.target.value)}>
            <option value="">Choisir un produit</option>
            {produits.map((p) => <option key={p.id} value={p.id}>{iconeProduit(p.nom)} {p.nom} · {fcfa(p.prix_vente)}</option>)}
          </select>
        </div>
        <div className="champs-duo">
          <div className="groupe-champ"><label htmlFor="credit-quantite">Combien</label><input id="credit-quantite" type="number" inputMode="numeric" min={1} value={quantite} onChange={(e) => definirQuantite(e.target.value)} /></div>
          <div className="groupe-champ"><label htmlFor="credit-echeance">À payer le</label><input id="credit-echeance" type="date" value={echeance} onChange={(e) => definirEcheance(e.target.value)} /></div>
        </div>
        {montantEstime > 0 && <div className="payer-montant petit">{fcfa(montantEstime)}</div>}

        {score && (
          <div className="score-carte" style={{ background: RISQUE[score.risque].fond }}>
            <AnneauScore score={score.score} couleur={RISQUE[score.risque].couleur} libelle={RISQUE[score.risque].texte} />
            <div className="score-texte">
              <b style={{ color: RISQUE[score.risque].couleur }}>{RISQUE[score.risque].texte}</b>
              {score.raisons.map((r, i) => <span key={i}>{r}</span>)}
            </div>
          </div>
        )}

        <div className="fenetre-actions">
          <button type="button" className="bouton-annuler" onClick={surFermeture}>Annuler</button>
          <button className="bouton-valider" disabled={envoi}>{envoi ? 'Un instant…' : 'Noter le crédit'}</button>
        </div>
      </form>
    </div>
  )
}
