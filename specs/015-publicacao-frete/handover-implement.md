# Handover — implementação da publicação de produto e do frete (feature 015, etapa 20)

Você é o agente de implementação desta feature. Você não vê a conversa que a planejou: tudo o que
precisa está aqui e nos arquivos citados. Responda e registre tudo em português do Brasil.

## Objetivo

Implementar a etapa 20 do plano do Admin: (1) seção "Vitrine" na página do produto
(`/produtos/{id}`), com o estado na loja pública, "Publicar na vitrine" direto e "Retirar da
vitrine" com confirmação, e mensagens próprias para `409 product_not_publishable` e
`409 invalid_transition`; (2) área "Vitrine" (`/vitrine`) com a lista paginada dos produtos
publicados; (3) área "Frete" (`/frete`) com formulário único (dias de preparo, regiões por faixa
de CEP e modalidades com tarifa, frete grátis e prazo) que envia a configuração inteira num `PUT`,
valida localmente e aponta faixas sobrepostas nos campos. O resultado esperado é tudo funcionando
com testes que falharam antes da implementação, todos os gates da CI verdes, a validação manual
com o backend local registrada e o plano do Admin atualizado.

## Localização

- Raiz do repositório: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`; backend no
  repositório irmão `/home/will/projetos/fdc/fdc_backend`, só para consulta e para subir localmente).
- Branch atual: `main`, árvore com os artefatos da feature não versionados. **Não crie branch, não
  faça commit nem push.**
- `FEATURE_DIR`: `specs/015-publicacao-frete/`
  - `spec.md` (US1–US3, FR-001…FR-022, SC-001…SC-006, clarificações de 29/12/2026)
  - `plan.md` (estrutura de arquivos, Constitution Check)
  - `tasks.md` (T001–T054, ordem e dependências)
  - `research.md` (R1–R10: módulos, erros, sobreposição local, formulário, alterações não salvas,
    seção na página, lista, datas, dinheiro/CEP, menu e rótulos)
  - `data-model.md` (ProductPublication, PublishedProduct, ShippingSettings/Region/Method,
    ShippingDraft, validação, sobreposição, corpo do PUT, slices)
  - `contracts/storefront-gateway.md`, `contracts/shipping-gateway.md`, `contracts/ui-routes.md`
    (rotas, textos, estados, mensagens)
  - `quickstart.md` (gates e roteiro manual de 16 passos)
  - `decisoes-autonomas.md` (D1–D7; acrescente as suas a partir de D8)
- Contratos: `docs/openapi-admin-storefront.yaml` (rotas `/api/v1/admin/storefront/products…`) e
  `docs/openapi-admin-shipping.yaml`. Tipos já gerados (etapa 19): `frontend/src/api/generated/storefront.ts`
  e `shipping.ts`. Não edite tipos gerados.

## Comandos speckit

Leia cada arquivo **inteiro** e siga-o à risca (são instruções, não precisam existir como skill
para você):

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Execute os scripts de `.specify/scripts/bash/` que eles mandarem (`.specify/feature.json` já aponta
para `specs/015-publicacao-frete`). Não existe `.specify/extensions.yml` (nenhum hook). Quando um
comando mandar perguntar algo ao usuário ou pedir confirmação, aplique a regra de Autonomia abaixo.

## Fluxo obrigatório

  1. Rode o `implement`: execute as tarefas de `tasks.md` em ordem e marque-as `[X]` ao concluir.
  2. Rode os testes e gates do projeto e corrija o que falhar.
  3. Rode o `converge`.
  4. Se o converge anexou tarefas ou algum gate falhou, volte ao passo 1 (implement sobre as tarefas pendentes). Registre uma linha por rodada no relatório: `Converge rodada N: X tarefas anexadas`.
  5. Termine quando o converge reportar **Converged** e todos os gates passarem na mesma rodada, ou ao atingir o limite do passo 6.
  6. No máximo 4 rodadas de converge. Se o converge anexar tarefas equivalentes às da rodada anterior por 2 rodadas seguidas, ou se o limite for atingido, escolha uma resolução definitiva, registre-a e encerre com o relatório indicando o que ficou pendente.

## Autonomia

Não pergunte nada ao usuário nem pare para pedir decisão. Decida pela opção mais conservadora e
coerente com a documentação, a constituição, os ADRs, o spec e as decisões existentes, e registre
cada decisão em `specs/015-publicacao-frete/decisoes-autonomas.md` (fase, contexto, opções,
escolha, justificativa). Só encerre sem convergir diante de um bloqueio externo impossível de
contornar (serviço indisponível, credencial ausente, ferramenta que não pode ser instalada). Nesse
caso, faça tudo o que for possível e descreva o bloqueio no relatório.

## Regras do projeto que não podem ser violadas

Fontes: `frontend/AGENTS.md` (e `frontend/CLAUDE.md`), `.specify/memory/constitution.md` (v1.3.0),
`docs/frontend_admin_plano.md` ("Regras importantes"), ADR-013 (Redux), ADR-014 (sessão), ADR-024
(Tailwind), ADR-030 (publicação), ADR-033 (frete).

- **Next.js desta versão tem mudanças incompatíveis**: leia o guia relevante em
  `frontend/node_modules/next/dist/docs/` antes de escrever código Next (rotas do App Router).
- **TDD (Princípio VI, inegociável)**: cada tarefa de teste vem antes da implementação; rode-a e
  confirme a falha, implemente o mínimo, rode de novo, refatore com tudo verde. Nunca remova,
  enfraqueça ou desabilite testes ou verificações.
- **DDD/Clean Architecture/SOLID (Princípio VIII)**: regras puras em `domain/` (sem React, Next,
  Redux nem HTTP); portas em `application/`; HTTP isolado em `infrastructure/` com o cliente tipado
  (`createAuthorizedClient` de `frontend/src/api/client.ts`); thunks fora dos reducers; reducers e
  selectors testados primeiro; componentes só de apresentação; estado de formulário local ao
  componente. Siga o padrão de `frontend/src/team/` e `frontend/src/materials/`: `catalogThunkCreator`,
  `settle`, `DISCARDED` (`frontend/src/catalog/application/catalogThunk.ts`) e os auxiliares de
  `frontend/src/catalog/infrastructure/catalogHttp.ts`.
- **Redux (ADR-013)**: consulte `frontend/node_modules/@reduxjs/toolkit/skills/` antes de criar
  slices; um slice por domínio em `combineSlices` (`frontend/src/store/store.ts`); só hooks tipados;
  sem store global, sem persistência, sem logs do estado; slices zeram em `tenantContextReset` e
  `sessionEnded`.
- **Backend como autoridade (I)**: permissões só orientam; trate `401/403/404/409/413/422/503`
  reais; status não documentados → `unexpected`; nada de `tenant_id` enviado.
- **Tenant (III)**: troca de loja descarta dados e respostas pendentes e bloqueia ações durante a
  troca.
- **Dinheiro (V)**: texto decimal exato (`parsePriceInput`, `formatBrl`, `toPriceInputValue` de
  `frontend/src/catalog/domain/money.ts`); nunca `number`/ponto flutuante nem arredondamento.
  Mutações nunca são repetidas automaticamente; botões bloqueados durante o envio.
- **Segurança (IV)**: nenhum token, senha ou cabeçalho em logs, código, fixtures ou arquivos.
- **Estilos (ADR-024)**: utilitários Tailwind com os tokens; reutilize `frontend/src/shared/ui/styles.ts`
  e os módulos de domínio; sem CSS por componente, sem cores arbitrárias; variantes como mapas
  completos; estados por atributos (`aria-invalid:`, `aria-busy:`, `disabled:`); classes ordenadas
  pelo Prettier. Testes não localizam por classe CSS.
- **UX mínima**: carregamento, erro, lista vazia, sem permissão; 360 px sem rolagem horizontal.
- **Escopo (VII)**: só o que está em `spec.md`/`tasks.md`. Não antecipe a vitrine completa
  (etapa 22), pedidos (21) nem indicadores (23).

## Decisões do clarify (29/12/2026)

- A lista de publicados fica numa nova área "Vitrine" no menu (`storefront.content.read`), que a
  etapa 22 vai ampliar.
- O frete é um formulário único na página, com "Salvar" enviando tudo e proteção contra sair sem
  salvar.
- Publicar é direto; retirar pede confirmação num diálogo.
- O aceite inclui validação manual no navegador com o backend local (passo T053).

## Restrições vindas do plano e do analyze

- Sem branch, sem commit (D1).
- Sobreposição de faixas detectada no painel e marcada nos campos das regiões envolvidas; o
  servidor continua a autoridade (`422 shipping_regions_overlap` com mensagem própria) (D2).
- Links do menu chamam `confirmDiscard()` antes de navegar; o formulário de frete registra
  `beforeunload` enquanto sujo (D3).
- Só os quatro rótulos de permissão desta etapa (D4).
- Módulos `storefront/` e `shipping/` com tipos de erro próprios (D5).
- Áreas do menu na fase Foundational (D6).

## Validação obrigatória

A partir de `frontend/` (workflow `.github/workflows/frontend.yml`):

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts
git diff --exit-code -- src/api/generated
npm run build
```

