/* L'écran d'entrée, vu par un commerçant : il tape son numéro comme il le dit,
 * il se trompe, il n'a pas de réseau, il crée sa boutique question par question. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { api } from '../outils/api'
import Connexion from './Connexion'

vi.mock('canvas-confetti', () => ({ default: vi.fn() }))

const UTILISATEUR = { id: 1, identifiant: '771234567', nom_commerce: 'Boutique Ndiaye' }
type Envoi = { url: string; corps: Record<string, string> }

/** Le serveur reconnaît UNE écriture de l'identifiant et un mot de passe. */
function serveur(repondre: (e: Envoi) => { statut?: number; donnees: unknown } | 'coupure') {
  const envois: Envoi[] = []
  api.defaults.adapter = async (requete) => {
    const envoi = { url: requete.url ?? '', corps: JSON.parse(requete.data ?? '{}') }
    envois.push(envoi)
    const r = repondre(envoi)
    if (r === 'coupure') throw Object.assign(new Error('Network Error'), { config: requete })
    const reponse = { data: r.donnees, status: r.statut ?? 200, statusText: '', headers: {}, config: requete }
    if (reponse.status >= 400) throw Object.assign(new Error('échec'), { config: requete, response: reponse })
    return reponse
  }
  return envois
}
const refus = (identifiant: string) => ({ statut: 422, donnees: { errors: { identifiant: [identifiant] } } })
const accueil = { donnees: { utilisateur: UTILISATEUR, jeton: 'j' } }

const taper = (id: string, valeur: string) => fireEvent.change(document.getElementById(id)!, { target: { value: valeur } })
/** Le bouton d'action de la carte de devant. */
const valider = () => fireEvent.submit(document.querySelector('.devant form')!)
const surConnexion = vi.fn()

beforeEach(() => {
  // Mouvement réduit : on entre tout de suite, sans attendre l'animation.
  window.matchMedia = ((q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} })) as never
  render(<Connexion surConnexion={surConnexion} />)
})
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks() })

describe('se connecter', () => {
  it('propose l’e-mail d’abord, et le numéro à un toucher', async () => {
    const envois = serveur(() => accueil)
    expect(document.getElementById('champ-identifiant')!.getAttribute('inputmode')).toBe('email')
    fireEvent.click(screen.getAllByText('Par téléphone')[0])
    expect(document.getElementById('champ-identifiant')!.getAttribute('inputmode')).toBe('tel')
    fireEvent.click(screen.getAllByText('Par e-mail')[0])
    taper('champ-identifiant', ' awa@exemple.sn '); taper('champ-mot-de-passe', 'mangue2026'); valider()
    await waitFor(() => expect(surConnexion).toHaveBeenCalled())
    expect(envois[0].corps.identifiant).toBe('awa@exemple.sn')
  })

  it('envoie le numéro sans ses espaces', async () => {
    const envois = serveur(() => accueil)
    taper('champ-identifiant', '77 123 45 67'); taper('champ-mot-de-passe', 'mangue2026'); valider()
    await waitFor(() => expect(surConnexion).toHaveBeenCalledWith(UTILISATEUR))
    expect(envois.map((e) => e.corps.identifiant)).toEqual(['771234567'])
  })

  it('retrouve un ancien compte enregistré avec ses espaces', async () => {
    const envois = serveur((e) => (e.corps.identifiant === '77 123 45 67' ? accueil : refus('Identifiants incorrects.')))
    taper('champ-identifiant', '77 123 45 67'); taper('champ-mot-de-passe', 'mangue2026'); valider()
    await waitFor(() => expect(surConnexion).toHaveBeenCalled())
    expect(envois).toHaveLength(2)
  })

  it('sans réseau, ne dit PAS que le mot de passe est faux', async () => {
    serveur(() => 'coupure')
    taper('champ-identifiant', '771234567'); taper('champ-mot-de-passe', 'mangue2026'); valider()
    expect((await screen.findByRole('alert')).textContent).toMatch(/Pas de réseau/)
    expect(surConnexion).not.toHaveBeenCalled()
  })

  it('un mot de passe faux se dit simplement', async () => {
    serveur(() => refus('Identifiants incorrects.'))
    taper('champ-identifiant', '771234567'); taper('champ-mot-de-passe', 'x'); valider()
    expect((await screen.findByRole('alert')).textContent).toMatch(/Numéro ou mot de passe incorrect/)
  })

  it('taper une lettre passe tout seul au clavier e-mail', () => {
    fireEvent.click(screen.getAllByText('Par téléphone')[0])
    taper('champ-identifiant', 'a')
    expect(document.getElementById('champ-identifiant')!.getAttribute('inputmode')).toBe('email')
  })

  it('la boutique d’exemple s’ouvre d’un seul toucher', async () => {
    const envois = serveur(() => accueil)
    fireEvent.click(screen.getByText('Essayer sans compte'))
    await waitFor(() => expect(surConnexion).toHaveBeenCalled())
    expect(envois[0].corps.identifiant).toBe('demo@samacommerce.sn')
  })

  it('code par e-mail non parti : on le dit, et on ne demande pas un code qui n’arrivera pas', async () => {
    serveur(() => ({ donnees: { envoye: false, message: 'E-mail indisponible.' } }))
    fireEvent.click(screen.getByText('Oublié ?'))
    taper('champ-identifiant-oubli', '771234567'); valider()
    expect((await screen.findByRole('alert')).textContent).toMatch(/changer votre mot de passe/)
    expect(document.getElementById('champ-code-recu')).toBeNull()
  })
})

