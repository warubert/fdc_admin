import { describe, expect, it } from 'vitest'
import { contentImage, storeInformation } from '../application/testing/fakeContentGateway'
import { hasUnpublishedChanges } from './contentDiff'
import {
  draftFrom,
  emptyDraft,
  toStoreInformationInput,
  validateStoreInformationDraft,
  type StoreInformationDraft,
} from './storeInformation'

const valid = (overrides: Partial<StoreInformationDraft> = {}): StoreInformationDraft => ({
  ...emptyDraft(),
  displayName: 'Loja',
  ...overrides,
})
const errors = (overrides: Partial<StoreInformationDraft>) =>
  validateStoreInformationDraft(valid(overrides))
const ANNOUNCEMENT_TEXT_MISSING = 'Informe o texto da faixa ou apague o link.'
const TARGET = 'Use um endereço https:// ou um caminho começando com uma única /.'
const long = (size: number) => 'a'.repeat(size)

describe('rascunho das informações', () => {
  it('começa vazio e copia o rascunho salvo', () => {
    expect(Object.values(emptyDraft()).every((value) => value === '')).toBe(true)
    expect(draftFrom(null)).toEqual(emptyDraft())
    expect(draftFrom(storeInformation()).displayName).toBe('Loja Alfa')
  })

  it('aceita o mínimo válido', () => {
    expect(errors({})).toEqual({})
    expect(
      errors({
        city: 'Recife',
        state: 'pe',
        postalCode: '50000-000',
        contactPhone: '+55 (81) 9999-0000',
        contactEmail: 'a@b.com',
        instagramUrl: 'https://instagram.com/loja',
      }),
    ).toEqual({})
  })

  it.each(['11222333000181', '11.222.333/0001-81', '12.ABC.345/01DE-35', '12abc34501de35'])(
    'aceita o CNPJ %s',
    (cnpj) => {
      expect(errors({ cnpj })).toEqual({})
    },
  )

  it.each([
    '11222333000180',
    '11222333000191',
    '1122233300018',
    '112223330001811',
    '00000000000000',
    '12ABC34501DEA5',
    '11222333000181x',
    'ÇÇ222333000181',
  ])('recusa o CNPJ %s', (cnpj) => {
    expect(errors({ cnpj })).toEqual({ cnpj: 'CNPJ inválido.' })
  })

  it('mostra o CNPJ com pontuação e o envia sem ela', () => {
    const info = storeInformation({ legalName: 'Alfa Ltda', cnpj: '12ABC34501DE35' })
    expect(draftFrom(info)).toMatchObject({ legalName: 'Alfa Ltda', cnpj: '12.ABC.345/01DE-35' })
    expect(toStoreInformationInput(draftFrom(info))).toMatchObject({
      legalName: 'Alfa Ltda',
      cnpj: '12ABC34501DE35',
    })
    expect(toStoreInformationInput(valid({ cnpj: ' 12.abc.345/01de-35 ' })).cnpj).toBe(
      '12ABC34501DE35',
    )
    expect(toStoreInformationInput(valid())).toMatchObject({ legalName: null, cnpj: null })
  })

  it.each([
    ['displayName', { displayName: ' ' }, 'Informe o nome de exibição.'],
    ['displayName', { displayName: long(121) }, 'Use no máximo 120 caracteres.'],
    ['description', { description: long(501) }, 'Use no máximo 500 caracteres.'],
    ['legalName', { legalName: long(201) }, 'Use no máximo 200 caracteres.'],
    ['contactEmail', { contactEmail: 'sem-arroba' }, 'E-mail inválido.'],
    ['contactEmail', { contactEmail: `${long(250)}@b.com` }, 'Use no máximo 254 caracteres.'],
    ['contactPhone', { contactPhone: '123' }, 'Telefone inválido.'],
    ['state', { state: 'PER' }, 'Informe a UF com 2 letras.'],
    ['state', { city: 'Recife' }, 'Informe a UF junto com a cidade.'],
    ['city', { city: long(121), state: 'PE' }, 'Use no máximo 120 caracteres.'],
    ['postalCode', { postalCode: '1234' }, 'CEP inválido.'],
    ['street', { street: long(121) }, 'Use no máximo 120 caracteres.'],
    ['instagramUrl', { instagramUrl: 'http://x.com' }, 'O link deve começar com https://.'],
    ['youtubeUrl', { youtubeUrl: `https://${long(2048)}` }, 'Use no máximo 2048 caracteres.'],
    ['announcementText', { announcementText: long(121) }, 'Use no máximo 120 caracteres.'],
    ['announcementText', { announcementText: 'a\tb' }, 'Use só texto, em uma linha.'],
    ['announcementText', { announcementUrl: '/frete' }, ANNOUNCEMENT_TEXT_MISSING],
    ['announcementUrl', { announcementText: 'a', announcementUrl: '//x' }, TARGET],
    ['announcementUrl', { announcementText: 'a', announcementUrl: 'http://x.com' }, TARGET],
    ['announcementUrl', { announcementText: 'a', announcementUrl: `/${long(2048)}` }, TARGET],
    ['seoTitle', { seoTitle: long(71) }, 'Use no máximo 70 caracteres.'],
    ['seoDescription', { seoDescription: long(161) }, 'Use no máximo 160 caracteres.'],
  ] as const)('%s inválido', (field, overrides, message) => {
    expect(errors(overrides)).toEqual({ [field]: message })
  })

  it('monta o corpo aparado, com vazios nulos e sem logo', () => {
    const input = toStoreInformationInput(valid({ displayName: ' Loja ', description: '  ' }))
    expect(input.displayName).toBe('Loja')
    expect(input.description).toBeNull()
    expect(input.address).toBeNull()
    expect(input).not.toHaveProperty('logo')
    expect(toStoreInformationInput(valid({ city: 'Recife', state: 'pe' })).address).toMatchObject({
      city: 'Recife',
      state: 'PE',
      street: null,
    })
  })

  it.each(['', '/paginas/frete', 'https://exemplo.com/x'])(
    'aceita a faixa de 120 caracteres com o link "%s"',
    (announcementUrl) => {
      expect(errors({ announcementText: long(120), announcementUrl })).toEqual({})
    },
  )

  it('devolve a faixa lida, e texto e link vazios viram null', () => {
    const announcement = { text: 'Frete grátis', targetUrl: '/paginas/frete' }
    const draft = draftFrom(storeInformation({ announcement }))
    expect(draft).toMatchObject({
      announcementText: 'Frete grátis',
      announcementUrl: '/paginas/frete',
    })
    expect(toStoreInformationInput(draft).announcement).toEqual(announcement)
    expect(toStoreInformationInput({ ...draft, announcementUrl: ' ' }).announcement).toEqual({
      text: 'Frete grátis',
      targetUrl: null,
    })
    expect(
      toStoreInformationInput({ ...draft, announcementText: ' ', announcementUrl: '' }),
    ).toHaveProperty('announcement', null)
  })

  it('a mudança da faixa conta como alteração não publicada', () => {
    const draft = storeInformation({ announcement: { text: 'Aviso', targetUrl: null } })
    expect(hasUnpublishedChanges({ draft, published: storeInformation() })).toBe(true)
    expect(hasUnpublishedChanges({ draft, published: draft })).toBe(false)
  })

  it('compara rascunho e publicado, com o logo pelo id', () => {
    const view = (draft = storeInformation(), published: typeof draft | null = draft) => ({
      draft,
      published,
    })
    expect(hasUnpublishedChanges({ draft: null, published: null })).toBe(false)
    expect(hasUnpublishedChanges(view(storeInformation(), null))).toBe(true)
    expect(hasUnpublishedChanges(view())).toBe(false)
    expect(
      hasUnpublishedChanges(view(storeInformation({ description: 'x' }), storeInformation())),
    ).toBe(true)
    expect(
      hasUnpublishedChanges(view(storeInformation({ cnpj: '11222333000181' }), storeInformation())),
    ).toBe(true)
    expect(
      hasUnpublishedChanges(
        view(
          storeInformation({ logo: contentImage({ id: 'a' }) }),
          storeInformation({ logo: contentImage({ id: 'b' }) }),
        ),
      ),
    ).toBe(true)
    expect(
      hasUnpublishedChanges(
        view(
          storeInformation({ logo: contentImage({ sizeBytes: 1 }) }),
          storeInformation({ logo: contentImage({ sizeBytes: 2 }) }),
        ),
      ),
    ).toBe(false)
  })
})