Observações do ambiente: se o vitest criar `frontend/.vitest/`, apague antes do `format:check`;
`npm ci` com `next dev` no ar quebra o dev server (pare-o, apague `frontend/.next/dev` e suba de
novo). Use o Node de `.nvmrc`.

**Validação manual (T053)**: siga `specs/015-publicacao-frete/quickstart.md`. O ambiente local
está descrito em "Preparação local" de `docs/frontend_admin_plano.md`. As credenciais das contas
de validação (proprietário P, auditor Q e gestor de catálogo R da Loja Alfa; P também tem a Loja
Beta) ficam em `/home/will/.local/share/fdc-validacao/contas.json` e o ambiente do backend em
`/home/will/.local/share/fdc-validacao/backend.env` (base `fdc_admin_stage15`). Subir:
`docker compose start` em `../fdc_backend`; carregar o `backend.env` (`set -a; . backend.env; set +a`),
`sqlx migrate run` e `cargo run` (porta 3000); `npm run dev` em `frontend/` (porta 5173). Se as
senhas não funcionarem, redefina-as pelo fluxo de recuperação (`POST /api/v1/auth/password-reset`,
token no MailCatcher em `http://localhost:1080`, `POST /api/v1/auth/password-reset/confirm`) e
grave no `contas.json`. **Nunca** copie credenciais, tokens ou senhas para o repositório, para a
saída ou para o relatório; nunca rode `bootstrap-owner` em base existente. Para o navegador, o
Playwright não está no repositório: instale `playwright-core@1.56.1` num diretório temporário fora
do repositório e use o Chromium em `~/.cache/ms-playwright/chromium-1194/chrome-linux/chrome`.
Ao final, restaure o frete da Loja Alfa (região 01000000–01999999) e deixe o produto de teste
publicado. Pare os processos que você iniciou. Se o backend não puder ser iniciado, isso é um
bloqueio externo: registre e siga com o resto.

**T054 (plano do Admin)**: marque a etapa 20 "(concluída)" só se o aceite manual passar; registre
"Evidências da etapa 20" no padrão das etapas 18 e 19.

## Limites

- Não saia do escopo do spec/`tasks.md`.
- Não faça commit, push nem crie branch.
- Não remova nem enfraqueça testes; não altere a constituição; não edite tipos gerados nem
  contratos.
- Preserve as alterações existentes na árvore.

## Formato do relatório final

1. Número de rodadas de implement/converge (uma linha `Converge rodada N: X tarefas anexadas` por
   rodada).
2. Tarefas concluídas (IDs).
3. Tarefas pendentes e o motivo.
4. Arquivos alterados e criados (agrupados por módulo).
5. Migrations (esperado: nenhuma).
6. Cada comando de validação executado com o resultado real da última rodada (número de arquivos e
   testes do `npm test`, saídas de erro se houver).
7. Resultado da validação manual por passo do quickstart.
8. Decisões registradas em `decisoes-autonomas.md` (D8 em diante).
9. Bloqueios externos.
