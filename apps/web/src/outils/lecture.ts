import { useEffect, useState } from 'react'

/* Lecture à voix haute par la voix FRANÇAISE du téléphone : rien à télécharger,
 * rien d'envoyé sur Internet. Sans voix française installée, le bouton ne
 * s'affiche pas (une voix anglaise lisant du français serait incompréhensible). */

const voixFrancaise = () =>
  'speechSynthesis' in window ? window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith('fr')) : undefined

/** Les voix arrivent parfois après le premier affichage : on écoute leur arrivée. */
export function useLecture() {
  const [voix, definirVoix] = useState(voixFrancaise)
  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const relire = () => definirVoix(voixFrancaise())
    window.speechSynthesis.addEventListener?.('voiceschanged', relire)
    const rappel = setTimeout(relire, 1200) // Safari ne prévient pas toujours
    return () => {
      clearTimeout(rappel)
      window.speechSynthesis.removeEventListener?.('voiceschanged', relire)
      window.speechSynthesis.cancel()
    }
  }, [])
  if (!voix) return null
  return (texte: string) => {
    window.speechSynthesis.cancel()
    const phrase = new SpeechSynthesisUtterance(texte)
    phrase.voice = voix
    phrase.lang = voix.lang
    phrase.rate = 0.9
    window.speechSynthesis.speak(phrase)
  }
}
