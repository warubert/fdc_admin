// Apenas para testes: gateways padrão da página de uma versão (rascunho/aprovada, com nomes).
import { okResult as catalogOk } from '../../../catalog/application/testing/fakeCategoryGateway'
import {
  createFakeMaterialGateway,
  material,
} from '../../../materials/application/testing/fakeMaterialGateway'
import {
  createFakeMachineGateway,
  createFakeWorkCenterGateway,
  machine,
  okResult as resourceOk,
  workCenter,
} from '../../../resources/application/testing/fakeResourceGateways'
import {
  CENTER_A,
  createFakeSpecificationGateway,
  item,
  MACHINE_A,
  MATERIAL_A,
  okResult,
  operation,
  summary,
  VERSION_ID,
  version,
} from '../../application/testing/fakeSpecificationGateway'
import type { SpecificationVersion } from '../../domain/specification'

export const draftVersion: SpecificationVersion = version({
  id: VERSION_ID,
  versionNumber: 2,
  status: 'draft',
  revision: 3,
  notes: 'Obs',
  items: [item()],
  operations: [operation({ machineId: MACHINE_A })],
})

export const approvedVersion: SpecificationVersion = version({
  ...draftVersion,
  status: 'approved',
  approvedAt: '2026-12-10T15:00:00Z',
})

export const obsoleteVersion: SpecificationVersion = version({
  ...approvedVersion,
  status: 'obsolete',
  obsoletedAt: '2026-12-11T15:00:00Z',
})

/** Gateways com a versão aberta e a vigente (`current`) mutáveis, para simular o servidor. */
export function versionScreenGateways({
  open,
  current = null,
  listed,
}: {
  open: SpecificationVersion
  current?: SpecificationVersion | null
  listed?: ReturnType<typeof summary>[]
}) {
  const server = { open, current }
  return {
    server,
    specificationGateway: createFakeSpecificationGateway({
      getVersion: () => okResult(server.open),
      getCurrent: () => okResult(server.current),
      listVersions: () => okResult(listed ?? [summary({ ...server.open })]),
    }),
    materialGateway: createFakeMaterialGateway({
      list: catalogOk([material({ id: MATERIAL_A, name: 'Tecido algodão' })]),
    }),
    workCenterGateway: createFakeWorkCenterGateway({
      list: resourceOk([workCenter({ id: CENTER_A, code: 'COST', name: 'Costura' })]),
    }),
    machineGateway: createFakeMachineGateway({
      list: resourceOk([
        machine({ id: MACHINE_A, code: 'RT1', name: 'Reta 1', workCenterId: CENTER_A }),
      ]),
    }),
  }
}
