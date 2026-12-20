# Decisões autônomas — Etapa 11: Ficha técnica e roteiro

Decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções, escolha e
justificativa).

## D1 — Fase 4 (plan): `429` no contrato de engenharia

- **Contexto**: o contrato de engenharia não documenta `429`; a primeira versão da spec citava `429`.
- **Opções**: tratar `429` como limitação com `Retry-After`; tratar como falha inesperada.
- **Escolha**: `429` (e qualquer status não documentado) → `unexpected`.
- **Justificativa**: Princípio II (não presumir respostas) e padrão dos gateways de estoque, preço e
  recursos.

## D2 — Fase 4 (plan): índices de referência próprios do domínio de engenharia

- **Contexto**: respostas de ficha trazem só IDs; não há índice de materiais nem de máquinas, e os
  slices `materials`/`machines` guardam a lista paginada das próprias telas.
- **Opções**: reutilizar slices de outras áreas; consultar cada referência por `get`; índice próprio
  com os gateways existentes.
- **Escolha**: slice `specificationReferences` com índices de materiais, centros e máquinas (páginas
  de 100, teto 1.000), carregados pelos gateways existentes.
- **Justificativa**: não sobrescreve o estado de outras telas, evita N requisições e segue o padrão
  de índice da etapa 10 (research R7).

## D3 — Fase 4 (plan): salvar sem "Tentar de novo"

- **Contexto**: `PUT` e aprovação não têm chave de idempotência; repetir uma edição já aplicada
  responde `stale_revision`.
- **Opções**: oferecer "Tentar de novo" com o mesmo `revision`; oferecer só "Recarregar versão".
- **Escolha**: resultado incerto ou `stale_revision` oferecem "Recarregar versão"; nada é repetido.
- **Justificativa**: Princípio V (sem repetição ambígua); o recarregamento mostra o estado real
  (research R5).

## D4 — Fase 4 (plan): autores não exibidos

- **Contexto**: `created_by`, `approved_by` e `obsoleted_by` são IDs de usuário; gestão de equipe
  está fora do escopo do Admin.
- **Escolha**: não exibir autores; exibir só os instantes.
- **Justificativa**: IDs crus não informam o lojista e não há leitura de equipe no escopo
  (Princípio VII).

## D5 — Fase 6 (analyze r1): material identificado só pelo nome

- **Contexto**: a spec citava "nome e código" do material, mas materiais não têm código no
  contrato de matérias-primas.
- **Escolha**: material exibido pelo nome; centro e máquina por código e nome.
- **Justificativa**: Princípio II (só o que o contrato oferece).

## D6 — Fase 6 (analyze r1): detecção de rascunho aberto

- **Contexto**: a lista de versões é paginada (25) e o contrato não oferece consulta do rascunho
  aberto.
- **Opções**: carregar todas as páginas; usar a página carregada e deixar o servidor decidir.
- **Escolha**: as ações de criação somem quando a página carregada mostra um rascunho; fora dela,
  a recusa `draft_already_exists` é exibida e recarrega a lista. A página da versão carrega a
  primeira página de versões e identifica a variante (para "arquivada").
- **Justificativa**: Princípio I (servidor decide) e simplicidade (Princípio VII); variantes com
  mais de 25 versões são raras.

## D7 — Fase 6 (analyze): itens LOW remanescentes

- Analyze em 2 rodadas (r1: 0 CRITICAL, 1 HIGH, 4 MEDIUM, 4 LOW, todos corrigidos; r2: nenhum
  CRITICAL/HIGH/MEDIUM).
- LOW remanescente: SC-001 (montar e aprovar em < 5 min) só é verificável no roteiro manual do
  quickstart, como nas etapas anteriores; mantido sem tarefa automatizada.

## D8 — Fase 8 (implement): `EngineeringError` herda `CatalogErrorKind`

- **Contexto**: o plano previa uma união própria de `kind`, mas `catalogThunkCreator` (descarte por
  versão de contexto e tratamento de `403`) exige `kind: CatalogErrorKind`.
