# Perguntas — Desenho Funcional de U7 (VR/VA e textos legais)

**Entradas:**
- **Unidade e histórias:**
  - `inception/units-generation/unit-of-work.md` (U7) e `unit-of-work-story-map.md`: US6.1, US6.2, US6.3, e a parte de U7 em US7.1 e US7.2;
  - `inception/user-stories/stories.md`: AC6.1.1 a AC6.1.4, AC6.2.1 a AC6.2.3, AC6.3.1 a AC6.3.3, AC7.1.1 a AC7.1.4 e AC7.2.1 a AC7.2.3.
- **Requisitos** (`inception/requirements-analysis/requirements.md`):
  - FR15.1 a FR15.4 e FR16.1 e FR16.2;
  - FR3.3, FR7.3, FR8.8 e FR17.1 a FR17.3.
- **Telas** (`inception/refined-mockups/mockups.md` e `interaction-spec.md`):
  - R2: aceite antes das boas-vindas;
  - R9: "Pago com" no registro rápido, com a trava em Só minha;
  - R14: VR/VA;
  - o bloco "VR/VA" do painel;
  - o `PaidWithField`.
- **Componentes e contratos:**
  - `inception/domain-design/components.md` (Benefits, Ledger, Account);
  - `inception/contract-design/contract-summary.md`: contratos 3 (`paidWithBenefitId` e `getBenefitUsage` na `LedgerPortV2`), 9 (`BenefitsPortV1`), 10 (`AccountDeleted`), 14 (`app.check_paid_with_benefit`, ADR-015) e 15 (`app.delete_my_benefits_on_account_deletion`).
- **Código que já existe:** o catálogo de textos legais em `src/account/legal/catalog.ts`, com versões publicadas como arquivos e uma data de início cada.

## Já definido (não perguntado de novo)

- **Cadastrar e recarregar.** A pessoa cadastra os seus benefícios (VR, VA), cada um com o seu saldo. O saldo é a soma das recargas, lançadas à mão, menos os gastos pagos com o benefício (FR15.1; contrato 9).
- **Saldo negativo.** O saldo do benefício pode ficar negativo. Aparece em destaque, com o sinal e um texto, e não bloqueia nada (FR15.4; AC6.1.2).
- **Gasto pago com VR/VA:**
  - aparece na lista do organizador e no painel, com a marca "VR" ou "VA";
  - conta zero no saldo da pessoa;
  - fica fora da Divisão e de qualquer fatura;
  - desconta do benefício de quem pagou (FR15.2, FR7.3; AC6.2.1 a AC6.2.3).
- **Trava em Só minha.** Num organizador compartilhado, escolher VR ou VA trava "De quem é" em Só minha, com a frase "Gasto pago com VR/VA é só seu e fica fora da Divisão.". O campo Cartão some (R9; contrato 14). No Pessoal, só o campo Cartão some.
- **Conferência no banco.** O banco só aceita pagar com o próprio benefício, ativo, em Só minha ou no Pessoal, e sem cartão (ADR-015; contrato 14).
- **Onde gastei.** Por mês: o valor por organizador e por categoria, e quantas vezes o benefício foi usado (FR15.3; AC6.1.3; R14).
- **Painel.** O painel ganha o bloco "VR/VA", com o saldo de cada benefício (FR8.8; AC6.1.4).
- **Textos legais.** Uma versão nova da política de privacidade trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado (FR16.1; AC6.3.1).
  - O aceite vem antes das boas-vindas e de qualquer outra tela (FR16.2, FR3.3; AC6.3.2).
  - O aceite fica registrado com a data e a versão, e não volta a aparecer depois de aceito (AC6.3.3). O aceite versionado já existe na primeira entrega.
- **Privacidade e exclusão:**
  - só a pessoa lê e muda os próprios benefícios;
  - a exportação CSV não os leva;
  - excluir a conta apaga benefícios e recargas, tudo ou nada (FR17.1 a FR17.3).

---

## Q1. [Regra] Quantos benefícios uma pessoa pode ter

FR15.1 fala em "os seus benefícios (VR, VA)". O contrato 9 dá a cada benefício um tipo (`vr` ou `va`) e um nome. A tela R14 mostra um VR e um VA.

A. No máximo um benefício ativo de cada tipo, VR e VA. O nome vem do tipo ("VR" ou "VA"), e a pessoa pode trocá-lo, com 1 a 40 caracteres (recomendado: é o caso de quase todo mundo, mantém o "Pago com" com duas opções, como na tela, e o rótulo "VR" ou "VA" fica sem ambiguidade)
B. Vários de cada tipo, cada um com um nome diferente (por exemplo, o VR de dois empregos)
C. Um de cada tipo, sem nome próprio
X. Other (please specify)

[Answer]: A

## Q2. [Regra] Saldo do benefício e os meses

R14 tem a navegação por mês, e o contrato 9 dá um `balanceCents` por benefício. Nenhum requisito diz se o saldo é do mês ou acumulado.

