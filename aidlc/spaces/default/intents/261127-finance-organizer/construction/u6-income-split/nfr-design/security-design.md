# Desenho de Segurança — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:**
- `security-requirements.md`, `performance-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` em `construction/u6-income-split/nfr-requirements/`.
- `functional-spec.md` da U6 (F1–F6 e "Pontos para o NFR Design").
- `LedgerPortV1`, `OrganizersPortV1` e os eventos em `contract-summary`.

Os caminhos ao banco são os da U1. Nenhum caso de uso usa chave de serviço.

## Esquema

| Tabela | Mudança | Requisito |
|---|---|---|
| `app.monthly_income` | Nova: `id`, `organizer_id`, `membership_id` (chave composta com o organizador), `month` (texto `YYYY-MM`), `amount_cents` (1 a 999.999.999), `reported_at`, `updated_at`. Único por participação e mês. Índice por organizador e mês | NFR3.27, NFR5.4, NFR10.14 |
| `app.income_sharing_settings` | Nova: `membership_id` (chave), `organizer_id`, `visibility` (`proportion` ou `amount`), `consent_accepted_at` | NFR3.27, NFR7.15 |
| `app.split_snapshot` e `app.split_snapshot_share` | Novas, como em `entities.md`, com o motivo do congelado | NFR3.27, NFR3.29 |
| `app.transaction`, `app.recurring_series`, `app.installment_purchase` | Coluna `split_mode` (`split` ou `individual`), vazia fora de despesa de compartilhado; a migração preenche `split` nas despesas de compartilhados existentes | BR20.7 |

Todas as tabelas novas têm Row Level Security ligado e forçado.

## Regras de acesso diretas

| Tabela | Ler | Inserir | Alterar | Apagar |
|---|---|---|---|---|
| `monthly_income` | Só a própria participação | Só a própria participação ativa, com consentimento registrado e mês até o atual | `amount_cents`, `updated_at`, só a própria, e nunca num mês congelado | Só a própria |
| `income_sharing_settings` | Só a própria | Só a própria participação ativa | `visibility`, só a própria | Ninguém direto (só a retirada do consentimento) |
| `split_snapshot`, `split_snapshot_share` | Membros ativos do organizador | Ninguém direto | Ninguém | Ninguém direto |

A coluna `split_mode` segue as regras de alteração que a U4 deu aos lançamentos, às séries e às compras, acrescentando `split_mode` à lista de colunas.

## Caminhos restritos

Todos são `SECURITY DEFINER`, com `search_path` vazio e executáveis só por `authenticated`. Todos leem a pessoa de `auth.uid()`. Uma recusa levanta erro e desfaz a transação.

| Função | Dono | O que faz |
|---|---|---|
| `app.month_split(organizador, mês)` | IncomeSplit | Confere membro ativo de quem chama. Devolve, por membro ativo, o rótulo, "informada" ou "falta", a proporção, a cota e o valor da renda **só** de quem escolheu `amount`. O total vem de `app.split_expense_total`. Ou devolve o congelado do mês (NFR3.28) |
| `app.split_expense_total(organizador, meses)` | Ledger | A soma das despesas `split` de cada mês pedido. Recebe só organizador e meses. Só aceita quem chama sendo membro ativo, ou ser chamada de dentro de `app.freeze_split_on_exit` |
| `app.freeze_split_on_exit(participação, motivo)` | IncomeSplit | O congelamento de BR20.9, descrito abaixo |
| `app.withdraw_income_consent(organizador)` | IncomeSplit | Congela pela própria participação ativa de quem chama, com motivo `consent-withdrawn`, e apaga as rendas e a preferência dela ali |
| `app.delete_organizer_income_split(organizador)` | IncomeSplit | Na reação a `OrganizerDeleted`, só para a dona ativa, como na U2 e na U4: apaga rendas, preferências e congelados |

**Dono da função do Ledger:** `app.split_expense_total` é do Ledger e entra no contrato 3 como um acesso interno do banco, ao lado de `getSplitExpensesTotal`. A U6 a escreve porque é quem precisa dela, como a U5 fez com as leituras novas.

## Congelamento e repetição (resposta aos achados da revisão dos requisitos)

`app.freeze_split_on_exit(participação, motivo)` distingue três casos:
1. **Chamada válida:** a participação está `ended`, e o seu `ended_at` é o instante da transação corrente (`ended_at = now()`, que no Postgres é o início da transação). Congela os meses fechados e apaga a renda e a preferência dela.
2. **Repetição (NFR9.26):** a participação está `ended`, mas não tem mais renda nem preferência, porque já foi tratada. Não faz nada e não dá erro, mesmo em outra transação.
3. **Chamada indevida (NFR3.29):** a participação está ativa, é de outra pessoa ou foi encerrada em outra transação e ainda tem renda. Levanta erro.

**Serialização (NFR9.28):** o congelamento trava com `for update` as linhas de `monthly_income` do organizador antes de ler. Uma gravação de renda que chegue ao mesmo tempo espera ou é esperada. Assim o congelado inclui a renda nova, ou o mês fica aberto.

## Exclusão da conta e as cotas guardadas (NFR7)

As linhas de `split_snapshot_share` de uma participação que vira ex-membro continuam ligadas ao `membership_id`. Esse id não tem nome nem email depois da saída (U3, NFR7.9) e aparece como "ex-membro". O congelado guarda proporção e cota, nunca renda. Com 2 pessoas, a dedução descrita em BR20.5 é aceita, como registra a especificação.

## Entrada, origem e registros

- **Entrada:** validada no servidor com esquema; valores sempre inteiros de centavos.
- **Origem (NFR14.7):** as ações novas passam pelo `proxy` (NFR14.2).
- **Registros:** só códigos e contagens (`observability-design.md`).
- **Erros:** nunca levam renda, proporção ou cota.

## Testes de segurança

1. Segundo membro lê `monthly_income` diretamente e recebe só as próprias linhas. `app.month_split` não traz a renda de quem escolheu `proportion`. As respostas da tela são varridas em busca do valor (NFR7.13, NFR3.26, NFR3.28).
2. Não membro nas quatro operações das tabelas novas (NFR3.27).
3. `app.freeze_split_on_exit` em participação ativa, de outra transação com renda (erro), e repetida (sem efeito) (NFR3.29, NFR9.26).
4. Salvar renda sem consentimento falha; retirar o consentimento apaga (NFR7.15).
5. Outra origem em cada ação nova (NFR14.7).
