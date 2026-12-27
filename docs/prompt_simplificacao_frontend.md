# Prompt: adaptar o Admin à simplificação do backend (ADR-027)

Você vai adaptar o frontend Admin (`fdc_admin`) à refatoração de simplificação
do backend. Leia este prompt inteiro antes de começar e siga o
[`frontend/AGENTS.md`](../frontend/AGENTS.md) em tudo que ele não contradiz
aqui.

## Contexto

O backend ficou muito mais simples. Ele removeu recursos produtivos, ficha
técnica, custeio, produção, valorização do estoque e disponibilidade de
material. O novo modelo é:

- **Produto:** nome, descrição, preço (BRL), categorias e variantes.
- **Variante:** nome, opções, SKU, preço próprio opcional (substitui o do
  produto), fotos, estoque (um número com histórico), lista de materiais,
  custo de mão de obra, custo de máquina e percentual de perda. O backend
  calcula o custo total e a margem.
- **Material:** ganha um custo unitário, vindo da última compra ou editado à
  mão.
- **Pedido:** ainda não existe; virá com a Parte 2 do backend.

As mudanças já estão em `main` no backend (PRs #91 a #97). As rotas removidas
respondem `404`. Telas que as usam estão quebradas hoje.

## O que já foi feito neste repositório

Os documentos de `docs/` foram sincronizados com o backend. As mudanças estão
na árvore de trabalho e **ainda não foram commitadas**:

- atualizados: arquitetura, planos das Partes 1 a 3, relatório de saída, ADRs
  003, 005, 008, 017, 018, 019, 021, 022, 023 e 025, e os contratos
  `openapi-admin-catalog.yaml` (2.3.0), `-identity` (2.0.0), `-inventory`
  (3.1.0), `-materials` (3.0.0) e `-procurement` (1.2.0);
- novos: [ADR-027](decisions/ADR-027-simplificacao-do-modelo.md),
  [plano_simplificacao.md](plano_simplificacao.md) e
  [frontend_simplificacao.md](frontend_simplificacao.md);
- removidos: `openapi-admin-resources.yaml`, `-engineering`, `-costing` e
  `-production`.

Atenção: com os contratos removidos, `npm run api:generate` falha até o
script ser ajustado (etapa 17.0). O `frontend_admin_plano.md` ainda aponta
para os contratos removidos; ele é atualizado na etapa 17.7.

## Fontes de verdade

1. [`docs/frontend_simplificacao.md`](frontend_simplificacao.md): lista
   completa do que mudou para o frontend, com corpos, respostas, códigos de
   erro e permissões. **É o documento principal desta tarefa.**
2. Os contratos OpenAPI em `docs/` e os tipos gerados a partir deles.
3. [ADR-027](decisions/ADR-027-simplificacao-do-modelo.md): as decisões e o
   motivo de cada uma.

Se este prompt divergir desses documentos, siga os documentos e aponte a
divergência no relato final.

## Autorização e forma de trabalho

- Este prompt autoriza criar uma branch por etapa a partir de `origin/main`,
  commitar, fazer push e abrir uma PR por etapa. **Não faça merge**: ele fica
  com o usuário.
- A primeira etapa (17.0) começa com um commit só da sincronização de `docs/`
  que já está na árvore de trabalho. Não descarte essas mudanças.
- Cada etapa seguinte parte da anterior, até a anterior estar em `main`.
- Siga TDD como manda o `AGENTS.md`: teste que falha primeiro, depois a menor
  implementação. Testes de reducers, selectors, domínio, gateways e telas
  seguem o padrão já existente no módulo.
- Use o Spec Kit se for o fluxo habitual do repositório (`specs/NNN-...`).
  Numere as specs a partir de `014-` e uma por etapa.
- Remover código morto faz parte do trabalho: módulo, rota, teste e estilo que
  só serviam às áreas removidas saem junto. Não deixe telas mortas nem testes
  pulados.
- Antes de cada push, rode o gate completo do `AGENTS.md` (lint,
  format:check, test, api:generate, conferência dos tipos gerados e build).
- Se faltar uma decisão de produto, pare e pergunte em vez de inventar.

## Etapas

### 17.0 Sincronização e remoção das áreas extintas

**Por quê:** destrava o `api:generate` e tira do painel tudo o que o backend
não oferece mais.

1. Commit só da sincronização de `docs/`.
2. Em `frontend/package.json`, remova do `api:generate` os quatro contratos
   removidos. Regenere os tipos e apague
   `src/api/generated/{resources,engineering,costing,production}.ts`.
   Atualize a lista do `git ls-files` em `.github/workflows/frontend.yml` e no
   gate do `frontend/AGENTS.md`.
3. Remova as rotas e telas:
   - `app/(painel)/recursos/**`, `app/(painel)/producao/**` e
     `app/(painel)/custos/**`;
   - em `produtos/[produtoId]/variantes/[varianteId]/`, as rotas
     `ficha-tecnica/**`, `producao/` e `custo/padroes/**`. A rota `custo/`
     sai agora e volta com outro conteúdo na etapa 17.4.
4. Remova os módulos `src/resources`, `src/engineering`, `src/costing`,
   `src/production` e `src/valuation`. Tire seus slices do `combineSlices` e
   apague a seção de disponibilidade de material
   (`materialStock/ui/MaterialAvailabilitySection.tsx` e o que só ela usa).
   Remova também os atalhos para essas áreas no detalhe do produto (testes
   `ProductDetailScreen.cost`, `.production` e `.specification`) e os
   relatórios em `shared` que só elas usavam.
5. Navegação e papéis (`src/identity`):
   - tire de `domain/navigation.ts` as entradas que dependem de
     `resources.*`, `costing.*`, `inventory.costs.read` e `production.*`;
   - remova o papel `production_manager` de `domain/types.ts`,
     `domain/identity.ts` e `infrastructure/httpIdentityGateway.ts`. O backend
     migrou quem tinha esse papel para `auditor`, que já é conhecido.
6. **Correção urgente:** os movimentos de estoque não aceitam mais
   `unit_cost`. Hoje o formulário envia o campo quando preenchido
   (`inventory/infrastructure/httpStockGateway.ts`, `domain/movementDraft.ts`,
   `domain/unitCost.ts`), e o backend responde `422`. Remova o campo de custo
   do formulário, do rascunho e do gateway.

**Aceite:** nenhuma chamada a rota removida; nenhum código, teste ou tipo das
áreas extintas; o gate completo passa.

### 17.1 Custo unitário do material

**Contrato:** Materials 3.0.0.

- Mostre `unit_cost` (seis casas, BRL por unidade-base) e
  `unit_cost_updated_at` no detalhe do material. `null` aparece como "sem
  custo", nunca como zero.
- Para quem tem `materials.manage`, edite o valor com
  `PUT /api/v1/admin/materials/{id}/unit-cost` e corpo
  `{"unit_cost": "12.50"}`, ou `{"unit_cost": null}` para limpar. O valor vai
  como string exata. A resposta é `204`; recarregue o material depois.
- Avise na tela que o próximo recebimento de compra substitui o valor manual.
- Reaproveite o parser de decimal existente (seis casas, formato brasileiro).

### 17.2 Preço no produto e na variante

**Contrato:** Catalog 2.0.0.

- Produto: o formulário passa a ter `description` (até 2000 caracteres) e
  `price` (até duas casas, string). O `PUT` **substitui tudo**: campo ausente
  ou `null` é limpo, então envie sempre os valores atuais.
- Variante: o formulário passa a ter `name` (obrigatório, até 200
  caracteres) e `price` opcional. Sem preço próprio, vale o preço do produto.
  As variantes antigas ganharam o SKU como nome.
- Na lista de variantes, mostre `effective_price` como preço de venda e
  indique quando ele vem do produto.
- Remova o módulo `src/pricing` (rota `/catalog/variants/{id}/price`,
  `PriceFormDialog`, `VariantPriceCell`, slice e gateway). O preço da
  variante passa a fazer parte do formulário dela.
- Erros:
  - `422 product_needs_price` na ativação: falta preço efetivo em alguma
    variante ativa;
  - `409 active_variant_needs_price`: a mudança deixaria uma variante ativa
    de um produto ativo sem preço.
  - Mostre mensagens claras em português e trate códigos desconhecidos pelo
    status HTTP.

### 17.3 Estoque como número com histórico

**Contratos:** Inventory 3.1.0, Catalog 2.1.0.

- A lista de variantes já traz `stock_quantity`. Use esse campo em vez de
  buscar o saldo de cada variante.
- A ação principal passa a ser **definir a quantidade**:
  `PUT /api/v1/admin/inventory/variants/{id}/stock` com
  `{"quantity": 25, "note": "Contagem"}` e um `Idempotency-Key` novo (UUID)
  por envio do formulário. Reenviar o mesmo envio usa a mesma chave.
- A resposta é sempre `200`, com `previous_quantity`, `quantity`, `movement`
  (o ajuste gravado, ou `null` se nada mudou) e `replayed`.
- Erros: mesma chave com outra quantidade → `409`; quantidade inválida ou
  falta da chave → `422`.
- A edição exige `inventory.stock.adjust`; sem ela, o estoque aparece só para
  leitura (o `catalog_manager` é um exemplo).
- Mantenha o histórico de movimentos na tela de estoque da variante. O modelo
  pedido pelo produto é "número com histórico", então o diálogo de entrada,
  saída e ajuste manual sai da tela da variante. O estoque de materiais
  continua com movimentos manuais.

### 17.4 Materiais e custos da variante

**Contrato:** Catalog 2.2.0.

- Recrie a rota `produtos/[produtoId]/variantes/[varianteId]/custo` como a
  ficha de custos da variante.
- Leitura (`catalog.products.read`):
  `GET /api/v1/admin/catalog/variants/{id}/costs`. Mostre:
  - por material: nome, unidade-base, quantidade, custo unitário e custo da
    linha;
  - mão de obra, máquina e percentual de perda;
  - custo dos materiais, perda, custo total, preço efetivo, margem e margem %.
- Edição (`catalog.products.write`): `PUT` no mesmo caminho com
  `{"materials": [{"material_id", "quantity"}], "labor_cost", "machine_cost",
  "loss_percent"}`.
  - Todos os campos são obrigatórios e os valores vão como string.
  - O `PUT` substitui a ficha inteira e mantém a ordem dos materiais.
  - Escolha o material pela listagem de materiais existente, sem repetir
    material.
- Regras de entrada:
  - a quantidade é na unidade-base do material, maior que zero, com até seis
    casas;
  - mão de obra e máquina são BRL por peça, com até duas casas;
  - a perda vai de 0 a 100, com até duas casas, e incide só sobre os
    materiais.
- **O cliente não calcula nada:** só exibe os valores do backend.
- Material sem custo aparece em `materials_without_cost`, e nesse caso os
  totais e a margem vêm `null`. Mostre um aviso com link para o material,
  nunca zero.
- A margem pode ser negativa. `margin_percent` é `null` sem preço.
- Erros: `422` para entrada inválida; `404` para material ou variante de
  outra loja.

### 17.5 Fotos da variante

**Contrato:** Catalog 2.3.0.

- Galeria na variante com até 20 fotos em ordem; a primeira é a principal.
- Listar (`catalog.products.read`): `GET .../variants/{id}/photos` devolve um
  array ordenado por `position`.
- Exibir: `GET .../photos/{photo_id}` exige o token, então `<img src>` direto
  não funciona. Busque com o cliente autenticado, crie um object URL a partir
  do blob e revogue-o ao desmontar ou trocar de loja.
- Enviar (`catalog.products.write`): `POST .../photos` com o **arquivo como
  corpo**, sem multipart. Exemplo: `fetch(url, {method: 'POST', body: file,
  headers: {Authorization, 'Content-Type': file.type}})`.
  - São aceitos JPEG, PNG e WebP até 5 MiB. Valide tipo e tamanho no cliente
    antes de enviar, mas o backend decide.
  - Erros: `422` com `unsupported_photo_type`, `photo_too_large` ou
    `validation_error`, e `409` com `photo_limit_reached`.
- Reordenar: `PUT .../photos` com `{"photo_ids": [...]}`, listando todas as
  fotos atuais uma vez cada. A primeira vira a principal.
- Remover: `DELETE .../photos/{photo_id}`; as posições seguintes sobem uma
  casa.
- O cliente HTTP tipado (`openapi-fetch`) pode não lidar bem com corpo
  binário e resposta de imagem. Se for o caso, isole essas duas chamadas em um
  gateway próprio, que reaproveite a URL base, o token em memória e o
  tratamento de `401` do cliente existente.

### 17.6 Validação com o backend local

- Rode a jornada completa contra o backend local (`main` em `8703666`):
  1. criar produto com preço;
  2. criar variante com e sem preço próprio;
  3. ativar o produto;
  4. definir o estoque;
  5. dar custo a um material;
  6. montar a ficha de custos e conferir custo e margem;
  7. enviar, reordenar e remover fotos.
- Confira também:
  - os papéis `catalog_manager` (sem editar estoque) e `inventory_manager`
    (sem editar catálogo);
  - a troca de loja, que descarta dados e object URLs da loja anterior.
- Corrija só o que bloquear a jornada e registre o resto.

### 17.7 Documentação do frontend

- `docs/frontend_admin_plano.md`:
  - reescreva o objetivo, o escopo e a lista de contratos para o modelo novo,
    tirando os links para os contratos removidos;
  - marque as etapas 9 a 14 como removidas pelo ADR-027 (mantenha o histórico
    das evidências) e ajuste as etapas 5.1, 6, 7 e 8;
  - acrescente a etapa 17 com as subetapas e suas evidências;
  - revise o gate de entrega, cujas jornadas industriais deixaram de existir.
- `frontend/AGENTS.md`: gate e exemplos de domínio ("produto, variante, preço
  e estoque" continua válido; preço agora pertence ao catálogo).
- `.specify/memory/constitution.md`: se citar as áreas removidas, ajuste.
- Confira os links relativos de `docs/` com um script.

## O que não fazer

- Não implemente pedidos, carrinho, vitrine ou compras.
- Não calcule custo, margem, preço efetivo nem estoque no cliente.
- Não use ponto flutuante para valores monetários ou quantidades decimais.
- Não edite os tipos gerados à mão.
- Não mantenha telas "desativadas" das áreas removidas.

## Relato ao final de cada etapa

Informe:

- a branch e a PR;
- arquivos e módulos alterados ou removidos;
- testes criados e o resultado do gate completo;
- divergências entre este prompt e os documentos;
- decisões pendentes e a próxima etapa.
