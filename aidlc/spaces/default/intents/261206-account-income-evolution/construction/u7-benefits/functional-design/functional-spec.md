# Especificação funcional — U7 (VR/VA e textos legais)

**Entradas:**
- `inception/user-stories/stories.md`: US6.1, US6.2 e US6.3, e a parte de U7 em US7.1 e US7.2;
- `entities.md` e `rules.md` deste desenho;
- as telas R2, R9, R14 e o bloco "VR/VA" do painel (`inception/refined-mockups/`);
- os contratos 3, 9, 10, 14 e 15 (`inception/contract-design/contract-summary.md`).

## Fluxos

### F1. Cadastrar um benefício (US6.1)

1. Em R14 vazia, a pessoa toca [Cadastrar benefício] e escolhe VR ou VA. Só aparece o tipo que ela ainda não tem ativo (BR1.1).
2. O nome vem preenchido com o tipo e pode ser trocado (1 a 40 caracteres).
3. Ao salvar, o benefício aparece com saldo R$ 0,00.
4. Com VR e VA ativos, o botão some.

### F2. Lançar uma recarga (AC6.1.1)

1. Em R14, a pessoa toca [Registrar recarga] no benefício e informa o valor e a data. A data começa em hoje e nunca vai para o futuro (BR1.3).
2. O formulário cria a chave de idempotência ao abrir. Tocar duas vezes não grava duas recargas.
3. O saldo do benefício sobe. O saldo da pessoa não muda (AC6.1.1).

### F3. Ver e apagar recargas (Q4)

1. Em R14, cada benefício tem "Recargas", que abre o histórico, da mais recente para a mais antiga.
2. Apagar pede confirmação ("Apagar a recarga de R$ 800,00 de 05/12?"). O saldo recalcula (BR1.5).

### F4. Lançar um gasto pago com o benefício (US6.2)

1. Pelo registro rápido (R9) ou por [Lançar gasto] em R14:
   - em R9, o Pago com aparece quando a pessoa tem benefício ativo;
   - [Lançar gasto] abre R9 com o benefício já escolhido e pede o organizador.
2. Ao escolher VR ou VA:
   - num organizador compartilhado, "De quem é" trava em Só minha, com a frase "Gasto pago com VR/VA é só seu e fica fora da Divisão.", anunciada por leitor de tela;
   - o campo Cartão some, também no Pessoal (BR2.2).
3. O servidor confere o benefício e a combinação antes de gravar, e o banco confere de novo (BR2.1). Se o benefício foi arquivado nesse meio-tempo, aparece "Escolha um benefício seu e ativo." e o digitado é mantido.
4. Gravado:
   - o gasto aparece na lista do organizador, em R6 e no painel com a marca "VR" ou "VA", sem sinal de menos (BR2.5);
   - o saldo da pessoa não muda, e o saldo do benefício cai (AC6.2.1; BR2.3);
   - o saldo da pessoa é recalculado a partir do mês do gasto, o que não muda nada, porque ele conta zero (BR2.6).

### F5. Editar o Pago com de um gasto (Q6)

1. Na edição, o Pago com aparece com a escolha atual.
2. De benefício para "Conta ou cartão": a trava some, e o gasto volta a contar no saldo e na Divisão conforme o "De quem é" escolhido.
3. De "Conta ou cartão" para benefício: aplica F4.2. Um "Só de [nome]" ou Dividido vira Só minha.
4. O saldo é recalculado a partir do mês do gasto (BR2.6).

### F6. Onde gastei e com que frequência (AC6.1.3)

1. R14 abre no mês atual, com a navegação de mês. O saldo de cada benefício é sempre o acumulado até hoje (BR1.2).
2. Com o benefício escolhido (o único, ou o tocado), aparece "Onde gastei o VR em dezembro": uma linha por organizador e categoria, com o valor e uma barra (`CategoryBars`).
3. "Com que frequência" mostra "12 usos em dezembro" (BR1.7).

### F7. Arquivar e restaurar (Q5)

1. No menu do benefício, [Arquivar] vale com qualquer saldo e pede confirmação: "O VR sai do Pago com e do painel. Os gastos já pagos com ele continuam marcados. Os gastos recorrentes pagos com ele passam a ser pagos com Conta ou cartão." Arquivar tira a marca das séries no mesmo comando (BR1.6), então a geração dos próximos meses nunca esbarra num benefício arquivado.
2. Os arquivados ficam numa seção "Arquivados" de R14, com [Restaurar]. Restaurar é recusado se já há outro ativo do mesmo tipo (BR1.6).

