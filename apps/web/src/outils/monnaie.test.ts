import { describe, expect, it } from 'vitest'
import { sommesProbables } from './monnaie'

describe('sommes qu’un client donne', () => {
  it('propose les billets au-dessus du total, sans doublon, du plus petit au plus grand', () => {
    expect(sommesProbables(300)).toEqual([500, 1000, 2000, 5000, 10000])
    expect(sommesProbables(1450)).toEqual([1500, 2000, 5000, 10000])
    expect(sommesProbables(12300)).toEqual([12500, 13000, 14000, 15000, 20000])
  })
  it('le compte juste n’est pas proposé : il n’y a rien à rendre', () => {
    expect(sommesProbables(2000)).toEqual([5000, 10000])
    expect(sommesProbables(10000)).toEqual([])
    expect(sommesProbables(0)).toEqual([])
  })
})
