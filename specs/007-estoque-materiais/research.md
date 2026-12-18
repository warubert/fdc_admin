# Research: Estoque de materiais (etapa 9)

## R1 — Domínio próprio `materialStock` em vez de estender `inventory`

- **Decision**: criar `frontend/src/materialStock/` (domain/application/infrastructure/state/ui)
  e o slice `materialStock`.
- **Rationale**: o estoque de variantes (`inventory`) usa quantidades inteiras (`number`),
  `variantId` e motivos da produção de acabados; o de materiais usa texto decimal com seis casas,
  unidade informada × unidade-base, motivos de compra e de consumo/perda/devolução da produção, e
  tem disponibilidade com reservas. Misturar os dois exigiria generalizar tipos já testados
  (SOLID: não alterar comportamento existente para acomodar casos novos). O ADR-007 também separa
  as tabelas de estoque de materiais das de variantes.
- **Alternatives considered**: (a) acrescentar `materials` ao slice `stock` — rejeitado por
  misturar tipos numéricos e decimais no mesmo estado; (b) colocar dentro de `materials/` —
  rejeitado porque `Materials` é o cadastro e `Inventory` é o dono do saldo (ADR-007).
- **Reuso sem alteração**: `MANUAL_REASONS`/`MovementType` (idênticos a `UserMovementReason` e ao
  enum do contrato), `parseUnitCostInput`, `NOTE_MAX_LENGTH`, `formatOccurredAt`,
  `movementTypeLabel`, `issueIdempotencyKey` (de `inventory`); `parseMaterialQuantityInput`,
  `conversionRows`, `formatDecimalText`, `UNIT_SYMBOLS`, `isMaterialId`, `loadMaterial` e o
  material aberto (de `materials`).

## R2 — Material e unidades da página de estoque

- **Decision**: a página carrega o material com o `loadMaterial` existente (`GET
  /admin/materials/{id}`), que traz nome, categoria, unidade-base, estado e conversões
  habilitadas. As unidades do diálogo são `conversionRows(conversions, baseUnit)` (base primeiro,
  depois as habilitadas). Não consulta o catálogo de unidades.
- **Rationale**: o contrato não tem outra fonte para as conversões do material; reusar o estado
  `materials.current` evita duplicar o material em dois slices (ADR-013: sem duplicar dados).
- **Alternatives considered**: guardar o material no slice novo — rejeitado por duplicação.

## R3 — Idempotência por intenção

- **Decision**: `nextMaterialIntent(previous, request, newKey)` reutiliza a intenção quando o
  pedido normalizado (`type`, `quantity`, `unitCode`, `reason`, `note`, `unitCost`) é igual; com
  qualquer diferença gera chave nova. A intenção vive no estado local do diálogo; ao fechar o
  diálogo ou após sucesso ela é descartada. O envio nunca é repetido automaticamente, inclusive
  após `401` (o cliente autenticado só repete `GET`).
- **Rationale**: mesma regra validada na etapa 7 (Princípio V). A comparação é exata sobre o
  texto já normalizado pelo analisador; se duas grafias do mesmo valor ("1,5" e "1,50")
  produzirem textos diferentes, o resultado é uma chave nova — conservador, porque o servidor
  recusa (`409`) chave reutilizada com dados diferentes, mas nunca duplica com a mesma chave.

## R4 — Saldo previsto do ajuste e aritmética decimal

- **Decision**: o saldo previsto (orientação no diálogo) só é mostrado quando a unidade escolhida
  é a unidade-base. A soma usa `addDecimalText`, que converte os dois textos para `BigInt`
  escalado por 10^6 (todas as quantidades do contrato têm no máximo seis casas), soma e volta a
  texto. Sem `Number`/ponto flutuante.
- **Rationale**: Princípio V proíbe ponto flutuante para quantidades; `BigInt` é inteiro exato.
  Na unidade convertida, prever exigiria multiplicar pelo fator e decidir arredondamento — regra do
  servidor (ADR-007 recusa resultado com mais de seis casas); por isso o cliente não prevê.
- **Alternatives considered**: prever em qualquer unidade multiplicando pelo fator — rejeitado
  (risco de divergir da regra do servidor); não mostrar saldo previsto — rejeitado porque o
  aceite da etapa 7 e o spec (US2 cenário 3) pedem a orientação.

