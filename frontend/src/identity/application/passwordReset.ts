import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit'
import type { IdentityRootState } from '../state/types'
import type { IdentityDeps, Result } from './ports'

type PasswordResetThunk = ThunkAction<
  Promise<Result<void>>,
  IdentityRootState,
  IdentityDeps,
  UnknownAction
>

// Sem ações nem estado: e-mail, token e senha não passam pelo store nem pelo DevTools.

/** Pede o token de recuperação; o resultado não revela se a conta existe. */
export const requestPasswordReset =
  (email: string): PasswordResetThunk =>
  (_dispatch, _getState, extra) =>
    extra.gateway.requestPasswordReset(email)

/** Define a nova senha com o token do e-mail; o backend revoga as sessões ativas. */
export const confirmPasswordReset =
  (input: { token: string; newPassword: string }): PasswordResetThunk =>
  (_dispatch, _getState, extra) =>
    extra.gateway.confirmPasswordReset(input)
