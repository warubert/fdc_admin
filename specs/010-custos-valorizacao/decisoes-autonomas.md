# Decisões autônomas — Etapa 12 (Custos e valorização)

Decisões tomadas sem consulta ao usuário depois do clarify, com fase, contexto, opções, escolha e justificativa.

## D1 — Dois domínios novos (`costing` e `valuation`) — plan

- **Contexto**: a etapa mistura custeio (ADR-022) e valorização do Inventory (ADR-018).
- **Opções**: estender `inventory`/`materialStock`; um domínio "custos" único; dois domínios.
- **Escolha**: `frontend/src/costing/` e `frontend/src/valuation/` (research R1).
- **Justificativa**: contratos, permissões e erros distintos; valorização simétrica entre variante e
  material evita duplicação; custo fica fora de slices sem custo (menor risco de vazamento).

## D2 — Exibição com 6/2 casas completando zeros — plan

- **Contexto**: aceite "custos unitários com seis casas e BRL com duas, sem arredondamento".
- **Opções**: mostrar o texto como veio (sem completar); completar zeros; `formatDecimalText`
  (remove zeros).
- **Escolha**: novo `shared/domain/decimalDisplay.ts` que completa zeros até 6 (custos) ou 2 (BRL e
  percentuais), sem cortar nem arredondar textos com mais casas (R3).
- **Justificativa**: completar zeros não muda o valor e cumpre "seis casas"; cortar/arredondar
  violaria o Princípio V.

## D3 — Área "Custos" visível por conjuntos de permissões — plan

- **Contexto**: `navigationAreas` só suporta "qualquer de"; `procurement_manager` tem
  `inventory.costs.read` sem `inventory.stock.read` e veria uma área vazia.
- **Escolha**: campo opcional `anyOfPermissionSets` em `AdminArea`, usado só por "Custos" (R8).
- **Justificativa**: menor extensão que evita oferecer área sem conteúdo; áreas existentes inalteradas.

## D4 — Data de referência da taxa de overhead vinda do servidor — plan

- **Contexto**: estados "Futura"/"Vigente" e a oferta de "Cancelar" dependem de "hoje em UTC".
- **Opções**: relógio do cliente; campo `date` de `GET /overhead-rates/effective`.
- **Escolha**: `date` do servidor (R10); a decisão final continua no `409 rate_already_effective`.
- **Justificativa**: Princípio I; evita divergência de relógio/fuso.

## D5 — Mensagens de `409` da valorização — plan

- **Contexto**: o contrato de estoque não enumera códigos `409` para valorização inicial e reavaliação.
- **Escolha**: guardar o `code` só para escolher mensagens próprias conhecidas, com mensagem genérica
  em português para os demais; a mensagem da API não é exibida (R6).
- **Justificativa**: Princípio II (sem presumir códigos) e decisão D19 da etapa 11 (texto próprio).

## D6 — Lista da loja: duas consultas (totais gerais + materiais) — plan

- **Contexto**: clarify escolheu listar só materiais; `totals` da API cobre só os itens filtrados.
- **Escolha**: `GET /valuation?limit=1` para os totais gerais e `GET /valuation?item_kind=material…`
  para a lista (R13). Lacuna (variante sem identificação) registrada no plano do Admin.
- **Justificativa**: mantém os totais gerais pedidos no plano ("total") sem presumir endpoints.

## D7 — Reuso de índices e hooks da engenharia — plan

- **Contexto**: a composição traz só identificadores de material, centro e máquina.
- **Escolha**: reutilizar `loadMaterialReferences`/`loadWorkCenterReferences`/
  `loadMachineReferences`, o slice `specificationReferences`, `useVariantContext` e
  `useLeaveAfterTenantSwitch` por importação (R7, R14).
- **Justificativa**: sem duplicar consultas nem estado; já limpos na troca de loja.

## D8 — DTOs e gateways HTTP completos na fase fundacional — analyze rodada 1

- **Contexto**: o store (`StoreDeps`) exige gateways completos desde o registro; os métodos estavam
  distribuídos entre as histórias, o que obrigaria stubs.
- **Opções**: stubs temporários; portas que crescem por história; gateways completos na Fase 2.
- **Escolha**: DTOs, gateways e seus testes de contrato na Fase 2 (T009–T012, T020); as histórias
  cuidam de domínio, thunks, slices e UI.
- **Justificativa**: evita código provisório, mantém cada gateway testado contra o contrato inteiro e
  não muda o escopo.

