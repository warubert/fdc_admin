# Quickstart: validar a etapa 7 (estoque)

## Pré-requisitos

- Backend local (`../fdc_backend`) em `http://localhost:3000`, com as migrations do ciclo 22 e as
  contas A (proprietário, lojas Alfa e Beta) e B (auditor na Alfa) da etapa 3; procedimento em
  [Preparação local](../../docs/frontend_admin_plano.md#preparação-local). Credenciais nunca vão
  para arquivos ou logs.
- Frontend: `cd frontend && npm ci && npm run dev` (`http://localhost:5173`).
- Um produto da Loja Alfa com duas variantes ativas (uma pode ser criada na hora, sufixo `QA…`).

## Gates automatizados (a partir de `frontend/`)

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts
git diff --exit-code -- src/api/generated
npm run build
```

Esperado: tudo verde; `build` lista a rota `/produtos/[produtoId]/variantes/[varianteId]/estoque`.

## Roteiro manual (contra o backend local)

| # | Passos | Esperado |
| - | ------ | -------- |
| 1 | Conta A, Loja Alfa, abrir o produto | Coluna "Estoque" entre "Preço" e "Estado"; variante nova com "0 un." e link "Estoque" |
| 2 | "Estoque" da variante | Página `/produtos/{id}/variantes/{vid}/estoque` com SKU, produto, "Saldo atual 0 un." e "Nenhum movimento registrado." |
| 3 | "Registrar movimento": Entrada, 10, "Estoque inicial", custo `12,345678` | Um `POST` com `Idempotency-Key` UUID e corpo `{"movement_type":"inbound","quantity":10,"reason":"opening_stock","unit_cost":"12.345678"}`; "Movimento registrado."; saldo "10 un."; histórico com "+10", "Estoque inicial", "10 un." |
| 4 | Recarregar a página | Mesmo saldo e histórico |
| 5 | Saída de 50 | `409`: mensagem de conflito, dados mantidos, saldo e histórico inalterados |
| 6 | Ajuste `-2`, "Contagem de inventário" | "Saldo previsto: 8 un."; após salvar, saldo "8 un." e "−2" no topo |
| 7 | Motivo "Outro" sem observação; quantidade `0`, `1,5`, `abc`; custo `0.125` | Envio bloqueado com mensagens nos campos; nenhum `POST` |
| 8 | Saída: campo de custo | Não aparece |
| 9 | Rede cortada no navegador ao registrar Entrada de 1; "Registrar" de novo com os mesmos dados | Aviso de resultado incerto; o segundo `POST` usa a mesma `Idempotency-Key`; o histórico tem um único "+1" |
| 10 | Mais de 25 movimentos (repetir entradas de 1 ou usar uma variante com histórico) | "Mais antigos" carrega a página 2; "Mais recentes" volta |
| 11 | Variante com movimento da produção (se existir na base) | "Entrada da produção"/"Estorno de entrada da produção" no histórico; esses motivos não aparecem no select |
| 12 | Conta B (auditor) | Coluna e página de estoque visíveis; sem "Registrar movimento"; custo nunca exibido |
| 13 | Consultas de estoque atrasadas em 3 s e troca para a Beta antes da resposta | Nenhum saldo/movimento da Alfa na Beta; a página de estoque volta à lista de produtos |
| 14 | Variante arquivada | Saldo e histórico visíveis; sem "Registrar movimento" |
| 15 | Endereço com `varianteId` inválido ou de outro produto | "Esta variante não está disponível." |
| 16 | 320 px | Tabela de variantes, página de estoque, histórico e diálogo sem rolagem horizontal |
| 17 | Console | Nenhuma linha com token, senha ou cabeçalho `Authorization` |

Registrar o resultado em "Evidências da etapa 7" do plano do Admin. A etapa só é marcada como
concluída depois do aceite do lojista.