## R5 — Formato dos números exibidos

- **Decision**: toda quantidade exibida passa por `formatDecimalText` (milhar com ".", fração com
  ",", sem zeros à direita) mais o símbolo da unidade ("12,5 m"). Sinais com "+" e "−" (U+2212).
  A disponibilidade aceita casas livres (`AvailabilityDecimal`: `^-?[0-9]+(\.[0-9]+)?$`) e é
  exibida sem truncar.
- **Rationale**: mesma convenção dos fatores na etapa 8; sem arredondamento.

## R6 — Disponibilidade

- **Decision**: `GET /admin/inventory/materials/{id}/availability` (contrato de estoque v1.3.0,
  tipos em `inventory.ts`). Exibe físico, reservado e disponível na unidade-base, com o
  disponível negativo destacado como "Falta" (texto + estilo, sem `role="alert"`), e a tabela de
  reservas (origem "Ordem de produção", reservado, consumido, restante = `quantity −
  consumed_quantity` por `addDecimalText` com sinal invertido, data). `reservations_truncated`
  mostra "Há mais reservas ativas do que as listadas." Recarregada após registro com sucesso.
  `503` → `unavailable`; `422` → `validation` (contrato documenta).
- **Rationale**: aceite "disponibilidade negativa é exibida sem erro"; ADR-023 define a fórmula,
  mas o cliente usa os totais do servidor, nunca recalcula disponível (Princípio I). O "restante"
  por reserva é derivação de exibição de dois valores do servidor; se o texto vier fora do padrão,
  a resposta inteira é tratada como fora do formato.
- **Alternatives considered**: não mostrar o restante — mantido como derivação simples e exata
  porque o spec pede "restante".

## R7 — Saída após troca de loja

- **Decision**: a página de estoque usa o mesmo sinal `listRequired` do slice `materials`
  (ligado pela troca de loja) e volta a `/materiais`, com um hook local no componente externo
  (antes da verificação de permissão), no mesmo padrão de `MaterialDetailScreen` e
  `VariantStockScreen`. Nenhum dos dois hooks existentes é extraído (fora do escopo).
- **Rationale**: defeito corrigido na etapa 7 (saída no componente desmontado) e defeito D17 da
  etapa 8 (lista descarta o sinal) mostram que o sinal precisa ser lido fora da verificação de
  permissão; o padrão já está testado.

## R8 — Paginação do histórico

- **Decision**: 25 por página (`limit=25`, `offset` pela página, máximo do contrato 10.000);
  `hasNext` quando a página volta cheia; ações "Mais recentes"/"Mais antigos" como na etapa 7.
  A página do histórico fica no estado do slice, não no endereço (como na etapa 7).

## R9 — Erros e mensagens

- **Decision**: mapeamento por status do contrato: `401` → `unauthorized`, `403` →
  `forbidden`, `404` → `not_found`, `409` → `conflict` (genérico: saldo insuficiente ou chave
  reutilizada — não distingue, como na etapa 7), `422` → `validation`, `503` (só disponibilidade)
  → `unavailable`, rede → `network`, qualquer outro (inclusive `429` e `5xx` não documentados) →
  `unexpected`. No registro, `network`/`unexpected` são "resultado incerto": a mensagem orienta a
  conferir o histórico e tentar de novo com os mesmos dados (mesma chave); saldo e histórico são
  reconsultados.
- **Rationale**: Princípio II (não presumir status); etapa 7 D1.

## R10 — Permissões

- **Decision**: página e ação "Estoque" exigem `materials.read` (para o material) e
  `inventory.stock.read`; registrar exige também `inventory.stock.adjust` e material ativo; custo
  unitário exige também `inventory.costs.read`. Sem `materials.read` → acesso negado (como a área
  Materiais); com `materials.read` e sem `inventory.stock.read` → "Você não tem permissão para
  acessar esta área." e nenhuma consulta de estoque.
- **Rationale**: ADR-003 e ADR-007; `production_manager` tem `materials.read` e "`inventory.read`"
  (Ciclo 23, P1-111; nome tratado como `inventory.stock.read`, decisoes-autonomas.md D1 — o
  painel decide só pelas permissões da sessão, então a premissa afeta apenas as fixtures de teste) e vê a página sem registrar; `procurement_manager` não tem `inventory.stock.read` e
  não vê a página.
