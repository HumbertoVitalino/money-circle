# Perguntas — Requisitos Não Funcionais de U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- o desenho funcional de U4: `functional-spec.md` (F1 a F10) e `rules.md` (BR1.1 a BR8.4), com as respostas Q1 a Q5 e as correções das revisões 1 e 2;
- NFR1 a NFR10 de `requirements.md`;
- contratos 1, 2, 3, 4, 5, 10, 11 e 15 de `contract-summary.md`;
- ADR-012 (critério do saldo calculado na leitura) e B4 de `bolt-plan.md` (teste de desempenho antes das telas);
- os requisitos não funcionais de U1 a U3, cujas metas continuam valendo (NFR1.1 a NFR1.31, NFR2.1 a NFR2.20, NFR3.1 a NFR3.23, NFR7.1 a NFR7.16);
- a decisão de 2026-12-07 (U3): a função restrita para as somas de `getMyShareInputs` entra em U4;
- a stack atual: Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`.

## Já definido (não perguntado de novo)

- **Critério do ADR-012.** O painel abre em até 3 s no celular com 4G (NFR1) e o saldo leva até 1 s no servidor, com 36 meses de histórico e 3 organizadores. Passando disso, entra o resumo guardado por mês, invalidado a partir do mês mudado, antes das telas (B4).
- **Medição.** Como em U1 a U3: teste de integração contra o Supabase local, com 10 aquecimentos, 100 medidas e p95, depois de `VACUUM ANALYZE`; o 4G pelo Lighthouse da conferência de homologação.
- **Função restrita das somas.** `getMyShareInputs` deixa de passar pela checagem de RLS linha a linha, no padrão de `private.split_expense_total` (decisão de U3), e também lê os meses dos organizadores deixados, no limite de privacidade do desenho funcional.
- **Isolamento.** `StartingWealth` com RLS ligada e forçada pelo dono; testes como outra pessoa, membro do mesmo organizador e não membro (BR8.1).
- **Registros.** Só códigos e identificadores, nunca valores (BR8.3; NFR7).
- **Migração.** Só acrescenta (tabela, coluna e funções) e funciona com o código da publicação anterior.

---

## Q1. [Desempenho] Volume de referência para medir o saldo e o painel

O ADR-012 fixou 36 meses e 3 organizadores, mas não quantos gastos cada um tem.

A. Três organizadores com o volume de U1 (10 membros, 36 meses e 10.000 gastos cada, 20% Só de [nome], 20 séries e 50 compras parceladas), a pessoa medida com 3 fontes de renda, 1 ajuste e 1 entrada avulsa por mês, o patrimônio informado há 36 meses, e 1.000 organizadores de fundo (recomendado: é o volume já medido em U1 a U3, bem acima do uso real, e mede o pior caso do saldo, que percorre os 36 meses)
B. Três organizadores com cerca de 100 gastos por mês cada (perto do uso real), sem organizadores de fundo
C. O volume de A, com 10 organizadores em vez de 3
X. Other (please specify)

[Answer]: A
