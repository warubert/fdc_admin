# Contrato: rotas, componentes e mensagens de produtos e variantes

Superfície exposta ao usuário. Textos em pt-BR. Componentes que usam o store são Client
Components (`'use client'`). Estilos com Tailwind (ADR-017), reaproveitando
`src/shared/ui/styles.ts` e `src/catalog/ui/categoriesStyles.ts` (combinações de tabela e
paginação passam a um módulo comum do catálogo quando usadas pelas duas áreas).

## Rotas

| Rota | Arquivo | Comportamento |
|------|---------|---------------|
| `/produtos?pagina=N&estado=rascunho\|ativo\|arquivado` | `src/app/(painel)/produtos/page.tsx` | `<Suspense>` + `ProductsScreen`. Sem `catalog.products.read`: `AccessDenied`, sem consultas. |
| `/produtos/{produtoId}` | `src/app/(painel)/produtos/[produtoId]/page.tsx` | `<Suspense>` + `ProductDetailScreen` (lê o id com `useParams`). Sem leitura: `AccessDenied`. |
| `/categorias?pagina=N` | existente | História 7: página acima da 401 mostra o aviso de fim sem consulta; "Próxima página" desabilitada na 401. |

Navegação: área "Produtos" (`Package`) em `ADMIN_AREAS`, só com `catalog.products.read`.
`isAreaActive(area, pathname)` (puro, em `navigation.ts`) marca a área também nas sub-rotas
(`/produtos/{id}`); "Visão geral" continua exigindo correspondência exata.

## `ProductsScreen` — estados

| Situação | Renderiza |
|----------|-----------|
| Sem leitura | `AccessDenied` |
| Primeira carga | "Carregando produtos…" (`role="status"`) |
| Recarga com itens | Lista anterior com `aria-busy`, paginação desabilitada |
| Falha | Mensagem por erro + "Tentar novamente" |
| Página 1 vazia, sem filtro | "Nenhum produto cadastrado." + (com escrita) "Novo produto" |
| Página 1 vazia, com filtro | "Nenhum produto neste estado." + link "Ver todos" |
| Página N > 1 vazia ou além do limite | "Não há mais produtos." + "Ir para a primeira página" |
| Itens | Tabela: Nome (link para a página do produto), Slug, Estado, Variantes ativas — empilhada em telas estreitas |

Filtro: `select` rotulado "Estado" com Todos, Rascunho, Ativo, Arquivado; mudar leva à página 1.
Ação "Novo produto" (com escrita) abre `ProductFormDialog`; sucesso → `router.push` para a
página do produto, com "Produto criado." na região de status dela.

## `ProductDetailScreen` — estados e seções

| Situação | Renderiza |
|----------|-----------|
| Id inválido ou `404` do produto | "Este produto não está disponível." + "Voltar aos produtos" (sem revelar outra loja) |
| Carregando | "Carregando produto…" |
| Falha (não 404) | Mensagem por erro + "Tentar novamente" |
| `listRequired` (troca de loja) | `router.replace('/produtos')` |
| Pronto | Cabeçalho + seções "Variantes" e "Categorias" |

Cabeçalho: link "Voltar aos produtos" (`selectProductsBackHref`), nome (título da página), slug,
selo de estado, variantes ativas. Ações com escrita: "Editar produto" e as transições de
`productTransitions` ("Ativar", "Arquivar", "Reativar"). Com zero variantes ativas e transição
de ativação, texto auxiliar: "É preciso ao menos uma variante ativa para ativar o produto."

