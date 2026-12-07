# Perguntas — Desenho Funcional de U1 (fatia fina)

**Entradas:**
- `inception/units-generation/unit-of-work.md` (U1) e `unit-of-work-story-map.md`: US1.1, US1.2, US1.5 e a parte de U1 em US7.1 e US7.2;
- `inception/user-stories/stories.md`: AC1.1.1 a AC1.1.5, AC1.2.1 a AC1.2.6 e AC1.5.1 a AC1.5.4;
- `inception/requirements-analysis/requirements.md`: FR1, FR4, FR5 e FR17;
- `inception/refined-mockups/mockups.md`: R3 e R8;
- `inception/domain-design/components.md`, com ADR-016 a ADR-018;
- `inception/contract-design/contract-summary.md`: contratos 1, 2, 10, 11 e 16;
- o código atual da Divisão: `src/income-split/`, `monthly_income`, `income_sharing_settings` e `app.month_split`.

## Já definido (não perguntado de novo)

- **Fonte.** Uma fonte tem nome, valor padrão e mês de início, que por padrão é o mês atual (FR1.1).
  - O valor vai de R$ 0,01 a R$ 9.999.999,99, em centavos inteiros (AC1.1.3).
  - Mudar o valor padrão vale do mês atual em diante; os meses anteriores mantêm o valor que tinham (FR1.4).
  - Encerrar vale a partir de um mês: aquele mês e os seguintes não contam (FR1.5).
- **Renda do mês na Divisão.** É a soma das fontes vigentes no mês. Entradas avulsas não entram (FR5.1). O ajuste do mês chega em U2.
- **Divisão em espera.** Fica esperando quando algum membro ativo não tem fonte vigente no mês ou não deu o consentimento naquele organizador. A tela diz quem falta e o quê (FR5.3; R8).
- **Consentimento e visibilidade.** Continuam por organizador, com o texto novo de R8 (FR5.2; AC1.2.5). Com visibilidade por proporção, o valor nunca sai do banco (FR5.4).
- **Congelamento.** Continua ao sair, ser removido, excluir a conta ou retirar o consentimento. Usa a renda do perfil daquele momento (FR5.6) e acha quem saiu pela marca do contrato 16.
- **Migração única** (FR4.2; AC1.5.3, AC1.5.4). Apaga as rendas por vínculo, os lançamentos e séries de entrada e as categorias de entrada. Troca o check de `kind` para só gasto. Mantém os gastos e os meses congelados.
- **Organizadores só com gastos** (FR4.1): o registro rápido e a edição perdem a escolha entre entrada e saída.
- **Exclusão de conta.** PersonalIncome apaga as fontes e o histórico de valores, depois do Organizers (ADR-018).
- **Limites propostos.** Nome de 1 a 60 caracteres, sem exigir nome único. Até 20 fontes abertas por pessoa. São proteção contra abuso, que você pode mudar no resumo.

---

## Q1. [Regra] Até quando pode ser o mês de início de uma fonte?

A migração apaga as rendas atuais. Depois dela, todo mês passado e não congelado de um organizador compartilhado fica "esperando" até cada membro ter uma fonte que valha naquele mês.

A. De qualquer mês passado até o mês atual. Quem quiser a Divisão dos meses passados cria a fonte com início lá atrás; mês congelado não muda (recomendado: é a mesma regra da renda de hoje, sem renda futura, e permite refazer o histórico depois da migração)
B. Do mês atual até 12 meses à frente, sem meses passados: os meses passados ficam esperando ou congelados
C. Qualquer mês, de passado a até 12 meses à frente
X. Other (please specify)

[Answer]: A

## Q2. [Regra] O que "Excluir fonte" (menu de R3) faz?

A. Apaga a fonte e todo o histórico dela. A Divisão dos meses não congelados passa a não contar a fonte, e o formulário avisa isso antes (recomendado: serve para corrigir uma fonte criada por engano; é o mesmo efeito de qualquer mudança de renda num mês aberto, FR5.5)
B. Só pode excluir enquanto a fonte começa no mês atual e ainda não valeu em mês passado; depois disso, só encerrar
C. Não há exclusão, só encerrar
X. Other (please specify)

[Answer]: A

## Q3. [Cálculo] Quem recebe os centavos que sobram na divisão das cotas, quando duas rendas são iguais?

Hoje vão um a um da maior renda para a menor, e no empate para quem informou a renda primeiro. Com a renda no perfil, "quem informou primeiro" deixa de existir.

A. No empate, quem deu o consentimento primeiro naquele organizador (recomendado: é estável, vale por organizador e não precisa de dado novo)
B. No empate, o membro mais antigo do organizador
C. No empate, quem criou a fonte mais antiga
X. Other (please specify)

[Answer]: A

## Q4. [Migração] O que acontece com os consentimentos que já existem?

O texto do consentimento muda: passa a falar da renda do perfil, e não da renda digitada no organizador.

A. A migração apaga os consentimentos e as escolhas de visibilidade. Cada membro consente de novo com o texto novo, e a visibilidade volta para "só a proporção" (recomendado: a base do consentimento mudou, e as rendas antigas também são apagadas)
B. Os consentimentos e a visibilidade continuam valendo com o texto novo
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- **Fontes no Perfil.**
  - Uma fonte tem nome (1 a 60 caracteres, sem exigir nome único), valor padrão de R$ 0,01 a R$ 9.999.999,99 e mês de início.
  - O mês de início vai de qualquer mês passado até o mês atual, e o padrão é o mês atual (Q1).
  - Cada pessoa tem até 20 fontes abertas.
  - Mudar o valor vale do mês atual em diante. Encerrar vale a partir de um mês.
  - "Excluir fonte" apaga a fonte e o histórico dela, e a Divisão dos meses não congelados deixa de contá-la, com aviso antes (Q2).
- **Divisão.**
  - A renda do mês é a soma das fontes vigentes, sem entradas avulsas.
  - A Divisão espera quando falta fonte ou consentimento, e diz quem falta.
  - No empate de rendas, os centavos que sobram vão primeiro para quem consentiu antes naquele organizador (Q3).
  - Com visibilidade por proporção, o valor nunca sai do banco.
- **Consentimento.** É por organizador, com o texto novo. A migração apaga os consentimentos e visibilidades existentes: cada membro consente de novo, e a visibilidade volta para "só a proporção" (Q4).
- **Migração única.**
  - Apaga as rendas por vínculo, os lançamentos e séries de entrada, as categorias de entrada e os consentimentos.
  - Mantém os gastos e os meses congelados.
  - Os organizadores passam a oferecer só gastos, na mesma entrega.
- **Congelamento e exclusão de conta.** O congelamento usa a renda do perfil e acha quem saiu pela marca do `app.end_membership`. A exclusão de conta apaga as fontes depois do Organizers.

- Looks correct
- Request changes

[Answer]: Looks correct
