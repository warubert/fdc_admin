# Decisões autônomas — 004-precos-variantes

Decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções, escolha e justificativa).

## D1 — Fase 4 (plan): `429` na gravação de preço

- **Contexto**: o spec previa mensagem de "muitas requisições" com `Retry-After` no salvar, mas o contrato `PUT /variants/{id}/price` não documenta `429`; o limite existe só nas rotas de autenticação (ADR-012) e o catálogo atual não trata `429`.
- **Opções**: (a) criar um tipo de erro `rate_limited` no catálogo; (b) tratar status não documentado como resposta inesperada (resultado incerto, sem reenvio).
- **Escolha**: (b).
- **Justificativa**: Princípio II proíbe presumir capacidades não documentadas; (b) mantém o padrão dos gateways (`StatusMap` → `unexpected`) e continua seguro (sem repetição automática). Spec ajustado (Edge Cases, FR-013, SC-004).

## D2 — Fase 6 (implement): fronteira entre `VariantTable` e a célula de preço

- **Contexto**: o contrato de UI manda `VariantPriceCell` (em `pricing/ui`) ser a célula "Preço" e `VariantTable` (em `catalog/ui`) não conhecer o domínio de preço.
- **Opções**: (a) `VariantTable` renderiza o `<td>` e recebe só o conteúdo; (b) `VariantTable` recebe `renderPrice(variant)` que devolve a `<td data-label="Preço">` completa e `priceAction(variant)` que devolve `{ label, onClick } | null`.
- **Escolha**: (b); `VariantPriceCell` renderiza o `<td>` (com `aria-busy` na própria célula, como pede o contrato).
- **Justificativa**: mantém `catalog` sem importar `pricing` na tabela (a composição fica em `ProductVariantsSection`) e deixa `aria-busy` na célula, sem prop de estado na tabela.

## D3 — Fase 6 (implement): "sem alteração" em "Alterar preço"

- **Contexto**: FR de salvar sem alteração não envia e fecha sem aviso; faltava definir "sem alteração".
- **Opções**: (a) comparar o valor normalizado com o preço vigente; (b) comparar o texto do campo com o valor inicial (`text === baseline`, o mesmo critério de "sujo" do descarte).
- **Escolha**: (b).
- **Justificativa**: critério único para "sujo" e "sem alteração"; "129,9" contra "129,90" conta como alteração e é enviado, o que é inofensivo (substituição idempotente) e evita comparar valores monetários além do texto.

## D4 — Fase 6 (implement): ajustes em testes existentes por causa do novo slice e da nova coluna

- **Contexto**: `store.test.tsx` lista as chaves do estado, `VariantTable.test.tsx` lista os cabeçalhos/células e `recordingStore.ts` monta `StoreDeps` completo.
- **Escolha**: acrescentar `prices` à lista de chaves, `Preço` aos cabeçalhos/células esperados (com `renderPrice`) e o `createFakePriceGateway()` ao `recordingStore`. Nenhuma verificação foi removida ou enfraquecida; as asserções anteriores continuam e ganharam as novas expectativas.
- **Justificativa**: consequência direta e obrigatória da feature (Princípio VI exige testes atualizados, não enfraquecidos).

## D5 — Fase 6 (implement): T034 sem correção de código

- **Contexto**: os testes de US3 (T031–T033) passaram sem alterar `pricesSlice`, `PriceFormDialog` ou `ProductVariantsSection`, porque `handleFailure` já trata `unauthorized` com a sessão encerrada.
- **Escolha**: registrar que T034 não exigiu mudança de código.

## D6 — Fase 6 (implement): roteiro manual (T039)

- **Contexto**: o backend local respondia `ready`, mas o roteiro exige as contas A/B e as lojas Alfa/Beta, cujas senhas são privadas, e um navegador.
- **Escolha**: não executar nem criar credenciais/bootstrap; registrar o bloqueio externo em "Evidências da etapa 6" e manter as 13 linhas como pendentes de aceite.
- **Justificativa**: o handover proíbe pedir credenciais ao usuário, criar credenciais ou fazer bootstrap.

- **Atualização (18/12/2026)**: com autorização do usuário para usar as credenciais locais da etapa 3, o roteiro foi executado depois do implement: 13 de 13 linhas passaram (evidências no plano do Admin).
