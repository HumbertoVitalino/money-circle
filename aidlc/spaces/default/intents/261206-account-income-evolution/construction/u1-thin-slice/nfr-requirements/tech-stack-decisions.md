# Decisões de stack — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** `functional-spec.md` e `rules.md` de U1, NFR3, NFR6 e NFR8 de `requirements`, contratos 1, 11 e 16 de `contract-summary` e `technology-stack`.

A stack não muda (restrição de `requirements`): Next.js, TypeScript `strict`, Supabase (PostgreSQL), Drizzle, Vitest, Playwright com axe, shadcn/ui e os tokens do Orçabeto.

## Decisões

| Assunto | Decisão | Motivo | Alternativa descartada |
|---|---|---|---|
| Onde mora a renda | Módulo novo `src/personal-income/` com o esqueleto do time (`domain`, `application`, `infrastructure`, `contracts`) e a porta `PersonalIncomePortV1` | ADR-016; o IncomeSplit fala com ele só pela porta | Manter a renda no `income-split`, que misturaria pessoa e organizador |
| Valor do mês | Tabela de valores por mês de início, com o valor em vigor achado pelo maior mês de início que não passa do mês | Mudar a partir de um mês sem mexer no passado (BR1.5, BR1.6) | Um valor por mês gravado, que exigiria lançamento todo mês |
| Leitura das rendas na Divisão | `app.month_split` passa a ler as fontes dentro do banco, com as mesmas assinaturas | A renda escondida não sai do banco (NFR7.1); contrato 11 | Ler as rendas pela porta no servidor, que traria a renda escondida para a aplicação |
| Quem saiu, no congelamento | Marca local da transação (`set_config(..., true)`), uma por vínculo | Contrato 16; o `end_membership` já limpa a pessoa do vínculo | Passar a pessoa no evento, que o congelamento teria de confiar |
| Concorrência | Trava por pessoa até o fim da transação, tomada por toda escrita de fonte e pelo congelamento em ordem de id | BR2.8 e BR1.4 sem impasse | Travar só as linhas existentes, que não cobre linhas novas |
| Cotas | A função pura de hoje, em inteiros, com o desempate novo e o mesmo cálculo em SQL | NFR3; teste de equivalência | Só no banco, que tiraria os testes de unidade |
| Telas | Componentes shadcn/ui e tokens do Orçabeto. Novos: a lista de fontes e o formulário de fonte. Mudam: `SplitPanel` e o registro rápido. Saem: `IncomeDialog` e a faixa de renda pendente | Consistência com o design system | — |
| Testes | Vitest, Testing Library, integração contra o Supabase local e Playwright com axe | Já estão no `npm run verify` | — |

Nenhuma dependência nova.

## Qualidade e acessibilidade

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR6.1 | Perfil > Rendimentos, o formulário de fonte, o menu [...] e o `SplitPanel` novo atendem WCAG 2.1 AA e funcionam por teclado. "Encerrada", "falta a renda" e "falta o consentimento" são ditos em texto, nunca só por cor ou ícone, e o diálogo devolve o foco ao fechar. | O axe no Playwright não acha violação AA, e um teste cria, muda e encerra uma fonte só com o teclado. | NFR6 |
| NFR8.2 | Toda mudança de schema ou de função SQL de U1 atualiza os dublês em `src/testing/in-memory.ts`: fontes, valores, soma do mês, marca do `end_membership` e congelamento pela renda do perfil. A renda por vínculo sai dos dublês. | Os testes de unidade que usam os dublês passam, e um teste confere que o dublê e o banco dão a mesma Divisão para o mesmo cenário. | NFR8, team.md (Testing Posture) |
| NFR8.3 | A renda do mês (BR1.9) e as cotas (BR2.4) têm testes de equivalência TypeScript/SQL. | Os dois testes rodam no `npm run verify`. | NFR8, BR1.9, BR2.4 |
