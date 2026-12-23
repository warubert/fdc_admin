# Feature Specification: Custo real e relatórios

**Feature Branch**: `main` (sem branch dedicada; nenhuma branch foi solicitada)

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "Etapa 14 do plano do Admin (docs/frontend_admin_plano.md, linha
'14. Custo real e relatórios'): custo real provisório ou congelado da ordem, variação padrão × real
por componente, relatórios de custo por ordem e por variante e de produção por dia e variante.
Aceite do plano: paginação limitada respeitada; relatórios exigem as permissões de custo e
produção."

**Referências**: [plano do Admin](../../docs/frontend_admin_plano.md) (Etapa 14; "Regras
importantes" — custo só aparece com a permissão de custo e, sem ela, não é exibido nem solicitado;
custo ausente é pendência, nunca zero; BRL com duas casas e custos unitários com seis, em texto
exato e sem ponto flutuante; dados de colaboradores só com `resources.employees.read`; "Gate de
entrega" jornada 2 — "encerrar → conferir o custo real, a variação e a entrada no estoque da
variante"; "Pontos a resolver" 4 e 8 — respostas de produção e custeio trazem só identificadores;
não há consulta de variante por id), [contrato de custeio](../../docs/openapi-admin-costing.yaml)
v1.1.0 (`GET /admin/costing/production-orders/{order_id}/actual-cost`, `.../variance`,
`GET /admin/costing/reports/production-orders`, `GET /admin/costing/reports/variants`),
[contrato de produção](../../docs/openapi-admin-production.yaml) (`GET
/admin/production/reports/output`), [ADR-022](../../docs/decisions/ADR-022-custeio.md) ("Custo
real e variação (Ciclo 22)": componentes, pendências, provisório × congelado, variação, relatórios,
permissões), [ADR-023](../../docs/decisions/ADR-023-producao.md) (relatório de produção; custo
padrão congelado na liberação; encerramento), [ADR-003](../../docs/decisions/ADR-003-autorizacao-equipe-auditoria.md)
(papéis), [ADR-013](../../docs/decisions/ADR-013-estado-frontend-redux.md),
[ADR-024](../../docs/decisions/ADR-024-estilos-frontend-tailwind.md),
[constituição](../../.specify/memory/constitution.md) (v1.3.0, Princípios I a VIII), specs
anteriores de [custos](../010-custos-valorizacao/spec.md) (formatação de custos, "Indisponível",
pendências, permissões de custo, página de padrão congelado) e de
[produção](../011-producao/spec.md) (páginas da ordem com `?produto&variante`, "Variante sem
identificação", índices de nomes de materiais, centros, máquinas e colaboradores).

## Clarifications

### Session 2026-12-23

- Q: Como identificar a variante nas linhas dos relatórios, que trazem só o id da variante, sem consulta de variante por id? → A: Filtro pela variante. Os relatórios gerais mostram "Variante sem identificação" (o relatório por ordem mostra o número da ordem, com link para a ordem); a página da variante ganha acesso aos relatórios já filtrados por ela (custo por ordem e produção), onde o SKU é conhecido e segue na URL (`?produto&variante`). O catálogo nunca é varrido.
- Q: Onde exibir o custo real e a variação padrão × real de uma ordem? → A: Subpágina "Custo" da ordem (`/producao/{ordem}/custo`), ao lado de Apontamentos, Materiais e Entregas, com custo real (componentes, linhas, pendências) e variação; a navegação só a mostra com `costing.read` + `production.read`.
- Q: Onde ficam os três relatórios? → A: Em cada área. Custos ganha `/custos/relatorios/ordens` e `/custos/relatorios/variantes` (`costing.read` + `production.read`); Produção ganha `/producao/relatorio` (`production.read`).
- Q: Como tornar útil o relatório de custo por variante, que não aceita filtro por variante e traz só o id? → A: Detalhar pelas ordens. Cada linha mostra "Variante sem identificação" e um link "Ver ordens" para o relatório por ordem filtrado por aquela variante (mesmo período); quando aberto a partir da página de uma variante (`?produto&variante`), a linha dessa variante aparece com o SKU e destacada.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Custo real da ordem de produção (Priority: P1)

Quem acompanha a fabricação abre uma ordem já iniciada e consulta quanto ela custou de fato:
total, custo por peça boa, composição por componente (materiais diretos, embalagem, perdas de
material, mão de obra, máquina e overhead), custo de retrabalho, as linhas que formam cada
componente e as pendências que deixam o custo incompleto. Enquanto a ordem está em andamento,
pausada ou concluída, o custo é provisório e recalculado a cada consulta; depois do encerramento,
é congelado, com a data do congelamento.

**Why this priority**: é o resultado final da jornada de fabricação do gate de entrega ("encerrar →
conferir o custo real"); sem ele, o ciclo industrial do painel não fecha.

**Independent Test**: com uma ordem em andamento e outra encerrada, abrir o custo real de cada uma
e conferir componentes, total, custo por peça, linhas, pendências e o indicador
provisório/congelado; com uma ordem em rascunho, conferir a mensagem de "ordem não iniciada".

**Acceptance Scenarios**:

1. **Given** uma ordem em andamento com apontamentos e um usuário com `costing.read` e
   `production.read`, **When** ele abre o custo real da ordem, **Then** vê o total, o custo por
   peça, cada componente em BRL exato como a API devolveu, as peças boas e refugadas e o aviso de
   que o custo é provisório.
2. **Given** uma ordem encerrada, **When** o usuário abre o custo real, **Then** vê o custo marcado
   como congelado, com a data e hora do congelamento no fuso da loja.
3. **Given** um apontamento sem taxa ou um consumo de material sem custo, **When** o custo real é
   exibido, **Then** o componente afetado e o total aparecem como "Indisponível" (nunca zero) e a
   lista de pendências explica cada falta em português, com o nome do material ou recurso quando
   conhecido.
4. **Given** uma ordem em rascunho, planejada, liberada ou cancelada, **When** o usuário abre o
   custo real, **Then** vê que a ordem ainda não foi iniciada e não tem custo real (resposta
   `not_started`), sem erro genérico.
5. **Given** as linhas do custo real, **When** são exibidas, **Then** cada uma mostra componente,
   origem (consumo, perda, mão de obra ou máquina), material ou recurso pelo nome, quantidade ou
   horas, data, taxa, valor e a marca de retrabalho; o colaborador só aparece pelo nome para quem
   tem `resources.employees.read` e, sem a permissão, como "Colaborador oculto".
6. **Given** um usuário com `production.read` mas sem `costing.read`, **When** abre a ordem,
   **Then** não vê nenhum acesso ao custo real e nenhuma consulta de custo é feita.

---

### User Story 2 - Variação padrão × real da ordem (Priority: P1)

Na mesma ordem, o usuário compara o custo real com o custo padrão congelado na liberação: para cada
componente e para o total, vê o padrão unitário, o padrão para as peças boas, o real, a variação
(real − padrão) e o percentual, além da preparação planejada e do retrabalho, como informação.

**Why this priority**: a variação é o que o gate de entrega pede conferir junto com o custo real e
é o principal uso gerencial do custo da ordem.

**Independent Test**: com uma ordem encerrada com peças boas, conferir a tabela de variação por
componente e o total, incluindo variação positiva, negativa, percentual nulo (padrão zero) e
componente indisponível.

**Acceptance Scenarios**:

1. **Given** uma ordem iniciada, **When** o usuário abre a variação, **Then** vê, por componente e
   no total, padrão unitário, padrão, real, variação e percentual exatamente como a API devolveu, e
   o indicador provisório/congelado.
2. **Given** um componente real indisponível ou zero peças boas, **When** a variação é exibida,
   **Then** a variação e o percentual desse componente aparecem como "Indisponível", nunca zero.
3. **Given** padrão zero num componente (por exemplo, perdas), **When** a variação é exibida,
   **Then** o percentual aparece como "Sem percentual" (não calculável), e a variação em BRL
   continua visível.
4. **Given** a variação de uma ordem, **When** o usuário quer ver o custo padrão de origem,
   **Then** pode abrir a composição do padrão congelado quando a página conhece o produto e a
   variante da ordem; sem esse contexto, o padrão não é oferecido como link.

---

### User Story 3 - Relatório de custo por ordem encerrada (Priority: P2)

O usuário escolhe um período de encerramento (até 366 dias) e, opcionalmente, uma variante, e vê as
ordens encerradas nesse período com número, data de encerramento, peças boas e refugadas, custo
total, custo por peça, custo padrão, variação total e se o custo está completo, em páginas
limitadas.

**Why this priority**: consolida as ordens encerradas para análise de custo; depende de ordens já
encerradas (US1).

**Independent Test**: com ordens encerradas em datas diferentes, filtrar um período, paginar,
conferir os valores e abrir uma ordem a partir do relatório.

**Acceptance Scenarios**:

1. **Given** ordens encerradas no período, **When** o usuário consulta o relatório, **Then** vê as
   linhas ordenadas do encerramento mais recente para o mais antigo, com os valores exatos e
   "Indisponível" onde a API devolveu nulo, e a indicação de custo incompleto.
2. **Given** mais linhas que o tamanho da página, **When** o usuário navega, **Then** a paginação
   usa 50 linhas por página (padrão do contrato, que aceita no máximo 100) e deslocamento, mostra o
   total e não pede páginas além do total.
3. **Given** um período maior que 366 dias ou data inicial depois da final, **When** o usuário
   consulta, **Then** o formulário recusa antes de enviar com mensagem em português; se a API ainda
   assim responder `422`, a mensagem é exibida sem perder o filtro.
4. **Given** um usuário sem `costing.read` ou sem `production.read`, **When** navega pelo painel,
   **Then** não vê o relatório nem o acesso a ele, e nenhuma consulta é feita; se a API responder
   `403`, vê a mensagem de acesso negado.
5. **Given** uma linha do relatório, **When** o usuário a escolhe, **Then** abre a página da ordem
   correspondente.

---

### User Story 4 - Relatório de custo por variante (Priority: P2)

Para um período de encerramento, o usuário vê, por variante com ordens encerradas, a quantidade de
ordens, as ordens incompletas (fora das médias), as peças boas das ordens completas, o custo real
total, o custo médio ponderado por peça, o custo padrão vigente por peça e a variação acumulada,
em páginas limitadas.

**Why this priority**: indica quais variantes custam acima do padrão; complementa o relatório por
ordem.

**Independent Test**: com ordens encerradas de duas variantes, consultar o período e conferir as
contagens, médias, padrão vigente e variação acumulada, incluindo uma variante com ordem
incompleta.

**Acceptance Scenarios**:

1. **Given** ordens encerradas de várias variantes no período, **When** o usuário consulta,
   **Then** vê uma linha por variante com os valores exatos e "Indisponível" onde a API devolveu
   nulo.
2. **Given** uma variante com ordens incompletas, **When** a linha é exibida, **Then** a contagem de
   incompletas aparece destacada e fica claro que elas não entram nas médias.
3. **Given** uma linha do relatório, **When** é exibida, **Then** a variante aparece como "Variante
   sem identificação", com o link "Ver ordens" para o relatório por ordem filtrado por essa variante
   no mesmo período, sem varrer o catálogo.
4. **Given** o relatório aberto a partir da página de uma variante, **When** a linha dessa variante
   está na página exibida, **Then** ela aparece com o SKU e destacada; as demais seguem sem
   identificação.

---

### User Story 5 - Relatório de produção por dia e variante (Priority: P2)

Quem tem `production.read` escolhe um período (até 366 dias) e, opcionalmente, uma variante, e vê,
por dia (UTC) e variante, as peças boas e as peças refugadas, já líquidas de estornos, sem nenhum
custo, em páginas limitadas.

**Why this priority**: acompanha o volume fabricado, inclusive para perfis sem acesso a custo (por
exemplo, gestor de produção).

**Independent Test**: com entregas e refugos em dias diferentes, consultar o período e conferir as
quantidades por dia, inclusive após um estorno.

**Acceptance Scenarios**:

1. **Given** entregas e refugos no período, **When** o usuário consulta, **Then** vê as linhas do
   dia mais recente para o mais antigo, com peças boas e refugadas inteiras.
2. **Given** um usuário com `production.read` e sem `costing.read`, **When** abre o relatório de
   produção, **Then** consegue consultá-lo e nenhum valor de custo é exibido ou solicitado.
3. **Given** um usuário sem `production.read`, **When** navega pelo painel, **Then** não vê o
   relatório de produção e nenhuma consulta é feita.
4. **Given** período inválido (mais de 366 dias ou início depois do fim), **When** o usuário
   consulta, **Then** o formulário recusa antes de enviar, com mensagem em português.

---

### User Story 6 - Perfis, sessão, troca de loja, contrato e documentação (Priority: P2)

Os papéis enxergam somente o que suas permissões permitem, a troca de loja descarta custos e
relatórios da loja anterior (inclusive respostas atrasadas), a sessão expirada volta ao login, os
tipos do contrato estão em dia e o plano registra as evidências da etapa.

**Why this priority**: requisitos transversais de segurança e isolamento (Princípios I, III e IV) e
de entrega (gates e documentação).

**Independent Test**: repetir as consultas com `auditor`, `production_manager` e um perfil sem
custo; trocar de loja com uma consulta lenta pendente; expirar a sessão durante uma consulta.

**Acceptance Scenarios**:

1. **Given** dados de custo real ou relatório da loja A carregados ou pendentes, **When** o usuário
   troca para a loja B, **Then** nenhum dado da loja A aparece, respostas atrasadas são
   descartadas e as páginas da ordem voltam à lista de produção.
2. **Given** uma consulta que recebe `401` sem renovação possível, **When** a sessão se encerra,
   **Then** o usuário volta ao login e os dados de custo e relatórios são descartados.
3. **Given** uma ordem de outra loja ou inexistente, **When** o usuário abre seu custo real,
   **Then** vê a mesma mensagem de "não encontrado", sem revelar a existência da ordem.
4. **Given** a etapa concluída, **When** os gates do projeto são executados, **Then** os tipos
   gerados de custeio e produção estão atualizados e versionados, e o plano do Admin registra as
   evidências da etapa 14.

---

### Edge Cases

- Ordem `completed` (concluída, ainda não encerrada): custo e variação provisórios.
- Ordem iniciada com zero peças boas: custo por peça e variações indisponíveis; total pode
  existir.
- Custo incompleto com várias pendências do mesmo tipo: cada pendência aparece uma vez por origem,
  com a data quando a API informar (`work_date`).
- Pendência de overhead (`overhead_rate_missing`): explica que falta taxa de overhead vigente na
  data, com acesso à tela de overhead para quem pode consultá-la.
- Linhas com material fora da ficha (consumo excedente): aparecem como material direto, com a
  quantidade acima do planejado quando informada.
- Relatório sem linhas no período: lista vazia com mensagem clara, sem erro.
- Deslocamento além do total (por exemplo, após mudança dos dados entre páginas): o painel volta à
  última página válida sem repetir consultas em laço.
- Datas: o período do relatório é em datas UTC conforme o contrato; o painel deixa isso explícito
  no formulário.
- `429` e `503` em consultas: mensagem compreensível e ação de tentar de novo, sem repetição
  automática em laço.
- Ordem aberta pela lista geral (sem produto/variante na URL): custo real e variação exibidos, com
  a variante sem identificação e sem link para o padrão.
- Tela de 320 px: tabelas de componentes, linhas e relatórios sem rolagem horizontal.

## Requirements _(mandatory)_

### Functional Requirements

**Acesso e permissões**

- **FR-001**: O painel MUST oferecer o custo real e a variação da ordem somente a quem tem
  `costing.read` e `production.read`; sem uma delas, não exibe acesso nem faz a consulta.
- **FR-002**: Os relatórios de custo por ordem e por variante MUST exigir `costing.read` e
  `production.read`; o relatório de produção MUST exigir `production.read` e MUST NOT exibir nem
  solicitar custo.
- **FR-003**: Toda consulta MUST tratar a resposta real da API como definitiva (`401`, `403`,
  `404`, `409 not_started`, `422`, `429`, `503`), com mensagens em português, sem exibir mensagens
  cruas da API nem identificadores de usuário.

**Custo real**

- **FR-004**: O painel MUST exibir, para ordens iniciadas, o custo real: total, custo por peça,
  componentes (materiais diretos, embalagem, perdas de material, mão de obra, máquina, overhead),
  custo de retrabalho, peças boas e refugadas, e o indicador provisório (ordem em andamento,
  pausada ou concluída) ou congelado (encerrada, com data do congelamento).
- **FR-005**: Para ordens não iniciadas (`409 not_started`), o painel MUST informar que a ordem
  ainda não tem custo real, sem tratar como erro genérico.
- **FR-006**: Valor nulo em componente, total, custo por peça ou retrabalho MUST aparecer como
  "Indisponível", nunca como zero; o custo incompleto MUST ser sinalizado.
- **FR-007**: O painel MUST listar as linhas do custo real com componente, origem, nome do material,
  máquina ou colaborador (este só com `resources.employees.read`; senão "Colaborador oculto"),
  quantidade em unidade-base ou horas, quantidade acima do planejado, data, taxa, valor e marca de
  retrabalho; identificadores nunca aparecem como rótulo (referência sem nome conhecido aparece com
  rótulo neutro).
- **FR-008**: O painel MUST listar as pendências do custo real em português, por código
  (`material_without_cost`, `labor_rate_missing`, `machine_rate_missing`,
  `overhead_rate_missing`), com o nome da referência quando conhecido e a data quando informada.

**Variação**

- **FR-009**: O painel MUST exibir a variação padrão × real por componente e no total, com padrão
  unitário, padrão para as peças boas, real, variação e percentual, além da preparação planejada
  (informativa, em minutos) e do retrabalho, e o indicador provisório/congelado.
- **FR-010**: Variação ou percentual nulos MUST aparecer como "Indisponível" ou "Sem percentual"
  conforme a causa documentada (componente indisponível/zero peças × padrão zero), nunca como zero.
- **FR-011**: Quando a página da ordem conhece produto e variante, o painel MUST oferecer acesso à
  composição do custo padrão congelado usado na variação; sem esse contexto, MUST NOT oferecê-lo.

**Relatórios**

- **FR-012**: Os três relatórios MUST exigir período (início e fim, datas UTC, início ≤ fim, no
  máximo 366 dias), validado antes do envio, e respeitar `422` da API sem perder o filtro.
- **FR-013**: Os relatórios MUST paginar com 50 linhas por página (nunca acima do máximo de 100
  do contrato) e deslocamento de no máximo 10.000, exibir o total e nunca solicitar páginas além do total.
- **FR-014**: O relatório de custo por ordem MUST exibir número da ordem, data de encerramento,
  peças boas e refugadas, custo total, custo por peça, custo padrão total, variação total e
  completo/incompleto, e permitir abrir a ordem.
- **FR-015**: O relatório de custo por variante MUST exibir, por variante, ordens, ordens
  incompletas (indicando que ficam fora das médias), peças boas das ordens completas, custo real
  total, custo médio por peça, custo padrão vigente por peça e variação acumulada.
- **FR-016**: O relatório de produção MUST exibir, por dia e variante, peças boas e refugadas, sem
  custo, e aceitar o filtro opcional por variante; o relatório por ordem também aceita esse filtro.
- **FR-017**: A identificação da variante nos relatórios MUST NOT varrer o catálogo nem presumir
  endpoints que o contrato não define: sem contexto, a variante aparece como "Variante sem
  identificação"; com `?produto&variante` na URL (vindo da página da variante), a variante do
  contexto aparece com o SKU. A página da variante MUST oferecer, conforme as permissões, acesso ao
  relatório de custo por ordem e ao relatório de produção filtrados por ela, e ao relatório por
  variante com a linha dela destacada.
- **FR-017a**: Cada linha do relatório de custo por variante MUST oferecer "Ver ordens", que abre o
  relatório de custo por ordem filtrado por aquela variante no mesmo período.
- **FR-017b**: O custo real e a variação MUST ficar numa subpágina "Custo" da ordem, na mesma
  navegação de Apontamentos, Materiais e Entregas, exibida só com `costing.read` +
  `production.read`; os relatórios de custo ficam na área Custos e o de produção, na área Produção,
  cada um visível só com as permissões que exige.
- **FR-018**: O período, a página e o filtro do relatório SHOULD ficar na URL, para que recarregar
  ou compartilhar o endereço reproduza a consulta.

**Formatação e integridade**

- **FR-019**: Valores em BRL MUST ser exibidos com duas casas e custos unitários e taxas com até
  seis, só completando zeros, sem arredondar, sem somar nem recalcular no cliente e sem ponto
  flutuante; percentuais com duas casas, como a API devolveu.
- **FR-020**: Quantidades de peças MUST ser inteiras; quantidades de material e horas MUST ser
  exibidas como texto decimal exato.
- **FR-021**: Datas e horas MUST ser exibidas no fuso da loja, exceto o dia dos relatórios, que é
  uma data UTC exibida como tal.

**Estado, sessão e loja**

- **FR-022**: Dados de custo real, variação e relatórios MUST ser descartados na troca de loja e no
  fim da sessão; respostas de consultas iniciadas na loja anterior MUST ser ignoradas.
- **FR-023**: Ordem de outra loja ou inexistente MUST resultar na mesma mensagem de "não
  encontrado".
- **FR-024**: Nenhuma consulta desta etapa MUST ser repetida automaticamente em laço; nova
  tentativa é ação do usuário (exceto a renovação única de sessão após `401` já existente para
  consultas `GET`).

**Contrato, qualidade e documentação**

- **FR-025**: A integração MUST usar o cliente tipado gerado a partir dos contratos de custeio e
  produção; se a regeneração alterar os tipos, contrato e tipos MUST ser versionados juntos.
- **FR-026**: Todas as telas MUST tratar carregamento, erro, vazio e ausência de permissão, e
  funcionar em 320 px sem rolagem horizontal.
- **FR-027**: O plano do Admin MUST registrar as evidências da etapa 14 (rotas, permissões, gates e
  roteiro manual) ao final.

### Key Entities

- **Custo real da ordem**: ordem (número, estado, variante), provisório/congelado, completo/
  incompleto, peças boas e refugadas, componentes, custo por peça, retrabalho, data de
  congelamento, linhas e pendências.
- **Linha do custo real**: componente, origem (consumo, perda, mão de obra, máquina), referência
  (material, colaborador, máquina, movimento, taxa), quantidade-base, excedente, horas, data, taxa,
  retrabalho, valor.
- **Pendência de custo real**: código, origem, referência e data.
- **Variação**: padrão de origem, peças boas, componentes do padrão unitário, do padrão, do real,
  da variação e do percentual, preparação planejada e retrabalho.
- **Linha do relatório de custo por ordem**, **linha do relatório de custo por variante** e
  **linha do relatório de produção**: conforme FR-014 a FR-016, com página (itens, limite,
  deslocamento, total).

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: No roteiro manual com o backend local, o lojista confere o custo real e a variação de
  uma ordem encerrada e os valores exibidos coincidem 100% com os devolvidos pela API (nenhum
  arredondamento ou recálculo).
- **SC-002**: Em 100% das situações de custo ausente (componente, total, variação), a interface
  mostra "Indisponível" ou "Sem percentual" e nunca "R$ 0,00".
- **SC-003**: Perfis sem `costing.read` não disparam nenhuma requisição de custo real, variação ou
  relatório de custo (verificado nos testes e no roteiro manual).
- **SC-004**: Nenhuma requisição de relatório usa limite acima de 100 nem período acima de 366
  dias; páginas além do total nunca são pedidas.
- **SC-005**: Após trocar de loja, nenhum valor da loja anterior aparece em nenhuma tela desta
  etapa, mesmo com resposta atrasada.
- **SC-006**: Todas as telas da etapa funcionam a 320 px sem rolagem horizontal.
- **SC-007**: Os gates do projeto (lint, formatação, testes, geração de tipos sem diferença e
  build) passam.

## Assumptions

- O backend da `main` já oferece as rotas do Ciclo 22 (custeio v1.1.0 e produção com
  `reports/output`); os contratos em `docs/` estão em dia (etapa 5.1 e etapas 12–13).
- Toda ordem iniciada tem custo padrão congelado (a liberação exige custo padrão vigente,
  ADR-023), então a variação sempre tem padrão de origem.
- Os nomes de materiais, máquinas e colaboradores vêm dos índices já usados nas etapas 8 a 13;
  as respostas de custeio trazem só identificadores.
- O período padrão de um relatório recém-aberto é os últimos 30 dias até hoje (UTC), e o tamanho
  de página padrão é 50 (padrão do contrato).
- Esta etapa só lê dados: não há mutações, portanto não há `Idempotency-Key`.
- Fora de escopo: exportação (CSV/PDF), gráficos, totais calculados no cliente, estoque valorizado
  (já na etapa 12) e relatórios além dos três do contrato.
