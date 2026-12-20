import { describe, expect, it } from 'vitest'
import { membership } from '../../identity/application/testing/fakeIdentityGateway'
import { firstVisibleSection, RESOURCE_SECTIONS, visibleSections } from './resourceAreas'

const ids = (permissions: string[]) =>
  visibleSections(membership({ permissions })).map((section) => section.id)

describe('seções da área de recursos', () => {
  it('define as quatro entradas com endereço, rótulo e permissão de leitura', () => {
    expect(
      RESOURCE_SECTIONS.map(({ id, label, href, permission }) => [id, label, href, permission]),
    ).toEqual([
      ['centros', 'Centros de trabalho', '/recursos/centros', 'resources.read'],
      ['maquinas', 'Máquinas', '/recursos/maquinas', 'resources.read'],
      ['funcoes', 'Funções', '/recursos/funcoes', 'resources.read'],
      ['colaboradores', 'Colaboradores', '/recursos/colaboradores', 'resources.employees.read'],
    ])
  })

  it('só resources.read → centros, máquinas e funções', () => {
    expect(ids(['resources.read'])).toEqual(['centros', 'maquinas', 'funcoes'])
  })

  it('só resources.employees.read → colaboradores', () => {
    expect(ids(['resources.employees.read'])).toEqual(['colaboradores'])
  })

  it('as duas → as quatro; nenhuma → vazio', () => {
    expect(ids(['resources.read', 'resources.employees.read'])).toHaveLength(4)
    expect(ids(['materials.read'])).toEqual([])
  })

  it('firstVisibleSection devolve a primeira permitida ou null', () => {
    expect(firstVisibleSection(membership({ permissions: ['resources.read'] }))?.id).toBe('centros')
    expect(firstVisibleSection(membership({ permissions: ['resources.employees.read'] }))?.id).toBe(
      'colaboradores',
    )
    expect(firstVisibleSection(membership({ permissions: [] }))).toBeNull()
  })
})
