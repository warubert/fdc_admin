# Research: Ficha técnica e roteiro por variante

Decisões técnicas da etapa 11. Cada item: decisão, justificativa e alternativas.

## R1. Domínio novo `frontend/src/engineering/`

- **Decisão**: criar o contexto `engineering` (Product Engineering, ADR-017/021) com as pastas
  `domain/`, `application/`, `infrastructure/`, `state/` e `ui/`, no layout de `resources` e
  `materialStock`.
- **Justificativa**: Princípio VIII (DDD por contexto); o backend separa engenharia de catálogo,
  materiais e recursos, e as etapas 12 e 13 vão ler a versão vigente/aprovada.
- **Alternativas**: dentro de `catalog` (rejeitada: mistura contextos; `catalog.products.*` não
  autoriza ficha, ADR-021).

## R2. Modelo de erro e códigos refinados por operação

- **Decisão**: `EngineeringError = { kind: CatalogErrorKind | EngineeringConflictCode; message?:
string }`. O gateway aceita um código refinado só se ele estiver
  documentado naquela operação do contrato (tabela em
  [engineering-gateway.md](contracts/engineering-gateway.md)); código não documentado no status
  vira o tipo genérico do status (`conflict`/`validation`). O painel usa sempre mensagens próprias em português;
  a mensagem da API (em inglês) não é guardada nem exibida (decisão do usuário em 20/12/2026, após
  o roteiro manual).
- **Justificativa**: Princípio II (não presumir códigos); mesmo padrão de `ResourceError` e do
  `catalogThunkCreator` genérico no erro (etapa 10, R2).
- **Alternativas**: mostrar sempre a mensagem da API (rejeitada: mensagens em inglês e sem padrão
  do painel); nunca mostrar (rejeitada: contraria o aceite).

## R3. Decimais (quantidade, perda e minutos)

- **Decisão**: entrada pelo `parseDecimalInput` compartilhado (`shared/domain/decimalInput.ts`),
  com `dotThreeDigits: 'ambiguous'` e `maxFractionDigits` 6 (quantidade e minutos) ou 4 (perda),
  seguido de regras puras de faixa em `domain/decimalRange.ts` (novo), só por manipulação de
  texto: `isPositiveDecimalText` (algum dígito diferente de zero) e `isBelowHundred` (parte
  inteira sem zeros à esquerda com até dois dígitos), usadas por `domain/specificationDraft.ts`:
  quantidade > 0, perda < 100, minutos ≥ 0 e ao menos um > 0. Não há comparador decimal
  genérico no projeto (`materialStock/domain/decimalText.ts` só soma e testa sinal). Exibição por `formatDecimalText` (agrupa milhar,
  vírgula decimal, remove só zeros à direita). Validação de resposta por `isDecimalText(value,
'free')`.
- **Justificativa**: Princípio V; reaproveita funções já testadas; sem `Number`, `parseFloat`,
  `toFixed` ou `Intl.NumberFormat` em `frontend/src/engineering`.
- **Alternativas**: novo parser (rejeitada: duplicação).

## R4. Edição por diálogos que salvam na hora (clarify)

- **Decisão**: o conteúdo salvo da versão (`SpecificationVersion`) é a única fonte. Funções puras
  em `domain/specificationContent.ts` geram o `ReplaceContentRequest` completo a partir do conteúdo
  salvo e de uma mudança: `withItemAdded`, `withItemReplaced(position)`, `withItemRemoved(position)`,
  `withOperationAdded`, `withOperationReplaced(sequence original)`, `withOperationRemoved`,
  `withNotes`. Itens viram `ItemInput` (sem `position`, `base_unit`, `base_quantity`,
  `gross_base_quantity`), mantendo a ordem; operações viram `OperationInput`. O thunk
  `replaceSpecificationContent` envia com o `revision` do conteúdo salvo; sucesso substitui a
  versão no slice; falha mantém o diálogo aberto com os dados digitados.
- **Justificativa**: o contrato só aceita substituição integral com `revision` (ADR-021);
  clarify escolheu diálogos com salvamento imediato, sem estado pendente fora do diálogo.
- **Alternativas**: edição local com "Salvar" (rejeitada no clarify).

## R5. `stale_revision` e repetição sem chave