Seção "Variantes": tabela SKU, Opções ("Tamanho: M · Cor: Azul"; vazio → "Sem opções"), Estado;
ações por linha só em variantes ativas e com escrita: "Editar" e "Arquivar" com o SKU no rótulo
acessível. "Nova variante" (com escrita). Estados de carregamento, vazio ("Nenhuma variante
cadastrada.") e falha; paginação anterior/próxima com as regras de fim e limite.

Seção "Categorias": lista dos nomes associados ou "Nenhuma categoria associada."; falha na
leitura → mensagem + "Tentar novamente" e **sem** "Editar categorias"; com escrita e leitura
pronta → "Editar categorias".

## Componentes

| Componente | Responsabilidade | Requisitos |
|------------|------------------|-----------|
| `ProductsScreen` | Permissão, `pagina`/`estado` do endereço, carga, estados, filtro, abre criação | FR-001…005 |
| `ProductTable` | Linhas com link, estado e contagem | FR-002, FR-030 |
| `ProductStatusFilter` | Filtro por estado | FR-003 |
| `ListPagination` | Anterior/próxima/fim com limite (substitui a lógica de `CategoryPagination`, que passa a usá-lo) | FR-005, FR-031 |
| `ProductFormDialog` | Criar/editar nome e slug, ajuda do slug, erros de campo, envio único, `useUnsavedChanges` | FR-006…010, FR-024, FR-028 |
| `ProductDetailScreen` | Carga do produto, variantes e categorias; estados; troca de loja; região de status | FR-010a/b, FR-020, FR-022, FR-026 |
| `ProductHeader` | Dados e ações de estado do produto | FR-017, FR-018 |
| `ProductStatusDialog` | Confirmação de ativar/reativar/arquivar com o nome; mensagens de recusa | FR-017…020 |
| `VariantTable` | Lista de variantes e ações | FR-011, FR-030 |
| `VariantFormDialog` | SKU, linhas de opção (adicionar/remover, `datalist` de nomes), erros por linha, envio único, conjunto completo | FR-012…016 |
| `ArchiveVariantDialog` | Confirmação com SKU e avisos de irreversibilidade | FR-019 |
| `ProductCategoriesSection` | Associadas, falha, ação de editar | FR-020a |
| `ProductCategoriesDialog` | Filtro + caixas de seleção, aviso de opções incompletas, envio da lista completa | FR-020b/c |

## Textos de ajuda

- Slug do produto (criação): "Opcional. Em branco, será gerado a partir do nome."
- Slug do produto (edição): "Alterar o nome não altera o slug. Em branco, o slug atual é mantido."
- SKU: "Obrigatório. Será salvo em maiúsculas."
- Opções: "Opcional. Ex.: Tamanho = M, Cor = Azul. Deixe sem opções para um item único."
- Ativar: "O produto passa a ficar ativo no catálogo."
- Arquivar produto: "O produto deixa de ficar ativo. Você pode reativá-lo depois."
- Arquivar variante: "Esta ação não pode ser desfeita no painel. O SKU continua reservado e o
  preço é preservado."
- Categorias incompletas: "A loja tem mais de 1.000 categorias; nem todas aparecem nesta lista."

## Mensagens por erro

| Erro | Consultas | Produto (criar/editar) | Ativar/Reativar | Arquivar produto | Variante (criar/editar) | Arquivar variante | Categorias (salvar) |
|------|-----------|------------------------|-----------------|------------------|-------------------------|-------------------|---------------------|
| `conflict` | — | Campo slug: "Este slug já está em uso por outro produto." | — | — | `duplicate_sku` → campo SKU: "Este SKU já é usado por outra variante da loja, inclusive arquivada."; `duplicate_variant_combination` → opções: "Outra variante deste produto já tem essas opções."; sem `reason` → "Não foi possível salvar: a variante conflita com outra existente." | "Esta é a única variante ativa de um produto ativo. Arquive o produto antes." | — |
| `validation` | "Não foi possível carregar os dados." | "Não foi possível salvar. Verifique o nome e o slug." | "Para ativar, o produto precisa de ao menos uma variante ativa." + ação "Adicionar variante" | — | "Não foi possível salvar. Verifique o SKU e as opções." | — | "Não foi possível salvar as categorias." |
| `not_found` | Produto: "Este produto não está disponível." | Fecha; "Este produto não está disponível." | Igual | Igual | Criar: produto indisponível; editar: "Esta variante ou o produto não está mais disponível." (recarrega) | "Esta variante não está mais disponível." (recarrega) | "Uma das categorias escolhidas ou o produto não está mais disponível. Nenhuma categoria foi alterada." (recarrega) |
| `forbidden` | `AccessDenied` se a recarga das permissões retirar a leitura; senão "Você não tem permissão para ver os produtos desta loja." | "Você não tem permissão para esta ação." | Igual | Igual | Igual | Igual | Igual |
| `unauthorized` | (renovação do cliente) | "Não foi possível confirmar sua sessão. Envie novamente." | Igual | Igual | Igual | Igual | Igual |
| `unavailable` | "Serviço temporariamente indisponível. Tente novamente em instantes." | Igual | Igual | Igual | Igual | Igual | Igual |
| `network`/`unexpected` | "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." | "Não foi possível confirmar se o produto foi salvo. Confira antes de tentar de novo." | "Não foi possível confirmar se o estado mudou. Confira antes de tentar de novo." | Igual | "Não foi possível confirmar se a variante foi salva. Confira antes de tentar de novo." | "Não foi possível confirmar se a variante foi arquivada. Confira." | "Não foi possível confirmar se as categorias foram salvas. Confira antes de tentar de novo." |

Sucesso (região de status): "Produto criado.", "Produto atualizado.", "Produto ativado.",
"Produto reativado.", "Produto arquivado.", "Variante criada.", "Variante atualizada.",
"Variante arquivada.", "Categorias atualizadas.".

Em todos os erros de formulário os dados digitados são mantidos.

## Acessibilidade e layout

- Campos rotulados; obrigatórios indicados em texto; erros com `aria-invalid` e
  `aria-describedby`; cada linha de opção tem rótulos "Nome da opção N" e "Valor da opção N" e
  botão "Remover opção N"; erro geral do formulário com `role="alert"`.
- Diálogos pelo `Dialog` compartilhado (foco inicial, `Tab` preso, `Escape`, foco devolvido à
  ação de origem ou ao título).
- Caixas de seleção de categorias dentro de `fieldset` com `legend`; filtro rotulado.
- Uma região `aria-live="polite"` por página.
- Nada de largura fixa que cause rolagem horizontal a 320 px; tabelas viram listas empilhadas.
