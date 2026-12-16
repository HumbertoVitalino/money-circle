# Perguntas — Requisitos Não Funcionais de U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- o desenho funcional de U5: `functional-spec.md` (F1 a F13) e `rules.md` (BR1.1 a BR8.3), com as respostas Q1 a Q5 e as correções da revisão 1;
- NFR1 a NFR10 de `requirements.md`;
- contratos 2, 6, 10, 12 e 13 de `contract-summary.md`;
- os requisitos não funcionais de U1 a U4, cujas metas continuam valendo (NFR1.1 a NFR1.46, NFR2.1 a NFR2.28, NFR3.1 a NFR3.33, NFR7.1 a NFR7.21);
- a stack atual: Next.js na Vercel em `gru1` e PostgreSQL do Supabase em `sa-east-1`.

## Já definido (não perguntado de novo)

- **Medição.** Como em U1 a U4: teste de integração contra o Supabase local, com 10 aquecimentos, 100 medidas e p95, depois de `VACUUM ANALYZE`; o 4G pelo Lighthouse.
- **Isolamento.** RLS ligada e forçada em `card_share`, `invoice_payment` e `invoice_transfer`; testes como outra pessoa, convite pendente, compartilhamento encerrado e não membro (BR8.1, NFR2).
- **A fatura no banco.** `app.card_invoice` é SECURITY DEFINER, com `search_path` vazio, e não devolve nada do Pessoal do outro além da soma (contrato 13, BR4.3).
- **Equivalência.** O mês da fatura existe em TypeScript e em SQL e tem teste de equivalência (NFR8).
- **Registros.** Só códigos e identificadores, nunca valores nem nomes de cartão (BR8.3, NFR7).
- **Migrações.** Só para a frente, e cada uma funciona com o código da publicação anterior (team.md). A migração das parcelas existentes não muda o mês de nenhum saldo.

---

## Q1. [Desempenho] Volume de referência para medir a fatura

A fatura soma as compras de um cartão em todos os organizadores. As metas de U1 a U4 usam três organizadores com 10.000 gastos cada, em 36 meses, e 1.000 organizadores de fundo.

A. O volume de U4, mais um cartão compartilhado entre a pessoa medida e outra pessoa, com 300 compras por mês de fatura nos 36 meses. As compras ficam espalhadas pelos três organizadores e pelos dois Pessoais, com 10% delas parceladas. Há também 1.000 cartões de fundo de outras pessoas (recomendado: fica bem acima do uso real e mede o pior caso da fatura e do registro rápido)
B. Um cartão com cerca de 50 compras por mês, perto do uso real, sem cartões de fundo
X. Other (please specify)

[Answer]: A

## Q2. [Desempenho] Meta da fatura no servidor

A fatura é uma leitura só (`app.card_invoice`), com as compras visíveis, a soma do resto, a parte da convidada com a Divisão de cada organizador, os pagamentos e os repasses.

A. Até 500 ms no servidor em 95% das vezes, com o volume de Q1, e a tela da fatura (R12) utilizável em até 3 s no celular com 4G, conferida pelo Lighthouse como o painel (recomendado: é o mesmo orçamento dos blocos do painel em U4)
B. Até 1 s no servidor, sem conferir a tela da fatura pelo Lighthouse
X. Other (please specify)

[Answer]: A

## Q3. [Confiabilidade] Lançamento repetido de pagamento e repasse

O formulário de pagamento e de repasse manda uma chave única por envio. Se a rede cair depois de gravar, a pessoa pode tocar de novo.

A. O segundo envio com a mesma chave não grava de novo e responde como o primeiro, e o botão fica desabilitado enquanto o envio está em andamento (recomendado: é o padrão do registro rápido de hoje)
B. Só desabilitar o botão, sem conferir a chave no servidor
X. Other (please specify)

[Answer]: A
