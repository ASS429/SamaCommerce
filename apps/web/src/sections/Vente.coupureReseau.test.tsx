/* Coupure du réseau AU MILIEU d'un panier : aucun article compté deux fois.
 *
 * Défaut trouvé le 03/12/2026 : chaque article part dans un appel séparé. Si
 * le réseau coupait au 2e, TOUT le panier passait en file hors ligne, y compris
 * le 1er déjà enregistré, et la synchronisation le revendait. */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { api } from '../outils/api'
import { creerClientRequetes, CLES } from '../outils/requetes'
import { mettreEnFile } from '../outils/fileHorsLigne'
import Vente from './Vente'

vi.mock('../outils/fileHorsLigne', async (original) => ({
  ...(await original<typeof import('../outils/fileHorsLigne')>()),
  mettreEnFile: vi.fn(async () => {}),
}))
vi.mock('../outils/celebrer', () => ({ pluieDeConfettis: () => {} }))
vi.mock('../outils/envolVersPanier', () => ({ envolVersPanier: () => {} })) // animations absentes de jsdom

afterEach(() => vi.clearAllMocks())

const produits = [
  { id: 1, nom: 'Sucre 1kg', stock: 20, prix_vente: 750, prix_achat: 600, categorie_id: null },
  { id: 2, nom: 'Huile 1L', stock: 10, prix_vente: 1500, prix_achat: 1200, categorie_id: null },
]

describe('Vendre — coupure du réseau au 2e article', () => {
  it('ne met en file que les articles non reçus, avec le même identifiant', async () => {
    const envois: Record<string, unknown>[] = []
    const client = creerClientRequetes()
    client.setQueryData(CLES.produits, produits)
    client.setQueryData(CLES.categories, [])
    api.defaults.adapter = async (requete) => {
      if (requete.method === 'post' && requete.url === '/ventes') {
        envois.push(JSON.parse(requete.data))
        if (envois.length === 2) throw Object.assign(new Error('réseau'), { response: undefined })
        return { data: { id: envois.length }, status: 201, statusText: '', headers: {}, config: requete }
      }
      const donnees = requete.url === '/produits' ? produits : []
      return { data: donnees, status: 200, statusText: '', headers: {}, config: requete }
    }
    render(<Vente />, { wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> })

    fireEvent.click(await screen.findByText('Sucre 1kg'))
    fireEvent.click(screen.getByText('Huile 1L'))
    fireEvent.click(screen.getByText(/ENCAISSER/))
    fireEvent.click(await screen.findByText('Espèces'))

    await waitFor(() => expect(mettreEnFile).toHaveBeenCalledTimes(1))
    expect(envois).toHaveLength(2)
    expect(envois[0].uuid_appareil).toBeTruthy()
    const enFile = vi.mocked(mettreEnFile).mock.calls[0][0]
    expect(enFile.produit_id).toBe(2)
    // Même identifiant que l'envoi perdu : si le serveur l'a reçu, il l'ignorera.
    expect(enFile.uuid_appareil).toBe(envois[1].uuid_appareil)
  })
})
