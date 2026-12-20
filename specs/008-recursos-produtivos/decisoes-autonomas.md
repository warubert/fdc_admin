# Decisões autônomas — Etapa 10 (Recursos produtivos)

Registro das decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções,
escolha e justificativa).

## D1 — Portas e deps por agregado (Fase 6, analyze rodada 1)

- **Contexto**: o plano previa um `ResourcesDeps` único, o que obrigaria registrar no store os
  quatro gateways HTTP antes de existirem (F1).
- **Opções**: (a) deps únicas com gateways stub; (b) deps por agregado, registradas por história.
- **Escolha**: (b) `WorkCenterDeps`, `MachineDeps`, `JobFunctionDeps`, `EmployeeDeps`.
- **Justificativa**: mesmo padrão de `materials` (`MaterialCategoryDeps & MaterialDeps`); cada
  história fica testável sozinha e sem código provisório.

## D2 — Página da máquina carrega o índice de centros (Fase 6, analyze rodada 1)

- **Contexto**: a spec pedia indicar centro inativo "quando disponível", sem dizer quando o índice
  é carregado (C1).
- **Opções**: (a) não indicar; (b) consultar o centro individualmente; (c) carregar o índice.
- **Escolha**: (c).
- **Justificativa**: o índice já é necessário para o formulário de edição na mesma página; quem
  abre a página tem `resources.read`; evita uma consulta extra por máquina.

## D3 — `git add -N` no tipo gerado (Fase 6, analyze rodada 1)

- **Contexto**: o gate `git ls-files --error-unmatch` falha para arquivo não versionado, e o
  projeto proíbe commit sem pedido (F2).
- **Opções**: (a) deixar o gate falhar e reportar; (b) `git add -N` só em
  `frontend/src/api/generated/resources.ts`.
- **Escolha**: (b), sem commit.
- **Justificativa**: intenção de adicionar não grava conteúdo nem cria commit; torna o gate
  verificável, como nas etapas anteriores em que os tipos novos foram conferidos antes do commit.

## D4 — Roteiro com backend local condicionado à disponibilidade (Fase 6, analyze rodada 1)

- **Contexto**: a constituição exige validação com o backend local quando a integração faz parte
  do aceite (C2); o agente pode não ter backend no ar nem as credenciais das contas A e B.
- **Opções**: (a) exigir o roteiro como gate; (b) executá-lo se disponível, senão registrar como
  pendente para a sessão de aceite.
- **Escolha**: (b); a etapa não é marcada como concluída sem o roteiro e o aceite do lojista.
- **Justificativa**: igual às etapas 8 e 9, cujo roteiro foi executado depois da implementação e
  antes do aceite.

## D5 — Listas não voltam à página 1 após a troca de loja (Fase 7, implementação US1)

- **Contexto**: `materials` guarda `firstPageRequired` para recomeçar a lista na página 1 sem filtro
  depois da troca de loja; o `data-model.md` de recursos só prevê `listRequired` (página de detalhe
  volta à lista).
- **Opções**: (a) replicar `firstPageRequired` nos cinco slices; (b) manter só `listRequired` e
  deixar a lista, inerte durante a troca, consultar a loja nova com o mesmo endereço.
- **Escolha**: (b).
- **Justificativa**: o modelo aprovado não pede o campo; nada da loja anterior permanece (o slice
  é zerado e respostas atrasadas são descartadas por `settle` e `requestId`); um endereço com
  página alta numa loja menor mostra "Não há mais…" com o link para a primeira página.

## D6 — Fábrica de thunks de recursos e `attempt` próprio (Fase 7, implementação Foundational)

- **Contexto**: cada thunk repetiria `settle` + `rejectWithValue`/`fulfillWithValue`; o `attempt` de
  `catalogHttp` é tipado com o `Result` do catálogo (`CatalogError`), incompatível com
  `ResourceError`.
- **Escolha**: `resources/application/resourcesThunk.ts` expõe fábricas por agregado
  (`createWorkCenterThunk`, …) cujo corpo recebe só `(arg, extra) => Promise<Result<T>>`;
  `catalogThunk.ts` passa a exportar `ThunkTools`; `resourcesHttp.ts` tem seu `attempt` (mesma
  lógica) e reexporta `isRecord`.
- **Justificativa**: remove ~8 linhas repetidas por thunk sem mudar o comportamento do catálogo.

## D7 — Aviso de criação do centro guardado no slice (Fase 7, implementação US1)

- **Contexto**: a criação leva à página do centro, que precisa mostrar "Centro de trabalho
  criado." uma única vez (padrão `materials.notice`), estado não listado no `data-model.md`.
- **Escolha**: `workCenters.notice` (`{ workCenterId, kind: 'created' }`), gravado por
  `createWorkCenter.fulfilled` e limpo por `workCenterNoticeShown`. Máquinas repetem o padrão.
- **Justificativa**: a lista e a página são telas distintas; o aviso é estado compartilhado entre
  elas (AGENTS.md › Estado da aplicação), serializável e zerado na troca de loja.

