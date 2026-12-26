# Perguntas — Requisitos Não Funcionais de U3 ("de quem é" e confirmação)

**Entradas:**
- o desenho funcional de U3: `functional-spec.md` (F1 a F8) e `rules.md` (BR1.1 a BR9.2), com as observações Minor da revisão 2;
- NFR1 a NFR10 de `requirements.md`;
- contratos 2, 10, 11 e 12 de `contract-summary.md`;
- os requisitos não funcionais de U1 e U2, cujas metas continuam valendo;
- a stack atual: Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`.

## Já definido (não perguntado de novo)

- **Medição.** Como em U1 e U2: teste de integração contra o Supabase local, com 10 aquecimentos, 100 medidas e p95, depois de `VACUUM ANALYZE`.
- **Isolamento.** RLS das três tabelas continua a de hoje. O teste tenta confirmar como quem lançou, como outro membro, por UPDATE direto e como não membro (ADR-014; BR2.6).
- **Registros.** Os códigos `transaction.ownership`, `transaction.confirm` e `transaction.refuse`, só com código e resultado (BR8.3).
- **Volta atrás.** A ponte entre `split_mode` e `ownership` mantém o código anterior funcionando (BR8.4). A migração só acrescenta colunas e converte valores, sem apagar dados.

---

## Q1. [Desempenho] Volume de referência para medir U3

A. O organizador de U1 (10 membros, 36 meses e 10.000 gastos), com 20% dos gastos como Só de [nome], 50 esperando a resposta da pessoa medida e 50 recusados que ela lançou, 20 séries e 50 compras parceladas; a pessoa está em 10 organizadores (recomendado: reaproveita o volume já medido em U1 e põe nas listas de pendência um número maior que o uso real)
B. O mesmo volume, sem pendências além de 5 por pessoa
C. O dobro do volume de U1 (20.000 gastos por organizador)
X. Other (please specify)

[Answer]: A

## Q2. [Regra] Série "Só de [nome]" confirmada por quem depois saiu do organizador

A revisão do desenho funcional notou que uma série confirmada continua gerando ocorrências confirmadas depois que a pessoa nomeada sai. Essas ocorrências entram nos totais do organizador, mas na parte de ninguém, porque a pessoa saiu.

A. As ocorrências geradas depois da saída nascem recusadas, com a marca da saída, e quem lançou decide (Fica só minha, Dividir ou Apagar) para a série dali em diante. As que já existiam continuam dela (recomendado: segue a sua resposta Q1 do desenho funcional; ninguém arca sem ter concordado e o gasto não fica sem dono)
B. Continuam nascendo confirmadas, da pessoa que saiu, até alguém editar a série
X. Other (please specify)

[Answer]: A
