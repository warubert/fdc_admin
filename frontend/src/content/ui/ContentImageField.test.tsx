// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { contentImage } from '../application/testing/fakeContentGateway'
import { ContentImageField, type ContentImageFieldProps } from './ContentImageField'
import { renderContent } from './testing/renderContent'

afterEach(cleanup)

const file = (type: string, size = 10) => {
  const blob = new File(['x'], 'foto', { type })
  Object.defineProperty(blob, 'size', { value: size })
  return blob
}

async function show(props: Partial<ContentImageFieldProps> = {}) {
  let next = 0
  const objectUrls = { create: vi.fn(() => `blob:${++next}`), revoke: vi.fn() }
  const onUpload = vi.fn().mockResolvedValue(null)
  const onRemove = vi.fn().mockResolvedValue(null)
  const element = (overrides: Partial<ContentImageFieldProps>) => (
    <ContentImageField
      title="Imagem"
      alt="Imagem do banner"
      source={{ owner: 'banner', id: 'b1' }}
      image={contentImage()}
      canManage
      onUpload={onUpload}
      onRemove={onRemove}
      {...props}
      {...overrides}
    />
  )
  const rendered = await renderContent(element({}), { deps: { objectUrls } })
  return { ...rendered, element, objectUrls, onUpload, onRemove }
}

const input = () => screen.getByLabelText(/(Enviar|Trocar) imagem/)

describe('ContentImageField', () => {
  it('mostra a prévia baixada e revoga a URL ao trocar e ao sair', async () => {
    const { rerender, unmount, element, objectUrls } = await show()
    expect((await screen.findByRole('img', { name: 'Imagem do banner' })).getAttribute('src')).toBe(
      'blob:1',
    )
    rerender(element({ image: contentImage({ id: 'image-2' }) }))
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Imagem do banner' }).getAttribute('src')).toBe(
        'blob:2',
      ),
    )
    expect(objectUrls.revoke).toHaveBeenCalledWith('blob:1')
    unmount()
    expect(objectUrls.revoke).toHaveBeenCalledWith('blob:2')
  })

  it.each([
    [file('image/gif'), 'Use uma imagem JPEG, PNG ou WebP.'],
    [file('image/png', 5_242_881), 'A imagem deve ter no máximo 5 MB.'],
  ])('recusa antes do envio', async (chosen, message) => {
    const { onUpload } = await show()
    fireEvent.change(input(), { target: { files: [chosen] } })
    expect(screen.getByRole('alert').textContent).toBe(message)
    expect(onUpload).not.toHaveBeenCalled()
  })

  it.each([
    ['photo_too_large', 'A imagem deve ter no máximo 5 MB.'],
    ['unsupported_photo_type', 'Use uma imagem JPEG, PNG ou WebP.'],
  ] as const)('mostra a recusa %s do servidor', async (reason, message) => {
    const { onUpload } = await show()
    onUpload.mockResolvedValue({ kind: 'validation', reason })
    fireEvent.change(input(), { target: { files: [file('image/png')] } })
    expect((await screen.findByRole('alert')).textContent).toBe(message)
  })

  it('remover pede confirmação', async () => {
    const { user, onRemove } = await show()
    await user.click(screen.getByRole('button', { name: 'Remover imagem' }))
    expect(onRemove).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Remover' }))
    expect(onRemove).toHaveBeenCalledOnce()
  })

  it('sem permissão, só a prévia', async () => {
    await show({ canManage: false })
    expect(await screen.findByRole('img')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByLabelText(/imagem$/, { selector: 'input' })).toBeNull()
  })
})
