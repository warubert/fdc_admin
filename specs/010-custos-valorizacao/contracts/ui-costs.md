# Contrato de UI: custos e valorização (Etapa 12)

Textos em português; testes localizam por papel, rótulo e texto (nunca por classe).

## Página do produto (`/produtos/{produtoId}`)

- Com `catalog.products.read` + `costing.read`: coluna "Custo" na tabela de variantes com o link
  "Custo de {SKU}" → `/produtos/{produtoId}/variantes/{varianteId}/custo` (sem consulta extra por
  variante); seção "Custo do produto" (`<section aria-labelledby>`), carregando "Carregando
  custo do produto…", falha "Custo do produto indisponível." + "Tentar de novo".
  - Faixas: "Custo estimado: de {min} a {max}" e "Custo padrão: de {min} a {max}" (6 casas), ou
    "Indisponível".
  - Contagens: "{n} com custo incompleto", "{n} sem ficha vigente", "{n} sem custo padrão".
  - `truncated`: "O resumo considera só as 100 primeiras variantes."
  - Tabela: SKU (link para o custo), Situação ("Completo" / "Incompleto" / "Sem ficha vigente"),
    Custo estimado, Custo padrão ("Sem padrão"), Preço ("Sem preço"), Margem estimada e Margem
    padrão ("R$ X · Y %" ou "Indisponível"). Variante arquivada: "(arquivada)" após o SKU.
- Sem `costing.read`: nem coluna, nem seção, nem consulta.

## Custo da variante (`.../variantes/{varianteId}/custo`)

- Cabeçalho: produto, SKU, opções, estado ("Ativa"/"Arquivada"); link de volta ao produto.
- Bloco "Custo estimado": "Ficha versão {N} · taxas de {DD/MM/AAAA}"; estado:
  - completo: "Custo estimado por unidade: {total}";
  - incompleto: "Custo incompleto" + lista "Pendências" (`<ul>`): "Material {nome} sem custo
    médio", "Centro {código nome} sem taxa de mão de obra vigente", "Máquina {código nome} sem
    taxa vigente", "Loja sem taxa de overhead vigente";
  - sem ficha: "Esta variante não tem ficha técnica vigente; não há custo estimado." + link
    "Ficha técnica" se `engineering.read`.
- Composição (`CostComposition`, também no snapshot): tabela "Materiais e embalagens" (Material,
  Tipo, Quantidade-base, Perda planejada, Necessidade bruta, Custo médio, Custo); tabela
  "Operações" (Sequência, Operação, Centro, Máquina, Preparação "(informativo, fora do custo)",
  Minutos por unidade, Taxa de mão de obra, Mão de obra, Taxa da máquina, Máquina); bloco
  "Overhead" (minutos e horas de mão de obra direta, taxa "R$ X por hora", custo); "Totais"
  (Materiais diretos, Embalagem, Mão de obra, Máquinas, Overhead, Total). Nulo → "Indisponível";
  máquina ausente → "Sem máquina". Todas as células com `data-label` (cartões em tela estreita).