- **Opções**: união própria com adaptador em cada thunk; reutilizar `CatalogErrorKind` e acrescentar
  `reason?` e `message?`.
- **Escolha**: `EngineeringError { kind: CatalogErrorKind; reason?: EngineeringConflictCode;
message?: string }`. `isUncertain` cobre `network`, `unexpected` e `unavailable`.
- **Justificativa**: reaproveita o `settle` testado das etapas anteriores sem duplicar a regra de
  descarte; o gateway só preenche `reason` com códigos documentados da operação.

## D9 — Fase 8 (implement): `loadIndexPages` generalizado e `createFake` exportado

- **Contexto**: os índices de materiais, centros, máquinas, produtos e variantes têm o mesmo laço
  (páginas de 100, teto 1.000); os fakes de gateway repetiam o mesmo registro de chamadas.
- **Escolha**: `loadIndexPages<T, E>` (erro genérico, comportamento igual) e `Fn`, `Responders` e
  `createFake` exportados de `fakeResourceGateways.ts`, usados pelo fake de engenharia.
- **Justificativa**: Princípio VII (sem duplicar); nenhum teste existente foi alterado.

## D10 — Fase 8 (implement): avisos entregues pelo store e vigente otimista

- **Contexto**: criar e excluir mudam de tela; "Rascunho criado." e "Rascunho excluído." precisam
  aparecer na tela seguinte uma única vez.
- **Escolha**: `specifications.notice` (`'created' | 'draft_deleted' | null`) com a ação
  `specificationNoticeShown`; as telas ajustam o texto na renderização e limpam o aviso num efeito.
  Aprovar também grava a versão como vigente (`current`) e marca a lista como desatualizada; tornar
  obsoleta a vigente a zera.
- **Justificativa**: a tela de destino não conhece a ação; a recarga do servidor confirma o estado.

## D11 — Fase 8 (implement): a página da versão carrega também a vigente

- **Contexto**: "Aprovada — vigente" e "Tornar obsoleta" dependem de saber qual é a vigente.
- **Escolha**: a página da versão consulta `loadCurrentVersion` além da versão e da primeira página
  de versões; enquanto a vigente não chega, a versão aprovada aparece só como "Aprovada".
- **Justificativa**: contrato oferece a consulta e evita inferir "vigente" pelo estado.

## D12 — Fase 8 (implement): adicionar e editar itens e operações dependem do índice

- **Contexto**: sem `materials.read` ou `resources.read` não há nomes nem opções para escolher.
- **Opções**: abrir o diálogo só com identificadores; desabilitar com orientação.
- **Escolha**: "Adicionar item" e "Adicionar operação" ficam desabilitados até o índice
  correspondente carregar (com nota quando falta a permissão), e "Editar" some da linha enquanto o
  índice não está pronto. "Remover" continua disponível (usa o identificador abreviado).
- **Justificativa**: Princípio II/V — não enviar escolhas sem nome; o servidor segue como decisor.

## D13 — Fase 8 (implement): avisos de índice truncado por tipo

- **Contexto**: o contrato de UI cita "Nem todos os materiais/centros/máquinas foram carregados.".
- **Escolha**: uma linha por índice: "Nem todos os materiais foram carregados.", "Nem todos os
  centros de trabalho foram carregados." e "Nem todas as máquinas foram carregadas.".
- **Justificativa**: informa exatamente qual lista está incompleta.

## D14 — Fase 8 (implement): textos e nomes acessíveis

