# Perguntas — Desenho dos requisitos não funcionais de U1 (fatia fina)

## Já definido (não precisa responder)

- A Divisão e o congelamento continuam sendo funções restritas no banco (`SECURITY DEFINER`, `search_path` vazio), com as mesmas assinaturas (contrato 11).
- RLS ligada e forçada nas tabelas de fontes e de valores, só para a própria pessoa (NFR2.1).
- A marca do `end_membership` é um `set_config` local da transação, uma por vínculo (contrato 16, NFR2.4).
- O registrador aceita o prefixo `income_source`, e os registros não levam identificador (NFR7.3, NFR7.4).
- Sem cache, sem fila e sem serviço novo: a Vercel em `gru1` e o Supabase em `sa-east-1`, como hoje.
- As metas de servidor são medidas no Supabase local, com 10 aquecimentos e 100 medidas (NFR1.1 a NFR1.4).

## Q1. A trava por pessoa

Toda escrita de fonte e o congelamento tomam uma trava por pessoa até o fim da transação (BR2.8, BR1.4). Como fazer essa trava?

A. Travar a linha do perfil da pessoa (`app.user_profile`) com `select ... for update`; o congelamento trava os perfis dos participantes em ordem de id. É o mesmo jeito das travas que o banco já usa (convites, vínculos)
B. Trava consultiva do PostgreSQL (`pg_advisory_xact_lock`) com uma chave derivada do id da pessoa; não toca em nenhuma linha, mas duas pessoas podem cair na mesma chave
X. Other (please specify)

[Answer]: A

## Q2. Onde fica o cálculo da renda do mês no banco

A Divisão e o congelamento precisam da renda do mês de cada membro (BR1.9). Como organizar isso no SQL?

A. Uma função interna única no banco (por exemplo `app.person_month_incomes`), que devolve a renda de várias pessoas em vários meses numa instrução só; a Divisão e o congelamento a usam, e ninguém de fora pode chamá-la. O teste de equivalência compara essa função com a versão em TypeScript
B. Cada uma das duas funções escreve a sua própria consulta da renda
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

Com as respostas, o desenho de U1 fica assim:
- **Trava (Q1 A):** toda escrita de fonte trava a linha do perfil da pessoa (`app.user_profile`) com `for update`; o congelamento trava os perfis dos participantes em ordem crescente de id.
- **Renda no SQL (Q2 A):** uma função interna única devolve a renda de várias pessoas em vários meses numa instrução; a Divisão e o congelamento a usam, ninguém de fora a chama, e o teste de equivalência a compara com o TypeScript.
- **O resto segue o que já está definido:** funções restritas com as mesmas assinaturas, RLS só da própria pessoa, a marca da transação, o prefixo novo no registrador, sem cache nem serviço novo.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