## D9 — Item LOW mantido após o analyze — analyze rodada 2

- **Contexto**: o exemplo de pendência no spec (US1, cenário 3) usa "Centro Costura", e o contrato de
  UI usa "Centro {código nome}".
- **Escolha**: manter; o contrato de UI (`contracts/ui-costs.md`) é a referência de texto exato e o
  spec traz só um exemplo ilustrativo.
- **Justificativa**: não muda comportamento nem testes.

## D20 — `ValuationError.code` guarda qualquer código de `409` — implement (valuation, Fase 2)

- **Contexto**: o contrato de estoque não enumera os códigos `409` (R6); o mapa deve decidir o que guardar.
- **Opções**: lista fechada de códigos conhecidos; guardar qualquer texto não vazio recebido.
- **Escolha**: guardar qualquer `error.code` textual não vazio só em `409`; `422` nunca guarda código; mensagem da API sempre descartada.
- **Justificativa**: a UI escolhe entre mensagens próprias conhecidas e usa a genérica para o resto (R6); uma lista fechada exigiria presumir códigos (Princípio II).

## D21 — DTO de valorização não impõe coerência `has_cost` × valores — implement (valuation, Fase 2)

- **Contexto**: `stock_value`/`average_unit_cost` são nuláveis; data-model diz que são nulos quando `has_cost = false`.
- **Escolha**: validar apenas o formato de cada campo (nulo aceito); não rejeitar combinações incoerentes. A exibição decide por `hasCost`.
- **Justificativa**: o contrato não declara a invariante; rejeitar causaria `unexpected` em respostas legítimas.

## D22 — Slice vazio exporta `Loadable`, `itemKey` e tipos de página; deps do store — implement (valuation, Fase 2)

- **Contexto**: o estado `valuations` tem formato fixo (data-model), mas os thunks de leitura (T068) ainda não existem.
- **Escolha**: `valuationsSlice.ts` exporta `Loadable<T>`, `EntriesPage`, `MaterialListPage` e `itemKey(kind, id)` (`"kind:id"`); sem reducers de thunk nesta fase. `identity/application/testing/recordingStore.ts` ganhou a linha `valuationGateway` (fake) porque `StoreDeps` agora a exige; `store.test.tsx` consulta o gateway por um thunk inline até existirem os thunks reais.
- **Justificativa**: menor mudança para o store compilar e ser testado; os thunks entram na história US5.

## D10 — `CostingError.code` e `kind` do catálogo — implement (Fase 2, costing)

- **Contexto**: o `kind` do erro de engenharia usa `reason`; o data-model de custeio pede `code`. O
  `CatalogErrorKind` do catálogo usa `unauthorized` (não `unauthenticated`).
- **Escolha**: `CostingError { kind: CatalogErrorKind; code?: CostingConflictCode }`; `code` só em `409`
  e só para códigos documentados na operação; `422`, `429` e demais nunca guardam código.
- **Justificativa**: segue o data-model e reaproveita `settle`/`COMMON_ERRORS` do catálogo.

## D11 — `422` → `validation` em todas as operações de custeio — implement (Fase 2, costing)

- **Contexto**: o OpenAPI de custeio documenta `422` em todas as operações (inclusive consultas por id).
- **Escolha**: mapa de status por operação com `422 → validation` em todas e `404` onde há recurso
  por id (`variants/{id}`, `standard-costs/{id}`, `products/{id}`, `cancel`); `409` só em fixar, criar e
  cancelar.
- **Justificativa**: espelha o contrato gerado; o restante vira `unexpected`.

## D12 — Tipo `Loadable`/`LoadedPage` em `costing/state/loadable.ts` — implement (Fase 2, costing)

- **Contexto**: o data-model define `Loadable<T>` para os slices; valorização tem o seu estado próprio.
- **Escolha**: tipos locais de costing (sem compartilhar com `valuation`), evitando acoplamento entre
  domínios; slices vazios só com reset em `tenantContextReset`/`sessionEnded`.
- **Justificativa**: as histórias acrescentam reducers por domínio sem depender um do outro.

## D13 — Fixtures e `twoStores` de costing — implement (Fase 2, costing)

