// @vitest-environment jsdom
import { act, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithStore } from '../../test/renderWithStore'
import type { LoginSuccess, Result } from '../application/ports'
import {
  createFakeIdentityGateway,
  fail,
  ok,
  RENEWED_TOKEN,
} from '../application/testing/fakeIdentityGateway'
import { login } from '../application/thunks'
import { RENEW_RETRY_MS, SessionExpiryWatcher } from './SessionExpiryWatcher'

const START = new Date('2026-12-01T12:00:00Z').getTime()
const SECOND = 1000
const MINUTE = 60 * SECOND
const DAY = 24 * 60 * MINUTE

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  vi.setSystemTime(START)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

/** Renovação que estende o token por 15 min a partir do relógio atual. */
const renewFifteenMinutes = (): Result<LoginSuccess> =>
  ok({ accessToken: RENEWED_TOKEN, expiresAt: (Date.now() + 15 * MINUTE) / 1000 })

async function setup(
  expiresInMs: number,
  refresh: Result<LoginSuccess> | (() => Result<LoginSuccess>),
) {
  const expiresAt = (START + expiresInMs) / 1000
  const gateway = createFakeIdentityGateway({
    login: ok({ accessToken: 'token', expiresAt }),
    refresh,
  })
  const rendered = renderWithStore(<SessionExpiryWatcher />, { deps: { gateway } })
  await act(() => rendered.store.dispatch(login({ email: 'a@b.c', password: 'x' })))
  return { ...rendered, gateway }
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

describe('SessionExpiryWatcher', () => {
  it('renova um minuto antes de expirar e reagenda pelo novo prazo', async () => {
    const { store, gateway } = await setup(10 * MINUTE, renewFifteenMinutes)

    await advance(9 * MINUTE - SECOND)
    expect(gateway.calls.refresh).toBe(0)

    await advance(SECOND)
    expect(gateway.calls.refresh).toBe(1)
    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: (START + 24 * MINUTE) / 1000,
    })

    await advance(14 * MINUTE)
    expect(gateway.calls.refresh).toBe(2)
    expect(store.getState().session.status).toBe('authenticated')
  })

  it('encerra como expirada quando o servidor recusa a renovação', async () => {
    const { store } = await setup(10 * MINUTE, fail({ kind: 'unauthorized' }))

    await advance(9 * MINUTE)

    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'expired' })
  })

  it('com falha transitória, tenta de novo e encerra ao expirar sem renovar', async () => {
    const { store, gateway } = await setup(10 * MINUTE, fail({ kind: 'network' }))

    await advance(9 * MINUTE)
    expect(gateway.calls.refresh).toBe(1)
    expect(store.getState().session.status).toBe('authenticated')

    await advance(RENEW_RETRY_MS)
    expect(gateway.calls.refresh).toBe(2)

    await advance(MINUTE - RENEW_RETRY_MS)
    expect(store.getState().session).toMatchObject({ status: 'anonymous', endReason: 'expired' })
  })

  it('encadeia atrasos maiores que 24 h', async () => {
    const { gateway } = await setup(30 * DAY, renewFifteenMinutes)

    await advance(29 * DAY)
    expect(gateway.calls.refresh).toBe(0)

    await advance(DAY - MINUTE)
    expect(gateway.calls.refresh).toBe(1)
  })

  it('renova quando a aba volta a ficar visível depois de suspensa', async () => {
    const { store, gateway } = await setup(10 * MINUTE, renewFifteenMinutes)
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })

    // Aba suspensa: o relógio avança sem os temporizadores dispararem.
    vi.setSystemTime(START + 11 * MINUTE)
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(gateway.calls.refresh).toBe(1)
    expect(store.getState().session).toMatchObject({
      status: 'authenticated',
      expiresAt: (START + 26 * MINUTE) / 1000,
    })
  })
})
