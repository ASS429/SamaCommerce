import { useState } from 'react'
import ouverte720 from '../assets/boutique-ouverte-720.webp'
import ouverte1080 from '../assets/boutique-ouverte-1080.webp'
import ouverte1440 from '../assets/boutique-ouverte-1440.webp'
import fermee720 from '../assets/boutique-fermee-720.webp'
import fermee1080 from '../assets/boutique-fermee-1080.webp'
import fermee1440 from '../assets/boutique-fermee-1440.webp'

/* La boutique de l'écran de connexion. Elle est modélisée en 3D (Blender,
 * illustrations/boutique.py) puis PHOTOGRAPHIÉE : un téléphone d'entrée de gamme
 * l'affiche aussi belle qu'un ordinateur, sans charger de moteur 3D.
 *
 * L'enseigne, elle, est vivante : le nom tapé par le commerçant s'y écrit lettre
 * à lettre. Les nombres viennent de reperes.json, produit avec les images. */

const LARGEUR = 1440
const HAUTEUR = 1022
/** Plan de l'enseigne dans l'image : origine en haut à gauche, pente du mur. */
const PLAN_ENSEIGNE = 'matrix(1 -0.0564 0 1 337.21 101.31)'
const ENSEIGNE = { l: 840, h: 178 }
const TAILLES = '(min-width: 900px) 56vw, 100vw'

export default function SceneBoutique({ enseigne }: { enseigne: string }) {
  const [prete, definirPrete] = useState(false)
  const nom = enseigne.length > 24 ? `${enseigne.slice(0, 23).trimEnd()}…` : enseigne
  // Un nom long rétrécit pour tenir sur le panneau (0,62 = largeur moyenne d'une lettre en Sora).
  const corps = Math.min(104, 750 / (Math.max(nom.length, 1) * 0.62))

  return (
    <div className={`scene-boutique ${prete ? 'est-ouverte' : ''}`}>
      <img className="scene-fermee" alt="" width={LARGEUR} height={HAUTEUR} sizes={TAILLES} fetchPriority="high"
        src={fermee1080} srcSet={`${fermee720} 720w, ${fermee1080} 1080w, ${fermee1440} 1440w`} />
      {/* Deux fois la même image : la première se découvre avec le rideau, la
          seconde allume la lumière sur le trottoir. */}
      {['scene-rideau', 'scene-lumiere'].map((classe) => (
        <img key={classe} className={classe} alt="" width={LARGEUR} height={HAUTEUR} sizes={TAILLES}
          src={ouverte1080} srcSet={`${ouverte720} 720w, ${ouverte1080} 1080w, ${ouverte1440} 1440w`}
          onLoad={() => definirPrete(true)} />
      ))}
      <svg className="scene-enseigne" viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} aria-hidden="true">
        <text transform={PLAN_ENSEIGNE} x={ENSEIGNE.l / 2} y={ENSEIGNE.h / 2}
          textAnchor="middle" dominantBaseline="central" fontSize={corps}>{nom}</text>
      </svg>
    </div>
  )
}