- **Contexto**: T022 pede utilitários de render com `twoStores`.
- **Escolha**: `costing/application/testing/costingFixtures.ts` (ids constantes e fixtures
  completa/incompleta/sem ficha), `fakeVariantCostGateway.ts`, `fakeOverheadRateGateway.ts`,
  `costingStore.ts`; `costing/ui/testing/renderCosting.tsx` e `twoStores.tsx`. `resetNavigation` aceita
  `pathname` para as rotas `/custos/...`. `recordingStore.ts` (identity) ganhou os dois gateways falsos
  de custeio por exigência do tipo `StoreDeps`.
- **Justificativa**: padrão de `engineering/`; `recordingStore` não compilaria sem as deps novas.

## D40 — Validação da taxa de overhead reaproveita o analisador de taxas de recursos — implement (US4)

- **Contexto**: R4 pede 6 casas e parte inteira de até 9 dígitos, o mesmo contrato `^[0-9]{1,9}(\.[0-9]{1,6})?$` das taxas de mão de obra (etapa 10), com `parseDecimalInput`.
- **Opções**: duplicar o analisador em `costing`; importar `parseRateInput` e `parseEffectiveFrom` de `resources/domain`.
- **Escolha**: `overheadRateDraft.ts` importa os dois (domínio puro) e só traduz os erros para os do contrato de UI (`negative`/`ambiguous_dot` → `invalid`; data `invalid` → `out_of_range`, que é a única mensagem de data fora do intervalo/inexistente).
- **Justificativa**: uma única regra decimal/data para taxas; sem dependência de React/Redux entre domínios.

## D41 — Mensagens, intenção e resultado de escrita da taxa de overhead em arquivos próprios — implement (US4)

- **Contexto**: o plano previa acrescentar o texto de overhead à seção final de `costingMessages.ts` e usar `costingIntent` (T042), ambos de outro agente e ainda em edição.
- **Escolha**: `ui/overheadMessages.ts` (+ teste; consulta delega a `costingErrorMessage('query')`), `domain/overheadRateIntent.ts` (+ teste; mesma chave só para o mesmo corpo normalizado, "12,5" ≠ "12,50") e `ui/overheadOutcome.ts`. `costingMessages.ts` e `costingIntent.ts` não foram tocados.
- **Justificativa**: evita edição concorrente; os arquivos podem ser fundidos depois sem mudar comportamento.

## D42 — Fim derivado e estado da taxa cancelada; recarga automática após escrita — implement (US4)

- **Contexto**: R10 define o fim derivado pela próxima taxa ativa; a taxa cancelada não tem fim; depois de incluir/cancelar histórico e vigente ficam obsoletos.
- **Escolha**: `derivedEnd` devolve `'unknown'` ("—") para taxa cancelada, e `'open'` ("Sem fim") só sem sucessora e sem próxima página. Os reducers de incluir/cancelar marcam `history` e `effective` como `idle` (mantendo o valor exibido) e a tela recarrega ao ver `idle`, sem consulta duplicada; trocar de página só consulta quando a página carregada difere da do endereço. Os botões "Tentar de novo" das falhas recarregam as duas consultas.
- **Justificativa**: uma consulta por evento; nenhum piscar da tabela; sem repetição automática de escrita.

## D43 — Tamanho de página e confirmação de cancelamento — implement (US4)

- **Escolha**: 25 por página via `COSTING_PAGE_SIZE`/`costingPageOffset` (já existentes) e `ListPagination` do catálogo ("Página anterior"/"Próxima página", `?pagina=N`; página inválida → `router.replace('/custos/overhead')`). Confirmação de cancelamento: botões "Voltar" e "Cancelar taxa"; erro (inclusive `rate_already_effective`) fica no diálogo e recarrega o histórico; `404` usa "Esta taxa não está disponível.".
- **Justificativa**: o contrato de UI não nomeia os botões nem os rótulos de página da taxa; seguem o padrão da etapa 10 (`CancelRateDialog`).

## D44 — Ícone e teste legado da área "Custos" — implement (US4)

- **Escolha**: ícone `Coins` (lucide) em `AREA_ICONS.costs`; `tenantEntry.test.ts` ("lista padrão") passou a incluir "Custos" por ser consequência direta de a área entrar em `ADMIN_AREAS`. Cartões de `/custos` descrevem cada área e "Estoque valorizado" exige `canReadValuation` (estoque + custos).
- **Justificativa**: a área nova aparece para quem tem `costing.read`; nenhuma outra área mudou.

## D30 — Coluna "Situação" do histórico de padrões mostra "Vigente" ou "Substituído" — implement (US2, costing)

