// @vitest-environment jsdom
import { act, cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import {
  createFakeIdentityGateway,
  deferred,
  fail,
  ok,
  twoTenantIdentity,
} from '../application/testing/fakeIdentityGateway'
import type { Result } from '../application/ports'
import { loadIdentity } from '../application/thunks'
import type { Identity } from '../domain/types'
import { TenantPicker } from './TenantPicker'

afterEach(cleanup)

async function setup(gateway = createFakeIdentityGateway()) {
  gateway.respond('getIdentity', ok(twoTenantIdentity()))
  const rendered = renderWithStore(<TenantPicker />, { deps: { gateway } })
  await act(() => rendered.store.dispatch(loadIdentity()))
  return rendered
}

describe('TenantPicker', () => {
  it('lista as lojas com nome e papel', async () => {
    await setup()
    const options = within(screen.getByRole('list')).getAllByRole('button')
    expect(options.map((option) => option.textContent)).toEqual([
      'Loja AlfaProprietário',
      'Loja BetaAuditor',
    ])
  })

  it('seleciona a loja e desabilita a lista durante a seleção', async () => {
    const pending = deferred<Result<Identity>>()
    const gateway = createFakeIdentityGateway({ selectTenant: () => pending.promise })
    const { user, store } = await setup(gateway)

    await user.click(screen.getByRole('button', { name: /Loja Beta/ }))

    expect(gateway.calls.selectTenant.map((call) => call.tenantId)).toEqual(['tenant-b'])
    for (const option of within(screen.getByRole('list')).getAllByRole('button')) {
      expect(option).toHaveProperty('disabled', true)
    }
    await act(async () => pending.resolve(ok(twoTenantIdentity('tenant-b'))))
    expect(store.getState().identity.identity?.activeTenantId).toBe('tenant-b')
  })

  it('mostra o erro de falha', async () => {
    const gateway = createFakeIdentityGateway({ selectTenant: fail({ kind: 'network' }) })
    const { user } = await setup(gateway)
    await user.click(screen.getByRole('button', { name: /Loja Alfa/ }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível abrir a loja. Tente novamente.',
    )
  })

  it('mostra mensagem própria quando o acesso à loja é recusado', async () => {
    const gateway = createFakeIdentityGateway({ selectTenant: fail({ kind: 'forbidden' }) })
    const { user } = await setup(gateway)
    await user.click(screen.getByRole('button', { name: /Loja Alfa/ }))
    expect((await screen.findByRole('alert')).textContent).toBe('Você não tem acesso a esta loja.')
  })
})
