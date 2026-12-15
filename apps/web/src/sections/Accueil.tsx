import { createElement, useEffect, useRef, useState } from 'react'
import { CalendarDays, Download, KeyRound, LogOut, Plus, TriangleAlert, UserRound, X } from 'lucide-react'
import { Statistiques, Membres, Caisse, fcfa, aujourdhuiIso, jourCourt, type AlerteStock, type Utilisateur } from '../outils/api'
import { fermerSeulementParRetour } from '../outils/fenetres'
import { traduire, lireLangue, choisirLangue, LANGUES, type Langue } from '../outils/traductions'
import { changerTheme, lirePreferenceTheme, LIBELLES_THEME, type PreferenceTheme } from '../outils/theme'
import { bulle } from '../outils/bulles'
import { extraireJetonInvitation } from '../outils/invitation'
import CartePlan from '../composants/CartePlan'
import IconeSection from '../composants/IconeSection'
import { useRetourFerme } from '../outils/useEcran'
import { useAbonnement } from '../outils/requetes'
import { nomDuPlan } from '../outils/abonnement'

export type Ecran = 'accueil' | 'toutes-boutiques' | 'vente' | 'stock' | 'categories' | 'rapports' | 'inventaire' | 'credits'
  | 'clients' | 'fournisseurs' | 'caisse' | 'commandes' | 'retours' | 'livraisons' | 'boutiques' | 'equipe' | 'profil' | 'ia' | 'plan'

/* Tuiles d'accueil : une couleur PLEINE par destination.
   Avant, six cartes blanches se distinguaient par un mot ; il fallait lire
   pour choisir. Ici la couleur, le pictogramme et la place dans la grille
   suffisent — le vert en haut, c'est vendre, toujours. */
const TUILES: { ecran: Ecran; cle: string; sousTitre: string; teinte: string }[] = [
  { ecran: 'vente', cle: 'nav.vente', sousTitre: 'Encaisser vite', teinte: 'tuile-vert' },
  { ecran: 'stock', cle: 'nav.stock', sousTitre: 'Produits & quantités', teinte: 'tuile-bleu' },
  { ecran: 'credits', cle: 'nav.credits', sousTitre: 'Dettes clients', teinte: 'tuile-violet' },
  { ecran: 'rapports', cle: 'nav.rapports', sousTitre: 'Ventes & marges', teinte: 'tuile-orange' },
  { ecran: 'categories', cle: 'nav.categories', sousTitre: 'Mes rayons', teinte: 'tuile-sarcelle' },
  { ecran: 'clients', cle: 'nav.clients', sousTitre: 'Mon carnet', teinte: 'tuile-rose' },
  { ecran: 'caisse', cle: 'nav.caisse', sousTitre: 'Fermer la journée', teinte: 'tuile-or' },
]

const CLE_GUIDE = 'samacommerce_guide_ferme'

/** Événement `beforeinstallprompt` (non typé par TypeScript). */
type InvitationInstallation = Event & { prompt: () => void; userChoice: Promise<unknown> }

