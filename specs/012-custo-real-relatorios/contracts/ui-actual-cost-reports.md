# Contrato de UI: custo real, variação e relatórios

Textos em português; estados de carregamento, falha (com "Tentar de novo"), vazio, sem permissão
(`AccessDenied`) e `404`. Tabelas com a classe compartilhada e `data-label` nas células (320 px
sem rolagem horizontal). Testes localizam por papel, rótulo e texto, nunca por classe.

## 1. Subpágina "Custo" da ordem — `/producao/{ordem}/custo`

- Rota: `app/(painel)/producao/[ordemId]/custo/page.tsx` → `costing/ui/OrderCostScreen.tsx`,
  dentro da `OrderFrame` (section `'custo'`).
- Navegação da ordem (`OrderHeader`): aba "Custo" depois de "Entregas", **só** com
  `canSeeActualCost`; preserva `?produto&variante`.
- Sem `canSeeActualCost`: `AccessDenied`, nenhuma consulta de custo.
- Carrega em paralelo custo real e variação; índices de nomes (materiais, centros, máquinas) e,
  só com `resources.employees.read`, colaboradores.
- **Seção "Custo real"** (`h2`):
  - Selo: "Provisório — recalculado a cada consulta" ou "Congelado em {data e hora no fuso da
    loja}".
  - Aviso "Custo incompleto" quando `isComplete = false`.
  - Resumo: "Peças boas", "Peças refugadas", "Custo total", "Custo por peça", "Retrabalho
    (informativo)".
  - Tabela "Composição" (componente → valor; nulos "Indisponível"), total por último.
  - Lista "Pendências" (só se houver), um item por pendência (R11); overhead com link "Taxa de
    overhead" para `/custos/overhead`.
  - Tabela "Linhas do custo": Componente, Origem, Referência (material/máquina/colaborador ou
    "Colaborador oculto"), Quantidade (base + símbolo, e "acima do planejado: X" quando houver) ou
    Horas, Data, Taxa, Valor, "Retrabalho" (Sim/—). Vazia: "Nenhum lançamento de custo ainda."
  - `not_started`: texto "Esta ordem ainda não foi iniciada e não tem custo real." (sem botão de
    tentar de novo), e a seção de variação mostra o mesmo.
- **Seção "Variação padrão × real"** (`h2`):
  - Selo provisório/congelado.
  - Tabela por componente + total: "Padrão unitário", "Padrão ({n} peças)", "Real", "Variação",
    "Variação %". Nulos: "Indisponível"; percentual nulo com padrão zero: "Sem percentual".
    Variação positiva/negativa mostrada com o sinal da API ("−R$ …"), sem cor como único
    indicador.
  - "Preparação planejada: {minutos} (informativa, fora do padrão)"; "Retrabalho: {valor}".
  - Link "Ver custo padrão usado" (R14) ou texto "Custo padrão congelado na liberação".
- Troca de loja: volta a `/producao` (moldura existente); dados descartados.

Identificação da variante nos relatórios: `catalog/ui/useContextVariantSku.ts` (research R7).

## 2. Relatório de custo por ordem — `/custos/relatorios/ordens`

- Rota `app/(painel)/custos/relatorios/ordens/page.tsx` → `costing/ui/OrderCostReportScreen.tsx`.
- Sem `canReadCostReports`: `AccessDenied`, nenhuma consulta.
- Formulário `ReportPeriodForm` (compartilhado em `shared/ui`): "De" e "Até" (`type="date"`),
  legenda "Datas de encerramento em UTC; período de até 366 dias", botão "Consultar". Erros no
  campo (`aria-invalid`, `aria-describedby`): "Informe a data inicial.", "Informe a data final.",
  "Data inválida.", "A data inicial deve ser anterior ou igual à final.", "O período pode ter no
  máximo 366 dias." Enviar atualiza a URL (página volta a 1); a consulta parte da URL.
- Filtro ativo de variante: "Filtrado pela variante {SKU}" ou "Filtrado por uma variante sem
  identificação", com link "Remover filtro".
- Tabela: "Ordem" (link "Ordem {n}" para `/producao/{id}`, com `?produto&variante` quando a
  variante da linha é a da URL com contexto), "Encerrada em" (fuso da loja), "Peças boas",
  "Refugo", "Custo total", "Custo por peça", "Custo padrão", "Variação", "Situação" ("Completo" /
  "Incompleto").
- Paginação: "Página X de Y · Z ordens"; "Anterior"/"Próxima" desabilitados nos limites (R5).
- Vazio: "Nenhuma ordem encerrada neste período."; `422`: "Período inválido para a API." no topo
  do formulário, mantendo os valores.

## 3. Relatório de custo por variante — `/custos/relatorios/variantes`

- Rota `app/(painel)/custos/relatorios/variantes/page.tsx` →
  `costing/ui/VariantCostReportScreen.tsx`. Mesma permissão e formulário.
- Tabela: "Variante" ("Variante sem identificação", ou SKU + "Variante desta página" quando
  `variant_id` = `variante` da URL com contexto), "Ordens", "Incompletas" (com nota "fora das
  médias" quando > 0), "Peças boas (completas)", "Custo real total", "Custo médio por peça",
  "Padrão vigente por peça", "Variação acumulada", ação "Ver ordens" (link para o relatório por
  ordem com o mesmo período e `variante={id}`; com `produto` quando é a variante do contexto).
- Vazio: "Nenhuma variante com ordens encerradas neste período."

## 4. Relatório de produção — `/producao/relatorio`

- Rota `app/(painel)/producao/relatorio/page.tsx` → `production/ui/OutputReportScreen.tsx`.
- Sem `canReadOutputReport`: `AccessDenied`, nenhuma consulta. Nenhum valor de custo.
- Formulário com legenda "Dias em UTC; período de até 366 dias".
- Tabela: "Dia" (data UTC), "Variante" (mesma regra de identificação), "Peças boas", "Peças
  refugadas". Vazio: "Nenhuma produção registrada neste período."
- Troca de loja: volta a `/producao`.

## 5. Pontos de acesso

- `/custos` (`CostsHomeScreen`): cartões "Custo por ordem encerrada" e "Custo por variante", só
  com `canReadCostReports`.
- `/producao` (`OrdersScreen`): link "Relatório de produção" no cabeçalho.
- Ordens da variante (`VariantOrdersScreen`): seção "Relatórios desta variante" com links
  "Produção desta variante" (`/producao/relatorio?variante&produto`, com `production.read`),
  "Custo das ordens encerradas" (`/custos/relatorios/ordens?variante&produto`) e "Custo por
  variante" (`/custos/relatorios/variantes?variante&produto`), estes dois só com
  `canReadCostReports`. Período padrão aplicado pela tela de destino.