### F8. Aceitar a versão nova dos textos (US6.3)

1. Ao entrar, quem não aceitou as versões atuais vai para "Antes de continuar" (R2) antes de qualquer outra tela, inclusive as boas-vindas (BR3.2).
2. A tela diz que a política agora trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado, e tem [Ler a política] e [Ler os termos].
3. [Continuar] sem a caixa marcada diz "Marque o aceite para continuar." junto da caixa.
4. Com o aceite gravado (versões e data), seguem as boas-vindas, se for o caso, e depois o painel. O aceite não volta enquanto as versões não mudarem (BR3.3).

### F9. Bloco "VR/VA" do painel (AC6.1.4)

O bloco fica no próprio `Suspense` e no seu `BlockErrorBoundary`.
- Com benefício ativo, mostra o nome e o saldo de cada um, com o negativo em destaque, e leva a R14.
- Sem benefício, mostra o convite para cadastrar (BR1.8).

### F10. Exclusão de conta (US7.2)

Na reação a `AccountDeleted`, Benefits roda depois de Savings (ADR-018).
1. As recargas são apagadas, e depois os benefícios.
2. Ao apagar cada benefício, o próprio banco deixa vazio o vínculo dos gastos e das séries com ele (referência "vazio ao apagar"). A função de Benefits não escreve nas tabelas do Ledger.
3. Tudo roda na mesma operação da exclusão: uma falha desfaz tudo (BR4.3).

## Estados

| Tela ou parte | Vazio | Carregando | Erro | Outro |
|---|---|---|---|---|
| R14 | "Cadastre seu VR ou VA para acompanhar o saldo." com [Cadastrar benefício] | esqueleto | [Tentar de novo] | só um benefício aparece sozinho; saldo negativo em destaque |
| "Onde gastei" | "Nenhum uso do VR em dezembro." | esqueleto | aviso no bloco | organizador deixado aparece como "Organizador que você deixou" |
| Recargas | "Nenhuma recarga ainda." | esqueleto | aviso no diálogo | — |
| Pago com (R9) | escondido sem benefício ativo | — | "Escolha um benefício seu e ativo." | travado em Só minha no organizador compartilhado |
| Bloco do painel | convite para cadastrar | esqueleto | `BlockErrorBoundary` | — |
| Antes de continuar (R2) | — | "Registrando..." | [Tentar de novo] | sem marcar: "Marque o aceite para continuar." |

## Ciclo de vida do benefício

```mermaid
stateDiagram-v2
  [*] --> Ativo: cadastrar
  Ativo --> Ativo: recarga, gasto, renomear
  Ativo --> Arquivado: arquivar (qualquer saldo)
  Arquivado --> Ativo: restaurar (sem outro ativo do mesmo tipo)
  Ativo --> [*]: exclusão de conta
  Arquivado --> [*]: exclusão de conta
```

Texto alternativo: o benefício nasce ativo e recebe recargas e gastos. Pode ser arquivado com qualquer saldo e restaurado se não houver outro ativo do mesmo tipo. Ativo ou arquivado, só some na exclusão da conta.

## Modelo de entidades (derivado de `entities.md`)

```mermaid
erDiagram
  PERSON ||--o{ BENEFIT : "tem"
  BENEFIT ||--o{ BENEFIT_RECHARGE : "recebe"
  BENEFIT |o--o{ TRANSACTION : "paga"
  BENEFIT |o--o{ RECURRING_SERIES : "paga"
```

Texto alternativo: uma pessoa tem benefícios; cada benefício recebe recargas e pode pagar gastos e séries recorrentes. Um gasto ou uma série é pago com no máximo um benefício.

## Mudanças nos contratos

- **Leituras restritas no banco** (revisão do desenho funcional), como `app.my_share_inputs` de U4, com SECURITY DEFINER, só para os benefícios de `auth.uid()`:
  - a soma dos gastos pagos com cada benefício até hoje, que alimenta `balanceCents`;
  - o uso do mês por organizador e categoria, que alimenta `getUsage`.
  
  As duas leem também os organizadores que a pessoa deixou, sem nome nem categoria. A meta de tempo fica nos requisitos não funcionais.
