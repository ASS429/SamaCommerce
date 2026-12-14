import { describe, expect, it } from 'vitest'
import { completerGmail, estEmail, estTelephone, grouperTelephone, normaliserIdentifiant } from './identifiant'

describe('identifiant de connexion', () => {
  it('ramène toutes les écritures d’un numéro à la même', () => {
    for (const s of ['771234567', '77 123 45 67', ' 77-123-45-67 ', '+221 77 123 45 67', '00221771234567']) {
      expect(normaliserIdentifiant(s)).toBe('771234567')
    }
  })
  it('ne touche ni aux e-mails, ni aux noms, ni à un code trop court', () => {
    expect(normaliserIdentifiant(' awa@exemple.sn ')).toBe('awa@exemple.sn')
    expect(normaliserIdentifiant('awa77')).toBe('awa77')
    expect(normaliserIdentifiant('1234')).toBe('1234')
  })
  it('reconnaît téléphone et e-mail', () => {
    expect(estTelephone('77 123 45 67')).toBe(true)
    expect(estTelephone('+221 77 123 45 67')).toBe(true)
    expect(estTelephone('+33 6 12 34 56 78')).toBe(true)
    for (const s of ['77 12', '77 123 45 6', '+221 77 123 45 6', '77 123 45 678']) expect(estTelephone(s)).toBe(false)
    expect(estEmail('awa@exemple.sn')).toBe(true)
    expect(estEmail('awa@')).toBe(false)
  })
  it('propose @gmail.com seulement quand il manque', () => {
    expect(completerGmail('awa')).toBe('awa@gmail.com')
    expect(completerGmail('awa.ndiaye77@gm')).toBe('awa.ndiaye77@gmail.com')
    for (const s of ['', '77 123', '@', 'awa@gmail.com', 'awa@yahoo.fr', 'awa ndiaye']) expect(completerGmail(s)).toBeNull()
  })
  it('groupe les chiffres sans abîmer une autre saisie', () => {
    expect(grouperTelephone('771234567')).toBe('77 123 45 67')
    expect(grouperTelephone('7712')).toBe('77 12')
    expect(grouperTelephone('+22177')).toBe('+22177')
    expect(grouperTelephone('awa@')).toBe('awa@')
  })
})
