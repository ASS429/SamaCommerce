import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { Ecran } from '../sections/Accueil'
import NavigationBas from './NavigationBas'

const surNavigation = vi.fn()
const monter = (masquees: Ecran[] = []) => render(<NavigationBas ecran="accueil" peutVoir={(e) => !masquees.includes(e)} surNavigation={surNavigation} />)
const barre = () => [...document.querySelectorAll('.nav-barre button')].map((b) => b.textContent)

beforeEach(() => surNavigation.mockClear())
afterEach(cleanup)

describe('barre du bas', () => {
  it('montre les gestes de tous les jours, toujours avec leur mot', () => {
    monter()
    expect(barre()).toEqual(['Accueil', 'Chiffres', 'Vendre', 'Stock', 'Plus'])
  })

  it('remplace une section masquée, sans bouton mort ni doublon', () => {
    monter(['rapports', 'vente'])
    expect(barre()).toEqual(['Accueil', 'Crédits', 'Stock', 'Clients', 'Plus'])
  })

  it('« Plus » ouvre le menu, choisir une section le referme', () => {
    monter()
    const menu = document.querySelector('.nav-menu')!
    expect(menu.hasAttribute('inert')).toBe(true)
    fireEvent.click(screen.getByText('Plus'))
    expect(menu.hasAttribute('inert')).toBe(false)
    fireEvent.click(screen.getByText('Livraisons'))
    expect(surNavigation).toHaveBeenCalledWith('livraisons')
    expect(menu.hasAttribute('inert')).toBe(true)
  })
})
