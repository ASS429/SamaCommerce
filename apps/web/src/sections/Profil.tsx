import IconeSection from '../composants/IconeSection'
import { createElement, useEffect, useState, type ReactNode } from 'react'
import { Bell, ChevronDown, ChevronRight, Contrast, Crown, KeyRound, Lock, LogOut, MailPlus, PackageMinus, PackagePlus, Printer, RotateCcw, ShieldCheck, Smartphone, UserMinus, Wallet, ShoppingBasket, Activity } from 'lucide-react'
import { modifierProfil, changerMotDePasse, enregistrerUtilisateur, lireUtilisateur, deconnecterPartout, JournalActivite, type Activite, type Utilisateur } from '../outils/api'
import { bulle, demanderSaisie, demanderConfirmation } from '../outils/bulles'
import { activerNotifications, desactiverNotifications, notificationsActives, notificationsPrisesEnCharge } from '../outils/notifications'
import { aUnCode, definirCode, retirerCode } from '../outils/verrouPin'
import { lirePreferenceTheme, definirPreferenceTheme, LIBELLES_THEME, type PreferenceTheme } from '../outils/theme'
import { SECTIONS_MASQUABLES, sectionVisible, afficherSection, toutAfficher, impressionAutoActive, definirImpressionAuto } from '../outils/modules'
import { basculerVerificationDeuxEtapes } from '../outils/doubleFacteur'
import ChoixPhoto from '../composants/ChoixPhoto'
import Avatar from '../composants/Avatar'
import CartePlan from '../composants/CartePlan'
import { useAbonnement } from '../outils/requetes'
import { nomDuPlan } from '../outils/abonnement'

const ICONES_ACTIONS: Record<string, ReactNode> = {
  vente: <ShoppingBasket />, remboursement: <Wallet />, 'produit.ajout': <PackagePlus />, 'produit.suppr': <PackageMinus />,
  'caisse.cloture': <Lock />, 'equipe.invitation': <MailPlus />, 'equipe.retrait': <UserMinus />,
}

/** Ancien + nouveau mot de passe ; les autres appareils sont déconnectés par le serveur. */
function ChangementMotDePasse() {
  const [ouvert, definirOuvert] = useState(false)
  const [actuel, definirActuel] = useState('')
  const [nouveau, definirNouveau] = useState('')
  const [erreur, definirErreur] = useState('')
  const [envoi, definirEnvoi] = useState(false)

  const valider = async (e: React.FormEvent) => {
    e.preventDefault(); definirEnvoi(true); definirErreur('')
    try {
      bulle((await changerMotDePasse(actuel, nouveau)).message, 'succes')
      definirOuvert(false); definirActuel(''); definirNouveau('')
    } catch (e: any) {
      const donnees = e?.response?.data
      definirErreur(donnees?.erreur || (donnees?.errors ? (Object.values(donnees.errors)[0] as string[])[0] : 'Pas de connexion : réessayez.'))
    } finally { definirEnvoi(false) }
  }

  return (
    <>
      <button className="reglage-ligne" aria-expanded={ouvert} onClick={() => definirOuvert(!ouvert)}>
        <span className="reglage-icone" aria-hidden="true"><KeyRound /></span>
        <span className="reglage-corps">
          <span className="reglage-titre">Changer mon mot de passe</span>
          <span className="reglage-description">Par exemple après un mot de passe provisoire</span>
        </span>
        <span className="reglage-aller" aria-hidden="true">{ouvert ? <ChevronDown /> : <ChevronRight />}</span>
      </button>
      {ouvert && (
        <form onSubmit={valider} style={{ padding: '4px 0 12px' }}>
          <div className="groupe-champ"><label htmlFor="mdp-actuel">Mot de passe actuel</label>
            <input id="mdp-actuel" type="password" autoComplete="current-password" value={actuel} onChange={(e) => definirActuel(e.target.value)} required /></div>
          <div className="groupe-champ"><label htmlFor="mdp-nouveau">Nouveau mot de passe</label>
            <input id="mdp-nouveau" type="password" autoComplete="new-password" minLength={8} value={nouveau} onChange={(e) => definirNouveau(e.target.value)} required aria-describedby="mdp-aide" /></div>
          <div id="mdp-aide" style={{ fontSize: 13, color: 'var(--attenue)', marginBottom: 10 }}>8 caractères au moins, avec des lettres et des chiffres.</div>
          {erreur && <div className="ligne-alerte" role="alert" style={{ marginBottom: 10 }}>{erreur}</div>}
          <button type="submit" className="bouton-principal" disabled={envoi || !actuel || nouveau.length < 8}>{envoi ? 'Un instant…' : 'Changer le mot de passe'}</button>
        </form>
      )}
    </>
  )
}

