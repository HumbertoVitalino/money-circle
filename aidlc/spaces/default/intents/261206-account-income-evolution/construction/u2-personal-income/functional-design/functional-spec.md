# Especificação funcional — U2 (renda pessoal: ajuste do mês e entrada avulsa)

**Entradas:**
- `entities.md` e `rules.md` desta etapa;
- `inception/user-stories/stories.md`: US1.3, US7.1 e US7.2;
- `inception/contract-design/contract-summary.md`: contratos 1, 11 e 15;
- `inception/refined-mockups/interaction-spec.md`: `MonthIncomeDialog` (R4) e a entrada avulsa (R5);
- o que U1 construiu: `src/personal-income/`, `app.income_source`, `app.income_source_amount`, `app.person_month_incomes`, `app.month_split`, `app.freeze_split_on_exit` e `app.delete_my_income_on_account_deletion`;
- respostas Q1 a Q4 de `functional-design-questions.md`.

## Visão geral

U2 completa a renda da pessoa. Ela pode:
- **ajustar o valor de uma fonte num mês**, inclusive para zero, e desfazer o ajuste;
- **lançar uma entrada avulsa**, que soma só no saldo.

A Divisão dos meses abertos passa a usar o valor com o ajuste. Os meses congelados não mudam. Tudo fica no componente PersonalIncome. IncomeSplit só muda a função interna que lê a renda.

## Fluxos

### F1. Abrir as entradas do mês (R4)

1. A pessoa abre Perfil > Rendimentos. A seção "Entradas do mês" mostra o mês atual (BR5.1).
2. Ela escolhe um mês (atual ou anterior) e toca [Abrir].
3. O servidor lê, numa transação da pessoa:
   - `getMonthIncome(mês)`: as fontes que valem no mês, cada uma com o valor padrão, o ajuste (ou nada) e o valor do mês, mais as entradas avulsas do mês e os dois totais (BR1.5, BR2.6);
   - as Divisões afetadas, pela função nova `app.my_month_split_targets(mês)`: os organizadores compartilhados com vínculo ativo e consentimento da pessoa, criados até aquele mês, cada um dizendo se o mês está congelado. Sem renda, proporção ou membros (BR3.5).
4. R4 abre com uma linha por fonte, o rótulo "ajustado" onde há ajuste, as entradas avulsas e os avisos (BR5.2, BR5.3). Sem fontes, R4 mostra o estado vazio com o link para as fontes.

### F2. Ajustar um mês

1. Em R4, a pessoa muda o valor de uma ou mais fontes "neste mês". Os avisos de recálculo e de congelamento já estão visíveis. Quando a renda do mês fica zero, aparece também o aviso de 0% (BR5.3).
2. [Salvar] envia uma única ação, `saveMonthIncome(mês, linhas)`, com as linhas mudadas.
3. O servidor confere a origem e abre uma transação da pessoa. Toma a trava uma vez (BR1.7) e, para cada linha:
   - valida o valor (BR1.1) e o mês (BR1.2);
   - se o valor é igual ao padrão do mês, volta ao padrão (BR1.9);
   - senão, grava o ajuste, substituindo o anterior (BR1.3).

   Qualquer falha desfaz todas as linhas (BR1.8).
4. Resposta: R4 fecha, o foco volta para [Abrir], e a mensagem "Entradas de [mês] salvas." aparece.
5. Na próxima leitura, a Divisão do mês em cada organizador não congelado já usa o valor novo (BR3.2). Num organizador congelado, nada muda (BR1.6, BR3.3).

**Falhas:**
- VALIDATION: nada foi gravado. R4 continua aberto com os valores digitados e a mensagem no campo da linha que falhou.
- NOT_FOUND: a fonte não é da pessoa ou foi excluída. Nada foi gravado, e R4 recarrega o mês.
- Erro inesperado: os campos ficam e aparece [Tentar de novo].

### F3. Desfazer um ajuste

1. Numa linha "ajustada", a pessoa toca "Voltar ao padrão".
2. A linha passa a mostrar o valor padrão, e o [Salvar] a envia como "voltar ao padrão" no mesmo `saveMonthIncome` (BR1.8). A porta também oferece `clearAdjustment(fonte, mês)` sozinho, com a trava da pessoa (BR1.7). Os dois apagam o ajuste e aceitam qualquer mês com formato válido (BR1.4).
3. A linha volta ao valor padrão sem o rótulo "ajustado". A Divisão do mês segue BR3.2 e BR3.3.

