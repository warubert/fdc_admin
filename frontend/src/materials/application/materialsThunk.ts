import { catalogThunkCreator } from '../../catalog/application/catalogThunk'
import type { MaterialCategoryDeps, MaterialDeps } from './ports'

export { DISCARDED, settle } from '../../catalog/application/catalogThunk'

export const createMaterialCategoryThunk = catalogThunkCreator<MaterialCategoryDeps>()
export const createMaterialThunk = catalogThunkCreator<MaterialDeps>()
