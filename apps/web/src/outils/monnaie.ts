/* Monnaie à rendre. Le commerçant touche le billet reçu au lieu de taper un
 * montant : on propose les sommes qu'un client donne vraiment pour ce total. */

const PAS = [500, 1000, 2000, 5000, 10000]

/** 1 450 F → [1 500, 2 000, 5 000, 10 000]. Vide si rien n'est à payer. */
export function sommesProbables(total: number): number[] {
  if (total <= 0) return []
  const sommes = PAS.map((pas) => Math.ceil(total / pas) * pas).filter((s) => s > total)
  return [...new Set(sommes)].sort((a, b) => a - b)
}
