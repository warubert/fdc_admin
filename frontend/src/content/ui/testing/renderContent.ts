// Apenas para testes: a vitrine e o conteúdo usam o mesmo store de teste.
import { renderStorefront } from '../../../storefront/ui/testing/renderStorefront'

export {
  ALL_STOREFRONT,
  READ,
  READ_MANAGE,
  switchStore,
} from '../../../storefront/ui/testing/renderStorefront'

export const renderContent = renderStorefront
