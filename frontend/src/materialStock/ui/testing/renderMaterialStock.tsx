// Apenas para testes: renderiza a página de estoque do material com loja ativa e gateways falsos.
import {
  createFakeMaterialGateway,
  materialDetails,
  okResult,
} from '../../../materials/application/testing/fakeMaterialGateway'
import { renderMaterials } from '../../../materials/ui/testing/renderMaterials'
import { MaterialStockScreen } from '../MaterialStockScreen'

export const STOCK_READ = ['materials.read', 'inventory.stock.read']
export const STOCK_ADJUST = [...STOCK_READ, 'inventory.stock.adjust']
export const STOCK_COSTS = [...STOCK_ADJUST, 'inventory.costs.read']

/** Material "Tecido algodão" em metros, com a conversão para centímetros habilitada. */
export const withCm = () =>
  materialDetails({}, [
    { unitCode: 'm', baseUnit: 'm', factorToBase: '1.000000' },
    { unitCode: 'cm', baseUnit: 'm', factorToBase: '0.010000' },
  ])

/** Página de estoque com o material padrão (`MATERIAL_ID`) carregável. */
export function renderMaterialStockScreen(options: Parameters<typeof renderMaterials>[1] = {}) {
  return renderMaterials(<MaterialStockScreen />, {
    permissions: STOCK_READ,
    materialGateway: createFakeMaterialGateway({ get: okResult(withCm()) }),
    ...options,
  })
}
