# Desenho de escala — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** `scalability-requirements.md` (NFR1.6 a NFR1.9) de U1, `functional-spec.md` (F1, F10) e `rules.md` (BR1.4, BR2.7, BR2.8) de U1, contrato 11 de `contract-summary` e as respostas Q1 e Q2.

O produto fica nos planos gratuitos. Não há escala horizontal a desenhar: a Vercel escala as funções, e o banco é um só por ambiente. A escala que importa é a de uma pessoa e a de um organizador.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR1.6 | Índices: `income_source (person_id)`, e a chave primária `income_source_amount (source_id, from_month)`, que serve à busca do maior `from_month <= mês`. | As duas leituras da renda usam índice. |
| NFR1.7 | O congelamento usa, no máximo: 1 trava dos perfis, 1 leitura dos candidatos com os totais, 1 chamada da função interna, 1 gravação dos meses, 1 gravação das cotas e 1 remoção do consentimento. São 6 instruções, com folga até o teto de 10. O teste ativa `pg_stat_statements` com `track = all` (a extensão já vem no Supabase) e compara as contagens. | Instruções de conjunto, sem laço por mês ou membro. |
| NFR1.8 | Os meses candidatos vêm de `generate_series` entre o mês de criação do organizador e o mês atual, filtrados pelos meses com total dividido maior que zero. A função interna recebe esse intervalo, e não o início das fontes. | Uma fonte de 2000-01 não muda nada. |
| NFR1.9 | A criação trava o perfil (Q1) antes de contar as fontes abertas. Duas criações da mesma pessoa contam uma depois da outra. | O limite de 20 vale sob concorrência. |

## Limites

| Coisa | Limite | Onde é garantido |
|---|---|---|
| Fontes abertas por pessoa | 20 | BR1.4, caso de uso com a trava |
| Mudanças por fonte | sem limite; uma por mês | chave (fonte, mês) |
| Meses candidatos no congelamento | meses desde a criação do organizador | BR2.7 |
