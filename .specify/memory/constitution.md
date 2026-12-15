<!--
Sync Impact Report
- Version change: 1.2.0 → 1.3.0
- Modified principles: IV. Segurança de Credenciais e Dados — a sessão passa a ser
  restaurada ao recarregar a página por refresh token em cookie HttpOnly emitido pelo
  backend (ADR-014); o bearer de acesso continua somente em memória
- Added principles: nenhum
- Modified sections: nenhuma
- Added sections: nenhuma
- Removed sections: nenhuma
- Templates requiring updates:
  - ✅ .specify/templates/plan-template.md — "Constitution Check" lê este arquivo em tempo de
    execução; nenhuma alteração necessária
  - ✅ .specify/templates/spec-template.md — sem conflito
  - ✅ .specify/templates/tasks-template.md — sem conflito
  - ✅ frontend/AGENTS.md — regra de credenciais em "Arquitetura e contratos" alinhada
  - ✅ frontend/README.md — sessão renovável e origem same-site documentadas
  - ✅ docs/frontend_admin_plano.md — preparação local e regras importantes alinhadas
  - ✅ docs/decisions/ADR-014-sessao-renovavel-refresh-cookie.md — decisão de origem
- Follow-up TODOs: nenhum
-->

# Constituição do FDC Admin

Painel administrativo da plataforma SaaS multi-tenant de comércio e gestão (foco inicial em
moda). Este repositório contém o frontend administrativo e os contratos OpenAPI e decisões
(ADRs) que o orientam; o backend vive no repositório irmão `../fdc_backend`.

## Core Principles

### I. Backend como Autoridade

- O backend é a única autoridade sobre tenant, permissões, entitlements, preço,
  disponibilidade, custos e regras de negócio. O frontend MUST NOT reimplementar essas
  decisões como fonte de verdade.
- Permissões vindas de `/identity` MAY ser usadas para orientar a interface (ocultar ou
  desabilitar ações), mas toda ação MUST tratar a resposta real da API (`401`, `403`, `404`,
  `409`, `422`, `429`, `503`) como resultado definitivo.
- O frontend MUST NOT enviar totais, preços calculados ou `tenant_id` arbitrário como
  autoridade em operações de negócio.

**Racional:** a interface é um cliente não confiável; regras duplicadas no navegador divergem
e criam falsa sensação de segurança (arquitetura §3.3, §4.2).

### II. Contratos OpenAPI como Fonte da Verdade

- Toda integração com a API MUST usar os contratos em `docs/openapi-admin-*.yaml` e o
  cliente tipado gerado (`openapi-typescript` + `openapi-fetch`).
- Tipos em `frontend/src/api/generated` MUST ser gerados por `npm run api:generate` e
  NUNCA editados manualmente; contratos e tipos gerados MUST ser versionados no mesmo commit.
- Quando o contrato não documentar uma capacidade necessária (ex.: `GET` individual,
  leitura de associações), a feature MUST registrar a lacuna e aguardar decisão — é proibido
  presumir endpoints, inferir formatos ou enviar dados parciais que apaguem informação
  existente.

**Racional:** o contrato é o ponto de acordo entre os repositórios; desvios silenciosos só
aparecem na integração real.

### III. Isolamento de Tenant e Troca de Contexto

- A seleção de loja MUST ocorrer via API (`PUT /identity/tenant`); o frontend MUST NOT
  presumir que o login já selecionou um tenant.
- Ao trocar de loja, o frontend MUST bloquear novas operações durante a troca, descartar
  consultas, formulários, caches e respostas pendentes do contexto anterior.
- Respostas `401`/`403`/`404` MUST ser apresentadas sem revelar a existência de dados de
  outra loja. Sessão expirada (`401`) MUST retornar ao login.

**Racional:** isolamento entre tenants é requisito estrutural, não filtro opcional
(arquitetura §18.5); vazamento por cache ou resposta atrasada é falha de segurança.

### IV. Segurança de Credenciais e Dados

- O token bearer de acesso MUST ficar somente em memória (sem `localStorage`,
  `sessionStorage` ou cookies gerenciados pelo frontend). Conforme o ADR-014, a sessão é
  restaurada ao recarregar a página e renovada antes de expirar somente pelo refresh token
  que o backend mantém em cookie `HttpOnly`; o frontend MUST NOT ler, gravar nem guardar
  esse token, e envia credenciais (`credentials: 'include'`) apenas às rotas de
  autenticação. Renovações MUST ser serializadas (token de uso único), e a recusa da
  renovação MUST encerrar a sessão.
- Tokens, senhas, cabeçalhos `Authorization` e dados pessoais MUST NOT aparecer em logs,
  mensagens de erro, código, fixtures ou arquivos versionados.
