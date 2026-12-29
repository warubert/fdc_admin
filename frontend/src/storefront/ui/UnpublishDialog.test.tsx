// @vitest-environment jsdom
import { act, cleanup, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { deferred } from '../../identity/application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import {
  createFakeStorefrontGateway,
  PRODUCT_ID,
  publication,
  storefrontFail,
  storefrontOk,
} from '../application/testing/fakeStorefrontGateway'
import type { ProductPublication } from '../domain/publication'
import { renderStorefront } from './testing/renderStorefront'
import { UnpublishDialog } from './UnpublishDialog'

afterEach(cleanup)

const onDone = vi.fn()
const onRefused = vi.fn()

function Harness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      {open && (
        <UnpublishDialog
          productId={PRODUCT_ID}
          productName="Camiseta"
          onClose={() => setOpen(false)}
          onDone={onDone}
          onRefused={onRefused}
        />
      )}
    </>
  )
}

async function open(storefrontGateway = createFakeStorefrontGateway()) {
  onDone.mockReset()
  onRefused.mockReset()
  const rendered = await renderStorefront(<Harness />, { storefrontGateway })
  await rendered.user.click(screen.getByRole('button', { name: 'Abrir' }))
  return rendered
}

describe('UnpublishDialog', () => {
  it('avisa que o produto deixa de aparecer na loja pública', async () => {
    await open()
    const dialog = screen.getByRole('dialog', { name: 'Retirar da vitrine?' })
    expect(dialog.textContent).toContain(
      'Camiseta deixa de aparecer na loja pública. Você pode publicá-lo de novo depois.',
    )
  })

  it('"Cancelar" não envia e devolve o foco', async () => {
    const { user, storefrontGateway } = await open()
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(storefrontGateway.calls.unpublish).toEqual([])
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Abrir' }))
  })

  it('"Retirar" envia uma vez, bloqueado durante o envio', async () => {
    const pending = deferred<Result<ProductPublication>>()
    const { user, storefrontGateway } = await open(
      createFakeStorefrontGateway({ unpublish: () => pending.promise }),
    )
    const confirm = screen.getByRole('button', { name: 'Retirar' })
    await user.dblClick(confirm)
    expect(confirm.hasAttribute('disabled')).toBe(true)
    expect(confirm.getAttribute('aria-busy')).toBe('true')
    expect(storefrontGateway.calls.unpublish).toEqual([PRODUCT_ID])
    await act(async () => pending.resolve(storefrontOk(publication())))
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('erro aparece no diálogo, sem fechar', async () => {
    const { user } = await open(
      createFakeStorefrontGateway({ unpublish: storefrontFail('unavailable') }),
    )
    await user.click(screen.getByRole('button', { name: 'Retirar' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Serviço indisponível. Tente novamente em instantes.',
    )
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('invalid_transition entrega a mensagem a quem abriu', async () => {
    const { user } = await open(
      createFakeStorefrontGateway({
        unpublish: storefrontFail('conflict', 'invalid_transition'),
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Retirar' }))
    await vi.waitFor(() =>
      expect(onRefused).toHaveBeenCalledWith(
        'O produto já não estava publicado. O estado foi atualizado.',
      ),
    )
  })
})