export default function Accueil({ utilisateur, peutVoir, alertesAutorisees = true, surNavigation, surDeconnexion, surMonPlan, bureau, chiffres }: {
  utilisateur: Utilisateur | null
  peutVoir: (e: Ecran) => boolean
  /** Droit de lire les alertes de stock (l'API les réserve au droit « rapports »). */
  alertesAutorisees?: boolean
  surNavigation: (e: Ecran) => void
  surDeconnexion: () => void
  surMonPlan: () => void
  bureau?: boolean
  chiffres?: { ca: number; articles: number; stock: number }
}) {
  const [alertes, definirAlertes] = useState<AlerteStock[]>([])
  // Fermé une fois, il reste fermé : il revenait à chaque retour sur l'accueil.
  const [guide, definirGuide] = useState(localStorage.getItem(CLE_GUIDE) !== '1')
  // Le plan qui s'applique (essai compris) : `utilisateur.plan` n'est que le
  // dernier plan PAYÉ, et affichait « Gratuit » pendant un essai Pro. Hors
  // ligne, un tiret plutôt qu'un chargement sans fin ; le retour du réseau
  // relance la requête.
  const requeteAbonnement = useAbonnement()
  const abonnement = requeteAbonnement.data?.etat
  const libellePlan = abonnement ? nomDuPlan(abonnement) : requeteAbonnement.isError ? '—' : '…'
  const [theme, definirTheme] = useState<PreferenceTheme>(lirePreferenceTheme())
  const [invitationInstallation, definirInvitationInstallation] = useState<InvitationInstallation | null>(null)
  const [rejoindreOuvert, definirRejoindreOuvert] = useState(false)
  const [semaine, definirSemaine] = useState<{ date: string; total_encaisse: number }[]>([])

  useEffect(() => {
    if (alertesAutorisees) Statistiques.stockFaible(5).then(definirAlertes).catch(() => definirAlertes([]))
  }, [alertesAutorisees])
  useEffect(() => { if (bureau) Caisse.semaine().then(definirSemaine).catch(() => {}) }, [bureau])

  useEffect(() => {
    const surInvitation = (e: Event) => { e.preventDefault(); definirInvitationInstallation(e as InvitationInstallation) }
    window.addEventListener('beforeinstallprompt', surInvitation)
    return () => window.removeEventListener('beforeinstallprompt', surInvitation)
  }, [])

  const installer = async () => {
    if (!invitationInstallation) return
    invitationInstallation.prompt()
    await invitationInstallation.userChoice
    definirInvitationInstallation(null)
  }

  const changerLangue = () => {
    const ordre: Langue[] = ['fr', 'wo', 'en']
    const suivante = ordre[(ordre.indexOf(lireLangue()) + 1) % ordre.length]
    choisirLangue(suivante)
    window.location.reload()
  }

  // Auto → Clair → Sombre. « Auto » suit le réglage du téléphone.
  const themeSuivant = (e: React.MouseEvent) => definirTheme(changerTheme({ x: e.clientX, y: e.clientY }))
  const maxSemaine = Math.max(1, ...semaine.map((j) => Number(j.total_encaisse)))

  return (
    <>
      {bureau && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18 }}>
            <div>
              <div className="police-titre" style={{ fontSize: 23, fontWeight: 800 }}>Bonjour{utilisateur?.nom_commerce ? ` ${utilisateur.nom_commerce}` : ''}</div>
              <div style={{ fontSize: 13.5, color: 'var(--attenue)' }}>Voici l'activité de votre boutique aujourd'hui</div>
            </div>
            <button className="bouton-encaisser avec-icone" style={{ width: 'auto', padding: '13px 22px' }} onClick={() => surNavigation('vente')}><Plus aria-hidden />Nouvelle vente</button>
          </div>
          <div className="grille-stats" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
            <div className="stat stat-violet"><div className="stat-valeur">{fcfa(chiffres?.ca || 0)}</div><div className="stat-libelle">Encaissé aujourd'hui</div></div>
            <div className="stat stat-bleu"><div className="stat-valeur">{chiffres?.articles || 0}</div><div className="stat-libelle">Articles vendus</div></div>
            <div className="stat stat-jaune"><div className="stat-valeur">{chiffres?.stock || 0}</div><div className="stat-libelle">Articles en stock</div></div>
            <div className="stat stat-vert"><div className="stat-valeur">{libellePlan}</div><div className="stat-libelle">Abonnement</div></div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 16, marginBottom: 4 }}>
            <div className="carte">
              <div className="carte-titre"><CalendarDays aria-hidden />Encaissé ces 7 derniers jours</div>
              {semaine.length === 0
                ? <p className="liste-vide">Pas encore de ventes cette semaine.</p>
                : (
                  // Mêmes barres que l'écran Caisse : chaque barre porte son montant.
                  <div className="semaine-barres">
                    {semaine.map((j, i) => {
                      const valeur = Number(j.total_encaisse)
                      const jourJ = (j.date || '').slice(0, 10) === aujourdhuiIso()
                      return (
                        <div key={i} className={`semaine-jour ${jourJ ? 'aujourdhui' : ''}`}>
                          <span className="semaine-valeur">{valeur ? valeur.toLocaleString('fr-FR') : '–'}</span>
                          <div className="semaine-barre" style={{ height: `${Math.max(3, (valeur / maxSemaine) * 100)}%` }} />
                          <span className="semaine-nom">{jourJ ? 'auj.' : jourCourt(j.date || '')}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
            </div>
            <div className="carte" style={{ background: 'var(--attention-fond)', borderColor: 'var(--attention-bordure)' }}>
              <div className="carte-titre" style={{ color: '#9a4a06' }}><TriangleAlert aria-hidden style={{ color: 'currentColor' }} />Presque fini</div>
              {alertes.length === 0
                ? <p className="liste-vide">Rien ne manque.</p>
                : (
                  <div className="lignes-simples">
                    {alertes.slice(0, 5).map((a, i) => (
                      <div key={i} className="ligne-simple">
                        <span className="ligne-simple-texte"><b>{a.produit}</b><small>il en reste {a.stock}</small></span>
                        <button className="fa-bouton fa-alerte" style={{ flex: '0 0 auto', minWidth: 0, padding: '0 14px' }} onClick={() => surNavigation('commandes')}>Commander</button>
                      </div>
                    ))}
                  </div>
                )}
            </div>
          </div>
        </>
      )}

      {guide && (
        // Parcours en 3 étapes montré par l'IMAGE : une liste de phrases est
        // illisible pour un commerçant peu alphabétisé, et elle repoussait le
        // bouton « Vendre » hors de l'écran. Ici, 3 pictogrammes et 1 mot.
        <div className="guide">
          <div className="guide-etapes">
            <button className="guide-etape" onClick={() => surNavigation('stock')}>
              <IconeSection ecran="stock" taille={48} />
              <span>Remplir</span>
            </button>
            <span className="guide-fleche" aria-hidden="true">→</span>
            <button className="guide-etape" onClick={() => surNavigation('vente')}>
              <IconeSection ecran="vente" taille={48} />
              <span>Vendre</span>
            </button>
            <span className="guide-fleche" aria-hidden="true">→</span>
            <button className="guide-etape" onClick={() => surNavigation('rapports')}>
              <IconeSection ecran="caisse" taille={48} />
              <span>Gagner</span>
            </button>
          </div>
          <button className="guide-fermer" onClick={() => { localStorage.setItem(CLE_GUIDE, '1'); definirGuide(false) }} aria-label="Masquer le guide"><X size={18} strokeWidth={2.6} aria-hidden /></button>
        </div>
      )}

      {!bureau && alertes.length > 0 && (
        <div className="alerte-stock">
          <div className="titre-alerte">
            <TriangleAlert aria-hidden size={18} />Presque fini
            <span className="compteur-jaune" style={{ marginLeft: 'auto', background: 'rgba(154,74,6,.12)', borderRadius: 999, padding: '2px 9px', fontSize: 12.5 }}>{alertes.length}</span>
          </div>
          {alertes.map((a, i) => (
            <div className="ligne-alerte" key={i}><span>{a.produit}</span><strong>il en reste {a.stock}</strong></div>
          ))}
        </div>
      )}

      {utilisateur?.est_employe && (
        <p className="fiche-note bandeau-employe"><UserRound aria-hidden /><span>Vous travaillez pour <b>{utilisateur?.nom_commerce || 'une boutique'}</b></span></p>
      )}

      <div className="section-libelle">{traduire('accueil.actionsRapides')}</div>
      <div className="tuiles">
        {TUILES.filter((t) => peutVoir(t.ecran)).map((t) => (
          <button key={t.ecran} className={`tuile ${t.teinte}`} onClick={() => surNavigation(t.ecran)}>
            <IconeSection ecran={t.ecran} taille={124} />
            <span className="tuile-titre">{traduire(t.cle)}</span>
            <span className="tuile-sous-titre">{t.ecran === 'stock' && chiffres?.stock ? `${chiffres.stock} en stock` : t.sousTitre}</span>
          </button>
        ))}
      </div>

      {!utilisateur?.est_employe && <CartePlan contexte="accueil" surOuvrir={surMonPlan} />}

      {/* Réglages d'appareil : utiles, mais ce ne sont pas des actions de vente.
          Ils passent donc en bas, en discret, sous les six destinations. */}
      <div className="actions-haut" style={{ marginTop: 18, marginBottom: 0 }}>
        <button className="pastille-douce" onClick={themeSuivant}
          title="Thème : automatique (comme le téléphone), clair ou sombre">{createElement(LIBELLES_THEME[theme].icone, { 'aria-hidden': true })}{LIBELLES_THEME[theme].libelle}</button>
        <button className="pastille-douce" style={{ background: 'var(--bleu-teinte)', color: 'var(--bleu)' }} onClick={changerLangue}>{LANGUES.find((l) => l.code === lireLangue())?.libelle}</button>
        {invitationInstallation && <button className="pastille-douce" style={{ background: 'var(--succes-fond)', color: 'var(--vert-profond)' }} onClick={installer}><Download aria-hidden />Installer</button>}
        {!utilisateur?.est_employe && (
          <button className="pastille-douce" style={{ background: 'var(--bleu-teinte)', color: 'var(--bleu)' }} onClick={() => definirRejoindreOuvert(true)}>
            <KeyRound aria-hidden />Rejoindre une boutique
          </button>
        )}
        <button className="bouton-deconnexion" onClick={surDeconnexion}><LogOut aria-hidden />Déconnexion</button>
      </div>
      {rejoindreOuvert && <FenetreRejoindre surFermeture={() => definirRejoindreOuvert(false)} />}
    </>
  )
}

function FenetreRejoindre({ surFermeture }: { surFermeture: () => void }) {
  const [jeton, definirJeton] = useState('')
  const [envoi, definirEnvoi] = useState(false)
  const enCours = useRef(false)
  useRetourFerme(true, surFermeture)
  const rejoindre = async () => {
    if (!jeton.trim()) return bulle('Collez le code reçu par WhatsApp', 'erreur')
    if (enCours.current) return
    enCours.current = true
    definirEnvoi(true)
    try {
      const d = await Membres.accepter(extraireJetonInvitation(jeton))
      bulle(d.message, 'succes')
      setTimeout(() => window.location.reload(), 900)
    } catch (e: any) {
      bulle(e?.response?.data?.erreur || (e?.response ? 'Ce code ne marche pas ou il est trop vieux' : 'Pas de réseau : réessayez'), 'erreur')
    } finally { enCours.current = false; definirEnvoi(false) }
  }
  return (
    <div className="fenetre-calque" onClick={fermerSeulementParRetour(surFermeture)}>
      <div className="fenetre-boite" role="dialog" aria-modal="true" aria-labelledby="titre-rejoindre" onClick={(e) => e.stopPropagation()}>
        <div className="feuille-tete"><IconeSection ecran="equipe" taille={38} /><span id="titre-rejoindre">Rejoindre une boutique</span><button type="button" aria-label="Fermer" onClick={surFermeture}><X aria-hidden /></button></div>
        <p className="carte-aide">Collez le code que le patron vous a envoyé.</p>
        {/* Champ volontairement grand : le code arrive par WhatsApp, on le colle
            au pouce et on doit pouvoir vérifier ce qu'on a collé. */}
        <input className="champ-code" value={jeton} onChange={(e) => definirJeton(e.target.value)}
          placeholder="7K2P…" aria-label="Code d'invitation" autoFocus
          style={{ width: '100%', height: 62, fontSize: 20, letterSpacing: 1, padding: '0 12px' }} />
        <div className="fenetre-actions"><button className="bouton-annuler" onClick={surFermeture}>Annuler</button><button className="bouton-valider" onClick={rejoindre} disabled={envoi}>{envoi ? 'Un instant…' : 'Rejoindre'}</button></div>
      </div>
    </div>
  )
}
