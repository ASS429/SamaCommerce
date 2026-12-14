import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Check, CircleAlert, Eye, EyeOff, LockKeyhole, Mail, Phone, Volume2 } from 'lucide-react'
import { completerGmail, grouperTelephone, reglesMotDePasse } from '../outils/identifiant'

/* Champs de l'écran de connexion : une icône, un mot, une grande case. */

type ProprietesChamp = InputHTMLAttributes<HTMLInputElement> & { id: string; icone: ReactNode; libelle: string; action?: ReactNode; bouton?: ReactNode }

export function Champ({ id, icone, libelle, action, bouton, ...saisie }: ProprietesChamp) {
  return (
    <div className="champ-grand">
      <div className="champ-grand-entete">
        <label htmlFor={id}>{icone}{libelle}</label>
        {action}
      </div>
      <div className="champ-grand-case">
        <input id={id} {...saisie} />
        {bouton}
      </div>
    </div>
  )
}

export type GenreIdentifiant = 'telephone' | 'email'

/* Un clavier d'e-mail, ou un pavé de chiffres pour un numéro. Dans ce second cas, taper
 * une lettre bascule tout seul : personne n'est bloqué par le mauvais mode. */
export function ChampIdentifiant({ id, valeur, surValeur, genre, surGenre }: {
  id: string; valeur: string; surValeur: (v: string) => void
  genre: GenreIdentifiant; surGenre: (g: GenreIdentifiant) => void
}) {
  const tel = genre === 'telephone'
  const avecGmail = tel ? null : completerGmail(valeur)
  return (
    <Champ id={id} icone={tel ? <Phone aria-hidden /> : <Mail aria-hidden />}
      libelle={tel ? 'Votre numéro' : 'Votre e-mail'}
      value={valeur} placeholder={tel ? '77 123 45 67' : 'nom@exemple.com'}
      inputMode={tel ? 'tel' : 'email'} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next"
      onChange={(e) => {
        const v = e.target.value
        if (!tel) return surValeur(v)
        if (/[^\d\s+().-]/.test(v)) { surGenre('email'); return surValeur(v.trim()) }
        // On ne regroupe les chiffres qu'en bout de saisie : au milieu, le curseur sauterait.
        surValeur(e.target.selectionStart === v.length ? grouperTelephone(v) : v)
      }}
      /* L'arobase et « gmail.com » sont le plus dur à taper. `preventDefault` garde le clavier ouvert. */
      bouton={avecGmail && (
        <button type="button" className="champ-gmail" onMouseDown={(e) => e.preventDefault()} onClick={() => surValeur(avecGmail)} aria-label={`Compléter : ${avecGmail}`}>@gmail.com</button>
      )}
      action={(
        <button type="button" className="champ-bascule" onClick={() => { surGenre(tel ? 'email' : 'telephone'); surValeur(''); document.getElementById(id)?.focus() }}>
          {tel ? <><Mail aria-hidden />Par e-mail</> : <><Phone aria-hidden />Par téléphone</>}
        </button>
      )} />
  )
}

export function ChampMotDePasse({ libelle = 'Mot de passe', ...reste }: Omit<ProprietesChamp, 'icone' | 'libelle'> & { libelle?: string }) {
  const [visible, definirVisible] = useState(false)
  return (
    <Champ {...reste} icone={<LockKeyhole aria-hidden />} libelle={libelle} type={visible ? 'text' : 'password'}
      autoCapitalize="none" autoCorrect="off" spellCheck={false}
      bouton={(
        <button type="button" className="champ-oeil" aria-pressed={visible} aria-label={visible ? 'Cacher le mot de passe' : 'Voir le mot de passe'}
          onClick={() => definirVisible((v) => !v)}>
          {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}<span aria-hidden>{visible ? 'Cacher' : 'Voir'}</span>
        </button>
      )} />
  )
}

export function ReglesMotDePasse({ motDePasse }: { motDePasse: string }) {
  return (
    <ul className="regles-mdp" aria-label="Il faut">
      {reglesMotDePasse(motDePasse).map(({ ok, mot }) => (
        <li key={mot} className={ok ? 'ok' : ''}><Check aria-hidden />{mot}<span className="lecteur-ecran-seul">{ok ? ' : c’est bon' : ' : manquant'}</span></li>
      ))}
    </ul>
  )
}

/** Titre d'une carte, sa phrase d'aide, et le bouton qui la lit à voix haute. */
export function TitreCarte({ titre, aide, lire }: { titre: string; aide: string; lire: ((texte: string) => void) | null }) {
  return (
    <div className="carte-titre-connexion">
      <div><h1>{titre}</h1><p>{aide}</p></div>
      {lire && <button type="button" className="bouton-ecouter" aria-label="Écouter" onClick={() => lire(`${titre}. ${aide}`)}><Volume2 aria-hidden /></button>}
    </div>
  )
}

export function Erreur({ texte }: { texte: string }) {
  return texte ? <p className="connexion-erreur" role="alert"><CircleAlert aria-hidden />{texte}</p> : null
}
