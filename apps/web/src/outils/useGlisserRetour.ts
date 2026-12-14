import { useRef, type TouchEvent } from 'react'
import { vibration } from './vibrations'

/* Glisser la page vers la droite, de n'importe où, ramène à l'accueil. La page
 * suit le doigt et découvre la maison : on voit où l'on va avant de lâcher.
 *
 * Ce n'est qu'un raccourci : la flèche ← et la barre du bas restent là. */
const SEUIL = 96 // px, ou un coup de doigt franc
const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Le doigt est-il posé sur quelque chose qui a déjà son propre geste horizontal ? */
function gesteReserve(cible: HTMLElement, limite: HTMLElement): boolean {
  // Une case qu'on est en train de remplir garde son geste (déplacer le curseur) ; les autres laissent passer.
  if (cible.closest('input:focus, textarea:focus, input[type=range], canvas, .fenetre-calque')) return true
  for (let n: HTMLElement | null = cible; n && n !== limite; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true
  }
  return false
}

export function useGlisserRetour(actif: boolean, surRetour: () => void) {
  const indice = useRef<HTMLDivElement>(null)
  const geste = useRef<{ x: number; y: number; t: number; dx: number; franc: boolean } | null>(null)

  const page = (e: TouchEvent) => e.currentTarget.querySelector<HTMLElement>('.page-section')
  const montrer = (progres: number) => {
    const i = indice.current
    if (!i) return
    i.style.opacity = String(Math.min(1, progres * 1.4))
    i.style.transform = `translateY(-50%) scale(${(0.6 + 0.4 * Math.min(1, progres)).toFixed(3)})`
    i.classList.toggle('pret', progres >= 1)
  }

  const surDebut = (e: TouchEvent<HTMLElement>) => {
    geste.current = null
    if (!actif || e.touches.length !== 1 || gesteReserve(e.target as HTMLElement, e.currentTarget)) return
    geste.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, dx: 0, franc: false }
  }

  /** Rend `true` quand le geste est à nous : les autres gestes doivent alors se taire. */
  const surMouvement = (e: TouchEvent<HTMLElement>): boolean => {
    const g = geste.current
    if (!g) return false
    const dx = e.touches[0].clientX - g.x
    const dy = Math.abs(e.touches[0].clientY - g.y)
    if (!g.franc) {
      if (Math.max(Math.abs(dx), dy) < 12) return false
      if (dx < dy * 1.8) { geste.current = null; return false } // défilement, ou glissé vers la gauche
      g.franc = true
    }
    if (g.dx < SEUIL && dx >= SEUIL) vibration.toucher()
    g.dx = Math.max(0, dx)
    montrer(g.dx / SEUIL)
    const p = page(e)
    if (p && !mouvementReduit()) p.style.transform = `translate3d(${g.dx}px, 0, 0)`
    return true
  }

  const surFin = (e: TouchEvent<HTMLElement>) => {
    const g = geste.current
    geste.current = null
    if (!g?.franc) return
    const p = page(e)
    const valide = e.type === 'touchend' && (g.dx >= SEUIL || (g.dx > 48 && g.dx / Math.max(e.timeStamp - g.t, 1) > 0.6))
    const finir = () => { montrer(0); if (valide) surRetour(); else if (p) p.style.transform = '' }
    if (!p?.animate || mouvementReduit()) return finir()
    // `transform` est retiré à la fin : gardé, il décentrerait les fenêtres en position fixe.
    p.animate([{ transform: `translate3d(${g.dx}px, 0, 0)` }, { transform: valide ? 'translate3d(100%, 0, 0)' : 'none' }],
      { duration: valide ? 170 : 260, easing: valide ? 'cubic-bezier(.3, 0, .8, .4)' : 'cubic-bezier(.34, 1.4, .5, 1)' }).onfinish = finir
    if (!valide) montrer(0)
  }

  return { indice, surDebut, surMouvement, surFin }
}