### F4. Lançar uma entrada avulsa (R5)

1. Em R4, a pessoa toca [+ Entrada avulsa]. R5 abre com:
   - a data no mês de R4: hoje, se for o mês atual; senão, o dia 1;
   - uma chave nova contra envio repetido.
2. Ela informa a data, o valor e a descrição e toca [Salvar].
3. O servidor confere a origem e valida a data, o valor e a descrição (BR2.1 a BR2.3). Grava com a chave e devolve a entrada; se a chave já foi usada, devolve a entrada que já existe (BR2.4).
4. R5 fecha, e R4 mostra a entrada na lista do mês e o total de entradas atualizado. Se a data cair em outro mês, R4 não a mostra, e a mensagem diz "Entrada lançada em [mês]."

### F5. Excluir uma entrada avulsa

1. Em R4, a pessoa toca [Excluir] numa entrada avulsa e confirma.
2. O servidor chama `removeOneOff(id)`. Uma entrada de outra pessoa dá NOT_FOUND (BR2.5, BR4.1).
3. A entrada some da lista, e o total do mês volta.

### F6. A Divisão depois de um ajuste

- **A renda:** `app.person_month_incomes` passa a somar, por fonte que vale no mês, o ajuste quando existe e o valor padrão quando não existe (BR3.1). Ela também diz se a pessoa tem fonte vigente no mês.
- **A prontidão:** `app.month_split` não muda de assinatura nem de formato, e já calcula na leitura (BR3.2). Muda só a prontidão (BR3.6):
  - um membro com fonte vigente e renda zero está pronto e fica com 0%;
  - a Divisão espera pela renda quando um membro não tem fonte vigente, ou quando a renda de todos soma zero.
- **O mês congelado:** devolve as proporções e cotas guardadas (BR3.3).

### F7. O congelamento com ajustes

`app.freeze_split_on_exit` continua com os casos e as recusas de U1. Ele lê a renda pela mesma `app.person_month_incomes`, então passa a usar os ajustes daquele momento e a prontidão de BR3.6 (BR3.4). O salvar de R4 é uma transação só, com a trava da pessoa (BR1.7, BR1.8). Por isso, um congelamento simultâneo vê todas as linhas de um salvar ou nenhuma.

### F7a. Encerrar uma fonte com ajustes

Ao encerrar uma fonte (regra 1.7 de U1), a mesma transação apaga os ajustes dos meses depois do novo fim. Assim não sobra ajuste que não conta (BR1.10).

### F8. Exclusão de conta

A função `app.delete_my_income_on_account_deletion` apaga, nesta ordem:
1. as entradas avulsas;
2. os ajustes;
3. os valores;
4. as fontes.

Ela apaga só as linhas de `auth.uid()` e só com `app.account_deleting` ligado (BR4.3). A ordem da reação a `AccountDeleted` não muda: Organizers antes de PersonalIncome, como em U1. Uma falha desfaz tudo (BR4.4).

## Mudanças por componente

| Componente | Mudança |
|---|---|
| PersonalIncome (banco) | Tabelas `app.income_source_adjustment` (fonte, mês, valor 0..999999999, chave `(source_id, month)`, cascata a partir da fonte) e `app.income_one_off` (pessoa, data, valor 1..999999999, descrição 1..140, chave única `(person_id, idempotency_key)`, índice por pessoa e data), com RLS ligada e forçada. `app.delete_my_income_on_account_deletion` apaga as duas. |
| PersonalIncome (porta) | `adjustMonth`, `clearAdjustment`, `saveMonthIncome` (lote de R4, BR1.8), `addOneOff` e `removeOneOff`. `getMonthIncome` passa a trazer `adjustedCents`, `effectiveCents` e `oneOffs`, e `getMonthlyIncomeTotals` passa a somar as avulsas. Sai o `CONFLICT` de `adjustMonth` (Q1). `endSource` apaga os ajustes depois do fim (BR1.10). |
| IncomeSplit (banco) | `app.person_month_incomes` passa a usar os ajustes e a dizer se a pessoa tem fonte vigente no mês (sem dizer quantas), com os mesmos privilégios. `month_split` e `freeze_split_on_exit` passam à prontidão de BR3.6, sem mudar de assinatura. |
| IncomeSplit (leitura para R4) | Função restrita nova `app.my_month_split_targets(p_month date) returns table(organizer_id uuid, organizer_name text, frozen boolean)`: `security definer`, `search_path` vazio, `execute` só para `authenticated`, 42501 sem chamador. Devolve só organizadores compartilhados com vínculo ativo e consentimento do chamador, criados até o mês (BR3.5). |
| Contratos | Atualizar em `contract-summary.md` os contratos 1, 11 e 15 e o cabeçalho da porta, como diz o fim de `rules.md`. |
| WebApp | Seção "Entradas do mês" em Perfil > Rendimentos, `MonthIncomeDialog` (R4), formulário de entrada avulsa (R5), ações com `assertSameOrigin` e os códigos de registro de BR4.2. |
| Plataforma | Prefixo `income_one_off` no registrador. |
| Dublês | `src/testing/in-memory.ts` com os ajustes, as avulsas e a soma do mês com ajuste. |

