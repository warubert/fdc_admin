# Contrato: rota, componentes e mensagens de categorias

Superfície exposta ao usuário. Textos em pt-BR. Componentes que usam o store são Client
Components (`'use client'`).

## Rota

| Rota | Arquivo | Acesso | Comportamento |
|------|---------|--------|---------------|
| `/categorias?pagina=N` | `src/app/(painel)/categorias/page.tsx` | Autenticada + loja ativa (grupo `(painel)`) | Renderiza `CategoriesScreen` dentro de `<Suspense>` (lê `useSearchParams`). Sem `catalog.products.read`: `AccessDenied` sem consultas. |

Navegação: área "Categorias" (`FolderTree`) em `ADMIN_AREAS`, exibida só com
`catalog.products.read`; `aria-current` na rota ativa (já tratado pelo `AdminShell`).

## Estados da tela (`CategoriesScreen`)

| Situação | Renderiza |
|----------|-----------|
| Sem permissão de leitura | `AccessDenied` |
| Primeira carga (`page.status = loading`, sem itens) | "Carregando categorias…" (`role="status"`) |
| Carga com itens anteriores | Lista anterior com `aria-busy` e paginação desabilitada |
| Falha | Mensagem por erro + "Tentar novamente" |
| Página 1 vazia | "Nenhuma categoria cadastrada." + (com escrita) botão "Nova categoria" |
| Página N > 1 vazia | "Não há mais categorias." + link "Ir para a primeira página" |
| Itens | Tabela (cabeçalhos Nome, Slug, Categoria pai, Ações) — em telas estreitas vira lista empilhada sem rolagem horizontal |

Coluna "Categoria pai": nome do pai; "—" com texto acessível "Sem categoria pai"; pai fora do
índice → "Categoria não identificada".

Paginação: "Página anterior" (desabilitada na página 1) e "Próxima página" (desabilitada quando a
página tem menos de 25 itens), texto "Página N". Endereço inválido → `router.replace` para
`/categorias` (página 1).

Ações por linha (só com `catalog.products.write`): "Editar" e "Excluir", com o nome da categoria
no rótulo acessível (ex.: "Editar Roupas").

## Componentes

| Componente | Responsabilidade | Requisitos |
|------------|------------------|-----------|
| `CategoriesScreen` | Permissão, leitura de `pagina`, carga de página e índice, estados, região de status, abre diálogos | FR-001…005, FR-003a, FR-021, FR-022 |
| `CategoryTable` | Lista e ações por linha | FR-002, FR-005, FR-006, FR-024 |
| `CategoryPagination` | Anterior/próxima e fim | FR-003 |
| `CategoryFormDialog` | Criar/editar: nome, slug, pai (filtro + seleção), erros de campo, envio único, `useUnsavedChanges`, fechar com confirmação | FR-006…013, FR-007a, FR-010a, FR-014…020 |
| `ParentCategoryField` | Filtro por texto + `select` com "Sem categoria pai"; aviso de opções incompletas; falha do índice com "Tentar novamente" | FR-010, FR-010a |
| `DeleteCategoryDialog` | Confirmação com o nome; envio único; mensagens de recusa | FR-025…027 |
| `Dialog` (`src/shared/ui`) | Modal acessível: foco inicial, `Tab` preso, `Escape`, foco devolvido à ação que abriu (ou ao título da página, se ela não existir mais) | FR-007a, FR-023 |

## Textos de ajuda

- Slug (criação): "Opcional. Em branco, será gerado a partir do nome."
- Slug (edição): "Alterar o nome não altera o slug. Em branco, o slug atual é mantido."
- Opções incompletas: "A loja tem mais de 1.000 categorias; nem todas aparecem nesta lista."

## Mensagens por operação e erro

| Erro | Lista (consulta) | Criar | Editar | Excluir |
|------|------------------|-------|--------|---------|
| `conflict` | — | Campo slug: "Este slug já está em uso por outra categoria." | Igual à criação | "Só é possível excluir categorias sem subcategorias e sem produtos associados." |
| `validation` | "Não foi possível carregar as categorias." | "Não foi possível salvar. Verifique o nome e o slug." | Pai alterado: "Não foi possível salvar. Uma categoria não pode ficar dentro de si mesma nem de uma descendente; verifique também o slug." Senão: igual à criação | — |
| `not_found` | — | Campo pai: "A categoria pai escolhida não está mais disponível." | Categoria existe no índice recarregado: igual à criação; senão fecha e mostra na página: "Esta categoria não está mais disponível." | Fecha e mostra: "Esta categoria não está mais disponível." |
| `forbidden` | `AccessDenied` se a recarga das permissões retirar a leitura; senão "Você não tem permissão para ver as categorias desta loja." | "Você não tem permissão para esta ação." | Igual | Igual |
| `unauthorized` | (renovação do cliente; recusada → login) | "Não foi possível confirmar sua sessão. Envie novamente." | Igual | Igual |
| `unavailable` | "Serviço temporariamente indisponível. Tente novamente em instantes." | Igual | Igual | Igual |
| `network` / `unexpected` | "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente." | "Não foi possível confirmar se a categoria foi salva. Confira a lista antes de tentar de novo." | Igual à criação | "Não foi possível confirmar se a categoria foi excluída. Confira a lista." |

Sucesso (região de status da página): "Categoria criada.", "Categoria atualizada.",
"Categoria excluída.".

Em todos os erros de formulário os dados digitados são mantidos (FR-014…018).

## Acessibilidade e layout

- Campos com `label`; nome obrigatório indicado em texto; erros com `aria-invalid` e
  `aria-describedby`; mensagem de erro geral do formulário com `role="alert"`.
- Diálogos com `role="dialog"`, `aria-modal`, título associado; confirmação de exclusão com o
  nome da categoria no texto.
- Região de status única da página com `aria-live="polite"`.
- Nada de largura fixa que cause rolagem horizontal a 320 px.
