# Requisitos de Confiabilidade — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `functional-spec.md` e `rules.md` da U6, NFR9 e NFR12 de `requirements`, os eventos em `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR9.25 | As cotas somam sempre exatamente o total dividido, inclusive com sobra de vários centavos, empate de proporções e total zero. | Testes de unidade com propriedades sobre rendas e totais aleatórios. | NFR9, NFR5, BR20.8 |
| NFR9.26 | As reações a `MembershipEnded` e `OrganizerDeleted` são tudo ou nada e podem ser repetidas: o congelamento e a limpeza rodam na transação de quem publica, e uma repetição não congela de novo nem falha. | Testes de integração publicando os eventos duas vezes e forçando falha no meio. | NFR9, BR20.9, BR20.13 |
| NFR9.27 | Uma falha ao salvar a renda mantém o que foi digitado e oferece "Tentar de novo"; salvar duas vezes o mesmo mês não duplica. | Teste ponta a ponta com a rede cortada e teste de integração com dois envios. | NFR9, F1 |
| NFR9.28 | Gravar ao mesmo tempo a renda de um mês e sair do organizador dá um resultado coerente: ou o congelado inclui a renda nova, ou o mês fica aberto. | Teste de integração com os dois pedidos em paralelo. | NFR9, BR20.9 |

**NFR12:** as tabelas novas entram no backup da U1.
