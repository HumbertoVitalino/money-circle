# Requisitos de Segurança — U4 Registro completo (`u4-ledger`)

**Entradas:**
- Desenho funcional da U4: `functional-spec.md` e `rules.md` (BR14.x–BR18.x).
- NFR3, NFR4, NFR6, NFR7, NFR13 e NFR14 de `requirements`.
- `LedgerPortV1`, `AccountPortV1` e os eventos em `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.
- As regras do projeto: Row Level Security em toda tabela e dinheiro em centavos inteiros.

Os requisitos da U1 à U3 continuam valendo.

## Modelo de ameaça da unidade

| Ameaça | Onde | Requisito |
|---|---|---|
| Não membro lê ou altera lançamentos, séries ou compras | Casos de uso e banco | NFR3.17, NFR3.19 |
| Alguém vê ou usa o cartão de outra pessoa | Cartões e parcelados | NFR3.18 |
| Gravar ocorrência ou parcela com autora alheia fora do caminho restrito | Banco | NFR3.20 |
| Apagar dados de um organizador fora das regras | Banco | NFR3.21 |
| Apagar cartões ou mexer em compras alheias fora da exclusão da conta | Banco | NFR3.22 |
| Nome de cartão ou descrição em log ou URL | Servidor e navegador | NFR7.10 |
| Pedido forjado por outro site | Ações novas | NFR14.5 |

## Requisitos

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR3.17 | Séries e compras parceladas têm Row Level Security ligado e forçado; só membros ativos do organizador leem e escrevem. | O teste da U1 que lista tabelas sem Row Level Security passa; testes de integração com duas pessoas. | NFR3, BR18.3 |
| NFR3.18 | Cartões têm Row Level Security por pessoa: só a dona lê, cria, altera e arquiva. Outro membro nunca recebe o nome do cartão alheio, nem pela parcela. Na compra parcelada, o dia de fechamento guardado e o identificador opaco do cartão ficam visíveis aos membros, porque a edição depende deles (BR17.6); nenhum dos dois identifica o cartão nem a pessoa. | Testes de integração com dois membros do mesmo organizador: o segundo não lê a tabela de cartões nem recebe o nome em nenhuma resposta. | NFR3, BR16.2, BR17.6 |
| NFR3.19 | Para lançamento, série, compra e cartão, há testes que leem, inserem, alteram e apagam como não membro (e como outra pessoa, para cartões); todos falham. | Testes no `npm run verify`. | NFR3, AC4.8.2 |
| NFR3.20 | Ocorrências e parcelas com autora diferente de quem chama só são gravadas por um caminho restrito. A inserção direta continua exigindo a própria participação. O caminho restrito:<br>• é função `SECURITY DEFINER` com `search_path` vazio, executável só por `authenticated`;<br>• confere que quem chama é membro ativo do organizador;<br>• confere que a série ou a compra e a participação autora são desse organizador;<br>• só copia a autora da série ou da compra, nunca uma autora informada por quem chama;<br>• grava só as ocorrências entre o início da série e 12 meses à frente do mês atual (NFR10.10), ou as até 24 parcelas de uma compra, por chamada. | Testes de integração: inserção direta com autora alheia falha; o caminho restrito com série de outro organizador, como não membro ou sem sessão, falha; com membro ativo, passa. | NFR3, BR15.9 |
| NFR3.21 | Apagar e alterar lançamentos, séries e compras exigem membro ativo. A limpeza de `OrganizerDeleted` é uma função restrita com os mesmos cuidados de NFR3.20, só para a dona ativa, como na U2. | Testes de integração das regras de apagar e da limpeza, como dona, como membro e como não membro. | NFR3, BR14.6, BR18.1 |
| NFR3.22 | A limpeza de `AccountDeleted` é uma função restrita com os mesmos cuidados de NFR3.20, que só age com a marca de exclusão da conta da U3 (`app.account_deleting`, igual à própria pessoa). Ela apaga só os cartões da própria pessoa e esvazia `cardId` nas compras de qualquer organizador que usavam esses cartões, sem tocar em outro campo. | Testes de integração: sem a marca, recusa; com a marca, apaga só os cartões dela e esvazia só o `cardId` das compras ligadas a eles. | NFR3, BR18.2 |
| NFR5.2 | Valores de lançamento, série, compra e parcela são inteiros de centavos; a divisão das parcelas é exata, sem ponto flutuante. | Teste de unidade com R$ 100,00 em 3x, R$ 0,02 em 2x e o valor máximo em 24x. | NFR5, BR17.3 |
| NFR7.10 | Nome de cartão, descrição e valores nunca vão para logs, métricas ou URLs. | Teste do registrador e teste ponta a ponta das URLs. | NFR7, NFR13 |
| NFR14.5 | As ações novas ficam cobertas pela conferência de origem de NFR14.2: registrar (avulso, recorrente e parcelado), desfazer, editar, excluir, encerrar série, criar, renomear, arquivar e restaurar cartão. | O teste de integração de outra origem percorre cada uma dessas ações. | NFR14, NFR14.2 |

**NFR4 e NFR6:** nenhum segredo novo e nenhum armazenamento novo; valem os requisitos da U1.
