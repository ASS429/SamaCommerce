import { useRef, type PointerEvent } from 'react'

/* Deux cartes empilées qu'on échange : en touchant l'onglet de celle de
 * derrière, ou en poussant celle de devant du doigt. La carte suit le doigt, part
 * sur le côté, puis se range dessous.
 *
 * L'état (`devant`) change tout de suite et la feuille de style connaît les deux
 * poses : l'animation ne fait que relier l'ancienne à la nouvelle. Si elle est
 * coupée (mouvement réduit, onglet caché), l'écran est déjà juste. */

const POSE_ARRIERE = 'translate3d(7px, -7px, 0) rotate(1.6deg)' // = .carte-paquet.derriere
const DUREE = 460
const COURBE = 'cubic-bezier(.65, 0, .2, 1)'
const SEUIL = 84 // px, ou un coup de doigt rapide

const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function usePaquetCartes(surEchange: () => void) {
  const paquet = useRef<HTMLDivElement>(null)
  const geste = useRef<{ x: number; y: number; t: number; dx: number; actif: boolean; id: number } | null>(null)
  const occupe = useRef(false)

  const cartes = () => ({
    devant: paquet.current?.querySelector<HTMLElement>('.carte-paquet.devant'),
    derriere: paquet.current?.querySelector<HTMLElement>('.carte-paquet.derriere'),
  })

  const echanger = (dx = 0) => {
    if (occupe.current) return
    const { devant, derriere } = cartes()
    surEchange()
    if (!devant?.animate || !derriere || mouvementReduit()) { if (devant) devant.style.transform = ''; return }
    occupe.current = true
    const sens = dx > 0 ? 1 : -1
    const depart = devant.style.transform || 'none'
    devant.style.transform = ''
    devant.animate([
      { transform: depart, zIndex: 3 },
      { transform: `translate3d(${sens * 58}%, -3%, 0) rotate(${sens * 7}deg)`, zIndex: 3, offset: .48 },
      { transform: `translate3d(${sens * 56}%, -3%, 0) rotate(${sens * 7}deg)`, zIndex: 1, offset: .49 },
      { transform: POSE_ARRIERE, zIndex: 1 },
    ], { duration: DUREE, easing: COURBE }).onfinish = () => { occupe.current = false }
    derriere.animate([
      { transform: POSE_ARRIERE },
      { transform: 'translate3d(0, -10px, 0) rotate(0deg) scale(1.012)', offset: .7 },
      { transform: 'none' },
    ], { duration: DUREE, easing: COURBE })
  }

  const surAppui = (e: PointerEvent<HTMLElement>) => {
    // Un champ garde son geste à lui (placer le curseur, sélectionner).
    if (occupe.current || !e.isPrimary || e.button !== 0 || (e.target as HTMLElement).closest('input, button, a')) return
    geste.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, actif: false, id: e.pointerId }
  }
  const surGlisse = (e: PointerEvent<HTMLElement>) => {
    const g = geste.current
    if (!g || e.pointerId !== g.id) return
    g.dx = e.clientX - g.x
    if (!g.actif) {
      if (Math.abs(g.dx) < 10 || Math.abs(g.dx) < Math.abs(e.clientY - g.y)) return
      g.actif = true
      e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    if (!mouvementReduit()) e.currentTarget.style.transform = `translate3d(${g.dx}px, ${-Math.abs(g.dx) * .05}px, 0) rotate(${g.dx * .025}deg)`
  }
  const surRelache = (e: PointerEvent<HTMLElement>) => {
    const g = geste.current
    geste.current = null
    if (!g?.actif) return
    const vitesse = Math.abs(g.dx) / Math.max(e.timeStamp - g.t, 1)
    if (e.type === 'pointerup' && (Math.abs(g.dx) > SEUIL || vitesse > .5)) return echanger(g.dx)
    // Pas assez loin : la carte revient en place, comme sur un ressort.
    const carte = e.currentTarget
    const depart = carte.style.transform
    carte.style.transform = ''
    carte.animate?.([{ transform: depart }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.34, 1.4, .5, 1)' })
  }

  return { paquet, echanger, gestes: { onPointerDown: surAppui, onPointerMove: surGlisse, onPointerUp: surRelache, onPointerCancel: surRelache } }
}
