import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { ArrowLeft, ArrowRight, Check, Gift, KeyRound, LockKeyhole, Mail, Phone, Play, ShieldCheck, Store, User, WifiOff } from 'lucide-react'
import { connecter, inscrire, motDePasseOublie, reinitialiserMotDePasse, verifierDoubleFacteur, Membres, type Utilisateur } from '../outils/api'
import { bulle } from '../outils/bulles'
import { pluieDeConfettis } from '../outils/celebrer'
import { estEmail, estTelephone, normaliserIdentifiant, reglesMotDePasse } from '../outils/identifiant'
import { invitationEnAttente } from '../outils/invitation'
import { useLecture } from '../outils/lecture'
import { usePaquetCartes } from '../outils/usePaquetCartes'
import { vibration } from '../outils/vibrations'
import { Champ, ChampIdentifiant, ChampMotDePasse, Erreur, ReglesMotDePasse, TitreCarte, type GenreIdentifiant } from '../composants/ChampsConnexion'
import Logo from '../composants/Logo'
import SceneBoutique from '../composants/SceneBoutique'
import '../connexion.css'

/* Écran d'entrée : deux cartes posées devant une boutique de quartier.
 *  - carte violette « J'ai un compte » : e-mail (ou numéro) + mot de passe ;
 *  - carte rose « Je suis nouveau » : UNE question par écran, et le nom tapé
 *    s'écrit sur l'enseigne.
 * On passe de l'une à l'autre en touchant l'onglet ou en poussant la carte. */

type Invitation = { boutique: string | null; role: string; email: string; nom: string | null }
type NomCarte = 'connexion' | 'inscription'

/* Identifiants de la boutique-vitrine. Ils sont publics par nature : ce compte
   ne contient que des données fictives, et le cloisonnement par propriétaire
   empêche d'y voir quoi que ce soit d'un vrai commerçant. */
const DEMO = { identifiant: 'demo@samacommerce.sn', motDePasse: 'password' }
const CLE_GENRE = 'samacommerce_genre_identifiant'
const CHAMPS_ETAPES = ['champ-nom', 'champ-identifiant-nouveau', 'champ-mot-de-passe-nouveau']
const DUREE_ENTREE = 620 // = animation .ecran-connexion.entree

function Carte({ nom, devant, icone, onglet, surOnglet, gestes, children }: {
  nom: NomCarte; devant: boolean; icone: ReactNode; onglet: string
  surOnglet: () => void; gestes: object; children: ReactNode
}) {
  return (
    <section className={`carte-paquet carte-${nom} ${devant ? 'devant' : 'derriere'}`} aria-label={onglet}
      {...(devant ? gestes : { onClick: () => surOnglet() })}>
      <button type="button" className="carte-onglet" aria-pressed={devant}
        onClick={(e) => { e.stopPropagation(); if (!devant) surOnglet() }}>{icone}{onglet}</button>
      <div className="carte-corps" inert={!devant}>{children}</div>
    </section>
  )
}

function BoutonPrincipal({ chargement, children }: { chargement: boolean; children: ReactNode }) {
  return (
    <button className="bouton-entrer" disabled={chargement}>
      {chargement ? <><span className="rond-attente" aria-hidden />Un instant…</> : children}
    </button>
  )
}

