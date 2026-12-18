# Contrato de UI: área "Materiais"

Textos em português; testes localizam por papel, rótulo e texto, nunca por classe.

## Navegação

- `ADMIN_AREAS` ganha `{ id: 'materials', label: 'Materiais', href: '/materiais',
  requiredPermission: 'materials.read' }`, depois de "Produtos". Ativa em `/materiais` e sub-rotas.
- Sem `materials.read`, as três rotas mostram `AccessDenied` ("Você não tem permissão para acessar
  esta área.") e não fazem consulta.

## `/materiais` — MaterialsScreen

- Sobretítulo "MATERIAIS", título "Materiais", link "Categorias de material" →
  `/materiais/categorias`.
- Filtro "Estado" (Todos, Ativos, Inativos) → `?estado=ativo|inativo`; página `?pagina=N`;
  parâmetro inválido corrige o endereço (`replace`). Trocar o filtro volta à página 1.
- Tabela: Nome (link para `/materiais/{id}`), Categoria, Unidade-base (rótulo), Estado ("Ativo" /
  "Inativo"). Em 320 px, linhas empilhadas (estilos de tabela do catálogo).
- Estados: "Carregando…" (`role=status`), falha com "Tentar novamente", vazio "Nenhum material
  cadastrado." (com filtro: "Nenhum material neste estado."). Paginação `ListPagination` com
  rótulo "Paginação dos materiais".
- Com `materials.manage`: botão "Novo material" abre `MaterialFormDialog` (criação). Sem
  categorias de material (índice pronto e vazio): no lugar do formulário, aviso "Cadastre uma
  categoria de material antes de criar materiais." com link "Categorias de material". Índice com
  falha: mensagem de falha com nova tentativa; `truncated`: aviso "Só as primeiras 1.000
  categorias foram carregadas.". Unidades com falha: o formulário mostra a falha com "Tentar
  novamente" e não permite salvar.
- Após trocar de loja: volta à página 1 sem filtro (`firstPageRequired`).

## `MaterialFormDialog` (criação e edição)

- Título "Novo material" / "Editar material". Campos: "Nome" (obrigatório, até 200),
  "Categoria" (select com as categorias do índice, ordem do servidor; opção vazia "Escolha uma
  categoria"), "Unidade-base" (só na criação; select agrupado por dimensão com `optgroup`; dica
  "A unidade-base não poderá ser alterada depois."). Na edição, a unidade-base aparece como texto
  somente leitura.
- Erros por campo: "Informe o nome.", "Use no máximo 200 caracteres.", "Escolha a categoria.",
  "Escolha a unidade-base.".
- Salvar bloqueia o formulário (`aria-busy`), envia uma vez. Sucesso: criação → navega para
  `/materiais/{id}` com aviso "Material criado."; edição → fecha e anuncia "Material atualizado.".
- Erros: `not_found` → junto à categoria "A categoria escolhida não está mais disponível." e
  recarrega o índice; na edição, como o `404` do `PUT` não distingue categoria e material, a página
  também consulta o material de novo e, se ele não existir mais, fecha o diálogo e mostra "Este
  material não está disponível."; `validation` "Não foi possível salvar. Verifique os dados."; comuns e incerto
  "Não foi possível confirmar se o material foi salvo. Confira antes de tentar de novo.".
- Participa de `useUnsavedChanges`.

## `/materiais/[materialId]` — MaterialDetailScreen

- "Voltar aos materiais" (link para a última lista). Sobretítulo "MATERIAL", título = nome,
  dados: Categoria, Unidade-base, Estado (selo).
- Com `materials.manage`: "Editar" (diálogo de edição), "Inativar" (ativo) ou "Reativar"
  (inativo) → `MaterialStatusDialog`.
- Id inválido, `not_found` ou `forbidden` na consulta → "Este material não está disponível." com
  link de volta; outras falhas → mensagem com "Tentar novamente".
- Troca de loja → `router.replace('/materiais')` (fora da verificação de permissão; R7).
- Região de status (`role=status`) anuncia os sucessos.

## `MaterialStatusDialog`

- Inativar: título "Inativar material?", texto "O material continua consultável, mas não aceitará
  novos movimentos de estoque nem será aceito em novas fichas técnicas.", botão "Inativar".
- Reativar: título "Reativar material?", texto "O material volta a aceitar movimentos de estoque e
  fichas técnicas.", botão "Reativar".
- Sucesso: "Material inativado." / "Material reativado."; `not_found` → página "Este material não
  está disponível."; incerto "Não foi possível confirmar se o estado mudou. Confira antes de tentar
  de novo.".

## Seção "Unidades e conversões" (na página do material)

- Lista: para cada conversão (base primeiro), rótulo da unidade, frase `describeConversion`
  ("1 cm = 0,01 m") e, na base, a marca "Unidade-base" sem ação de remover.
- Com `materials.manage`: botão "Habilitar unidade" (abre `EnableConversionDialog`) quando há
  unidades compatíveis; sem compatíveis, texto "Não há outras unidades compatíveis com a
  unidade-base." e sem botão; unidades com falha → mensagem com "Tentar novamente" no lugar do
  botão. Cada conversão não base tem "Remover" (rótulo acessível "Remover {unidade}") →
  `RemoveConversionDialog`.
- `EnableConversionDialog`: select "Unidade" com as compatíveis; envia só o código. Sucesso
  "Unidade habilitada."; `409` "Esta unidade já está habilitada para o material." e `422` "Esta
  unidade não é compatível com a unidade-base do material." → mensagem no diálogo e nova consulta
  do material.
- `RemoveConversionDialog`: "Remover a unidade {rótulo}?", texto "Movimentos e fichas técnicas não
  poderão mais usar esta unidade.", botão "Remover". Sucesso "Unidade removida."; `409` "Esta
  unidade não pode ser removida: ela é a unidade-base ou já foi usada em movimentos de estoque ou
  em fichas técnicas." (a conversão permanece); incerto "Não foi possível confirmar se a unidade
  foi removida. Confira antes de tentar de novo.".

## `/materiais/categorias` — MaterialCategoriesScreen

- "Voltar aos materiais", sobretítulo "MATERIAIS", título "Categorias de material".
- Tabela com Nome e, com `materials.manage`, ações "Renomear" e "Excluir" (rótulos acessíveis com o
  nome). Paginação `?pagina=N` (25), rótulo "Paginação das categorias de material". Vazio "Nenhuma
  categoria de material cadastrada.".
- "Nova categoria" (com `materials.manage`) → `MaterialCategoryFormDialog` ("Nova categoria de
  material" / "Renomear categoria de material"), campo "Nome" (obrigatório, até 100). Erros:
  "Informe o nome.", "Use no máximo 100 caracteres.", `409` junto ao campo "Já existe uma
  categoria de material com esse nome.", `404` "Esta categoria não está mais disponível."
  (recarrega a lista), `validation` "Não foi possível salvar. Verifique o nome.". Sucesso
  "Categoria criada." / "Categoria renomeada.".
- `DeleteMaterialCategoryDialog`: "Excluir a categoria {nome}?", botão "Excluir". `409` "Só é
  possível excluir categorias sem materiais."; `404` remove da lista e informa "Esta categoria não
  está mais disponível."; sucesso "Categoria excluída." (volta uma página se a atual ficar vazia).
- Após trocar de loja: volta à página 1.

## Comuns

- Mensagens comuns reutilizadas: `forbidden` "Você não tem permissão para esta ação.",
  `unauthorized` "Não foi possível confirmar sua sessão. Envie novamente.", `unavailable`
  "Serviço temporariamente indisponível. Tente novamente em instantes.", rede na consulta "Não foi
  possível conectar ao servidor. Verifique sua conexão e tente novamente.".
- Consultas com `forbidden`: "Você não tem permissão para ver os materiais desta loja.".
- Diálogos usam `shared/ui/Dialog`; botões e campos, `shared/ui/styles`; nenhuma classe CSS nova.
- 320 px sem rolagem horizontal; foco volta ao gatilho ao fechar o diálogo.
