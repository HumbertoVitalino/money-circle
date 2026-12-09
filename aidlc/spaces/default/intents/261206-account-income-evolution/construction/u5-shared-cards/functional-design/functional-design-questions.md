# Perguntas — Desenho Funcional de U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (U5) e `unit-of-work-story-map.md`: US4.1 a US4.6 e a parte de U5 em US7.1 e US7.2;
- `inception/user-stories/stories.md`: AC4.1.1 a AC4.6.4;
- `inception/requirements-analysis/requirements.md`: FR7.3, FR8.6, FR8.8, FR10 a FR13 e as premissas do Pessoal da convidada, do fim automático do compartilhamento e da compra aguardando confirmação;
- `inception/refined-mockups/mockups.md`: R7, R10, R11 e R12, com o ponto deixado em aberto para este desenho (a compra do Pessoal da convidada no cartão do dono);
- `inception/contract-design/contract-summary.md`: contratos 6 (`CardsPortV1`), 10 (eventos) e 13 (`app.card_invoice`);
- `inception/domain-design/decisions.md`: ADR-013 e ADR-018.

## Já definido (não perguntado de novo)

- **Um convite por cartão.** Um cartão tem no máximo um compartilhamento ativo ou um convite pendente; outro convite dá `CONFLICT`. Convites não expiram (contrato 6).
- **Quem pode ser convidado.** Só quem divide com o dono um organizador compartilhado ativo (FR11.1; AC4.2.2).
- **Fim do compartilhamento.** O dono para de compartilhar ou a convidada sai. Também termina sozinho quando os dois deixam de dividir qualquer organizador compartilhado ativo. Depois disso a convidada não vê o cartão nem as faturas, e as compras continuam onde estão (FR11.3; premissa; AC4.2.5, AC4.2.6).
- **Mês da fatura.** Vem do dia de fechamento, como hoje no Ledger; parcelas, uma por fatura (FR13.1; AC4.3.3). Cada compra guarda o dia de fechamento usado ao ser lançada (`closing_day_used`), então mudar o dia vale para as compras novas, e as faturas já lançadas, pagas ou repassadas não mudam (AC4.1.2).
- **O que cada um vê.** Em detalhe: as compras dos organizadores compartilhados de que a pessoa participa e as do próprio Pessoal. O Pessoal do outro aparece numa linha só somada, sem descrição, categoria, data ou contagem, nos dois sentidos (FR12; premissa; contrato 13).
- **Compra aguardando confirmação.** Entra no total da fatura e fica fora da parte de cada um até ser confirmada (premissa; AC4.3.4).
- **Situação da fatura.** "em aberto", "paga em parte" ou "paga", sempre em texto. Um pagamento maior que o total mostra "O pagamento passa do total em R$ X" e deixa seguir (FR13.2; R12).
- **Saldo.** Pagamento e repasse nunca mudam o saldo de ninguém. A compra conta no saldo no mês da fatura (FR13.3, FR13.4, FR7.3; D-12).
- **Juros.** Não são calculados; quem quiser os lança como um gasto (FR13.5).

---

## Q1. [Regra] Compra do Pessoal da convidada no cartão do dono

Ana, convidada do cartão de Rafa, compra R$ 50,00 no Pessoal dela usando esse cartão. Rafa paga a fatura inteira ao banco. Pela letra de FR13.4, a parte de Ana soma só a cota dela nos Divididos e os "Só da Ana" confirmados, então esses R$ 50,00 ficariam fora do que ela deve repassar.

A. A parte de Ana inclui também as compras do Pessoal dela feitas no cartão de Rafa. A parte passa a ser: cota nos Divididos + "Só da Ana" confirmados + Pessoal de Ana no cartão (recomendado: quem paga o banco é Rafa, e o "falta" mostra o que Ana realmente deve)
B. Seguir a letra de FR13.4: as compras do Pessoal de Ana ficam fora da parte dela. Os dois acertam isso fora do produto
C. A convidada não pode lançar compra no Pessoal dela no cartão do dono, só nos organizadores compartilhados (contraria AC4.3.1, que permite o Pessoal)
X. Other (please specify)

[Answer]: A

## Q2. [Regra] Quem lança o pagamento da fatura

O pagamento ao banco é lançado à mão e fica ligado à fatura (FR13.3).

A. Só o dono do cartão lança, corrige ou apaga pagamentos; a convidada vê os pagamentos e a situação (recomendado: é o dono quem paga o banco, e assim a situação não depende de dois registros)
B. Os dois lançam pagamentos, e a lista mostra quem lançou cada um
X. Other (please specify)

[Answer]: A

## Q3. [Regra] Corrigir ou apagar um pagamento ou um repasse

Um valor lançado errado precisa ser desfeito.

A. Quem lançou pode apagar o próprio registro e lançar de novo; não há edição. O outro só vê (recomendado: simples, e cada um responde pelo que lançou)
B. Quem lançou pode editar e apagar o próprio registro
C. Os dois podem editar e apagar qualquer registro da fatura
X. Other (please specify)

[Answer]: A

## Q4. [Regra] Arquivar um cartão compartilhado

Hoje, arquivar tira o cartão das compras novas e mantém as compras já lançadas (AC4.1.3).

A. Arquivar não encerra o compartilhamento: o cartão some das compras novas para os dois, e a convidada continua vendo as faturas, os pagamentos e os repasses. Restaurar vale para os dois (recomendado: ainda há fatura para pagar e repasse para acertar)
B. Arquivar encerra o compartilhamento, como "parar de compartilhar"
X. Other (please specify)

[Answer]: A

## Q5. [Regra] Repasse maior que o que falta

Ana deve R$ 70,00 e registra um repasse de R$ 100,00.

A. Aceita e mostra "O repasse passa do que falta em R$ 30,00", como no pagamento maior que o total (recomendado: o mesmo comportamento do pagamento, R12)
B. Recusa o repasse acima do que falta
X. Other (please specify)

[Answer]: A