export default function Profil({ utilisateur, surDeconnexion, surMonPlan }: { utilisateur: Utilisateur | null; surDeconnexion: () => void; surMonPlan: () => void }) {
  const [nomCommerce, definirNomCommerce] = useState(utilisateur?.nom_commerce ?? '')
  const [telephone, definirTelephone] = useState(utilisateur?.telephone ?? '')
  const [envoi, definirEnvoi] = useState(false)
  const [photo, definirPhoto] = useState<string | null>(utilisateur?.photo ?? null)
  const [theme, definirTheme] = useState<PreferenceTheme>(lirePreferenceTheme())
  const [impressionAuto, definirImpressionAutoLocale] = useState(impressionAutoActive())
  // Nouveau rendu local de la grille des sections (la source de vérité est le stockage).
  const [versionSections, definirVersionSections] = useState(0)
  const [activites, definirActivites] = useState<Activite[]>([])
  const [chargementActivites, definirChargementActivites] = useState(true)
  const [doubleFacteur, definirDoubleFacteur] = useState(!!utilisateur?.double_facteur_actif)
  const [notifications, definirNotifications] = useState(notificationsActives())
  const [codeActif, definirCodeActif] = useState(aUnCode())
  const estEmploye = !!utilisateur?.est_employe
  // L'état calculé par le serveur, pas la colonne `plan` du compte : elle disait
  // « Gratuit » à un commerçant en plein essai Entreprise.
  const etatPlan = useAbonnement(!estEmploye).data?.etat

  const basculerCode = async () => {
    if (codeActif) {
      if (await demanderConfirmation('Retirer le code de verrouillage ?', 'Retirer')) { retirerCode(); definirCodeActif(false); bulle('Verrouillage désactivé', 'info') }
      return
    }
    const code = await demanderSaisie('Choisissez un code à 4 chiffres', '••••')
    if (!code) return
    if (!/^\d{4}$/.test(code)) { bulle('Le code doit contenir 4 chiffres', 'erreur'); return }
    await definirCode(code); definirCodeActif(true); bulle('Verrouillage activé', 'succes')
  }

  const deconnecterTousLesAppareils = async () => {
    if (await demanderConfirmation('Déconnecter TOUS les appareils connectés à ce compte ?', 'Déconnecter')) {
      try { await deconnecterPartout(); surDeconnexion() } catch { bulle('Pas de réseau : les autres appareils restent connectés', 'erreur') }
    }
  }

  const basculerNotifications = async () => {
    if (notifications) { desactiverNotifications(); definirNotifications(false); bulle('Notifications désactivées', 'info'); return }
    const accordees = await activerNotifications()
    definirNotifications(accordees)
    bulle(accordees ? 'Notifications activées' : 'Le téléphone a refusé les notifications', accordees ? 'succes' : 'erreur')
  }

  // Activer demande le code reçu par e-mail (cf. outils/doubleFacteur).
  const basculerDouble = async () => definirDoubleFacteur(await basculerVerificationDeuxEtapes(doubleFacteur))

  useEffect(() => { JournalActivite.lister().then(definirActivites).catch(() => {}).finally(() => definirChargementActivites(false)) }, [])

  const enregistrer = async () => {
    definirEnvoi(true)
    try {
      const u = await modifierProfil({ nom_commerce: nomCommerce, telephone, photo })
      const actuel = lireUtilisateur()
      if (actuel) enregistrerUtilisateur({ ...actuel, nom_commerce: u.nom_commerce, telephone: u.telephone, photo: u.photo })
      bulle('Boutique enregistrée', 'succes')
    } catch (e: any) { bulle(e?.response?.data?.erreur || (e?.response ? 'Rien n’a pu être enregistré' : 'Pas de réseau : rien n’a été enregistré'), 'erreur') } finally { definirEnvoi(false) }
  }

  const basculerSection = (ecran: (typeof SECTIONS_MASQUABLES)[number]['ecran'], visible: boolean) => {
    afficherSection(ecran, visible)
    definirVersionSections((n) => n + 1)
  }
  const choisirTheme = (p: PreferenceTheme, e: React.MouseEvent) => { definirTheme(p); definirPreferenceTheme(p, { x: e.clientX, y: e.clientY }) }

  return (
    <>
      <div className="page-entete"><h2><IconeSection ecran="profil" taille={34} />Paramètres</h2></div>

      {/* Carte d'identité de la boutique : la photo, le nom, le numéro. C'est
          ce que le commerçant vient vérifier ici en premier, et cela confirme
          au passage sur quel compte il est connecté. */}
      <div className="panneau">
        <div className="panneau-haut">
          <Avatar photo={utilisateur?.photo} nom={utilisateur?.nom_commerce} taille={54} rayon={16} fond="rgba(255,255,255,.2)" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="panneau-valeur" style={{ fontSize: 20 }}>{utilisateur?.nom_commerce || 'Ma boutique'}</div>
            <div className="panneau-sous-titre">{utilisateur?.telephone || utilisateur?.identifiant}</div>
            <span className="case-code" style={{ minWidth: 0, height: 34, marginTop: 8, padding: '0 12px', fontSize: 13 }}>
              {estEmploye ? 'Employé' : <><Crown aria-hidden size={16} />{etatPlan ? nomDuPlan(etatPlan) : '…'}</>}
            </span>
          </div>
        </div>
      </div>

      <div className="carte">
        <div className="carte-titre"><IconeSection ecran="boutiques" taille={30} />Ma boutique</div>
        {estEmploye ? (
          <div className="ligne-alerte" style={{ background: 'var(--marque-teinte)', borderColor: 'var(--marque-bordure)', color: 'var(--marque-fonce)', fontWeight: 600 }}>
            Vous êtes employé de « {utilisateur?.nom_commerce} ». Le profil est géré par le propriétaire.
          </div>
        ) : (
          <>
            {/* La photo remplace les initiales dans l'en-tête de l'application :
                le commerçant reconnaît SA boutique du premier coup d'œil. */}
            <ChoixPhoto valeur={photo} surChangement={definirPhoto} nom={nomCommerce} libelle="Photo ou logo de la boutique (facultatif)" />
            <div className="groupe-champ"><label htmlFor="profil-nom">Nom de la boutique</label><input id="profil-nom" value={nomCommerce} onChange={(e) => definirNomCommerce(e.target.value)} autoCapitalize="words" /></div>
            <div className="groupe-champ"><label htmlFor="profil-tel">Numéro de la boutique</label><input id="profil-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => definirTelephone(e.target.value)} placeholder="77 123 45 67" /></div>
            <button className="bouton-valider" style={{ width: '100%' }} onClick={enregistrer} disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>
          </>
        )}
      </div>

      {/* ─── Sections activables ───
          17 sections, mais un vendeur de café n'en utilise que deux. Chacun
          compose son application : ce qui est décoché disparaît de la barre du
          bas et de la colonne de gauche. Les droits, eux, ne bougent pas. */}
      <div className="carte">
        <div className="carte-titre">Ce que j'utilise</div>
        <p className="carte-aide">Touchez une section pour la montrer ou la cacher. Accueil et Paramètres restent toujours là.</p>
        <div className="fonctions-grille" key={versionSections}>
          {SECTIONS_MASQUABLES.filter((s) => !estEmploye || s.ecran !== 'boutiques').map((s) => {
            const visible = sectionVisible(s.ecran)
            return (
              <button key={s.ecran} className={`fonction-carte ${visible ? 'allume' : ''}`} onClick={() => basculerSection(s.ecran, !visible)}
                aria-pressed={visible} aria-label={`${s.libelle} — ${visible ? 'affichée' : 'masquée'}`}>
                <span className="fonction-icone"><IconeSection ecran={s.ecran} taille={32} /></span>
                <span className="fonction-libelle">{s.libelle}</span>
                <span className="fonction-aide">{s.aide}</span>
                <span className={`fonction-etat ${visible ? 'oui' : ''}`} aria-hidden="true" />
              </button>
            )
          })}
        </div>
        <button className="bouton-secondaire" style={{ marginTop: 12 }} onClick={() => { toutAfficher(); definirVersionSections((n) => n + 1) }}><RotateCcw aria-hidden />Tout montrer</button>
      </div>

      <div className="carte">
        <div className="carte-titre">Réglages du téléphone</div>
        {/* Trois pastilles imagées plutôt qu'un interrupteur « activé/désactivé » :
            le choix se comprend sans lire. « Auto » = comme le téléphone. */}
        <div style={{ padding: '6px 0 10px' }}>
          <div className="sous-titre-carte"><Contrast aria-hidden />Couleurs de l'écran</div>
          <div className="theme-choix">
            {(['auto', 'clair', 'sombre'] as PreferenceTheme[]).map((p) => (
              <button key={p} className={`theme-option ${theme === p ? 'choisi' : ''}`} onClick={(e) => choisirTheme(p, e)}
                aria-pressed={theme === p} aria-label={`Apparence ${LIBELLES_THEME[p].libelle}`}>
                <span className="theme-option-icone">{createElement(LIBELLES_THEME[p].icone, { 'aria-hidden': true })}</span>
                <span className="theme-option-libelle">{LIBELLES_THEME[p].libelle}</span>
              </button>
            ))}
          </div>
          {theme === 'auto' && <p className="carte-aide" style={{ marginTop: 8 }}>L'application suit le réglage clair ou sombre du téléphone.</p>}
        </div>
        {/* Un interrupteur au lieu d'une étiquette « Activées / Désactivées » :
            l'état se voit à la position et à la couleur, sans lire. Toute la
            ligne est cliquable — au comptoir, on tape au pouce. */}
        <div className="reglages-liste">
          {notificationsPrisesEnCharge() && (
            <button className="reglage-ligne" role="switch" aria-checked={notifications} onClick={basculerNotifications}>
              <span className="reglage-icone" aria-hidden="true"><Bell /></span>
              <span className="reglage-corps">
                <span className="reglage-titre">Notifications de stock</span>
                <span className="reglage-description">Prévenir quand un produit s'épuise</span>
              </span>
              <span className={`interrupteur ${notifications ? 'allume' : ''}`} aria-hidden="true" />
            </button>
          )}
          {!estEmploye && (
            <button className="reglage-ligne" role="switch" aria-checked={doubleFacteur} onClick={basculerDouble}>
              <span className="reglage-icone" aria-hidden="true"><ShieldCheck /></span>
              <span className="reglage-corps">
                <span className="reglage-titre">Code reçu par e-mail en plus</span>
                <span className="reglage-description">Personne n'entre avec votre seul mot de passe</span>
              </span>
              <span className={`interrupteur ${doubleFacteur ? 'allume' : ''}`} aria-hidden="true" />
            </button>
          )}
          {/* Peu de boutiques ont une imprimante ticket : l'option est donc
              désactivée par défaut, et se règle ici une fois pour toutes. */}
          <button className="reglage-ligne" role="switch" aria-checked={impressionAuto}
            onClick={() => { const suivant = !impressionAuto; definirImpressionAutoLocale(suivant); definirImpressionAuto(suivant) }}>
            <span className="reglage-icone" aria-hidden="true"><Printer /></span>
            <span className="reglage-corps">
              <span className="reglage-titre">Imprimer le reçu tout seul</span>
              <span className="reglage-description">À l'encaissement, sans un geste de plus</span>
            </span>
            <span className={`interrupteur ${impressionAuto ? 'allume' : ''}`} aria-hidden="true" />
          </button>
          <button className="reglage-ligne" role="switch" aria-checked={codeActif} onClick={basculerCode}>
            <span className="reglage-icone" aria-hidden="true"><Lock /></span>
            <span className="reglage-corps">
              <span className="reglage-titre">Verrouillage par code</span>
              <span className="reglage-description">Quatre chiffres pour rouvrir la caisse</span>
            </span>
            <span className={`interrupteur ${codeActif ? 'allume' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!estEmploye && <CartePlan contexte="profil" surOuvrir={surMonPlan} />}

      <div className="carte">
        <div className="carte-titre"><ShieldCheck aria-hidden />Sécurité du compte</div>
        <div className="reglages-liste">
          <ChangementMotDePasse />
          <button className="reglage-ligne" onClick={deconnecterTousLesAppareils}>
            <span className="reglage-icone attention" aria-hidden="true"><Smartphone /></span>
            <span className="reglage-corps">
              <span className="reglage-titre">Déconnecter tous les appareils</span>
              <span className="reglage-description">Utile si vous avez perdu un téléphone</span>
            </span>
            <span className="reglage-aller" aria-hidden="true"><ChevronRight /></span>
          </button>
        </div>
      </div>

      <div className="carte">
        <div className="carte-titre"><Activity aria-hidden />Ce qui s'est passé</div>
        {chargementActivites
          ? [0, 1, 2].map((i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0' }}>
              <div className="squelette" style={{ width: 22, height: 22, borderRadius: '50%' }} />
              <div style={{ flex: 1 }}>
                <div className="squelette" style={{ height: 12, width: '60%' }} />
                <div className="squelette" style={{ height: 10, width: '35%', marginTop: 5 }} />
              </div>
            </div>
          ))
          : activites.length === 0
          ? <div style={{ fontSize: 13, color: 'var(--attenue)', padding: '4px 0' }}>Aucune activité pour le moment</div>
          : activites.slice(0, 12).map((a) => (
            <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--trait-doux)' }}>
              <span className="activite-icone" aria-hidden="true">{ICONES_ACTIONS[a.action] || <Activity />}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{a.detail || a.action}</div>
                <div style={{ fontSize: 13, color: 'var(--attenue)' }}>{a.nom_acteur} · {(a.cree_le || '').slice(0, 16).replace('T', ' ')}</div>
              </div>
            </div>
          ))}
      </div>

      <div className="carte">
        <p className="carte-aide">Connecté avec : <b>{utilisateur?.identifiant}</b></p>
        <button className="bouton-quitter" onClick={surDeconnexion}><LogOut aria-hidden />Se déconnecter</button>
      </div>
    </>
  )
}
