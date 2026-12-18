# Quickstart: validar produtos e variantes

Roteiro para provar a Etapa 5 de ponta a ponta. Comportamento em [spec.md](spec.md) e
[contracts/ui-routes.md](contracts/ui-routes.md).

## Pré-requisitos

- Ambiente local da [preparação](../../docs/frontend_admin_plano.md#preparação-local): backend
  irmão com o ciclo 15 (`main` com ADR-016) em `http://localhost:3000`, frontend em
  `http://localhost:5173`, mesmo site.
- Contratos `openapi-admin-catalog.yaml` e `openapi-admin-identity.yaml` v1.2.0 em `docs/` e tipos
  regenerados.
- Base dedicada com as contas das etapas anteriores, sem registrar credenciais:
  - **A**: proprietária da "Loja Alfa" e `catalog_manager` da "Loja Beta";
  - **B**: `auditor` da "Loja Alfa".
- Categorias "Roupas" e "Camisetas" existentes na Loja Alfa (Etapa 4).
- Nunca registrar senhas, tokens ou o cabeçalho `Authorization`.

## Verificações automatizadas (gates da CI)

No diretório `frontend/`:

```bash
npm ci
npm run api:generate && git diff --exit-code src/api/generated
npm run lint
npm run format:check
npm test
npm run build
```

Resultado esperado: tudo passa; os tipos gerados não mudam em relação ao versionado.

## Roteiro com o backend local

Conta A na Loja Alfa, salvo indicação. Registre o resultado de cada linha.

| # | Ação | Esperado |
|---|------|----------|
| 1 | Abrir "Produtos" | Lista (ou vazio com "Novo produto"); área "Produtos" marcada na navegação |
| 2 | Criar "Camiseta básica" só com o nome, cronometrando até criar a primeira variante da linha 5 | Vai para a página do produto: Rascunho, slug `camiseta-basica`, 0 variantes ativas, "Nenhuma variante cadastrada." |
| 3 | Recarregar a página do produto; copiar o endereço e abrir em outra aba | Mesmo produto nas duas |
| 3a | Criar o rascunho "Bermuda", sair (logout), entrar de novo, abrir "Bermuda", criar a variante `berm-38` e ativar (SC-002) | Rascunho encontrado sem perda de dados; variante criada; produto Ativo |
| 4 | Criar outro produto com slug `camiseta-basica` | Mensagem de slug em uso no campo; dados mantidos |
| 5 | Na "Camiseta básica", criar variante `cam-azul-m` com Tamanho M e Cor Azul | SKU exibido `CAM-AZUL-M`; variantes ativas = 1; tempo total desde a linha 2 < 2 min (SC-001) |
| 6 | Criar variante com SKU `CAM-AZUL-M` | Mensagem de SKU em uso no campo SKU |
| 7 | Criar variante `cam-azul-m2` com "tamanho: m" e "COR: azul" | Mensagem de combinação repetida junto às opções |
| 8 | Criar variante `cam-unica` sem opções; tentar duas linhas com nome "Cor" | Sem opções: criada; nomes repetidos bloqueados antes do envio |
| 9 | Editar `CAM-AZUL-M` trocando Tamanho para G | Cor Azul preservada (SC-004) |
| 10 | Renomear o produto para "Camiseta básica lisa" | Slug continua `camiseta-basica` |
| 11 | Em outro produto em rascunho sem variantes, "Ativar" | Orientação antecipada; ao confirmar, mensagem de variante ativa obrigatória com "Adicionar variante" |
| 12 | Ativar "Camiseta básica lisa" | Confirmação com o nome; estado Ativo |
| 13 | Arquivar `CAM-UNICA`, depois tentar arquivar `CAM-AZUL-M` (última ativa) | Primeira: confirmação com avisos e "Variante arquivada.", sem ações na linha; segunda: recusa "Arquive o produto antes" |
| 14 | Arquivar o produto e reativá-lo | Arquivado → Reativar → Ativo |
| 15 | "Editar categorias": marcar "Roupas" e "Camisetas", salvar, recarregar | As duas aparecem, ordenadas por nome |
| 16 | Desmarcar "Roupas" e salvar; depois desmarcar todas e salvar | Só "Camisetas"; depois "Nenhuma categoria associada." |
| 17 | Filtrar por "Rascunho", recarregar, abrir um produto e voltar | Filtro e página mantidos no endereço e no "Voltar aos produtos" |
| 18 | `/produtos?pagina=abc&estado=xyz`, `/produtos?pagina=402`, `/produtos/nao-e-uuid`, `/produtos/<uuid inexistente>` | Página 1 sem filtro; aviso de fim sem erro; "Este produto não está disponível." nos dois últimos |
| 19 | `/categorias?pagina=402` e `?pagina=999999` (História 7) | Aviso de fim, sem erro |
| 20 | Com a página de um produto da Alfa aberta e formulário alterado, trocar para a Beta | Confirmação de descarte; ao confirmar, volta a "Produtos" da Beta, página 1, sem dados da Alfa |
| 21 | Com rede lenta emulada (2,5 s), abrir um produto da Alfa e trocar para a Beta antes da resposta | Nenhum dado da Alfa na Beta |
| 22 | Conta B (auditor) | Listas e página do produto visíveis; nenhuma ação de criar, editar, ativar, arquivar, reativar ou editar categorias |
| 23 | Cortar a rede no navegador ao salvar uma variante | Aviso de resultado incerto; dados mantidos; um único envio |
| 24 | Tela de 320 px: lista, página do produto, formulário de variante e diálogo de categorias | Sem rolagem horizontal |
| 25 | Console do navegador durante o roteiro | Sem tokens, senhas ou cabeçalho `Authorization` |

Cobertos só por testes automatizados com API simulada: código de conflito desconhecido, `404` de
categoria removida durante a edição das associações, teto de 1.000 categorias, `422` genérico da
lista e respostas fora do formato.

## Encerramento

- Registrar as evidências em `docs/frontend_admin_plano.md` ("Evidências da etapa 5"), incluindo
  a correção da Etapa 4 (História 7), e marcar a Etapa 5 concluída só após o aceite.
- Remover os dados criados pela automação (ou usar sufixo próprio) e encerrar o backend usado.
