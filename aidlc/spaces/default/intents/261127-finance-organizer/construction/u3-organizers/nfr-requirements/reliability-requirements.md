# Requisitos de Confiabilidade — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `functional-spec.md` e `rules.md` da U3, NFR9 e NFR12 de `requirements`, os eventos na mesma transação em `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR9.11 | Criar um organizador grava o organizador, a participação da dona e as categorias padrão juntos, ou nada. | Teste de integração que força a falha de Categories e não encontra o organizador. | NFR9, BR9.1 |
| NFR9.12 | Apagar um organizador e reagir à exclusão da conta são tudo ou nada, e repetir não dá erro. | Teste de integração que força a falha de um assinante e encontra tudo intacto; publicar duas vezes não dá erro. | NFR9, BR12.1, BR12.2 |
| NFR9.13 | O email de convite só sai depois que o convite foi gravado. O envio tem prazo de 5 s; falha ou demora caem em BR10.7. | Teste de unidade com o provedor falhando e demorando; teste de integração em que a gravação falha e nenhum email sai. | NFR9, BR10.7 |
| NFR9.14 | Pedidos simultâneos têm resultado definido:<br>• dois aceites do mesmo convite criam uma participação;<br>• dois convites ao mesmo email deixam um pendente;<br>• a dona removendo e o membro saindo ao mesmo tempo encerram a participação uma vez;<br>• todo organizador com membros ativos tem exatamente uma dona. | Testes de integração com os pedidos em paralelo. | NFR9, BR10.5, BR11.2, BR12.2 |
| NFR9.15 | Uma falha ao convidar ou criar organizador mantém o que foi digitado e mostra como tentar de novo. | Teste ponta a ponta com a rede cortada no envio. | NFR9 |

**NFR12 (backup):** as tabelas novas entram no backup definido em NFR12.1.
