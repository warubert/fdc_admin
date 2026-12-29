import { describe, expect, it } from 'vitest'
import { banner, bannerWithImage, contentImage } from '../application/testing/fakeContentGateway'
import {
  bannerDraftFrom,
  emptyBannerDraft,
  hasUnpublishedBannerChanges,
  toBannerInput,
  validateBannerDraft,
  type BannerDraft,
} from './banner'

const valid: BannerDraft = {
  placement: 'home_hero',
  sortOrder: '0',
  title: 'T',
  subtitle: '',
  targetUrl: '',
}
const long = (size: number) => 'a'.repeat(size)
const ORDER = 'A ordem deve ser um inteiro de 0 a 1000.'
const TARGET = 'Use um endereço https:// ou um caminho começando com uma única /.'

describe('banner', () => {
  it('rascunho inicial e cópia do banner', () => {
    expect(emptyBannerDraft()).toEqual({ ...valid, title: '' })
    expect(bannerDraftFrom(banner({ sortOrder: 7 })).sortOrder).toBe('7')
    expect(validateBannerDraft(valid)).toEqual({})
  })

  it.each(['', 'https://exemplo.com/x', '/colecoes/verao', '/'])('aceita o destino "%s"', (url) => {
    expect(validateBannerDraft({ ...valid, targetUrl: url })).toEqual({})
  })

  it.each(['//x', 'http://x.com', 'www.x.com', 'colecoes', `/${long(2048)}`])(
    'recusa o destino "%s"',
    (url) => {
      expect(validateBannerDraft({ ...valid, targetUrl: url })).toEqual({ targetUrl: TARGET })
    },
  )

  it.each(['', '-1', '1001', '1.5', 'x'])('recusa a ordem "%s"', (sortOrder) => {
    expect(validateBannerDraft({ ...valid, sortOrder })).toEqual({ sortOrder: ORDER })
  })

  it('limita título e subtítulo', () => {
    expect(validateBannerDraft({ ...valid, title: ' ' })).toEqual({ title: 'Informe o título.' })
    expect(validateBannerDraft({ ...valid, title: long(121) })).toEqual({
      title: 'Use no máximo 120 caracteres.',
    })
    expect(validateBannerDraft({ ...valid, subtitle: long(501) })).toEqual({
      subtitle: 'Use no máximo 500 caracteres.',
    })
  })

  it('monta a entrada', () => {
    expect(toBannerInput({ ...valid, sortOrder: '10', subtitle: ' ' })).toEqual({
      placement: 'home_hero',
      sortOrder: 10,
      title: 'T',
      subtitle: null,
      targetUrl: null,
    })
  })

  it('compara a imagem pelo id', () => {
    const published = bannerWithImage().draft
    expect(hasUnpublishedBannerChanges(bannerWithImage({ published }))).toBe(false)
    expect(
      hasUnpublishedBannerChanges(
        bannerWithImage({ published: { ...published, image: contentImage({ id: 'old' }) } }),
      ),
    ).toBe(true)
  })
})