- **`BenefitsPortV1`** (contrato 9) ganha, por Q4 e Q5:
  - `renameBenefit(benefitId, name)`, `restoreBenefit(benefitId)`;
  - `listRecharges(benefitId)` e `deleteRecharge(rechargeId)`.
  
  `listMyBenefits` inclui os arquivados, com `archived: true`.
- **`LedgerPortV2`** (contrato 3):
  - na escrita, recebe `paidWithBenefitId`, como previsto, também na série recorrente;
  - na leitura do gasto, devolve `paidWithBenefit`:
    - para quem lançou, `{ benefitId, kind }`;
    - para os outros membros, `"other"`, sem tipo nem identificador;
    - `null` quando não foi pago com benefício;
  - `getBenefitUsage(benefitId, month)` devolve `{ organizerId | null, categoryId | null, totalCents, count }[]`, pela leitura restrita.
- **`app.check_paid_with_benefit`** (contrato 14) roda também quando muda `paid_with_benefit_id` numa série, como o contrato já diz.
- **`app.delete_my_benefits_on_account_deletion`** (contrato 15) apaga as recargas e depois os benefícios. O vínculo dos gastos e séries é solto pela referência "vazio ao apagar", sem escrita da função nas tabelas do Ledger (Q7).
- **Arquivar** (segunda revisão do desenho funcional):
  - passa por uma função restrita no banco, `app.archive_benefit` (contrato 9, Benefits), que marca o benefício arquivado e tira a marca das séries recorrentes da pessoa pagas com ele, no mesmo comando;
  - escrever em `app.recurring_series`, que é do Ledger, é uma exceção declarada ao contrato 15, com o mesmo cuidado de só tocar nas linhas da própria pessoa;
  - a função trava as séries afetadas (`for update`) antes de mudar, e a geração do mês (`app.ensure_series_month`, contrato 12) trava a mesma série, então as duas nunca se cruzam;
  - um teste de integração põe as duas ao mesmo tempo.
- **Marca para os outros membros:** a coluna `paid_with_benefit_id` continua legível pelos membros, pela RLS do gasto. O mascaramento ("other" sem tipo nem identificador) é feito no repositório do Ledger, o único caminho de leitura do app. Um teste de integração lê o gasto como outro membro pelo repositório e confere que o tipo e o identificador não saem. O desenho técnico avalia esconder a coluna também no banco.
- **Semente de homologação:** `scripts/seed-dashboard-reference.mjs` registra, de forma idempotente, o aceite das versões atuais pela conta de teste, para a conferência da entrega não parar na tela de aceite (BR3.1).

## Casos de borda

- **Gasto num organizador que a pessoa deixou:** continua descontando do benefício. No "Onde gastei", a linha vem sem nome de organizador nem categoria, como "Organizador que você deixou". O saldo e o uso saem de uma leitura restrita do banco, que só devolve totais dos benefícios da própria pessoa e não depende de ela ainda ser membro (BR1.2, BR1.7).
- **Benefício arquivado com série recorrente:** arquivar tira a marca da série, que passa a "Conta ou cartão" daqui em diante (BR1.6). Os lançamentos já gerados mantêm a marca. Num gasto antigo assim, mudar valor, data, descrição ou categoria continua valendo. Mudar o "De quem é" ou o cartão exige trocar o Pago com antes, porque o banco recusa benefício arquivado (BR2.4).
- **O que os outros membros veem:** num organizador compartilhado, o gasto pago com o benefício aparece para eles só com a marca "VR/VA". Eles não recebem o tipo nem o identificador do benefício. A exportação CSV não leva a marca (BR2.5).
- Recarga com a mesma chave de idempotência e outro valor: recusada como conflito, nada muda.
- Saldo do benefício com gasto de data futura: o gasto só conta no saldo do benefício a partir da data dele (BR1.2).
- Pessoa que só tem benefícios arquivados: o Pago com fica escondido, e o painel mostra o convite.

## Testes previstos

- **Unidade:**
  - BR1.1 a BR1.4 e o saldo acumulado (AC6.1.1, AC6.1.2);
  - "Onde gastei" (AC6.1.3);
  - a parte da pessoa zero para o gasto pago com benefício (BR2.3), e a Divisão e a fatura sem ele (AC6.2.2, AC6.2.3).
