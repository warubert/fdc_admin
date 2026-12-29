import { gatewayThunks } from '../../shared/application/gatewayThunk'
import type { StorefrontError } from '../domain/publication'
import type { StorefrontDeps } from './ports'

export const storefrontThunk = gatewayThunks<StorefrontDeps, StorefrontError>()