- Variáveis `NEXT_PUBLIC_*` são públicas e MUST NOT conter segredos.
- Dados pessoais de clientes e colaboradores MUST ser exibidos apenas a quem tem permissão
  e somente no necessário (LGPD).

**Racional:** o painel opera dados de várias lojas e pessoas; o menor vazamento compromete
a confiança na plataforma.

### V. Integridade de Dados de Negócio

- Valores monetários MUST trafegar e ser manipulados como decimais exatos (string conforme
  o contrato, BRL com até duas casas); `number`/ponto flutuante MUST NOT ser usado para
  transporte ou cálculo de dinheiro, e não há arredondamento silencioso.
- Estoque usa unidades inteiras; entrada e saída exigem quantidade positiva, ajuste usa
  diferença com sinal, e o motivo `other` exige observação — validado na UI e respeitado
  conforme a API.
- Mutações que exigem `Idempotency-Key` MUST gerar a chave uma vez por intenção; uma nova
  tentativa da mesma operação MUST reutilizar a mesma chave e os mesmos dados. Repetição
  automática de mutação com resultado ambíguo é proibida.
- `429` MUST respeitar `Retry-After`; conflitos e validações (`409`/`422`) e indisponibilidade
  (`503`) MUST ser exibidos de forma compreensível, sem perda dos dados do formulário.
- Produto, variante, preço, publicação e estoque são conceitos distintos e MUST permanecer
  distintos na interface e no estado.

**Racional:** dinheiro e estoque são auditáveis; erros de precisão ou duplicidade geram
prejuízo real (arquitetura §7.2, §7.3).

### VI. Testes Primeiro (NÃO NEGOCIÁVEL)

- Para comportamento novo ou correção, MUST-se escrever ou adaptar primeiro um teste que
  demonstre o comportamento, confirmar que ele falha, implementar a menor solução e
  executá-lo novamente.
- Testes ficam próximos dos módulos, conforme o padrão existente (Vitest).
- Quando fizerem parte da alteração, MUST ser cobertos: permissões, troca de tenant, erros
  da API, estados de carregamento e listas vazias.
- Testes com mocks não substituem integração real quando a integração é parte do aceite;
  nesse caso a validação MUST incluir o backend local.
- É proibido remover, enfraquecer ou desabilitar testes ou verificações para obter um
  resultado verde.

**Racional:** o fluxo crítico (login → loja → catálogo → preço → estoque) só é confiável se
cada regra tiver uma verificação que possa falhar.

### VII. Escopo Incremental e Simplicidade

- O trabalho segue as etapas do [plano do Admin](../../docs/frontend_admin_plano.md); uma
  feature MUST NOT antecipar telas ou capacidades de etapas futuras sem autorização.
- Cada mudança MUST ser a menor alteração coerente com o critério de aceite, sem
  refatorações amplas não relacionadas.
- Regras de negócio ambíguas ou divergências entre documentos MUST ser registradas como
  dúvida com alternativas, nunca resolvidas silenciosamente.
- Novas dependências, abstrações genéricas ou camadas MUST ser justificadas por
  necessidade concreta da feature.

**Racional:** “começar simples, mas com limites claros” (arquitetura §18.10); escopo
controlado mantém cada etapa verificável.

### VIII. Práticas de Design (TDD, DDD, Clean Architecture e SOLID)

- Sempre que possível, o desenvolvimento MUST seguir TDD, DDD, Clean Architecture e SOLID,
  inclusive quando conduzido pelo Spec Kit: planos (`/speckit-plan`) MUST descrever as
  fronteiras de domínio e camadas envolvidas, tarefas (`/speckit-tasks`) MUST colocar os
  testes antes da implementação e a implementação (`/speckit-implement`) MUST segui-las.
- **TDD:** cada tarefa começa por um teste que falha, seguido da menor solução e de
  refatoração com os testes verdes (ver Princípio VI).
- **DDD:** o código é organizado por domínio do negócio (identidade, catálogo, preço,
  estoque) e usa a linguagem dos contratos e do plano; produto, variante, preço e estoque
  permanecem conceitos distintos.
- **Clean Architecture:** regras e transformações do domínio MUST NOT depender de React,
  Next, Redux ou HTTP. Componentes cuidam da apresentação, slices e hooks orquestram o
  estado, e o acesso à API fica isolado no cliente tipado.
- **Redux:** o estado compartilhado do app vive em slices do Redux Toolkit, um por domínio,
  acessados somente pelos hooks tipados de `frontend/src/store`. Reducers e selectors são
  funções puras testadas antes da implementação; regras de domínio ficam em funções puras
  que os reducers usam, e chamadas à API ficam fora dos reducers. Estado local de
  formulário ou de tela permanece no componente, sem duplicar dados no store.
