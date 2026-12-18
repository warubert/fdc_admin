# ADR-024: Estilos do frontend administrativo com Tailwind CSS

## Status

Accepted. Registrado originalmente como ADR-017; renumerado em 18/12/2026
porque o backend usou o ADR-017 para o escopo industrial da Parte 1. Como o
ADR-013, este número pertence ao frontend.

## Contexto

Até a Etapa 4 do [plano do Admin](../frontend_admin_plano.md), os estilos do
frontend ficavam em duas folhas globais (`index.css` e `App.css`), com cerca de
690 linhas e classes por convenção de nome (`.button-primary`, `.data-table`,
`.gate-card`). Cada tela nova acrescentava seletores globais, cores repetidas
em hexadecimal e regras que dependiam da ordem e da especificidade dos
seletores. Com produtos, preços e estoque nas próximas etapas, esse arquivo
cresceria sem fronteiras por domínio.

## Decisão

- O frontend usa [Tailwind CSS](https://tailwindcss.com/) v4, integrado ao
  Turbopack do Next pelo loader `@tailwindcss/turbopack`
  (`frontend/next.config.mjs`).
- A única folha de estilos é `frontend/src/app/globals.css`, importada no
  layout raiz. Ela importa o Tailwind, define os tokens visuais em `@theme`
  (cores, fontes) e, em `@layer base`, só o que vale para todo o documento
  (fonte e cores do `html`, foco visível).
- Os componentes são estilizados com utilitários no `className`. Cores e
  fontes vêm dos tokens (`bg-brand`, `text-ink-soft`, `font-display`); valores
  arbitrários de cor não são usados.
- Combinações repetidas em várias telas ficam em constantes ou funções TypeScript
  próximas do domínio que as usa: `src/shared/ui/styles.ts` (botões, campos,
  diálogos, títulos), `src/identity/ui/styles.ts` e
  `src/catalog/ui/categoriesStyles.ts`. Variantes são mapas completos e
  exclusivos, para que nenhuma combinação produza utilitários em conflito; não
  há biblioteca de mesclagem de classes.
- Estados de interface são expressos com variantes ligadas aos atributos de
  acessibilidade já existentes (`aria-busy:`, `aria-invalid:`,
  `aria-[current=true]:`, `disabled:`, `empty:`), sem classes de estado extras.
- O `prettier-plugin-tailwindcss` ordena as classes, e o `npm run format:check`
  da CI garante essa ordem.

## Consequências

- Não há seletores globais por componente: remover ou mover um componente leva
  seus estilos junto, e as telas de cada domínio não afetam as demais.
- Mudanças de identidade visual (cores e fontes) são feitas em `@theme`.
- Testes não devem localizar elementos por classe CSS; usam papéis, rótulos e
  elementos semânticos, como já era a prática do projeto.
- O `className` fica mais longo; quando uma combinação se repete, ela deve ser
  extraída para os módulos de estilos ou para um componente.
- A troca não altera comportamento nem acessibilidade. As cores de borda e
  texto secundário que eram quase iguais foram unificadas nos tokens.