## D8 — `git diff --exit-code` e o arquivo com `git add -N` (Fase 7)

- **Contexto**: com `git add -N`, o `git diff --exit-code -- src/api/generated` lista
  `resources.ts` como "novo arquivo" (exit 1) até o commit.
- **Escolha**: conferir os quatro tipos antigos sem diferença e que `npm run api:generate` regenera
  `resources.ts` byte a byte (o diff do novo arquivo é o próprio conteúdo versionado); o gate
  completo passa na CI após o commit.

## D9 — Helpers de teste crescem por história (Fase 7)

- **Contexto**: `makeStore` só aceita gateways registrados em `StoreDeps`; registrar gateways de
  máquina, função e colaborador antes de existirem seria código provisório (D1).
- **Escolha**: `renderResources`, `renderWithTwoStores` e `setupResourcesStore` aceitam, por ora,
  só `workCenterGateway`; cada história acrescenta o seu gateway falso (já existem em
  `fakeResourceGateways.ts`), o slice em `resourcesStore.ts` e o registro em `store.ts`.

## D10 — Região de status única na página; `RateSection` avisa por `onNotice` (Fase 7, implementação US2)

- **Contexto**: a página do centro já tem a região `role="status"` (avisos e carregamento); uma
  segunda região na seção de taxas duplicaria o papel e quebraria os testes e a leitura por
  tecnologias assistivas.
- **Escolha**: `RateSection` recebe `onNotice(text)` e a página mostra "Taxa incluída."/"Taxa
  cancelada." na sua região; o carregamento das taxas usa texto simples ("Carregando taxas…").
- **Justificativa**: uma única região viva por página; a máquina (US3) reutiliza a mesma prop.

## D11 — Data UTC "de hoje" lida por thunk e `createRateThunk` (Fase 7, implementação US2)

- **Contexto**: os componentes não acessam `extra.clock`; a seção precisa do "hoje" UTC do relógio
  injetado e as taxas precisam de deps de centro e (depois) de máquina.
- **Escolha**: thunk síncrono `readUtcToday()` (como `issueRateIdempotencyKey`) e fábrica
  `createRateThunk` (hoje com `WorkCenterDeps`; US3 a amplia com `MachineDeps`). Donos `machine`
  devolvem `unexpected` até a US3.
- **Justificativa**: testes determinísticos pelo relógio fixo; sem código de máquina provisório.

## D12 — Texto do botão e do cancelamento de taxa (Fase 7, implementação US2)

- **Contexto**: "Incluir taxa" (seção) e o botão de envio do diálogo teriam o mesmo nome acessível;
  "Cancelar taxa" aparece em cada linha futura.
- **Escolha**: envio do diálogo = "Salvar taxa" (vira "Tentar de novo" após resultado incerto);
  cada linha usa o texto "Cancelar taxa" com `aria-label` "Cancelar taxa de DD/MM/AAAA"; a
  confirmação tem "Voltar" e "Confirmar cancelamento".
- **Justificativa**: nomes distintos por papel; linhas distinguíveis para leitores de tela.

## D13 — Toda recusa ou resultado incerto recarrega o histórico (Fase 7, implementação US2)

- **Contexto**: o contrato pede histórico recarregado após recusa; o resultado incerto pode ter
  sido aplicado no servidor.
- **Escolha**: qualquer falha de inclusão/cancelamento (exceto `404`, que reconsulta o recurso, e
  sessão encerrada) chama `reload()`; em `idempotency_key_reused` a intenção é descartada (chave
  nova na próxima); nas demais falhas a intenção é mantida, e "Tentar de novo" reenvia chave e
  corpo idênticos. A data mínima do diálogo é só orientação (o servidor decide).
- **Justificativa**: usuário vê o estado real; o reenvio idêntico é idempotente no servidor.

## D14 — Rascunho e opções de referência no domínio (Fase 7, implementação US3–US5)

- **Contexto**: o formulário de máquina e o de colaborador escolhem um centro ou uma função, e
  `referenceOptions(index, currentId)` precisa servir aos dois (ordem por código ou por nome).
- **Escolha**: `referenceOptions(items, currentId, sortKey)` genérico em `resourceDraft.ts`
  (ativos + atual inativa, `localeCompare` pt-BR); `validateEmployeeDraft` trata a matrícula como
  opcional (só `too_long`/`control_chars`) e o nome de colaborador vai até 200 caracteres
  (`EMPLOYEE_FIELD_ERRORS`, textos distintos dos de nome de 100).
- **Justificativa**: uma função pura testada serve às duas telas; sem `any` nem duplicação.

## D15 — Taxas passam a depender de `WorkCenterDeps & MachineDeps` (Fase 7, US3)

