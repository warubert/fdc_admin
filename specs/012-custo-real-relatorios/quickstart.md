# Quickstart: validar a etapa 14 (Custo real e relatórios)

## Pré-requisitos

- Backend `../fdc_backend` (`main`) em `127.0.0.1:3000` com base dedicada (procedimento em
  "Preparação local" do [plano](../../docs/frontend_admin_plano.md); nunca bootstrap em base
  compartilhada). Contas de teste: A (dona da loja Alfa, `catalog_manager` da Beta) e B
  (`auditor` da Alfa, que tem `costing.read` e `production.read`). Nenhum papel padrão tem
  `production.read` sem `costing.read` (ADR-003); essa combinação é coberta só por testes com
  memberships sintéticas. Senhas nunca registradas.
- Admin: `npm --prefix frontend ci && npm --prefix frontend run dev` (porta 5173).
- Dados na Alfa (semeados pela API): variante V1 com ficha aprovada e custo padrão; ordem O1
  encerrada com consumo, mão de obra, entrega e refugo; ordem O2 em andamento com apontamentos;
  ordem O3 em rascunho; um apontamento sem taxa (custo incompleto) em O2, se possível.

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

Esperado: tudo verde; `api:generate` não altera nenhum tipo gerado; `build` lista
`/producao/[ordemId]/custo`, `/producao/relatorio`, `/custos/relatorios/ordens` e
`/custos/relatorios/variantes`. Varredura: nenhum `console.`, `Number(`, `parseFloat`,
`parseInt`, `toFixed` ou `Intl.NumberFormat` nos módulos novos de `costing` e `production`
(fora de testes); em `shared/domain/reportPeriod`/`reportPagination`, `Number` só para inteiros
de data e página.

## Roteiro manual (backend local)

Contrato de telas: [ui-actual-cost-reports.md](contracts/ui-actual-cost-reports.md).

1. Conta A, loja Alfa: abrir O1 pela variante V1 → aba "Custo": custo congelado com data,
   componentes, custo por peça, linhas com nomes (colaborador pelo nome) e valores idênticos aos
   de `GET .../actual-cost` (DevTools → rede).
2. Variação de O1: padrão unitário, padrão, real, variação e percentual idênticos a
   `GET .../variance`; perdas com "Sem percentual"; "Ver custo padrão usado" abre o padrão.
3. O2 (em andamento): selo "Provisório"; com apontamento sem taxa, componente e total
   "Indisponível" e pendência explicada.
4. O3 (rascunho): aba "Custo" mostra "ainda não foi iniciada", sem erro.
5. Abrir O1 pela lista geral `/producao`: custo visível, variante sem identificação, sem link do
   padrão.
6. `/custos` → "Custo por ordem encerrada": período padrão (30 dias UTC); O1 listada; período de
   367 dias recusado sem requisição; período invertido recusado; paginação com "Página X de Y".
7. `/custos/relatorios/variantes`: linha de V1 "Variante sem identificação"; "Ver ordens" abre o
   relatório por ordem filtrado; a partir das ordens da V1, "Custo por variante" destaca a linha
   com o SKU.
8. `/producao/relatorio`: peças boas e refugadas por dia; após estornar uma entrega (em outra
   ordem de teste), a quantidade do dia diminui.
9. Conta B (`auditor`): vê custo real, variação e os três relatórios (etapa só de leitura).
10. Conta A na loja Beta (`catalog_manager`, sem `costing.read` nem `production.read`): sem área
    Produção, sem cartões de relatórios de custo, rotas de relatório com acesso negado e nenhuma
    requisição a `/admin/costing/...` nem a `/admin/production/...`.
11. Troca de loja com o relatório carregando (rede lenta): nenhum dado da Alfa na Beta; páginas
    voltam a `/custos` ou `/producao`.
12. 320 px: todas as telas sem rolagem horizontal.
13. Console sem senha, e-mail, token ou `Authorization`.
