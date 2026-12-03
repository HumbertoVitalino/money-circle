# Desenho de Segurança — U4 Registro completo (`u4-ledger`)

**Entradas:**
- `security-requirements.md`, `performance-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` em `construction/u4-ledger/nfr-requirements/`.
- `functional-spec.md` da U4 (F1–F7 e "Pontos para o NFR Design").
- `LedgerPortV1`, `AccountPortV1` e os eventos em `contract-summary`.
- As migrações da U1 à U3.

Os caminhos ao banco são os da U1. Nenhum caso de uso usa chave de serviço.

## Esquema

| Tabela | Mudança | Requisito |
|---|---|---|
| `app.transaction` | Entram `recurring_series_id`, `occurrence_month`, `installment_purchase_id` e `installment_number`. `idempotency_key` passa a aceitar vazio só quando a linha é ocorrência ou parcela. Únicos: série e mês; compra e número. Restrição: não é ocorrência e parcela ao mesmo tempo | NFR9.16, NFR9.17 |
| `app.recurring_series` | Tabela nova, com chave estrangeira composta para organizador, categoria e autora, como o lançamento. Único: autora e chave de idempotência. Índice por organizador e último mês gravado | NFR3.17, NFR10.9 |
| `app.installment_purchase` | Tabela nova, com `closing_day_used` e chave estrangeira para cartão `on delete set null`. Único: autora e chave de idempotência | NFR3.17, NFR9.16 |
| `app.card` | Tabela nova, com `person_id`, `archived_at` e índice por pessoa | NFR3.18 |

Todas com Row Level Security ligado e forçado (NFR3.17).

## Regras de acesso diretas

| Tabela | Ler | Inserir | Alterar (colunas) | Apagar |
|---|---|---|---|---|
| `transaction` | Membro ativo (U1) | Membro ativo, autora é a própria participação (U1) | `amount_cents`, `category_id`, `occurred_on`, `description`, por membro ativo | Membro ativo |
| `recurring_series` | Membro ativo | Membro ativo, autora é a própria participação | `amount_cents`, `category_id`, `description`, `end_month`, por membro ativo | Membro ativo |
| `installment_purchase` | Membro ativo | Membro ativo, autora é a própria participação, cartão ativo da própria pessoa | `total_amount_cents`, `installment_count`, `purchased_on`, `first_installment_month`, `category_id`, `description`; `card_id` e `closing_day_used` só quando o cartão novo é da própria pessoa | Membro ativo |
| `card` | Só a dona | Só a dona | `name`, `closing_day`, `archived_at`, só a dona | Ninguém direto |

O pedido de apagar é aberto a qualquer membro ativo, como FR6.4 pede.

O nome do cartão nunca sai de `card`. A compra expõe só `card_id` opaco e `closing_day_used` (NFR3.18). As telas mostram "parcela 3/10" sem cartão para os outros membros.

## Caminhos restritos

Os três caminhos abaixo seguem NFR3.20:
- são `SECURITY DEFINER`, com `search_path` vazio;
- só `authenticated` pode executá-los;
- leem a pessoa de `auth.uid()`;
- conferem membro ativo e o mesmo organizador;
- copiam a autora da série ou da compra, nunca uma informada por quem chama;
- uma recusa levanta erro e desfaz a transação.

| Função | O que faz |
|---|---|
| `app.ensure_series_month(organizador, mês)` | Trava as séries do organizador que estão atrás do mês (`for update`), grava numa única instrução todas as ocorrências que faltam, do mês seguinte ao último gravado até o mês pedido (até 12 meses à frente, BR15.6), com `on conflict do nothing`, e avança `last_materialized_month` |
| `app.write_installments(compra)` | Apaga e regrava as até 24 parcelas da compra, com a autora da compra e as datas e valores calculados no servidor a partir das colunas da compra |
| `app.delete_organizer_ledger(organizador)` | Na reação a `OrganizerDeleted`, só para a dona ativa: apaga lançamentos, séries e compras do organizador (NFR3.21) |
| `app.delete_my_cards_on_account_deletion()` | Só com a marca `app.account_deleting` igual à própria pessoa (U3): apaga os cartões dela. A chave estrangeira `on delete set null` esvazia `card_id` nas compras, sem tocar em outro campo (NFR3.22) |

**Limite de `app.ensure_series_month` (fecha o que ficou aberto na revisão dos requisitos):** a função nunca grava antes do início da série nem depois de 12 meses à frente do mês atual de São Paulo. O limite por chamada é, portanto, a vida da série, e não um número fixo. Uma série parada há mais de 60 meses grava tudo o que falta na mesma instrução (NFR1.13 mede o caso de 72; 10 anos são 132 linhas). Não se corta nada, para nenhum mês ficar sem a sua ocorrência. `month.ensure` registra a contagem, e um teste cobre uma série parada há 120 meses.

**Datas e valores das parcelas calculados no banco:** a função de parcelas repete no banco a regra de BR17.2 e BR17.3, sem ponto flutuante: divisão inteira com o resto na última parcela (NFR5.2). A aplicação calcula o mesmo para a prévia, e um teste confere que as duas contas dão o mesmo resultado.

## Entrada, origem e registros

- **Entrada:** validada no servidor com esquema; valores sempre inteiros de centavos.
- **Origem (NFR14.5):** as ações novas passam pelo `proxy` da U1 (NFR14.2).
- **Registros e URLs (NFR7.10):** só códigos de ação e resultado. As URLs de edição usam identificadores opacos.

## Testes de segurança

1. Não membro em `transaction`, `recurring_series` e `installment_purchase`, nas quatro operações, e outra pessoa em `card` (NFR3.19).
2. Cada função restrita como membro ativo, não membro, outro organizador e sem sessão; inserção direta com autora alheia recusada (NFR3.20).
3. Limpeza de `OrganizerDeleted` como dona e como membro; limpeza de cartões com e sem a marca (NFR3.21, NFR3.22).
4. Outro membro não recebe o nome do cartão em nenhuma resposta (NFR3.18).
