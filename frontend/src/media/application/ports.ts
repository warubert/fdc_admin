import type { ObjectUrls, Result } from '../../catalog/application/ports'
import type { RequestScope } from '../../identity/application/ports'
import type { EntityPhoto, PhotoOwner } from '../domain/entityPhoto'

export type { ObjectUrls, Result } from '../../catalog/application/ports'

/** Porta para a foto única de um recurso (produto ou material); nunca lança. */
export interface EntityPhotoGateway {
  /** Conteúdo da imagem (exige o token: não serve como `<img src>` direto). */
  download(id: string, signal?: AbortSignal): Promise<Result<Blob>>
  /** Envia ou troca a foto com o arquivo cru como corpo; nunca é repetido. */
  upload(id: string, file: Blob): Promise<Result<EntityPhoto>>
  remove(id: string): Promise<Result<void>>
}

export interface EntityPhotoDeps {
  photoGateways: Readonly<Record<PhotoOwner, EntityPhotoGateway>>
  objectUrls: ObjectUrls
  /** O mesmo escopo da identidade: abortado na troca de loja e no fim da sessão. */
  requestScope: RequestScope
}