## Modelo de dados

```mermaid
erDiagram
  PERSON ||--o{ INCOME_SOURCE : "tem"
  INCOME_SOURCE ||--|{ INCOME_SOURCE_AMOUNT : "valor padrão a partir de"
  INCOME_SOURCE ||--o{ INCOME_SOURCE_ADJUSTMENT : "ajuste de um mês"
  PERSON ||--o{ INCOME_ONE_OFF : "lança"
  INCOME_SOURCE_ADJUSTMENT {
    uuid source_id
    date month
    bigint amount_cents
  }
  INCOME_ONE_OFF {
    uuid id
    uuid person_id
    date received_on
    bigint amount_cents
    text description
    text idempotency_key
  }
```

Em texto: a pessoa tem fontes. Cada fonte tem o histórico de valores padrão (U1) e, agora, ajustes de um mês. A pessoa também tem entradas avulsas, que não se ligam a fonte nenhuma.

## Estados de um mês de uma fonte

```mermaid
stateDiagram-v2
  [*] --> Padrao
  Padrao --> Ajustado: ajustar (BR1.1, BR1.2)
  Ajustado --> Ajustado: ajustar de novo (BR1.3)
  Ajustado --> Padrao: voltar ao padrão (BR1.4)
```

Em texto: um mês de uma fonte usa o valor padrão até ser ajustado. Ajustar de novo troca o valor. "Voltar ao padrão" volta ao valor padrão.

## Testes previstos

| Camada | O que prova |
|---|---|
| Unidade (domínio) | BR1.1 (0, 1, 999.999.999 e 1.000.000.000), BR1.2 (antes do início, depois do fim, mês futuro), BR1.5 (ajuste, padrão, fonte encerrada com ajuste), BR2.1 a BR2.3 (limites), BR2.6 (total com avulsas) |
| Unidade (casos de uso, com dublês) | Ajustar, ajustar de novo, desfazer, desfazer sem ajuste e fora da faixa (sucesso), valor igual ao padrão (BR1.9), salvar em lote com uma linha inválida (nada gravado, BR1.8), encerrar apagando os ajustes depois do fim (BR1.10), lançar com a mesma chave duas vezes, excluir de outra pessoa (NOT_FOUND) |
| Integração (Supabase local) | RLS das duas tabelas para a pessoa, outro membro e não membro (AC7.1.1, AC7.1.2); `person_month_incomes` com ajuste, com ajuste zero e com fonte encerrada; Divisão recalculada (AC1.3.6) e mês congelado sem mudança (AC1.3.7, AC1.3.8); renda zero de um membro (0%, Divisão calculada e congelamento feito) e soma zero de todos (esperando, sem congelar) (BR3.6); congelamento com ajuste; salvar em lote concorrente a um congelamento (todas as linhas ou nenhuma); `app.my_month_split_targets` sem renda, sem outros membros, sem organizador sem consentimento, sem organizador criado depois do mês, recusando sem chamador e sem `execute` para `anon` (BR3.5); contrato 15 apagando ajustes e avulsas e recusando fora da exclusão (AC7.2.1); falha forçada na exclusão (AC7.2.3); logs sem valores (AC7.1.4); equivalência da soma do mês entre TypeScript e SQL |
| Componentes | `MonthIncomeDialog` (padrão, ajustado, avisos, vazio, erro), formulário de entrada avulsa, seção "Entradas do mês" |
| Ponta a ponta (axe) | Ajustar dezembro e ver janeiro sem ajuste (AC1.3.1); desfazer (AC1.3.2); ajustar para zero (AC1.3.3); lançar uma avulsa e ver o total (AC1.3.5); Divisão recalculada com duas contas (AC1.3.6); tudo só com o teclado |
