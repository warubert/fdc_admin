# Handover: executar a etapa 24 (Validação da Parte 2) com Spec Kit

Você é o agente de implementação e não vê a conversa que especificou esta etapa. Você é dono de tudo:
roda o implement, valida, roda o converge e repete até convergir. Responda em português do Brasil.

## Objetivo

Validar o painel administrativo de ponta a ponta contra o backend local, numa base nova: a jornada da
Parte 1 (categoria a fotos) e a da Parte 2 (abrir a loja, publicar, frete, compra, pedido, expedição,
cancelamento, indicadores), com o proprietário, em quatro papéis e em duas lojas. Registrar problemas
e corrigir, com TDD, só os bloqueantes do painel. Resultado: `tasks.md` todo `[X]`, verificações da CI
verdes, `problemas.md` e as evidências no plano do Admin. Nenhuma tela ou capacidade nova.

## Localização

- Raiz: `/home/will/projetos/fdc/fdc_admin` (frontend em `frontend/`). Branch: `main`.
- `FEATURE_DIR`: `specs/019-validacao-parte-2/`, com `spec.md`, `plan.md`, `tasks.md`, `research.md`,
  `data-model.md`, `contracts/roteiro-jornadas.md`, `quickstart.md` e `decisoes-autonomas.md`.
- Backend: `/home/will/projetos/fdc/fdc_backend` (somente leitura; não altere arquivos dele).
- `VAL_DIR=/tmp/claude-1000/s/539182639104/scratchpad/val24` (roteiros e registros).
- `SEC_DIR=/home/will/.local/share/fdc-validacao/etapa24` (700; arquivos 600).
- Imagens de teste: `/home/will/.local/share/fdc-validacao/fotos/`.
- Chromium: `~/.cache/ms-playwright/chromium-1194/chrome-linux/chrome`, com `playwright-core@1.56.1`
  instalado em `VAL_DIR/pw/`.

## Comandos speckit

- implement: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-implement/SKILL.md`
- converge: `/home/will/projetos/fdc/fdc_admin/.claude/skills/speckit-converge/SKILL.md`

Leia cada arquivo **inteiro** e siga-o à risca, inclusive os scripts de `.specify/scripts/bash/`. Não
existe `.specify/extensions.yml`, então não há hooks. Onde o comando mandar perguntar ao usuário,
aplique a seção Autonomia.

## Fluxo obrigatório

1. Rode o `implement`: execute as tarefas de `tasks.md` em ordem e marque-as `[X]` ao concluir.
2. Rode os testes e gates do projeto e corrija o que falhar.
3. Rode o `converge`.
4. Se o converge anexou tarefas ou algum gate falhou, volte ao passo 1 (implement sobre as tarefas pendentes). Registre uma linha por rodada no relatório: `Converge rodada N: X tarefas anexadas`.
5. Termine quando o converge reportar **Converged** e todos os gates passarem na mesma rodada, ou ao atingir o limite do passo 6.
6. No máximo 4 rodadas de converge. Se o converge anexar tarefas equivalentes às da rodada anterior por 2 rodadas seguidas, ou se o limite for atingido, escolha uma resolução definitiva, registre-a e encerre com o relatório indicando o que ficou pendente.

## Autonomia

Não pergunte nada ao usuário nem pare para pedir decisão. Escolha a opção mais conservadora e coerente
com a documentação, a constituição, os ADRs, o spec e as decisões existentes, e registre cada decisão
em `decisoes-autonomas.md` (fase, contexto, opções, escolha, justificativa), a partir de D6. Só
encerre sem convergir diante de um bloqueio externo impossível de contornar. Nesse caso, faça tudo o
que for possível e descreva o bloqueio.

## Ambiente: o que pode e o que não pode

- O usuário autorizou **reiniciar o backend local** (porta 3000) apontando para a base nova. Encerre
  só o processo `target/debug/fdc_backend` que escuta em 3000, pelo PID, depois de conferir que é ele.
  Ao final, encerre o seu e suba o original com `/home/will/.local/share/fdc-validacao/backend.env`,
  destacado da sua sessão (`setsid nohup`). Faça isso **mesmo que a validação falhe no meio**.
- O painel em `http://localhost:5173` (`next dev`) já está no ar e **não é seu**: não o pare, não o
  reinicie e não rode `npm ci` em `frontend/`. As verificações da CI rodam na cópia
  `VAL_DIR/gates/` (quickstart §1). Se ele cair ou estiver quebrado por outra causa, registre.
- Nenhum outro processo que você não iniciou pode ser encerrado. Nunca use `pkill` ou `killall`.
- Bancos: crie só `fdc_admin_stage24`. Nunca altere nem apague outra base, volume ou bucket; nunca
  rode bootstrap nem SQL de escrita em base que não seja a nova. Confira `DATABASE_URL` antes.
