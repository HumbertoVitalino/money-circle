# Perguntas — Desenho Funcional de U3 ("de quem é" e confirmação)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (U3) e `unit-of-work-story-map.md`: US2.1, US2.2, US2.3 e a parte de U3 em US7.1;
- `inception/user-stories/stories.md`: AC2.1.1 a AC2.1.6, AC2.2.1 a AC2.2.7 e AC2.3.1 a AC2.3.4, com a observação de US2.2 sobre quem sai do organizador;
- `inception/requirements-analysis/requirements.md`: FR6.1 a FR6.8 e a premissa sobre parcelas e séries;
- `inception/domain-design/decisions.md`: ADR-014;
- `inception/refined-mockups/mockups.md` (R9) e `interaction-spec.md` (`OwnershipChoice` e as marcas de `TransactionRow`);
- `inception/contract-design/contract-summary.md`: contratos 2 (acréscimos de U3), 11 e 12;
- o código de hoje: `split_mode` em `app.transaction`, `app.recurring_series` e `app.installment_purchase`, `private.split_expense_total`, `app.ensure_series_month`, `app.write_installments`, `changeSplitMode` e `editTransaction` em `src/ledger/application/`.

## Já definido (não perguntado de novo)

- **Três opções.** Num organizador compartilhado, todo gasto é Dividida, Só minha ou Só de [nome], e começa em Dividida. No Pessoal não há opção (FR6.1; AC2.1.1, AC2.1.4). Com três ou mais membros ativos, "Só de" deixa escolher o membro (AC2.1.5).
- **O que cada uma desconta.** Dividida segue a Divisão do mês. Só minha é 100% de quem lançou, sem confirmação. Só de [nome] não desconta de ninguém enquanto espera ou depois de recusada, e desconta 100% da pessoa nomeada depois de confirmada (FR6.2 a FR6.5).
- **Só a pessoa nomeada responde.** O banco garante isso com `app.answer_expense_confirmation` e tirando de `authenticated` o UPDATE das colunas da confirmação (ADR-014; AC2.2.3). Não há prazo (FR6.6; AC2.2.4).
- **Reconfirmação.** Um "Só de" confirmado volta a esperar quando muda o valor, a data ou de quem é; descrição e categoria não (FR6.7; AC2.3.1 a AC2.3.3). Passar qualquer gasto para "Só de" pede confirmação (FR6.8; AC2.1.6).
- **Recusado.** Não desconta de ninguém, e quem lançou escolhe Só minha, Dividida ou apagar (FR6.5; AC2.2.5 a AC2.2.7).
- **Parcelas e séries.** A escolha vale para a compra ou a série inteira, e uma resposta cobre todas as parcelas e ocorrências que esperam a mesma pessoa (premissa de `requirements.md`; AC2.3.4; contrato 12).
- **Divisão.** Passa a somar só os gastos Divididos (contrato 11).
- **Migração.** `split` vira `split` e `individual` vira `author` (ADR-014). A coluna `split_mode` só sai numa entrega posterior, quando o código não a lê mais (contrato 12; `team.md`, Deployment).

---

## Q1. [Regra] Gasto "Só de [nome]" quando essa pessoa sai do organizador

A observação de US2.2 deixou para este desenho o que acontece quando a pessoa nomeada sai (ou é removida, ou exclui a conta) com um gasto esperando a resposta dela. Depois de sair, ela não pode mais responder.

A. O gasto passa a "recusado", com a marca "Ana saiu do organizador", e quem lançou decide como numa recusa: Só minha, Dividida ou apagar. Um gasto que ela já tinha confirmado continua dela (recomendado: ninguém arca sem ter concordado, e quem lançou não fica com um gasto parado para sempre)
B. O gasto passa a Só minha de quem lançou, sem perguntar
C. O gasto continua esperando, fora do saldo de todos, até alguém editá-lo
X. Other (please specify)

[Answer]: A

## Q2. [Regra] Quando a própria pessoa nomeada edita um gasto já confirmado

Hoje qualquer membro ativo edita qualquer gasto. Se Ana muda o valor de um gasto "Só da Ana" que ela já confirmou, FR6.7 faria Ana confirmar a própria mudança.

A. Quando quem muda valor ou data é a própria pessoa nomeada, o gasto continua confirmado. A reconfirmação vale para as mudanças feitas por outra pessoa e para toda troca de dono (recomendado: o objetivo de FR6.7 é ninguém arcar com algo diferente do que aceitou, e quem mudou já aceitou)
B. Sempre volta a esperar, também quando a própria Ana muda
X. Other (please specify)

[Answer]: A

## Q3. [Tela] Onde a pessoa confirma ou recusa, e onde quem lançou decide, antes de U4

A tela de Pendências (R7) e o painel só chegam em U4. Até lá, as pendências aparecem na lista do organizador (`unit-of-work.md`, U3).

A. Na linha do gasto, na lista do organizador. A linha mostra a marca ("aguardando sua confirmação", "aguardando confirmação de [nome]" ou "recusado por [nome]"). Ao abrir o gasto, a tela de edição mostra no topo [Confirmar] e [Recusar] para a pessoa nomeada, e [Fica só minha], [Dividir] e [Apagar] para quem lançou um gasto recusado. Em U4, R7 usa as mesmas ações (recomendado: funciona e dá para testar em homologação já em U3, sem tela nova que U4 trocaria)
B. Botões direto na linha da lista, sem abrir o gasto
C. Só em U4, pela tela de Pendências. U3 entrega as regras e as marcas, sem as ações na tela
X. Other (please specify)

[Answer]: A
