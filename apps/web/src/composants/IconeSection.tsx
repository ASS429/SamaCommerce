import type { Ecran } from '../sections/Accueil'

/* Une section = UNE image, la même partout (barre du bas, menu, tuiles, titres,
 * colonne de l'ordinateur). Pour qui lit peu, l'image EST le nom : « Clients » et
 * « Paramètres » partageaient la même silhouette, « Vendre » en changeait d'un
 * écran à l'autre. Images calculées par illustrations/icones.py. */
const IMAGES = import.meta.glob<string>('../assets/sections/*.webp', { eager: true, query: '?url', import: 'default' })

export default function IconeSection({ ecran, taille = 28 }: { ecran: Ecran | 'plus'; taille?: number }) {
  const nom = ecran === 'toutes-boutiques' ? 'boutiques' : ecran
  return <img className="icone-section" src={IMAGES[`../assets/sections/section-${nom}.webp`]} width={taille} height={taille} alt="" aria-hidden="true" draggable={false} />
}
