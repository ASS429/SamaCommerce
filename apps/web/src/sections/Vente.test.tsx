/* L'écran Vendre, vu du comptoir : toucher deux fois « Espèces » sur un réseau
 * lent n'enregistre pas deux ventes, la monnaie est calculée, et ce qu'on a
 * choisi se voit sur le produit lui-même. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { api } from '../outils/api'
import { creerClientRequetes, CLES } from '../outils/requetes'
import Vente from './Vente'

vi.mock('../outils/celebrer', () => ({ pluieDeConfettis: () => {} }))
vi.mock('../outils/envolVersPanier', () => ({ envolVersPanier: () => {} }))

const produits = [
  { id: 1, nom: 'Sucre 1kg', stock: 20, prix_vente: 750, prix_achat: 600, categorie_id: null },
  { id: 2, nom: 'Huile 1L', stock: 2, prix_vente: 1500, prix_achat: 1200, categorie_id: null },
]
let envois: Record<string, unknown>[]
let repondre: () => void

beforeEach(() => {
  envois = []
  const client = creerClientRequetes()
  client.setQueryData(CLES.produits, produits)
  client.setQueryData(CLES.categories, [])
  api.defaults.adapter = async (requete) => {
    const reponse = (data: unknown, status = 200) => ({ data, status, statusText: '', headers: {}, config: requete })
    if (requete.method === 'post' && requete.url === '/ventes') {
      envois.push(JSON.parse(requete.data))
      await new Promise<void>((suite) => { repondre = suite }) // réseau lent : c'est le test qui décide quand le serveur répond
      return reponse({ id: envois.length }, 201)
    }
    return reponse(requete.url === '/produits' ? produits : [])
  }
  render(<Vente />, { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> })
})
afterEach(cleanup)

const ajouter = async (nom: string) => fireEvent.click(await screen.findByText(nom))

describe('Vendre', () => {
  it('toucher deux fois « Espèces » n’enregistre qu’UNE vente', async () => {
    await ajouter('Sucre 1kg')
    fireEvent.click(screen.getByText(/ENCAISSER/))
    const especes = await screen.findByText('Espèces')
    fireEvent.click(especes); fireEvent.click(especes)
    await waitFor(() => expect(envois.length).toBeGreaterThan(0))
    expect(envois).toHaveLength(1)
    // Pendant l'attente, aucun autre moyen de paiement n'est touchable.
    expect((screen.getByText('Wave').closest('button') as HTMLButtonElement).disabled).toBe(true)
    repondre()
    await screen.findByText('Vendu')
  })

  it('toucher le billet reçu donne la monnaie à rendre', async () => {
    await ajouter('Sucre 1kg'); await ajouter('Sucre 1kg')
    fireEvent.click(screen.getByText(/ENCAISSER/))
    fireEvent.click(await screen.findByText('Espèces'))
    await waitFor(() => expect(envois).toHaveLength(1))
    repondre()
    fireEvent.click(await screen.findByText(/^2.000$/)) // 1 500 F à payer
    expect(screen.getByText(/À rendre/).textContent).toMatch(/500 F/)
    // La vente suivante efface tout : rien à fermer.
    await ajouter('Huile 1L')
    expect(screen.queryByText(/À rendre/)).toBeNull()
    fireEvent.click(screen.getByLabelText('Enlever Huile 1L')) // le panier survit à l'écran, donc au test suivant
  })

  it('le produit montre combien on en a pris, et le « − » en enlève un', async () => {
    await ajouter('Sucre 1kg'); await ajouter('Sucre 1kg')
    const carte = screen.getByText('Sucre 1kg').closest('.vente-carte')!
    expect(carte.querySelector('.v-quantite')!.textContent).toMatch(/^2/)
    fireEvent.click(screen.getByLabelText('Enlever Sucre 1kg'))
    expect(carte.querySelector('.v-quantite')!.textContent).toMatch(/^1/)
    fireEvent.click(screen.getByLabelText('Enlever Sucre 1kg'))
    expect(carte.querySelector('.v-quantite')).toBeNull()
    expect(screen.queryByText(/ENCAISSER/)).toBeNull() // panier vide : la barre s'en va
  })

  it('prévient avant d’encaisser quand on dépasse le stock', async () => {
    for (let i = 0; i < 3; i++) await ajouter('Huile 1L') // 2 en stock
    fireEvent.click(screen.getByLabelText(/Voir le panier/))
    expect(screen.getByText(/Il en reste seulement 2/)).toBeTruthy()
  })
})
