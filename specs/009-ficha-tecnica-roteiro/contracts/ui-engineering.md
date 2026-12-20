# Contrato de UI: Ficha técnica e roteiro

Rotas, telas, estados e textos da etapa 11. Testes localizam por papel, rótulo e texto.

## Rotas

| Rota                                                                    | Tela                         | Permissão                                    |
| ----------------------------------------------------------------------- | ---------------------------- | -------------------------------------------- |
| `/produtos/{produtoId}/variantes/{varianteId}/ficha-tecnica`            | `SpecificationScreen`        | `catalog.products.read` + `engineering.read` |
| `/produtos/{produtoId}/variantes/{varianteId}/ficha-tecnica/{versaoId}` | `SpecificationVersionScreen` | idem                                         |

Sem a permissão: `AccessDenied` e nenhuma consulta de engenharia. Identificador fora do formato
UUID: mensagem de indisponível sem consulta. Após troca de loja: volta a `/produtos`.

## Página do produto (alteração)

- Tabela de variantes: coluna "Ficha técnica" só com `engineering.read`; cada linha com o link
  "Ficha técnica" (`aria-label="Ficha técnica de {SKU}"`). Nenhuma consulta extra.

## `SpecificationScreen`

- Cabeçalho: link "Voltar ao produto", eyebrow "Ficha técnica", título com o SKU, linha com nome
  do produto, opções da variante e estado da variante.
- Seção "Versão vigente": carregando ("Carregando ficha técnica…"); falha com "Tentar de novo";
  com vigente: "Versão {n} — vigente", aprovada em {instante}, número de itens e operações e link
  "Ver versão {n}"; sem vigente: "Esta variante não tem ficha técnica vigente. Ela continua
  podendo ser vendida.".
- Seção "Versões": tabela (Versão, Estado, Origem, Observação, Criada em, Aprovada em, Obsoleta
  em), a vigente com o selo "Vigente"; cada número é link para a versão; paginação
  "Paginação das versões" (`?pagina=N`, 25 por página); vazio: "Nenhuma versão cadastrada.";
  falha com "Tentar de novo".
- Ações (só `engineering.manage`): "Novo rascunho vazio" e "Copiar de outra variante". Variante
  arquivada: ações ausentes e a nota "Variante arquivada não recebe nova versão."; rascunho aberto
  na página carregada: ações ausentes, nota "Já existe um rascunho aberto." e link para ele.

## `SpecificationVersionScreen`

- Identifica a variante como a ficha (`loadProduct` + `locateVariant`), para o estado da variante
  (arquivada) e o link de volta, e carrega a primeira página de versões (25) para saber se há
  rascunho aberto.
- Cabeçalho: "Voltar à ficha técnica", título "Versão {n}", selo de estado ("Rascunho",
  "Aprovada — vigente", "Aprovada", "Obsoleta"), origem (com link para a versão de origem quando
  for da mesma variante), observação, instantes.
- Aprovada/obsoleta: nota "Versões aprovadas e obsoletas não mudam. Para alterar, crie uma
  revisão." e nenhuma ação de edição, exclusão ou aprovação.
- Seção "Itens": tabela (Material, Tipo, Quantidade, Na unidade-base, Perda planejada,
  Necessidade bruta e, no rascunho com `engineering.manage`, Ações "Editar"/"Remover" com
  `aria-label` contendo o material); vazio: "Nenhum item.". Botão "Adicionar item" no rascunho.
- Seção "Operações": tabela (Sequência, Operação, Centro de trabalho, Máquina, Preparação,
  Tempo por unidade e Ações no rascunho); vazio: "Nenhuma operação.". Botão "Adicionar operação".
- Aviso de índices: "Nem todos os materiais/centros/máquinas foram carregados." quando
  `truncated`; referência ausente: "{8 caracteres} (não carregado)"; inativa: " (inativo)".
- Ações da versão (só `engineering.manage`):
  - rascunho: "Editar observação", "Aprovar" (confirmação "Aprovar a versão {n}? Ela passará a
    ser a vigente e a versão vigente atual ficará obsoleta."), "Excluir rascunho" (confirmação);
  - aprovada vigente: "Tornar obsoleta" (confirmação "A variante ficará sem ficha técnica vigente
    e continuará podendo ser vendida.") e "Criar revisão";
  - aprovada não vigente e obsoleta: "Criar revisão".
  - Criar revisão: ausente para variante arquivada ou com rascunho aberto (mesmas notas).
- Após excluir: volta à `SpecificationScreen` com "Rascunho excluído.". Após criar (vazio,
  revisão, cópia): vai para a nova versão com "Rascunho criado.". Após aprovar: "Versão aprovada.".
  Após obsoletar: "Versão tornada obsoleta.". Após salvar item/operação/observação: "Ficha
  salva.". Avisos em `role="status"`.

## Diálogos

- `ItemDialog` ("Adicionar item"/"Editar item"): Material (`select` com ativos e o atual inativo
  indicado), Tipo (Material direto / Embalagem de fabricação), Quantidade por unidade da
  variante, Unidade (`select`: base + conversões do material, carregadas ao escolher; "Carregando
  unidades…"; falha com "Tentar de novo"), Perda planejada (%) com padrão "0". Trocar o material
  limpa a unidade não permitida. Remover item: confirmação "Remover {material} da ficha?".
- `OperationDialog`: Sequência, Nome da operação, Centro de trabalho (ativos + atual inativo),
  Máquina ("Sem máquina" + ativas do centro + atual), Preparação por lote (min), Tempo por
  unidade (min). Trocar o centro limpa a máquina de outro centro.
- `NotesDialog`: Observação (até 1.000 caracteres).
- `CreateVersionDialog` (vazio e revisão): Observação opcional; botão "Criar rascunho".
- `CopyVersionDialog`: passo 1 "Produto" (filtro por nome e lista; aviso de teto), passo 2
  "Variante" (SKU e opções; a própria variante fora da lista), passo 3 "Versão" (número, estado,
  vigente no topo com "Vigente"), Observação opcional, "Copiar para esta variante".
- Comum: erros por campo com `aria-invalid` e `aria-describedby`; recusas do servidor no topo do
  diálogo (`role="alert"`), com texto próprio também em `inactive_reference`; `stale_revision` com
  "Recarregar versão"; resultado incerto na criação com "Tentar de novo" (mesma chave); no
  salvar, aviso de resultado incerto com "Recarregar versão"; enviar bloqueado e `aria-busy`
  durante o envio; fechar com dados digitados pede confirmação de descarte
  (`useConfirmDiscard`).

## Mensagens

Ver [research.md](../research.md) R16 e R5. Genéricas reutilizam o padrão das etapas anteriores
(sessão expirada → login; sem permissão; indisponível; muitas tentativas; serviço indisponível;
falha de conexão).

## Layout

Tabelas com as classes compartilhadas (cartões em tela estreita, `data-label` em todas as
células); diálogos no tamanho dos de materiais; 320 px sem rolagem horizontal.
