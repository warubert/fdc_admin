# Decisões autônomas — Etapa 22 (Vitrine)

Decisões tomadas sem consulta ao usuário depois do clarify, com fase, contexto, opções
consideradas, escolha e justificativa.

## D1 — Sem branch dedicada (Fase 2)

- **Contexto**: o Spec Kit não tem hook de branch e as regras (constituição, `frontend/AGENTS.md`)
  proíbem criar branch sem pedido explícito.
- **Opções**: criar `feat/etapa-22-vitrine`; seguir em `main` sem commit.
- **Escolha**: seguir na árvore atual (`main`), sem commit, como nas etapas 20 e 21.
- **Justificativa**: branch, commit e PR ficam para o usuário.

## D2 — Dois módulos: `content/` e `storefront/` (Fase 4, research R1)

- **Contexto**: a vitrine tem dois donos no backend (Content e Storefront, ADR-028).
- **Opções**: um módulo único; dois módulos; um por entidade.
- **Escolha**: `src/content/` (informações, páginas, banners) e `src/storefront/` estendido
  (coleções, homepage, configurações, domínios).
- **Justificativa**: DDD (Princípio VIII) espelhando o ADR-028, sem fragmentar em sete slices.

## D3 — Fuso da loja vem das configurações da vitrine (Fase 4, research R5)

- **Contexto**: a etapa 21 fixou `America/Sao_Paulo` porque a identidade não traz fuso; as
  configurações da vitrine trazem `timezone`, e o agendamento depende dele.
- **Opções**: fixo; do navegador; das configurações da vitrine.
- **Escolha**: das configurações, lidas pelo layout da vitrine; até carregar (ou em falha), o fixo,
  com o agendamento desabilitado enquanto carrega.
- **Justificativa**: constituição (fuso da loja só na apresentação) e coerência com o servidor.

## D4 — Imagem publicada não é baixada (Fase 4, research R7)

- **Contexto**: o contrato admin só baixa a imagem do rascunho (logo e banner).
- **Opções**: usar a API pública; mostrar só metadados da publicada.
- **Escolha**: bloco "Publicado" mostra "enviada em …"/"Sem imagem"; a prévia é a do rascunho.
- **Justificativa**: Princípio II (não presumir rotas) e superfícies separadas (constituição).

## D5 — Nomes dos produtos referenciados (Fase 4, research R6)

- **Contexto**: coleções e seções só trazem `product_ids`; a lista de publicados traz nome.
- **Opções**: ler o catálogo para todos; só ids; publicados + catálogo para os ausentes.
- **Escolha**: lista de publicados (até 10 páginas de 100) e, para os ausentes, `GET` do catálogo
  quando houver `catalog.products.read`; sem nome, "Produto fora da vitrine".
- **Justificativa**: FR-014 com o menor número de requisições e sem presumir rotas.

## D6 — Criação por rota e edição no detalhe; seções em diálogo (Fase 4, research R2/R11)

- **Contexto**: página tem corpo até 20.000 caracteres; banner exige imagem depois de criado.
- **Escolha**: `/nova`/`/novo` para página, banner e coleção; detalhe para editar e operar;
  seções da homepage em diálogo (como os diálogos de pedidos e estoque).
- **Justificativa**: padrão de produtos; formulários longos fora de diálogo.

## D7 — `429` como `unavailable` com `Retry-After` (Fase 4, research R8)

- **Contexto**: o contrato da vitrine não documenta `429`; a constituição exige `Retry-After`.
- **Escolha**: mesmo tratamento da etapa 21 (`kind: 'unavailable'` + `retryAfterSeconds`).
- **Justificativa**: consistência e sem refatorar `CatalogErrorKind`.

## D8 — Lista fixa de fusos brasileiros (Fase 4, research R12)

- **Contexto**: o contrato diz "Brazilian IANA time zone" sem enumerar.
- **Escolha**: 16 fusos IANA do Brasil; um valor do servidor fora da lista é mantido e exibido.
- **Justificativa**: o servidor decide (`422`); a lista só orienta.

## D9 — Endereço da página bloqueado fora de rascunho (Fase 6, analyze rodada 1)

- **Contexto**: a primeira versão da spec bloqueava o slug da página depois da primeira publicação;
  o contrato diz "The slug only changes while the page is a draft".
- **Escolha**: bloqueado em `published`/`scheduled`, liberado em `draft` (inclusive após retirar).
- **Justificativa**: Princípio II (contrato como fonte da verdade) e ADR-028.

## D10 — Opções de coleção da homepage (Fase 6, analyze rodada 1)

- **Contexto**: o select de "Coleção em destaque" e os resumos precisam dos nomes das coleções; a
  lista é paginada (até 100 por página).
- **Escolha**: `loadCollectionOptions` lê páginas de 100 até esgotar, no máximo 10; id ausente
  aparece como "Coleção removida".
- **Justificativa**: menor leitura que atende lojas com até 1.000 coleções, sem presumir rotas.

## D11 — Tela pequena verificada no roteiro manual (Fase 6, analyze rodada 1)