export default function Connexion({ surConnexion }: { surConnexion: (u: Utilisateur) => void }) {
  const [carte, definirCarte] = useState<NomCarte>('connexion')
  const [vue, definirVue] = useState<'connexion' | 'oubli' | 'code'>('connexion')
  const [etape, definirEtape] = useState(0)
  const [genre, definirGenre] = useState<GenreIdentifiant>(() => (localStorage.getItem(CLE_GENRE) === 'telephone' ? 'telephone' : 'email'))
  /* Champs VIDES au départ. Ils étaient préremplis avec le compte de
     démonstration : un commerçant pouvait valider sans regarder, et atterrir dans
     une boutique fictive en croyant voir la sienne. */
  const [identifiant, definirIdentifiant] = useState('')
  const [motDePasse, definirMotDePasse] = useState('')
  const [nomCommerce, definirNomCommerce] = useState('')
  const [invitation, definirInvitation] = useState<Invitation | null>(null)
  const [code, definirCode] = useState('')
  const [codeEnvoye, definirCodeEnvoye] = useState(false)
  const [erreur, definirErreur] = useState('')
  const [chargement, definirChargement] = useState(false)
  const [entree, definirEntree] = useState(false)
  /** L'écriture de l'identifiant que le serveur a reconnue (double facteur). */
  const identifiantReconnu = useRef('')
  const scene = useRef<HTMLDivElement>(null)
  const lire = useLecture()
  // Un numéro tapé dans la case e-mail reste un numéro : on l'accepte au lieu de le refuser.
  const parNumero = genre === 'telephone' || /^[\d\s+().-]+$/.test(identifiant)

  const { paquet, echanger, gestes } = usePaquetCartes(() => {
    vibration.toucher()
    definirCarte((c) => (c === 'connexion' ? 'inscription' : 'connexion'))
    definirErreur(''); definirMotDePasse(''); definirVue('connexion')
  })

  /* Un employé qui arrive par un lien d'invitation doit voir QUI l'invite, pas
     un formulaire nu. On ouvre d'office « Je suis nouveau » (il n'a en général
     pas de compte), l'enseigne porte le nom de la boutique qui l'invite, et
     l'e-mail saisi par le patron est déjà rempli. */
  useEffect(() => {
    const jeton = invitationEnAttente()
    if (!jeton) return
    Membres.apercu(jeton)
      .then((d) => {
        definirInvitation(d)
        definirCarte('inscription')
        if (d.email) { definirIdentifiant(d.email); definirGenre('email') }
        if (d.nom) definirNomCommerce(d.nom)
      })
      .catch(() => { /* jeton mort : l'écran reste une connexion ordinaire */ })
  }, [])

  const echec = (texte: string) => { vibration.avertissement(); definirErreur(texte) }
  const erreurApi = (e: any, repli: string) => {
    // Sans réponse du serveur, ce n'est PAS le mot de passe qui est faux.
    if (!e?.response) return echec('Pas de réseau. Vérifiez votre connexion, puis réessayez.')
    const d = e.response.data
    echec(d?.erreur || (d?.errors ? Object.values(d.errors).flat()[0] as string : repli))
  }
  /** Enveloppe commune des envois : attente, erreur effacée, bouton rendu. */
  const envoyer = async (action: () => Promise<void>, surErreur: (e: any) => void) => {
    definirChargement(true); definirErreur('')
    try { await action() } catch (e) { surErreur(e) } finally { definirChargement(false) }
  }

  /** On entre dans la boutique : la scène avance, puis l'application s'ouvre. */
  const entrer = (u: Utilisateur) => {
    vibration.reussite()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return surConnexion(u)
    definirEntree(true)
    setTimeout(() => surConnexion(u), DUREE_ENTREE)
  }

  const seConnecter = (saisie: string, mdp: string) => envoyer(async () => {
    const tenter = async (id: string) => { const r = await connecter(id, mdp); identifiantReconnu.current = id; return r }
    const brut = saisie.trim(); const normal = normaliserIdentifiant(saisie)
    // Un compte créé avant le 14/12/2026 a pu garder les espaces de son numéro : on essaie aussi l'écriture brute.
    const resultat = await tenter(normal).catch((e) => { if (brut === normal || e?.response?.status !== 422) throw e; return tenter(brut) })
    if ('double_facteur_requis' in resultat) {
      definirVue('code'); definirCode('')
      // Ne jamais annoncer « envoyé » sans que le serveur l'ait confirmé.
      if (resultat.envoye === false) definirErreur(resultat.message || 'Le code n\'a pas pu être envoyé.')
      // La carte dit déjà « tapez le code reçu » : une bulle de plus cacherait le bouton.
      else if (resultat.code_dev) bulle(`Code 2FA (dev) : ${resultat.code_dev}`, 'info')
      return
    }
    if (saisie !== DEMO.identifiant) localStorage.setItem(CLE_GENRE, parNumero ? 'telephone' : 'email')
    entrer(resultat.utilisateur)
  }, (e) => {
    const texte = e?.response?.data?.errors?.identifiant?.[0]
    if (/incorrects/.test(texte ?? '')) echec(`${parNumero ? 'Numéro' : 'E-mail'} ou mot de passe incorrect. Touchez « Voir » pour relire votre mot de passe.`)
    else erreurApi(e, 'Connexion impossible.')
  })

  const validerConnexion = (e: FormEvent) => {
    e.preventDefault()
    if (!identifiant.trim()) return echec(genre === 'telephone' ? 'Tapez votre numéro de téléphone.' : 'Tapez votre e-mail.')
    if (!motDePasse) return echec('Tapez votre mot de passe.')
    void seConnecter(identifiant, motDePasse)
  }

  /** Essayer avant de s'inscrire. Les champs se remplissent : on voit QUEL compte s'ouvre. */
  const essayerDemo = () => {
    if (carte !== 'connexion') echanger()
    definirVue('connexion'); definirGenre('email')
    definirIdentifiant(DEMO.identifiant); definirMotDePasse(DEMO.motDePasse)
    void seConnecter(DEMO.identifiant, DEMO.motDePasse)
  }

  /* Le curseur passe à la case suivante DANS le geste (flushSync) : sinon iOS
     referme le clavier entre deux questions. */
  const allerEtape = (n: number) => {
    flushSync(() => { definirErreur(''); definirEtape(n) })
    document.getElementById(CHAMPS_ETAPES[n])?.focus({ preventScroll: true })
  }

  const validerInscription = (e: FormEvent) => {
    e.preventDefault()
    if (etape === 0) return allerEtape(1) // sans nom, la boutique s'appelle « Ma Boutique »
    if (etape === 1) {
      if (parNumero && !estTelephone(identifiant)) return echec('Ce numéro n’est pas complet. Exemple : 77 123 45 67.')
      if (!parNumero && !estEmail(identifiant)) return echec('Cette adresse n’est pas complète. Exemple : nom@exemple.com.')
      return allerEtape(2)
    }
    const manque = reglesMotDePasse(motDePasse).filter((r) => !r.ok).map((r) => r.mot)
    if (manque.length) return echec(`Il manque : ${manque.join(', ')}.`)
    void envoyer(async () => {
      const id = normaliserIdentifiant(identifiant)
      const u = await inscrire({ identifiant: id, mot_de_passe: motDePasse, nom_commerce: nomCommerce.trim(), ...(parNumero && { telephone: id }) })
      localStorage.setItem(CLE_GENRE, parNumero ? 'telephone' : 'email')
      pluieDeConfettis()
      entrer(u)
    }, (err) => {
      // Le refus porte sur une question déjà passée : on y ramène la personne.
      if (!err?.response?.data?.errors?.identifiant) return erreurApi(err, 'La boutique n’a pas pu être créée.')
      allerEtape(1)
      if (/déjà/.test(err.response.data.errors.identifiant[0])) echec(`${parNumero ? 'Ce numéro' : 'Cet e-mail'} a déjà un compte. Touchez « J’ai un compte ».`)
      else erreurApi(err, '')
    })
  }

  const verifierCode = (e: FormEvent) => {
    e.preventDefault()
    void envoyer(async () => entrer(await verifierDoubleFacteur(identifiantReconnu.current, code)), (err) => erreurApi(err, 'Code invalide'))
  }

  const reinitialiser = (e: FormEvent) => {
    e.preventDefault()
    const id = normaliserIdentifiant(identifiant)
    if (!codeEnvoye) {
      void envoyer(async () => {
        const r = await motDePasseOublie(id)
        // Le serveur dit si l'e-mail est vraiment parti : sinon, demander un code qui n'arrivera pas serait un piège.
        if (r.envoye === false && !r.code_dev) {
          return echec(parNumero
            ? 'Le code ne peut pas partir vers un numéro. Demandez à la personne qui vous a présenté SamaCommerce : elle peut changer votre mot de passe.'
            : r.message || 'Le code n’a pas pu partir.')
        }
        definirCodeEnvoye(true)
        if (r.code_dev) bulle(`Code (dev) : ${r.code_dev}`, 'info')
      }, (err) => erreurApi(err, 'Le code n’a pas pu partir.'))
      return
    }
    void envoyer(async () => {
      await reinitialiserMotDePasse(id, code, motDePasse)
      bulle('Mot de passe changé ✅', 'succes')
      definirVue('connexion'); definirCodeEnvoye(false); definirCode('')
    }, (err) => erreurApi(err, 'Code invalide'))
  }

  const retourConnexion = () => { definirVue('connexion'); definirErreur(''); definirCode(''); definirCodeEnvoye(false) }

  /** La scène et le paquet suivent la souris, à peine. Jamais au doigt. */
  const surSouris = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const x = e.clientX / window.innerWidth - .5
    const y = e.clientY / window.innerHeight - .5
    if (scene.current) scene.current.style.transform = `translate3d(${(-x * 16).toFixed(1)}px, ${(-y * 10).toFixed(1)}px, 0)`
    // Souris sur les cartes : elles se remettent à plat, un texte penché se lit moins bien.
    if (paquet.current) paquet.current.style.transform = paquet.current.contains(e.target as Node) ? '' : `rotateY(${(x * 4).toFixed(2)}deg) rotateX(${(-y * 3).toFixed(2)}deg)`
  }

  const enseigne = carte === 'connexion' ? 'Dalal ak jàmm' : invitation ? (invitation.boutique || 'Votre boutique') : (nomCommerce.trim() || 'Ma boutique')
  const champCode = (
    <Champ id="champ-code-recu" icone={<ShieldCheck aria-hidden />} libelle="Code reçu" className="saisie-code" value={code} placeholder="000000"
      onChange={(e) => definirCode(e.target.value.replace(/\D/g, ''))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} enterKeyHint="go" />
  )
  const retour = <button type="button" className="carte-retour" onClick={retourConnexion}><ArrowLeft aria-hidden />Retour</button>
  const ETAPES = [
    invitation
      ? { icone: <User aria-hidden />, titre: 'Comment vous appelez-vous ?', aide: `${invitation.boutique || 'La boutique'} vous invite comme ${invitation.role === 'gerant' ? 'gérant' : 'vendeur'}.` }
      : { icone: <Store aria-hidden />, titre: 'Le nom de votre boutique ?', aide: 'Regardez l’enseigne : elle change quand vous écrivez.' },
    genre === 'telephone'
      ? { icone: <Phone aria-hidden />, titre: 'Votre numéro de téléphone ?', aide: 'Il vous servira à entrer.' }
      : { icone: <Mail aria-hidden />, titre: 'Votre adresse e-mail ?', aide: 'Elle vous servira à entrer.' },
    { icone: <LockKeyhole aria-hidden />, titre: 'Choisissez un mot de passe', aide: 'Ne le donnez à personne.' },
  ]

  return (
    <div className={`ecran-connexion ${entree ? 'entree' : ''}`} onPointerMove={surSouris}>
      <header className="connexion-marque">
        <Logo taille={44} />
        <div><b>SamaCommerce</b><span>Ventes, stock, crédits : tout est noté</span></div>
      </header>

      <div className="connexion-scene" ref={scene}><SceneBoutique enseigne={enseigne} /></div>

      <main className="connexion-colonne">
        <div className="paquet-cartes" ref={paquet}>
          <Carte nom="connexion" devant={carte === 'connexion'} icone={<KeyRound aria-hidden />} onglet="J’ai un compte" surOnglet={echanger} gestes={gestes}>
            {vue === 'connexion' && (
              <form onSubmit={validerConnexion} noValidate>
                <TitreCarte titre="Bon retour !" aide={genre === 'telephone' ? 'Tapez votre numéro, puis votre mot de passe.' : 'Tapez votre e-mail, puis votre mot de passe.'} lire={lire} />
                <ChampIdentifiant id="champ-identifiant" valeur={identifiant} surValeur={definirIdentifiant} genre={genre} surGenre={definirGenre} />
                <ChampMotDePasse id="champ-mot-de-passe" value={motDePasse} onChange={(e) => definirMotDePasse(e.target.value)} autoComplete="current-password" enterKeyHint="go"
                  action={<button type="button" className="champ-bascule" onClick={() => { definirVue('oubli'); definirErreur(''); definirMotDePasse('') }}>Oublié ?</button>} />
                <Erreur texte={carte === 'connexion' ? erreur : ''} />
                <BoutonPrincipal chargement={chargement}>Se connecter<ArrowRight aria-hidden /></BoutonPrincipal>
              </form>
            )}
            {vue === 'code' && (
              <form onSubmit={verifierCode} noValidate>
                {retour}
                <TitreCarte titre="C’est bien vous ?" aide="Tapez le code à 6 chiffres reçu par e-mail." lire={lire} />
                {champCode}
                <Erreur texte={carte === 'connexion' ? erreur : ''} />
                <BoutonPrincipal chargement={chargement}>Vérifier<Check aria-hidden /></BoutonPrincipal>
              </form>
            )}
            {vue === 'oubli' && (
              <form onSubmit={reinitialiser} noValidate>
                {retour}
                <TitreCarte titre="Mot de passe oublié" aide={codeEnvoye ? 'Tapez le code reçu, puis un nouveau mot de passe.' : 'Un code arrive par e-mail, pour en choisir un nouveau.'} lire={lire} />
                {!codeEnvoye
                  ? <ChampIdentifiant id="champ-identifiant-oubli" valeur={identifiant} surValeur={definirIdentifiant} genre={genre} surGenre={definirGenre} />
                  : (
                    <>
                      {champCode}
                      <ChampMotDePasse id="champ-mot-de-passe-oubli" libelle="Nouveau mot de passe" value={motDePasse} onChange={(e) => definirMotDePasse(e.target.value)} autoComplete="new-password" enterKeyHint="go" />
                      <ReglesMotDePasse motDePasse={motDePasse} />
                    </>
                  )}
                <Erreur texte={carte === 'connexion' ? erreur : ''} />
                <BoutonPrincipal chargement={chargement}>{codeEnvoye ? <>Changer le mot de passe<Check aria-hidden /></> : <>Recevoir un code<Mail aria-hidden /></>}</BoutonPrincipal>
              </form>
            )}
          </Carte>

          <Carte nom="inscription" devant={carte === 'inscription'} icone={<Store aria-hidden />} onglet="Je suis nouveau" surOnglet={echanger} gestes={gestes}>
            <form onSubmit={validerInscription} noValidate>
              <ol className="etapes-inscription" aria-label={`Étape ${etape + 1} sur 3`}>
                {ETAPES.map((e, i) => (
                  <li key={i} className={i < etape ? 'faite' : i === etape ? 'en-cours' : ''}>
                    <button type="button" disabled={i >= etape} onClick={() => allerEtape(i)} aria-label={`Étape ${i + 1}`}>{i < etape ? <Check aria-hidden /> : e.icone}</button>
                  </li>
                ))}
              </ol>
              <TitreCarte titre={ETAPES[etape].titre} aide={ETAPES[etape].aide} lire={lire} />
              {/* Les trois questions restent dans le formulaire : le gestionnaire
                  de mots de passe retrouve ainsi l'identifiant à enregistrer. */}
              <div hidden={etape !== 0}>
                {/* Un invité ne crée pas une boutique, il rejoint celle du patron : ce champ nomme SON compte. */}
                <Champ id="champ-nom" icone={invitation ? <User aria-hidden /> : <Store aria-hidden />} libelle={invitation ? 'Votre nom' : 'Nom de la boutique'}
                  value={nomCommerce} onChange={(e) => definirNomCommerce(e.target.value)} placeholder={invitation ? 'Awa Ndiaye' : 'Boutique Ndiaye'}
                  maxLength={60} autoComplete={invitation ? 'name' : 'organization'} autoCapitalize="words" enterKeyHint="next" />
              </div>
              <div hidden={etape !== 1}>
                <ChampIdentifiant id="champ-identifiant-nouveau" valeur={identifiant} surValeur={definirIdentifiant} genre={genre} surGenre={definirGenre} />
              </div>
              <div hidden={etape !== 2}>
                <ChampMotDePasse id="champ-mot-de-passe-nouveau" value={motDePasse} onChange={(e) => definirMotDePasse(e.target.value)} autoComplete="new-password" enterKeyHint="go" />
                <ReglesMotDePasse motDePasse={motDePasse} />
              </div>
              <Erreur texte={carte === 'inscription' ? erreur : ''} />
              <BoutonPrincipal chargement={chargement}>
                {etape < 2 ? <>Continuer<ArrowRight aria-hidden /></> : invitation ? <>Rejoindre la boutique<Check aria-hidden /></> : <>Créer ma boutique<Check aria-hidden /></>}
              </BoutonPrincipal>
              {/* Durée tenue à la main : reglages_abonnement.duree_essai_jours (90 depuis le 02/12/2026). */}
              {!invitation && <p className="connexion-cadeau"><Gift aria-hidden />Gratuit pendant 3 mois, tout est inclus</p>}
            </form>
          </Carte>
        </div>

        {!invitation && (
          <button type="button" className="bouton-essai" onClick={essayerDemo} disabled={chargement}>
            <span className="bouton-essai-rond" aria-hidden><Play /></span>
            <span><b>Essayer sans compte</b><small>Une boutique d’exemple, rien n’est réel</small></span>
          </button>
        )}
        <p className="connexion-hors-ligne"><WifiOff aria-hidden />Sans réseau, vos ventes sont gardées</p>
      </main>
    </div>
  )
}