- **Contexto**: o contrato de UI cita só "Vigente" na coluna; o snapshot usa "Vigente"/"Substituído".
- **Opções**: célula vazia para os antigos; ou "Substituído".
- **Escolha**: "Substituído" para os não vigentes.
- **Justificativa**: coerência com o snapshot e sem célula vazia.

## D31 — Resumo do produto mostra só as contagens maiores que zero — implement (US3, costing)

- **Contexto**: o contrato lista as três contagens sem dizer se zeros aparecem.
- **Escolha**: só as contagens > 0; faixas ausentes mostram "Indisponível" (nunca zero).
- **Justificativa**: menos ruído; o aceite não exige linhas zeradas.

## D32 — Cabeçalhos duplicados "Máquina" e mensagens de fixação — implement (US1/US2, costing)

- **Contexto**: a tabela de operações do contrato tem duas colunas chamadas "Máquina" (identificação e custo); o motivo da ação "Fixar" indisponível não tem texto no contrato.
- **Escolha**: manter os cabeçalhos literais do contrato; motivos próprios ("Variante arquivada não recebe custo padrão.", "Sem ficha técnica vigente, não há custo para fixar.", "Resolva as pendências do custo para fixar o custo padrão."). Máquina ausente → "Sem máquina" também na taxa. `costingMessages.ts` guarda `CODE_TEXT` parcial (`Partial<Record<…>>`) para a US4 acrescentar os códigos de overhead e `CostingOperation`.
- **Justificativa**: fidelidade ao contrato; extensibilidade sem conflito.

## D33 — Histórico de padrões com paginação "Anteriores"/"Mais recentes" e custo recarregado por contadores locais — implement (US2, costing)

- **Escolha**: componente próprio (não `ListPagination`) com "Mais recentes" (página−1) e "Anteriores" (página+1); após fixar, custo e histórico são reconsultados por contadores locais (sem estado "idle" obsoleto no slice).
- **Justificativa**: textos do contrato; evita dupla consulta por mudança de estado.

## D50 — Recarga da valorização depois de escritas e de movimentos — implement (valuation, US5/US6)

- **Contexto**: T078 pede recarga de valorização e histórico após escrita; R12 pede recarga após "Movimento registrado.".
- **Escolha**: thunk simples `refreshItemValuation` (consulta item + histórico página 1), despachado pela seção após valorizar/reavaliar e também em resultado incerto; as páginas de estoque incrementam `reloadToken` da seção após movimento registrado ou incerto.
- **Justificativa**: o slice não guarda mutações; recarregar do servidor evita calcular valores no cliente.

## D51 — Valor "atual" da reavaliação é o do momento da abertura — implement (valuation, US6)

- **Contexto**: após resultado incerto a seção reconsulta; se a reavaliação foi aplicada, o valor atual muda e a nova tentativa idêntica seria recusada como "igual".
- **Escolha**: o diálogo recebe um instantâneo do valor em estoque na abertura; a nova tentativa reutiliza chave e corpo (resposta `200` de repetição).
- **Justificativa**: permite confirmar a escrita incerta sem duplicá-la.

## D52 — `/custos/estoque`: nomes e links só com `materials.read` — implement (valuation, US5)

- **Escolha**: sem `materials.read` mostra o id abreviado (8 caracteres + "…") sem link (a página do material negaria acesso); com a permissão, nome do índice `loadMaterialReferences` (inativo recebe "(inativo)"), id abreviado se ausente do índice. Endereço inválido (`?custo`, `?pagina`) é corrigido com `replace` sem consultar. Textos de contagem seguem o contrato literal ("{n} itens ...").

## D53 — Código de movimento do fixture — implement (valuation, US5)

- **Escolha**: fixture `movementEntry` usa `purchase_receipt` (código real do estoque de material); `entries()` com dia de dois dígitos.

## D60 — Renders de catálogo e materiais injetam gateways falsos de custo e valorização — implement

- **Contexto**: `renderProducts` e `renderMaterials` (usados por `renderStockScreen` e
  `renderMaterialStockScreen`) não injetavam `valuationGateway`; testes com `inventory.costs.read`
  montariam a seção contra o gateway HTTP real. A página do produto também consulta custeio.
- **Opções**: injetar só nos testes novos; injetar o padrão falso nos renders compartilhados.
- **Escolha**: `valuationGateway`, `variantCostGateway` e `overheadRateGateway` falsos por padrão nesses renders
  (mesmo problema e correção da D20 da etapa 11).
