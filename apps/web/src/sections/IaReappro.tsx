import IconeSection from '../composants/IconeSection'
import { useEffect, useState } from 'react'
import { BrainCircuit, Clock, Info, Radar, Ruler, ShoppingBag, TrendingUp } from 'lucide-react'
import { Ia, type ElementReappro } from '../outils/api'
import { ListeSquelette } from '../composants/Squelette'
import EtatVide from '../composants/EtatVide'
import { iconeProduit, fondProduit } from '../outils/iconeProduit'
import type { Ecran } from './Accueil'
import ErreurChargement from '../composants/ErreurChargement'
import { useErreurChargement } from '../outils/erreursChargement'

// « 1,4 pièce », « 18,4 », « 25 pièces » : virgule française, une décimale au plus.
const nombre = (n: number) => Number(n).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
const quantite = (n: number, unite: string) => `${nombre(n)} ${unite === 'pièce' && n >= 2 ? 'pièces' : unite}`

/* Le délai avant rupture se lit à la couleur : rouge = cette semaine,
   orange = dans deux semaines, vert = tranquille. */
const urgence = (j: number | null) =>
  j === null ? { niveau: 'neutre', texte: 'Assez' }
    : j <= 0 ? { niveau: 'rouge', texte: 'Épuisé' }
      : { niveau: j <= 5 ? 'rouge' : j <= 14 ? 'ambre' : 'vert', texte: `${nombre(j)} jour${j >= 2 ? 's' : ''}` }

export default function IaReappro({ surNavigation }: { surNavigation?: (e: Ecran) => void }) {
  const [elements, definirElements] = useState<ElementReappro[]>([])
  const [chargement, definirChargement] = useState(true)
  const [balayage, definirBalayage] = useState(true) // Design 3.4 — balayage radar à l'ouverture
  const { erreur, surveiller, effacer } = useErreurChargement()

  const charger = () => { effacer(); surveiller(Ia.reappro().then(definirElements)).finally(() => definirChargement(false)) }
  useEffect(() => { charger() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const mouvementReduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const minuterie = setTimeout(() => definirBalayage(false), mouvementReduit ? 0 : 1500)
    return () => clearTimeout(minuterie)
  }, [])

  // Les urgences (rupture proche) remontent physiquement en tête de liste.
  const tries = [...elements].sort((a, b) => (a.jours_avant_rupture ?? 9999) - (b.jours_avant_rupture ?? 9999))
  const aCommander = elements.filter((e) => e.a_commander_affiche > 0)
  const methode = elements[0]?.methode
  const pret = !chargement && !balayage

  return (
    <>
      <div className="page-entete"><h2><IconeSection ecran="ia" taille={34} />Réappro IA</h2>
        {methode && (
          <span className="pastille-douce avec-icone" style={methode === 'modele' ? undefined : { background: 'var(--fond)', color: 'var(--attenue)' }}>
            {methode === 'modele' ? <BrainCircuit aria-hidden className="ia-cerveau-lueur" /> : <Ruler aria-hidden />}{methode === 'modele' ? 'Modèle IA' : 'Estimation'}
          </span>
        )}
      </div>

      {(balayage || chargement) && (
        <div className="ia-radar" aria-hidden="true">
          <span className="ia-radar-balayage" /><span className="ia-radar-balayage" /><span className="ia-radar-balayage" />
          <div className="ia-radar-libelle"><Radar className="ia-cerveau-lueur" />Je regarde vos ventes…</div>
        </div>
      )}

      {pret && !erreur && elements.length > 0 && (
        <p className="fiche-note" style={{ margin: '0 0 12px' }}>
          <Info aria-hidden />
          <span>D'après vos ventes, voici quand chaque produit sera fini et combien en racheter pour deux semaines. {aCommander.length > 0 ? <b>{aCommander.length} produit{aCommander.length > 1 ? 's' : ''} à racheter.</b> : 'Rien d’urgent à racheter.'}</span>
        </p>
      )}

      {chargement && !balayage && <ListeSquelette nombre={5} />}
      {pret && erreur && <ErreurChargement erreur={erreur} surReessai={charger} />}
      {pret && !erreur && elements.length === 0 && <EtatVide ecran="ia" titre="Pas encore assez de ventes" aide="Vendez quelques jours avec l'application : je pourrai alors vous dire quoi racheter et quand." />}

      <div className="articles">
        {pret && tries.map((e) => {
          const u = urgence(e.jours_avant_rupture)
          const urgent = u.niveau === 'rouge'
          return (
            <div key={e.produit_id} className={`credit-fiche reappro-fiche ${u.niveau}${urgent ? ' ia-urgence-montee' : ''}`}>
              <div className="credit-haut" style={{ alignItems: 'center' }}>
                {/* Le pictogramme du produit, identique au stock et à la caisse :
                    on repère « le riz » sans lire la ligne. */}
                <span className="produit-icone reappro-picto" style={{ background: fondProduit(e.nom) }} aria-hidden="true">{iconeProduit(e.nom)}</span>
                <span className="credit-identite">
                  <b>{e.nom}</b>
                  <span>Il reste {quantite(e.stock_affiche, e.libelle_affichage)}</span>
                </span>
                <span className={`reappro-delai ${u.niveau}`} aria-label={u.niveau === 'neutre' ? 'Stock suffisant' : `Fini dans ${u.texte}`}><Clock aria-hidden />{u.texte}</span>
              </div>
              <div className="boutique-chiffres">
                <span><TrendingUp aria-hidden />Vous en vendez <b>{quantite(e.moyenne_jour_affichee, e.libelle_affichage)}</b> par jour</span>
              </div>
              {e.a_commander_affiche > 0 && (
                <div className="reappro-commande">
                  <span>À racheter : <b>{quantite(e.a_commander_affiche, e.libelle_affichage)}</b></span>
                  {surNavigation && <button className="fa-bouton fa-aller" onClick={() => surNavigation('commandes')}><ShoppingBag aria-hidden />Commander</button>}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