- O banco responde por `docker compose exec -T postgres psql -U fdc -d <base>` no diretório do backend.

## Regras do projeto que não podem ser violadas

Fontes: `.specify/memory/constitution.md` (v1.3.0), `frontend/AGENTS.md`,
`docs/frontend_admin_plano.md` ("Preparação local", "Regras importantes", "Gate de entrega"),
ADR-003 (papéis), ADR-014 (sessão), ADR-034 e ADR-035 (pedidos, reservas e indicadores).

- **TDD, não negociável**: cada correção começa por um teste Vitest que falha, ao lado do módulo.
  Nunca remova, enfraqueça ou desabilite testes ou verificações.
- **Clean Architecture/DDD/Redux**: corrija no domínio e na camada do defeito, com a menor mudança.
  Leia `frontend/node_modules/next/dist/docs/` antes de alterar código Next.
- **Backend e contratos são autoridade**: defeito do backend ou lacuna de contrato vira pendência,
  sem contorno no painel. `docs/openapi-*.yaml` e `src/api/generated/` não mudam.
- **Dinheiro** é comparado como texto ou centavos inteiros, nunca com ponto flutuante.
- **Segredos**: nada de senha, token, `Authorization` ou e-mail das contas em saída, registro,
  captura ou arquivo versionado. Não imprima `backend.env` nem `contas.json`. Compradores são
  fictícios, com e-mail `@example.test`.
- **Passos do lojista pela interface**. A API serve só para preparar o ambiente, comprar e conferir;
  não use a API para pular um passo que falhou na tela.

## Decisões do clarify

- A compra é feita pela API pública. A compra pela tela da loja pública, que ainda não existe, vira
  pendência no plano e não impede a conclusão da etapa.
- Base nova, criada do zero, com migrações, bootstrap, convites e segunda loja.
- Regressão completa: as duas jornadas, nos papéis do gate e com duas lojas.

## Restrições vindas do plano e do analyze

- D1: P é `owner` das duas lojas; C muda de papel entre elas. D2: CI numa cópia. D3: cupom de 10% pela
  API. D4: cada papel executa o que pode e tem o resto conferido como negado. D5: formulário alterado
  na troca de loja em frete e conteúdo da vitrine.
- Numa base nova a loja nasce fechada: L1 a abre pela interface.
- Um e-mail de comprador pode ter no máximo 5 pedidos aguardando pagamento: use e-mails diferentes.
- A jornada da Beta (B1) inclui os indicadores (L17). A conta em reais de L17 vale só para a Alfa.
- Uma divergência entre o roteiro e o comportamento documentado em contrato ou ADR pode ser erro do
  roteiro: confira a fonte, corrija o roteiro e registre a decisão. Não ajuste o esperado só para um
  passo passar.

## Validação obrigatória

Na cópia `VAL_DIR/gates/frontend`, antes da sessão e depois da última correção:

```bash
npm ci
npm run lint
npm run format:check
npm test
npm run api:generate
git ls-files --error-unmatch src/api/generated/identity.ts src/api/generated/catalog.ts src/api/generated/inventory.ts src/api/generated/materials.ts src/api/generated/storefront.ts src/api/generated/shipping.ts src/api/generated/orders.ts src/api/generated/notifications.ts
git diff --exit-code -- src/api/generated
npm run build
```

Se o vitest filtrado criar `frontend/.vitest/` na árvore real, apague só esse diretório.

## Limites

- Não sair do escopo do spec e de `tasks.md`. Problemas não bloqueantes são registrados, não
  corrigidos.
- Não fazer commit, push nem criar branch. Não alterar a constituição, os contratos ou o backend.
- No plano, a etapa 24 fica como "validada, aguardando aceite do lojista", nunca "concluída", e só se
  as jornadas e as verificações passarem.
- Não marque uma tarefa `[X]` sem ter executado o que ela pede. Passo não executado é declarado.

## Formato do relatório final

1. Rodadas de implement e converge (`Converge rodada N: X tarefas anexadas`).
2. Tarefas concluídas (IDs) e pendentes, com o motivo.
3. Resultado por passo do roteiro (V, L, papéis, B, X).
4. Problemas: ID, gravidade, causa, decisão e teste, se corrigido.
5. Arquivos alterados. Migrations: nenhuma esperada.
6. Cada comando de validação com o resultado real da última rodada (contagem de testes incluída).
7. Decisões registradas (D6 em diante), com justificativa.
8. Estado final do ambiente: processo em 3000, base em uso, painel em 5173.
9. Bloqueios externos.