- "Preço e margem": "Preço vigente: R$ X" ou "Sem preço"; "Margem estimada" e "Margem padrão":
  "R$ X · Y %" ou "Indisponível — {motivo}" (motivos: "sem preço", "custo incompleto", "sem ficha
  vigente", "sem custo padrão", "preço zero" só para o percentual).
- "Custo padrão vigente": total, "fixado em {instante}", "Ficha versão N", aviso "O custo padrão
  vigente foi calculado com a ficha versão N, que não é mais a vigente." quando aplicável; ou "Sem
  custo padrão.".
- Botão "Fixar custo padrão" (só `costing.manage`; habilitado só com estimativa completa e variante
  ativa; senão texto do motivo). Diálogo: "Fixar o custo estimado de {total} como custo padrão de
  {SKU}?" + "Fixar" / "Cancelar"; sucesso "Custo padrão fixado."; `409` com mensagens:
  `incomplete_estimate` "O custo ficou incompleto. Recarregue o custo e resolva as pendências.",
  `no_current_specification` "A variante não tem mais ficha técnica vigente.", `archived_variant`
  "A variante foi arquivada.", `idempotency_key_reused` "Esta tentativa já foi usada. Feche e tente
  de novo." + botão "Recarregar custo"; resultado incerto: "Não foi possível confirmar se o custo
  padrão foi fixado." + "Tentar de novo" (mesma chave).
- "Histórico de custos padrão": tabela (Fixado em, Ficha, Data das taxas, Total, Situação
  "Vigente"), "Nenhum custo padrão fixado.", paginação "Anteriores"/"Mais recentes" por
  `?pagina=N`; cada linha com link "Ver custo padrão de {instante}".
- Sem permissão: `AccessDenied`; id inválido: "Esta variante não está disponível." sem consulta;
  `404`: idem.

## Snapshot (`.../custo/padroes/{padraoId}`)

- Título "Custo padrão de {SKU}", "Fixado em {instante}", "Ficha versão N" (+ "não é mais a
  vigente"), "Vigente" ou "Substituído", data das taxas, `CostComposition` completa (sem pendências)
  com taxas aplicadas (início da vigência e composição da máquina: depreciação, energia,
  manutenção por hora). Outra variante ou `404`: "Este custo padrão não está disponível.".

## Área "Custos" (`/custos`)

- Menu: item "Custos" com `costing.read` ou com `inventory.costs.read` + `inventory.stock.read`.
- `/custos`: cartões-link "Estoque valorizado" (só com permissões de valorização) e "Taxa de
  overhead" (só com `costing.read`).

## Estoque valorizado (`/custos/estoque`)

- Totais da loja: "Valor total em estoque: R$ X", "{n} itens valorizados", "{n} itens sem custo".
- Nota: "O valor por variante está no estoque de cada variante e no resumo de custo do produto."
- Filtro (`<select>` "Custo": "Todos", "Com custo", "Sem custo") em `?custo=com|sem`.
- Tabela de materiais: Material (link para `/materiais/{id}/estoque`), Quantidade ("{q} {unidade}"),
  Valor ("R$ X" ou "Sem custo"), Custo médio ("R$ X por {unidade}" ou "—"); vazio "Nenhum material
  com estoque nesta seleção."; paginação 25 por `?pagina=N`.

## Taxa de overhead (`/custos/overhead`)

- "Taxa vigente hoje: R$ X por hora de mão de obra direta (desde DD/MM/AAAA)" ou "Nenhuma taxa de
  overhead vigente." Nota: "A taxa cobre custos indiretos (aluguel, administração, energia geral).
  Não inclua depreciação, energia e manutenção das máquinas cadastradas: elas já estão nas taxas
  de máquina."
- Histórico: Início, Fim ("Sem fim" / "—"), Valor por hora (6 casas), Situação, Cancelada em;
  "Nenhuma taxa cadastrada."; ação "Cancelar taxa de {data}" só em "Futura" e com `costing.manage`.
- "Incluir taxa" (só `costing.manage`): diálogo com "Valor por hora (R$)" e "Início da vigência"
  (`type="date"`); erros de campo: "Informe o valor.", "Valor inválido.", "Use até seis casas
  decimais.", "O valor máximo é 999.999.999,999999.", "Informe a data.", "Use uma data entre
  01/01/2000 e 31/12/9999."; `409`: `rate_not_after_latest` "A taxa precisa começar depois da
  última taxa cadastrada.", `rate_before_today` "A nova taxa não pode começar antes de hoje.",
  `idempotency_key_reused` como acima; sucesso "Taxa incluída.".
- Cancelar: confirmação "Cancelar a taxa de R$ X que começaria em DD/MM/AAAA?"; `409
rate_already_effective` "Esta taxa já começou a valer e não pode ser cancelada."; sucesso "Taxa
  cancelada.".

## Seção "Valorização" (estoque da variante e do material)

- Abaixo do histórico de movimentos existente; só com `inventory.stock.read` +
  `inventory.costs.read`.
- Resumo: "Quantidade", "Valor em estoque" ("R$ X" ou "Sem custo"), "Custo médio" ("R$ X por
  unidade" / "por {unidade-base}" ou "—").
- "Histórico valorizado": Data, Tipo, Quantidade (com sinal), Valor (com sinal), Custo unitário,
  Valor após, Custo médio após, Motivo; nulo → "—"; vazio "Nenhum registro valorizado.";
  "Mais antigos"/"Mais recentes" (25).
- "Valorizar saldo" (só `canWriteValuation` e `canOpeningValue`): diálogo "Custo unitário (R$ por
  {unidade})" + para material "Unidade" (unidade-base e unidades habilitadas); sucesso "Saldo
  valorizado.".
- "Reavaliar" (só `canWriteValuation` e `canRevalue`): diálogo "Novo valor em estoque (R$)" (valor
  atual mostrado) e "Motivo" (`maxLength` 500, contador); sucesso "Reavaliação registrada:
  diferença de R$ X." (diferença = `value_delta` da resposta).
- `409` (valorização): mensagem conforme código conhecido ou genérica (research R6); `422`:
  "Confira os dados informados."; incerto: "Tentar de novo" com a mesma chave.
- Após "Movimento registrado." na mesma página, a seção recarrega.
