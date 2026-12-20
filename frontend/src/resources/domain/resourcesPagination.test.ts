import { describe, expect, it } from 'vitest'
import {
  RATE_HISTORY_MAX_PAGES,
  RATE_HISTORY_PAGE_SIZE,
  RATE_ROWS_PER_PAGE,
  RESOURCE_INDEX_MAX_PAGES,
  RESOURCE_INDEX_PAGE_SIZE,
  RESOURCE_PAGE_SIZE,
  RESOURCES_PATH,
  employeesHref,
  isResourceId,
  jobFunctionsHref,
  machineHref,
  machinesHref,
  parseResourceStatusParam,
  workCenterHref,
  workCentersHref,
} from './resourcesPagination'

const UUID = '11111111-1111-4111-8111-111111111111'

describe('resourcesPagination', () => {
  it('define os tamanhos e tetos', () => {
    expect(RESOURCE_PAGE_SIZE).toBe(25)
    expect(RESOURCE_INDEX_PAGE_SIZE).toBe(100)
    expect(RESOURCE_INDEX_MAX_PAGES).toBe(10)
    expect(RATE_HISTORY_PAGE_SIZE).toBe(100)
    expect(RATE_HISTORY_MAX_PAGES).toBe(10)
    expect(RATE_ROWS_PER_PAGE).toBe(25)
    expect(RESOURCES_PATH).toBe('/recursos')
  })

  it('lê o filtro de estado do endereço', () => {
    expect(parseResourceStatusParam('ativo')).toEqual({ status: 'active', normalized: false })
    expect(parseResourceStatusParam('inativo')).toEqual({ status: 'inactive', normalized: false })
    expect(parseResourceStatusParam(null)).toEqual({ status: null, normalized: false })
    expect(parseResourceStatusParam('x')).toEqual({ status: null, normalized: true })
  })

  it('reconhece UUID', () => {
    expect(isResourceId(UUID)).toBe(true)
    expect(isResourceId(UUID.toUpperCase())).toBe(true)
    expect(isResourceId('abc')).toBe(false)
    expect(isResourceId('')).toBe(false)
    expect(isResourceId(`${UUID}x`)).toBe(false)
  })

  it('monta os endereços das listas sem parâmetros desnecessários', () => {
    expect(workCentersHref({ page: 1, status: null })).toBe('/recursos/centros')
    expect(workCentersHref({ page: 3, status: 'active' })).toBe(
      '/recursos/centros?pagina=3&estado=ativo',
    )
    expect(jobFunctionsHref({ page: 2, status: null })).toBe('/recursos/funcoes?pagina=2')
    expect(employeesHref({ page: 1, status: 'inactive' })).toBe(
      '/recursos/colaboradores?estado=inativo',
    )
    expect(machinesHref({ page: 1, status: null, workCenterId: null })).toBe('/recursos/maquinas')
    expect(machinesHref({ page: 2, status: 'inactive', workCenterId: UUID })).toBe(
      `/recursos/maquinas?pagina=2&estado=inativo&centro=${UUID}`,
    )
    expect(machinesHref({ page: 1, status: null, workCenterId: UUID })).toBe(
      `/recursos/maquinas?centro=${UUID}`,
    )
  })

  it('monta os endereços das páginas de centro e de máquina', () => {
    expect(workCenterHref(UUID)).toBe(`/recursos/centros/${UUID}`)
    expect(machineHref(UUID)).toBe(`/recursos/maquinas/${UUID}`)
    expect(workCenterHref('a b/c')).toBe('/recursos/centros/a%20b%2Fc')
  })
})
