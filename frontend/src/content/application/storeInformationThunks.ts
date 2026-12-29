import type { StoreInformationInput, StoreInformationView } from '../domain/storeInformation'
import { contentThunk } from './contentThunk'
import type { ContentResult } from './ports'

export const loadStoreInformation = contentThunk<StoreInformationView>(
  'content/loadStoreInformation',
  (extra) => extra.contentGateway.getStoreInformation(extra.requestScope.signal()),
)

export const saveStoreInformation = contentThunk<StoreInformationView, StoreInformationInput>(
  'content/saveStoreInformation',
  (extra, input) => extra.contentGateway.saveStoreInformation(input),
)

export const publishStoreInformation = contentThunk<StoreInformationView>(
  'content/publishStoreInformation',
  (extra) => extra.contentGateway.publishStoreInformation(),
)

/** O envio e a remoção devolvem só a imagem: relê o dono para atualizar o rascunho. */
async function thenReload(
  change: Promise<ContentResult<unknown>>,
  reload: () => Promise<ContentResult<StoreInformationView>>,
): Promise<ContentResult<StoreInformationView>> {
  const result = await change
  return result.ok ? reload() : result
}

export const uploadLogo = contentThunk<StoreInformationView, Blob>(
  'content/uploadLogo',
  (extra, file) =>
    thenReload(extra.contentGateway.uploadLogo(file), () =>
      extra.contentGateway.getStoreInformation(),
    ),
)

export const removeLogo = contentThunk<StoreInformationView>('content/removeLogo', (extra) =>
  thenReload(
    // `404`: o logo já não existia.
    extra.contentGateway
      .removeLogo()
      .then((result) =>
        !result.ok && result.error.kind === 'not_found'
          ? { ok: true as const, value: undefined }
          : result,
      ),
    () => extra.contentGateway.getStoreInformation(),
  ),
)
