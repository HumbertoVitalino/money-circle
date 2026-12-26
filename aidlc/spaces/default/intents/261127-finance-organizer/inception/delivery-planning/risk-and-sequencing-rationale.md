# Riscos e Razões da Sequência — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Plano e unidades: `bolt-plan.md`, `inception/units-generation/unit-of-work.md` e `unit-of-work-dependency.md`.
- Contratos e perguntas em aberto: `inception/contract-design/contract-summary.md`.
- Requisitos, componentes e práticas: `inception/requirements-analysis/requirements.md` (NFR1, NFR3, NFR7, NFR9, perguntas em aberto), `inception/domain-design/components.md` e `inception/practices-discovery/team-practices.md`.
- Respostas Q1, Q5 e Q8 de `delivery-planning-questions.md`.

**Bolt:** uma passada de construção sobre um pedaço do trabalho, que termina em algo que roda, com testes e com a sua aprovação.

## Heurística usada

**Fatia fina primeiro, depois valor primeiro** (Q1, Q8):
- **Fatia fina (walking skeleton, Cockburn):** o primeiro Bolt é a menor fatia de ponta a ponta. Ele prova que a arquitetura funciona antes de qualquer funcionalidade. A prática da equipe exige isso (`team-practices.md`).
- **Valor primeiro:** depois da fatia fina, os Bolts seguem a ordem de valor para você. Primeiro o Controle pessoal, a primeira entrega do escopo. Depois o compartilhado e, por fim, a conta, que libera o produto para outras pessoas.
- **Sem pontuação formal:** não foi usada pontuação WSJF (Reinertsen). A ordem de valor ficou clara pelas respostas, e o projeto tem uma pessoa só.

## Por que esta ordem

| Ordem | Bolt | Por quê |
|---|---|---|
| 1 | B1 Fatia fina (U1) | Exigido pela prática da equipe. Prova as camadas, a transação com a sessão da pessoa, o Row Level Security e a publicação antes de tudo. |
| 2 | B2 Categorias (U2) | O menor Bolt (S). Melhora já o registro do dia a dia (as 5 mais usadas) e testa cedo os pontos de extensão da interface com uma unidade pequena. |
| 3 | B3 Registro completo (U4) | O maior valor para o Controle pessoal: receita, edição, recorrentes e parcelados. Vem antes da U3 porque não depende dela e é o que você mais usa sozinho. |
| 4 | B4 Organizadores compartilhados (U3) | Vem antes do Resumo porque a U5 depende da U3 (Q8). Também traz cedo o maior risco de segurança do produto, o isolamento entre membros. |
| 5 | B5 Resumo e exportação (U5) | Fecha o Controle pessoal com o saldo e o Resumo. Precisa da U3 e da U4. |
| 6 | B6 Divisão (U6) | O caso de referência do casal. Precisa de organizadores com 2 membros (U3) e do total de despesas divididas (U4). |
| 7 | B7 Conta, Perfil e exclusão (U7) | Depende de U2, U3, U4 e U6 para o teste de ponta a ponta da exclusão. Libera o produto para pessoas de fora (Q10 do Units Generation). |

## Desvios da ordem do grafo

Nenhum. Cada unidade vem depois de todas as unidades de que depende.

Entre as várias ordens que o grafo permite, a escolha por valor colocou:
- a U4 antes da U3, sendo as duas independentes;
- a U5 antes da U6, sendo as duas independentes.

**Correção na Q1:** a opção A, como estava escrita, punha a U5 antes da U3 e não respeitava o grafo. A Q8 corrigiu isso.

## Riscos

| Risco | Probabilidade | Impacto | Mitigação | Bolt que confere |
|---|---|---|---|---|
| Não haver um jeito simples de abrir uma transação no banco com a sessão da pessoa. O cliente HTTP do Supabase não faz isso, e as reações na mesma transação (contrato 5) e o Row Level Security dependem dele (Q5 A) | Média | Alto | O NFR Design da U1 decide antes do código, por exemplo com uma conexão direta ao Postgres com as credenciais da pessoa, ou com funções no banco. Se nenhum caminho servir, os contratos 5 e 7 voltam para revisão antes do B2 | B1 |
| Limites dos planos gratuitos: pausa do Supabase por inatividade, região das funções da Vercel, tempo máximo de execução, envio de email (Q5 D) | Média | Médio | O B1 confere a região e a pausa em homologação e mede o tempo das telas. O B4 escolhe o provedor de email e confere o limite de envios e o tempo para apagar um organizador grande | B1, B4 |
| Vazamento entre organizadores, quando um membro vê dados de outro organizador ou um não membro vê qualquer dado (Q5 B; NFR3) | Baixa | Crítico | Duas barreiras: o caso de uso confere a participação e o Row Level Security recusa o resto. Testes de não membro em toda tabela desde o B1, e o teste com três contas no B4 | B1, B4 |
| A renda escondida chegar a outro membro, a logs ou à exportação (Q5 C; NFR7) | Baixa | Crítico | Um único acesso restrito no adaptador de IncomeSplit, testes automatizados de vazamento, e a exportação nunca chama IncomeSplit (ADR-005) | B6 |
| O B3 (U4, XL) atrasar e travar B5, B6 e B7 | Média | Médio | O Functional Design da U4 segue a ordem interna das histórias. Se o atraso aparecer, voltar ao Units Generation para dividir a U4 (R-02 do Units Generation) | B3 |
| Conflitos nas mesmas telas entre unidades | Baixa | Baixo | Os pontos de extensão da interface (contrato 8) nascem no B1, e um Bolt de cada vez evita trabalho simultâneo nos mesmos arquivos | B1, B2 |
| Os textos da política e dos termos não estarem prontos quando o B7 começar | Média | Médio | Você escreve os textos (Q4) enquanto os Bolts B2–B6 são construídos. O B7 não começa sem eles | B7 |
| Uma reação de exclusão falhar e sobrar dado pessoal (ADR-009) | Baixa | Alto | As reações rodam na mesma transação, então tudo é desfeito junto. O teste de ponta a ponta no B7 confere que nada sobrou | B7 |

## O que a sequência prova a cada passo

- **Depois do B1:** a arquitetura se sustenta de ponta a ponta nos planos gratuitos.
- **Depois do B3:** o registro do dia a dia está completo para você.
- **Depois do B5:** o Controle pessoal está completo, com o Resumo.
- **Depois do B4:** o isolamento entre membros está provado.
- **Depois do B6:** o caso do casal funciona sem expor a renda.
- **Depois do B7:** o produto está pronto para pessoas de fora.
