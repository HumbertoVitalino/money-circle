# Desenho de escalabilidade — U6 (caixinhas)

**Entradas:**
- `scalability-requirements.md` de U6 (NFR1.63 e NFR1.64);
- `security-design.md` desta pasta: teto de 100 caixinhas por pessoa e índices;
- a stack atual: uma instância do Supabase por ambiente, no plano gratuito, e funções da Vercel sem estado.

| ID | Solução | Por quê |
|---|---|---|
| NFR1.63 | **Crescimento:**<ul><li>só a ação da pessoa grava em `app.savings_movement`;</li><li>`app.savings_box` tem no máximo 100 linhas por pessoa, pelo gatilho de teto de `security-design.md`.</li></ul>**Acompanhamento:** a seção de tamanho do banco de `docs/operacao/observabilidade.md` ganha `app.savings_movement` na lista de tabelas olhadas na conferência mensal. Não há partição nem arquivamento de dados: o volume estimado não pede. | Estimativa de NFR1.63, menos de 25 MB por ano para mil pessoas ativas. |
| NFR1.64 | **Paginação do histórico:**<ul><li>`listBoxMovements(boxId, cursor?)` lê com `order by occurred_on desc, id desc limit 51`;</li><li>a 51ª linha só diz se há mais;</li><li>o cursor é o par `(occurred_on, id)` da última linha, e a próxima página usa `where (occurred_on, id) < ($cursor_date, $cursor_id)`;</li><li>o índice `(box_id, occurred_on desc, id desc)` serve às duas formas.</li></ul>A porta `SavingsPortV1.listBoxMovements` ganha o cursor opcional e devolve `{ items, nextCursor }`. | Uma caixinha antiga abre no mesmo tempo que uma nova. A paginação por chave não pula nem repete quando um movimento é apagado entre as páginas. |
| NFR3.45 | **Concorrência:** a trava por caixinha (`for update`) dura só a função, alguns milissegundos. As funções da Vercel não guardam estado, então não há fila nem trava fora do banco. | Duas ações ao mesmo tempo na mesma caixinha esperam uma pela outra. Caixinhas diferentes não se travam. |
