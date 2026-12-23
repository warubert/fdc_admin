# Quickstart: validação da Etapa 12 (Custos e valorização)

## Pré-requisitos

- Backend local da `main` em `http://localhost:3000` (procedimento em
  [plano do Admin › Preparação local](../../docs/frontend_admin_plano.md)), base dedicada, contas
  A (owner na loja Alfa; `catalog_manager` na Beta) e B (auditor na Alfa).
- Frontend: `cd frontend && npm ci && npm run dev` em `http://localhost:5173`.
- Dados na Alfa (pela API ou pelo painel): material M1 com custo (entrada com custo unitário), M2
  sem custo e com saldo; centro C1 com taxa de mão de obra; variante V1 com ficha aprovada usando
  M1, M2 e C1; variante V2 sem ficha; preço em V1.

## Gates automatizados (em `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/resources.ts src/api/generated/engineering.ts src/api/generated/costing.ts
git diff --exit-code -- src/api/generated
npm run build
```

`npm run build` deve listar `/custos`, `/custos/estoque`, `/custos/overhead`,
`.../variantes/[varianteId]/custo` e `.../custo/padroes/[padraoId]`.

## Roteiro manual

| #   | Passo                                                               | Esperado                                                                                                                                                    |
| --- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Conta A na Alfa, abrir o produto de V1                              | Coluna "Custo" e seção "Custo do produto"; V1 "Incompleto", V2 "Sem ficha vigente"                                                                          |
| 2   | Abrir "Custo de V1"                                                 | "Custo incompleto"; pendências "Material M2 sem custo médio" e "Loja sem taxa de overhead vigente"; totais afetados "Indisponível", nunca 0                 |
| 3   | Botão "Fixar custo padrão"                                          | Indisponível com "Resolva as pendências…"                                                                                                                   |
| 4   | Menu "Custos" → "Taxa de overhead"                                  | "Nenhuma taxa de overhead vigente."; incluir taxa `12,5` com data passada → um `POST` com `Idempotency-Key` e `{"hourly_rate":"12.5","effective_from":"…"}` |
| 5   | Incluir taxa com 7 casas                                            | Recusada no campo; nenhum `POST`                                                                                                                            |
| 6   | Incluir taxa futura e cancelá-la                                    | "Futura" → "Cancelada"; `409 rate_before_today` ao tentar data passada com taxa existente                                                                   |
| 7   | Estoque de M2 → "Valorizar saldo" em outra unidade habilitada       | Um `POST` com `unit_cost` e `unit_code`; "Saldo valorizado."; histórico mostra "Valorização inicial manual"                                                 |
| 8   | Voltar ao custo de V1                                               | "Custo estimado por unidade" com 6 casas; margem estimada "R$ X · Y %"                                                                                      |
| 9   | "Fixar custo padrão" (duplo clique)                                 | Um único `POST` sem corpo; "Custo padrão fixado."; histórico com "Vigente"; snapshot abre com composição                                                    |
| 10  | Resposta do `POST` de fixação perdida (rede bloqueada após envio)   | Resultado incerto; "Tentar de novo" com a mesma chave; um único padrão no histórico                                                                         |
| 11  | Reavaliar M1 com valor igual ao atual                               | Recusado no campo; com valor novo e motivo, "Reavaliação registrada: diferença de R$ X."                                                                    |
| 12  | `/custos/estoque`                                                   | Totais gerais (variantes + materiais); lista só de materiais; filtro "Sem custo"                                                                            |
| 13  | Estoque de V1                                                       | Seção "Valorização" abaixo do histórico atual                                                                                                               |
| 14  | Conta B (auditor)                                                   | Vê custos, overhead e valorização sem nenhuma ação de escrita                                                                                               |
| 15  | Conta A na Beta (`catalog_manager`)                                 | Sem área "Custos", sem coluna/seção de custo, sem seção "Valorização"; endereços diretos com acesso negado e nenhuma consulta de custo                      |
| 16  | Consultas de custo atrasadas 3 s e troca de loja na página de custo | Volta a `/produtos`, sem dados da Alfa                                                                                                                      |
| 17  | 320 px nas páginas de custo, overhead e estoque valorizado          | Sem rolagem horizontal                                                                                                                                      |
| 18  | Console                                                             | Nenhuma senha, e-mail, token ou `Authorization`                                                                                                             |
