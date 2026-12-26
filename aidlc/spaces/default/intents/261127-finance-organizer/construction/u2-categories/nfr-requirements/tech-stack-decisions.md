# Decisões de Stack — U2 Categorias (`u2-categories`)

**Entradas:** `functional-spec.md` e `rules.md` da U2, NFR8 e NFR11 de `requirements`, `contract-summary` e `technology-stack`. Aquele levantamento é anterior à U1; a stack em uso é a que a U1 instalou.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Linguagem, aplicação e banco | Os mesmos da U1: TypeScript estrito, Next.js na Vercel e Postgres do Supabase com Row Level Security | A unidade só acrescenta casos de uso e uma tela | Nenhuma tecnologia nova se justifica |
| Componentes de tela | Os componentes shadcn/ui e os tokens do Orçabeto já usados | Consistência e acessibilidade já conferidas | Biblioteca de menus ou listas à parte |
| Ordenação das categorias | Regra de domínio em TypeScript puro, recebendo a contagem como argumento | Testável sem banco e sem ciclo com o Ledger (ADR-007) | Ordenar numa consulta que junta categorias e lançamentos |
| Testes | Vitest e Playwright com axe, como na U1 | Já fazem parte do `npm run verify` | — |

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR8.2 | A tela de categorias e o "Mais" do registro atendem WCAG 2.1 AA: menu de ações com nome acessível que diz a categoria, uso completo por teclado, seção recolhida anunciada como tal, erro ligado ao campo e foco devolvido ao fechar. | O axe no Playwright não acha violação AA; um teste cria, renomeia, arquiva e restaura só com o teclado. | NFR8 |
| NFR11.5 | O `npm run verify` continua passando, com o piso de 80% de linhas inalterado e os testes da U1 verdes. | Saída do comando. | NFR11 |