- **Integração:**
  - isolamento por dono (AC7.1.1, AC7.1.2);
  - `app.check_paid_with_benefit`, com benefício de outra pessoa, arquivado, Dividido, "Só de", com cartão e no Pessoal;
  - recarga idempotente;
  - exclusão de conta com vínculo vazio e com falha forçada (AC7.2.1, AC7.2.3);
  - uma série paga com o VR: arquivar o VR e abrir o mês seguinte do organizador, sem erro e sem marca;
  - sair do organizador e conferir que o saldo e o uso do benefício continuam com os gastos de lá;
  - outro membro lê o gasto e não recebe tipo nem identificador do benefício.
- **Componentes:** R14, o `PaidWithField` com a trava e o aviso, o bloco do painel e a tela de aceite.
- **Ponta a ponta:**
  - cadastrar o VR, recarregar R$ 800,00, gastar R$ 850,00 e ver −R$ 50,00 em destaque;
  - o almoço de R$ 60,00 no Pessoal pago com VR;
  - o gasto de R$ 90,00 na "Casa" fora da Divisão;
  - o aceite da versão nova antes das boas-vindas;
  - axe e teclado nas telas novas.

## Decisões deste desenho

Você deixou estas escolhas comigo e pediu para eu seguir sem perguntar. Fiquei com a opção recomendada em todas. Confira e diga se alguma deve mudar.

| Pergunta | Escolha | O que significa |
|---|---|---|
| Q1 | A | Um VR e um VA ativos por pessoa, com nome trocável |
| Q2 | A | Saldo acumulado; o mês muda só "Onde gastei" |
| Q3 | A | Recarga com qualquer data até hoje |
| Q4 | A | Histórico de recargas; corrigir é apagar e lançar de novo |
| Q5 | A | Arquivar com qualquer saldo; os gastos continuam marcados |
| Q6 | A | Recorrente pode; parcelado não; a edição troca o Pago com |
| Q7 | A | Na exclusão da conta, os gastos perdem o vínculo e continuam Só minha |
| Q8 | A | Só a política ganha a versão 2026-12-v2, valendo desde 2026-12-10. **O texto legal precisa da sua revisão antes da produção.** |

A revisão do desenho também levou a quatro decisões, que ficam com você para conferir:
1. Arquivar um benefício tira a marca das séries recorrentes pagas com ele.
2. O saldo e o "Onde gastei" saem de leituras restritas do banco, que incluem os organizadores deixados.
3. Os outros membros veem só "VR/VA".
4. A conta de teste de homologação aceita a versão nova pela semente.

## Resumo das regras (derivado de `rules.md`)

| Regra | Em uma linha |
|---|---|
| BR1.1 | Um benefício ativo de cada tipo |
| BR1.2 | Saldo = recargas até hoje − gastos até hoje |
| BR1.3 | Recarga de R$ 0,01 a R$ 99.999.999,99, data até hoje |
| BR1.4 | Saldo negativo em destaque, sem bloquear |
| BR1.5 | Histórico de recargas com apagar |
| BR1.6 | Arquivar com qualquer saldo, tirando a marca das séries; restaurar sem outro ativo do tipo |
| BR1.7 | "Onde gastei" por organizador e categoria, com a contagem |
| BR1.8 | Bloco "VR/VA" no painel |
| BR2.1 | Só o próprio benefício ativo, em Só minha ou no Pessoal, sem cartão |
| BR2.2 | Trava em Só minha e Cartão some |
| BR2.3 | Conta zero no saldo, fora da Divisão e das faturas |
| BR2.4 | Recorrente sim, parcelado não, edição troca |
| BR2.5 | Marca "VR"/"VA" para quem lançou, "VR/VA" para os outros; sem sinal de menos |
| BR2.6 | Recalcula o saldo a partir do mês do gasto |
| BR3.1 | Política 2026-12-v2; termos iguais |
| BR3.2 | Aceite antes de tudo |
| BR3.3 | Aceite registrado com versões e data |
| BR4.1 | Só a pessoa lê e muda |
| BR4.2 | Logs só com identificadores |
| BR4.3 | Exclusão apaga tudo; gastos perdem o vínculo |
