# Documento de Escopo — Organizador Financeiro Pessoal e Compartilhado

**Entradas:** `ideation/intent-capture/intent-statement.md`, `ideation/feasibility/feasibility-assessment.md`, `ideation/feasibility/constraint-register.md` (com `raid-log.md`) e as respostas Q1–Q7 em `scope-definition-questions.md`.

## Objetivo do MVP

Substituir as planilhas de controle de gastos por um produto web em português, em que registrar um gasto leve menos de 10 segundos. O produto serve para o controle pessoal e para organizar dinheiro em grupo, com destaque para o caso de um casal que divide as despesas da casa de forma proporcional à renda de cada um (`intent-statement.md`). Ele deve estar pronto para cerca de 100 usuários da rede próxima em 1 a 3 meses (`feasibility-assessment.md`).

## Dentro do escopo (MVP)

| Capacidade | Detalhe do limite | Origem |
|---|---|---|
| Acesso | Entrar com conta Google ou com email e senha | `constraint-register.md` C-06 |
| Registro rápido | Despesas e receitas com valor em BRL, categoria, data e descrição opcional, no mínimo de passos | `intent-statement.md` |
| Categorias | Lista padrão e categorias personalizadas por organizador | Q7 |
| Lançamentos recorrentes | Ex.: aluguel e assinaturas que se repetem todo mês | Q7 |
| Compras parceladas | Ex.: compra em 10x no cartão aparecendo em cada mês | Q7 |
| Organizadores | Criar organizadores (ex.: "Casa", "Viagem") e convidar pessoas por email | `intent-statement.md` |
| Visão por organizador | Quanto entrou, quanto saiu, gastos por categoria e por mês | `intent-statement.md` |
| Divisão proporcional à renda | Cada membro informa a renda de cada mês (Q5); cada despesa é marcada como "dividida" ou "individual" (Q6); o produto calcula a cota de cada membro nas despesas divididas (`constraint-register.md` C-07) | Q5, Q6, C-07 |
| Privacidade da renda | Cada membro escolhe se mostra o valor da renda ou só a proporção, com aviso do que os outros conseguem deduzir | C-11, `raid-log.md` R-02 |
| Exportação | Exportar os dados em planilha (CSV); também atende pedidos de dados na LGPD | Q7, C-08 |
| Segurança entre membros | Cada pessoa vê e altera apenas os organizadores de que é membro | C-02, C-13 |
| LGPD | Política de privacidade, canal para pedidos de titulares, exclusão de conta e dados, dados hospedados no Brasil | C-08, C-09, C-10 |

## Fora do escopo

| Item | Situação | Origem |
|---|---|---|
| App mobile nativo | Fora da primeira versão; a versão web precisa funcionar bem no celular | `intent-statement.md` |
| Orçamentos e metas por categoria | Para depois do primeiro lançamento | `intent-statement.md` |
| Importação de planilhas existentes | Para depois do primeiro lançamento | `intent-statement.md` |
| Saldo do mês e acerto entre membros ("quem deve quanto a quem") | Para depois do primeiro lançamento | C-07 |
| Recomendações financeiras | Fora do MVP; quando entrarem, serão conteúdo educativo baseado em regras | C-12 |
| Integração com bancos/Open Finance | Fora do MVP | C-19 |
| Cobrança (freemium) | Prevista só se o produto der certo | `intent-statement.md` |

## Critérios de sucesso

| Métrica | Definição | Meta | Origem |
|---|---|---|---|
| Rapidez de registro | Tempo do abrir ao salvar um gasto | Menos de 10 segundos | `intent-statement.md` |
| Retenção semanal | Usuários cadastrados que são membros ativos depois de 30 dias | ≥ 40% (premissa aceita) | `intent-statement.md` |
| Uso compartilhado | Organizadores com 2 ou mais membros ativos no primeiro mês | ≥ 30% (premissa aceita) | `intent-statement.md` |
| Divisão por renda | Você e sua esposa usam a divisão para fechar as despesas da casa por 2 meses seguidos | Sim/Não | Q1 |

**Membro ativo:** quem registrou pelo menos um lançamento nos últimos 7 dias (Q2).

## Sequência das entregas

A ordem segue "valor pessoal primeiro" (Q3). Nenhuma capacidade tem data fixa; todas cabem dentro dos 1 a 3 meses (Q4). O detalhamento está em `intent-backlog.md`.

1. **Controle pessoal:** acesso, registro rápido, categorias, recorrentes, parcelados e visão pessoal.
2. **Organizadores compartilhados:** criar organizador, convidar por email, permissões entre membros.
3. **Divisão por renda:** renda mensal por membro, visibilidade escolhida pelo membro, despesas divididas ou individuais, cálculo da cota.
4. **Pronto para a rede próxima:** exportação CSV, LGPD (política, exclusão, canal), rotina de backup manual.

## Mapa do fluxo de valor

```mermaid
flowchart LR
    A["Entrar com Google ou email"] --> B["Registrar gasto ou receita"]
    B --> C["Ver entradas, saídas, categorias e meses"]
    C --> D["Criar organizador e convidar membros"]
    D --> E["Informar renda do mês e marcar despesas divididas"]
    E --> F["Ver a cota de cada membro"]
    F --> G["Casal fecha as despesas da casa sem planilha"]
```

<!-- Text fallback: A pessoa entra com Google ou email, registra gastos e receitas, vê o resumo por categoria e mês, cria um organizador e convida membros, informa a renda do mês e marca as despesas divididas, vê a cota de cada membro e, no fim, o casal fecha as despesas da casa sem planilha. -->

## Validação escopo versus prazo

O núcleo original cabia com folga em 1 a 3 meses (`feasibility-assessment.md`). Com os quatro itens indispensáveis de Q7, o escopo cresce. Compras parceladas e lançamentos recorrentes são os que mais pesam, porque mudam o que aparece em cada mês. O MVP continua viável, mas mais perto dos 3 meses. Isso fica registrado como risco de prazo, e a ordem das entregas protege o valor: o controle pessoal fica utilizável antes do resto.

## Assumptions & Open Questions

- [assumption] Cada pessoa tem um espaço pessoal (organizador próprio) criado automaticamente para o controle individual, além dos organizadores compartilhados que criar ou para os quais for convidada.
- [assumption] Nas despesas marcadas como "dividida", a cota usa a proporção da renda informada pelos membros naquele mês. Um mês em que algum membro não informou a renda fica sinalizado, e a cota não é calculada.
