# Desenho de Desempenho — U1 Fatia fina (`u1-walking-skeleton`)

**Entradas:**
- Requisitos de desempenho: NFR1.1–NFR1.4, NFR2.1 e NFR13.6 de `construction/u1-walking-skeleton/nfr-requirements/performance-requirements.md` e `observability-requirements.md`.
- Stack: `tech-stack-decisions.md`.
- Fluxos F4 e F5: `construction/u1-walking-skeleton/functional-design/functional-spec.md`.
- Contrato da lista: `listMonthTransactions` em `inception/contract-design/contract-summary.md`.

| Requisito | Desenho |
|---|---|
| NFR1.1 — início em até 3 s no 4G | O início é renderizado no servidor, já com a primeira página da lista, numa só ida e volta; não há busca de dados no navegador depois de carregar. As fontes são do próprio site, com pré-carregamento e `font-display: swap`. Os componentes de interface que só servem ao registro rápido são carregados quando o (+) é tocado pela primeira vez, fora do caminho do primeiro desenho. |
| NFR1.2 — registro rápido abre em até 300 ms | O código da janela é pré-carregado enquanto a pessoa olha o início, depois do primeiro desenho. As categorias de despesa já vêm com a página do início, então abrir a janela não faz pedido ao servidor. |
| NFR1.3 — registrar em até 700 ms no servidor e 1 s vistos do navegador | Veja o orçamento abaixo. A resposta da ação já traz o lançamento gravado, e a lista é atualizada sem recarregar a página. |
| NFR13.6 — medir o tempo do registro | O registrador grava a duração de cada caso de uso (ver `observability-design.md`). O percentil 95 é calculado sobre as linhas do caso de uso "registrar lançamento". |
| NFR1.4 — 50 por vez, até 300 ms com 1.000 lançamentos | Paginação por cursor sobre `(occurred_on desc, created_at desc, id desc)`, com índice composto em `transaction (organizer_id, occurred_on desc, created_at desc, id desc)`. O cursor é opaco, com os três valores da última linha, e não usa deslocamento. |
| NFR2.1 — três ações no caminho mínimo | O foco abre no valor; tocar numa categoria a seleciona sem abrir outra tela; "Registrar" fica ao alcance do polegar. O teste ponta a ponta usa exatamente essas três ações. |

## Orçamento do registro no servidor (NFR1.3, achado da revisão desta etapa)

| Passo | Idas e voltas | Orçamento |
|---|---|---|
| Validar o token de acesso pela assinatura, com as chaves em cache | 0 (uma consulta ao provedor só quando as chaves vencem) | até 10 ms (até 150 ms quando consulta o provedor) |
| Conferir a origem e validar o formulário | 0 | até 5 ms |
| `BEGIN` | 1 | até 15 ms |
| Aplicar papel e identidade, num único `SELECT` com os dois `set_config` | 1 | até 15 ms |
| Conferir a participação, conferir a categoria, gravar com `ON CONFLICT`, atualizar o último usado | 4 | até 80 ms |
| `COMMIT` | 1 | até 15 ms |
| Abrir a conexão numa execução fria da função | 1 a 3 | até 200 ms |
| Execução fria da função na Vercel | — | até 300 ms |
| **Total, pior caso** | | **até cerca de 640 ms**, dentro dos 700 ms |

Uma ida e volta de `gru1` ao Postgres em `sa-east-1` fica abaixo de 15 ms. Se as funções não puderem ficar em `gru1`, o orçamento é refeito no B1.

## Conexões

**Como o pool fica dimensionado:** o pool do driver fica com no máximo 1 conexão por execução da função. O pooler do Supabase em modo de transação multiplexa as conexões entre as execuções, e a abertura de conexão acontece uma vez por execução quente (ver `scalability-design.md`).

## Cache

**Sem cache de dados no MVP:**
- **Por que não:** a lista e os totais mudam a cada registro e precisam estar certos na hora. Um cache aumentaria o risco de mostrar dados velhos ou de outra pessoa.
- **O que é cacheado:** só os arquivos estáticos (JavaScript, CSS e fontes), com nome por conteúdo, cacheados pela borda da Vercel.

## Como medir

| Medida | Ferramenta | Onde |
|---|---|---|
| NFR1.1 | Lighthouse em modo celular com 4G simulado, mediana de 3 execuções | Homologação, depois de cada publicação do B1 |
| NFR1.2 e NFR1.3 (navegador) | Teste ponta a ponta com 4G simulado, mediana de 5 execuções | Homologação |
| NFR1.3 (servidor) | Percentil 95 da duração nas linhas de registro | Registros da Vercel em homologação |
| NFR1.4 | Teste de integração com 1.000 lançamentos no mês | Supabase local |