A. O saldo é acumulado: todas as recargas até hoje menos todos os gastos pagos com o benefício até hoje. A navegação por mês muda só "Onde gastei" e "Com que frequência" (recomendado: é como o cartão de VR funciona, e o saldo nunca "zera" na virada do mês)
B. O saldo é do mês: recargas do mês menos gastos do mês
C. O saldo é acumulado até o fim do mês escolhido na navegação
X. Other (please specify)

[Answer]: A

## Q3. [Regra] Data de uma recarga

O contrato 9 pede a data da recarga (`rechargedOn`). Nenhum requisito diz que datas valem.

A. Qualquer data até hoje, nunca no futuro (recomendado: o mesmo das entradas avulsas e das caixinhas; a pessoa pode lançar uma recarga que esqueceu)
B. Só hoje
C. Qualquer data, também no futuro (recarga agendada)
X. Other (please specify)

[Answer]: A

## Q4. [Produto] Corrigir uma recarga lançada errado

O contrato 9 só tem `addRecharge`. Nenhuma tela diz como corrigir uma recarga.

A. Cada benefício mostra o histórico de recargas, e cada uma pode ser apagada. Para corrigir, a pessoa apaga e lança de novo, o mesmo padrão das caixinhas e dos pagamentos da fatura (recomendado: o contrato ganha `listRecharges` e `deleteRecharge`)
B. O histórico permite editar (valor e data) e apagar
C. Sem histórico: a pessoa compensa lançando um gasto ou outra recarga
X. Other (please specify)

[Answer]: A

## Q5. [Regra] Arquivar um benefício

O contrato 9 tem `archiveBenefit`, e o banco só aceita pagar com benefício ativo (contrato 14). Nenhum requisito diz quando se pode arquivar, nem o que acontece com os gastos já pagos com ele.

A. Arquivar vale com qualquer saldo; o benefício some do "Pago com" e do painel. Os gastos já pagos com ele continuam marcados e fora do saldo, e ele pode ser restaurado. Arquivado, o mesmo tipo pode ser cadastrado de novo (recomendado: quem troca de emprego arquiva o VR antigo, com qualquer saldo, e o histórico de "Onde gastei" continua certo)
B. Só com saldo zero, como as caixinhas
C. Sem arquivar: o benefício só é apagado, e os gastos pagos com ele voltam a contar no saldo
X. Other (please specify)

[Answer]: A

## Q6. [Regra] Gastos recorrentes, parcelados e edição

O contrato 14 confere o benefício também nas séries recorrentes (`app.recurring_series`) e exige o gasto sem cartão. Uma compra parcelada é sempre no cartão.

A. Um gasto recorrente pode ser pago com o benefício: cada lançamento da série leva a marca. Uma compra parcelada nunca pode, porque é no cartão. Editar um gasto pode trocar o "Pago com" nos dois sentidos, com a mesma trava em Só minha no organizador compartilhado (recomendado: o almoço recorrente pago com VR é um caso comum, e o banco já confere a série)
B. Só gastos avulsos podem ser pagos com o benefício. Nem recorrentes nem parcelados
C. Como A, mas a edição não pode trocar o "Pago com": para trocar, a pessoa apaga e lança de novo
X. Other (please specify)

[Answer]: A

## Q7. [Regra] O gasto pago com o benefício quando a conta é excluída

Excluir a conta apaga os benefícios (FR17.3). Os gastos da pessoa num organizador compartilhado continuam com o organizador, e um gasto pago com o benefício é Só minha, então não entra na Divisão de ninguém.

A. Ao apagar o benefício, os gastos que apontavam para ele perdem o vínculo (ficam com "Pago com" vazio) e continuam Só minha de quem os lançou. Para os outros membros nada muda, porque Só minha nunca entrou na Divisão (recomendado: o gasto do organizador não some, e nenhum dado do benefício sobra)
B. Apagar também os gastos pagos com o benefício
C. Recusar a exclusão da conta enquanto houver gasto pago com o benefício num organizador compartilhado
X. Other (please specify)

[Answer]: A

## Q8. [Produto] A versão nova dos textos legais

O catálogo publica cada versão com uma data de início, e a versão atual é a de data mais recente já alcançada. A produção só recebe as quatro fatias juntas (`team.md`, Deployment). FR16.1 diz "a política de privacidade, e os termos se preciso".

A. Uma versão nova da política de privacidade (`2026-12-v2`), valendo a partir da data em que o código entra em `develop`. Assim a homologação já pede o aceite. Os termos de uso não mudam. O texto é escrito no código desta unidade e você o revisa antes da promoção para produção (recomendado: a política é o texto que trata dos dados; os termos não falam de nenhum dado novo)
B. Versões novas da política e dos termos
C. A versão nova só passa a valer na data da liberação em produção, e até lá a homologação continua com a versão atual
X. Other (please specify)

[Answer]: A