- **Contexto**: um teste que localizasse elementos por classe CSS violaria `frontend/AGENTS.md`.
- **Escolha**: teste automatizado só dos `data-label` das listas; a ausência de rolagem horizontal
  em 360 px fica no roteiro manual (quickstart passo 12).
- **Justificativa**: jsdom não calcula layout; regra de testes do projeto.

## Analyze

- 3 rodadas: rodada 1 com 8 itens (0 C / 2 H / 3 M / 3 L), rodada 2 com 3 itens (0/0/1/2), rodada 3
  sem itens. Nenhum LOW pendente.

## D12 — Sensores de arraste (implement, T022)

- **Contexto**: R10 cita `PointerSensor` e `TouchSensor` juntos.
- **Opções**: `PointerSensor` + `TouchSensor`; `MouseSensor` + `TouchSensor`.
- **Escolha**: `MouseSensor` + `TouchSensor` (atraso curto) + `KeyboardSensor`.
- **Justificativa**: o `PointerSensor` também recebe o toque e anularia o atraso que separa arraste
  de rolagem.

## D13 — Publicar e agendar com o formulário alterado (implement)

- **Contexto**: publicar usa o rascunho do servidor, não o que está digitado.
- **Opções**: publicar mesmo assim; salvar antes automaticamente; bloquear.
- **Escolha**: bloquear com "Salve as alterações antes de publicar.".
- **Justificativa**: evita publicar um conteúdo diferente do que a pessoa está vendo, sem repetir
  nem encadear mutações.

## D14 — Quando oferecer "Publicar" (implement)

- **Contexto**: páginas e banners comparam rascunho e publicado; informações e homepage aceitam
  publicar de novo sem efeito.
- **Escolha**: informações e homepage oferecem sempre que há rascunho; páginas e banners não
  oferecem em publicada sem alterações.
- **Justificativa**: transições de research R4; o servidor continua a autoridade.

## D15 — Acrescentar e remover com ordem não salva (implement)

- **Opções**: descartar a ordem local; misturar; bloquear.
- **Escolha**: bloquear até salvar ou descartar a ordem (coleções e homepage).
- **Justificativa**: a resposta do servidor substituiria a ordem local sem aviso.

## D16 — Peças compartilhadas criadas na implementação (implement)

- **Contexto**: as telas repetiam descarte por contexto, `403`, `429`, leitura e formulário.
- **Escolha**: `shared/application/gatewayThunk.ts` (sobre `catalogThunkCreator`/`settle`),
  `shared/ui/` (`useLoad`, `useAction`, `useDraftForm`, `useLocalOrder`, `ResourceList` etc.);
  `PublicationPanel` e `ConfirmActionDialog` ficam em `content/ui` e são reusados pela vitrine.
- **Justificativa**: uma implementação por comportamento, sem mudar o contrato das camadas.

## D17 — `429` nas operações da etapa 20 (implement)

- **Opções**: mudar o mapeamento de todo o gateway; só o das operações novas.
- **Escolha**: as novas mapeiam `429` para `unavailable` com espera; as da etapa 20 não mudam.
- **Justificativa**: R8 pede não alterar o comportamento da publicação de produto.

## D18 — Object URL das imagens de conteúdo (roteiro manual, T090)

- **Contexto**: o console acusou `Blob` no `payload` da ação (verificação de serialização do
  Redux).
- **Escolha**: `loadContentImage` devolve só a object URL, criada depois de conferir a loja, como
  na mídia; corrigido com teste.
- **Justificativa**: ações serializáveis, mesmo padrão do projeto.

## D19 — Servidores já em execução no roteiro manual (T090)

- **Contexto**: backend (porta 3000) e `next dev` (porta 5173) já estavam rodando e não foram
  iniciados pelo agente de implementação.
- **Escolha**: reusá-los, sem parar nem reiniciar e sem apagar `.next/dev`.
- **Justificativa**: não parar programas de terceiros; as rotas novas responderam `200`.

## D20 — Nomes dos produtos destacados e recusa de domínio (converge rodada 1)

- **Escolha**: nomes (com "não aparece na loja") abaixo do resumo da seção, no rascunho e no
  publicado; o `422` do domínio aparece no campo e some quando o texto muda.
- **Justificativa**: FR-014 e US6/AC3; o resumo de `contracts/ui-routes.md` não muda.

## Converge

- Converge rodada 1: 2 tarefas anexadas
- Converge rodada 2: 0 tarefas anexadas (Converged; todos os gates passando na mesma rodada)

## Correções após a revalidação manual (29/12/2026)

- **Seletor de produtos perdia o foco**: ao acrescentar, o botão do produto some e o foco caía no
  `body`, então Esc e Tab deixavam de funcionar e o diálogo ficava por cima da página. Agora o foco
  vai para o próximo "Acrescentar" (ou "Fechar", se não houver), e volta ao mesmo botão na recusa
  (`ProductPickerDialog.tsx`, com testes).
- **Criação ambígua permitia reenvio imediato**: em banner, página e coleção, o botão de criar fica
  desabilitado depois de uma resposta ambígua, mantendo o formulário, até a pessoa clicar em "Já
  conferi a lista" (`AmbiguousCreation.tsx` e as três telas de criação, com testes). Cumpre o
  research R9 sem reenvio automático.
