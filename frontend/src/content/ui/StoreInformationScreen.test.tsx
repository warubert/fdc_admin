// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  UnsavedChangesContext,
  type UnsavedChangesContextValue,
} from '../../identity/ui/unsavedChangesContext'
import {
  contentFail,
  contentImage,
  contentOk,
  createFakeContentGateway,
  storeInformation,
  storeInformationView,
} from '../application/testing/fakeContentGateway'
import { StoreInformationScreen } from './StoreInformationScreen'
import { READ, READ_MANAGE, renderContent, switchStore } from './testing/renderContent'

afterEach(cleanup)

const saved = storeInformationView({ draft: storeInformation() })

async function show(view = saved, permissions = READ_MANAGE) {
  const contentGateway = createFakeContentGateway()
  contentGateway.respond('getStoreInformation', contentOk(view))
  const rendered = await renderContent(<StoreInformationScreen />, {
    contentGateway,
    permissions,
  })
  return rendered
}

const name = () => screen.findByRole('textbox', { name: 'Nome de exibição' })
const published = () => within(screen.getByRole('region', { name: 'Publicado' }))

describe('StoreInformationScreen', () => {
  it('carrega, e erro tem "Tentar de novo"', async () => {
    const contentGateway = createFakeContentGateway()
    contentGateway.respond('getStoreInformation', contentFail('unavailable'))
    const { user } = await renderContent(<StoreInformationScreen />, { contentGateway })
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente de novo em instantes.',
    )
    contentGateway.respond('getStoreInformation', contentOk(saved))
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await name()).toHaveProperty('value', 'Loja Alfa')
  })

  it('sem rascunho: formulário vazio, "Nunca publicado." e logo indisponível', async () => {
    await show(storeInformationView())
    expect(await name()).toHaveProperty('value', '')
    expect(published().getByText('Nunca publicado.')).toBeTruthy()
    expect(screen.getByText('Salve o rascunho antes de enviar o logo.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Publicar' })).toBeNull()
  })

  it('aponta os erros no campo sem enviar', async () => {
    const { user, contentGateway } = await show()
    fireEvent.change(await screen.findByRole('textbox', { name: 'Instagram' }), {
      target: { value: 'http://x' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'UF' }), { target: { value: 'PER' } })
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(screen.getByText('O link deve começar com https://.')).toBeTruthy()
    expect(screen.getByText('Informe a UF com 2 letras.')).toBeTruthy()
    expect(contentGateway.calls.saveStoreInformation).toHaveLength(0)
  })

  it('salva o corpo inteiro, avisa das alterações e publica', async () => {
    const before = storeInformationView({
      draft: storeInformation(),
      published: storeInformation(),
      publishedAt: 1_798_511_878,
    })
    const { user, contentGateway } = await show(before)
    const after = { ...before, draft: storeInformation({ description: 'Nova' }) }
    contentGateway.respond('saveStoreInformation', contentOk(after))
    contentGateway.respond(
      'publishStoreInformation',
      contentOk({ ...after, published: after.draft }),
    )
    fireEvent.change(await screen.findByRole('textbox', { name: 'Descrição' }), {
      target: { value: 'Nova' },
    })
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(contentGateway.calls.saveStoreInformation[0][0]).toMatchObject({
      displayName: 'Loja Alfa',
      description: 'Nova',
      contactEmail: 'contato@example.test',
    })
    expect(await screen.findByText('Alterações não publicadas')).toBeTruthy()
    expect(published().getByText('Roupas')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Publicar alterações' }))
    await waitFor(() => expect(screen.queryByText('Alterações não publicadas')).toBeNull())
    expect(published().getByText('Nova')).toBeTruthy()
  })

  it('editar outro campo preserva a razão social e o CNPJ', async () => {
    const draft = storeInformation({ legalName: 'Alfa Ltda', cnpj: '11222333000181' })
    const view = storeInformationView({ draft, published: draft, publishedAt: 1_798_511_878 })
    const { user, contentGateway } = await show(view)
    contentGateway.respond('saveStoreInformation', contentOk(view))
    fireEvent.change(await name(), { target: { value: 'Outra' } })
    expect(screen.getByRole('textbox', { name: 'Razão social' })).toHaveProperty(
      'value',
      'Alfa Ltda',
    )
    expect(screen.getByRole('textbox', { name: 'CNPJ' })).toHaveProperty(
      'value',
      '11.222.333/0001-81',
    )
    expect(published().getByText('Alfa Ltda')).toBeTruthy()
    expect(published().getByText('11.222.333/0001-81')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(contentGateway.calls.saveStoreInformation[0][0]).toMatchObject({
      displayName: 'Outra',
      legalName: 'Alfa Ltda',
      cnpj: '11222333000181',
    })
  })

  describe('faixa de aviso', () => {
    const announcement = { text: 'Frete grátis', targetUrl: '/paginas/frete' }
    const withStrip = storeInformationView({ draft: storeInformation({ announcement }) })
    const text = () => screen.findByRole('textbox', { name: 'Texto da faixa' })
    const link = () => screen.getByRole('textbox', { name: 'Link da faixa (opcional)' })
    const type = (field: HTMLElement, value: string) =>
      fireEvent.change(field, { target: { value } })
    const save = () => screen.getByRole('button', { name: 'Salvar rascunho' })

    it('editar outro campo a reenvia sem mudança', async () => {
      const { user, contentGateway } = await show(withStrip)
      expect(await text()).toHaveProperty('value', 'Frete grátis')
      expect(link()).toHaveProperty('value', '/paginas/frete')
      type(await name(), 'Outra')
      await user.click(save())
      expect(contentGateway.calls.saveStoreInformation[0][0]).toMatchObject({
        displayName: 'Outra',
        announcement,
      })
    })

    it('limpar os dois campos envia null', async () => {
      const { user, contentGateway } = await show(withStrip)
      type(await text(), '')
      type(link(), '')
      await user.click(save())
      expect(contentGateway.calls.saveStoreInformation[0][0]).toHaveProperty('announcement', null)
    })

    it.each([
      ['a'.repeat(121), '', 'Use no máximo 120 caracteres.'],
      ['Aviso', '//x', 'Use um endereço https:// ou um caminho começando com uma única /.'],
      ['', '/paginas/frete', 'Informe o texto da faixa ou apague o link.'],
    ])('recusa na tela o texto "%s" com o link "%s"', async (value, url, message) => {
      const { user, contentGateway } = await show()
      type(await text(), value)
      type(link(), url)
      await user.click(save())
      expect(screen.getByText(message)).toBeTruthy()
      expect(contentGateway.calls.saveStoreInformation).toHaveLength(0)
    })

    it('avisa que o texto é livre e que a publicação leva o rascunho inteiro', async () => {
      await show()
      await text()
      const group = within(screen.getByRole('group', { name: 'Faixa de aviso' }))
      expect(group.getByText(/não confere se o valor citado é o das regras de frete/)).toBeTruthy()
      expect(group.getByText(/publica também o que mais estiver no rascunho/)).toBeTruthy()
    })

    it('auditor vê a faixa', async () => {
      await show(withStrip, READ)
      expect(await screen.findByText('Frete grátis')).toBeTruthy()
      expect(screen.getByText('/paginas/frete')).toBeTruthy()
    })
  })

  it('CNPJ inválido é apontado no campo e não é enviado', async () => {
    const { user, contentGateway } = await show()
    fireEvent.change(await screen.findByRole('textbox', { name: 'CNPJ' }), {
      target: { value: '11.222.333/0001-80' },
    })
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect(screen.getByText('CNPJ inválido.')).toBeTruthy()
    expect(contentGateway.calls.saveStoreInformation).toHaveLength(0)
  })

  it('422 do servidor mantém o digitado', async () => {
    const { user, contentGateway } = await show()
    contentGateway.respond('saveStoreInformation', contentFail('validation'))
    fireEvent.change(await name(), { target: { value: 'Digitado' } })
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'O servidor recusou os dados. Revise os campos.',
    )
    expect(await name()).toHaveProperty('value', 'Digitado')
  })

  it('mostra a data do logo publicado', async () => {
    const info = storeInformation({ logo: contentImage() })
    await show(storeInformationView({ draft: info, published: info, publishedAt: 1_798_511_878 }))
    await name()
    expect(published().getByText('Enviado em 28/12/2026, 23:37')).toBeTruthy()
  })

  it('auditor só lê', async () => {
    await show(saved, READ)
    expect(await screen.findByText('Loja Alfa')).toBeTruthy()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('sem leitura não consulta', async () => {
    const contentGateway = createFakeContentGateway()
    await renderContent(<StoreInformationScreen />, { contentGateway, permissions: [] })
    expect(screen.getByText('Você não tem permissão para acessar esta área.')).toBeTruthy()
    expect(contentGateway.calls.getStoreInformation).toHaveLength(0)
  })

  it('marca alterações não salvas e descarta na troca de loja', async () => {
    const setDirty = vi.fn()
    const context: UnsavedChangesContextValue = {
      setDirty,
      isDirty: () => false,
      confirmDiscard: () => Promise.resolve(true),
    }
    const contentGateway = createFakeContentGateway()
    contentGateway.respond('getStoreInformation', contentOk(saved))
    const { store } = await renderContent(
      <UnsavedChangesContext.Provider value={context}>
        <StoreInformationScreen />
      </UnsavedChangesContext.Provider>,
      { contentGateway },
    )
    fireEvent.change(await name(), { target: { value: 'Digitado' } })
    expect(setDirty).toHaveBeenLastCalledWith(expect.any(String), true)
    contentGateway.respond('getStoreInformation', contentOk(storeInformationView()))
    await switchStore(store)
    await waitFor(async () => expect(await name()).toHaveProperty('value', ''))
    expect(screen.queryByDisplayValue('Digitado')).toBeNull()
  })
})
