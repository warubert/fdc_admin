import { gatewayThunks } from '../../shared/application/gatewayThunk'
import type { ContentError } from '../domain/contentError'
import type { ContentDeps, ContentResult } from './ports'

export const contentThunk = gatewayThunks<ContentDeps, ContentError>()

export async function rereadOnTransition<T>(
  change: Promise<ContentResult<T>>,
  reread: () => PromiseLike<unknown>,
): Promise<ContentResult<T>> {
  const result = await change
  if (!result.ok && result.error.reason === 'invalid_transition') await reread()
  return result
}
