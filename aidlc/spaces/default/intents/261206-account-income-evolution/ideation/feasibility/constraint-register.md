# Registro de Restrições

Entradas: `ideation/intent-capture/intent-statement.md`, `ideation/market-research/build-vs-buy.md`, `feasibility-questions.md` (Q1 a Q5), regras em `aidlc/spaces/default/memory/{team,project}.md`.

## Técnicas

| ID | Restrição | Origem |
|----|-----------|--------|
| C-T1 | O sistema existente (Next.js, React, TypeScript estrito, Supabase, Vercel, Brevo, login com Google) é mantido; nenhuma tecnologia nova é exigida | team.md; feasibility-assessment |
| C-T2 | Valores monetários em centavos inteiros ou decimal exato; nunca ponto flutuante | project.md (Mandated, Forbidden) |
| C-T3 | Row Level Security em toda tabela; os dados da pessoa precisam de uma regra de isolamento explícita (ver feasibility-assessment, risco 1) | project.md (Mandated) |
| C-T4 | Nenhuma integração externa nesta frente: rendimentos, patrimônio, investimentos e VR/VA são lançados à mão | build-vs-buy; market-research Q4 a Q6 |
| C-T5 | Mudanças de banco rodam sozinhas no merge, nos dois ambientes | operacao-e-entrega.md |

## Organizacionais

| ID | Restrição | Origem |
|----|-----------|--------|
| C-O1 | Projeto solo; a proteção das branches e o CI fazem o papel de revisão | team.md |
| C-O2 | Fluxo branch curta → `develop` (homologação) → `main` (produção), sempre por pull request | team.md |
| C-O3 | Cada entrega vai para homologação assim que fica pronta; a produção recebe tudo junto no fim, depois do VR/VA | Q5; intent-statement |
| C-O4 | Orçamento zero: planos gratuitos de Supabase, Vercel e Brevo | Q3 |
| C-O5 | Sem prazo fixo | Q4 |
| C-O6 | Testes depois de cada camada; cobertura mínima de 80% no CI | team.md |

## Regulatórias e de privacidade

| ID | Restrição | Origem |
|----|-----------|--------|
| C-R1 | Dados dos usuários hospedados no Brasil, na região de São Paulo | project.md (Mandated) |
| C-R2 | Patrimônio, investimentos, saldo e renda são dados financeiros pessoais; a política de privacidade (e os termos, se preciso) é atualizada antes da produção, e toda conta aceita de novo | Q2 |
| C-R3 | A outra pessoa de um organizador continua sem ver a renda, o patrimônio e o saldo de quem não escolheu mostrar; o consentimento e a visibilidade da renda seguem por organizador | intent-statement (Q10); primeira entrega FR8.3 |
| C-R4 | No cartão compartilhado, as compras do Pessoal do dono aparecem só somadas para a pessoa convidada | intent-statement (Q15) |

## Dados

| ID | Restrição | Origem |
|----|-----------|--------|
| C-D1 | As rendas do mês e as receitas já lançadas em homologação são descartadas; cada pessoa configura o perfil do zero | Q1 |

## Assumptions & Open Questions

None.
