// Imagens do rascunho: baixadas com o token e expostas só como URL de objeto.
import { catalogThunkCreator, DISCARDED, settle } from '../../catalog/application/catalogThunk'
import type { ContentError } from '../domain/contentError'
import type { ContentDeps } from './ports'

export type ImageSource = { owner: 'logo' } | { owner: 'banner'; id: string }

const createImageThunk = catalogThunkCreator<ContentDeps, ContentError>()

/**
 * Devolve só a object URL (texto serializável, como na mídia). Ela é criada depois de conferido
 * que a loja não mudou; quem a recebe deve revogá-la (`releaseContentImageUrl`).
 */
export const loadContentImage = createImageThunk<string, ImageSource>(
  'content/loadImage',
  async (source, tools) => {
    const { extra, rejectWithValue, fulfillWithValue } = tools
    const signal = extra.requestScope.signal()
    const outcome = await settle<Blob, ContentError>(tools, () =>
      source.owner === 'logo'
        ? extra.contentGateway.downloadLogo(signal)
        : extra.contentGateway.downloadBannerImage(source.id, signal),
    )
    if (outcome.discarded) {
      return rejectWithValue(DISCARDED as ContentError, { discarded: true })
    }
    if (!outcome.result.ok) return rejectWithValue(outcome.result.error, { discarded: false })
    return fulfillWithValue(extra.objectUrls.create(outcome.result.value))
  },
)
