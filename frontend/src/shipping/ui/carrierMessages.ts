// Textos do SuperFrete.
import type { ReasonMessages } from '../../shared/ui/errorText'
import type { Carrier } from '../domain/carrier'

export const CARRIER_CONNECTED = 'SuperFrete conectado.'
export const CARRIER_DISCONNECTED = 'SuperFrete desconectado.'
export const CARRIER_SAVED = 'Configurações do SuperFrete salvas.'
export const TOKEN_REQUIRED = 'Cole o token.'
export const TOKEN_CHECKING = 'Verificando o token no SuperFrete. Pode levar alguns segundos…'
export const TOKEN_REJECTED =
  'O SuperFrete recusou o token da loja. A loja está usando a tabela por região. Para voltar a cotar pelo SuperFrete, é preciso conectar outro token.'
export const NOT_CONNECTED =
  'O SuperFrete está ativado, mas sem conexão: a tabela por região continua em uso.'
export const NOT_ENABLED = 'O SuperFrete está desativado: a loja usa a tabela por região.'
export const MINIMUM_HINT =
  'Opcional. A partir desse subtotal, só a opção mais barata do SuperFrete fica grátis. Os mínimos da tabela por região não valem para o SuperFrete.'

export const ORIGIN_NOT_FOUND = 'O SuperFrete não conhece este CEP. Confira o CEP de origem.'

const TOKEN_INVALID = 'Token inválido. Confira o token no SuperFrete e cole de novo.'

export const CARRIER_REASONS: ReasonMessages = {
  carrier_token_invalid: TOKEN_INVALID,
  // Ao enviar o token: o backend confere também a origem já ativada.
  carrier_origin_not_found:
    'O SuperFrete não conhece o CEP de origem salvo. Corrija-o nas configurações abaixo e envie o token de novo.',
  carrier_unavailable: 'Não foi possível verificar o token agora. Tente de novo mais tarde.',
  carrier_not_configured: 'A integração com o SuperFrete está indisponível na plataforma.',
}

/** Por que a tabela por região está em uso; `null` quando não há o que avisar. */
export function carrierNotice({ status, enabled }: Pick<Carrier, 'status' | 'enabled'>) {
  if (status === 'rejected') return TOKEN_REJECTED
  if (!enabled) return NOT_ENABLED
  return status === 'disconnected' ? NOT_CONNECTED : null
}
