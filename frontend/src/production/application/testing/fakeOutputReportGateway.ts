// Apenas para testes: gateway do relatório de produção. Sem resposta configurada, a chamada
// falha: assim os testes provam que nada é consultado sem permissão.
import {
  createFake,
  type FakeGateway,
  type Responders,
} from '../../../resources/application/testing/fakeResourceGateways'
import type { OutputReportGateway } from '../ports'

export type FakeOutputReportGateway = FakeGateway<OutputReportGateway>

export function createFakeOutputReportGateway(
  responses: Partial<Responders<OutputReportGateway>> = {},
): FakeOutputReportGateway {
  return createFake<OutputReportGateway>(
    {
      listOutputReport: () => {
        throw new Error('OutputReportGateway.listOutputReport chamado sem configuração')
      },
    },
    responses,
  )
}
