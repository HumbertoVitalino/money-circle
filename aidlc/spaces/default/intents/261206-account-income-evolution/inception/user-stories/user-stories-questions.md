# Histórias de Usuário — Plano e Perguntas

Entradas: `inception/requirements-analysis/requirements.md` (FR1 a FR17, NFR1 a NFR10), a base de conhecimento do código (`business-overview.md`, `component-inventory.md`) e `inception/practices-discovery/team-practices.md`.

## Plano das histórias

- **Formato:** "Como [persona], quero [ação], para [benefício]", com critérios de aceite Dado/Quando/Então e os critérios INVEST (independente, negociável, valiosa, estimável, pequena, testável).
- **IDs:** cada história tem um ID estável `US{grupo}.{seq}` (por exemplo `US1.1`), e cada critério um `AC{grupo}.{seq}.{n}` (por exemplo `AC1.1.1`).
- **Rastreio:** cada história cita os FR e NFR que cobre, e `traceability.json` liga todos os requisitos às histórias.
- **Prioridade (MoSCoW):** a Ideação decidiu que nada fica para depois da produção (D-24), então tudo o que está nos requisitos é Must Have. Fica Won't Have o que está em "Fora do escopo" dos requisitos.
- **Pontos da revisão dos requisitos que você aceitou como risco (R-01 a R-07):** as histórias trazem critérios Dado/Quando/Então também para os grupos que não tinham (painel, entradas, convite de cartão, VR/VA, textos legais e privacidade). Isso não cria regra nova: os critérios só tornam testável o que FR4, FR8 a FR11 e FR15 a FR17 já dizem.

## Já definido (não perguntado de novo)

- A fatia fina vem primeiro: a renda do perfil chegando à Divisão de um organizador compartilhado (team-practices).
- As quatro fatias e a ordem delas (requirements, Análise da intenção).
- O público: toda pessoa usuária; o casal que divide pela renda é o caso de referência (D-04).

## Q1. [Produto] Quais personas as histórias devem usar?

A. Duas: quem usa sozinho (só o Pessoal) e quem divide com outra pessoa (casal num organizador compartilhado); no cartão, a mesma pessoa aparece como dona ou como convidada
B. Três: quem usa sozinho, quem divide com outra pessoa e a pessoa convidada para um cartão, como persona à parte
C. Uma só: a pessoa usuária, com o casal descrito como contexto nas histórias
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q2. [Entrega] Como as histórias devem ser agrupadas?

A. Por fatia de entrega e, dentro de cada fatia, por fluxo (configurar a renda, lançar, confirmar, ver o painel); a fatia fina fica no primeiro grupo
B. Por persona
C. Por área do produto (Perfil, organizador, painel, cartões), sem olhar as fatias
D. Ainda não definido
X. Other (please specify)

[Answer]: A

## Q3. [Entrega] Qual o tamanho de cada história?

A. Pequena: cada história cabe em 1 a 3 dias de trabalho; deve dar entre 35 e 45 histórias
B. Média: mais ou menos uma história por requisito; perto de 17 a 25 histórias
C. Grande: uma história por capacidade do escopo; perto de 10 histórias
D. Ainda não definido
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Duas personas: quem usa sozinho (só o Pessoal) e quem divide com outra pessoa; no cartão compartilhado, a mesma pessoa aparece como dona ou como convidada (Q1).
- As histórias são agrupadas por fatia de entrega e, dentro de cada fatia, por fluxo; a fatia fina (renda do perfil chegando à Divisão) fica no primeiro grupo (Q2).
- Tamanho médio: mais ou menos uma história por requisito, perto de 17 a 25 histórias (Q3).
- Tudo o que está nos requisitos é Must Have; o "Fora do escopo" dos requisitos fica como Won't Have.
- Cada história traz critérios Dado/Quando/Então, inclusive para os grupos de requisitos que não tinham.

- Looks correct
- Request changes

[Answer]: Looks correct
