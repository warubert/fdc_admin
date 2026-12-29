# Decisões autônomas — 015-publicacao-frete

Decisões tomadas sem consulta ao usuário depois do clarify (fase, contexto, opções, escolha e
justificativa).

## D1 — Fase 4 (plan): sem branch dedicada

- **Contexto**: a skill e os AGENTS.md proíbem criar branch sem pedido; o usuário só pediu para
  começar a etapa 20. A árvore está em `main`, limpa.
- **Opções**: criar `feat/etapa-20-…`; trabalhar em `main` sem commit.
- **Escolha**: trabalhar na árvore atual (`main`), sem commit nem push.
- **Justificativa**: regra explícita do projeto; a branch e o PR ficam para o usuário pedir.

## D2 — Fase 4 (plan): sobreposição de faixas detectada no painel

- **Contexto**: o aceite pede "faixas sobrepostas mostradas no campo", mas o `422
  shipping_regions_overlap` não informa as regiões (ADR-033).
- **Opções**: só a mensagem geral do servidor; detecção local + mensagem do servidor.
- **Escolha**: detecção local (faixas fechadas, borda conta) marcada nos campos das regiões
  envolvidas, sem enviar; o servidor continua autoridade com mensagem própria (research R3).
- **Justificativa**: única forma de cumprir o aceite sem mudar o contrato; coerente com o
  Princípio I (a validação local só orienta).

## D3 — Fase 4 (plan): confirmação ao sair da página de frete pelo menu

- **Contexto**: o `UnsavedChangesProvider` só protege troca de loja e logout; os formulários
  anteriores eram diálogos modais. A spec (US2 cenário 9, FR-017) pede confirmação ao sair.
- **Opções**: só troca de loja/logout; links do menu chamam `confirmDiscard()` + `beforeunload`;
  interceptar toda navegação do Next.
- **Escolha**: links do menu em `AdminShell` chamam `confirmDiscard()` antes de navegar, e o
  formulário registra `beforeunload` enquanto sujo (research R5).
- **Justificativa**: menor mudança que cobre o cenário; sem efeito para as telas sem formulário
  sujo; interceptar o roteador seria especulativo.

## D4 — Fase 4 (plan): rótulos das permissões novas na Equipe

- **Contexto**: a página "Equipe" mostra o identificador técnico para permissões sem rótulo; a
  Parte 2 acrescentou permissões que os papéis desta etapa usam.
- **Escolha**: acrescentar só os rótulos de `storefront.content.read/manage` e
  `shipping.read/manage` (FR-020); os de `storefront.settings.manage` e `sales.orders.*` ficam
  para as etapas 21/22.
- **Justificativa**: menor alteração coerente com a etapa (Princípio VII).

## D5 — Fase 4 (plan): módulos `storefront/` e `shipping/` com tipos de erro próprios

- **Contexto**: os códigos `product_not_publishable`, `invalid_transition` e
  `shipping_regions_overlap` não pertencem ao catálogo.
- **Escolha**: tipos de erro por módulo com `catalogThunkCreator<Deps, E>()` (research R1, R2).
- **Justificativa**: DDD e separação de conceitos (Princípios V e VIII), sem acoplar o catálogo.

## D6 — Fase 6 (analyze, rodada 1): áreas do menu na fase Foundational

- **Contexto**: a US3 dependia da tarefa de menu da US2 (as duas áreas estavam juntas), quebrando
  a independência das histórias.
- **Opções**: dividir a tarefa entre as histórias; mover as áreas do menu para a Foundational.
- **Escolha**: teste e implementação das duas áreas do menu na Foundational (T007, T011); a
  confirmação de descarte nos links do menu ficou na US2 (T039, T044). Tarefas renumeradas.
- **Justificativa**: mudança pequena e compartilhada; mantém US1, US2 e US3 independentes.

## D7 — Fase 6 (analyze): resultado

- Rodada 1: 1 HIGH (campos restritos sem citação `Entity.field` nas tarefas de implementação),
  3 MEDIUM (dependência US3→US2; bloqueio durante a troca de loja — FR-018; 360 px — FR-021),
  todos corrigidos. Rodada 2: nenhum CRITICAL/HIGH/MEDIUM; 1 LOW corrigido (plano). Nenhum LOW
  pendente.

## D8 — Implement: formato de data e hora

- **Contexto**: T002 e `ui-routes.md` citam `dd/mm/aaaa hh:mm`; research R8 manda usar o mesmo
  formato de `stockFormat.ts`, que o `Intl` em pt-BR escreve `dd/mm/aaaa, hh:mm`.
- **Escolha**: o formato do painel, com vírgula.
- **Justificativa**: consistência com o histórico de estoque (R8 é a regra concreta).

## D9 — Implement: prazo de um dia

- **Contexto**: o contrato de interface diz "{n} dias" para prazos iguais.
- **Escolha**: "1 dia" no singular.
- **Justificativa**: concordância; sem mudança de comportamento.

## D10 — Implement: como os links do menu pedem o descarte

- **Contexto**: R5 pede `confirmDiscard()` nos links, sem efeito quando nada está sujo.
- **Opções**: interceptar o `onClick`; usar `onNavigate` do `Link` com uma consulta síncrona.
- **Escolha**: `onNavigate` com `isDirty()` novo no contexto de alterações não salvas; o link do
  logotipo entra junto. O teste substitui `next/link`, porque o `Link` real só chama
  `onNavigate` com o roteador montado; o comportamento real foi conferido no navegador.
- **Justificativa**: não intercepta clique com modificador (nova aba) e não muda a navegação
  sem formulário sujo.

## D11 — Implement: troca de loja na lista de publicados

- **Contexto**: o `SessionGate` remonta a página na troca; `?pagina=N` continuaria valendo na
  nova loja, e `ui-routes.md` pede reler a página 1.
- **Escolha**: marca `firstPageRequired` no slice `storefront`, como na lista de produtos, ligada
  só quando a lista já tinha sido aberta.
- **Justificativa**: padrão existente; não afeta um endereço aberto direto depois do login.

## D12 — Implement: ajustes em código compartilhado e em teste existente

- `errorCode` de `catalogHttp.ts` passou a aceitar códigos de outros módulos (`R extends
  string`), como pede T012.
- `tenantEntry.test.ts` e a contagem em `permissionLabels.test.ts` passaram a incluir as áreas e
  os rótulos novos (expectativa atualizada, nada removido).

## D13 — Implement: `403` ao salvar o frete

- **Contexto**: o `403` recarrega as permissões; sem `shipping.manage` a tela trocaria para a
  leitura e perderia o digitado (FR-015).
- **Escolha**: o formulário já aberto continua, desabilitado, com a mensagem.

## D14 — Implement: ambiente da validação

- **Contexto**: backend (porta 3000, base de validação) e `next dev` (5173) já estavam no ar
  antes desta fase; o `npm ci` rodou com o `next dev` ativo.
- **Escolha**: usar os processos existentes, sem pará-los. O `next dev` continuou respondendo e
  servindo o código novo.
- **Dados**: o produto "Val17 FG7M6" foi publicado, arquivado, reativado e retirado (terminou
  ativo e não publicado, como começou, mas com auditoria das mudanças); o frete da Loja Alfa foi
  restaurado (a versão avançou para 3).

## D15 — Implement: desvio de TDD na US3

- **Contexto**: os testes T048 e T049 foram escritos na mesma etapa da implementação (T050 e
  T051), sem execução prévia para observar a falha.
- **Escolha**: registrar o desvio. Os testes acrescentados depois (volta à página 1 na troca de
  loja) foram vistos falhando antes da correção.
