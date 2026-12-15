import { createAsyncThunk, type ThunkDispatch, type UnknownAction } from '@reduxjs/toolkit'
import { resolveTenantEntry } from '../domain/identity'
import type { Identity, IdentityError } from '../domain/types'
import { sessionEnded, sessionRenewed, tenantContextReset } from '../state/events'
import type { IdentityRootState, SessionEndReason } from '../state/types'
import type { IdentityDeps } from './ports'

type IdentityDispatch = ThunkDispatch<IdentityRootState, IdentityDeps, UnknownAction>

/** Metadado das falhas: `discarded` quando a versão de contexto mudou durante a chamada. */
export interface ContextRejectedMeta {
  discarded: boolean
}

const createContextThunk = createAsyncThunk.withTypes<{
  state: IdentityRootState
  dispatch: IdentityDispatch
  extra: IdentityDeps
  rejectValue: IdentityError
  rejectedMeta: ContextRejectedMeta
}>()

const contextVersion = (state: IdentityRootState) => state.identity.tenantContextVersion

/** Carrega a identidade; descarta o resultado se o contexto mudou durante a chamada. */
export const loadIdentity = createContextThunk<Identity, void>(
  'identity/load',
  async (_, { extra, getState, rejectWithValue, fulfillWithValue }) => {
    const version = contextVersion(getState())
    const result = await extra.gateway.getIdentity(extra.requestScope.signal())
    if (contextVersion(getState()) !== version) {
      return rejectWithValue({ kind: 'unexpected' }, { discarded: true })
    }
    if (!result.ok) return rejectWithValue(result.error, { discarded: false })
    return fulfillWithValue(result.value)
  },
)

/** Argumento do login: as credenciais ficam numa função, fora de `meta.arg` serializado. */
export interface LoginArg {
  readonly credentials: () => { email: string; password: string }
}

export function hideCredentials(input: { email: string; password: string }): LoginArg {
  return { credentials: () => input }
}

const createLoginThunk = createAsyncThunk.withTypes<{
  state: IdentityRootState
  dispatch: IdentityDispatch
  extra: IdentityDeps
  rejectValue: IdentityError
  rejectedMeta: { rejectedAt: number }
}>()

const loginThunk = createLoginThunk<{ expiresAt: number }, LoginArg>(
  'session/login',
  async (arg, { extra, rejectWithValue }) => {
    const result = await extra.gateway.login(arg.credentials())
    if (!result.ok) return rejectWithValue(result.error, { rejectedAt: extra.clock.now() })
    extra.credentials.set(result.value.accessToken)
    return { expiresAt: result.value.expiresAt }
  },
)

/**
 * Autentica, guarda o token no `CredentialStore` (fora do estado) e, depois de
 * `login.fulfilled`, entra na loja com `enterAfterLogin`. Nenhuma ação despachada carrega a
 * senha ou o token.
 */
export const login = Object.assign(
  (input: { email: string; password: string }) => async (dispatch: IdentityDispatch) => {
    const result = await dispatch(loginThunk(hideCredentials(input)))
    if (loginThunk.fulfilled.match(result)) void dispatch(enterAfterLogin())
    return result
  },
  {
    pending: loginThunk.pending,
    fulfilled: loginThunk.fulfilled,
    rejected: loginThunk.rejected,
    typePrefix: loginThunk.typePrefix,
  },
)

const restoreThunk = createAsyncThunk.withTypes<{
  state: IdentityRootState
  dispatch: IdentityDispatch
  extra: IdentityDeps
  rejectValue: IdentityError
}>()<{ expiresAt: number }, void>(
  'session/restore',
  async (_, { extra, rejectWithValue }) => {
    const result = await extra.gateway.refresh()
    if (!result.ok) return rejectWithValue(result.error)
    extra.credentials.set(result.value.accessToken)
    return { expiresAt: result.value.expiresAt }
  },
  {
    // Uma única tentativa por carregamento da página, e só sem sessão.
    condition: (_, { getState }) => {
      const { status, restore } = getState().session
      return status === 'anonymous' && restore === 'pending'
    },
  },
)

/**
 * Ao carregar a página, tenta restaurar a sessão pelo cookie HttpOnly de refresh (ADR-014).
 * Com sucesso, segue como depois do login (`enterAfterLogin`); a loja ativa vem da sessão
 * no servidor. Sem cookie válido, a sessão fica anônima e sem motivo de encerramento.
 */
export const restoreSession = Object.assign(
  () => async (dispatch: IdentityDispatch) => {
    const result = await dispatch(restoreThunk())
    if (restoreThunk.fulfilled.match(result)) void dispatch(enterAfterLogin())
    return result
  },
  {
    pending: restoreThunk.pending,
    fulfilled: restoreThunk.fulfilled,
    rejected: restoreThunk.rejected,
    typePrefix: restoreThunk.typePrefix,
  },
)

/** `renewed`: novo token; `ended`: sessão encerrada ou ausente; `retry`: falha transitória. */
export type RenewOutcome = 'renewed' | 'ended' | 'retry'

/**
 * Renova o token de acesso pelo cookie de refresh, na mesma sessão. Se o servidor recusar
 * (`401`/`403`), encerra a sessão com `reason`; falhas transitórias mantêm a sessão.
 * Uma renovação concluída depois do fim da sessão é descartada.
 */
export const renewSession =
  ({ reason }: { reason: 'expired' | 'revoked' }) =>
  async (
    dispatch: IdentityDispatch,
    getState: () => IdentityRootState,
    extra: IdentityDeps,
  ): Promise<RenewOutcome> => {
    if (getState().session.status !== 'authenticated') return 'ended'
    const result = await extra.gateway.refresh()
    if (getState().session.status !== 'authenticated') return 'ended'
    if (result.ok) {
      extra.credentials.set(result.value.accessToken)
      dispatch(sessionRenewed({ expiresAt: result.value.expiresAt }))
      return 'renewed'
    }
    if (result.error.kind === 'unauthorized' || result.error.kind === 'forbidden') {
      dispatch(endSession({ reason }))
      return 'ended'
    }
    return 'retry'
  }