- **Decisão**: salvar e aprovar não têm `Idempotency-Key`; nunca são repetidos sozinhos. Em
  `stale_revision`, o diálogo mostra "Esta versão foi alterada em outro lugar. Recarregue para ver
  o conteúdo atual." com o botão "Recarregar versão" (recarrega a versão e fecha o diálogo depois
  da confirmação de descarte). Resultado incerto (rede/`5xx`) no salvar: aviso "Não foi possível
  confirmar se a alteração foi salva." com "Recarregar versão"; não há "Tentar de novo" automático
  com o mesmo `revision`, porque uma repetição já aplicada responde `stale_revision` e o membro
  confere pelo recarregamento.
- **Justificativa**: Princípio V (sem repetição automática); ADR-021 (repetir edição aplicada →
  `stale_revision`).

## R6. Criação com `Idempotency-Key` por intenção

- **Decisão**: `domain/versionIntent.ts` no padrão de `materialIntent`: intenção = chave + pedido
  normalizado (`variantId`, `sourceVersionId | null`, `notes | null`); mesmo pedido reutiliza a
  chave; qualquer diferença gera chave nova. A intenção vive no estado local do diálogo de
  criação (descartada ao fechar com sucesso, na troca de loja e no fim da sessão). Resultado
  incerto mostra "Tentar de novo" com a mesma chave e o mesmo corpo; `idempotency_key_reused`
  descarta a chave (a próxima tentativa gera outra). Chave por `extra.newIdempotencyKey`.
- **Justificativa**: Princípio V, ADR-021; padrão das etapas 7, 9 e 10.

## R7. Referências: materiais, centros e máquinas

- **Decisão**: slice `specificationReferences` no domínio `engineering` com três índices
  (`materials`, `workCenters`, `machines`), cada um `{ items, truncated, load, error, requestId }`,
  carregados por thunks de engenharia que usam os gateways já existentes
  (`MaterialGateway.list` com `status: null`; `WorkCenterGateway.list` e `MachineGateway.list` com
  `status: null`, `workCenterId: null`) em páginas de 100 até a última, teto 1.000, com o helper
  `loadIndexPages` de `resources/application/indexPages.ts` (generalizado só no tipo da página,
  sem mudar comportamento, se necessário). Carregados ao abrir a página da versão, cada um só com
  a permissão de leitura correspondente (`materials.read`, `resources.read`). Sem a permissão, ou
  com referência ausente do índice, a referência aparece como identificador abreviado (8
  primeiros caracteres) com "(não carregado)". Conversões de um material: `MaterialGateway.get`
  sob demanda no diálogo de item (estado local), unidades = `baseUnit` + `conversions[].unitCode`.
- **Justificativa**: FR-008/009/018; respostas de engenharia trazem só IDs; reutiliza gateways e
  helper (SOLID) sem acoplar ao estado de telas de outros domínios (os slices `materials` e
  `machines` têm listas paginadas da própria tela, que seriam sobrescritas).
- **Alternativas**: reutilizar `workCenters.index` (rejeitada para uniformidade e para não
  depender do ciclo de vida da área Recursos); consultar cada referência por `get` (rejeitada:
  N requisições).

## R8. Rotas e páginas (clarify)

- **Decisão**: `src/app/(painel)/produtos/[produtoId]/variantes/[varianteId]/ficha-tecnica/page.tsx`
  (`SpecificationScreen`) e `.../ficha-tecnica/[versaoId]/page.tsx` (`SpecificationVersionScreen`),
  ambas Client Components em `Suspense`, como a página de estoque. A identificação da variante usa
  `loadProduct` + `locateVariant` do catálogo (como `VariantStockScreen`). Paginação da lista por
  `?pagina=N` (`parsePageParam`/`pageOffset`/`hasNextPage`). Helpers de endereço em
  `ui/specificationRoute.ts`.
- **Justificativa**: clarify (rota própria por versão); padrão das páginas existentes.

## R9. Link na tabela de variantes (clarify)

