# Perguntas — Desenho Funcional de U6 (caixinhas)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (U6) e `unit-of-work-story-map.md`: US5.1 e a parte de U6 em US7.1 e US7.2;
- `inception/user-stories/stories.md`: AC5.1.1 a AC5.1.6, AC7.1.1 a AC7.1.4 e AC7.2.1 a AC7.2.3;
- `inception/requirements-analysis/requirements.md`: FR14.1 a FR14.6, FR7.1, FR7.4, FR7.5, FR8.8, FR17.1 a FR17.3 e NFR9;
- `ideation/rough-mockups/wireframes.md` (T10 e o bloco "Investimentos" do painel) e `user-flow.md` (F8); `inception/refined-mockups/interaction-spec.md` e `design-system-mapping.md` (R13);
- `inception/domain-design/components.md` (Savings) e `inception/contract-design/contract-summary.md`: contratos 5 (`PersonalBalancePortV1`, com `investedCents`, `redeemedCents` e `getTotalWealth`), 8 (`SavingsPortV1`) e 10 (`AccountDeleted`).

## Já definido (não perguntado de novo)

- **Criar.** A caixinha tem um nome e é da própria pessoa (FR14.1, FR17.1).
- **Aplicar.** Soma à caixinha e tira do saldo do mês. Pode passar do saldo: o saldo fica negativo, em destaque, com aviso no próprio formulário antes de salvar, sem bloquear (FR14.2, FR7.4; R13).
- **Resgatar.** Devolve ao saldo do mês e tira da caixinha. Nunca passa do valor da caixinha: a tentativa é negada, nada muda, e a mensagem diz quanto a caixinha tem ("A caixinha tem R$ 600,00") (FR14.3; AC5.1.3; F8).
- **Atualizar o valor.** Muda só a caixinha (rendimento), nunca o saldo (FR14.4; AC5.1.4).
- **Arquivar.** Só com valor zero; com valor maior, a ação é recusada (FR14.6; AC5.1.5).
- **Patrimônio total.** Saldo disponível mais o valor de todas as caixinhas (FR14.5; AC5.1.1).
- **Painel.** Ganha o bloco "Investimentos" com a quantidade de caixinhas e o total, e a linha "Patrimônio total (saldo + caixinhas)" (FR8.8; AC5.1.6; wireframe do painel).
- **Privacidade e exclusão.** Ninguém mais lê nem muda as caixinhas de uma pessoa; a exportação CSV não as leva; excluir a conta apaga caixinhas e movimentos, tudo ou nada (FR17.1 a FR17.3; AC7.1.1, AC7.1.3, AC7.2.1, AC7.2.3).

---

## Q1. [Regra] Caixinha que já tem dinheiro

A pessoa já tem R$ 6.000,00 numa reserva antes de usar o app e quer criar a caixinha "Reserva" com esse valor. O saldo começa no patrimônio informado no perfil (FR2.2). Aplicar tira do saldo do mês (FR14.2); atualizar o valor não mexe no saldo (FR14.4). Se o patrimônio informado já inclui a reserva, ela seria contada duas vezes no patrimônio total.

A. Ao criar, a pessoa informa quanto a caixinha já tem, e esse valor entra sem mexer no saldo. O patrimônio do perfil passa a ser só o dinheiro fora das caixinhas, e as boas-vindas e o perfil dizem isso em uma frase (recomendado: o saldo de cada mês continua igual, e o patrimônio total soma os dois sem contar nada duas vezes)
B. Ao criar, o valor inicial sai do saldo do mês de início, como uma aplicação naquele mês. O patrimônio do perfil continua incluindo o que está nas caixinhas
C. A caixinha nasce vazia; para registrar o que ela já tem, a pessoa usa "Atualizar o valor" (mesmo efeito de A, sem campo na criação e sem a frase no perfil)
D. A caixinha nasce vazia; a pessoa aplica o valor no mês atual, o que tira esse valor do saldo deste mês
X. Other (please specify)

[Answer]: A

## Q2. [Regra] Data das aplicações e dos resgates

O contrato da porta pede uma data para cada aplicação e resgate (`occurredOn`), e mudar uma aplicação de um mês passado recalcula aquele mês e os seguintes (FR7.5). Nenhum requisito diz que datas são aceitas.

A. Qualquer dia do mês de início do saldo até hoje; uma data passada recalcula aquele mês e os seguintes (recomendado: o mesmo das entradas avulsas, que vão até hoje e nunca para o futuro)
B. Só hoje
C. Do mês de início do saldo até hoje, e também datas futuras (muda o saldo dos meses que ainda não chegaram)
X. Other (please specify)

[Answer]: A

## Q3. [Produto] Corrigir uma aplicação ou um resgate lançado errado

FR7.5 prevê mudar uma aplicação passada, mas nenhum requisito nem tela diz como a pessoa faz isso. "Atualizar o valor" não serve para corrigir, porque não mexe no saldo.

A. Cada caixinha mostra o histórico de aplicações e resgates, e cada um pode ser apagado; para corrigir, a pessoa apaga e lança de novo (recomendado: o mesmo padrão dos pagamentos e repasses da fatura)
B. O histórico permite editar (valor e data) e apagar
C. Sem histórico nem correção: a pessoa compensa com o movimento contrário (um resgate para desfazer uma aplicação)
X. Other (please specify)

[Answer]: A

## Q4. [Produto] Patrimônio total nos meses passados

O painel mostra o patrimônio total, saldo mais caixinhas (FR14.5), e permite voltar a meses passados. O saldo de um mês passado é o daquele mês, mas o valor atualizado da caixinha ("Atualizar o valor") é um valor só, o de agora.

A. O patrimônio total aparece só no mês atual; nos meses passados o painel mostra o saldo, sem a linha do patrimônio total (recomendado: nunca mistura o saldo de um mês com o valor das caixinhas de outro)
B. Guardar a data de cada atualização de valor e mostrar, em cada mês passado, o valor das caixinhas no fim daquele mês
C. Usar o valor atual das caixinhas em todos os meses
X. Other (please specify)

[Answer]: A

## Q5. [Produto] Caixinha arquivada

Arquivar só é possível com valor zero (FR14.6). As aplicações e os resgates que ela teve continuam contando nos saldos dos meses em que aconteceram.

A. Sai da lista principal e fica numa seção "Arquivadas", de onde pode ser restaurada (recomendado: o mesmo padrão dos cartões)
B. Some da tela de vez, sem restaurar
X. Other (please specify)

[Answer]: A

## Q6. [Produto] Nome da caixinha

O nome é o único dado da caixinha na criação (FR14.1). Os cartões têm nome de 1 a 40 caracteres e podem ser renomeados.

A. Nome de 1 a 40 caracteres, pode ser renomeado, e não pode repetir o nome de outra caixinha não arquivada da pessoa (recomendado: como os cartões, e evita duas "Reserva" na mesma lista)
B. Como A, mas nomes repetidos são permitidos
C. Nome de 1 a 40 caracteres, sem renomear depois de criado
X. Other (please specify)

[Answer]: A
