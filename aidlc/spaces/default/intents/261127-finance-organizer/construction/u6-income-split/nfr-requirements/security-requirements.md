# Requisitos de Segurança — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:**
- Desenho funcional da U6: `functional-spec.md` (F1–F6) e `rules.md` (BR20.1–BR20.14).
- NFR3, NFR4, NFR5, NFR6, NFR7, NFR13 e NFR14 de `requirements`.
- `LedgerPortV1`, `OrganizersPortV1` e os eventos `MembershipEnded` e `OrganizerDeleted` em `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.
- As regras do projeto: Row Level Security em toda tabela, dinheiro em centavos inteiros e dados no Brasil.

Os requisitos da U1 à U5 continuam valendo. A renda é o dado mais sensível do produto (ADR-005).

## Modelo de ameaça da unidade

| Ameaça | Onde | Requisito |
|---|---|---|
| Outro membro lê a renda escondida de alguém | Banco, servidor, tela | NFR7.13, NFR3.26 |
| Não membro lê ou altera renda, preferência ou congelado | Banco | NFR3.27 |
| Alguém grava ou muda a renda de outra pessoa | Banco | NFR3.27 |
| O caminho restrito do cálculo vaza a renda | Banco | NFR3.28 |
| O congelamento é chamado fora da saída para ler rendas | Banco | NFR3.29 |
| A renda aparece em logs, métricas, URLs, erros ou exportação | Servidor e navegador | NFR7.14 |
| Renda usada sem consentimento | Servidor e banco | NFR7.15 |
| Pedido forjado por outro site | Ações novas | NFR14.7 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR7.13 | A renda escondida nunca sai do banco: nenhuma resposta ao navegador de outro membro traz o valor de uma renda com visibilidade "só a proporção", nem por campo extra, nem por erro, nem pelo congelado. | Teste de integração com 2 e 3 membros que percorre todas as respostas da aba Divisão e da lista e procura o valor da renda escondida; nenhuma o contém. | NFR7, BR20.12, AC5.1.2 |
| NFR3.26 | Cada pessoa lê só as próprias linhas de `monthly_income`; a leitura das rendas dos outros só acontece pelo caminho restrito do cálculo. | Teste de integração: o segundo membro lê a tabela diretamente e recebe só as próprias linhas. | NFR3, BR20.12 |
| NFR3.27 | `monthly_income`, `income_sharing_settings`, `split_snapshot` e `split_snapshot_share` têm Row Level Security ligado e forçado. Só a própria participação ativa insere, altera e apaga a sua renda e a sua preferência. Os congelados são lidos por membros ativos do organizador e nunca escritos diretamente. Não membro recebe nada em leitura e falha em escrita. | Testes de integração nas quatro operações como não membro, como outro membro e como a própria pessoa. | NFR3, BR20.3, BR20.5 |
| NFR3.28 | O caminho restrito do cálculo é uma função `SECURITY DEFINER` com `search_path` vazio, executável só por `authenticated`. Ela confere membro ativo de quem chama e devolve só proporções, "informada" ou "falta", cotas e o valor de quem escolheu "o valor". | Testes de integração como membro, não membro e sem sessão; a resposta não tem o campo de renda de quem escolheu "só a proporção". | NFR3, NFR7, ADR-005, BR20.8 |
| NFR3.29 | O congelamento (BR20.9) é uma função restrita que só age sobre uma participação encerrada na transação corrente, ou sobre a própria participação ativa de quem chama na retirada do consentimento. Ela não devolve nenhuma renda. A leitura do total dividido usada por ela é uma função restrita do Ledger com a mesma trava. | Testes de integração: chamar o congelamento numa participação ativa de outra pessoa, ou numa encerrada em outra transação, falha; dentro da saída, passa. | NFR3, BR20.9 |
| NFR7.14 | Renda, proporção, cota e nomes nunca vão para logs, métricas, URLs ou mensagens de erro; a exportação (U5) continua sem nada da U6. | Teste do registrador com esses dados num erro e o teste de dependências da U5 continua passando. | NFR7, NFR13 |
| NFR7.15 | A renda só é gravada com o consentimento registrado; retirar o consentimento congela e apaga as rendas e a preferência da pessoa no organizador. | Testes de integração: salvar sem consentimento falha; retirar apaga e deixa os congelados sem valores. | NFR7, BR20.6 |
| NFR14.7 | As ações novas (informar e alterar renda, escolher a visibilidade, retirar o consentimento, marcar dividida ou individual) passam pela conferência de origem de NFR14.2. | Teste de integração de outra origem em cada ação. | NFR14, NFR14.2 |
| NFR5.4 | Rendas, cotas e o total dividido são inteiros de centavos; a proporção é calculada e guardada em inteiros (centésimos de ponto percentual). | Testes de unidade com 6.000/4.000 e 3.200, 7.000/3.000 e 100,01, rendas iguais e 100,01, e o valor máximo. | NFR5, BR20.8 |

**NFR4 e NFR6:** nenhum segredo novo; as tabelas novas ficam no banco de São Paulo.