describe('créer sa boutique', () => {
  const ouvrir = () => fireEvent.click(screen.getByText('Je suis nouveau'))

  it('avec un e-mail, le compte n’invente pas de téléphone', async () => {
    const envois = serveur(() => accueil)
    ouvrir(); valider()
    taper('champ-identifiant-nouveau', 'awa@'); valider()
    expect(screen.getByRole('alert').textContent).toMatch(/adresse n’est pas complète/)
    taper('champ-identifiant-nouveau', 'awa@exemple.sn'); valider()
    taper('champ-mot-de-passe-nouveau', 'mangue2026'); valider()
    await waitFor(() => expect(surConnexion).toHaveBeenCalled())
    expect(envois[0].corps.identifiant).toBe('awa@exemple.sn')
    expect(envois[0].corps).not.toHaveProperty('telephone')
  })

  // Le numéro est tapé dans la case e-mail, sans toucher « Par téléphone » : il doit passer quand même.
  it('une question après l’autre, et l’enseigne suit', async () => {
    const envois = serveur(() => ({ donnees: { utilisateur: UTILISATEUR, jeton: 'j' } }))
    ouvrir()
    taper('champ-nom', 'Boutique Ndiaye')
    expect(document.querySelector('.scene-enseigne text')!.textContent).toBe('Boutique Ndiaye')
    valider()
    expect(document.activeElement?.id).toBe('champ-identifiant-nouveau')
    taper('champ-identifiant-nouveau', '77 123 45 6'); valider() // un chiffre oublié
    expect(screen.getByRole('alert').textContent).toMatch(/pas complet/)
    taper('champ-identifiant-nouveau', '77 123 45 67'); valider()
    taper('champ-mot-de-passe-nouveau', 'mangue'); valider()
    expect(screen.getByRole('alert').textContent).toBe('Il manque : 8 signes, des chiffres.')
    expect(envois).toHaveLength(0)
    taper('champ-mot-de-passe-nouveau', 'mangue2026'); valider()
    await waitFor(() => expect(surConnexion).toHaveBeenCalled())
    expect(envois[0].corps).toMatchObject({ identifiant: '771234567', telephone: '771234567', nom_commerce: 'Boutique Ndiaye', mot_de_passe: 'mangue2026' })
  })

  it('numéro déjà pris : on revient à la question du numéro', async () => {
    serveur(() => refus('Cet identifiant est déjà utilisé.'))
    ouvrir(); valider()
    taper('champ-identifiant-nouveau', '771234567'); valider()
    taper('champ-mot-de-passe-nouveau', 'mangue2026'); valider()
    expect((await screen.findByRole('alert')).textContent).toMatch(/a déjà un compte/)
    expect(document.activeElement?.id).toBe('champ-identifiant-nouveau')
  })
})
