# Desenho de Confiabilidade — U4 Registro completo (`u4-ledger`)

**Entradas:** `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U4; `functional-spec.md`; os eventos em `contract-summary`.

| Requisito | Tratamento |
|---|---|
| NFR9.16 (reenvio) | Inserção com `on conflict do nothing returning` pela chave da autora no lançamento, na série ou na compra. Sem linha de volta: lê a existente e compara os dados. Iguais devolvem o gravado; diferentes devolvem `CONFLICT`. Depois de desfazer, a chave fica livre: um reenvio grava de novo, porque a linha não existe mais |
| NFR9.17 (garantir o mês junto) | A função trava as séries atrás do mês com `for update`. O segundo pedido espera e não encontra nada para gravar; a unicidade de série e mês é a última barreira |
| NFR9.18 (tudo ou nada) | Registrar, editar e excluir compras, "este e os próximos" e encerrar séries rodam numa só transação |
| NFR9.19 (desfazer) | O servidor confere a autora e os 10 segundos desde `created_at`. Desfazer de novo não encontra a linha e responde com sucesso |
| NFR9.20 (digitado) | Os formulários de edição e de cartão guardam o que foi digitado até o sucesso, como o registro da U1 |
| NFR9.21 (limpezas) | As duas funções restritas rodam na transação de quem publica e não acham nada numa repetição |

**NFR12.1:** as tabelas novas entram no backup da U1.
