import type { MouseEvent } from 'react'

/* Un formulaire ne se ferme pas parce qu'un doigt a touché à côté : tout ce
 * qui était tapé serait perdu. Le « Retour » du téléphone, lui, le ferme
 * toujours (outils/useEcran simule un toucher sur le fond, que l'on reconnaît
 * parce qu'il n'est pas « de confiance »). */
export const fermerSeulementParRetour = (fermer: () => void) => (e: MouseEvent) => {
  if (!e.nativeEvent.isTrusted) fermer()
}
