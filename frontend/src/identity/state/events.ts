import { createAction } from '@reduxjs/toolkit'
import type { SessionEndReason } from './types'

/**
 * A loja ativa mudou ou deixou de valer. Todo slice com dados por loja volta ao estado
 * inicial e thunks iniciados antes descartam o resultado (versão de contexto).
 */
export const tenantContextReset = createAction<{ reason: 'switch' | 'lost' }>(
  'identity/tenantContextReset',
)

/** A sessão terminou. Todo slice com dados da sessão ou da loja volta ao estado inicial. */
export const sessionEnded = createAction<{ reason: SessionEndReason }>('session/ended')

/** O token de acesso foi renovado na mesma sessão; a loja ativa e os dados continuam válidos. */
export const sessionRenewed = createAction<{ expiresAt: number }>('session/renewed')