- **SOLID:** módulos e componentes têm uma responsabilidade, fronteiras dependem de
  abstrações (por exemplo, o cliente da API) e casos novos não alteram comportamento
  existente.
- Estas práticas não justificam camadas ou abstrações especulativas e são aplicadas na
  medida da necessidade concreta (Princípio VII). Quando não for possível segui-las, o
  motivo MUST ser registrado na seção de complexidade do plano ou no relato final.

**Racional:** regras de negócio isoladas de framework e cobertas por testes continuam
verificáveis e substituíveis à medida que as etapas do Admin evoluem.

## Restrições Técnicas

- **Stack:** Next.js, React e TypeScript em `frontend/`; Vitest para testes; ESLint, oxlint e
  Prettier para qualidade. Esta versão do Next.js tem mudanças incompatíveis: consultar
  `node_modules/next/dist/docs/` antes de escrever código Next (ver `frontend/AGENTS.md`).
- **Estado:** o estado global do app usa Redux Toolkit com `react-redux`, com um store por
  requisição ou sessão criado por `makeStore` em `frontend/src/store`, mantido somente em
  memória e sem DevTools em produção. Não é permitido store singleton de módulo nem
  persistência do estado no navegador (ADR-013).
- **Ambiente:** Node conforme `.nvmrc`; dependências exclusivamente do lockfile
  (`npm ci`); versões não são atualizadas sem necessidade da tarefa.
- **Integração local:** frontend em `http://localhost:5173`; backend em
  `http://127.0.0.1:3000` com prefixo `/api/v1`; `NEXT_PUBLIC_API_BASE_URL` sem o prefixo.
  Bootstrap e bases de validação seguem o procedimento do plano do Admin; nunca executar
  bootstrap sobre base compartilhada.
- **Superfícies:** o Admin opera um tenant; Storefront e Platform Admin são superfícies
  separadas e MUST NOT ser misturadas neste aplicativo.
- **UX mínima:** toda tela MUST tratar carregamento, erro, lista vazia e ausência de
  permissão, e funcionar em tela pequena sem transbordamento horizontal.
- **Datas:** a API usa UTC; a conversão para o fuso da loja ocorre apenas na apresentação.

## Fluxo de Desenvolvimento e Gates de Qualidade

- `main` é protegida: alterações chegam somente por pull request, atualizado com `main`,
  com os checks `ESLint`, `Prettier`, `Testes` e `Build` aprovados.
- Antes de cada push, executar a partir de `frontend/` os comandos do workflow
  `.github/workflows/frontend.yml`: `npm ci`, `npm run lint`, `npm run format:check`,
  `npm test`, `npm run api:generate`, verificação de que os tipos gerados estão versionados
  e sem diff, e `npm run build`. Se algum gate falhar, não fazer push.
- Agentes MUST NOT fazer commit, push, criar branch ou executar limpeza destrutiva sem
  solicitação explícita, e MUST preservar alterações existentes.
- Uma etapa ou feature só é concluída após validar seu critério de aceite; o encerramento
  MUST informar arquivos alterados, verificações executadas, bloqueios e trabalho restante.
- Decisões arquiteturais relevantes MUST ser registradas como ADR em `docs/decisions/`, no
  formato definido em `docs/arquitetura_plano.md` §16.

## Governance

- Esta constituição prevalece sobre outras práticas do repositório. Orientações operacionais
  detalhadas ficam em `frontend/AGENTS.md`; a base arquitetural, em
  `docs/arquitetura_plano.md`; decisões específicas, nos ADRs. Em caso de conflito, a
  divergência MUST ser esclarecida com o responsável antes da implementação.
- Toda spec e plano Spec Kit (`/speckit-specify`, `/speckit-plan`) MUST passar pelo
  "Constitution Check", incluindo as práticas de design do Princípio VIII; violações
  exigem justificativa explícita na seção de complexidade do plano ou ajuste do desenho.
- Revisões de PR MUST verificar conformidade com os princípios acima.
- Emendas são feitas por pull request que altere este arquivo, com Sync Impact Report e
  atualização dos documentos afetados (AGENTS.md, planos, ADRs).
- Versionamento semântico: MAJOR para remoção ou redefinição incompatível de princípios;
  MINOR para novo princípio ou seção, ou expansão material; PATCH para esclarecimentos e
  redação.

**Version**: 1.3.0 | **Ratified**: 2026-12-14 | **Last Amended**: 2026-12-15