- **Contexto**: o contrato fixa os textos principais, mas não os rótulos de apoio.
- **Escolha**: botões "Tentar de novo" das seções com `aria-label` ("Tentar de novo: versão
  vigente", "Tentar de novo: versões", "Tentar de novo: unidades"); botões de envio "Criar
  rascunho", "Salvar", "Copiar para esta variante"; tabelas com `aria-label` "Itens"/"Operações";
  confirmações "Aprovar versão", "Tornar obsoleta", "Excluir rascunho" e "Remover {nome} da ficha?".
- **Justificativa**: nomes únicos por papel para os testes e para leitores de tela.

## D15 — Fase 9 (converge r1): "Aprovar" exige variante não arquivada e mostra a edição

- **Contexto**: a spec (Edge Cases, FR-012) diz que variante arquivada não tem aprovação e que a
  confirmação exibe o número de edição do conteúdo salvo.
- **Escolha**: "Aprovar" some na variante arquivada, com a nota "Variante arquivada não recebe
  aprovação."; o diálogo mostra "Número de edição do conteúdo salvo: {n}".
- **Justificativa**: segue a spec; a recusa `archived_variant` do servidor continua tratada.

## D16 — Fase 8 (implement): roteiro manual (T081) pendente

- **Contexto**: o arquivo de contas fora do repositório e o backend local não estão disponíveis
  neste ambiente (`/tmp/claude-1000/s/434201998448/scratchpad/val10/` ausente; `/api/v1/health/ready`
  sem resposta).
- **Escolha**: registrar o roteiro como pendente para o aceite do lojista; nenhum dado foi criado,
  nenhuma conta redefinida, nenhum banco criado.
- **Justificativa**: o handover proíbe criar bancos e executar `bootstrap-owner` e manda registrar
  o bloqueio.

## D17 — Fase 8 (implement): ordem de teste e implementação

- **Contexto**: registro de honestidade do TDD.
- **Escolha**: registrar que, em `specificationMessages` e `specificationRoute`, teste e
  implementação foram escritos antes da primeira execução; nos demais módulos o teste falhou antes
  da implementação (exceto nos testes de aprovação e de revisão da página da versão, executados
  só depois de a tela existir; a recusa de teste foi confirmada nos de rascunho e de leitura).
- **Justificativa**: transparência sobre o processo, sem enfraquecer nenhum teste.

## D18 — Pós-implementação: roteiro manual (T081) executado

- **Contexto**: D16 deixou o roteiro pendente por falta de backend e credenciais; o usuário pediu
  para subir o ambiente e rodá-lo.
- **Escolha**: backend local (`fdc_admin_stage3`) e `next dev` iniciados; senhas das contas A e B
  redefinidas pelo fluxo de recuperação (MailCatcher), credenciais só no scratchpad; dados criados
  pela API (sufixo `QA86082`). Resultado: 24 de 24 linhas, registradas em "Evidências da etapa 11".
- **Observação**: a Beta não tem produtos, então a ausência da coluna "Ficha técnica" para o
  `catalog_manager` ficou coberta pelos testes automatizados; o acesso direto foi conferido.

## D19 — Pedido do usuário: recusa por referência inativa em português

- **Contexto**: no roteiro manual, `inactive_reference` exibiu a mensagem da API em inglês ("A
  referenced material, work center or machine is inactive."). O usuário pediu o texto em pt-BR.
- **Escolha**: texto próprio "A ficha usa um material, centro de trabalho ou máquina inativo.
  Troque a referência ou reative o cadastro e tente de novo." em salvar e aprovar; o gateway deixa
  de guardar `error.message` (campo `message` removido de `EngineeringError`). Testes alterados
  primeiro (6 falharam), depois o código.
- **Justificativa**: pedido explícito do usuário; consistência com as demais mensagens do painel.
  Substitui a parte "mensagem da API" do aceite e de R2/R16.

## D20 — Pós-implementação: isolamento do utilitário de teste da engenharia

- **Contexto**: com o backend local no ar, `ProductDetailScreen.specification.test.tsx` falhava:
  `renderEngineering` não injetava portas de preço, estoque e categorias, e o store usava os
  gateways HTTP reais (`401`/`403` reais → tela "sem permissão"). Com o backend desligado, o erro
  de rede passava despercebido.
- **Escolha**: `renderEngineering` injeta `createFakeCategoryGateway`, `createFakePriceGateway` e
  `createFakeStockGateway`; nenhuma asserção foi alterada.
- **Justificativa**: testes não podem depender de serviço externo (Princípio VI); a correção não
  enfraquece nenhuma verificação.
- **Pendência registrada**: oito avisos `react/only-export-components` do oxlint em
  `renderEngineering.tsx` (não bloqueiam o lint; vieram da implementação).