- **Justificativa**: nenhuma chamada HTTP real nos testes, mesmo com backend local no ar.

## D61 — Testes de papéis, troca de loja e sessão passaram por construção (T075) — implement

- **Contexto**: T072–T074 foram escritos depois das histórias; todos passaram na primeira execução (exceto dois ajustes do próprio teste: id de snapshot não UUID e resposta atrasada reaproveitada na recarga da Beta).
- **Escolha**: nenhuma alteração de código de produção em T075; o comportamento já existia pelas fases anteriores.
- **Justificativa**: o tasks.md prevê esse desfecho. Para provar que os testes podem falhar, foi feita mutação temporária (D62).

## D62 — Verificação por mutação dos testes com desvio de TDD — implement

- **Contexto**: `costingPermissions`, `valuationHttp`, `valuationsSlice`, `overheadMessages`, `overheadRateIntent` e `VariantCostScreen.references.test` nasceram sem ciclo vermelho observado.
- **Escolha**: quebrar temporariamente a implementação, ver o teste falhar e restaurar. Resultados: `canManageCosting` sem `costing.manage` (1 falha); slice sem reset em `sessionEnded` e sem reset em `tenantContextReset` (1 falha cada); HTTP aceitando código em `422` (1 falha); intenção ignorando `effective_from` e reutilizando chave com corpo novo (1 falha cada); `overheadMessages` com incerteza desligada (3 falhas) e com mensagem de `409` genérica trocada (sobreviveu → teste reforçado, agora falha); `useCostReferences` sem checar `materials.read`, sem checar `resources.read` e sem carregar máquinas (1, 2 e 1 falhas).
- **Justificativa**: confirma que cada teste detecta regressões; o único mutante sobrevivente foi corrigido.

## D63 — T089 pendente por backend local indisponível — implement

- **Contexto**: `curl http://localhost:3000/api/v1/health/ready` falhou (conexão recusada).
- **Escolha**: não subir bancos nem rodar bootstrap (handover); T089 fica pendente e registrado no plano do Admin.
- **Justificativa**: bloqueio externo previsto no handover.

## D64 — T089 executado com backend local em base dedicada — validação manual

- **Contexto**: D63 deixou T089 pendente; o usuário pediu para subir o backend e rodar os testes manuais.
- **Opções**: usar uma base compartilhada; usar a base local dedicada `fdc_admin_stage3` já migrada.
- **Escolha**: `docker compose start` + `cargo run` com `.env` gerado no scratchpad apontando para `fdc_admin_stage3`, sem bootstrap; senhas das contas de teste redefinidas pelo fluxo de recuperação (MailCatcher) e guardadas só no scratchpad; dados semeados pela API (sufixo `QA74658`); roteiro automatizado com Playwright.
- **Justificativa**: não toca base compartilhada nem expõe credenciais no repositório.

## D65 — Cabeçalhos curtos e link "Custo" sem quebra; nowrap dos números só a partir de `sm` — validação manual

- **Contexto**: a 1280 px os cabeçalhos curtos da tabela de variantes quebravam no meio da palavra; a 320 px o `whitespace-nowrap` de `COSTING_NUMBER_CLASS` era herdado pelo rótulo `::before` do cartão e estourava a largura (329 px).
- **Opções**: largura mínima por coluna; `whitespace-nowrap` nos cabeçalhos de uma palavra e no link; remover o nowrap dos números.
- **Escolha**: `TABLE_HEADER_NOWRAP_CLASS` (mapa completo, sem concatenar com `TABLE_HEADER_CLASS`) para "Estoque", "Custo", "Estado" e "Ações"; `COSTING_CELL_LINK_CLASS` no link; `COSTING_NUMBER_CLASS` = `tabular-nums sm:whitespace-nowrap`.
- **Justificativa**: menor mudança que corrige os dois tamanhos sem mexer nas outras tabelas.

## D66 — Células da linha de variante sem `key` — validação manual

- **Contexto**: preço, estoque, ficha técnica e custo eram irmãos na mesma `<tr>` com `key={variant.id}`, gerando o aviso do React de keys repetidas (já existia com preço e estoque).
- **Opções**: keys distintas por coluna; remover as keys, pois as células não estão em um array.
- **Escolha**: remover as keys em `ProductVariantsSection`; teste novo em `ProductDetailScreen.cost.test.tsx` falha sem a correção.
- **Justificativa**: key só faz sentido em listas; a linha já tem a key da variante.
