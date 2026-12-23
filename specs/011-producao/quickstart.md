# Quickstart: validar a etapa 13 (Produção)

## Pré-requisitos

- Backend `../fdc_backend` (`main`) em `127.0.0.1:3000` com base dedicada (procedimento em
  "Preparação local" do [plano](../../docs/frontend_admin_plano.md); nunca bootstrap em base
  compartilhada). Contas de teste: A (dona da loja Alfa, `catalog_manager` da Beta) e B
  (`auditor` da Alfa), sem registrar senhas.
- Admin: `npm --prefix frontend ci && npm --prefix frontend run dev` (porta 5173).
- Dados na Alfa: variante V1 com preço, ficha aprovada (material M1 com conversão, operação no
  centro C1 com máquina MQ1), custo padrão fixado; colaborador E1 ativo; saldo de M1 abaixo da
  necessidade de 10 peças.

## Gates automatizados (em `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts src/api/generated/engineering.ts src/api/generated/costing.ts src/api/generated/production.ts
git diff --exit-code -- src/api/generated
npm run build
```

Esperado: tudo verde; `build` lista `/producao`, `/producao/[ordemId]` e subpáginas, e
`.../variantes/[varianteId]/producao`. Varredura: nenhum `console.`, `Number(`, `parseFloat`,
`parseInt`, `toFixed` ou `Intl.NumberFormat` em `frontend/src/production` (fora de testes).

## Roteiro manual (conta A, loja Alfa)

1. Menu mostra "Produção"; produto de V1 mostra "Produção de {SKU}".
2. Criar ordem de 10 peças pela variante → Rascunho, número sequencial, "Versão {n}".
3. Editar quantidade; em outra aba editar antes → `stale_revision` sem perder o digitado.
4. Planejar → materiais com necessidade (seis casas) e operações com tempo total.
5. Disponibilidade mostra falta de M1; "Liberar" → `insufficient_availability`, nada reservado.
6. Registrar entrada de M1 (estoque de materiais); liberar → reservas ativas.
7. Iniciar produção; pausar com motivo; retomar; iniciar a operação.
8. Apontar consumo de M1 em unidade convertida; consumo acima da reserva sem motivo →
   `reason_required`; com motivo → aceito. Perda com motivo.
9. Mão de obra com E1 e máquina MQ1 na operação iniciada; máquina de outro centro →
   `machine_not_in_work_center`; data futura recusada no formulário.
10. Refugo de 1 peça; estornar o refugo; estornar de novo em outra aba → `already_reversed`.
11. Simular falha de rede no envio de um consumo (DevTools offline) → "Tentar de novo" reutiliza
    a mesma `Idempotency-Key` (conferir na aba Network) e grava um único registro.
12. Uso de materiais reflete consumo, acima do planejado e perda.
13. Entregar 4 peças → "Peças boas 4 de 10"; estoque de V1 mostra "Entrada da produção".
14. Estornar a entrega; entregar 10 com operação pendente → `operations_not_completed`.
15. Concluir a operação; concluir a ordem com 4 peças exigindo motivo → Concluída.
16. Encerrar com nota → Encerrada, reservas liberadas, sem ações.
17. Conta B (auditor): vê ordens e apontamentos, sem nenhuma ação de escrita.
18. Conta A na Beta (`catalog_manager`): sem área Produção e sem requisições de produção.
19. Abrir uma ordem com consulta lenta e trocar de loja → volta à lista sem dados da Alfa.
20. 320 px sem rolagem horizontal em todas as telas; console sem senha, token ou
    `Authorization`.
