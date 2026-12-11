# Desenho de escala — U3 ("de quem é" e confirmação)

**Entradas:** `scalability-requirements.md` de U3 (NFR1.27 a NFR1.30) e `performance-design.md` de U3.

U3 não muda a forma de escalar: as funções da Vercel continuam sem estado, e o banco é o Supabase de hoje. O que este desenho limita é o número de linhas que cada operação toca.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR1.27 | O grupo de uma resposta é limitado pela própria estrutura: uma compra tem até 24 parcelas (o check de `installment_count` que já existe), e uma série tem as ocorrências já escritas, que `ensure_series_month` limita a 12 meses depois do mês atual. O teste usa a série com 36 ocorrências do volume de referência. | Não precisa de lote nem de fila. |
| NFR1.28 | As listas usam os índices parciais de NFR1.31, que só têm as linhas pendentes ou recusadas, e têm limite de 100 itens. O número total de gastos não entra no custo. | O índice cresce com as pendências, não com o organizador. |
| NFR1.29 | A saída usa o índice parcial de pendentes por `owner_membership_id`. As séries confirmadas da pessoa são lidas por `owner_membership_id` nas séries do organizador (até 20 no volume), sem índice próprio. | As séries são poucas por organizador. |
| NFR1.30 | Sem serviço, fila, tarefa agendada ou banco novo. As colunas novas acrescentam uns 30 bytes por linha, e os índices parciais ficam quase vazios no uso normal. | Plano gratuito do Supabase. |
