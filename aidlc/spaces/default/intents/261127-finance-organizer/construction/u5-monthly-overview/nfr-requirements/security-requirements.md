# Requisitos de Segurança — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:**
- Desenho funcional da U5: `functional-spec.md` e `rules.md` (BR19.1–BR19.14).
- NFR3, NFR4, NFR6, NFR7, NFR13 e NFR14 de `requirements`.
- `LedgerPortV1`, `OrganizersPortV1`, `CategoriesPortV1` e `MonthlyOverviewPortV1` em `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.
- As regras do projeto: Row Level Security em toda tabela e dinheiro em centavos inteiros.

Os requisitos da U1 à U4 continuam valendo. A U5 não cria tabela, segredo nem armazenamento.

## Modelo de ameaça da unidade

| Ameaça | Onde | Requisito |
|---|---|---|
| Não membro lê o resumo ou o saldo de um organizador | Resumo, seletor | NFR3.23 |
| A exportação leva lançamentos de organizadores de que a pessoa não participa | Exportação | NFR3.24 |
| A renda de alguém entra no arquivo | Exportação | NFR7.11 |
| Uma célula do CSV vira fórmula na planilha | Exportação | NFR3.25 |
| Valores, nomes ou descrições em logs ou na URL | Servidor e navegador | NFR7.12 |
| Pedido forjado por outro site dispara a exportação | Exportação | NFR14.6 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR3.23 | Toda leitura do Resumo, do início e do seletor passa pelas portas, com a sessão da pessoa e sob Row Level Security; quem não é membro ativo recebe "não encontrado", e o seletor só traz saldos dos organizadores da própria pessoa. | Testes de integração com duas pessoas: a segunda pede o Resumo e o saldo do organizador da primeira e não recebe nada. | NFR3, BR19.12 |
| NFR3.24 | A exportação lê só os organizadores em que a pessoa é membro ativa, listados por `listMyOrganizers`; um organizador de que ela saiu não entra. | Teste de integração: a pessoa sai de um compartilhado e exporta; nenhuma linha dele aparece. | NFR3, BR19.8, BR19.12, AC6.1.1 |
| NFR3.25 | Células de texto do CSV que começam por "=", "+", "-", "@", tabulação ou retorno de carro recebem um apóstrofo; a coluna de valor não. | Teste de unidade com cada caractere inicial em descrição, organizador, categoria e autor, e com um valor de saída. | NFR3, BR19.11, AC6.1.3 |
| NFR7.11 | Nenhuma coluna ou valor de renda entra no arquivo; o MonthlyOverview não depende de IncomeSplit. | Teste de unidade do cabeçalho e verificação de dependências que falha se o módulo importar IncomeSplit. | NFR7, BR19.9, AC6.1.2 |
| NFR7.12 | Valores, nomes de organizador, categoria e pessoa, e descrições nunca vão para logs, métricas ou URLs; o nome do arquivo leva só a data. | Teste do registrador com esses dados num erro e conferência do nome do arquivo. | NFR7, NFR13, BR19.10 |
| NFR14.6 | A exportação é uma ação que só roda com a sessão e passa pela conferência de origem de NFR14.2. | Teste de integração de outra origem e sem sessão. | NFR14, NFR14.2 |

**NFR4 e NFR6:** nenhum segredo novo; os dados continuam no banco de São Paulo, e o arquivo é gerado sob demanda e não é guardado.