- **Decisão**: `VariantTable` ganha a propriedade opcional `renderSpecification` (célula "Ficha
  técnica" com link `aria-label="Ficha técnica de {SKU}"`), passada por
  `ProductVariantsSection` só com `engineering.read`; sem a propriedade, a coluna não aparece
  (mesmo padrão de `renderStock`, sem mudar comportamento existente). Nenhuma consulta extra.
- **Justificativa**: clarify; Princípio VIII (aberto para extensão).

## R10. Permissões

- **Decisão**: `domain/engineeringPermissions.ts` com `ENGINEERING_READ = 'engineering.read'` e
  `ENGINEERING_MANAGE = 'engineering.manage'`; selectors `selectCanReadSpecifications`
  (`catalog.products.read` + `engineering.read`) e `selectCanManageSpecifications` (+
  `engineering.manage`). Exibir nomes usa `materials.read` e `resources.read` quando houver.
- **Justificativa**: ADR-021, FR-001; `production_manager` tem todas (Ciclo 23).

## R11. Troca de loja e sessão

- **Decisão**: slices `specifications` e `specificationReferences` voltam ao estado inicial em
  `tenantContextReset` e `sessionEnded`; as duas páginas têm cada uma o hook local
  `useLeaveAfterTenantSwitch`, cópia do padrão de `VariantStockScreen` (volta a `/produtos`), como
  as demais páginas de detalhe fazem (sem extrair o hook, para não refatorar telas existentes). Thunks passam por
  `settle` (descarte por `tenantContextVersion`) e consultas usam `extra.requestScope.signal()`.
- **Justificativa**: Princípio III; padrão das etapas anteriores.

## R12. Validação de respostas e endereço

- **Decisão**: DTO estrito (`infrastructure/specificationDto.ts`): enum de estado, origem, tipo e
  unidade; decimais por `isDecimalText(…, 'free')`; inteiros positivos; instantes ISO; versão com
  `variant_id` diferente do pedido, ou com `items`/`operations` fora do formato, → `unexpected`.
  Na página da versão, versão de outra variante (`variant_id` ≠ `varianteId` do endereço) →
  "Esta versão não está disponível.". Identificadores fora do formato UUID não geram consulta.
- **Justificativa**: FR-019, edge cases.

## R13. Datas, autores e textos

- **Decisão**: instantes por `formatOccurredAt` (fuso da loja); autores não exibidos; rótulos:
  estados "Rascunho"/"Aprovada"/"Obsoleta", origem "Vazia"/"Revisão"/"Cópia", tipos "Material
  direto"/"Embalagem de fabricação", unidades pelos rótulos já usados em materiais.
- **Justificativa**: spec (Assumptions, Edge Cases).

## R14. Cópia de outra variante (clarify)

- **Decisão**: diálogo `CopyVersionDialog` em três passos com estado local: produto (índice de
  produtos via `ProductGateway.list` com estado `null`, páginas de 100 até a última, teto 1.000,
  com campo de filtro por nome no cliente), variante (`VariantGateway.list` do produto, páginas de
  100 até a última, excluindo a própria variante), versão (lista de versões da variante de origem,
  páginas de 100, teto 1.000, vigente destacada no topo, número e estado à vista). Criação com
  `source_version_id` e intenção do R6. A revisão usa o mesmo thunk de criação com uma versão da
  própria variante.
- **Justificativa**: clarify (qualquer versão); o catálogo não tem lista global de variantes.
- **Alternativas**: busca no servidor (inexistente no contrato).

## R15. Tipos gerados e CI

- **Decisão**: `api:generate` inclui `../docs/openapi-admin-engineering.yaml` →
  `src/api/generated/engineering.ts`; `.github/workflows/frontend.yml` e `frontend/AGENTS.md`
  incluem o arquivo no `git ls-files --error-unmatch`. O contrato não é alterado.
- **Justificativa**: Princípio II, FR-021.

## R16. Mensagens de recusa

- **Decisão**: `ui/specificationMessages.ts` mapeia cada código para texto em português:
  `duplicate_material` "Este material já está na ficha."; `duplicate_sequence` "Já existe uma
  operação com esta sequência."; `quantity_precision` "A conversão para a unidade-base passaria de
  seis casas decimais. Use outra unidade ou ajuste a quantidade."; `too_many_entries` "A versão
  pode ter até 200 itens e 100 operações."; `draft_already_exists` "Já existe um rascunho aberto.";
  `invalid_transition` "Esta versão não está mais em rascunho. Recarregue para ver o estado
  atual."; `stale_revision` (R5); `inactive_reference` "A ficha usa um material, centro de trabalho ou máquina inativo. Troque a referência ou reative o cadastro e tente de novo."; `archived_variant`
  "Variante arquivada não recebe nova versão nem aprovação."; `unit_not_allowed` "Esta unidade não
  é permitida para o material."; `machine_work_center_mismatch` "A máquina não pertence ao centro
  de trabalho da operação."; `incomplete_specification` "Para aprovar, a versão precisa de ao
  menos um item e uma operação."; `idempotency_key_reused` "Este pedido já foi usado. Confira a
  lista de versões e tente de novo."; mais os genéricos já usados (`401`, `403`, `404`, `503`,
  rede, inesperado). `404` na escrita: "Material, centro, máquina ou versão de origem não está
  disponível.".