/**
 * Com exatamente uma loja e sem loja ativa válida, solicita a seleção dessa loja ao servidor,
 * uma única vez por sessão (Clarifications Q1). Decide pela regra de domínio sobre a
 * identidade já gravada, sem selectors.
 */
async function selectOnlyTenantOnce(
  identity: Identity,
  dispatch: IdentityDispatch,
  getState: () => IdentityRootState,
) {
  const entry = resolveTenantEntry(identity)
  if (entry.kind === 'auto' && !getState().identity.autoSelectAttempted) {
    await dispatch(selectTenant({ tenantId: entry.tenantId, auto: true }))
  }
}

/**
 * Carrega a identidade e, só depois de gravada, decide a seleção automática pela regra de
 * domínio. Tenta a seleção automática uma única vez.
 */
export const enterAfterLogin = createContextThunk<void, void>(
  'identity/enterAfterLogin',
  async (_, { dispatch, getState }) => {
    const loaded = await dispatch(loadIdentity())
    if (!loadIdentity.fulfilled.match(loaded)) return
    await selectOnlyTenantOnce(loaded.payload, dispatch, getState)
  },
)

/**
 * Ao receber `forbidden` numa área: recarrega papel e permissões sem desmontar a área. Se a
 * recarga invalidar a loja ativa e restar uma única loja, segue a seleção automática.
 */
export const handleForbidden = createContextThunk<void, void>(
  'identity/handleForbidden',
  async (_, { dispatch, getState }) => {
    const loaded = await dispatch(loadIdentity())
    if (!loadIdentity.fulfilled.match(loaded)) return
    await selectOnlyTenantOnce(loaded.payload, dispatch, getState)
  },
  {
    condition: (_, { getState }) => {
      const { identity, refreshing } = getState().identity
      return identity !== null && !refreshing
    },
  },
)

export interface SelectTenantArg {
  tenantId: string
  /** Enviado só por `enterAfterLogin`. */
  auto?: boolean
}

/**
 * Seleciona a loja ativa pela API. Antes da chamada descarta o contexto anterior (evento +
 * aborto das requisições); o resultado é descartado se o contexto mudar durante a chamada.
 * Só aceita uma loja das memberships que não está ativa, uma troca por vez.
 */
export const selectTenant = createContextThunk<Identity, SelectTenantArg>(
  'identity/selectTenant',
  async ({ tenantId }, { extra, dispatch, getState, rejectWithValue, fulfillWithValue }) => {
    dispatch(tenantContextReset({ reason: 'switch' }))
    extra.requestScope.abortAll()
    const version = contextVersion(getState())

    const result = await extra.gateway.selectTenant(tenantId, extra.requestScope.signal())

    if (contextVersion(getState()) !== version) {
      return rejectWithValue({ kind: 'unexpected' }, { discarded: true })
    }
    if (result.ok) return fulfillWithValue(result.value)
    if (result.error.kind === 'forbidden') {
      // A loja deixou de estar acessível: atualiza memberships e permissões antes de
      // concluir a falha. O backend mantém a loja anterior ativa na sessão após o 403;
      // `selectTenant.rejected` vem depois da recarga e deixa o usuário sem loja ativa
      // até uma nova seleção válida (FR-018).
      dispatch(tenantContextReset({ reason: 'lost' }))
      const reloadVersion = contextVersion(getState())
      await dispatch(loadIdentity())
      if (contextVersion(getState()) !== reloadVersion) {
        return rejectWithValue({ kind: 'unexpected' }, { discarded: true })
      }
    }
    return rejectWithValue(result.error, { discarded: false })
  },
  {
    condition: ({ tenantId }, { getState }) => {
      const { identity, tenantSwitch } = getState().identity
      if (tenantSwitch.status === 'switching' || !identity) return false
      if (identity.activeTenantId === tenantId) return false
      return identity.memberships.some((membership) => membership.tenantId === tenantId)
    },
  },
)

/** Limpa credenciais e requisições do contexto e despacha `sessionEnded`. */
function finishSession(dispatch: IdentityDispatch, extra: IdentityDeps, reason: SessionEndReason) {
  extra.credentials.clear()
  extra.requestScope.abortAll()
  dispatch(sessionEnded({ reason }))
}

/**
 * Revoga a sessão no servidor. Em qualquer resultado encerra localmente: 204 ou 401 (sessão já
 * encerrada) → `logout`; demais falhas → `logout_unconfirmed`.
 */
export const logout = createAsyncThunk.withTypes<{
  state: IdentityRootState
  dispatch: IdentityDispatch
  extra: IdentityDeps
}>()('session/logout', async (_: void, { extra, dispatch }) => {
  let reason: SessionEndReason = 'logout_unconfirmed'
  try {
    const result = await extra.gateway.logout()
    if (result.ok || result.error.kind === 'unauthorized') reason = 'logout'
  } finally {
    finishSession(dispatch, extra, reason)
  }
})

/** Encerra a sessão sem chamar a API (expiração ou revogação detectada por 401). */
export const endSession =
  ({ reason }: { reason: 'expired' | 'revoked' }) =>
  (dispatch: IdentityDispatch, getState: () => IdentityRootState, extra: IdentityDeps) => {
    if (getState().session.status === 'anonymous') {
      // Já encerrada: não sobrescreve o motivo anterior.
      extra.credentials.clear()
      return
    }
    finishSession(dispatch, extra, reason)
  }
