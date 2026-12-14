/* Identifiant de connexion : un numéro de téléphone ou une adresse e-mail.
 *
 * Un commerçant tape son numéro comme il le dit (« 77 123 45 67 », « +221 77… »).
 * Le serveur compare l'identifiant caractère par caractère : sans une écriture
 * unique, le compte créé avec des espaces serait introuvable sans. */

/** Même règle que App\Support\Telephone::local() côté API. Tout ce qui n'est pas un numéro ressort tel quel. */
export function normaliserIdentifiant(saisie: string): string {
  const brut = saisie.trim()
  if (!/^[\d\s+().-]+$/.test(brut)) return brut
  let chiffres = brut.replace(/\D/g, '')
  if (chiffres.startsWith('00221')) chiffres = chiffres.slice(5)
  else if (chiffres.startsWith('221') && chiffres.length === 12) chiffres = chiffres.slice(3)
  return chiffres.length >= 7 ? chiffres : brut
}

/** Un numéro sénégalais a 9 chiffres : un de moins, et le compte créé serait introuvable. Étranger : avec son « + ». */
export function estTelephone(saisie: string): boolean {
  const n = normaliserIdentifiant(saisie)
  return /^\s*(\+|00)/.test(saisie) ? /^(?!221)\d{8,15}$/.test(n) : /^\d{9}$/.test(n)
}
export const estEmail = (saisie: string) => /^\S+@\S+\.\S+$/.test(saisie.trim())

/** « 771234567 » → « 77 123 45 67 » : un numéro groupé se relit sans erreur. */
export function grouperTelephone(saisie: string): string {
  if (!/^[\d ]+$/.test(saisie)) return saisie
  const c = saisie.replace(/ /g, '')
  if (c.length > 9) return saisie
  return [c.slice(0, 2), c.slice(2, 5), c.slice(5, 7), c.slice(7, 9)].filter(Boolean).join(' ')
}

/** Mêmes règles que le serveur (8 caractères, des lettres, des chiffres), cochées en direct. */
export const reglesMotDePasse = (m: string) => [
  { ok: m.length >= 8, mot: '8 signes' },
  { ok: /\p{L}/u.test(m), mot: 'des lettres' },
  { ok: /\p{N}/u.test(m), mot: 'des chiffres' },
]

/** « awa » ou « awa@gm » → « awa@gmail.com ». Rien à proposer pour un numéro, une case vide, ou une autre adresse. */
export function completerGmail(saisie: string): string | null {
  const s = saisie.trim()
  const [nom, reste] = [s.split('@')[0], s.slice(s.indexOf('@'))]
  if (!nom || /^[\d\s+().-]+$/.test(nom) || /\s/.test(nom)) return null
  if (s.includes('@') && (!'@gmail.com'.startsWith(reste) || reste === '@gmail.com')) return null
  return `${nom}@gmail.com`
}
