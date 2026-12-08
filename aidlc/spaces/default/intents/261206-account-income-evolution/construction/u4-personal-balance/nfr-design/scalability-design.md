# Desenho de escala — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `scalability-requirements.md` de U4 (NFR1.41 a NFR1.45);
- `performance-design.md` e `security-design.md` desta etapa;
- ADR-012 e B4 de `bolt-plan.md`;
- a stack de hoje: Vercel em `gru1` com funções sem estado, Supabase em `sa-east-1` no plano gratuito, pool de uma conexão por instância (`src/platform/db/client.ts`).

O saldo cresce com o número de meses desde o início e com o número de organizadores da pessoa, nunca com o número de pessoas do produto. Cada leitura nova é limitada pelos organizadores da própria pessoa, e o banco só lê por índice o que é dela.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR1.41 | **Teto de linhas de `app.my_share_inputs`.** Ela devolve no máximo uma linha por organizador, mês, categoria e regra. Com 3 organizadores compartilhados mais o Pessoal, 36 meses, até 15 categorias por organizador e as 3 regras (`full`, `split`, `zero`), isso dá 4 × 36 × 15 × 3 = 6.480 linhas. Os organizadores deixados entram sem categoria (uma linha por mês e regra), então não aumentam o teto. O teste de desempenho confere a contagem de linhas com o volume de referência, e o domínio recebe as linhas já agrupadas: ele nunca vê um gasto um a um. | O trabalho do domínio fica limitado pela forma do resultado, não pelo número de gastos (10.000 por organizador). |
| NFR1.42 | **60 meses.** O teste de desempenho roda também com o patrimônio informado há 60 meses (o mesmo gerador SQL, com o intervalo maior) e mede `getMonthBalance`. A meta é 2 s no p95. Acima de 1 s, o teste **avisa** no relatório do CI sem falhar; acima de 2 s, ele falha. A primeira alternativa é subir o pool para 3 conexões; a segunda é o resumo guardado por mês do ADR-012, que entra antes das telas se o aviso aparecer em B4. | O ADR-012 aceita calcular na leitura enquanto o histórico for curto; o aviso a 1 s dá o sinal antes do limite. |
| NFR1.43 | **Pendências com teto.** `listMyPendingConfirmations` e `listMyRefusedExpenses` continuam com o `limit 101` de U3: o caso de uso devolve até 100 itens e um `hasMore`. `listWaitingSplits(from, to)` devolve no máximo um item por organizador compartilhado e mês do intervalo, porque vem de `app.my_month_splits`. | Mesma regra de U3; a espera já é limitada pelos meses. |
| NFR1.44 | **"100 ou mais".** Quando `hasMore` é verdadeiro, o contador do painel e o título das Pendências mostram "100 ou mais" (`UiKit`, texto fixo), e a lista mostra os 100 mais recentes com o link "Ver no organizador". O total exato não é contado. | O `count(*)` sem teto leria todos os pendentes do organizador. |
| NFR1.45 | **Nenhuma infraestrutura nova.** As tabelas novas (`app.starting_wealth`, `app.membership_exit`) e as funções ficam no mesmo projeto Supabase de cada ambiente. Nada de fila, cache, função agendada ou visão materializada. As funções do Next.js continuam em `gru1`, sem estado. O tamanho previsto das tabelas novas é de uma linha por pessoa (`starting_wealth`) e uma por saída (`membership_exit`), o que não muda o uso de disco do plano gratuito de forma perceptível. | Os dois projetos ativos do plano gratuito são os de hoje (ver `## Deployment`). |

## Como a carga se distribui

- **Por pedido:** o painel faz, numa conexão só, a leitura do patrimônio, uma consulta de séries em atraso, as três leituras do saldo, a lista do mês e as três das Pendências. São 9 consultas no pior caso, sem nenhuma por mês ou por organizador.
- **Por pessoa:** o custo cresce com `meses × organizadores` da própria pessoa, limitado pelo teto de NFR1.41.
- **Pelo produto:** os 1.000 organizadores de fundo do teste de plano mostram que o número de outras pessoas não muda o custo, porque toda consulta começa pelos vínculos da pessoa (`membership_person_status_idx` e `membership_exit_person_idx`).
