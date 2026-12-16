# Requisitos de Confiabilidade — U4 Registro completo (`u4-ledger`)

**Entradas:** `functional-spec.md` e `rules.md` da U4, NFR9 e NFR12 de `requirements`, os eventos em `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR9.16 | Reenviar com a mesma chave não duplica lançamento, série nem compra, inclusive depois de uma resposta perdida; com dados diferentes, recusa com `CONFLICT`. | Testes de integração com reenvio de avulso, série e compra em 24x. | NFR9, BR14.7 |
| NFR9.17 | Garantir o mês ao mesmo tempo, por dois membros, grava cada ocorrência uma vez. | Teste de integração com dois pedidos em paralelo. | NFR9, BR15.6 |
| NFR9.18 | Registrar, editar e excluir uma compra parcelada e "este e os próximos" gravam tudo ou nada. | Teste de integração que força falha no meio e não encontra parcela solta nem série pela metade. | NFR9, BR15.4, BR17.6, BR17.7 |
| NFR9.19 | Desfazer depois do prazo é recusado com mensagem clara; desfazer duas vezes não dá erro. | Testes de unidade e de integração. | NFR9, BR14.4 |
| NFR9.20 | Falha ao salvar a edição ou o cartão mantém o que foi digitado e oferece tentar de novo. | Teste ponta a ponta com a rede cortada. | NFR9, FR2.6 |
| NFR9.21 | As limpezas de `OrganizerDeleted` e `AccountDeleted` são tudo ou nada e podem ser repetidas. | Testes de integração publicando os eventos. | NFR9, BR18.1, BR18.2 |

**Esclarecimento sobre BR14.5:** editar a data de uma ocorrência já gravada só segue o limite de 12 meses à frente; a trava de "início no máximo 12 meses atrás" vale apenas para registrar uma série nova.

**NFR12 (backup):** as tabelas novas entram no backup definido em NFR12.1.
