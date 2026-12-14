/* Le bouton « Retour » du téléphone : il ramène à l'accueil, il ne ferme pas
 * l'application, et il ferme d'abord la fenêtre ouverte. */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { useEcran } from './useEcran'

/** Ce que fait le téléphone quand on touche « Retour ». */
const retourDuTelephone = () => act(() => { window.history.back() })

beforeEach(() => { window.history.pushState(null, '') }) // une page neuve, posée sur l'historique du test précédent
afterEach(() => { cleanup(); document.body.innerHTML = '' })

describe('Retour du téléphone', () => {
  it('depuis une section, ramène à l’accueil en UNE fois, même après en avoir visité plusieurs', async () => {
    const { result } = renderHook(() => useEcran())
    expect(result.current[0]).toBe('accueil')
    const depart = window.history.length
    act(() => result.current[1]('vente'))
    act(() => result.current[1]('stock'))
    act(() => result.current[1]('credits'))
    expect(result.current[0]).toBe('credits')
    expect(window.history.length).toBe(depart + 1)
    retourDuTelephone()
    await waitFor(() => expect(result.current[0]).toBe('accueil'))
  })

  it('ferme la fenêtre ouverte et garde l’écran', async () => {
    const { result } = renderHook(() => useEcran())
    act(() => result.current[1]('vente'))
    const fermer = vi.fn()
    document.body.innerHTML = '<div class="fenetre-calque"></div>'
    document.querySelector('.fenetre-calque')!.addEventListener('click', fermer)
    retourDuTelephone()
    await waitFor(() => expect(fermer).toHaveBeenCalledOnce())
    expect(result.current[0]).toBe('vente')
    document.body.innerHTML = ''
    retourDuTelephone()
    await waitFor(() => expect(result.current[0]).toBe('accueil'))
  })

  it('la flèche ← ne laisse pas d’accueil en double derrière elle', async () => {
    const { result } = renderHook(() => useEcran())
    act(() => result.current[1]('stock'))
    act(() => result.current[1]('accueil'))
    expect(result.current[0]).toBe('accueil')
    await waitFor(() => expect(window.history.state?.ecran).toBeUndefined())
  })
})