- **Contexto**: `createRateThunk` só conhecia o centro (D11).
- **Escolha**: `createRateThunk = resourceThunks<WorkCenterDeps & MachineDeps>()`; `loadRateHistory`,
  `loadEffectiveRate`, `addRate` e `cancelRate` escolhem o gateway por `owner.kind`. O histórico
  reutiliza `loadAllPages` (100 por página, teto de 10). `issueRateIdempotencyKey` continua com
  `newIdempotencyKey`, comum aos dois. `StoreDeps` agora é `ResourcesDeps` (os quatro gateways),
  todos registrados em `makeStore`, `recordingStore` e nos helpers de teste.
- **Justificativa**: nenhuma regra de taxa duplicada; o diálogo (`RateSection.AddRateDialog`)
  escolhe `LaborRateDialog` ou `MachineRateDialog` pelo tipo do dono, sem condicional de hooks.

## D16 — Índices por agregado e criação de função no índice (Fase 7, US3–US4)

- **Contexto**: o índice de centros e o de funções são carregados pelas telas (lista, página da
  máquina, lista de colaboradores) e precisam permanecer coerentes depois de editar.
- **Escolha**: `loadIndexPages` (application) é o único laço de páginas de 100 sem filtro de estado,
  teto de 10 e `truncated`; `workCenters.index` e `jobFunctions.index` aplicam `applySaved`
  (centro/função devolvidos pelo servidor) e `createJobFunction.fulfilled` acrescenta ao índice já
  carregado. A página da máquina também carrega o índice de centros (D2) para marcar "(inativo)".
- **Justificativa**: o formulário reflete a situação corrente sem nova consulta em todo salvamento;
  falhas de referência (`inactive_reference`, `404`) recarregam o índice (e mantêm os dados digitados).

## D17 — `404` na edição de colaborador e máquina (Fase 7, US3 e US5)

- **Contexto**: o `PUT` de máquina e de colaborador devolve `404` tanto se o recurso sumiu quanto se
  a referência (centro/função) sumiu (FR-009).
- **Escolha**: o diálogo reconsulta o recurso (`loadMachine` na máquina; novo thunk `loadEmployee`
  no colaborador, sem slice, porque a lista não tem página própria): se o recurso não existe →
  `onGone` ("Este recurso não está disponível." e recarga); se existe → mensagem junto ao campo
  ("Esse centro de trabalho / Essa função não está mais disponível.") e recarga do índice. Na
  criação, o `404` é sempre da referência. Em função (sem referência) o `404` é do recurso.
- **Justificativa**: segue o contrato de UI sem expor dados de outra loja nem nome/matrícula.

## D18 — Avisos e ações das listas de função e colaborador (Fase 7, US4–US5)

- **Contexto**: funções e colaboradores não têm página de detalhe (clarify), então não há aviso
  guardado no slice nem `listRequired`.
- **Escolha**: o aviso de sucesso fica no estado do componente, na região `role="status"` única da
  página, e toda escrita bem-sucedida recarrega a lista; a lista de colaboradores só consulta o
  gateway com `resources.employees.read` e só carrega o índice de funções com `resources.read`;
  sem `resources.read`, mostra "Você precisa de permissão para consultar funções para cadastrar
  colaboradores." e oculta criar e editar (mudar o estado continua disponível com
  `resources.employees.manage`). Os `aria-label` das ações usam o nome só na interface.
- **Justificativa**: menor estado compartilhado (AGENTS.md) e nenhum dado pessoal em endereços,
  logs ou mensagens técnicas; a troca de loja zera `employees` (sem `listRequired`, pois a lista
  não tem detalhe a abandonar).

## D19 — Testes transversais da US6 não revelaram defeitos (Fase 7, T082–T085)

- **Contexto**: T082–T084 cobrem perfis, troca de loja (`twoStores`) e sessão sobre telas já
  implementadas; o esperado era que revelassem lacunas a corrigir em T085.
- **Escolha**: os três arquivos (`rolePermissions`, `ResourcesScreens.tenantSwitch`,
  `ResourcesScreens.session`) passaram sem alteração de código de produção; T085 fechou sem
  mudanças. Conforme D5, as listas **não** voltam à página 1 após a troca: os testes de lista
  verificam que a resposta atrasada é descartada e que a nova loja consulta de novo (a primeira
  consulta pendente, as seguintes vazias), em vez de esperar `router.replace`.
- **Justificativa**: nenhum dado da loja anterior chega à nova (SC-006); reiniciar a página não é
  exigido pelo spec (FR-025 só exige a volta das páginas de centro e máquina).

## D20 — T091 (roteiro com backend local) registrado como pendente (Fase 8, D4)

- **Contexto**: `curl http://localhost:3000/api/v1/health/ready` falhou (conexão recusada, código
  7) e o arquivo de contas citado na memória do usuário
  (`/tmp/claude-1000/s/237770659613/scratchpad/manual/contas.txt`) não existe.
- **Escolha**: conforme D4, o roteiro não foi executado; ficou registrado em "Evidências da etapa
  10" e no relatório como pendente para a sessão de aceite. Nada foi criado nem gravado (sem
  `bootstrap-owner`, sem bases, sem credenciais).
- **Justificativa**: bloqueio externo (serviço e credenciais indisponíveis); a etapa 10 não é
  marcada como concluída.
