/* Sélecteur de photo des fiches.
 *
 * DEUX chemins, pas un seul. L'attribut `capture` d'un `<input type="file">`
 * n'est pas une préférence : sur téléphone il ouvre DIRECTEMENT l'appareil
 * photo et supprime l'accès à la galerie. Une seule entrée `capture` rendait
 * donc impossible de réutiliser une photo déjà prise — celle du fournisseur
 * reçue par WhatsApp, le logo enregistré, la photo faite hier.
 *   • la grande vignette (et « Importer ») ouvre le sélecteur du téléphone,
 *     qui propose lui-même galerie ET appareil photo ;
 *   • « Prendre une photo » va droit à l'appareil, pour le geste du comptoir.
 *
 * La photo est facultative — jamais bloquante.
 */

import { useRef, useState } from 'react'
import { Camera, Hourglass, Images, Trash2 } from 'lucide-react'
import { compresserPhoto, ErreurPhoto, MESSAGE_ILLISIBLE } from '../outils/photo'
import { signalerErreur } from '../outils/rapporteurErreurs'
import { bulle } from '../outils/bulles'
import Avatar from './Avatar'

export default function ChoixPhoto({ valeur, surChangement, icone, nom, libelle = 'Photo (facultatif)', taille = 84 }: {
  valeur: string | null
  surChangement: (photo: string | null) => void
  /** Pictogramme affiché tant qu'il n'y a pas de photo. */
  icone?: string
  nom?: string | null
  libelle?: string
  taille?: number
}) {
  /** Sans `capture` : le téléphone propose galerie ET appareil photo. */
  const libre = useRef<HTMLInputElement>(null)
  /** Avec `capture` : ouvre directement l'appareil photo. */
  const camera = useRef<HTMLInputElement>(null)
  const [occupe, definirOccupe] = useState(false)

  const choisir = async (fichier: File | undefined, champ: HTMLInputElement | null) => {
    if (!fichier) return
    definirOccupe(true)
    try {
      surChangement(await compresserPhoto(fichier))
      bulle('Photo ajoutée', 'succes')
    } catch (e) {
      const erreurPhoto = e instanceof ErreurPhoto
      // Message long (il dit quoi faire) : laissé à l'écran le temps de le lire.
      bulle(erreurPhoto ? e.message : MESSAGE_ILLISIBLE, 'erreur', { duree: 8000 })
      /* La cause EXACTE part au serveur. Le message « Photo illisible » masquait
         tout : ce défaut a duré des semaines sans qu'on sache pourquoi. Aucune
         donnée personnelle : ni l'image ni son nom, seulement son format. */
      if (!erreurPhoto || e.details.length) {
        signalerErreur({
          message: `Photo non lue : ${fichier.type || 'type inconnu'} · ${Math.round(fichier.size / 1024)} Ko`,
          pile: [
            ...(erreurPhoto ? e.details : [String((e as Error)?.stack || e)]),
            `extension : ${(fichier.name.split('.').pop() || '').toLowerCase()}`,
            `navigateur : ${navigator.userAgent}`,
          ].join('\n'),
          url: location.pathname,
          type: 'erreur',
        })
      }
    } finally {
      definirOccupe(false)
      if (champ) champ.value = '' // permet de reprendre le même fichier
    }
  }

  return (
    <div className="groupe-champ champ-photo">
      <label>{libelle}</label>
      <div className="choix-photo">
        <button type="button" className="choix-photo-bouton" onClick={() => libre.current?.click()} disabled={occupe}
          aria-label={valeur ? 'Changer la photo' : 'Ajouter une photo'}>
          {occupe
            ? <span className="choix-photo-occupe" style={{ width: taille, height: taille }}><Hourglass aria-hidden /></span>
            : valeur || icone
              ? <Avatar photo={valeur} icone={valeur ? undefined : icone} nom={nom} taille={taille} rayon={18} />
              : <span className="choix-photo-vide" style={{ width: taille, height: taille }}><Camera aria-hidden /></span>}
          <span className="choix-photo-pastille" aria-hidden="true"><Camera /></span>
        </button>
        <div className="choix-photo-cote">
          <button type="button" className="pastille-douce" onClick={() => camera.current?.click()} disabled={occupe}>
            <Camera aria-hidden />Prendre une photo
          </button>
          <button type="button" className="pastille-douce choix-photo-importer" onClick={() => libre.current?.click()} disabled={occupe}>
            <Images aria-hidden />Choisir dans le téléphone
          </button>
          {valeur && <button type="button" className="pastille-douce choix-photo-retirer" onClick={() => surChangement(null)}><Trash2 aria-hidden />Retirer</button>}
        </div>
      </div>
      <input ref={libre} type="file" accept="image/*" hidden data-testid="photo-importer"
        onChange={(e) => choisir(e.target.files?.[0], libre.current)} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden data-testid="photo-camera"
        onChange={(e) => choisir(e.target.files?.[0], camera.current)} />
    </div>
  )
}
